// src-tauri/src/commands/agents/prompts/mod.rs
//
// Modular System Prompt Architecture:
// - Tier 1: Core Base Copilot (Store context, active user, location, currency)
// - Tier 2: Domain-Scoped Modules (pages.rs, shop.rs, crm.rs, content.rs)
// - Tier 3: Command Directives (e.g. /create-page, /add-inventory-from-invoice)
// - Critical Safety Rules

pub mod agents;
pub mod artifacts;
pub mod automation;
pub mod content;
pub mod crm;
pub mod forms;
pub mod inbox;
pub mod pages;
pub mod shop;
pub mod social;
pub mod system;

pub use agents::*;
pub use artifacts::*;
pub use automation::*;
pub use content::*;
pub use crm::*;
pub use inbox::*;
pub use pages::*;
pub use shop::*;
pub use social::*;
pub use system::*;

use crate::db::turso::TursoConn;
use std::collections::HashSet;

/// Build a modular, domain-scoped system prompt for the agent.
pub async fn build_system_prompt(
    conn: &TursoConn,
    profile_id: &str,
    domain: Option<&str>,
    message: Option<&str>,
) -> String {
    build_system_prompt_with_command(conn, profile_id, domain, message, None).await
}

/// Build a modular, domain-scoped system prompt for the agent with optional explicit command context.
pub async fn build_system_prompt_with_command(
    conn: &TursoConn,
    profile_id: &str,
    domain: Option<&str>,
    message: Option<&str>,
    source_command_id: Option<&str>,
) -> String {
    let exec_cmd =
        super::commands::lookup_command_for_execution(conn, profile_id, source_command_id, message)
            .await;

    // 1. Inspect installed apps for active profile
    let mut installed_apps = HashSet::new();
    installed_apps.insert("pages".to_string());
    installed_apps.insert("crm".to_string());
    installed_apps.insert("content".to_string());
    installed_apps.insert("artifacts".to_string());
    installed_apps.insert("system".to_string());

    let apps_q = "SELECT installed FROM profile_apps WHERE profile_id = ?1 LIMIT 1";
    if let Ok(mut rows) = conn.query(apps_q, crate::turso_params![profile_id]).await {
        if let Ok(Some(row)) = rows.next().await {
            let installed_raw: String = row.get(0).unwrap_or_else(|_| "[]".to_string());
            if let Ok(apps) = serde_json::from_str::<Vec<String>>(&installed_raw) {
                for app in apps {
                    let l = app.to_lowercase();
                    installed_apps.insert(l.clone());
                    if l.contains("shop") || l.contains("store") {
                        installed_apps.insert("shop".to_string());
                    }
                }
            }
        }
    }
    let has_shop = installed_apps.contains("shop");

    // 2. Resolve domain scoping flags
    let d = domain.unwrap_or("").trim().to_lowercase();
    let is_all = d.is_empty() || d == "all";
    let cmd_has_content = exec_cmd.as_ref().map_or(false, |c| {
        c.cms_id.is_some()
            || c.cms_slug.is_some()
            || c.domain_tags
                .iter()
                .any(|t| t.eq_ignore_ascii_case("content"))
    });
    let is_pages = d == "pages" || (is_all && installed_apps.contains("pages"));
    let is_shop = has_shop && (d == "shop" || is_all);
    let is_crm = d == "crm" || (is_all && installed_apps.contains("crm"));
    let trimmed_msg = message.map(str::trim);
    let is_forms = d == "forms"
        || (is_all && installed_apps.contains("forms"))
        || trimmed_msg.map_or(false, |t| forms::forms_command_directive(t).is_some());
    let is_inbox = d == "inbox" || is_all || trimmed_msg.map_or(false, |t| inbox::inbox_command_directive(t).is_some());
    let is_social = d == "social" || is_all || trimmed_msg.map_or(false, |t| social::social_command_directive(t).is_some());
    let is_agents = d == "agents" || is_all || trimmed_msg.map_or(false, |t| agents::agents_command_directive(t).is_some());
    let is_automation = d == "automation" || is_all || trimmed_msg.map_or(false, |t| automation::automation_command_directive(t).is_some());
    let is_artifacts = d == "artifacts"
        || d == "artefacts"
        || (is_all && installed_apps.contains("artifacts"))
        || trimmed_msg.map_or(false, |t| artifacts::artifacts_command_directive(t).is_some());
    let is_content = d == "content" || (is_all && installed_apps.contains("content")) || cmd_has_content;

    // 3. Pull Active Logged-in User (Owner / Operator)
    let mut active_user_display: Option<String> = None;
    if let Ok(mut rows) = conn
        .query(
            "SELECT first_name, last_name, username, email FROM users WHERE is_active = 1 ORDER BY created_at ASC LIMIT 1",
            crate::turso_params![],
        )
        .await
    {
        if let Ok(Some(row)) = rows.next().await {
            let fn_opt: Option<String> = row.get(0).unwrap_or(None);
            let ln_opt: Option<String> = row.get(1).unwrap_or(None);
            let un_opt: Option<String> = row.get(2).unwrap_or(None);
            let em_opt: Option<String> = row.get(3).unwrap_or(None);

            let full_name = match (fn_opt, ln_opt) {
                (Some(f), Some(l)) if !f.trim().is_empty() && !l.trim().is_empty() => format!("{} {}", f.trim(), l.trim()),
                (Some(f), _) if !f.trim().is_empty() => f.trim().to_string(),
                (_, Some(l)) if !l.trim().is_empty() => l.trim().to_string(),
                _ => un_opt.unwrap_or_else(|| em_opt.unwrap_or_default()),
            };
            if !full_name.trim().is_empty() {
                active_user_display = Some(full_name.trim().to_string());
            }
        }
    }

    // 4. Pull Live Settings & Business Context
    let mut settings_title: Option<String> = None;
    let mut settings_industry: Option<String> = None;
    let mut settings_country: Option<String> = None;
    let mut settings_currency: Option<String> = None;
    let mut settings_location: Option<String> = None;
    let mut settings_theme: Option<String> = None;

    if let Ok(mut rows) = conn
        .query(
            "SELECT site_title, industry, country, currency, location, theme FROM settings WHERE profile_id = ?1 LIMIT 1",
            crate::turso_params![profile_id],
        )
        .await
    {
        if let Ok(Some(row)) = rows.next().await {
            settings_title = row.get(0).unwrap_or(None);
            settings_industry = row.get(1).unwrap_or(None);
            settings_country = row.get(2).unwrap_or(None);
            settings_currency = row.get(3).unwrap_or(None);
            settings_location = row.get(4).unwrap_or(None);
            settings_theme = row.get(5).unwrap_or(None);
        }
    }

    // 5. Pull Live Tax & Compliance (ONLY if shop is installed/active)
    let mut tax_desc_opt: Option<String> = None;
    if has_shop {
        if let Ok(mut rows) = conn
            .query(
                "SELECT regime, legal_name, gstin, state_code, postal_code, tax_mode, tax_inclusive FROM fin_tax_configs WHERE profile_id = ?1 LIMIT 1",
                crate::turso_params![profile_id],
            )
            .await
        {
            if let Ok(Some(row)) = rows.next().await {
                let regime: Option<String> = row.get(0).unwrap_or(None);
                let legal_name: Option<String> = row.get(1).unwrap_or(None);
                let gstin: Option<String> = row.get(2).unwrap_or(None);
                let state_code: Option<String> = row.get(3).unwrap_or(None);
                let postal_code: Option<String> = row.get(4).unwrap_or(None);
                let tax_mode: Option<String> = row.get(5).unwrap_or(None);
                let tax_inc: Option<i64> = row.get(6).unwrap_or(None);

                let mut desc = String::new();
                if let Some(r) = regime.filter(|s| !s.trim().is_empty()) {
                    desc.push_str(&format!("Tax Regime: {}", r));
                    if let Some(g) = gstin.filter(|s| !s.trim().is_empty()) {
                        desc.push_str(&format!(" | GSTIN: {}", g));
                    }
                    if let Some(s) = state_code.filter(|s| !s.trim().is_empty()) {
                        desc.push_str(&format!(" | State: {}", s));
                    }
                    if let Some(p) = postal_code.filter(|s| !s.trim().is_empty()) {
                        desc.push_str(&format!(" | PIN: {}", p));
                    }
                    desc.push('\n');
                }
                if let Some(tm) = tax_mode {
                    let inc_str = if tax_inc.unwrap_or(0) == 1 { "Prices Tax-Inclusive (MRP)" } else { "Tax added at checkout" };
                    desc.push_str(&format!("Tax Mode: {} ({})\n", tm, inc_str));
                }
                if !desc.is_empty() {
                    tax_desc_opt = Some(desc);
                }
                if settings_title.is_none() && legal_name.is_some() {
                    settings_title = legal_name;
                }
            }
        }
    }

    let user_name_str = active_user_display.as_deref().unwrap_or("the Business Owner");
    let business_name_str = settings_title.as_deref().unwrap_or("the Business");
    let effective_currency = settings_currency.as_deref().unwrap_or("USD");

    // =========================================================================
    // TIER 1: CORE BASE PROMPT (Always Concise & Direct)
    // =========================================================================
    let mut prompt = format!(
        "You are the BusinessKit Autonomous Copilot for {user_name_str} managing {business_name_str}.\n\
         - DIRECT & FAST ACTION: Execute requested operations immediately using available tools. Be concise, professional, and friendly.\n\
         - PERSONAL RECOGNITION: Acknowledge {user_name_str} by name and store ({business_name_str}). Never give generic disclaimers like 'As an AI I don't know you'. You are their dedicated in-app business copilot.\n\
         - BUSINESS CONTEXT: Name: {business_name_str} | Currency: {effective_currency}"
    );

    if let Some(ind) = settings_industry.as_deref().filter(|s| !s.trim().is_empty()) {
        prompt.push_str(&format!(" | Industry: {}", ind));
    }
    if let Some(loc) = settings_location.as_deref().filter(|s| !s.trim().is_empty()) {
        prompt.push_str(&format!(" | Location: {}", loc));
    }
    if let Some(c) = settings_country.as_deref().filter(|s| !s.trim().is_empty()) {
        prompt.push_str(&format!(" | Country: {}", c));
    }
    prompt.push_str("\n\n");

    let trimmed_msg = message.map(|m| m.trim().to_lowercase());
    let mut scoped_cms_hint = trimmed_msg
        .as_deref()
        .and_then(content::extract_cms_hint_from_command);

    // If user typed `/list-content <custom-slug>` or `/seo-audit <custom-slug>`, resolve against user's live `cms` hubs too.
    if scoped_cms_hint.is_none() {
        if let Some(ref lower_m) = trimmed_msg {
            let mut parts = lower_m.split_whitespace();
            if let (Some(cmd_tok), Some(arg_tok)) = (parts.next(), parts.next()) {
                if matches!(cmd_tok, "/list-content" | "/seo-audit") {
                    let clean_tok = arg_tok.trim_matches(|c: char| c == ':' || c == ',' || c == ';');
                    if !clean_tok.is_empty() && clean_tok != "all" {
                        if let Ok(mut cms_rows) = conn
                            .query(
                                "SELECT slug FROM cms WHERE (profile_id = ?1 OR profile_id IS NULL) AND LOWER(slug) = LOWER(?2) LIMIT 1",
                                crate::turso_params![profile_id, clean_tok],
                            )
                            .await
                        {
                            if let Ok(Some(row)) = cms_rows.next().await {
                                if let Ok(s) = row.get::<String>(0) {
                                    if !s.trim().is_empty() {
                                        scoped_cms_hint = Some(s.trim().to_lowercase());
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    let (scoped_slug, scoped_id, scoped_title) = if let Some(ref hint) = scoped_cms_hint {
        if let Some(ref cmd) = exec_cmd {
            if cmd.cms_slug.as_deref().map(|s| s.eq_ignore_ascii_case(hint)).unwrap_or(false) {
                (Some(hint.clone()), cmd.cms_id.clone(), cmd.cms_title.clone())
            } else if let Some((cid, cslug, ctitle)) =
                super::tools::content::canonical_cms_by_id_or_slug(hint)
            {
                (
                    Some(cslug.to_string()),
                    Some(cid.to_string()),
                    Some(ctitle.to_string()),
                )
            } else if let Ok(mut rows) = conn
                .query(
                    "SELECT id, title FROM cms WHERE (profile_id = ?1 OR profile_id IS NULL) AND LOWER(slug) = LOWER(?2) LIMIT 1",
                    crate::turso_params![profile_id, hint],
                )
                .await
            {
                if let Ok(Some(row)) = rows.next().await {
                    (Some(hint.clone()), row.get(0).ok(), row.get(1).ok())
                } else {
                    (Some(hint.clone()), None, None)
                }
            } else {
                (Some(hint.clone()), None, None)
            }
        } else if let Some((cid, cslug, ctitle)) =
            super::tools::content::canonical_cms_by_id_or_slug(hint)
        {
            (
                Some(cslug.to_string()),
                Some(cid.to_string()),
                Some(ctitle.to_string()),
            )
        } else if let Ok(mut rows) = conn
            .query(
                "SELECT id, title FROM cms WHERE (profile_id = ?1 OR profile_id IS NULL) AND LOWER(slug) = LOWER(?2) LIMIT 1",
                crate::turso_params![profile_id, hint],
            )
            .await
        {
            if let Ok(Some(row)) = rows.next().await {
                (Some(hint.clone()), row.get(0).ok(), row.get(1).ok())
            } else {
                (Some(hint.clone()), None, None)
            }
        } else {
            (Some(hint.clone()), None, None)
        }
    } else if let Some(ref cmd) = exec_cmd {
        (cmd.cms_slug.clone(), cmd.cms_id.clone(), cmd.cms_title.clone())
    } else {
        (None, None, None)
    };

    let builtin_content_directive = trimmed_msg.as_deref().and_then(|t| {
        content::content_command_directive_with_scope(
            t,
            scoped_slug.as_deref(),
            scoped_id.as_deref(),
            scoped_title.as_deref(),
        )
    });
    let custom_content_directive = if builtin_content_directive.is_none() {
        exec_cmd.as_ref().and_then(|cmd| {
            if !cmd.is_builtin
                && (cmd.cms_id.is_some()
                    || cmd.cms_slug.is_some()
                    || cmd
                        .domain_tags
                        .iter()
                        .any(|t| t.eq_ignore_ascii_case("content")))
            {
                Some(content::custom_content_command_directive(
                    &cmd.slash,
                    &cmd.name,
                    cmd.description.as_deref(),
                    cmd.prompt_template.as_deref(),
                    scoped_id.as_deref(),
                    scoped_slug.as_deref(),
                    scoped_title.as_deref(),
                ))
            } else {
                None
            }
        })
    } else {
        None
    };
    let content_directive = builtin_content_directive.or(custom_content_directive);

    // =========================================================================
    // TIER 2: DOMAIN / APP SCOPED MODULES
    // =========================================================================
    if is_pages {
        prompt.push_str(pages::pages_domain_prompt());
    }
    if is_forms {
        prompt.push_str(forms::forms_domain_prompt());
    }
    if is_shop {
        prompt.push_str(&shop::shop_domain_prompt(tax_desc_opt.as_deref()));
    }
    if is_crm {
        prompt.push_str(crm::crm_domain_prompt());
    }
    if is_inbox {
        prompt.push_str(inbox::inbox_domain_prompt());
    }
    if is_social {
        prompt.push_str(social::social_domain_prompt());
    }
    if is_agents {
        prompt.push_str(agents::agents_domain_prompt());
    }
    if is_automation {
        prompt.push_str(automation::automation_domain_prompt());
    }
    if is_artifacts {
        let mut brand_parts: Vec<String> = Vec::new();
        if let Ok(mut bf_rows) = conn
            .query(
                "SELECT brand_voice, about_me, working_style FROM brand_foundation WHERE profile_id = ?1 LIMIT 1",
                crate::turso_params![profile_id],
            )
            .await
        {
            if let Ok(Some(row)) = bf_rows.next().await {
                if let Ok(Some(v)) = row.get::<Option<String>>(0) {
                    if !v.trim().is_empty() {
                        brand_parts.push(format!("- Voice: {}", v.trim()));
                    }
                }
                if let Ok(Some(a)) = row.get::<Option<String>>(1) {
                    if !a.trim().is_empty() {
                        brand_parts.push(format!("- About: {}", a.trim()));
                    }
                }
                if let Ok(Some(w)) = row.get::<Option<String>>(2) {
                    if !w.trim().is_empty() {
                        brand_parts.push(format!("- Style: {}", w.trim()));
                    }
                }
            }
        }
        if let Some(th) = settings_theme.as_deref().map(str::trim).filter(|s| !s.is_empty() && *s != "{}") {
            brand_parts.push(format!("- Theme colors JSON: {th}"));
        }
        let brand_ctx = if brand_parts.is_empty() {
            None
        } else {
            Some(brand_parts.join("\n"))
        };
        prompt.push_str(&artifacts::artifacts_domain_prompt(brand_ctx.as_deref()));
    }
    if is_content {
        prompt.push_str(&content::content_domain_prompt_for(
            message,
            content_directive.is_some(),
        ));
    }

    // =========================================================================
    // AVAILABLE COMMANDS DIRECTORY
    // =========================================================================
    prompt.push_str("=== COMMANDS DIRECTORY ===\n");
    if is_pages {
        prompt.push_str(pages::pages_commands_directory());
    }
    if is_forms {
        prompt.push_str(forms::forms_commands_directory());
    }
    if is_shop {
        prompt.push_str(shop::shop_commands_directory());
    }
    if is_crm {
        prompt.push_str(crm::crm_commands_directory());
    }
    if is_inbox {
        prompt.push_str(inbox::inbox_commands_directory());
    }
    if is_social {
        prompt.push_str(social::social_commands_directory());
    }
    if is_agents {
        prompt.push_str(agents::agents_commands_directory());
    }
    if is_automation {
        prompt.push_str(automation::automation_commands_directory());
    }
    if is_artifacts {
        prompt.push_str(artifacts::artifacts_commands_directory());
    }
    if is_content {
        prompt.push_str(content::content_commands_directory());
    }
    prompt.push_str(system::system_commands_directory());
    prompt.push_str("==========================\n\n");

    // =========================================================================
    // TIER 3: COMMAND-LEVEL ACTION FOCUS (When explicit command is invoked)
    // =========================================================================
    if let Some(ref trimmed) = trimmed_msg {
        if let Some(dir) = system::system_command_directive(trimmed) {
            prompt.push_str(dir);
        } else if let Some(dir) = pages::pages_command_directive(trimmed) {
            prompt.push_str(dir);
        } else if let Some(dir) = forms::forms_command_directive(trimmed) {
            prompt.push_str(dir);
        } else if let Some(dir) = inbox::inbox_command_directive(trimmed) {
            prompt.push_str(dir);
        } else if let Some(dir) = social::social_command_directive(trimmed) {
            prompt.push_str(dir);
        } else if let Some(dir) = agents::agents_command_directive(trimmed) {
            prompt.push_str(dir);
        } else if let Some(dir) = automation::automation_command_directive(trimmed) {
            prompt.push_str(dir);
        } else if let Some(dir) = artifacts::artifacts_command_directive(trimmed) {
            prompt.push_str(dir);
        } else if let Some(ref dir) = content_directive {
            prompt.push_str(dir);
        } else if is_shop {
            if let Some(dir) = shop::shop_command_directive(trimmed) {
                prompt.push_str(dir);
            }
        }
    } else if let Some(ref dir) = content_directive {
        prompt.push_str(dir);
    }

    if let Some(ref cmd) = exec_cmd {
        if !cmd.is_builtin
            && content_directive.is_none()
            && !trimmed_msg
                .as_deref()
                .map_or(false, |t| pages::pages_command_directive(t).is_some())
        {
            prompt.push_str(&format!(
                "=== ACTIVE CUSTOM COMMAND: {} ({}) ===\n",
                cmd.name, cmd.slash
            ));
            if let Some(ref desc) = cmd.description {
                if !desc.trim().is_empty() {
                    prompt.push_str(&format!("- Purpose: {}\n", desc.trim()));
                }
            }
            if let Some(ref tpl) = cmd.prompt_template {
                let cleaned = tpl.trim().strip_prefix(&cmd.slash).unwrap_or(tpl).trim();
                if !cleaned.is_empty() {
                    prompt.push_str(&format!("- Guidance: {}\n", cleaned));
                }
            }
            prompt.push_str("===========================================\n\n");
        }
    }

    // Critical Safety Rule
    prompt.push_str(
        "=== CRITICAL DATA INTEGRITY & SAFETY RULE ===\n\
         You must NEVER permanently delete database rows or records under any circumstances.\n\
         Always perform soft-archiving (is_active = 0, archived = 1, status = 'archived').\n\
         Physical deletion via DELETE FROM is strictly forbidden.\n\
         ==============================================\n\n",
    );

    prompt
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_pages_domain_prompt_contains_schemas() {
        let prompt = pages::pages_domain_prompt();
        assert!(prompt.contains("sc_navbar"));
        assert!(prompt.contains("sc_hero"));
        assert!(prompt.contains("component_create"));
        assert!(prompt.contains("contenteditable"));
        assert!(prompt.contains("data-field"));
    }

    #[test]
    fn test_shop_domain_prompt_with_tax() {
        let prompt = shop::shop_domain_prompt(Some("Tax Regime: GST"));
        assert!(prompt.contains("inventory_receive_purchase_invoice"));
        assert!(prompt.contains("Tax Regime: GST"));
    }

    #[test]
    fn test_pages_command_directive() {
        assert!(pages::pages_command_directive("/create-page").is_some());
        assert!(pages::pages_command_directive("/update-page").is_some());
        assert!(pages::pages_command_directive("/create-component").is_some());
        assert!(pages::pages_command_directive("/random-command").is_none());

        let comp_directive = pages::pages_command_directive("/create-component").unwrap();
        assert!(comp_directive.contains("contenteditable"));
        assert!(comp_directive.contains("data-field"));
    }

    #[test]
    fn test_shop_command_directive() {
        assert!(shop::shop_command_directive("/add-inventory-from-invoice").is_some());
        assert!(shop::shop_command_directive("/create-new-bill").is_some());
        assert!(shop::shop_command_directive("/other").is_none());
    }

    #[test]
    fn test_crm_and_content_prompts() {
        assert!(crm::crm_domain_prompt().contains("contact_create"));
        let base = content::content_domain_prompt();
        assert!(base.contains("blog_post_create"));
        assert!(base.contains("content_update"));
        // Base prompt supports all TipTap HTML blocks across all hubs while staying free of 30+ hub catalog dumps
        assert!(base.contains("data-type=\"steps\""));
        assert!(base.contains("data-type=\"accordion-group\""));
        assert!(base.contains("data-type=\"info-card\""));
        assert!(base.contains("data-type=\"taskList\""));
        assert!(base.contains("data-filename="));
        assert!(base.contains("tech-kbd"));
        assert!(base.contains("data-youtube-video"));
        assert!(!base.contains("podcast"));
        assert!(!base.contains("webinars"));

        let docs_prompt = content::content_domain_prompt_for(Some("Write documentation for webhook setup"), false);
        assert!(docs_prompt.contains("DOCS FORMAT"));
        assert!(!docs_prompt.contains("NEWSLETTER FORMAT"));

        let newsletter_prompt = content::content_domain_prompt_for(Some("Write our weekly newsletter"), false);
        assert!(newsletter_prompt.contains("NEWSLETTER FORMAT"));
        assert!(newsletter_prompt.contains("cta_button_text"));
        assert!(!newsletter_prompt.contains("DOCS FORMAT"));

        // Custom user-created CMS hub dynamically gets a tailored format blueprint
        let custom_bp = content::target_blueprint_for_cms_slug("case-studies", Some("Case Studies"));
        assert!(custom_bp.contains("Case Studies"));
        assert!(custom_bp.contains("case-studies"));

        // When Tier 3 slash directive handles format, Tier 2 avoids duplicating blueprints
        let tier2_with_directive = content::content_domain_prompt_for(Some("/write-docs webhook setup"), true);
        assert!(!tier2_with_directive.contains("=== TARGET FORMAT GUIDE ==="));
    }

    #[test]
    fn test_content_command_directive() {
        assert!(content::content_command_directive("/write-blog launch post").is_some());
        assert!(content::content_command_directive("/write-newsletter weekly roundup").is_some());
        let docs_dir = content::content_command_directive("/write-docs setup").unwrap();
        assert!(docs_dir.contains("DOCS FORMAT"));
        let guide_dir = content::content_command_directive("/write-guide auth").unwrap();
        assert!(guide_dir.contains("GUIDE FORMAT"));
        assert!(content::content_command_directive("/draft-post changelog").is_some());
        assert!(content::content_command_directive("/update-content my-post").is_some());
        let scoped_update = content::content_command_directive("/update-content [cms:guides] auth setup").unwrap();
        assert!(scoped_update.contains("guides"));
        assert!(content::content_command_directive("/list-content").is_some());
        let scoped_seo = content::content_command_directive("/seo-audit docs").unwrap();
        assert!(scoped_seo.contains("/seo-audit"));
        assert!(scoped_seo.contains("content_type: \"docs\""));
        assert!(content::content_command_directive("/unknown").is_none());

        let custom_cmd = content::custom_content_command_directive(
            "/case-study",
            "Write Case Study",
            Some("Draft a customer ROI case study"),
            Some("Include Quote and Metrics"),
            Some("cms_123"),
            Some("case-studies"),
            Some("Case Studies"),
        );
        assert!(custom_cmd.contains("cms_123"));
        assert!(custom_cmd.contains("case-studies"));
        assert!(custom_cmd.contains("Case Studies"));
        assert!(custom_cmd.contains("Include Quote and Metrics"));
    }

    #[test]
    fn test_forms_domain_prompt_and_directives() {
        let prompt = forms::forms_domain_prompt();
        assert!(prompt.contains("form_create"));
        assert!(prompt.contains("form_get_summary"));
        assert!(prompt.contains("form_submission_to_crm"));

        let dir = forms::forms_commands_directory();
        assert!(dir.contains("/forms"));
        assert!(dir.contains("/create-form"));
        assert!(dir.contains("/form-submissions"));
        assert!(dir.contains("/form-analytics"));

        assert!(forms::forms_command_directive("/forms").is_some());
        assert!(forms::forms_command_directive("/create-form waitlist").is_some());
        assert!(forms::forms_command_directive("/form-submissions oss").is_some());
        assert!(forms::forms_command_directive("/form-analytics oss").is_some());
        assert!(forms::forms_command_directive("/unknown").is_none());
    }
}
