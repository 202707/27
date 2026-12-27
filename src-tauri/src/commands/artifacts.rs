// src-tauri/src/commands/artifacts.rs
//
// Tauri IPC commands for the Artifacts app (slides, report, video, carousel).
// Handles CRUD with optimistic-concurrency `rev` checks, one-step undo (`prev_html`),
// domain/cms_id filtering, is_published (0/1) & is_archived (0/1),
// HTML composition & sanitization for public share, desktop HyperFrames video rendering
// with R2 upload, and Studio preview round-trips.

use crate::db::turso::TursoConn;
use crate::AppState;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::sync::Arc;
use tauri::State;
use uuid::Uuid;

pub const MAX_ARTIFACT_HTML_BYTES: usize = 2 * 1024 * 1024; // 2 MB

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ArtifactRow {
    pub id: String,
    pub profile_id: String,
    pub user_id: String,
    pub updated_by: Option<String>,
    pub name: String,
    pub description: Option<String>,
    #[serde(rename = "type")]
    pub r#type: String,
    pub domain: Option<String>,
    pub cms_id: Option<String>,
    pub cms_slug: Option<String>,
    pub thumbnail_url: Option<String>,
    pub html: String,
    pub css: Option<String>,
    pub js: Option<String>,
    pub schema: String,
    pub metadata: String,
    pub source: String,
    pub source_id: Option<String>,
    pub source_type: Option<String>,
    pub collection: String,
    pub agent_id: Option<String>,
    pub session_id: Option<String>,
    pub rev: i64,
    pub prev_html: Option<String>,
    pub slug: Option<String>,
    pub is_published: i64,
    pub is_posted: i64,
    pub is_archived: i64,
    pub published_html: Option<String>,
    pub published_at: Option<i64>,
    pub export_url: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateArtifactInput {
    pub name: String,
    pub description: Option<String>,
    #[serde(rename = "type", default = "default_artifact_type")]
    pub r#type: String,
    pub domain: Option<String>,
    pub cms_id: Option<String>,
    pub cms_slug: Option<String>,
    pub html: String,
    pub css: Option<String>,
    pub js: Option<String>,
    pub schema: Option<String>,
    pub metadata: Option<String>,
    pub source: Option<String>,
    pub source_id: Option<String>,
    pub source_type: Option<String>,
    pub collection: Option<String>,
    pub agent_id: Option<String>,
    pub session_id: Option<String>,
    pub slug: Option<String>,
    pub thumbnail_url: Option<String>,
    pub user_id: Option<String>,
    pub updated_by: Option<String>,
}

fn default_artifact_type() -> String {
    "report".to_string()
}

#[derive(Debug, Clone, Deserialize, Default)]
pub struct UpdateArtifactPatch {
    pub name: Option<String>,
    pub description: Option<String>,
    pub domain: Option<String>,
    pub cms_id: Option<String>,
    pub cms_slug: Option<String>,
    pub html: Option<String>,
    pub css: Option<String>,
    pub js: Option<String>,
    pub schema: Option<String>,
    pub metadata: Option<String>,
    pub collection: Option<String>,
    pub thumbnail_url: Option<String>,
    pub session_id: Option<String>,
    pub slug: Option<String>,
    pub is_posted: Option<i64>,
    pub is_archived: Option<i64>,
    pub updated_by: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct UpdateArtifactResult {
    pub conflict: bool,
    pub artifact: ArtifactRow,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArtifactShareInfo {
    pub cloudflare_connected: bool,
    pub worker_deployed: bool,
    pub site_url: Option<String>,
    pub profile_slug: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RenderArtifactResult {
    pub artifact: ArtifactRow,
    pub local_path: String,
    pub r2_uploaded: bool,
    pub warning: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HyperframesSetupStatus {
    pub supported: bool,
    pub node_ok: bool,
    pub node_version: Option<String>,
    pub ffmpeg_ok: bool,
    pub ffprobe_ok: bool,
    pub hyperframes_ok: bool,
    pub hyperframes_version: Option<String>,
    pub message: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StudioPreviewInfo {
    pub id: String,
    pub dir: String,
    pub html_path: String,
    pub url: String,
}

pub const ARTIFACT_SELECT_COLS: &str = "id, profile_id, COALESCE(user_id, 'owner'), updated_by, name, description, type, domain, cms_id, cms_slug, thumbnail_url, html, css, js, schema, COALESCE(metadata, '{}'), source, source_id, source_type, collection, agent_id, session_id, rev, prev_html, slug, COALESCE(is_published, 0), COALESCE(is_posted, 0), COALESCE(is_archived, 0), published_html, published_at, export_url, created_at, updated_at";

pub fn artifact_from_row(row: &crate::db::turso::TursoRow) -> Result<ArtifactRow, String> {
    Ok(ArtifactRow {
        id: row.get(0).map_err(|e| e.to_string())?,
        profile_id: row.get(1).map_err(|e| e.to_string())?,
        user_id: row.get::<String>(2).unwrap_or_else(|_| "owner".to_string()),
        updated_by: row.get(3).unwrap_or(None),
        name: row.get(4).map_err(|e| e.to_string())?,
        description: row.get(5).unwrap_or(None),
        r#type: row.get::<String>(6).unwrap_or_else(|_| "report".to_string()),
        domain: row.get(7).unwrap_or(None),
        cms_id: row.get(8).unwrap_or(None),
        cms_slug: row.get(9).unwrap_or(None),
        thumbnail_url: row.get(10).unwrap_or(None),
        html: row.get(11).unwrap_or_default(),
        css: row.get(12).unwrap_or(None),
        js: row.get(13).unwrap_or(None),
        schema: row.get::<String>(14).unwrap_or_else(|_| "[]".to_string()),
        metadata: row.get::<String>(15).unwrap_or_else(|_| "{}".to_string()),
        source: row.get::<String>(16).unwrap_or_else(|_| "manual".to_string()),
        source_id: row.get(17).unwrap_or(None),
        source_type: row.get(18).unwrap_or(None),
        collection: row
            .get::<String>(19)
            .unwrap_or_else(|_| "Artifacts".to_string()),
        agent_id: row.get(20).unwrap_or(None),
        session_id: row.get(21).unwrap_or(None),
        rev: row.get::<i64>(22).unwrap_or(1),
        prev_html: row.get(23).unwrap_or(None),
        slug: row.get(24).unwrap_or(None),
        is_published: row.get::<i64>(25).unwrap_or(0),
        is_posted: row.get::<i64>(26).unwrap_or(0),
        is_archived: row.get::<i64>(27).unwrap_or(0),
        published_html: row.get(28).unwrap_or(None),
        published_at: row.get(29).unwrap_or(None),
        export_url: row.get(30).unwrap_or(None),
        created_at: row.get::<i64>(31).unwrap_or(0),
        updated_at: row.get::<i64>(32).unwrap_or(0),
    })
}

pub fn normalize_artifact_type(raw: &str) -> Result<String, String> {
    let lower = raw.trim().to_ascii_lowercase();
    match lower.as_str() {
        "slides" | "slide" => Ok("slides".to_string()),
        "report" | "reports" => Ok("report".to_string()),
        "video" | "videos" => Ok("video".to_string()),
        "carousel" | "carousels" => Ok("carousel".to_string()),
        other => Err(format!(
            "Invalid artifact type '{other}'. Must be one of: slides, report, video, carousel."
        )),
    }
}

/// Ensures the `artifacts` table, columns & indexes exist on already-provisioned profiles.
/// Also migrates any legacy `artefacts` table -> `artifacts`.
pub async fn ensure_artifacts_schema(conn: &TursoConn) -> Result<(), String> {
    let mut has_old = false;
    if let Ok(mut r) = conn
        .query(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='artefacts' LIMIT 1",
            crate::turso_params![],
        )
        .await
    {
        if let Ok(Some(_)) = r.next().await {
            has_old = true;
        }
    }
    let mut has_new = false;
    if let Ok(mut r) = conn
        .query(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='artifacts' LIMIT 1",
            crate::turso_params![],
        )
        .await
    {
        if let Ok(Some(_)) = r.next().await {
            has_new = true;
        }
    }
    if has_old && !has_new {
        let _ = conn
            .execute("ALTER TABLE artefacts RENAME TO artifacts", crate::turso_params![])
            .await;
    }

    for stmt in crate::db::schema::artifacts::SCHEMA_SQL {
        let _ = conn.execute(stmt, crate::turso_params![]).await;
    }

    // Check existing columns and add any missing columns from MIGRATIONS_SQL
    let mut existing = HashSet::new();
    if let Ok(mut rows) = conn
        .query("SELECT name FROM pragma_table_info('artifacts')", crate::turso_params![])
        .await
    {
        while let Ok(Some(row)) = rows.next().await {
            if let Ok(col) = row.get::<String>(0) {
                existing.insert(col.to_ascii_lowercase());
            }
        }
    }

    if !existing.is_empty() {
        for (col, sql) in [
            ("description", "ALTER TABLE artifacts ADD COLUMN description TEXT"),
            ("domain", "ALTER TABLE artifacts ADD COLUMN domain TEXT"),
            ("cms_id", "ALTER TABLE artifacts ADD COLUMN cms_id TEXT"),
            ("cms_slug", "ALTER TABLE artifacts ADD COLUMN cms_slug TEXT"),
            ("metadata", "ALTER TABLE artifacts ADD COLUMN metadata TEXT NOT NULL DEFAULT '{}'"),
            ("source_id", "ALTER TABLE artifacts ADD COLUMN source_id TEXT"),
            ("source_type", "ALTER TABLE artifacts ADD COLUMN source_type TEXT"),
            ("agent_id", "ALTER TABLE artifacts ADD COLUMN agent_id TEXT"),
            ("is_published", "ALTER TABLE artifacts ADD COLUMN is_published INTEGER NOT NULL DEFAULT 0"),
            ("is_posted", "ALTER TABLE artifacts ADD COLUMN is_posted INTEGER NOT NULL DEFAULT 0"),
            ("is_archived", "ALTER TABLE artifacts ADD COLUMN is_archived INTEGER NOT NULL DEFAULT 0"),
            ("user_id", "ALTER TABLE artifacts ADD COLUMN user_id TEXT NOT NULL DEFAULT 'owner'"),
            ("updated_by", "ALTER TABLE artifacts ADD COLUMN updated_by TEXT"),
        ] {
            if !existing.contains(col) {
                let _ = conn.execute(sql, crate::turso_params![]).await;
            }
        }
        // Backfill is_published from legacy `visibility` column if present
        if existing.contains("visibility") && !existing.contains("is_published") {
            let _ = conn
                .execute(
                    "UPDATE artifacts SET is_published = 1 WHERE visibility = 'public'",
                    crate::turso_params![],
                )
                .await;
        }
    }

    Ok(())
}

/// Checks whether text contains embedded base64 media URIs (images/video/audio).
pub fn contains_base64_media(text: &str) -> bool {
    let lower = text.to_ascii_lowercase();
    let bytes = lower.as_bytes();
    for prefix in ["data:image/", "data:video/", "data:audio/"] {
        let mut search_from = 0;
        while let Some(idx) = lower[search_from..].find(prefix) {
            let abs = search_from + idx;
            let slice_end = (abs + 96).min(bytes.len());
            if bytes[abs..slice_end]
                .windows(8)
                .any(|w| w == b";base64,")
            {
                return true;
            }
            search_from = abs + prefix.len();
        }
    }
    false
}

/// Validates artifact type, 2 MB html limit, and zero base64 media rule.
pub fn validate_artifact_content(
    artifact_type: &str,
    html: &str,
    css: Option<&str>,
    js: Option<&str>,
) -> Result<(), String> {
    if !matches!(artifact_type, "slides" | "report" | "video" | "carousel") {
        return Err(format!(
            "Invalid artifact type '{artifact_type}'. Must be one of: slides, report, video, carousel."
        ));
    }
    if html.len() > MAX_ARTIFACT_HTML_BYTES {
        return Err(format!(
            "Artifact HTML exceeds 2 MB limit ({} bytes > {} bytes).",
            html.len(),
            MAX_ARTIFACT_HTML_BYTES
        ));
    }
    if contains_base64_media(html)
        || css.map_or(false, contains_base64_media)
        || js.map_or(false, contains_base64_media)
    {
        return Err(
            "Base64-encoded media (data:image|video|audio;base64,...) is not allowed in artifacts. Use R2/HTTPS URLs only."
                .to_string(),
        );
    }
    Ok(())
}

/// Checks for external `<script src=...>` tags (forbidden in render & artifact contracts).
pub fn contains_external_script_src(html: &str) -> bool {
    let lower = html.to_ascii_lowercase();
    let mut from = 0;
    while let Some(idx) = lower[from..].find("<script") {
        let abs = from + idx;
        let rest = &lower[abs..];
        if let Some(gt) = rest.find('>') {
            let tag = &rest[..gt];
            if tag.contains("src=") || tag.contains("src =") {
                return true;
            }
        }
        from = abs + 7;
    }
    false
}

pub fn slugify_artifact(raw: &str) -> String {
    let mut out = String::new();
    let mut prev_dash = false;
    for ch in raw.trim().to_ascii_lowercase().chars() {
        if ch.is_ascii_alphanumeric() {
            out.push(ch);
            prev_dash = false;
        } else if !prev_dash && !out.is_empty() {
            out.push('-');
            prev_dash = true;
        }
    }
    let trimmed = out.trim_matches('-').to_string();
    if trimmed.is_empty() {
        format!("artifact-{}", &Uuid::new_v4().simple().to_string()[..8])
    } else if trimmed.len() > 64 {
        trimmed[..64].trim_matches('-').to_string()
    } else {
        trimmed
    }
}

fn escape_html(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

/// Strips `data-comment="..."` / `data-comment='...'` attributes from HTML.
/// Operates at the byte level so multi-byte UTF-8 characters near attribute boundaries never panic.
pub fn strip_data_comments(html: &str) -> String {
    let bytes = html.as_bytes();
    let mut out: Vec<u8> = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes
            .get(i..i + 13)
            .map_or(false, |s| s.eq_ignore_ascii_case(b"data-comment="))
        {
            if out.last().copied() == Some(b' ') {
                out.pop();
            }
            i += 13;
            if i < bytes.len() && (bytes[i] == b'"' || bytes[i] == b'\'') {
                let quote = bytes[i];
                i += 1;
                while i < bytes.len() && bytes[i] != quote {
                    if bytes[i] == b'\\' && i + 1 < bytes.len() {
                        i += 2;
                    } else {
                        i += 1;
                    }
                }
                if i < bytes.len() {
                    i += 1;
                }
            } else {
                while i < bytes.len() && !bytes[i].is_ascii_whitespace() && bytes[i] != b'>' {
                    i += 1;
                }
            }
            continue;
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8(out)
        .unwrap_or_else(|e| String::from_utf8_lossy(&e.into_bytes()).into_owned())
}

/// Strips `<aside class="notes">...</aside>` speaker notes.
pub fn strip_speaker_notes(html: &str) -> String {
    let mut current = html.to_string();
    loop {
        let lower = current.to_ascii_lowercase();
        let mut found_start = None;
        let mut search_from = 0;
        while let Some(idx) = lower[search_from..].find("<aside") {
            let abs = search_from + idx;
            if let Some(gt_rel) = lower[abs..].find('>') {
                let open_tag = &lower[abs..abs + gt_rel + 1];
                if open_tag.contains("notes") {
                    found_start = Some(abs);
                    break;
                }
                search_from = abs + gt_rel + 1;
            } else {
                break;
            }
        }

        let Some(start) = found_start else {
            break;
        };
        let after_start = &lower[start..];
        if let Some(close_rel) = after_start.find("</aside>") {
            let end = start + close_rel + "</aside>".len();
            current.replace_range(start..end, "");
        } else {
            break;
        }
    }
    current
}

const SLIDES_RUNTIME_CSS: &str = r#"<style data-bk-slides-runtime="1">
html, body { margin: 0; padding: 0; background: #09090b; color: #fff; font-family: system-ui, -apple-system, sans-serif; overflow: hidden; height: 100%; width: 100%; }
.bk-deck-stage { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; }
section.slide { position: absolute; left: 50%; top: 50%; transform-origin: center center; display: none; overflow: hidden; box-shadow: 0 24px 80px rgba(0,0,0,0.65); }
section.slide.bk-active { display: flex; }
.bk-deck-hud { position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%); display: inline-flex; align-items: center; gap: 10px; padding: 6px 12px; border-radius: 999px; background: rgba(17,24,39,0.78); backdrop-filter: blur(8px); border: 1px solid rgba(255,255,255,0.14); color: #f9fafb; font-size: 13px; z-index: 9999; user-select: none; }
.bk-deck-hud button { background: rgba(255,255,255,0.1); border: none; color: #fff; width: 28px; height: 28px; border-radius: 999px; cursor: pointer; font-size: 14px; display: inline-flex; align-items: center; justify-content: center; }
.bk-deck-hud button:hover { background: rgba(255,255,255,0.22); }
@media print {
  html, body { overflow: visible !important; height: auto !important; background: #fff !important; }
  .bk-deck-stage { position: static !important; display: block !important; }
  section.slide { position: relative !important; left: auto !important; top: auto !important; transform: none !important; display: flex !important; page-break-after: always; box-shadow: none !important; }
  .bk-deck-hud { display: none !important; }
}
</style>"#;

const SLIDES_RUNTIME_JS: &str = r#"<script data-bk-slides-runtime="1">
(function(){
  var slides = Array.prototype.slice.call(document.querySelectorAll('section.slide'));
  if (!slides.length) return;
  var stage = document.createElement('div');
  stage.className = 'bk-deck-stage';
  slides[0].parentNode.insertBefore(stage, slides[0]);
  slides.forEach(function(s){ stage.appendChild(s); });
  var hud = document.createElement('div');
  hud.className = 'bk-deck-hud';
  hud.innerHTML = '<button type="button" id="bk-prev" aria-label="Previous">&#8592;</button><span id="bk-count">1 / ' + slides.length + '</span><button type="button" id="bk-next" aria-label="Next">&#8594;</button>';
  document.body.appendChild(hud);
  var idx = 0;
  var m = location.hash.match(/slide-(\d+)/);
  if (m) { var n = parseInt(m[1], 10) - 1; if (n >= 0 && n < slides.length) idx = n; }
  function fit() {
    slides.forEach(function(s){
      var w = s.offsetWidth || 1920;
      var h = s.offsetHeight || 1080;
      var scale = Math.min((window.innerWidth - 24) / w, (window.innerHeight - 24) / h);
      s.style.transform = 'translate(-50%, -50%) scale(' + scale + ')';
    });
  }
  function show(nextIdx) {
    idx = Math.max(0, Math.min(slides.length - 1, nextIdx));
    slides.forEach(function(s, i){ s.classList.toggle('bk-active', i === idx); });
    var cnt = document.getElementById('bk-count');
    if (cnt) cnt.textContent = (idx + 1) + ' / ' + slides.length;
    try { history.replaceState(null, '', '#slide-' + (idx + 1)); } catch (_) {}
  }
  document.getElementById('bk-prev').addEventListener('click', function(){ show(idx - 1); });
  document.getElementById('bk-next').addEventListener('click', function(){ show(idx + 1); });
  window.addEventListener('resize', fit);
  window.addEventListener('keydown', function(e){
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); show(idx + 1); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); show(idx - 1); }
    else if (e.key === 'Home') { e.preventDefault(); show(0); }
    else if (e.key === 'End') { e.preventDefault(); show(slides.length - 1); }
    else if (e.key === 'f' || e.key === 'F') {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function(){});
      else if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function(){});
    }
  });
  fit();
  show(idx);
})();
</script>"#;

/// Composes `html + css + js` into a complete HTML document.
/// When `strip_private` is true (publish), removes `data-comment`, `<aside class="notes">`,
/// injects slides/carousel scaling/keyboard runtime, and turns `video` into a plain `<video>` player.
pub fn compose_artifact_html(
    artifact_type: &str,
    name: &str,
    html: &str,
    css: Option<&str>,
    js: Option<&str>,
    export_url: Option<&str>,
    strip_private: bool,
) -> Result<String, String> {
    if strip_private && artifact_type == "video" {
        let video_url = export_url
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .ok_or_else(|| {
                "Video artifacts must be rendered to an export URL before publishing.".to_string()
            })?;
        let title = escape_html(name);
        let src = escape_html(video_url);
        return Ok(format!(
            "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>{title}</title>\n<style>html,body{{margin:0;padding:0;min-height:100%;background:#09090b;color:#f4f4f5;font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;}}main{{width:100%;max-width:1280px;padding:24px;box-sizing:border-box;text-align:center;}}video{{width:100%;max-height:85vh;border-radius:12px;background:#000;box-shadow:0 20px 60px rgba(0,0,0,0.5);}}h1{{font-size:16px;font-weight:500;color:#a1a1aa;margin:0 0 16px;}}</style>\n</head>\n<body>\n<main>\n<h1>{title}</h1>\n<video src=\"{src}\" controls playsinline preload=\"metadata\"></video>\n</main>\n</body>\n</html>"
        ));
    }

    let mut doc = html.to_string();
    let lower_init = doc.to_ascii_lowercase();
    if !lower_init.contains("<html") {
        let title = escape_html(name);
        doc = format!(
            "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>{title}</title>\n</head>\n<body>\n{doc}\n</body>\n</html>"
        );
    }

    if let Some(c) = css.map(str::trim).filter(|s| !s.is_empty()) {
        let style_tag = format!("<style>\n{c}\n</style>\n");
        let lower = doc.to_ascii_lowercase();
        if let Some(pos) = lower.rfind("</head>") {
            doc.insert_str(pos, &style_tag);
        } else {
            doc = format!("{style_tag}{doc}");
        }
    }

    if let Some(j) = js.map(str::trim).filter(|s| !s.is_empty()) {
        let script_tag = format!("<script>\n{j}\n</script>\n");
        let lower = doc.to_ascii_lowercase();
        if let Some(pos) = lower.rfind("</body>") {
            doc.insert_str(pos, &script_tag);
        } else {
            doc.push_str(&script_tag);
        }
    }

    if strip_private {
        doc = strip_data_comments(&doc);
        doc = strip_speaker_notes(&doc);
        if artifact_type == "slides" || artifact_type == "carousel" {
            let lower = doc.to_ascii_lowercase();
            if let Some(pos) = lower.rfind("</head>") {
                doc.insert_str(pos, &format!("{SLIDES_RUNTIME_CSS}\n"));
            } else {
                doc = format!("{SLIDES_RUNTIME_CSS}\n{doc}");
            }
            let lower2 = doc.to_ascii_lowercase();
            if let Some(pos) = lower2.rfind("</body>") {
                doc.insert_str(pos, &format!("{SLIDES_RUNTIME_JS}\n"));
            } else {
                doc.push_str(&format!("\n{SLIDES_RUNTIME_JS}"));
            }
        }
    }

    Ok(doc)
}

pub async fn get_artifact_internal(
    conn: &TursoConn,
    profile_id: &str,
    id_or_slug: &str,
) -> Result<ArtifactRow, String> {
    let sql = format!(
        "SELECT {ARTIFACT_SELECT_COLS} FROM artifacts WHERE profile_id = ?1 AND (id = ?2 OR slug = ?2) LIMIT 1"
    );
    let mut rows = match conn
        .query(&sql, crate::turso_params![profile_id, id_or_slug])
        .await
    {
        Ok(r) => r,
        Err(_) => {
            ensure_artifacts_schema(conn).await?;
            conn.query(&sql, crate::turso_params![profile_id, id_or_slug])
                .await
                .map_err(|e| e.to_string())?
        }
    };
    let row = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Artifact '{id_or_slug}' not found"))?;
    artifact_from_row(&row)
}

pub async fn publish_artifact_internal(
    conn: &TursoConn,
    profile_id: &str,
    id: &str,
    slug_opt: Option<&str>,
) -> Result<ArtifactRow, String> {
    let current = get_artifact_internal(conn, profile_id, id).await?;
    let desired_slug = slug_opt
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(slugify_artifact)
        .or_else(|| current.slug.clone().filter(|s| !s.trim().is_empty()))
        .unwrap_or_else(|| slugify_artifact(&current.name));

    let mut final_slug = desired_slug.clone();
    let mut conflict_rows = conn
        .query(
            "SELECT id FROM artifacts WHERE profile_id = ?1 AND slug = ?2 AND id != ?3 LIMIT 1",
            crate::turso_params![profile_id, final_slug.clone(), current.id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    if conflict_rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .is_some()
    {
        if slug_opt.is_some() {
            return Err(format!("Slug '{final_slug}' is already used by another artifact."));
        }
        final_slug = format!(
            "{}-{}",
            desired_slug,
            &Uuid::new_v4().simple().to_string()[..6]
        );
    }

    let published_html = compose_artifact_html(
        &current.r#type,
        &current.name,
        &current.html,
        current.css.as_deref(),
        current.js.as_deref(),
        current.export_url.as_deref(),
        true,
    )?;

    conn.execute(
        "UPDATE artifacts SET slug = ?1, is_published = 1, published_html = ?2, published_at = strftime('%s','now'), updated_at = strftime('%s','now') WHERE id = ?3 AND profile_id = ?4",
        crate::turso_params![final_slug, published_html, current.id.clone(), profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    get_artifact_internal(conn, profile_id, &current.id).await
}

// ── Tauri IPC Commands ────────────────────────────────────────────────────────

#[tauri::command]
pub async fn list_artifacts(
    type_filter: Option<String>,
    domain_filter: Option<String>,
    cms_id_filter: Option<String>,
    include_archived: Option<bool>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<ArtifactRow>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let norm_type = if let Some(tf) = type_filter
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty() && *s != "all")
    {
        Some(normalize_artifact_type(tf)?)
    } else {
        None
    };
    let norm_domain = domain_filter
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty() && *s != "all")
        .map(|s| s.to_ascii_lowercase());
    let norm_cms_id = cms_id_filter
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from);

    let build_query = || {
        let mut clauses = vec!["profile_id = ?1".to_string()];
        let mut params: Vec<crate::db::turso::TursoParam> = vec![profile_id.clone().into()];
        if !include_archived.unwrap_or(false) {
            clauses.push("COALESCE(is_archived, 0) = 0".to_string());
        }
        if let Some(ref tf) = norm_type {
            params.push(tf.clone().into());
            clauses.push(format!("type = ?{}", params.len()));
        }
        if let Some(ref df) = norm_domain {
            params.push(df.clone().into());
            clauses.push(format!("LOWER(COALESCE(domain, '')) = ?{}", params.len()));
        }
        if let Some(ref cid) = norm_cms_id {
            params.push(cid.clone().into());
            clauses.push(format!("cms_id = ?{}", params.len()));
        }
        let sql = format!(
            "SELECT {ARTIFACT_SELECT_COLS} FROM artifacts WHERE {} ORDER BY updated_at DESC",
            clauses.join(" AND ")
        );
        (sql, params)
    };

    let (sql, params) = build_query();
    let mut rows = match conn.query(&sql, params).await {
        Ok(r) => r,
        Err(_) => {
            ensure_artifacts_schema(&conn).await?;
            let (sql2, params2) = build_query();
            conn.query(&sql2, params2).await.map_err(|e| e.to_string())?
        }
    };

    let mut list = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        list.push(artifact_from_row(&row)?);
    }
    Ok(list)
}

#[tauri::command]
pub async fn get_artifact(
    id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<ArtifactRow, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    get_artifact_internal(&conn, &profile_id, &id).await
}

#[tauri::command]
pub async fn create_artifact(
    data: CreateArtifactInput,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<ArtifactRow, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    ensure_artifacts_schema(&conn).await?;

    let art_type = normalize_artifact_type(&data.r#type)?;
    validate_artifact_content(
        &art_type,
        &data.html,
        data.css.as_deref(),
        data.js.as_deref(),
    )?;

    let id = format!("art_{}", Uuid::new_v4().simple());
    let name = if data.name.trim().is_empty() {
        "Untitled Artifact".to_string()
    } else {
        data.name.trim().to_string()
    };
    let schema = data.schema.unwrap_or_else(|| "[]".to_string());
    let metadata = data.metadata.unwrap_or_else(|| "{}".to_string());
    let source = data.source.unwrap_or_else(|| "manual".to_string());
    let collection = data.collection.unwrap_or_else(|| "Artifacts".to_string());
    let slug = data
        .slug
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(slugify_artifact);
    let active_uid = state.get_current_user_id().await;
    let owner_uid = data
        .user_id
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(&active_uid)
        .to_string();
    let updated_by = data
        .updated_by
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(&owner_uid)
        .to_string();

    conn.execute(
        "INSERT INTO artifacts (id, profile_id, user_id, updated_by, name, description, type, domain, cms_id, cms_slug, thumbnail_url, html, css, js, schema, metadata, source, source_id, source_type, collection, agent_id, session_id, rev, slug, is_published, is_archived, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22, 1, ?23, 0, 0, strftime('%s','now'), strftime('%s','now'))",
        crate::turso_params![
            id.clone(),
            profile_id.clone(),
            owner_uid,
            updated_by,
            name,
            data.description,
            art_type,
            data.domain.map(|d| d.trim().to_ascii_lowercase()),
            data.cms_id,
            data.cms_slug,
            data.thumbnail_url,
            data.html,
            data.css,
            data.js,
            schema,
            metadata,
            source,
            data.source_id,
            data.source_type,
            collection,
            data.agent_id,
            data.session_id,
            slug
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    get_artifact_internal(&conn, &profile_id, &id).await
}

#[tauri::command]
pub async fn update_artifact(
    id: String,
    base_rev: i64,
    patch: UpdateArtifactPatch,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<UpdateArtifactResult, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let current = get_artifact_internal(&conn, &profile_id, &id).await?;
    let next_html = patch.html.as_deref().unwrap_or(&current.html);
    let next_css = match &patch.css {
        Some(c) => Some(c.as_str()),
        None => current.css.as_deref(),
    };
    let next_js = match &patch.js {
        Some(j) => Some(j.as_str()),
        None => current.js.as_deref(),
    };
    validate_artifact_content(&current.r#type, next_html, next_css, next_js)?;

    let html_changed = patch
        .html
        .as_ref()
        .map(|h| h != &current.html)
        .unwrap_or(false);
    let next_name = patch
        .name
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(&current.name);
    let next_desc = patch.description.or_else(|| current.description.clone());
    let next_domain = patch
        .domain
        .map(|d| d.trim().to_ascii_lowercase())
        .or_else(|| current.domain.clone());
    let next_cms_id = patch.cms_id.or_else(|| current.cms_id.clone());
    let next_cms_slug = patch.cms_slug.or_else(|| current.cms_slug.clone());
    let next_schema = patch.schema.as_deref().unwrap_or(&current.schema);
    let next_metadata = patch.metadata.as_deref().unwrap_or(&current.metadata);
    let next_collection = patch.collection.as_deref().unwrap_or(&current.collection);
    let next_thumb = patch.thumbnail_url.or_else(|| current.thumbnail_url.clone());
    let next_session = patch.session_id.or_else(|| current.session_id.clone());
    let next_archived = patch.is_archived.unwrap_or(current.is_archived);
    let next_posted = patch.is_posted.unwrap_or(current.is_posted);
    let next_slug = match patch.slug {
        Some(s) => {
            let clean = s.trim();
            if clean.is_empty() {
                None
            } else {
                Some(slugify_artifact(clean))
            }
        }
        None => current.slug.clone(),
    };
    let next_export_url = if html_changed {
        None
    } else {
        current.export_url.clone()
    };
    let active_uid = state.get_current_user_id().await;
    let next_updated_by = patch
        .updated_by
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(&active_uid)
        .to_string();

    let updated = conn
        .execute(
            "UPDATE artifacts
             SET name = ?1, description = ?2, domain = ?3, cms_id = ?4, cms_slug = ?5,
                 html = ?6, css = ?7, js = ?8, schema = ?9, metadata = ?10, collection = ?11,
                 thumbnail_url = ?12, session_id = ?13, slug = ?14, is_posted = ?15, is_archived = ?16, export_url = ?17,
                 updated_by = ?18, rev = rev + 1, updated_at = strftime('%s','now')
             WHERE id = ?19 AND profile_id = ?20 AND rev = ?21",
            crate::turso_params![
                next_name.to_string(),
                next_desc,
                next_domain,
                next_cms_id,
                next_cms_slug,
                next_html.to_string(),
                next_css.map(|s| s.to_string()),
                next_js.map(|s| s.to_string()),
                next_schema.to_string(),
                next_metadata.to_string(),
                next_collection.to_string(),
                next_thumb,
                next_session,
                next_slug,
                next_posted,
                next_archived,
                next_export_url,
                next_updated_by,
                current.id.clone(),
                profile_id.clone(),
                base_rev
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    let latest = get_artifact_internal(&conn, &profile_id, &current.id).await?;
    Ok(UpdateArtifactResult {
        conflict: updated == 0,
        artifact: latest,
    })
}

#[tauri::command]
pub async fn archive_artifact(
    id: String,
    archived: Option<bool>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<ArtifactRow, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let current = get_artifact_internal(&conn, &profile_id, &id).await?;
    let flag: i64 = if archived.unwrap_or(true) { 1 } else { 0 };
    let active_uid = state.get_current_user_id().await;
    conn.execute(
        "UPDATE artifacts SET is_archived = ?1, updated_by = ?2, updated_at = strftime('%s','now') WHERE id = ?3 AND profile_id = ?4",
        crate::turso_params![flag, active_uid, current.id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;
    get_artifact_internal(&conn, &profile_id, &current.id).await
}

#[tauri::command]
pub async fn delete_artifact(
    id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    ensure_artifacts_schema(&conn).await?;

    conn.execute(
        "DELETE FROM artifacts WHERE id = ?1 AND profile_id = ?2",
        crate::turso_params![id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn revert_artifact(
    id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<ArtifactRow, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let current = get_artifact_internal(&conn, &profile_id, &id).await?;
    let prev = current
        .prev_html
        .clone()
        .ok_or_else(|| "No previous agent version available to revert to.".to_string())?;

    let active_uid = state.get_current_user_id().await;
    conn.execute(
        "UPDATE artifacts SET html = ?1, prev_html = NULL, export_url = NULL, updated_by = ?2, rev = rev + 1, updated_at = strftime('%s','now') WHERE id = ?3 AND profile_id = ?4",
        crate::turso_params![prev, active_uid, current.id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    get_artifact_internal(&conn, &profile_id, &current.id).await
}

#[tauri::command]
pub async fn publish_artifact(
    id: String,
    slug: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<ArtifactRow, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    publish_artifact_internal(&conn, &profile_id, &id, slug.as_deref()).await
}

#[tauri::command]
pub async fn unpublish_artifact(
    id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<ArtifactRow, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let current = get_artifact_internal(&conn, &profile_id, &id).await?;

    let active_uid = state.get_current_user_id().await;
    conn.execute(
        "UPDATE artifacts SET is_published = 0, updated_by = ?1, updated_at = strftime('%s','now') WHERE id = ?2 AND profile_id = ?3",
        crate::turso_params![active_uid, current.id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    get_artifact_internal(&conn, &profile_id, &current.id).await
}

#[tauri::command]
pub async fn get_artifact_share_info(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<ArtifactShareInfo, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let cf_connected = crate::commands::deploy::load_cloudflare_connection(&conn, &profile_id)
        .await
        .is_ok();

    let mut profile_slug = String::new();
    if let Ok(mut rows) = conn
        .query(
            "SELECT slug FROM profiles WHERE id = ?1 LIMIT 1",
            crate::turso_params![profile_id.clone()],
        )
        .await
    {
        if let Ok(Some(row)) = rows.next().await {
            profile_slug = row.get::<String>(0).unwrap_or_default();
        }
    }

    let mut site_url: Option<String> = None;
    let mut worker_deployed = false;
    let org_id = {
        let org = state.organization.read().await;
        org.as_ref().map(|o| o.id.clone())
    };
    if let Some(oid) = org_id {
        if let Ok(cdb) = state.cdb().await {
            if let Ok(deps) = cdb.get_deployments(&oid).await {
                if let Some(dep) = deps.into_iter().find(|d| d.profile_id == profile_id) {
                    worker_deployed = dep.status == "active" || dep.cf_deployment_url.is_some();
                    if let Some(custom) = dep.custom_domain.filter(|s| !s.trim().is_empty()) {
                        site_url = Some(if custom.starts_with("http") {
                            custom
                        } else {
                            format!("https://{custom}")
                        });
                    } else if let Some(cf_url) = dep.cf_deployment_url.filter(|s| !s.trim().is_empty()) {
                        site_url = Some(cf_url);
                    }
                }
            }
        }
    }

    Ok(ArtifactShareInfo {
        cloudflare_connected: cf_connected,
        worker_deployed,
        site_url,
        profile_slug,
    })
}

// ── Desktop HyperFrames Render & Studio Commands ──────────────────────────────

#[cfg(not(any(target_os = "android", target_os = "ios")))]
fn artifact_workspace_dir(profile_id: &str, artifact_id: &str) -> std::path::PathBuf {
    let home = dirs::home_dir().unwrap_or_else(|| std::path::PathBuf::from("."));
    home.join(".businesskit")
        .join("profiles")
        .join(profile_id)
        .join("output")
        .join("artifacts")
        .join(artifact_id)
}

#[cfg(not(any(target_os = "android", target_os = "ios")))]
fn inject_render_csp_into_head(html: &str) -> String {
    let csp_meta = "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src https: data: blob:; media-src https: blob:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; connect-src 'none'; script-src 'unsafe-inline';\">";
    let lower = html.to_ascii_lowercase();
    if let Some(idx) = lower.find("<head>") {
        let mut out = html.to_string();
        out.insert_str(idx + "<head>".len(), &format!("\n{csp_meta}"));
        out
    } else if let Some(idx) = lower.find("<head ") {
        if let Some(gt) = lower[idx..].find('>') {
            let mut out = html.to_string();
            out.insert_str(idx + gt + 1, &format!("\n{csp_meta}"));
            out
        } else {
            format!("{csp_meta}\n{html}")
        }
    } else {
        format!("<head>\n{csp_meta}\n</head>\n{html}")
    }
}

pub async fn render_artifact_video_internal(
    conn: &TursoConn,
    profile_id: &str,
    id: &str,
    app_handle: Option<&tauri::AppHandle>,
) -> Result<RenderArtifactResult, String> {
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = (conn, profile_id, id, app_handle);
        return Err("Video rendering is only supported on desktop.".to_string());
    }

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        use std::io::{BufRead, BufReader};
        use std::process::{Command, Stdio};
        // (scoped emits use crate::emit_to_profile_bg)

        let current = get_artifact_internal(conn, profile_id, id).await?;
        if current.r#type != "video" {
            return Err("Only 'video' artifacts can be rendered to MP4.".to_string());
        }

        let composed = compose_artifact_html(
            &current.r#type,
            &current.name,
            &current.html,
            current.css.as_deref(),
            current.js.as_deref(),
            None,
            false,
        )?;
        if contains_external_script_src(&composed) {
            return Err(
                "External <script src=\"...\"> tags are rejected in video render compositions."
                    .to_string(),
            );
        }

        let render_html = inject_render_csp_into_head(&composed);
        let work_dir = artifact_workspace_dir(profile_id, &current.id);
        let render_dir = work_dir.join("render");
        std::fs::create_dir_all(&render_dir)
            .map_err(|e| format!("Failed to create render dir: {e}"))?;
        let index_path = render_dir.join("index.html");
        std::fs::write(&index_path, render_html.as_bytes())
            .map_err(|e| format!("Failed to write render index.html: {e}"))?;
        let out_mp4 = work_dir.join("out.mp4");

        if let Some(app) = app_handle {
            crate::emit_to_profile_bg(
                app,
                profile_id,
                "artifact:render-progress",
                serde_json::json!({
                    "id": current.id,
                    "progress": 0.0,
                    "status": "starting",
                    "message": "Starting HyperFrames render..."
                }),
            );
        }

        let mut cmd = Command::new("npx");
        cmd.args([
            "--yes",
            "hyperframes@0.10.10",
            "render",
            render_dir.to_string_lossy().as_ref(),
            "-o",
            out_mp4.to_string_lossy().as_ref(),
        ])
        .env("HYPERFRAMES_NO_TELEMETRY", "1")
        .env("DO_NOT_TRACK", "1")
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

        let mut child = cmd
            .spawn()
            .map_err(|e| format!("Failed to spawn npx hyperframes@0.10.10 render: {e}"))?;

        let mut logs = Vec::new();
        if let Some(stdout) = child.stdout.take() {
            let reader = BufReader::new(stdout);
            for line in reader.lines().map_while(Result::ok) {
                if let Some(rest) = line.strip_prefix("@hf-progress") {
                    if let Some(app) = app_handle {
                        let parsed = serde_json::from_str::<serde_json::Value>(rest.trim())
                            .unwrap_or_else(|_| serde_json::json!({ "raw": rest.trim() }));
                        crate::emit_to_profile_bg(
                            app,
                            profile_id,
                            "artifact:render-progress",
                            serde_json::json!({
                                "id": current.id,
                                "status": "rendering",
                                "data": parsed
                            }),
                        );
                    }
                }
                logs.push(line);
            }
        }
        if let Some(stderr) = child.stderr.take() {
            let reader = BufReader::new(stderr);
            for line in reader.lines().map_while(Result::ok) {
                logs.push(line);
            }
        }

        let status = child
            .wait()
            .map_err(|e| format!("Failed waiting on hyperframes render: {e}"))?;
        if !status.success() || !out_mp4.exists() {
            let tail = logs
                .into_iter()
                .rev()
                .take(15)
                .collect::<Vec<_>>()
                .into_iter()
                .rev()
                .collect::<Vec<_>>()
                .join("\n");
            return Err(format!("HyperFrames render failed (exit {:?}):\n{tail}", status.code()));
        }

        let mp4_bytes = std::fs::read(&out_mp4)
            .map_err(|e| format!("Failed to read rendered MP4: {e}"))?;
        let r2_cfg = crate::commands::media::get_r2_config_from_conn(conn, profile_id).await;
        let cf_token = crate::commands::media::get_stored_cf_token_from_conn(conn).await;

        let mut r2_uploaded = false;
        let mut warning = None;
        if r2_cfg.is_configured {
            if let Some(pub_url) = r2_cfg
                .public_url
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty() && *s != "null")
            {
                let key = format!("artifacts/{}/export-r{}.mp4", current.id, current.rev);
                match crate::commands::media::upload_bytes_to_r2(
                    &r2_cfg,
                    &key,
                    &mp4_bytes,
                    "video/mp4",
                    cf_token.as_deref(),
                )
                .await
                {
                    Ok(()) => {
                        let clean_pub = pub_url.trim_end_matches('/');
                        let export_url = format!("{clean_pub}/{key}");
                        conn.execute(
                            "UPDATE artifacts SET export_url = ?1, updated_at = strftime('%s','now') WHERE id = ?2 AND profile_id = ?3",
                            crate::turso_params![export_url, current.id.clone(), profile_id],
                        )
                        .await
                        .map_err(|e| e.to_string())?;
                        r2_uploaded = true;
                    }
                    Err(e) => {
                        warning = Some(format!("Rendered locally, but R2 upload failed: {e}"));
                    }
                }
            } else {
                warning = Some("Rendered locally, but R2 public URL is not configured.".to_string());
            }
        } else {
            warning = Some(
                "Rendered locally, but Cloudflare R2 is not configured for public video hosting."
                    .to_string(),
            );
        }

        if let Some(app) = app_handle {
            crate::emit_to_profile_bg(
                app,
                profile_id,
                "artifact:render-progress",
                serde_json::json!({
                    "id": current.id,
                    "progress": 100.0,
                    "status": "completed",
                    "r2Uploaded": r2_uploaded
                }),
            );
        }

        let updated = get_artifact_internal(conn, profile_id, &current.id).await?;
        Ok(RenderArtifactResult {
            artifact: updated,
            local_path: out_mp4.to_string_lossy().to_string(),
            r2_uploaded,
            warning,
        })
    }
}

#[tauri::command]
pub async fn render_artifact_video(
    id: String,
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<RenderArtifactResult, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    render_artifact_video_internal(&conn, &profile_id, &id, Some(&app)).await
}

#[tauri::command]
pub async fn open_artifact_in_studio(
    id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<StudioPreviewInfo, String> {
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = (id, state);
        return Err("HyperFrames Studio is only available on desktop.".to_string());
    }

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        state.require_license_for_window(window.label()).await?;
        let profile_id = state.require_profile_for_window(window.label()).await?;
        let db = state.require_user_db_for_window(window.label()).await?;
        let conn = db.conn().map_err(|e| e.to_string())?;
        let current = get_artifact_internal(&conn, &profile_id, &id).await?;

        let studio_dir = artifact_workspace_dir(&profile_id, &current.id);
        std::fs::create_dir_all(&studio_dir)
            .map_err(|e| format!("Failed to create Studio directory: {e}"))?;
        let html_path = studio_dir.join("index.html");
        let composed = compose_artifact_html(
            &current.r#type,
            &current.name,
            &current.html,
            current.css.as_deref(),
            current.js.as_deref(),
            None,
            false,
        )?;
        std::fs::write(&html_path, composed.as_bytes())
            .map_err(|e| format!("Failed to write Studio index.html: {e}"))?;

        let port = 4780 + (current.id.bytes().fold(0u16, |acc, b| acc.wrapping_add(b as u16)) % 100);
        let dir_arg = studio_dir.to_string_lossy().to_string();
        let port_str = port.to_string();
        std::process::Command::new("npx")
            .args([
                "--yes",
                "hyperframes@0.10.10",
                "preview",
                &dir_arg,
                "--port",
                &port_str,
            ])
            .env("HYPERFRAMES_NO_TELEMETRY", "1")
            .env("DO_NOT_TRACK", "1")
            .stdin(std::process::Stdio::null())
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .spawn()
            .map_err(|e| format!("Failed to launch HyperFrames Studio preview: {e}"))?;

        let url = format!("http://127.0.0.1:{port}");
        let _ = open::that(&url);

        Ok(StudioPreviewInfo {
            id: current.id,
            dir: dir_arg,
            html_path: html_path.to_string_lossy().to_string(),
            url,
        })
    }
}

#[tauri::command]
pub async fn pull_artifact_from_studio(
    id: String,
    base_rev: Option<i64>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<UpdateArtifactResult, String> {
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = (id, base_rev, state);
        return Err("HyperFrames Studio pull is only available on desktop.".to_string());
    }

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        state.require_license_for_window(window.label()).await?;
        let profile_id = state.require_profile_for_window(window.label()).await?;
        let db = state.require_user_db_for_window(window.label()).await?;
        let conn = db.conn().map_err(|e| e.to_string())?;
        let current = get_artifact_internal(&conn, &profile_id, &id).await?;

        let html_path = artifact_workspace_dir(&profile_id, &current.id).join("index.html");
        let pulled = std::fs::read_to_string(&html_path)
            .map_err(|e| format!("Could not read Studio file '{}': {e}", html_path.display()))?;
        validate_artifact_content(&current.r#type, &pulled, None, None)?;

        let active_uid = state.get_current_user_id().await;
        let rev_to_use = base_rev.unwrap_or(current.rev);
        let updated = conn
            .execute(
                "UPDATE artifacts SET html = ?1, export_url = NULL, updated_by = ?2, rev = rev + 1, updated_at = strftime('%s','now') WHERE id = ?3 AND profile_id = ?4 AND rev = ?5",
                crate::turso_params![pulled, active_uid, current.id.clone(), profile_id.clone(), rev_to_use],
            )
            .await
            .map_err(|e| e.to_string())?;
        let latest = get_artifact_internal(&conn, &profile_id, &current.id).await?;
        Ok(UpdateArtifactResult {
            conflict: updated == 0,
            artifact: latest,
        })
    }
}

#[tauri::command]
pub async fn check_hyperframes_setup() -> Result<HyperframesSetupStatus, String> {
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        return Ok(HyperframesSetupStatus {
            supported: false,
            node_ok: false,
            node_version: None,
            ffmpeg_ok: false,
            ffprobe_ok: false,
            hyperframes_ok: false,
            hyperframes_version: None,
            message: Some("Video rendering requires desktop.".to_string()),
        });
    }

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        use std::process::Command;

        let node_out = Command::new("node").arg("-v").output().ok();
        let node_version = node_out
            .as_ref()
            .filter(|o| o.status.success())
            .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string());
        let node_ok = node_version
            .as_deref()
            .and_then(|v| {
                let clean = v.trim_start_matches('v');
                let mut parts = clean.split('.');
                let maj: u64 = parts.next()?.parse().ok()?;
                let min: u64 = parts.next()?.parse().ok()?;
                Some(maj > 22 || (maj == 22 && min >= 19))
            })
            .unwrap_or(false);

        let ffmpeg_ok = Command::new("ffmpeg")
            .arg("-version")
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false);
        let ffprobe_ok = Command::new("ffprobe")
            .arg("-version")
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false);

        let hf_out = Command::new("npx")
            .args(["--no-install", "hyperframes@0.10.10", "--version"])
            .output()
            .ok();
        let hyperframes_version = hf_out
            .as_ref()
            .filter(|o| o.status.success())
            .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
            .filter(|s| !s.is_empty());
        let hyperframes_ok = hyperframes_version.is_some();

        Ok(HyperframesSetupStatus {
            supported: true,
            node_ok,
            node_version,
            ffmpeg_ok,
            ffprobe_ok,
            hyperframes_ok,
            hyperframes_version,
            message: None,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_validate_artifact_content_rejects_oversize_and_base64() {
        assert!(validate_artifact_content("report", "<h1>Ok</h1>", None, None).is_ok());
        assert!(validate_artifact_content("carousel", "<section class=\"slide\">Hi</section>", None, None).is_ok());
        assert!(validate_artifact_content("invalid", "<h1>No</h1>", None, None).is_err());
        assert_eq!(normalize_artifact_type("carousels").unwrap(), "carousel");

        let big = "a".repeat(MAX_ARTIFACT_HTML_BYTES + 1);
        assert!(validate_artifact_content("report", &big, None, None).is_err());

        let b64 = "<img src=\"data:image/png;base64,AAAA\" />";
        assert!(validate_artifact_content("report", b64, None, None).is_err());
    }

    #[test]
    fn test_compose_strips_comments_and_notes_and_injects_slides_runtime() {
        let html = r#"<!DOCTYPE html><html><head><title>Deck</title></head><body><section class="slide"><h1 data-comment="make bigger">Hi</h1><aside class="notes">Secret note</aside></section></body></html>"#;
        let published = compose_artifact_html("slides", "Deck", html, None, None, None, true).unwrap();
        assert!(!published.contains("data-comment"));
        assert!(!published.contains("Secret note"));
        assert!(published.contains("bk-deck-hud"));
        assert!(published.contains("ArrowRight"));

        let carousel_pub = compose_artifact_html("carousel", "Carousel", html, None, None, None, true).unwrap();
        assert!(!carousel_pub.contains("data-comment"));
        assert!(carousel_pub.contains("bk-deck-hud"));
    }

    #[test]
    fn test_compose_strips_comments_and_notes_with_utf8_boundaries() {
        let html = "<!DOCTYPE html><html><body><p>Hello — world 🚀 ₹1,200 ’test’</p><div data-comment=\"fix spacing — 🚀\">Done — ✨</div></body></html>";
        let published = compose_artifact_html("report", "Q4 — Report 🚀", html, None, None, None, true).unwrap();
        assert!(!published.contains("data-comment"));
        assert!(published.contains("Hello — world 🚀 ₹1,200 ’test’"));
        assert!(published.contains("<div>Done — ✨</div>"));
    }

    #[test]
    fn test_external_script_detection() {
        assert!(contains_external_script_src(r#"<script src="https://evil.com/x.js"></script>"#));
        assert!(!contains_external_script_src(r#"<script>console.log(1)</script>"#));
    }
}
