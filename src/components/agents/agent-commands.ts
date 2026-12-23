// src/components/agents/agent-commands.ts
// Central configuration for Agent Domains, Starter Commands, Slash Commands, and Suggestions.

import {
  LuLayers,
  LuPackage,
  LuUsers,
  LuFileText,
  LuLaptop,
  LuCpu,
  LuGlobe,
  LuShare2,
  LuDatabase,
  LuMessageSquare,
  LuZap,
  LuBot,
  LuClipboardList,
} from "@qwikest/icons/lucide";
import type { AgentCommand, CmsRow } from "~/lib/types";

export interface DomainOption {
  id: string;
  name: string;
  shortName: string;
}

/**
 * Default always-available agent domains.
 * The rest are on-demand only if installed in installedApps.
 */
export const DEFAULT_AGENT_DOMAINS = ["system", "agents", "crm", "content", "pages", "automation", "artifacts"];

export const DOMAIN_OPTIONS: DomainOption[] = [
  { id: "all", name: "All Domains", shortName: "All" },
  { id: "system", name: "System & Core", shortName: "System" },
  { id: "agents", name: "Agents & Analytics", shortName: "Agents" },
  { id: "crm", name: "CRM & Leads", shortName: "CRM" },
  { id: "content", name: "Blog, Docs & Guides", shortName: "Content" },
  { id: "pages", name: "Website & Pages", shortName: "Pages" },
  { id: "artifacts", name: "Artifacts Studio", shortName: "Artifacts" },
  { id: "automation", name: "Automations & Flows", shortName: "Automations" },
  // On-demand installable app domains
  { id: "forms", name: "Forms & Analytics", shortName: "Forms" },
  { id: "shop", name: "Shop & Stock", shortName: "Shop" },
  { id: "domains", name: "Domains & SSL", shortName: "Domains" },
  { id: "tax", name: "Tax & Filing", shortName: "Tax" },
  { id: "accounts", name: "Accounting & Books", shortName: "Accounts" },
  { id: "payroll", name: "Payroll & Staff", shortName: "Payroll" },
  { id: "social", name: "Social Media", shortName: "Social" },
  { id: "inbox", name: "Inbox & Triage", shortName: "Inbox" },
  { id: "community", name: "Community", shortName: "Community" },
  { id: "chat", name: "Chat Agent", shortName: "Chat" },
];

/**
 * Checks whether a domain is default or its corresponding app is installed.
 */
export function isDomainAvailable(domainId: string, installedApps?: string[] | null): boolean {
  if (domainId === "all") return true;
  if (DEFAULT_AGENT_DOMAINS.includes(domainId)) return true;
  const list = installedApps || [];
  if (list.includes(domainId)) return true;
  if (domainId === "forms" && (list.includes("forms") || list.includes("form"))) return true;
  if (domainId === "chat" && (list.includes("chat") || list.includes("chat-agent") || list.includes("chat_agent"))) return true;
  return false;
}

export const getDomainIcon = (id: string) => {
  switch (id) {
    case "pages":
      return LuLaptop;
    case "forms":
      return LuClipboardList;
    case "domains":
      return LuGlobe;
    case "system":
      return LuCpu;
    case "shop":
      return LuPackage;
    case "crm":
      return LuUsers;
    case "content":
      return LuFileText;
    case "accounts":
      return LuDatabase;
    case "tax":
      return LuFileText;
    case "social":
      return LuShare2;
    case "inbox":
      return LuMessageSquare;
    case "chat":
      return LuMessageSquare;
    case "automation":
      return LuZap;
    case "agents":
      return LuBot;
    case "artifacts":
      return LuLayers;
    default:
      return LuLayers;
  }
};

export interface StarterCommand {
  id: string;
  cmd: string;
  name: string;
  desc: string;
  iconType: "invoice" | "package" | "contact" | "post" | "sparkles";
  requiredTools?: string[];
  cmsId?: string | null;
  cmsSlug?: string | null;
}

