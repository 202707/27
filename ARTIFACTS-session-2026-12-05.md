# Artifacts Studio — Session Summary (2026-12-05)

End-to-end summary of the **Artifacts Studio** app across the BusinessKit frontend (`src/`), Rust desktop/agent runtime (`src-tauri/`), and `@businesskit/agent` MCP kit (`businesskit-agent/`).

---

## 1. Supported Artifact Types & HTML Contracts

Four artifact types stored as single self-contained HTML5 documents in the `artifacts` table:

| Type | Root / Structure | Canvas & Runtime Behavior |
|---|---|---|
| `report` | Semantic HTML5 (`<main class="report-shell">` + `<section class="report-section" data-section-title="...">`) | Full-width webpage sections, inline `<style>`, `@media print` PDF export |
| `slides` | Multi-slide `<section class="slide" data-section-title="...">` (`1920x1080`) + `<aside class="notes">` | Scaled slide canvas, speaker notes stripped & HUD navigation injected on publish |
| `carousel` | Multi-card `<section class="slide" data-section-title="...">` with `domain: "social"` & `metadata` (`aspectRatio`, `platform`, `caption`) | Supports `4:5` (`1080x1350`), `1:1` (`1080x1080`), `9:16` (`1080x1920`), `16:9` (`1920x1080`), signature footer & horizontal bottom strip (`ed-thumbs`) |
| `video` | HyperFrames composition (`data-composition-id`, `data-start`, `data-duration`, `data-width`, `data-height`) with timed `.clip` layers (`data-start`, `data-duration`, `data-track-index`) | Multi-track timeline + scrubber, CSS `@keyframes` / Web Animations API motion, desktop MP4 render via `hyperframes@0.10.10` CLI & FFmpeg |

Security invariants enforced across UI, Rust, and MCP tools:
- `html <= 2 MB` (`MAX_ARTIFACT_HTML_BYTES = 2 * 1024 * 1024`)
- No GSAP (`gsap`, `ScrollTrigger`, `addGsapTween`)
- No external `<script src="...">` tags
- No base64-encoded media (`data:image/...;base64,...`, `data:video/...;base64,...`, `data:audio/...;base64,...`) — R2/CDN HTTPS URLs only

---

## 2. Database Schema

Defined in `src-tauri/src/db/schema/artifacts.rs` and auto-ensured/migrated by `ensure_artifacts_schema`:
- Table: `artifacts` (`id`, `profile_id`, `user_id`, `updated_by`, `name`, `description`, `type`, `domain`, `cms_id`, `cms_slug`, `thumbnail_url`, `html`, `css`, `js`, `schema`, `metadata`, `source`, `source_id`, `source_type`, `collection`, `agent_id`, `session_id`, `rev`, `prev_html`, `slug`, `is_published`, `is_archived`, `published_html`, `published_at`, `export_url`, `created_at`, `updated_at`)
- Indexes: `idx_artifacts_profile`, `idx_artifacts_domain`, unique `idx_artifacts_slug`
- Optimistic concurrency (`rev` guard on saves & `artifact_edit`) + one-step AI undo (`prev_html`)

---

## 3. Frontend Studio UI (`src/`)

### Routes
- `src/routes/dashboard/artifacts/index.tsx` — Artifacts hub list, type filtering, starter template picker, and agent quick-create launcher.
- `src/routes/dashboard/artifacts/edit/index.tsx` — Full visual studio editor:
  - Header controls: undo/redo + session version history, Undo AI revert, Notes/comment mode, Save, Present, Social Post (carousels), Share, desktop `Open in Studio` / `Pull` (for `video`), Export, and mobile/desktop panel toggles (`.ed-rail-toggle-btn` kept accessible on mobile via `<SlideOver placement="left">`).
  - Video desktop layout: right sidebar (`Chat` / `Design` / `Code`) defaults to full height with timeline docked below the canvas (`timelineExpanded = false`), plus a desktop toggle (`LuMaximize2` / `LuMinimize2`) to expand the timeline full width.
  - Deck/carousel bottom thumbnail strip (`.ed-thumbs` / `.ed-thumb-strip`) rendered as a horizontally scrollable flex box.

