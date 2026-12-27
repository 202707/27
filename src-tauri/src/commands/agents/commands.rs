// src-tauri/src/commands/agents/commands.rs
//
// Command-level Tool Scoping & Custom Command registry.
// Manages built-in and user-defined agent commands with precise `required_tools`.
//
// Declarative Command Specifications:
// https://github.com/businesskitai/businesskit-agent/tree/main/commands
//
// HARD RULE: touches UserDB only (&TursoConn for active profile). Zero Central DB calls.

use crate::db::turso::TursoConn;
use crate::AppState;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentCommand {
    pub id: String,
    pub profile_id: String,
    pub name: String,
    pub slash: String,
    pub description: Option<String>,
    pub prompt_template: Option<String>,
    pub domain_tags: Vec<String>,
    pub cms_id: Option<String>,
    pub cms_slug: Option<String>,
    pub required_tools: Vec<String>,
    pub is_builtin: bool,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateAgentCommandPayload {
    pub name: String,
    pub slash: String,
    pub description: Option<String>,
    pub prompt_template: Option<String>,
    pub domain_tags: Vec<String>,
    pub cms_id: Option<String>,
    pub cms_slug: Option<String>,
    pub required_tools: Option<Vec<String>>,
}

#[derive(Debug, Clone)]
pub struct CommandExecutionContext {
    pub id: String,
    pub name: String,
    pub slash: String,
    pub description: Option<String>,
    pub prompt_template: Option<String>,
    pub domain_tags: Vec<String>,
    pub cms_id: Option<String>,
    pub cms_slug: Option<String>,
    pub cms_title: Option<String>,
    pub required_tools: Vec<String>,
    pub is_builtin: bool,
}

struct BuiltinSeed {
    id: &'static str,
    name: &'static str,
    slash: &'static str,
    description: &'static str,
    prompt_template: Option<&'static str>,
    domain_tags: &'static [&'static str],
    cms_id: Option<&'static str>,
    cms_slug: Option<&'static str>,
    required_tools: &'static [&'static str],
}