export const DOMAIN_STARTER_COMMANDS: Record<string, StarterCommand[]> = {
  all: [
    { id: "cmd_create_page", cmd: "/create-page", name: "Create Website Page", desc: "Draft a new landing page or website page", iconType: "post", requiredTools: ["page_create"] },
    { id: "cmd_add_contact", cmd: "/add-contact", name: "Add CRM Contact", desc: "Register a new client, vendor, or lead", iconType: "contact", requiredTools: ["contact_create"] },
    { id: "cmd_draft_post", cmd: "/write-blog", name: "Write Blog Post", desc: "Draft or publish an editorial blog article with clean HTML", iconType: "post", requiredTools: ["blog_post_create"], cmsId: "cc55cc55-0001-4000-8000-000000000035", cmsSlug: "blog" },
    { id: "cmd_capabilities", cmd: "/capabilities", name: "Discover Capabilities", desc: "Inspect platform tools and abilities", iconType: "sparkles", requiredTools: ["system_get_capabilities"] },
    { id: "cmd_add_inventory_from_invoice", cmd: "/add-inventory-from-invoice", name: "Receive Stock from Invoice", desc: "Scan purchase invoice or PDF to auto-restock items", iconType: "invoice", requiredTools: ["inventory_receive_purchase_invoice"] },
    { id: "cmd_check_stock", cmd: "/check-stock", name: "Check Stock Levels", desc: "Inspect inventory levels, reorder points & batches", iconType: "package", requiredTools: ["inventory_get_levels"] },
  ],
  pages: [
    { id: "cmd_create_page", cmd: "/create-page", name: "Create Website Page", desc: "Draft a new landing page or website page with title and slug", iconType: "post", requiredTools: ["page_create"] },
    { id: "cmd_update_page", cmd: "/update-page", name: "Update Website Page", desc: "Update visual sections, copy, or SEO for an existing page", iconType: "post", requiredTools: ["page_update"] },
    { id: "cmd_publish_page", cmd: "/publish-page", name: "Publish Website Page", desc: "Publish a page or toggle draft status for website", iconType: "sparkles", requiredTools: ["page_publish"] },
    { id: "cmd_list_pages", cmd: "/list-pages", name: "List Website Pages", desc: "List all website pages, slugs, and publication statuses", iconType: "package", requiredTools: ["page_list"] },
    { id: "cmd_create_component", cmd: "/create-component", name: "Create Custom Component", desc: "Build a bespoke interactive HTML/CSS component block", iconType: "sparkles", requiredTools: ["component_create"] },
    { id: "cmd_list_components", cmd: "/list-components", name: "List Custom Components", desc: "List all saved custom HTML/CSS component blocks", iconType: "package", requiredTools: ["component_list"] },
  ],
  crm: [
    { id: "cmd_crm_overview", cmd: "/crm", name: "CRM Today & Overview", desc: "Review contacts, open deals, due follow-ups & stale items", iconType: "contact", requiredTools: ["crm_search_contacts", "crm_list_deals", "crm_list_tasks", "crm_list_stale"] },
    { id: "cmd_crm_followups", cmd: "/followups", name: "Due Follow-ups & Nudges", desc: "Review due/overdue tasks and draft follow-up emails", iconType: "contact", requiredTools: ["crm_list_tasks", "crm_list_stale", "crm_draft_followup"] },
    { id: "cmd_crm_pipeline", cmd: "/pipeline", name: "Pipeline Review", desc: "Inspect deals, stages, and propose stage updates", iconType: "contact", requiredTools: ["crm_list_deals", "crm_get_deal", "crm_list_stages", "crm_update_deal_stage"] },
    { id: "cmd_crm_brief", cmd: "/brief", name: "Contact Brief", desc: "Compile contact context, billing history & save a brief note", iconType: "contact", requiredTools: ["crm_search_contacts", "crm_get_contact", "crm_get_client_billing", "crm_add_note"] },
    { id: "cmd_crm_chase", cmd: "/chase", name: "Chase Unpaid Invoices", desc: "Find unpaid/overdue invoices and draft payment reminders", iconType: "invoice", requiredTools: ["crm_search_contacts", "crm_get_client_billing", "crm_draft_payment_chase"] },
    { id: "cmd_add_contact", cmd: "/add-contact", name: "Add CRM Contact", desc: "Register a new client, vendor, or lead with email/phone", iconType: "contact", requiredTools: ["contact_create"] },
    { id: "cmd_update_contact", cmd: "/update-contact", name: "Update Contact", desc: "Update details, tags, or company info for a contact", iconType: "contact", requiredTools: ["contact_update"] },
  ],
  content: [
    { id: "cmd_draft_post", cmd: "/write-blog", name: "Write Blog Post", desc: "Draft or publish a formatted blog article with clean HTML", iconType: "post", requiredTools: ["blog_post_create"], cmsId: "cc55cc55-0001-4000-8000-000000000035", cmsSlug: "blog" },
    { id: "cmd_write_newsletter", cmd: "/write-newsletter", name: "Write Newsletter", desc: "Draft or publish a newsletter issue with sections, highlights & CTA", iconType: "post", requiredTools: ["blog_post_create"], cmsId: "cc55cc55-0001-4000-8000-000000000020", cmsSlug: "n" },
    { id: "cmd_write_docs", cmd: "/write-docs", name: "Write Docs Article", desc: "Write structured documentation with steps, code blocks, kbd & info-cards", iconType: "post", requiredTools: ["blog_post_create", "content_list"], cmsId: "cc55cc55-0001-4000-8000-000000000032", cmsSlug: "docs" },
    { id: "cmd_write_guide", cmd: "/write-guide", name: "Write Step-by-Step Guide", desc: "Create an actionable how-to guide with prerequisites, numbered steps & FAQ", iconType: "post", requiredTools: ["blog_post_create", "content_list"], cmsId: "cc55cc55-0001-4000-8000-000000000036", cmsSlug: "guides" },
    { id: "cmd_update_content", cmd: "/update-content", name: "Update Blog, Docs or Guide", desc: "Edit body, metadata, collection, or publish status on an existing entry", iconType: "post", requiredTools: ["content_get", "content_update", "content_list"] },
    { id: "cmd_list_content", cmd: "/list-content", name: "List Blog, Docs & Guides", desc: "List existing blog posts, newsletters, docs, guides, and collections", iconType: "package", requiredTools: ["content_list"] },
    { id: "cmd_seo_audit", cmd: "/seo-audit", name: "SEO & Keyword Audit", desc: "Audit SEO titles, meta descriptions, keywords & headings", iconType: "sparkles", requiredTools: ["content_list", "content_get", "content_update"] },
  ],
  system: [
    { id: "cmd_db_status", cmd: "/db-status", name: "Check DB Status & Repair", desc: "Inspect tables, missing columns & app schemas, and auto-repair missing items", iconType: "sparkles", requiredTools: ["system_get_db_status", "system_repair_db"] },
    { id: "cmd_deploy_site", cmd: "/deploy", name: "Deploy Website", desc: "Check Cloudflare status and deploy or redeploy your website", iconType: "sparkles", requiredTools: ["system_get_deploy_status", "system_deploy_site"] },
    { id: "cmd_install_app", cmd: "/install-app", name: "Install App Schema", desc: "Install or repair a BusinessKit app module (shop, tax, inbox, social)", iconType: "package", requiredTools: ["system_get_db_status", "system_repair_db"] },
    { id: "cmd_capabilities", cmd: "/capabilities", name: "Platform Capabilities", desc: "Discover all available BusinessKit platform capabilities", iconType: "sparkles", requiredTools: ["system_get_capabilities"] },
  ],
  artifacts: [
    { id: "cmd_artifact_report", cmd: "/report", name: "Create Business Report", desc: "Pull live metrics into a responsive, print-ready HTML report", iconType: "post", requiredTools: ["artifact_create", "artifact_get", "artifact_list", "artifact_edit"] },
    { id: "cmd_artifact_slides", cmd: "/slides", name: "Create Slide Deck", desc: "Create a 1920x1080 HTML slide deck with speaker notes", iconType: "sparkles", requiredTools: ["artifact_create", "artifact_get", "artifact_list", "artifact_edit"] },
    { id: "cmd_artifact_carousel", cmd: "/carousel", name: "Create Social Carousel", desc: "Create a LinkedIn/Instagram multi-card social carousel deck", iconType: "sparkles", requiredTools: ["artifact_create", "artifact_get", "artifact_list", "artifact_edit"] },
    { id: "cmd_artifact_video", cmd: "/video", name: "Create Video Composition", desc: "Create a HyperFrames animated HTML video composition", iconType: "sparkles", requiredTools: ["artifact_create", "artifact_get", "artifact_list", "artifact_edit", "artifact_render"] },
  ],
  shop: [
    { id: "cmd_add_inventory_from_invoice", cmd: "/add-inventory-from-invoice", name: "Receive Stock from Invoice", desc: "Scan purchase invoice or PDF to auto-restock items", iconType: "invoice", requiredTools: ["inventory_receive_purchase_invoice"] },
    { id: "cmd_check_stock", cmd: "/check-stock", name: "Check Stock Levels", desc: "Inspect inventory levels, reorder points & batches", iconType: "package", requiredTools: ["inventory_get_levels"] },
    { id: "cmd_adjust_stock", cmd: "/adjust-stock", name: "Adjust Stock Quantity", desc: "Record damage, audit variances or stock corrections", iconType: "package", requiredTools: ["inventory_add_stock"] },
    { id: "cmd_create_new_bill", cmd: "/create-new-bill", name: "Create New Sale Bill", desc: "Bill from product name, qty, custom price & discount — or photo a handwritten bill", iconType: "invoice", requiredTools: ["shop_create_new_bill"] },
    { id: "cmd_create_invoice", cmd: "/create-invoice", name: "Create Customer Invoice", desc: "Draft a new retail or wholesale billing invoice", iconType: "invoice", requiredTools: ["invoice_create"] },
    { id: "cmd_send_invoice", cmd: "/send-invoice", name: "Send Invoice", desc: "Send an existing invoice to customer via email or link", iconType: "invoice", requiredTools: ["invoice_send"] },
    { id: "cmd_update_pricing", cmd: "/update-price", name: "Update Product Pricing", desc: "Modify cost price or selling price of an item", iconType: "package", requiredTools: ["product_update_pricing"] },
  ],
  social: [
    { id: "cmd_social_today", cmd: "/social", name: "Social Briefing", desc: "Review pending drafts, unread DMs/reviews, and 7d performance highlights", iconType: "sparkles", requiredTools: ["social_tool_get_digest", "social_tool_list_accounts"] },
    { id: "cmd_social_post", cmd: "/post", name: "Draft Social Post", desc: "Create platform-native pending social drafts from a prompt or brief", iconType: "post", requiredTools: ["social_tool_list_accounts", "social_tool_create_post_draft"] },
    { id: "cmd_social_repurpose", cmd: "/repurpose", name: "Repurpose Asset to Social", desc: "Turn a blog post, shop item, or digital product into social drafts", iconType: "post", requiredTools: ["content_list", "content_get", "social_tool_list_accounts", "social_tool_repurpose"] },
    { id: "cmd_social_inbox", cmd: "/social-inbox", name: "Triage Social Inbox", desc: "Review unread DMs, comments, & reviews and save reply drafts", iconType: "contact", requiredTools: ["social_tool_list_conversations", "social_tool_get_conversation", "social_tool_save_reply_draft"] },
    { id: "cmd_social_reply", cmd: "/social-reply", name: "Draft Social Reply", desc: "Draft a grounded DM, comment, or review reply with CRM context", iconType: "contact", requiredTools: ["social_tool_get_conversation", "crm_get_contact", "social_tool_save_reply_draft"] },
    { id: "cmd_social_analytics", cmd: "/social-analytics", name: "Social Analytics & Strategy", desc: "Analyze top posts by saves/shares, best posting times & queue slots", iconType: "sparkles", requiredTools: ["social_tool_get_analytics", "social_tool_list_queue"] },
    { id: "cmd_social_competitors", cmd: "/competitors", name: "Analyze Competitors", desc: "Score tracked competitor hooks/CTAs and draft inspired posts", iconType: "sparkles", requiredTools: ["social_tool_list_competitors", "social_tool_analyze_competitor", "social_tool_create_post_draft"] },
  ],
  inbox: [
    { id: "cmd_inbox_today", cmd: "/inbox", name: "Inbox Digest", desc: "Summarize unread threads, held mail, and pending drafts", iconType: "sparkles", requiredTools: ["inbox_tool_get_digest", "inbox_tool_list_mailboxes", "inbox_tool_list_held"] },
    { id: "cmd_inbox_triage", cmd: "/triage", name: "Triage Inbox Threads", desc: "Categorize threads, label priorities, and summarize long chains", iconType: "sparkles", requiredTools: ["inbox_tool_search_threads", "inbox_tool_get_thread", "inbox_tool_set_category"] },
    { id: "cmd_inbox_reply", cmd: "/reply", name: "Draft Email Reply", desc: "Draft a contextual reply with CRM and invoice history", iconType: "post", requiredTools: ["inbox_tool_search_threads", "inbox_tool_get_thread", "inbox_tool_draft_reply"] },
    { id: "cmd_inbox_drafts", cmd: "/drafts", name: "Review Pending Drafts", desc: "Inspect unsent drafts and propose approved sends", iconType: "post", requiredTools: ["inbox_tool_list_drafts", "inbox_tool_propose_send"] },
    { id: "cmd_inbox_otp", cmd: "/otp", name: "Extract OTP Code", desc: "Find latest verification codes or login links in inbox", iconType: "sparkles", requiredTools: ["inbox_tool_search_threads", "inbox_tool_extract_verification_code"] },
    { id: "cmd_inbox_rules", cmd: "/inbox-rules", name: "Manage Inbox Rules", desc: "Inspect or create plain-English triage & address rules", iconType: "sparkles", requiredTools: ["inbox_tool_list_rules", "inbox_tool_create_rule"] },
  ],
  automation: [
    { id: "cmd_automation_list", cmd: "/automations", name: "List Automations", desc: "List cloud automations, schedules, statuses, and runs", iconType: "sparkles", requiredTools: ["automation_list"] },
    { id: "cmd_automation_create", cmd: "/create-automation", name: "Create Automation", desc: "Draft an inactive cloud workflow or AI loop from a prompt", iconType: "sparkles", requiredTools: ["automation_create", "system_get_capabilities"] },
    { id: "cmd_automation_update", cmd: "/update-automation", name: "Update Automation", desc: "Modify steps, schedule, or approval policy safely", iconType: "sparkles", requiredTools: ["automation_list", "automation_get", "automation_update"] },
    { id: "cmd_automation_test", cmd: "/test-automation", name: "Test Run Automation", desc: "Queue an immediate test run and inspect logs", iconType: "sparkles", requiredTools: ["automation_list", "automation_run_now", "automation_runs"] },
    { id: "cmd_automation_runs", cmd: "/automation-runs", name: "Automation Run Logs", desc: "Inspect recent runs, approvals, and token cost", iconType: "sparkles", requiredTools: ["automation_list", "automation_get", "automation_runs"] },
  ],
  forms: [
    { id: "cmd_forms_list", cmd: "/forms", name: "List Forms", desc: "List all forms with response counts, views, starts, and status", iconType: "package", requiredTools: ["form_list"] },
    { id: "cmd_forms_create", cmd: "/create-form", name: "Create Form", desc: "Design and create a form with structured questions and settings", iconType: "post", requiredTools: ["form_create", "form_list"] },
    { id: "cmd_forms_submissions", cmd: "/form-submissions", name: "Review Form Submissions", desc: "Inspect submissions and promote qualified respondents to CRM", iconType: "contact", requiredTools: ["form_list", "form_list_submissions", "form_get_submission", "form_submission_to_crm"] },
    { id: "cmd_forms_analytics", cmd: "/form-analytics", name: "Analyze Form Summary", desc: "Analyze funnel conversion, NPS/choices, segments & takeaways", iconType: "sparkles", requiredTools: ["form_list", "form_get_summary"] },
  ],
  agents: [
    { id: "cmd_agent_create_bot", cmd: "/create-bot", name: "Create Bot", desc: "Create a custom AI bot with role, system prompt, model, and scoped tools", iconType: "sparkles", requiredTools: ["agent_bot_create", "agent_bot_list", "system_get_capabilities"] },
    { id: "cmd_agent_list_bots", cmd: "/bots", name: "List Bots", desc: "List custom bots, models, active state, runs, and token costs", iconType: "package", requiredTools: ["agent_bot_list"] },
    { id: "cmd_agent_create_command", cmd: "/create-command", name: "Create Slash Command", desc: "Create a custom /slash command with prompt template and tools", iconType: "sparkles", requiredTools: ["agent_command_create", "agent_command_list", "system_get_capabilities"] },
    { id: "cmd_agent_list_commands", cmd: "/commands", name: "List Commands", desc: "List built-in and custom slash commands across domains", iconType: "package", requiredTools: ["agent_command_list"] },
    { id: "cmd_agent_analytics", cmd: "/agent-analytics", name: "Agent Cost & Usage Analytics", desc: "Inspect AI agent spend, token usage, model breakdowns & per-bot cost", iconType: "sparkles", requiredTools: ["agent_analytics_get", "agent_bot_list"] },
  ],
};

