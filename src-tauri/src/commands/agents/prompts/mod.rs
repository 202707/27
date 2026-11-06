// src-tauri/src/commands/agents/prompts/mod.rs
//
// Modular System Prompt Architecture:
// - Tier 1: Core Base Copilot (Store context, active user, location, currency)
// - Tier 2: Domain-Scoped Modules (pages.rs, shop.rs, crm.rs, content.rs)
// - Tier 3: Command Directives (e.g. /create-page, /add-inventory-from-invoice)
// - Critical Safety Rules

pub mod content;
pub mod crm;
pub mod pages;
pub mod shop;

pub use content::*;
pub use crm::*;
pub use pages::*;
pub use shop::*;

use crate::db::turso::TursoConn;
use std::collections::HashSet;

/// Build a modular, domain-scoped system prompt for the agent.
pub async fn build_system_prompt(
    conn: &TursoConn,
    profile_id: &str,
    domain: Option<&str>,
    message: Option<&str>,
) -> String {
    // 1. Inspect installed apps for active profile
    let mut installed_apps = HashSet::new();
    installed_apps.insert("pages".to_string());
    installed_apps.insert("crm".to_string());
    installed_apps.insert("content".to_string());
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
    let is_pages = d == "pages" || (is_all && installed_apps.contains("pages"));
    let is_shop = has_shop && (d == "shop" || is_all);
    let is_crm = d == "crm" || (is_all && installed_apps.contains("crm"));
    let is_content = d == "content" || (is_all && installed_apps.contains("content"));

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

    if let Ok(mut rows) = conn
        .query(
            "SELECT site_title, industry, country, currency, location FROM settings WHERE profile_id = ?1 LIMIT 1",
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

    // =========================================================================
    // TIER 2: DOMAIN / APP SCOPED MODULES
    // =========================================================================
    if is_pages {
        prompt.push_str(pages::pages_domain_prompt());
    }
    if is_shop {
        prompt.push_str(&shop::shop_domain_prompt(tax_desc_opt.as_deref()));
    }
    if is_crm {
        prompt.push_str(crm::crm_domain_prompt());
    }
    if is_content {
        prompt.push_str(content::content_domain_prompt());
    }

    // =========================================================================
    // AVAILABLE COMMANDS DIRECTORY
    // =========================================================================
    prompt.push_str("=== COMMANDS DIRECTORY ===\n");
    if is_pages {
        prompt.push_str(pages::pages_commands_directory());
    }
    if is_shop {
        prompt.push_str(shop::shop_commands_directory());
    }
    if is_crm {
        prompt.push_str(crm::crm_commands_directory());
    }
    if is_content {
        prompt.push_str(content::content_commands_directory());
    }
    prompt.push_str("- `/capabilities`: Discover all platform abilities via `system_get_capabilities`\n");
    prompt.push_str("==========================\n\n");

    // =========================================================================
    // TIER 3: COMMAND-LEVEL ACTION FOCUS (When explicit command is invoked)
    // =========================================================================
    if let Some(msg) = message {
        let trimmed = msg.trim().to_lowercase();
        if let Some(dir) = pages::pages_command_directive(&trimmed) {
            prompt.push_str(dir);
        } else if is_shop {
            if let Some(dir) = shop::shop_command_directive(&trimmed) {
                prompt.push_str(dir);
            }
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
        assert!(content::content_domain_prompt().contains("blog_post_create"));
    }
}