### Core Modules & Components
- `src/lib/artifacts/templates.ts` — Starter presets (`10s Product Showcase`, `Product Launch Teaser`, `LinkedIn Playbook`, `Executive Business Snapshot`, `Quarterly Priorities Deck`, etc.).
- `src/lib/artifacts/sandbox.ts`, `bridge.ts`, `sdk-client.ts`, `os-shim.ts`, `social-icons.ts` — Sandboxed iframe preview (`sandbox="allow-scripts"` + CSP), `data-hf-id` stamping & strict `postMessage` bridge, headless `@hyperframes/sdk@0.10.10` integration.
- `src/components/artifacts/ArtifactVideoPlayer.tsx` — Timeline-synced video composition playback preview.
- `src/components/artifacts/ArtifactVideoTimeline.tsx` — Scrubbing, drag/trim clips, cross-track movement, track hide/show eye toggle, track up/down swap, `-` / `->|<-` / `+` timeline zoom controls (`timelineZoom` `0.5x`–`4x`), icon-only clip buttons + unpinned scrollable track column on mobile (`<= 768px`), desktop full-width expand toggle.
- `src/components/artifacts/ArtifactDesignPanel.tsx` & `ArtifactCaptionPanel.tsx` — Element typography, layout/padding/margin inspection, and social caption tools.
- `src/components/artifacts/ArtifactAgentChat.tsx` — Embedded AI studio copilot scoped to `domain: "artifacts"`, passing `[Context: artifact_id, type, base_rev, current_slide/current_time, selected_data_hf_id, selected_comment]`.
- `src/components/artifacts/ArtifactPresentModal.tsx`, `ArtifactExportModal.tsx`, `ArtifactShareModal.tsx`, `ArtifactSocialPostModal.tsx` — Presentation, PDF/MP4 export, public publish (`/a/{slug}`), and social drafting modals.

---

## 4. Rust Desktop Backend & Native Agent System (`src-tauri/`)

### Artifacts IPC (`src-tauri/src/commands/artifacts.rs`)
- CRUD, optimistic concurrency `rev`, `publish_artifact_internal`, `unpublish_artifact`, `get_artifact_share_info`.
- Desktop HyperFrames CLI integration: `check_hyperframes_setup`, `render_artifact_video_internal` (renders MP4 and uploads to R2 to populate `export_url`), `open_artifact_in_studio`, `pull_artifact_from_studio`.

### Agent Tools, Prompts, Bots & Commands (`src-tauri/src/commands/agents/`)
- `tools/artifacts.rs` & `tools/mod.rs` (8 artifacts tools in `registry()` = `108` total shared tools):
  - `artifact_list`, `artifact_get`, `artifact_create`, `artifact_edit` (all-or-nothing search/replace with `base_rev` conflict check + `prev_html`), `artifact_publish` (`awaiting_approval` task queue; enforces rendered `export_url` for videos), `artifact_unpublish`, `artifact_render`, `artifact_list_media` (queries `media` library for hosted R2/CDN image/video/audio URLs).
- `prompts/mod.rs` & `prompts/artifacts.rs`:
  - `artifacts` included in default `installed_apps` so both scoped (`domain="artifacts"`) and general (`domain="all"`) hosted/CLI sessions receive `artifacts_domain_prompt`, concrete HTML/CSS skeletons for all 4 types, brand foundation context, and `/report` / `/slides` / `/carousel` / `/video` directives.
- `commands.rs`: Seeds built-in slash commands (`cmd_artifact_report`, `cmd_artifact_slides`, `cmd_artifact_video`, `cmd_artifact_carousel`).
- `bots.rs`: `is_write_tool` covers `edit` and `render`; includes `"artifacts-studio"` (`Artifacts Designer`) in `STARTER_BOTS`.
- `mcp_server.rs`: Desktop stdio MCP server exposes the full registry (`108` shared tools + `profile_list` / `profile_switch`).

---

## 5. Standalone MCP Kit & Agent Skills (`businesskit-agent/`)

- `businesskit-agent/src/tools/artifacts.ts`: 1:1 TypeScript implementation of all 8 `artifact_*` tools (`artifact_list`, `artifact_get`, `artifact_create`, `artifact_edit`, `artifact_publish`, `artifact_unpublish`, `artifact_render`, `artifact_list_media`), full schema migrations in `ensureArtifactsSchema`, and synced `tools.json` (`110` entries = `108` shared + `2` repo profile tools) + `dist/server.js`.
- `businesskit-agent/skills/artifacts/`:
  - `SKILL.md`
  - `references/html-contracts.md` (`report`, `slides`, `carousel`, `data-comment`/`data-hf-id`)
  - `references/video-hyperframes.md` (HyperFrames composition, multi-track `.clip`, hosted media/audio, CSS/WAAPI motion, render flow)
- `businesskit-agent/commands/`: `report.md`, `slides.md`, `carousel.md`, `video.md`, linked in `AGENTS.md` and `README.md`.
- `businesskit-agent/test/artifacts-contract.test.ts` & `test/tools-parity.test.ts`: Contract tests against Rust SQLite DDL + 1:1 Rust/TS/`tools.json` parity verification.