export interface SlashCommandItem {
  id: string;
  slash: string;
  name: string;
  desc: string;
  category: string;
  requiredTools?: string[];
  cmsId?: string | null;
  cmsSlug?: string | null;
  promptTemplate?: string | null;
}

export const SLASH_CATEGORIES: { id: string; name: string }[] = [
  { id: "crm", name: "CRM" },
  { id: "content", name: "Content" },
  { id: "pages", name: "Pages" },
  { id: "forms", name: "Forms" },
  { id: "artifacts", name: "Artifacts" },
  { id: "agents", name: "Agents" },
  { id: "automation", name: "Automations" },
  { id: "social", name: "Social" },
  { id: "inbox", name: "Inbox" },
  { id: "shop", name: "Shop" },
  { id: "system", name: "System" },
];

export const SLASH_COMMANDS: SlashCommandItem[] = [
  // ── Artifacts Domain ──
  {
    id: "cmd_artifact_report",
    slash: "/report",
    name: "Create Business Report",
    desc: "Pull live metrics into a responsive, print-ready HTML report artifact",
    category: "artifacts",
    requiredTools: ["artifact_create", "artifact_get", "artifact_list", "artifact_edit"],
  },
  {
    id: "cmd_artifact_slides",
    slash: "/slides",
    name: "Create Slide Deck",
    desc: "Create a 1920x1080 HTML slide deck with speaker notes",
    category: "artifacts",
    requiredTools: ["artifact_create", "artifact_get", "artifact_list", "artifact_edit"],
  },
  {
    id: "cmd_artifact_carousel",
    slash: "/carousel",
    name: "Create Social Carousel",
    desc: "Create a LinkedIn/Instagram multi-card social carousel deck",
    category: "artifacts",
    requiredTools: ["artifact_create", "artifact_get", "artifact_list", "artifact_edit"],
  },
  {
    id: "cmd_artifact_video",
    slash: "/video",
    name: "Create Video Composition",
    desc: "Create a HyperFrames animated HTML video composition",
    category: "artifacts",
    requiredTools: ["artifact_create", "artifact_get", "artifact_list", "artifact_edit", "artifact_render"],
  },
  // ── Pages Domain (Default) ──
  {
    id: "cmd_create_page",
    slash: "/create-page",
    name: "Create Website Page",
    desc: "Draft a new landing page or website page with title and slug",
    category: "pages",
    requiredTools: ["page_create"],
  },
  {
    id: "cmd_update_page",
    slash: "/update-page",
    name: "Update Website Page",
    desc: "Update visual sections, copy, or SEO for an existing page",
    category: "pages",
    requiredTools: ["page_update"],
  },
  {
    id: "cmd_publish_page",
    slash: "/publish-page",
    name: "Publish Website Page",
    desc: "Publish a page or toggle draft status for website",
    category: "pages",
    requiredTools: ["page_publish"],
  },
  {
    id: "cmd_list_pages",
    slash: "/list-pages",
    name: "List Website Pages",
    desc: "List all website pages, slugs, and publication statuses",
    category: "pages",
    requiredTools: ["page_list"],
  },
  {
    id: "cmd_create_component",
    slash: "/create-component",
    name: "Create Custom Component",
    desc: "Build a bespoke interactive HTML/CSS component block",
    category: "pages",
    requiredTools: ["component_create"],
  },
  {
    id: "cmd_list_components",
    slash: "/list-components",
    name: "List Custom Components",
    desc: "List all saved custom HTML/CSS component blocks",
    category: "pages",
    requiredTools: ["component_list"],
  },

  // ── CRM Domain (Default) ──
  {
    id: "cmd_crm_overview",
    slash: "/crm",
    name: "CRM Today & Overview",
    desc: "Review contacts, open deals, due follow-ups, and stale items",
    category: "crm",
    requiredTools: ["crm_search_contacts", "crm_list_deals", "crm_list_tasks", "crm_list_stale"],
  },
  {
    id: "cmd_crm_followups",
    slash: "/followups",
    name: "Due Follow-ups & Nudges",
    desc: "Review due/overdue tasks and draft follow-up nudges",
    category: "crm",
    requiredTools: ["crm_list_tasks", "crm_list_stale", "crm_draft_followup"],
  },
  {
    id: "cmd_crm_pipeline",
    slash: "/pipeline",
    name: "CRM Pipeline Review",
    desc: "Inspect pipeline deals, stages, and propose stage updates",
    category: "crm",
    requiredTools: ["crm_list_deals", "crm_get_deal", "crm_list_stages", "crm_update_deal_stage"],
  },
  {
    id: "cmd_crm_brief",
    slash: "/brief",
    name: "Contact Brief",
    desc: "Compile contact context, billing history, and save a brief note",
    category: "crm",
    requiredTools: ["crm_search_contacts", "crm_get_contact", "crm_get_client_billing", "crm_add_note"],
  },
  {
    id: "cmd_crm_chase",
    slash: "/chase",
    name: "Chase Unpaid Invoices",
    desc: "Find unpaid/overdue client invoices and save payment reminder drafts",
    category: "crm",
    requiredTools: ["crm_search_contacts", "crm_get_client_billing", "crm_draft_payment_chase"],
  },
  {
    id: "cmd_add_contact",
    slash: "/add-contact",
    name: "Add CRM Contact",
    desc: "Register a new client, vendor, or lead with email/phone",
    category: "crm",
    requiredTools: ["contact_create"],
  },
  {
    id: "cmd_update_contact",
    slash: "/update-contact",
    name: "Update CRM Contact",
    desc: "Update tags, phone number, company, or lifecycle stage",
    category: "crm",
    requiredTools: ["contact_update"],
  },

  // ── Content Domain (Default) ──
  {
    id: "cmd_draft_post",
    slash: "/write-blog",
    name: "Write Blog Post",
    desc: "Draft or publish a formatted blog article with clean HTML",
    category: "content",
    cmsId: "cc55cc55-0001-4000-8000-000000000035",
    cmsSlug: "blog",
    requiredTools: ["blog_post_create"],
  },
  {
    id: "cmd_write_newsletter",
    slash: "/write-newsletter",
    name: "Write Newsletter",
    desc: "Draft or publish a newsletter issue with sections, highlights, and CTA",
    category: "content",
    cmsId: "cc55cc55-0001-4000-8000-000000000020",
    cmsSlug: "n",
    requiredTools: ["blog_post_create"],
  },
  {
    id: "cmd_write_docs",
    slash: "/write-docs",
    name: "Write Docs Article",
    desc: "Write structured documentation (steps, file code blocks, kbd, info-cards, accordions)",
    category: "content",
    cmsId: "cc55cc55-0001-4000-8000-000000000032",
    cmsSlug: "docs",
    requiredTools: ["blog_post_create", "content_list"],
  },
  {
    id: "cmd_write_guide",
    slash: "/write-guide",
    name: "Write Step-by-Step Guide",
    desc: "Create an actionable how-to guide with prerequisites, numbered steps, and FAQ",
    category: "content",
    cmsId: "cc55cc55-0001-4000-8000-000000000036",
    cmsSlug: "guides",
    requiredTools: ["blog_post_create", "content_list"],
  },
  {
    id: "cmd_update_content",
    slash: "/update-content",
    name: "Update Blog, Docs or Guide",
    desc: "Edit body, metadata, collection, or publish status on an existing post, doc, guide, or newsletter",
    category: "content",
    requiredTools: ["content_get", "content_update", "content_list"],
  },
  {
    id: "cmd_list_content",
    slash: "/list-content",
    name: "List Blog, Docs & Guides",
    desc: "List existing blog posts, newsletters, docs, guides, and collections",
    category: "content",
    requiredTools: ["content_list"],
  },
  {
    id: "cmd_seo_audit",
    slash: "/seo-audit",
    name: "SEO & Keyword Audit",
    desc: "Audit SEO titles, meta descriptions, keywords & headings",
    category: "content",
    requiredTools: ["content_list", "content_get", "content_update"],
  },

  // ── System Domain (Default) ──
  {
    id: "cmd_db_status",
    slash: "/db-status",
    name: "Check DB Status & Repair",
    desc: "Inspect tables, missing columns & installed app schemas; repair missing tables or migrations",
    category: "system",
    requiredTools: ["system_get_db_status", "system_repair_db"],
  },
  {
    id: "cmd_deploy_site",
    slash: "/deploy",
    name: "Deploy Website",
    desc: "Check Cloudflare connection and deploy or redeploy your website",
    category: "system",
    requiredTools: ["system_get_deploy_status", "system_deploy_site"],
  },
  {
    id: "cmd_install_app",
    slash: "/install-app",
    name: "Install App Schema",
    desc: "Install or repair a BusinessKit app module (shop, tax, accounts, inbox, social, etc.)",
    category: "system",
    requiredTools: ["system_get_db_status", "system_repair_db"],
  },
  {
    id: "cmd_capabilities",
    slash: "/capabilities",
    name: "Platform Capabilities",
    desc: "Discover all available BusinessKit platform capabilities",
    category: "system",
    requiredTools: ["system_get_capabilities"],
  },

  // ── Shop Domain (On Demand / If Installed) ──
  {
    id: "cmd_add_inventory_from_invoice",
    slash: "/add-inventory-from-invoice",
    name: "Add Inventory from Invoice",
    desc: "Scan purchase invoice or PDF to auto-restock items as a Purchase",
    category: "shop",
    requiredTools: ["inventory_receive_purchase_invoice"],
  },
  {
    id: "cmd_check_stock",
    slash: "/check-stock",
    name: "Check Stock Levels",
    desc: "Query current inventory levels across catalog and warehouses",
    category: "shop",
    requiredTools: ["inventory_get_levels"],
  },
  {
    id: "cmd_adjust_stock",
    slash: "/adjust-stock",
    name: "Adjust Stock Quantity",
    desc: "Add or remove inventory units for a specific SKU",
    category: "shop",
    requiredTools: ["inventory_add_stock"],
  },
  {
    id: "cmd_create_new_bill",
    slash: "/create-new-bill",
    name: "Create New Sale Bill",
    desc: "Bill with custom price & discount per item — or photo/paste a handwritten bill",
    category: "shop",
    requiredTools: ["shop_create_new_bill"],
  },
  {
    id: "cmd_create_invoice",
    slash: "/create-invoice",
    name: "Create Customer Invoice",
    desc: "Draft a formal B2B invoice with description-only line items",
    category: "shop",
    requiredTools: ["invoice_create"],
  },
  {
    id: "cmd_send_invoice",
    slash: "/send-invoice",
    name: "Send Invoice",
    desc: "Send an existing invoice to customer via email or link",
    category: "shop",
    requiredTools: ["invoice_send"],
  },
  {
    id: "cmd_update_pricing",
    slash: "/update-price",
    name: "Update Product Pricing",
    desc: "Modify cost price or selling price of an item in catalog",
    category: "shop",
    requiredTools: ["product_update_pricing"],
  },

  // ── Social Media Domain (On Demand / If Installed) ──
  {
    id: "cmd_social_today",
    slash: "/social",
    name: "Social Digest & Briefing",
    desc: "Review pending drafts, unread DMs/comments/reviews, and 7d highlights",
    category: "social",
    requiredTools: ["social_tool_get_digest", "social_tool_list_accounts", "social_tool_list_posts"],
  },
  {
    id: "cmd_social_post",
    slash: "/post",
    name: "Draft Social Post",
    desc: "Draft brand-voiced social posts saved for review (never live-publishes)",
    category: "social",
    requiredTools: ["social_tool_list_accounts", "social_tool_create_post_draft"],
  },
  {
    id: "cmd_social_repurpose",
    slash: "/repurpose",
    name: "Repurpose Asset to Social",
    desc: "Turn a blog article, shop item, or digital product into platform-native drafts",
    category: "social",
    requiredTools: ["content_list", "content_get", "social_tool_list_accounts", "social_tool_repurpose"],
  },
  {
    id: "cmd_social_inbox",
    slash: "/social-inbox",
    name: "Triage Social Inbox",
    desc: "Review unread DMs, comments & Google Business reviews and save reply drafts",
    category: "social",
    requiredTools: ["social_tool_list_conversations", "social_tool_get_conversation", "social_tool_save_reply_draft", "social_tool_link_crm_contact"],
  },
  {
    id: "cmd_social_reply",
    slash: "/social-reply",
    name: "Draft Social Reply",
    desc: "Draft a grounded reply for a DM, comment, or review using CRM context",
    category: "social",
    requiredTools: ["social_tool_get_conversation", "crm_get_contact", "social_tool_save_reply_draft"],
  },
  {
    id: "cmd_social_analytics",
    slash: "/social-analytics",
    name: "Social Analytics & Strategy",
    desc: "Analyze top posts by saves/shares, best posting times, and queue slots",
    category: "social",
    requiredTools: ["social_tool_get_analytics", "social_tool_list_queue"],
  },
  {
    id: "cmd_social_competitors",
    slash: "/competitors",
    name: "Analyze Social Competitors",
    desc: "Score tracked competitor hooks/CTAs and draft inspired original posts",
    category: "social",
    requiredTools: ["social_tool_list_competitors", "social_tool_analyze_competitor", "social_tool_create_post_draft"],
  },

  // ── Unified Inbox Domain (On Demand / If Installed) ──
  {
    id: "cmd_inbox_today",
    slash: "/inbox",
    name: "Inbox Digest",
    desc: "Summarize unread threads, held mail, and pending drafts",
    category: "inbox",
    requiredTools: ["inbox_tool_get_digest", "inbox_tool_list_mailboxes", "inbox_tool_list_held"],
  },
  {
    id: "cmd_inbox_triage",
    slash: "/triage",
    name: "Triage Inbox Threads",
    desc: "Categorize, label, and summarize active email threads",
    category: "inbox",
    requiredTools: ["inbox_tool_search_threads", "inbox_tool_get_thread", "inbox_tool_set_category"],
  },
  {
    id: "cmd_inbox_reply",
    slash: "/reply",
    name: "Draft Email Reply",
    desc: "Draft a contextual reply grounded in thread & CRM history",
    category: "inbox",
    requiredTools: ["inbox_tool_search_threads", "inbox_tool_get_thread", "inbox_tool_draft_reply"],
  },
  {
    id: "cmd_inbox_drafts",
    slash: "/drafts",
    name: "Review Email Drafts",
    desc: "Inspect unsent email drafts and propose approved sends",
    category: "inbox",
    requiredTools: ["inbox_tool_list_drafts", "inbox_tool_propose_send"],
  },
  {
    id: "cmd_inbox_otp",
    slash: "/otp",
    name: "Extract OTP Code",
    desc: "Find recent verification codes or login links in inbox",
    category: "inbox",
    requiredTools: ["inbox_tool_search_threads", "inbox_tool_extract_verification_code"],
  },
  {
    id: "cmd_inbox_rules",
    slash: "/inbox-rules",
    name: "Manage Inbox Rules",
    desc: "List or create plain-English email triage rules",
    category: "inbox",
    requiredTools: ["inbox_tool_list_rules", "inbox_tool_create_rule"],
  },

  // ── Cloud Automations Domain (Default) ──
  {
    id: "cmd_automation_list",
    slash: "/automations",
    name: "List Automations",
    desc: "List cloud automations, schedules, active state, and recent run stats",
    category: "automation",
    requiredTools: ["automation_list"],
  },
  {
    id: "cmd_automation_create",
    slash: "/create-automation",
    name: "Create Automation",
    desc: "Draft a new inactive cloud automation workflow from plain English",
    category: "automation",
    requiredTools: ["automation_create", "system_get_capabilities"],
  },
  {
    id: "cmd_automation_update",
    slash: "/update-automation",
    name: "Update Automation",
    desc: "Modify steps, schedule, or approval policy on an automation",
    category: "automation",
    requiredTools: ["automation_list", "automation_get", "automation_update"],
  },
  {
    id: "cmd_automation_test",
    slash: "/test-automation",
    name: "Test Run Automation",
    desc: "Trigger an immediate test run and inspect workflow execution logs",
    category: "automation",
    requiredTools: ["automation_list", "automation_run_now", "automation_runs"],
  },
  {
    id: "cmd_automation_runs",
    slash: "/automation-runs",
    name: "Automation Run Logs",
    desc: "Inspect recent automation run history, step logs, approvals, and cost",
    category: "automation",
    requiredTools: ["automation_list", "automation_get", "automation_runs"],
  },
  // ── Agents, Bots, Commands & Cost Analytics Domain ──
  {
    id: "cmd_agent_create_bot",
    slash: "/create-bot",
    name: "Create Bot",
    desc: "Create a custom AI bot with role, system prompt, model, and scoped tools",
    category: "agents",
    requiredTools: ["agent_bot_create", "agent_bot_list", "system_get_capabilities"],
  },
  {
    id: "cmd_agent_list_bots",
    slash: "/bots",
    name: "List Bots",
    desc: "List custom bots, models, active state, runs, and token costs",
    category: "agents",
    requiredTools: ["agent_bot_list"],
  },
  {
    id: "cmd_agent_create_command",
    slash: "/create-command",
    name: "Create Slash Command",
    desc: "Create a custom /slash command with prompt template, domain tags, and tools",
    category: "agents",
    requiredTools: ["agent_command_create", "agent_command_list", "system_get_capabilities"],
  },
  {
    id: "cmd_agent_list_commands",
    slash: "/commands",
    name: "List Commands",
    desc: "List built-in and custom slash commands across domains",
    category: "agents",
    requiredTools: ["agent_command_list"],
  },
  {
    id: "cmd_agent_analytics",
    slash: "/agent-analytics",
    name: "Agent Cost & Usage Analytics",
    desc: "Inspect AI agent spend, token usage, model/provider breakdowns, and per-bot cost",
    category: "agents",
    requiredTools: ["agent_analytics_get", "agent_bot_list"],
  },
  // ── Forms Domain (On Demand / If Installed) ──
  {
    id: "cmd_forms_list",
    slash: "/forms",
    name: "List Forms",
    desc: "List all forms with response counts, views, starts, and published status",
    category: "forms",
    requiredTools: ["form_list"],
  },
  {
    id: "cmd_forms_create",
    slash: "/create-form",
    name: "Create Form",
    desc: "Design and create a form with structured questions and settings",
    category: "forms",
    requiredTools: ["form_create", "form_list"],
  },
  {
    id: "cmd_forms_submissions",
    slash: "/form-submissions",
    name: "Review Form Submissions",
    desc: "Inspect form submissions and promote qualified respondents to CRM contacts",
    category: "forms",
    requiredTools: ["form_list", "form_list_submissions", "form_get_submission", "form_submission_to_crm"],
  },
  {
    id: "cmd_forms_analytics",
    slash: "/form-analytics",
    name: "Analyze Form Summary & Funnel",
    desc: "Analyze conversion funnel, segments, NPS/choices, and open-ended takeaways",
    category: "forms",
    requiredTools: ["form_list", "form_get_summary"],
  },
];