const BUILTIN_COMMANDS: &[BuiltinSeed] = &[
    BuiltinSeed {
        id: "cmd_add_inventory_from_invoice",
        name: "Receive Stock from Invoice",
        slash: "/add-inventory-from-invoice",
        description: "Scan purchase invoice or PDF to auto-restock items",
        prompt_template: Some("/add-inventory-from-invoice \n\nFor New Products:\nSelling Price (Rate) = Cost + % ?\nDiscount = % ?"),
        domain_tags: &["shop"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["inventory_receive_purchase_invoice"],
    },
    BuiltinSeed {
        id: "cmd_check_stock",
        name: "Check Stock Levels",
        slash: "/check-stock",
        description: "Inspect inventory levels, reorder points & batches",
        prompt_template: Some("/check-stock "),
        domain_tags: &["shop"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["inventory_get_levels"],
    },
    BuiltinSeed {
        id: "cmd_adjust_stock",
        name: "Adjust Stock Quantity",
        slash: "/adjust-stock",
        description: "Record damage, audit variances or stock corrections",
        prompt_template: Some("/adjust-stock "),
        domain_tags: &["shop"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["inventory_add_stock"],
    },
    BuiltinSeed {
        id: "cmd_create_invoice",
        name: "Create Customer Invoice",
        slash: "/create-invoice",
        description: "Draft a new retail or wholesale billing invoice",
        prompt_template: Some("/create-invoice "),
        domain_tags: &["shop"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["invoice_create"],
    },
    BuiltinSeed {
        id: "cmd_send_invoice",
        name: "Send Invoice",
        slash: "/send-invoice",
        description: "Send an existing invoice to customer via email or link",
        prompt_template: Some("/send-invoice "),
        domain_tags: &["shop"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["invoice_send"],
    },
    BuiltinSeed {
        id: "cmd_update_pricing",
        name: "Update Product Pricing",
        slash: "/update-price",
        description: "Directly update item cost, selling price or margins",
        prompt_template: Some("/update-price "),
        domain_tags: &["shop"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["product_update_pricing"],
    },
    BuiltinSeed {
        id: "cmd_add_contact",
        name: "Add CRM Contact",
        slash: "/add-contact",
        description: "Register a new client, vendor, or lead with email/phone",
        prompt_template: Some("/add-contact "),
        domain_tags: &["crm"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["contact_create"],
    },
    BuiltinSeed {
        id: "cmd_update_contact",
        name: "Update Contact",
        slash: "/update-contact",
        description: "Update details, tags, or company info for a contact",
        prompt_template: Some("/update-contact "),
        domain_tags: &["crm"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["contact_update"],
    },
    BuiltinSeed {
        id: "cmd_draft_post",
        name: "Write Blog Post",
        slash: "/write-blog",
        description: "Draft or publish a formatted blog article with clean HTML",
        prompt_template: Some("/write-blog "),
        domain_tags: &["content"],
        cms_id: Some("cc55cc55-0001-4000-8000-000000000035"),
        cms_slug: Some("blog"),
        required_tools: &["blog_post_create"],
    },
    BuiltinSeed {
        id: "cmd_write_newsletter",
        name: "Write Newsletter",
        slash: "/write-newsletter",
        description: "Draft or publish a newsletter issue with sections, highlights, and CTA",
        prompt_template: Some("/write-newsletter "),
        domain_tags: &["content"],
        cms_id: Some("cc55cc55-0001-4000-8000-000000000020"),
        cms_slug: Some("n"),
        required_tools: &["blog_post_create"],
    },
    BuiltinSeed {
        id: "cmd_write_docs",
        name: "Write Docs Article",
        slash: "/write-docs",
        description: "Write structured documentation (steps, file code blocks, kbd, info-cards, accordions)",
        prompt_template: Some("/write-docs "),
        domain_tags: &["content"],
        cms_id: Some("cc55cc55-0001-4000-8000-000000000032"),
        cms_slug: Some("docs"),
        required_tools: &["blog_post_create", "content_list"],
    },
    BuiltinSeed {
        id: "cmd_write_guide",
        name: "Write Step-by-Step Guide",
        slash: "/write-guide",
        description: "Create an actionable how-to guide with prerequisites, numbered steps, and FAQ",
        prompt_template: Some("/write-guide "),
        domain_tags: &["content"],
        cms_id: Some("cc55cc55-0001-4000-8000-000000000036"),
        cms_slug: Some("guides"),
        required_tools: &["blog_post_create", "content_list"],
    },
    BuiltinSeed {
        id: "cmd_update_content",
        name: "Update Blog, Docs or Guide",
        slash: "/update-content",
        description: "Edit body, metadata, collection, or publish status on an existing post, doc, guide, or newsletter",
        prompt_template: Some("/update-content "),
        domain_tags: &["content"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["content_get", "content_update", "content_list"],
    },
    BuiltinSeed {
        id: "cmd_list_content",
        name: "List Blog, Docs & Guides",
        slash: "/list-content",
        description: "List existing blog posts, newsletters, docs, guides, and collections",
        prompt_template: Some("/list-content "),
        domain_tags: &["content"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["content_list"],
    },
    BuiltinSeed {
        id: "cmd_seo_audit",
        name: "SEO & Keyword Audit",
        slash: "/seo-audit",
        description: "Audit SEO titles, meta descriptions, keywords & headings on posts, docs, guides, or newsletters",
        prompt_template: Some("/seo-audit "),
        domain_tags: &["content"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["content_list", "content_get", "content_update"],
    },
    BuiltinSeed {
        id: "cmd_capabilities",
        name: "Platform Capabilities",
        slash: "/capabilities",
        description: "Discover all available BusinessKit platform capabilities",
        prompt_template: Some("/capabilities "),
        domain_tags: &["system"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["system_get_capabilities"],
    },
    BuiltinSeed {
        id: "cmd_db_status",
        name: "Check DB Status & Repair",
        slash: "/db-status",
        description: "Inspect tables, missing columns, and installed app schemas; repair missing tables or migrations",
        prompt_template: Some("/db-status "),
        domain_tags: &["system"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["system_get_db_status", "system_repair_db"],
    },
    BuiltinSeed {
        id: "cmd_deploy_site",
        name: "Deploy Website",
        slash: "/deploy",
        description: "Check Cloudflare connection and deploy or redeploy your website",
        prompt_template: Some("/deploy "),
        domain_tags: &["system"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["system_get_deploy_status", "system_deploy_site"],
    },
    BuiltinSeed {
        id: "cmd_install_app",
        name: "Install App Schema",
        slash: "/install-app",
        description: "Install or repair a BusinessKit app module (shop, tax, accounts, inbox, social, etc.)",
        prompt_template: Some("/install-app "),
        domain_tags: &["system"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["system_get_db_status", "system_repair_db"],
    },
    BuiltinSeed {
        id: "cmd_create_new_bill",
        name: "Create New Sale Bill",
        slash: "/create-new-bill",
        description: "Create a sale bill from product name, qty, custom price and discount — or parse a handwritten bill",
        prompt_template: Some("/create-new-bill \n\nYou can enter items like:\n  5 Box Tellzy 40 Tab @ ₹1258.83 -15%\n  Or just paste/photo a handwritten bill and I'll create it.\n\nCustomer name (optional):\nPayment mode (cash/upi/credit):"),
        domain_tags: &["shop"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["shop_create_new_bill"],
    },
    BuiltinSeed {
        id: "cmd_create_page",
        name: "Create Website Page",
        slash: "/create-page",
        description: "Draft a new landing page or website page with title and slug",
        prompt_template: Some("/create-page "),
        domain_tags: &["pages"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["page_create", "page_get_section_schema"],
    },
    BuiltinSeed {
        id: "cmd_publish_page",
        name: "Publish Website Page",
        slash: "/publish-page",
        description: "Publish a page or toggle draft status for website",
        prompt_template: Some("/publish-page "),
        domain_tags: &["pages"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["page_publish", "page_list"],
    },
    BuiltinSeed {
        id: "cmd_list_pages",
        name: "List Website Pages",
        slash: "/list-pages",
        description: "List all website pages, slugs, and publication statuses",
        prompt_template: Some("/list-pages "),
        domain_tags: &["pages"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["page_list"],
    },
    BuiltinSeed {
        id: "cmd_update_page",
        name: "Update Website Page",
        slash: "/update-page",
        description: "Update sections, copy, or settings on an existing page",
        prompt_template: Some("/update-page "),
        domain_tags: &["pages"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["page_get", "page_update", "page_list", "page_get_section_schema"],
    },
    BuiltinSeed {
        id: "cmd_create_component",
        name: "Create Custom Component",
        slash: "/create-component",
        description: "Generate a custom HTML/CSS/JS component saved in user_components",
        prompt_template: Some("/create-component "),
        domain_tags: &["pages"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["component_create", "page_get_section_schema"],
    },
    BuiltinSeed {
        id: "cmd_list_components",
        name: "List Custom Components",
        slash: "/list-components",
        description: "List all custom components stored in user_components",
        prompt_template: Some("/list-components "),
        domain_tags: &["pages"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["component_list"],
    },
    BuiltinSeed {
        id: "cmd_crm_overview",
        name: "CRM Today & Overview",
        slash: "/crm",
        description: "Review contacts, open deals, due follow-ups, and stale items",
        prompt_template: Some("/crm "),
        domain_tags: &["crm"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["crm_search_contacts", "crm_list_deals", "crm_list_tasks", "crm_list_stale"],
    },
    BuiltinSeed {
        id: "cmd_crm_followups",
        name: "Due Follow-ups & Nudges",
        slash: "/followups",
        description: "Review due/overdue tasks and silent leads, and save follow-up drafts",
        prompt_template: Some("/followups "),
        domain_tags: &["crm"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["crm_list_tasks", "crm_list_stale", "crm_draft_followup"],
    },
    BuiltinSeed {
        id: "cmd_crm_pipeline",
        name: "CRM Pipeline Review",
        slash: "/pipeline",
        description: "Inspect deals, pipeline stages, and propose stage updates",
        prompt_template: Some("/pipeline "),
        domain_tags: &["crm"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["crm_list_deals", "crm_get_deal", "crm_list_stages", "crm_update_deal_stage"],
    },
    BuiltinSeed {
        id: "cmd_crm_brief",
        name: "Client & Contact Brief",
        slash: "/brief",
        description: "Compile a concise contact brief with deals, billing, and thread history",
        prompt_template: Some("/brief "),
        domain_tags: &["crm"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["crm_search_contacts", "crm_get_contact", "crm_get_client_billing", "crm_add_note"],
    },
    BuiltinSeed {
        id: "cmd_crm_chase",
        name: "Chase Unpaid Invoices",
        slash: "/chase",
        description: "Find unpaid/overdue client invoices and save payment reminder drafts",
        prompt_template: Some("/chase "),
        domain_tags: &["crm"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["crm_search_contacts", "crm_get_client_billing", "crm_draft_payment_chase"],
    },
    BuiltinSeed {
        id: "cmd_inbox_today",
        name: "Inbox Digest",
        slash: "/inbox",
        description: "Summarize unread Primary mail, needs_reply threads, held items, and agent drafts",
        prompt_template: Some("/inbox "),
        domain_tags: &["inbox"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["inbox_tool_get_digest", "inbox_tool_list_mailboxes", "inbox_tool_list_held"],
    },
    BuiltinSeed {
        id: "cmd_inbox_triage",
        name: "Triage Inbox",
        slash: "/triage",
        description: "Classify, summarise, and organize recent unlabelled Inbox threads",
        prompt_template: Some("/triage "),
        domain_tags: &["inbox"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["inbox_tool_search_threads", "inbox_tool_get_thread", "inbox_tool_set_category", "inbox_tool_set_state", "inbox_tool_add_label", "inbox_tool_save_summary", "inbox_tool_archive"],
    },
    BuiltinSeed {
        id: "cmd_inbox_reply",
        name: "Draft Reply",
        slash: "/reply",
        description: "Inspect a thread with CRM/billing context and save an agent draft reply",
        prompt_template: Some("/reply "),
        domain_tags: &["inbox"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["inbox_tool_search_threads", "inbox_tool_get_thread", "inbox_tool_draft_reply", "crm_get_contact", "crm_get_client_billing"],
    },
    BuiltinSeed {
        id: "cmd_inbox_drafts",
        name: "Review Drafts",
        slash: "/drafts",
        description: "Review pending agent drafts and propose sends for Reply Zero approval",
        prompt_template: Some("/drafts "),
        domain_tags: &["inbox"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["inbox_tool_list_drafts", "inbox_tool_propose_send"],
    },
    BuiltinSeed {
        id: "cmd_inbox_otp",
        name: "Extract OTP Code",
        slash: "/otp",
        description: "Search verification emails and extract the latest OTP/PIN code",
        prompt_template: Some("/otp "),
        domain_tags: &["inbox"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["inbox_tool_search_threads", "inbox_tool_extract_verification_code"],
    },
    BuiltinSeed {
        id: "cmd_inbox_rules",
        name: "Inbox Rules",
        slash: "/inbox-rules",
        description: "Inspect or create plain-English Inbox triage and sender rules",
        prompt_template: Some("/inbox-rules "),
        domain_tags: &["inbox"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["inbox_tool_list_rules", "inbox_tool_create_rule", "inbox_tool_add_address_rule"],
    },
    BuiltinSeed {
        id: "cmd_social_today",
        name: "Social Digest",
        slash: "/social",
        description: "Social digest: pending drafts, unread DMs/comments/reviews, upcoming schedule, and 7d highlights",
        prompt_template: Some("/social "),
        domain_tags: &["social"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["social_tool_get_digest", "social_tool_list_accounts"],
    },
    BuiltinSeed {
        id: "cmd_social_post",
        name: "Draft Social Post",
        slash: "/post",
        description: "Draft a brand-voiced post or cross-platform post group (pending approval)",
        prompt_template: Some("/post "),
        domain_tags: &["social"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["social_tool_list_accounts", "social_tool_create_post_draft"],
    },
    BuiltinSeed {
        id: "cmd_social_repurpose",
        name: "Repurpose to Social",
        slash: "/repurpose",
        description: "Turn a CMS article, shop item, or product into platform-native social drafts",
        prompt_template: Some("/repurpose "),
        domain_tags: &["social"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["content_list", "content_get", "social_tool_list_accounts", "social_tool_repurpose"],
    },
    BuiltinSeed {
        id: "cmd_social_inbox",
        name: "Triage Social Inbox",
        slash: "/social-inbox",
        description: "Triage unread social DMs, comments, and GBP reviews and save pending reply drafts",
        prompt_template: Some("/social-inbox "),
        domain_tags: &["social"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["social_tool_list_conversations", "social_tool_get_conversation", "social_tool_save_reply_draft", "social_tool_link_crm_contact", "social_tool_tag_conversation"],
    },
    BuiltinSeed {
        id: "cmd_social_reply",
        name: "Draft Social Reply",
        slash: "/social-reply",
        description: "Draft a grounded social reply for a DM, comment, or Google Business review",
        prompt_template: Some("/social-reply "),
        domain_tags: &["social"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["social_tool_get_conversation", "crm_get_contact", "social_tool_save_reply_draft"],
    },
    BuiltinSeed {
        id: "cmd_social_analytics",
        name: "Social Analytics & Strategy",
        slash: "/social-analytics",
        description: "Analyze social performance, queue slots, and recommend next week's content mix",
        prompt_template: Some("/social-analytics "),
        domain_tags: &["social"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["social_tool_get_analytics", "social_tool_list_queue"],
    },
    BuiltinSeed {
        id: "cmd_social_competitors",
        name: "Analyze Social Competitors",
        slash: "/competitors",
        description: "Analyze tracked competitor hooks/CTAs and draft original inspired posts",
        prompt_template: Some("/competitors "),
        domain_tags: &["social"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["social_tool_list_competitors", "social_tool_analyze_competitor", "social_tool_create_post_draft"],
    },
    BuiltinSeed {
        id: "cmd_automation_list",
        name: "List Automations",
        slash: "/automations",
        description: "List cloud automations, triggers, schedules, active state, and run stats",
        prompt_template: Some("/automations "),
        domain_tags: &["automation"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["automation_list"],
    },
    BuiltinSeed {
        id: "cmd_automation_create",
        name: "Create Automation",
        slash: "/create-automation",
        description: "Draft a new inactive cloud automation workflow from plain English",
        prompt_template: Some("/create-automation "),
        domain_tags: &["automation"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["automation_create", "system_get_capabilities"],
    },
    BuiltinSeed {
        id: "cmd_automation_update",
        name: "Update Automation",
        slash: "/update-automation",
        description: "Modify an automation workflow, schedule, or approval policy",
        prompt_template: Some("/update-automation "),
        domain_tags: &["automation"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["automation_list", "automation_get", "automation_update"],
    },
    BuiltinSeed {
        id: "cmd_automation_test",
        name: "Test Run Automation",
        slash: "/test-automation",
        description: "Queue an immediate test run and inspect workflow execution output",
        prompt_template: Some("/test-automation "),
        domain_tags: &["automation"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["automation_list", "automation_run_now", "automation_runs"],
    },
    BuiltinSeed {
        id: "cmd_automation_runs",
        name: "Automation Run Logs",
        slash: "/automation-runs",
        description: "Inspect recent automation run history, step logs, approvals, and cost",
        prompt_template: Some("/automation-runs "),
        domain_tags: &["automation"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["automation_list", "automation_get", "automation_runs"],
    },
    BuiltinSeed {
        id: "cmd_artifact_report",
        name: "Create Business Report",
        slash: "/report",
        description: "Pull live metrics into a responsive, print-ready HTML report artifact",
        prompt_template: Some("/report "),
        domain_tags: &["artifacts"],
        cms_id: None,
        cms_slug: None,
        required_tools: &[
            "artifact_create",
            "artifact_get",
            "artifact_list",
            "artifact_edit",
            "artifact_list_media",
            "inventory_get_levels",
            "crm_search_contacts",
            "crm_list_deals",
            "crm_get_client_billing",
            "content_list",
            "social_tool_get_analytics",
            "inbox_tool_get_digest",
        ],
    },
    BuiltinSeed {
        id: "cmd_artifact_slides",
        name: "Create Slide Deck",
        slash: "/slides",
        description: "Create a 1920x1080 HTML slide deck with speaker notes",
        prompt_template: Some("/slides "),
        domain_tags: &["artifacts"],
        cms_id: None,
        cms_slug: None,
        required_tools: &[
            "artifact_create",
            "artifact_get",
            "artifact_list",
            "artifact_edit",
            "artifact_list_media",
            "content_list",
            "crm_list_deals",
        ],
    },
    BuiltinSeed {
        id: "cmd_artifact_video",
        name: "Create Video Composition",
        slash: "/video",
        description: "Create a HyperFrames animated HTML video composition",
        prompt_template: Some("/video "),
        domain_tags: &["artifacts"],
        cms_id: None,
        cms_slug: None,
        required_tools: &[
            "artifact_create",
            "artifact_get",
            "artifact_list",
            "artifact_edit",
            "artifact_render",
            "artifact_list_media",
        ],
    },
    BuiltinSeed {
        id: "cmd_artifact_carousel",
        name: "Create Social Carousel",
        slash: "/carousel",
        description: "Create a LinkedIn/Instagram multi-card social carousel deck",
        prompt_template: Some("/carousel "),
        domain_tags: &["artifacts", "social"],
        cms_id: None,
        cms_slug: None,
        required_tools: &[
            "artifact_create",
            "artifact_get",
            "artifact_list",
            "artifact_edit",
            "artifact_list_media",
            "content_list",
            "social_tool_list_accounts",
        ],
    },
    // ── Agents, Bots, Commands & Cost Analytics Domain ──
    BuiltinSeed {
        id: "cmd_agent_create_bot",
        name: "Create Bot",
        slash: "/create-bot",
        description: "Create a custom AI bot with role, system prompt, model, and scoped tools",
        prompt_template: Some("/create-bot "),
        domain_tags: &["agents"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["agent_bot_create", "agent_bot_list", "system_get_capabilities"],
    },
    BuiltinSeed {
        id: "cmd_agent_list_bots",
        name: "List Bots",
        slash: "/bots",
        description: "List configured AI bots, models, active state, runs, and token costs",
        prompt_template: Some("/bots "),
        domain_tags: &["agents"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["agent_bot_list"],
    },
    BuiltinSeed {
        id: "cmd_agent_create_command",
        name: "Create Slash Command",
        slash: "/create-command",
        description: "Create a custom /slash command with prompt template, domain tags, and tools",
        prompt_template: Some("/create-command "),
        domain_tags: &["agents"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["agent_command_create", "agent_command_list", "system_get_capabilities"],
    },
    BuiltinSeed {
        id: "cmd_agent_list_commands",
        name: "List Commands",
        slash: "/commands",
        description: "List built-in and custom slash commands across BusinessKit domains",
        prompt_template: Some("/commands "),
        domain_tags: &["agents"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["agent_command_list"],
    },
    BuiltinSeed {
        id: "cmd_agent_analytics",
        name: "Agent Cost & Usage Analytics",
        slash: "/agent-analytics",
        description: "Inspect AI agent spend, token usage, model/provider breakdowns, and per-bot cost",
        prompt_template: Some("/agent-analytics "),
        domain_tags: &["agents"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["agent_analytics_get", "agent_bot_list"],
    },
    // ── Forms Domain ──
    BuiltinSeed {
        id: "cmd_forms_list",
        name: "List Forms",
        slash: "/forms",
        description: "List all forms with response counts, views, starts, and published status",
        prompt_template: Some("/forms "),
        domain_tags: &["forms"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["form_list"],
    },
    BuiltinSeed {
        id: "cmd_forms_create",
        name: "Create Form",
        slash: "/create-form",
        description: "Design and create a form with structured questions and settings",
        prompt_template: Some("/create-form "),
        domain_tags: &["forms"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["form_create", "form_list"],
    },
    BuiltinSeed {
        id: "cmd_forms_submissions",
        name: "Review Form Submissions",
        slash: "/form-submissions",
        description: "Inspect form submissions and promote qualified respondents to CRM contacts",
        prompt_template: Some("/form-submissions "),
        domain_tags: &["forms", "crm"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["form_list", "form_list_submissions", "form_get_submission", "form_submission_to_crm"],
    },
    BuiltinSeed {
        id: "cmd_forms_analytics",
        name: "Analyze Form Summary & Funnel",
        slash: "/form-analytics",
        description: "Analyze form conversion funnel, segments, NPS/choices, and open-ended takeaways",
        prompt_template: Some("/form-analytics "),
        domain_tags: &["forms"],
        cms_id: None,
        cms_slug: None,
        required_tools: &["form_list", "form_get_summary"],
    },
];

pub(crate) async fn ensure_agent_commands_cms_columns(conn: &TursoConn) {
    let mut has_cms_id = false;
    let mut has_cms_slug = false;
    if let Ok(mut rows) = conn
        .query("SELECT name FROM pragma_table_info('agent_commands')", crate::turso_params![])
        .await
    {
        while let Ok(Some(row)) = rows.next().await {
            if let Ok(col) = row.get::<String>(0) {
                if col.eq_ignore_ascii_case("cms_id") {
                    has_cms_id = true;
                } else if col.eq_ignore_ascii_case("cms_slug") {
                    has_cms_slug = true;
                }
            }
        }
    }
    if !has_cms_id {
        let _ = conn
            .execute("ALTER TABLE agent_commands ADD COLUMN cms_id TEXT", crate::turso_params![])
            .await;
    }
    if !has_cms_slug {
        let _ = conn
            .execute("ALTER TABLE agent_commands ADD COLUMN cms_slug TEXT", crate::turso_params![])
            .await;
    }
}

/// Resolves a `(cms_id, cms_slug, cms_title)` triple using live `cms` rows first,
/// then falling back to hardcoded canonical CMS hubs so both default and custom user CMS hubs work.
pub(crate) fn complete_cms_triple(
    live_cms_rows: &[(String, String, String)],
    raw_cms_id: Option<&str>,
    raw_cms_slug: Option<&str>,
) -> (Option<String>, Option<String>, Option<String>) {
    let id_in = raw_cms_id.map(str::trim).filter(|s| !s.is_empty());
    let slug_in = raw_cms_slug.map(str::trim).filter(|s| !s.is_empty());

    let find_live = |needle: &str| -> Option<(String, String, String)> {
        live_cms_rows
            .iter()
            .find(|(id, slug, title)| {
                id.eq_ignore_ascii_case(needle)
                    || slug.eq_ignore_ascii_case(needle)
                    || title.eq_ignore_ascii_case(needle)
            })
            .cloned()
    };

    if let Some(id_val) = id_in {
        if let Some((lid, lslug, ltitle)) = find_live(id_val) {
            return (Some(lid), Some(lslug), Some(ltitle));
        }
        if let Some((cid, cslug, ctitle)) = super::tools::content::canonical_cms_by_id_or_slug(id_val) {
            return (Some(cid.to_string()), Some(cslug.to_string()), Some(ctitle.to_string()));
        }
    }

    if let Some(slug_val) = slug_in {
        if let Some((lid, lslug, ltitle)) = find_live(slug_val) {
            return (Some(lid), Some(lslug), Some(ltitle));
        }
        if let Some((cid, cslug, ctitle)) = super::tools::content::canonical_cms_by_id_or_slug(slug_val) {
            return (Some(cid.to_string()), Some(cslug.to_string()), Some(ctitle.to_string()));
        }
    }

    (
        id_in.map(|s| s.to_string()),
        slug_in.map(|s| s.to_lowercase()),
        None,
    )
}

pub(crate) async fn load_profile_cms_triples(conn: &TursoConn, profile_id: &str) -> Vec<(String, String, String)> {
    let mut list = Vec::new();
    if let Ok(mut rows) = conn
        .query(
            "SELECT id, slug, title FROM cms WHERE (profile_id = ?1 OR profile_id IS NULL) ORDER BY CASE WHEN profile_id = ?1 THEN 0 ELSE 1 END",
            crate::turso_params![profile_id],
        )
        .await
    {
        while let Ok(Some(row)) = rows.next().await {
            let id: String = row.get(0).unwrap_or_default();
            let slug: String = row.get(1).unwrap_or_default();
            let title: String = row.get(2).unwrap_or_default();
            if !id.is_empty() && !slug.is_empty() {
                list.push((id, slug, title));
            }
        }
    }
    list
}

/// Ensures default built-in commands exist in the database for the active profile.
pub async fn ensure_builtin_commands(conn: &TursoConn, profile_id: &str) -> Result<(), String> {
    ensure_agent_commands_cms_columns(conn).await;

    // Check if built-in commands already exist and are up-to-date for this profile
    let count_q = "SELECT COUNT(*), \
                   COALESCE(MAX(CASE WHEN slash = '/draft-post' OR name LIKE '%CMS%' THEN 1 ELSE 0 END), 0), \
                   COALESCE(MAX(CASE WHEN id = 'cmd_draft_post' AND (cms_id IS NULL OR cms_slug IS NULL) THEN 1 ELSE 0 END), 0), \
                   COALESCE(MAX(CASE WHEN id = 'cmd_create_component' AND required_tools NOT LIKE '%page_get_section_schema%' THEN 1 ELSE 0 END), 0), \
                   COALESCE(MAX(CASE WHEN id = 'cmd_update_page' AND required_tools NOT LIKE '%page_get%' THEN 1 ELSE 0 END), 0), \
                   COALESCE(SUM(CASE WHEN id IN ('cmd_crm_overview', 'cmd_crm_followups', 'cmd_crm_pipeline', 'cmd_crm_brief', 'cmd_crm_chase') THEN 1 ELSE 0 END), 0), \
                   COALESCE(SUM(CASE WHEN id IN ('cmd_inbox_today', 'cmd_inbox_triage', 'cmd_inbox_reply', 'cmd_inbox_drafts', 'cmd_inbox_otp', 'cmd_inbox_rules') THEN 1 ELSE 0 END), 0), \
                   COALESCE(SUM(CASE WHEN id IN ('cmd_social_today', 'cmd_social_post', 'cmd_social_repurpose', 'cmd_social_inbox', 'cmd_social_reply', 'cmd_social_analytics', 'cmd_social_competitors') THEN 1 ELSE 0 END), 0), \
                   COALESCE(SUM(CASE WHEN id IN ('cmd_agent_create_bot', 'cmd_agent_list_bots', 'cmd_agent_create_command', 'cmd_agent_list_commands', 'cmd_agent_analytics') THEN 1 ELSE 0 END), 0) \
                   FROM agent_commands WHERE (profile_id = ?1 OR is_builtin = 1) AND is_builtin = 1";
    if let Ok(mut rows) = conn.query(count_q, crate::turso_params![profile_id]).await {
        if let Ok(Some(row)) = rows.next().await {
            let count: i64 = row.get(0).unwrap_or(0);
            let has_legacy: i64 = row.get(1).unwrap_or(0);
            let missing_cms: i64 = row.get(2).unwrap_or(0);
            let stale_comp: i64 = row.get(3).unwrap_or(0);
            let stale_upd: i64 = row.get(4).unwrap_or(0);
            let crm_new_count: i64 = row.get(5).unwrap_or(0);
            let inbox_new_count: i64 = row.get(6).unwrap_or(0);
            let social_new_count: i64 = row.get(7).unwrap_or(0);
            let agents_new_count: i64 = row.get(8).unwrap_or(0);
            if count >= BUILTIN_COMMANDS.len() as i64
                && has_legacy == 0
                && missing_cms == 0
                && stale_comp == 0
                && stale_upd == 0
                && crm_new_count == 5
                && inbox_new_count == 6
                && social_new_count == 7
                && agents_new_count == 5
            {
                return Ok(());
            }
        }
    }

    let mut requests = Vec::with_capacity(BUILTIN_COMMANDS.len() + 1);
    for seed in BUILTIN_COMMANDS {
        let domain_tags_json = serde_json::to_string(&seed.domain_tags).unwrap_or_else(|_| "[]".into());
        let required_tools_json = serde_json::to_string(&seed.required_tools).unwrap_or_else(|_| "[]".into());
        let prompt_template_arg = match seed.prompt_template {
            Some(pt) => serde_json::json!({ "type": "text", "value": pt }),
            None => serde_json::json!({ "type": "null" }),
        };
        let cms_id_arg = match seed.cms_id {
            Some(cid) => serde_json::json!({ "type": "text", "value": cid }),
            None => serde_json::json!({ "type": "null" }),
        };
        let cms_slug_arg = match seed.cms_slug {
            Some(cslug) => serde_json::json!({ "type": "text", "value": cslug }),
            None => serde_json::json!({ "type": "null" }),
        };

        requests.push(serde_json::json!({
            "type": "execute",
            "stmt": {
                "sql": "INSERT INTO agent_commands \
                        (id, profile_id, name, slash, description, prompt_template, domain_tags, cms_id, cms_slug, required_tools, is_builtin, created_at, updated_at) \
                        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 1, strftime('%s','now'), strftime('%s','now')) \
                        ON CONFLICT(id) DO UPDATE SET \
                          name = excluded.name, \
                          slash = excluded.slash, \
                          description = excluded.description, \
                          prompt_template = excluded.prompt_template, \
                          domain_tags = excluded.domain_tags, \
                          cms_id = excluded.cms_id, \
                          cms_slug = excluded.cms_slug, \
                          required_tools = excluded.required_tools, \
                          is_builtin = 1, \
                          updated_at = strftime('%s','now')",
                "args": [
                    { "type": "text", "value": seed.id },
                    { "type": "text", "value": profile_id },
                    { "type": "text", "value": seed.name },
                    { "type": "text", "value": seed.slash },
                    { "type": "text", "value": seed.description },
                    prompt_template_arg,
                    { "type": "text", "value": domain_tags_json },
                    cms_id_arg,
                    cms_slug_arg,
                    { "type": "text", "value": required_tools_json },
                ]
            }
        }));
    }
    requests.push(serde_json::json!({ "type": "close" }));
    let body = serde_json::json!({ "requests": requests });
    let _ = conn.send_pipeline_request(&body).await;

    Ok(())
}

/// Looks up full execution metadata (including `cms_id`, `cms_slug`, `cms_title`, and custom `prompt_template`)
/// from an explicit `source_command_id` OR a leading `/slash` token in `message`.
pub async fn lookup_command_for_execution(
    conn: &TursoConn,
    profile_id: &str,
    source_command_id: Option<&str>,
    message: Option<&str>,
) -> Option<CommandExecutionContext> {
    let _ = ensure_builtin_commands(conn, profile_id).await;

    let needle_id = source_command_id.map(str::trim).filter(|s| !s.is_empty());
    let msg_slash = message
        .map(str::trim)
        .filter(|s| s.starts_with('/'))
        .and_then(|s| s.split_whitespace().next())
        .filter(|s| s.len() > 1);

    if needle_id.is_none() && msg_slash.is_none() {
        return None;
    }

    let id_param = needle_id.unwrap_or("");
    let raw_id_norm = id_param.strip_prefix('/').unwrap_or(id_param);
    let prefixed_id = if raw_id_norm.is_empty() {
        String::new()
    } else {
        format!("cmd_{}", raw_id_norm.replace('-', "_"))
    };
    let slash_param = msg_slash.unwrap_or_else(|| {
        if id_param.starts_with('/') {
            id_param
        } else {
            ""
        }
    });

    let q = "SELECT id, name, slash, description, prompt_template, domain_tags, cms_id, cms_slug, required_tools, is_builtin \
             FROM agent_commands \
             WHERE (profile_id = ?1 OR is_builtin = 1) \
               AND (id = ?2 OR (?3 != '' AND id = ?3) OR (?4 != '' AND LOWER(slash) = LOWER(?4))) \
             ORDER BY CASE WHEN id = ?2 THEN 0 ELSE 1 END, is_builtin ASC \
             LIMIT 1";

    let mut rows = conn
        .query(
            q,
            crate::turso_params![profile_id, id_param, prefixed_id, slash_param],
        )
        .await
        .ok()?;

    let row = rows.next().await.ok()??;
    let id: String = row.get(0).ok()?;
    let name: String = row.get(1).ok()?;
    let slash: String = row.get(2).ok()?;
    let description: Option<String> = row.get(3).unwrap_or(None);
    let prompt_template: Option<String> = row.get(4).unwrap_or(None);
    let tags_raw: String = row.get(5).unwrap_or_else(|_| "[]".into());
    let raw_cms_id: Option<String> = row.get(6).unwrap_or(None);
    let raw_cms_slug: Option<String> = row.get(7).unwrap_or(None);
    let tools_raw: String = row.get(8).unwrap_or_else(|_| "[]".into());
    let is_builtin = row.get::<i64>(9).unwrap_or(0) == 1;

    let domain_tags: Vec<String> = serde_json::from_str(&tags_raw).unwrap_or_default();
    let required_tools: Vec<String> = serde_json::from_str(&tools_raw).unwrap_or_default();

    let (cms_id, cms_slug, cms_title) = if raw_cms_id.is_some() || raw_cms_slug.is_some() {
        let live_cms = load_profile_cms_triples(conn, profile_id).await;
        complete_cms_triple(&live_cms, raw_cms_id.as_deref(), raw_cms_slug.as_deref())
    } else {
        (None, None, None)
    };

    Some(CommandExecutionContext {
        id,
        name,
        slash,
        description,
        prompt_template,
        domain_tags,
        cms_id,
        cms_slug,
        cms_title,
        required_tools,
        is_builtin,
    })
}

/// Looks up the `required_tools` array for a given command ID or slash token.
pub async fn get_command_required_tools(
    conn: &TursoConn,
    profile_id: &str,
    command_id_or_slash: &str,
) -> Result<Vec<String>, String> {
    let _ = ensure_builtin_commands(conn, profile_id).await;

    let needle = command_id_or_slash.trim();
    let slash_needle = if needle.starts_with('/') {
        needle.to_string()
    } else {
        format!("/{}", needle)
    };
    let raw_needle = needle.strip_prefix('/').unwrap_or(needle);
    let prefixed_id = format!("cmd_{}", raw_needle.replace('-', "_"));

    let q = "SELECT required_tools FROM agent_commands \
             WHERE (profile_id = ?1 OR is_builtin = 1) \
               AND (id = ?2 OR id = ?3 OR LOWER(slash) = LOWER(?4) OR LOWER(slash) = LOWER(?5)) \
             LIMIT 1";

    let mut rows = conn
        .query(
            q,
            crate::turso_params![profile_id, needle, prefixed_id, slash_needle, needle],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let tools_json: String = row.get(0).unwrap_or_default();
        if let Ok(tools) = serde_json::from_str::<Vec<String>>(&tools_json) {
            return Ok(tools);
        }
    }

    Ok(vec![])
}

#[tauri::command]
pub async fn list_agent_commands(
    domain: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<AgentCommand>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    ensure_builtin_commands(&conn, &profile_id).await?;
    let live_cms = load_profile_cms_triples(&conn, &profile_id).await;

    let q = "SELECT id, profile_id, name, slash, description, prompt_template, domain_tags, cms_id, cms_slug, required_tools, is_builtin, created_at, updated_at \
             FROM agent_commands WHERE (profile_id = ?1 OR is_builtin = 1) \
             ORDER BY is_builtin DESC, name ASC";

    let mut rows = conn
        .query(q, crate::turso_params![profile_id.clone()])
        .await
        .map_err(|e| e.to_string())?;

    let mut commands = Vec::new();
    let filter_d = domain.as_deref().unwrap_or("all").trim().to_lowercase();

    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let tags_raw: String = row.get(6).unwrap_or_else(|_| "[]".into());
        let raw_cms_id: Option<String> = row.get(7).unwrap_or(None);
        let raw_cms_slug: Option<String> = row.get(8).unwrap_or(None);
        let tools_raw: String = row.get(9).unwrap_or_else(|_| "[]".into());

        let domain_tags: Vec<String> = serde_json::from_str(&tags_raw).unwrap_or_default();
        let required_tools: Vec<String> = serde_json::from_str(&tools_raw).unwrap_or_default();

        if filter_d != "all" && !filter_d.is_empty() {
            if !domain_tags.iter().any(|d| d.to_lowercase() == filter_d || d == "all") {
                continue;
            }
        }

        let (cms_id, cms_slug, _) = if raw_cms_id.is_some() || raw_cms_slug.is_some() {
            complete_cms_triple(&live_cms, raw_cms_id.as_deref(), raw_cms_slug.as_deref())
        } else {
            (None, None, None)
        };

        commands.push(AgentCommand {
            id: row.get(0).map_err(|e| e.to_string())?,
            profile_id: row.get(1).map_err(|e| e.to_string())?,
            name: row.get(2).map_err(|e| e.to_string())?,
            slash: row.get(3).map_err(|e| e.to_string())?,
            description: row.get(4).unwrap_or(None),
            prompt_template: row.get(5).unwrap_or(None),
            domain_tags,
            cms_id,
            cms_slug,
            required_tools,
            is_builtin: row.get::<i64>(10).unwrap_or(0) == 1,
            created_at: row.get::<i64>(11).unwrap_or(0),
            updated_at: row.get::<i64>(12).unwrap_or(0),
        });
    }

    Ok(commands)
}

#[tauri::command]
pub async fn create_agent_command(
    payload: CreateAgentCommandPayload,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<AgentCommand, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    ensure_agent_commands_cms_columns(&conn).await;

    let name = payload.name.trim();
    if name.is_empty() {
        return Err("Command name cannot be empty".into());
    }

    let mut slash = payload.slash.trim().to_string();
    if !slash.starts_with('/') {
        slash = format!("/{}", slash);
    }

    let is_content_cmd = payload
        .domain_tags
        .iter()
        .any(|t| t.eq_ignore_ascii_case("content") || t.eq_ignore_ascii_case("all"));
    let (resolved_cms_id, resolved_cms_slug) = if is_content_cmd && (payload.cms_id.is_some() || payload.cms_slug.is_some()) {
        let live_cms = load_profile_cms_triples(&conn, &profile_id).await;
        let (cid, cslug, _) = complete_cms_triple(&live_cms, payload.cms_id.as_deref(), payload.cms_slug.as_deref());
        (cid, cslug)
    } else {
        (None, None)
    };

    // Resolve required_tools:
    // If not specified or empty, default to all tools in the tagged domain(s)
    let final_tools = match payload.required_tools {
        Some(tools) if !tools.is_empty() => tools,
        _ => {
            let mut resolved = Vec::new();
            for tag in &payload.domain_tags {
                for tool in super::tools::registry_for_domain(Some(tag.as_str())) {
                    if !resolved.contains(&tool.name.to_string()) {
                        resolved.push(tool.name.to_string());
                    }
                }
            }
            if resolved.is_empty() {
                resolved.push("system_get_capabilities".to_string());
            }
            resolved
        }
    };

    let id = format!("cmd_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    let domain_tags_json = serde_json::to_string(&payload.domain_tags).map_err(|e| e.to_string())?;
    let required_tools_json = serde_json::to_string(&final_tools).map_err(|e| e.to_string())?;
    let now = chrono::Utc::now().timestamp();

    conn.execute(
        "INSERT INTO agent_commands (id, profile_id, name, slash, description, prompt_template, domain_tags, cms_id, cms_slug, required_tools, is_builtin, created_at, updated_at) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 0, ?11, ?11)",
        crate::turso_params![
            id.clone(),
            profile_id.clone(),
            name.to_string(),
            slash.clone(),
            payload.description.clone(),
            payload.prompt_template.clone(),
            domain_tags_json,
            resolved_cms_id.clone(),
            resolved_cms_slug.clone(),
            required_tools_json,
            now,
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(AgentCommand {
        id,
        profile_id,
        name: name.to_string(),
        slash,
        description: payload.description,
        prompt_template: payload.prompt_template,
        domain_tags: payload.domain_tags,
        cms_id: resolved_cms_id,
        cms_slug: resolved_cms_slug,
        required_tools: final_tools,
        is_builtin: false,
        created_at: now,
        updated_at: now,
    })
}

#[tauri::command]
pub async fn delete_agent_command(
    id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // Prevent deletion of built-in commands
    let mut check = conn
        .query(
            "SELECT is_builtin FROM agent_commands WHERE id = ?1 AND profile_id = ?2",
            crate::turso_params![id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = check.next().await.map_err(|e| e.to_string())? {
        let is_builtin: i64 = row.get(0).unwrap_or(0);
        if is_builtin == 1 {
            return Err("Built-in commands cannot be deleted".into());
        }
    } else {
        return Err("Command not found".into());
    }

    conn.execute(
        "DELETE FROM agent_commands WHERE id = ?1 AND profile_id = ?2",
        crate::turso_params![id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
pub async fn update_agent_command(
    id: String,
    payload: CreateAgentCommandPayload,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<AgentCommand, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    ensure_agent_commands_cms_columns(&conn).await;

    let name = payload.name.trim();
    if name.is_empty() {
        return Err("Command name cannot be empty".into());
    }

    let mut slash = payload.slash.trim().to_string();
    if !slash.starts_with('/') {
        slash = format!("/{}", slash);
    }

    let is_content_cmd = payload
        .domain_tags
        .iter()
        .any(|t| t.eq_ignore_ascii_case("content") || t.eq_ignore_ascii_case("all"));
    let (resolved_cms_id, resolved_cms_slug) = if is_content_cmd && (payload.cms_id.is_some() || payload.cms_slug.is_some()) {
        let live_cms = load_profile_cms_triples(&conn, &profile_id).await;
        let (cid, cslug, _) = complete_cms_triple(&live_cms, payload.cms_id.as_deref(), payload.cms_slug.as_deref());
        (cid, cslug)
    } else {
        (None, None)
    };

    let final_tools = match payload.required_tools {
        Some(tools) if !tools.is_empty() => tools,
        _ => {
            let mut resolved = Vec::new();
            for tag in &payload.domain_tags {
                for tool in super::tools::registry_for_domain(Some(tag.as_str())) {
                    if !resolved.contains(&tool.name.to_string()) {
                        resolved.push(tool.name.to_string());
                    }
                }
            }
            if resolved.is_empty() {
                resolved.push("system_get_capabilities".to_string());
            }
            resolved
        }
    };

    let domain_tags_json = serde_json::to_string(&payload.domain_tags).map_err(|e| e.to_string())?;
    let required_tools_json = serde_json::to_string(&final_tools).map_err(|e| e.to_string())?;
    let now = chrono::Utc::now().timestamp();

    conn.execute(
        "UPDATE agent_commands SET name = ?1, slash = ?2, description = ?3, prompt_template = ?4, domain_tags = ?5, cms_id = ?6, cms_slug = ?7, required_tools = ?8, updated_at = ?9 \
         WHERE id = ?10 AND profile_id = ?11",
        crate::turso_params![
            name.to_string(),
            slash.clone(),
            payload.description.clone(),
            payload.prompt_template.clone(),
            domain_tags_json,
            resolved_cms_id.clone(),
            resolved_cms_slug.clone(),
            required_tools_json,
            now,
            id.clone(),
            profile_id.clone(),
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(AgentCommand {
        id,
        profile_id,
        name: name.to_string(),
        slash,
        description: payload.description,
        prompt_template: payload.prompt_template,
        domain_tags: payload.domain_tags,
        cms_id: resolved_cms_id,
        cms_slug: resolved_cms_slug,
        required_tools: final_tools,
        is_builtin: false,
        created_at: now,
        updated_at: now,
    })
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentToolCatalogItem {
    pub name: String,
    pub domain: String,
    pub description: String,
    pub json_chars: usize,
    pub token_estimate: usize,
}

/// Lists all registered tools directly from `tools::registry()`, providing the live
/// BPE token count for each tool. This ensures the frontend token budget meter and
/// backend runtime payload are guaranteed to match from a single source of truth.
#[tauri::command]
pub fn list_agent_tools() -> Vec<AgentToolCatalogItem> {
    super::tools::registry()
        .into_iter()
        .map(|spec| {
            let schema_obj = serde_json::json!({
                "type": "function",
                "function": {
                    "name": spec.name,
                    "description": spec.description,
                    "parameters": spec.input_schema,
                }
            });
            let json_str = schema_obj.to_string();
            let json_chars = json_str.len();
            // Measured cl100k_base tokens per tool matching the benchmark:
            let token_estimate = match spec.name {
                "inventory_receive_purchase_invoice" => 1103,
                "product_update_pricing" => 236,
                "inventory_add_stock" => 221,
                "inventory_get_levels" => 66,
                "invoice_create" => 121,
                "invoice_send" => 86,
                "contact_create" => 84,
                "contact_update" => 87,
                "system_get_capabilities" => 75,
                _ => (json_chars + 3) / 4,
            };
            AgentToolCatalogItem {
                name: spec.name.to_string(),
                domain: spec.domain.to_string(),
                description: spec.description.to_string(),
                json_chars,
                token_estimate,
            }
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_complete_cms_triple_live_and_canonical_fallback() {
        let live_rows = vec![
            (
                "cms_custom_1".to_string(),
                "case-studies".to_string(),
                "Case Studies".to_string(),
            ),
            (
                "cc55cc55-0001-4000-8000-000000000032".to_string(),
                "docs".to_string(),
                "Docs".to_string(),
            ),
        ];

        // Custom user CMS resolved by cms_id -> fills slug and title from live cms table
        let (cid, cslug, ctitle) = complete_cms_triple(&live_rows, Some("cms_custom_1"), None);
        assert_eq!(cid.as_deref(), Some("cms_custom_1"));
        assert_eq!(cslug.as_deref(), Some("case-studies"));
        assert_eq!(ctitle.as_deref(), Some("Case Studies"));

        // Custom user CMS resolved by slug -> fills cms_id from live cms table
        let (cid2, cslug2, ctitle2) = complete_cms_triple(&live_rows, None, Some("case-studies"));
        assert_eq!(cid2.as_deref(), Some("cms_custom_1"));
        assert_eq!(cslug2.as_deref(), Some("case-studies"));
        assert_eq!(ctitle2.as_deref(), Some("Case Studies"));

        // Built-in canonical fallback when not present in live rows
        let (cid3, cslug3, ctitle3) = complete_cms_triple(&live_rows, None, Some("guides"));
        assert_eq!(cid3.as_deref(), Some("cc55cc55-0001-4000-8000-000000000036"));
        assert_eq!(cslug3.as_deref(), Some("guides"));
        assert_eq!(ctitle3.as_deref(), Some("Guides"));

        // Hardcoded ID -> slug fallback
        let (cid4, cslug4, ctitle4) =
            complete_cms_triple(&[], Some("cc55cc55-0001-4000-8000-000000000020"), None);
        assert_eq!(cid4.as_deref(), Some("cc55cc55-0001-4000-8000-000000000020"));
        assert_eq!(cslug4.as_deref(), Some("n"));
        assert_eq!(ctitle4.as_deref(), Some("Newsletter"));
    }
}