export interface FollowupChip {
  id: string;
  label: string;
  text: string;
  requiredTools?: string[];
}

export const INVOICE_RESTOCK_TEMPLATE = `/add-inventory-from-invoice \n\nFor New Products:\nSelling Price (Rate) = Cost + % ?\nDiscount = % ?`;

export const NEW_BILL_TEMPLATE = `/create-new-bill \n\nEnter each item on its own line, e.g.:\n  5 Box Tellzy 40 Tab  rate 1258.83  disc 15%\n  10 Paracetamol 500mg  rate 45  disc 10%\n\nOr just paste / photo a handwritten bill — I'll read it.\n\nCustomer name (optional):\nPayment mode (cash / upi / credit):`;

export function getCommandInputText(cmdStr: string): string {
  if (cmdStr.startsWith("/add-inventory-from-invoice")) {
    return INVOICE_RESTOCK_TEMPLATE;
  }
  if (cmdStr.startsWith("/create-new-bill") || cmdStr.startsWith("/new-bill")) {
    return NEW_BILL_TEMPLATE;
  }
  return cmdStr.endsWith(" ") ? cmdStr : `${cmdStr} `;
}

export const FOLLOWUP_CHIPS: FollowupChip[] = [
  { id: "cmd_crm_overview", label: "CRM Today", text: "/crm ", requiredTools: ["crm_search_contacts", "crm_list_deals", "crm_list_tasks", "crm_list_stale"] },
  { id: "cmd_crm_followups", label: "Due follow-ups", text: "/followups ", requiredTools: ["crm_list_tasks", "crm_list_stale", "crm_draft_followup"] },
  { id: "cmd_crm_pipeline", label: "Pipeline review", text: "/pipeline ", requiredTools: ["crm_list_deals", "crm_get_deal", "crm_list_stages", "crm_update_deal_stage"] },
  { id: "cmd_crm_brief", label: "Contact brief", text: "/brief ", requiredTools: ["crm_search_contacts", "crm_get_contact", "crm_get_client_billing", "crm_add_note"] },
  { id: "cmd_crm_chase", label: "Chase invoices", text: "/chase ", requiredTools: ["crm_search_contacts", "crm_get_client_billing", "crm_draft_payment_chase"] },
  { id: "cmd_create_page", label: "Create website page", text: "/create-page ", requiredTools: ["page_create"] },
  { id: "cmd_add_contact", label: "Add contact", text: "/add-contact ", requiredTools: ["contact_create"] },
  { id: "cmd_draft_post", label: "Write blog post", text: "/write-blog ", requiredTools: ["blog_post_create"] },
  { id: "cmd_write_newsletter", label: "Write newsletter", text: "/write-newsletter ", requiredTools: ["blog_post_create"] },
  { id: "cmd_write_docs", label: "Write docs", text: "/write-docs ", requiredTools: ["blog_post_create", "content_list"] },
  { id: "cmd_write_guide", label: "Write guide", text: "/write-guide ", requiredTools: ["blog_post_create", "content_list"] },
  { id: "cmd_db_status", label: "Check DB status", text: "/db-status ", requiredTools: ["system_get_db_status", "system_repair_db"] },
  { id: "cmd_deploy_site", label: "Deploy site", text: "/deploy ", requiredTools: ["system_get_deploy_status", "system_deploy_site"] },
  { id: "cmd_capabilities", label: "Capabilities", text: "/capabilities ", requiredTools: ["system_get_capabilities"] },
  { id: "cmd_add_inventory_from_invoice", label: "Restock from invoice", text: INVOICE_RESTOCK_TEMPLATE, requiredTools: ["inventory_receive_purchase_invoice"] },
  { id: "cmd_check_stock", label: "Check inventory", text: "/check-stock ", requiredTools: ["inventory_get_levels"] },
  { id: "cmd_create_invoice", label: "Create invoice", text: "/create-invoice ", requiredTools: ["invoice_create"] },
  { id: "cmd_create_new_bill", label: "New sale bill", text: NEW_BILL_TEMPLATE, requiredTools: ["shop_create_new_bill"] },
  { id: "cmd_social_today", label: "Social Digest", text: "/social ", requiredTools: ["social_tool_get_digest", "social_tool_list_accounts"] },
  { id: "cmd_social_post", label: "Draft social post", text: "/post ", requiredTools: ["social_tool_list_accounts", "social_tool_create_post_draft"] },
  { id: "cmd_social_repurpose", label: "Repurpose to social", text: "/repurpose ", requiredTools: ["social_tool_repurpose"] },
  { id: "cmd_automation_list", label: "List automations", text: "/automations ", requiredTools: ["automation_list"] },
  { id: "cmd_automation_create", label: "Create automation", text: "/create-automation ", requiredTools: ["automation_create", "system_get_capabilities"] },
  { id: "cmd_automation_test", label: "Test automation", text: "/test-automation ", requiredTools: ["automation_list", "automation_run_now", "automation_runs"] },
  { id: "cmd_agent_create_bot", label: "Create bot", text: "/create-bot ", requiredTools: ["agent_bot_create", "agent_bot_list", "system_get_capabilities"] },
  { id: "cmd_agent_create_command", label: "Create command", text: "/create-command ", requiredTools: ["agent_command_create", "agent_command_list", "system_get_capabilities"] },
  { id: "cmd_agent_analytics", label: "Agent cost analytics", text: "/agent-analytics ", requiredTools: ["agent_analytics_get", "agent_bot_list"] },
  { id: "cmd_forms_list", label: "List forms", text: "/forms ", requiredTools: ["form_list"] },
  { id: "cmd_forms_create", label: "Create form", text: "/create-form ", requiredTools: ["form_create", "form_list"] },
  { id: "cmd_forms_analytics", label: "Form analytics", text: "/form-analytics ", requiredTools: ["form_list", "form_get_summary"] },
];

export function resolveCommandIdFromText(
  text: string,
  customCommands?: AgentCommand[] | null
): string | null {
  const trimmed = text.trim().toLowerCase();
  if (!trimmed) return null;
  if (customCommands && customCommands.length > 0) {
    for (const cmd of customCommands) {
      if (trimmed.startsWith(cmd.slash.toLowerCase())) {
        return cmd.id;
      }
    }
  }
  for (const cmd of SLASH_COMMANDS) {
    if (trimmed.startsWith(cmd.slash.toLowerCase())) {
      return cmd.id;
    }
  }
  return null;
}

/**
 * Real-time domain detector based on command prefix or slash token.
 */
export function detectDomainFromCommand(
  text: string,
  customCommands?: AgentCommand[] | null
): string | null {
  const trimmed = text.trim().toLowerCase();
  if (!trimmed) return null;

  if (customCommands && customCommands.length > 0) {
    for (const cmd of customCommands) {
      if (trimmed.startsWith(cmd.slash.toLowerCase())) {
        if (cmd.cmsId || cmd.cmsSlug) return "content";
        if (cmd.domainTags && cmd.domainTags.length > 0 && cmd.domainTags[0] !== "all") {
          return cmd.domainTags[0].toLowerCase();
        }
      }
    }
  }

  // 1. Check pages commands
  if (
    trimmed.startsWith("/create-page") ||
    trimmed.startsWith("/update-page") ||
    trimmed.startsWith("/publish-page") ||
    trimmed.startsWith("/list-pages") ||
    trimmed.startsWith("/create-component") ||
    trimmed.startsWith("/list-components") ||
    trimmed.startsWith("/pages") ||
    trimmed.startsWith("/page") ||
    trimmed.startsWith("/component") ||
    trimmed.startsWith("/website")
  ) {
    return "pages";
  }

  // 2. Check crm commands
  if (
    trimmed.startsWith("/crm") ||
    trimmed.startsWith("/followups") ||
    trimmed.startsWith("/pipeline") ||
    trimmed.startsWith("/brief") ||
    trimmed.startsWith("/chase") ||
    trimmed.startsWith("/add-contact") ||
    trimmed.startsWith("/update-contact") ||
    trimmed.startsWith("/create-lead") ||
    trimmed.startsWith("/lead") ||
    trimmed.startsWith("/contact")
  ) {
    return "crm";
  }

  // 2.5 Check social commands before content (so /post routes to social)
  if (
    trimmed.startsWith("/social") ||
    trimmed.startsWith("/post") ||
    trimmed.startsWith("/repurpose") ||
    trimmed.startsWith("/competitors")
  ) {
    return "social";
  }

  // 2.6 Check inbox commands
  if (
    trimmed.startsWith("/inbox") ||
    trimmed.startsWith("/triage") ||
    trimmed.startsWith("/reply") ||
    trimmed.startsWith("/drafts") ||
    trimmed.startsWith("/otp")
  ) {
    return "inbox";
  }

  // 2.7 Check automation commands
  if (
    trimmed.startsWith("/automations") ||
    trimmed.startsWith("/create-automation") ||
    trimmed.startsWith("/update-automation") ||
    trimmed.startsWith("/test-automation") ||
    trimmed.startsWith("/automation-runs") ||
    trimmed.startsWith("/run-automation")
  ) {
    return "automation";
  }

  // 3. Check content commands
  if (
    trimmed.startsWith("/write-blog") ||
    trimmed.startsWith("/write-newsletter") ||
    trimmed.startsWith("/draft-post") ||
    trimmed.startsWith("/publish-post") ||
    trimmed.startsWith("/write-docs") ||
    trimmed.startsWith("/write-guide") ||
    trimmed.startsWith("/update-content") ||
    trimmed.startsWith("/list-content") ||
    trimmed.startsWith("/get-content") ||
    trimmed.startsWith("/seo-audit") ||
    trimmed.startsWith("/blog") ||
    trimmed.startsWith("/article") ||
    trimmed.startsWith("/docs") ||
    trimmed.startsWith("/guide") ||
    trimmed.startsWith("/notes") ||
    trimmed.startsWith("/newsletter") ||
    trimmed.startsWith("/compare") ||
    trimmed.startsWith("/prompt")
  ) {
    return "content";
  }

  // 4. Check artifacts commands
  if (
    trimmed.startsWith("/report") ||
    trimmed.startsWith("/slides") ||
    trimmed.startsWith("/carousel") ||
    trimmed.startsWith("/video")
  ) {
    return "artifacts";
  }

  // 4b. Check system commands
  if (
    trimmed.startsWith("/db-status") ||
    trimmed.startsWith("/check-db") ||
    trimmed.startsWith("/repair-db") ||
    trimmed.startsWith("/install-app") ||
    trimmed.startsWith("/deploy") ||
    trimmed.startsWith("/redeploy") ||
    trimmed.startsWith("/capabilities") ||
    trimmed.startsWith("/system") ||
    trimmed.startsWith("/tools")
  ) {
    return "system";
  }

  // 5. Check shop commands
  if (
    trimmed.startsWith("/add-inventory") ||
    trimmed.startsWith("/receive-stock") ||
    trimmed.startsWith("/update-price") ||
    trimmed.startsWith("/update-pricing") ||
    trimmed.startsWith("/set-price") ||
    trimmed.startsWith("/check-stock") ||
    trimmed.startsWith("/inventory") ||
    trimmed.startsWith("/adjust-stock") ||
    trimmed.startsWith("/stock-adjustment") ||
    trimmed.startsWith("/create-invoice") ||
    trimmed.startsWith("/send-invoice") ||
    trimmed.startsWith("/create-new-bill") ||
    trimmed.startsWith("/new-bill") ||
    trimmed.startsWith("/invoice") ||
    trimmed.startsWith("/bill") ||
    trimmed.startsWith("/sale")
  ) {
    return "shop";
  }

  // 6. Check if text contains any known slash command
  for (const cmd of SLASH_COMMANDS) {
    if (trimmed.includes(cmd.slash.toLowerCase())) {
      return cmd.category;
    }
  }

  return null;
}

/**
 * Real-time domain detector based on active route URL.
 */
export function detectDomainFromRoute(pathname: string): string | null {
  const p = (pathname || "").toLowerCase();
  if (p.includes("/artifacts")) {
    return "artifacts";
  }
  if (p.includes("/automations")) {
    return "automation";
  }
  if (p.includes("/social")) {
    return "social";
  }
  if (p.includes("/inbox")) {
    return "inbox";
  }
  if (p.includes("/pages") || p.includes("/website")) {
    return "pages";
  }
  if (p.includes("/shop") || p.includes("/store") || p.includes("/sales") || p.includes("/inventory") || p.includes("/pos")) {
    return "shop";
  }
  if (p.includes("/crm") || p.includes("/subscribers") || p.includes("/leads") || p.includes("/contacts")) {
    return "crm";
  }
  if (
    p.includes("/media") ||
    p.includes("/content") ||
    p.includes("/blog") ||
    p.includes("/docs") ||
    p.includes("/guides") ||
    p.includes("/pagex") ||
    p.includes("/links")
  ) {
    return "content";
  }
  if (p.includes("/settings") || p.includes("/deploy")) {
    return "system";
  }
  return null;
}

/**
 * Resolves initial/default agent domain.
 * Priority:
 *   1. Active URL route context (Real-time route awareness)
 *   2. Default -> "crm" (always available)
 */
export function resolveDefaultDomain(installedApps?: string[] | null, pathname?: string): string {
  const path = pathname || (typeof window !== "undefined" ? window.location.pathname : "");
  const routeDomain = detectDomainFromRoute(path);
  if (routeDomain && isDomainAvailable(routeDomain, installedApps)) {
    return routeDomain;
  }

  if (Array.isArray(installedApps) && (installedApps.includes("shop") || installedApps.includes("store"))) {
    return "shop";
  }

  return "crm";
}

// ── Content CMS Hub Resolution, Smart Toggle Filtering & Contextual Starter Cards ──

export const CONTENT_HIDDEN_SLUGS = new Set([
  "listing", "booking", "services", "courses", "sponsorship",
  "downloads", "events", "meetings", "webinars", "community",
  "page", "membership", "store", "forms", "jobs", "links", "shop",
]);

export const PRIMARY_CONTENT_SLUGS = ["blog", "n", "docs", "guides"] as const;

export const CANONICAL_CMS_ID_TO_SLUG: Record<string, string> = {
  "cc55cc55-0001-4000-8000-000000000035": "blog",
  "cc55cc55-0001-4000-8000-000000000020": "n",
  "cc55cc55-0001-4000-8000-000000000032": "docs",
  "cc55cc55-0001-4000-8000-000000000036": "guides",
  "cc55cc55-0001-4000-8000-000000000037": "notes",
  "cc55cc55-0001-4000-8000-000000000038": "skills",
  "cc55cc55-0001-4000-8000-000000000039": "prompt",
  "cc55cc55-0001-4000-8000-000000000040": "compare",
  "cc55cc55-0001-4000-8000-000000000041": "alternative",
  "cc55cc55-0001-4000-8000-000000000002": "tools",
  "cc55cc55-0001-4000-8000-000000000051": "ai-tools",
  "cc55cc55-0001-4000-8000-000000000046": "videos",
  "cc55cc55-0001-4000-8000-000000000048": "podcast",
  "cc55cc55-0001-4000-8000-000000000045": "posts",
};

const CANONICAL_CONTENT_SLUGS = new Set(Object.values(CANONICAL_CMS_ID_TO_SLUG));

const DEFAULT_FALLBACK_CONTENT_HUBS: ContentCmsHub[] = [
  { id: "cc55cc55-0001-4000-8000-000000000035", slug: "blog", title: "Blog", isCustom: false },
  { id: "cc55cc55-0001-4000-8000-000000000020", slug: "n", title: "Newsletter", isCustom: false },
  { id: "cc55cc55-0001-4000-8000-000000000032", slug: "docs", title: "Docs", isCustom: false },
  { id: "cc55cc55-0001-4000-8000-000000000036", slug: "guides", title: "Guides", isCustom: false },
];

export interface ContentCmsHub {
  id: string;
  slug: string;
  title: string;
  isCustom: boolean;
}

export function normalizeCmsSlugAlias(raw?: string | null): string | null {
  const s = (raw || "").trim().toLowerCase();
  if (!s) return null;
  if (CANONICAL_CMS_ID_TO_SLUG[s]) return CANONICAL_CMS_ID_TO_SLUG[s];
  switch (s) {
    case "post":
    case "article":
    case "articles":
    case "blog":
      return "blog";
    case "n":
    case "newsletter":
    case "newsletters":
    case "digest":
      return "n";
    case "doc":
    case "docs":
    case "documentation":
    case "help":
    case "help-center":
    case "kb":
      return "docs";
    case "guide":
    case "guides":
    case "tutorial":
    case "tutorials":
    case "howto":
    case "how-to":
      return "guides";
    case "note":
    case "notes":
    case "changelog":
    case "til":
      return "notes";
    case "comparison":
    case "comparisons":
    case "compare":
      return "compare";
    case "alternatives":
    case "alternative":
      return "alternative";
    case "prompts":
    case "prompt":
      return "prompt";
    case "skill":
    case "skills":
      return "skills";
    case "tool":
    case "tools":
      return "tools";
    default:
      return s;
  }
}

export function getContentCmsHubs(cmsList?: CmsRow[] | null): ContentCmsHub[] {
  if (!cmsList || cmsList.length === 0) {
    return DEFAULT_FALLBACK_CONTENT_HUBS;
  }

  const seen = new Set<string>();
  const hubs: ContentCmsHub[] = [];

  for (const row of cmsList) {
    const slug = String(row.slug || "").trim().toLowerCase();
    if (!slug || CONTENT_HIDDEN_SLUGS.has(slug) || seen.has(slug)) continue;
    seen.add(slug);
    const id = String(row.id || slug);
    const title = String(row.title || slug).trim();
    const isCustom = !id.startsWith("cc55cc55-") && !CANONICAL_CONTENT_SLUGS.has(slug);
    hubs.push({ id, slug, title, isCustom });
  }

  // Always ensure core 4 hubs exist if any DB profile filtered them out unexpectedly
  for (const fallback of DEFAULT_FALLBACK_CONTENT_HUBS) {
    if (!seen.has(fallback.slug)) {
      hubs.push(fallback);
      seen.add(fallback.slug);
    }
  }

  return hubs.sort((a, b) => {
    const pA = PRIMARY_CONTENT_SLUGS.indexOf(a.slug as any);
    const pB = PRIMARY_CONTENT_SLUGS.indexOf(b.slug as any);
    if (pA !== -1 && pB !== -1) return pA - pB;
    if (pA !== -1) return -1;
    if (pB !== -1) return 1;
    // Place user-created custom CMS hubs right after Blog, Newsletter, Docs, Guides
    if (a.isCustom !== b.isCustom) return a.isCustom ? -1 : 1;
    return a.title.localeCompare(b.title);
  });
}

export function inferCommandCmsSlugSmart(
  cmd: {
    id?: string;
    cmsId?: string | null;
    cmsSlug?: string | null;
    slash?: string;
    name?: string;
    desc?: string | null;
    description?: string | null;
    promptTemplate?: string | null;
  },
  hubs?: ContentCmsHub[]
): string | null {
  const list = hubs && hubs.length > 0 ? hubs : DEFAULT_FALLBACK_CONTENT_HUBS;

  // 1. Explicit cmsSlug / cmsId takes priority (check live hubs first for custom CMS support)
  if (cmd.cmsId) {
    const matchById = list.find((h) => h.id.toLowerCase() === cmd.cmsId!.trim().toLowerCase());
    if (matchById) return matchById.slug;
    const canon = normalizeCmsSlugAlias(cmd.cmsId);
    if (canon) return canon;
  }
  if (cmd.cmsSlug) {
    const matchBySlug = list.find((h) => h.slug.toLowerCase() === cmd.cmsSlug!.trim().toLowerCase());
    if (matchBySlug) return matchBySlug.slug;
    const norm = normalizeCmsSlugAlias(cmd.cmsSlug);
    if (norm) return norm;
  }

  const slash = (cmd.slash || "").trim().toLowerCase();
  // Explicit cross-hub shared commands remain shared unless explicitly bound via cms_id/cms_slug
  if (
    slash === "/update-content" ||
    slash === "/list-content" ||
    slash === "/seo-audit" ||
    cmd.id === "cmd_update_content" ||
    cmd.id === "cmd_list_content" ||
    cmd.id === "cmd_seo_audit"
  ) {
    return null;
  }

  const text = `${slash} ${cmd.name || ""} ${cmd.description || cmd.desc || ""} ${cmd.promptTemplate || ""}`.toLowerCase();

  // 2. Match custom hubs by exact slug or title
  for (const h of list) {
    if (h.isCustom) {
      if (slash.includes(h.slug) || text.includes(h.title.toLowerCase())) {
        return h.slug;
      }
    }
  }

  // 3. Smart inference on built-in & custom slash/name/prompt text
  if (slash.includes("newsletter") || /\bnewsletter\b|\bdigest\b|\bissue\b/.test(text)) return "n";
  if (slash.includes("doc") || /\bdocs?\b|\bdocumentation\b|\bhelp center\b|\bknowledge base\b|\bapi doc\b/.test(text)) return "docs";
  if (slash.includes("guide") || /\bguides?\b|\btutorial\b|\bhow-to\b|\bwalkthrough\b|\bplaybook\b/.test(text)) return "guides";
  if (slash.includes("blog") || slash.includes("post") || /\bblog\b|\barticle\b/.test(text)) return "blog";
  if (/\bcompare\b|\bcomparison\b|\balternative\b/.test(text)) return list.some((h) => h.slug === "compare") ? "compare" : null;
  if (/\bprompt\b/.test(text)) return list.some((h) => h.slug === "prompt") ? "prompt" : null;
  if (/\bchangelog\b|\brelease note\b|\bnotes?\b/.test(text)) return list.some((h) => h.slug === "notes") ? "notes" : null;

  return null;
}

export function commandMatchesCmsToggle(
  cmd: {
    id?: string;
    cmsId?: string | null;
    cmsSlug?: string | null;
    slash?: string;
    name?: string;
    desc?: string | null;
    description?: string | null;
    promptTemplate?: string | null;
  },
  activeCmsSlug: string,
  hubs?: ContentCmsHub[]
): boolean {
  if (!activeCmsSlug || activeCmsSlug === "all") return true;
  const inferred = inferCommandCmsSlugSmart(cmd, hubs);
  if (inferred === null) return true; // Shared commands (Update / List / SEO / cross-hub custom) belong in every hub toggle
  return inferred === activeCmsSlug;
}

export type ContentActionFilter = "all" | "write" | "update" | "list" | "seo";

export function getCommandActionCategory(cmd: {
  id?: string;
  slash?: string;
  name?: string;
  description?: string | null;
  desc?: string | null;
  requiredTools?: string[];
}): Exclude<ContentActionFilter, "all"> {
  const slash = (cmd.slash || "").toLowerCase();
  const title = `${cmd.name || ""} ${cmd.description || cmd.desc || ""}`.toLowerCase();
  const tools = cmd.requiredTools || [];

  if (slash.startsWith("/seo") || cmd.id === "cmd_seo_audit" || /\bseo\b|\bkeyword audit\b/.test(title)) {
    return "seo";
  }
  if (
    slash.startsWith("/update") ||
    cmd.id === "cmd_update_content" ||
    (tools.includes("content_update") && !tools.includes("blog_post_create") && !slash.startsWith("/write"))
  ) {
    return "update";
  }
  if (
    slash.startsWith("/list") ||
    cmd.id === "cmd_list_content" ||
    (tools.length === 1 && tools[0] === "content_list")
  ) {
    return "list";
  }
  return "write";
}

export function getContentStarterPresentation(
  cmd: {
    id: string;
    slash: string;
    name: string;
    desc: string;
    promptTemplate?: string | null;
    cmsId?: string | null;
    cmsSlug?: string | null;
  },
  activeCmsSlug: string,
  hubs?: ContentCmsHub[]
): { cmdText: string; title: string; desc: string } {
  const baseText = cmd.promptTemplate && cmd.promptTemplate.trim().length > 0
    ? cmd.promptTemplate
    : getCommandInputText(cmd.slash);

  if (!activeCmsSlug || activeCmsSlug === "all") {
    return { cmdText: baseText, title: cmd.name, desc: cmd.desc };
  }

  const list = hubs && hubs.length > 0 ? hubs : DEFAULT_FALLBACK_CONTENT_HUBS;
  const activeHub = list.find((h) => h.slug === activeCmsSlug);
  if (!activeHub) {
    return { cmdText: baseText, title: cmd.name, desc: cmd.desc };
  }

  const boundSlug = inferCommandCmsSlugSmart(cmd, list);
  // If already bound to a specific CMS hub, keep its natural name & slash
  if (boundSlug !== null) {
    return { cmdText: baseText, title: cmd.name, desc: cmd.desc };
  }

  const cleanLabel = activeHub.title;
  const humanArg = activeHub.slug === "n" ? "newsletter" : activeHub.slug;

  if (cmd.id === "cmd_update_content" || cmd.slash === "/update-content") {
    return {
      cmdText: `/update-content [cms:${activeHub.slug}] `,
      title: `Update ${cleanLabel}`,
      desc: `Edit body, metadata, or status for an existing ${cleanLabel} entry`,
    };
  }
  if (cmd.id === "cmd_list_content" || cmd.slash === "/list-content") {
    return {
      cmdText: `/list-content ${humanArg} `,
      title: `List ${cleanLabel}`,
      desc: `Browse existing ${cleanLabel} entries, collections, and status`,
    };
  }
  if (cmd.id === "cmd_seo_audit" || cmd.slash === "/seo-audit") {
    return {
      cmdText: `/seo-audit ${humanArg} `,
      title: `${cleanLabel} SEO Audit`,
      desc: `Audit SEO titles, meta descriptions, keywords & headings for ${cleanLabel}`,
    };
  }

  // Generic shared user-created custom command invoked inside a specific CMS toggle
  const trimmedBase = baseText.trim();
  const slashLower = cmd.slash.trim().toLowerCase();
  let scopedCmdText = `${cmd.slash} [cms:${activeHub.slug}] `;
  if (!trimmedBase.toLowerCase().includes("[cms:")) {
    if (trimmedBase.toLowerCase().startsWith(slashLower)) {
      const rest = trimmedBase.slice(cmd.slash.trim().length).trimStart();
      scopedCmdText = rest
        ? `${cmd.slash} [cms:${activeHub.slug}] ${rest}`
        : `${cmd.slash} [cms:${activeHub.slug}] `;
    } else if (trimmedBase) {
      scopedCmdText = `[cms:${activeHub.slug}] ${trimmedBase}`;
    }
  } else {
    scopedCmdText = baseText;
  }

  return {
    cmdText: scopedCmdText,
    title: cmd.name,
    desc: `${cmd.desc} (${cleanLabel})`,
  };
}
