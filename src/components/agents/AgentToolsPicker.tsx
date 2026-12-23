// src/components/agents/AgentToolsPicker.tsx
//
// Reusable Tool Picker & Catalog Viewer component for AI agent tools.
// Used in:
//   1. AddCommand.tsx (SlideOver tool multi-select with live token budget meter)
//   2. /dashboard/agents/tools/ (Full tools catalog and schema inspector)

import {
  component$,
  useSignal,
  useComputed$,
  $,
  useStyles$,
  type Signal,
  type PropFunction,
} from "@builder.io/qwik";
import {
  LuPackage,
  LuUsers,
  LuFileText,
  LuCpu,
  LuLaptop,
  LuGlobe,
  LuMail,
  LuShare2,
  LuZap,
  LuBot,
  LuSearch,
  LuChevronDown,
  LuChevronUp,
  LuCode,
  LuWrench,
  LuLayers,
  LuClipboardList,
} from "@qwikest/icons/lucide";

export interface ToolCatalogItem {
  name: string;
  label: string;
  domain: "shop" | "crm" | "content" | "pages" | "forms" | "domains" | "inbox" | "social" | "agents" | "automation" | "artifacts" | "system" | (string & {});
  description: string;
  tokens: number;
  inputSchema?: any;
}

export const DEFAULT_CATALOG_TOOLS: ToolCatalogItem[] = [
  // Shop tools
  {
    name: "inventory_receive_purchase_invoice",
    label: "Receive Stock from Invoice",
    domain: "shop",
    description: "Parse vendor invoice PDF/bill and auto-restock inventory into shop",
    tokens: 1103,
  },
  {
    name: "product_update_pricing",
    label: "Update Product Pricing",
    domain: "shop",
    description: "Update selling price, cost price, and default margins for products",
    tokens: 236,
  },
  {
    name: "inventory_add_stock",
    label: "Adjust Stock Quantity",
    domain: "shop",
    description: "Record inventory adjustments, damages, audits, and manual restocks",
    tokens: 221,
  },
  {
    name: "inventory_get_levels",
    label: "Check Inventory Levels",
    domain: "shop",
    description: "Query current stock quantities, batches, and reorder levels",
    tokens: 66,
  },
  {
    name: "invoice_create",
    label: "Create Customer Invoice",
    domain: "shop",
    description: "Draft customer invoices, POS receipts, and wholesale bills",
    tokens: 121,
  },
  {
    name: "invoice_send",
    label: "Send Customer Invoice",
    domain: "shop",
    description: "Dispatch finalized invoice to client via email or download link",
    tokens: 86,
  },
  {
    name: "shop_create_new_bill",
    label: "Create New Sale Bill",
    domain: "shop",
    description: "Create a customer sale bill from structured items or a handwritten bill photo",
    tokens: 410,
  },
  // CRM tools
  {
    name: "contact_create",
    label: "Create CRM Contact",
    domain: "crm",
    description: "Add new leads, clients, vendors, and business contacts",
    tokens: 84,
  },
  {
    name: "contact_update",
    label: "Update CRM Contact",
    domain: "crm",
    description: "Update client details, phone, tags, and lifecycle stages",
    tokens: 87,
  },
  {
    name: "crm_search_contacts",
    label: "Search CRM Contacts",
    domain: "crm",
    description: "Search CRM contacts by name, email, company, tag, status, or last-contacted range",
    tokens: 120,
  },
  {
    name: "crm_get_contact",
    label: "Get CRM Contact",
    domain: "crm",
    description: "Get full contact context: deals, activities, notes, tasks, billing & Inbox threads",
    tokens: 110,
  },
  {
    name: "crm_list_deals",
    label: "List CRM Deals",
    domain: "crm",
    description: "List CRM pipeline deals filtered by contact, stage, or open status",
    tokens: 105,
  },
  {
    name: "crm_get_deal",
    label: "Get CRM Deal",
    domain: "crm",
    description: "Get a single deal with its linked activities and proposals",
    tokens: 90,
  },
  {
    name: "crm_list_tasks",
    label: "List CRM Tasks",
    domain: "crm",
    description: "List CRM follow-up tasks (due, overdue, or by contact)",
    tokens: 95,
  },
  {
    name: "crm_list_stale",
    label: "List Stale Contacts & Deals",
    domain: "crm",
    description: "Find contacts and open deals that have gone quiet without recent activity",
    tokens: 95,
  },
  {
    name: "crm_get_client_billing",
    label: "Get Client Billing Summary",
    domain: "crm",
    description: "Read-only billing summary across CRM invoices, proposals, and shop documents",
    tokens: 100,
  },
  {
    name: "crm_log_activity",
    label: "Log CRM Activity",
    domain: "crm",
    description: "Log an email, call, meeting, note, or DM summary on a contact timeline",
    tokens: 115,
  },
  {
    name: "crm_add_note",
    label: "Add CRM Note",
    domain: "crm",
    description: "Add a CRM note on a contact and optionally a linked deal",
    tokens: 95,
  },
  {
    name: "crm_create_task",
    label: "Create CRM Task",
    domain: "crm",
    description: "Create a follow-up task with due date and priority",
    tokens: 105,
  },
  {
    name: "crm_add_tag",
    label: "Add CRM Tag",
    domain: "crm",
    description: "Append a tag to a CRM contact idempotently",
    tokens: 85,
  },
  {
    name: "crm_create_contact_from_mail",
    label: "Propose Contact from Mail",
    domain: "crm",
    description: "Propose creating a CRM contact from an Inbox sender (queued for approval)",
    tokens: 110,
  },
  {
    name: "crm_propose_deal",
    label: "Propose CRM Deal",
    domain: "crm",
    description: "Propose a new pipeline deal for human approval",
    tokens: 115,
  },
  {
    name: "crm_update_deal_stage",
    label: "Propose Deal Stage Move",
    domain: "crm",
    description: "Propose moving a deal to a new pipeline stage (queued for approval)",
    tokens: 105,
  },
  {
    name: "crm_merge_contacts",
    label: "Propose Contact Merge",
    domain: "crm",
    description: "Propose merging a duplicate contact into a primary contact (queued for approval)",
    tokens: 105,
  },
  {
    name: "crm_create_proposal_draft",
    label: "Propose Client Proposal",
    domain: "crm",
    description: "Propose creating a client proposal draft (queued for approval)",
    tokens: 115,
  },
  {
    name: "crm_draft_followup",
    label: "Draft Follow-up Email",
    domain: "crm",
    description: "Save an email follow-up draft in Inbox without sending",
    tokens: 110,
  },
  {
    name: "crm_draft_payment_chase",
    label: "Draft Payment Reminder",
    domain: "crm",
    description: "Save an unpaid/overdue invoice payment reminder draft in Inbox",
    tokens: 110,
  },
  {
    name: "crm_list_stages",
    label: "List Pipeline Stages",
    domain: "crm",
    description: "List configured CRM deal pipeline stages",
    tokens: 80,
  },
  {
    name: "crm_set_stages",
    label: "Set Pipeline Stages",
    domain: "crm",
    description: "Configure CRM deal pipeline stage names and order",
    tokens: 90,
  },
  {
    name: "crm_create_group",
    label: "Create Contact Group",
    domain: "crm",
    description: "Create a named CRM contact group (Clients, VIP, Retainers)",
    tokens: 95,
  },
  {
    name: "crm_add_to_group",
    label: "Add Contact to Group",
    domain: "crm",
    description: "Add a CRM contact to a named contact group",
    tokens: 90,
  },
  {
    name: "crm_create_template",
    label: "Create CRM Template",
    domain: "crm",
    description: "Create a reusable outreach or follow-up template",
    tokens: 100,
  },
  // Content tools
  {
    name: "blog_post_create",
    label: "Write Blog, Newsletter, Docs or Guide",
    domain: "content",
    description: "Draft or publish rich HTML articles for Blog, Newsletter, Docs, Guides, and more",
    tokens: 390,
  },
  {
    name: "content_list",
    label: "List Blog, Docs & Guides",
    domain: "content",
    description: "List existing blog posts, newsletters, docs, guides, and collections",
    tokens: 115,
  },
  {
    name: "content_get",
    label: "Read Post, Doc or Guide",
    domain: "content",
    description: "Read a blog post, newsletter, doc, or guide by ID or slug with its HTML body",
    tokens: 105,
  },
  {
    name: "content_update",
    label: "Update Blog, Docs or Guide",
    domain: "content",
    description: "Update title, HTML body, collection, SEO metadata, or publish status on an existing entry",
    tokens: 260,
  },
  // Pages tools
  {
    name: "page_create",
    label: "Create Website Page",
    domain: "pages",
    description: "Draft or create a new landing page or website page with title and visual sections",
    tokens: 420,
  },
  {
    name: "page_get",
    label: "Get Website Page",
    domain: "pages",
    description: "Fetch a website page and all its visual sections, FAQ, and metadata by ID or slug",
    tokens: 92,
  },
  {
    name: "page_update",
    label: "Update Website Page",
    domain: "pages",
    description: "Update visual sections, title, slug, excerpt, FAQ, SEO metadata, or publish status",
    tokens: 175,
  },
  {
    name: "page_publish",
    label: "Publish Website Page",
    domain: "pages",
    description: "Toggle published or draft status for a website page",
    tokens: 72,
  },
  {
    name: "page_list",
    label: "List Website Pages",
    domain: "pages",
    description: "List all website pages, URLs, slugs, and publication statuses",
    tokens: 76,
  },
  {
    name: "component_create",
    label: "Create Custom Component",
    domain: "pages",
    description: "Create a bespoke custom HTML/CSS/JS section component saved in user_components",
    tokens: 340,
  },
  {
    name: "component_list",
    label: "List Custom Components",
    domain: "pages",
    description: "List all custom components stored in user_components for the profile",
    tokens: 68,
  },
  {
    name: "component_get",
    label: "Get Custom Component",
    domain: "pages",
    description: "Fetch a custom component by its ID with full HTML, CSS, and JS source",
    tokens: 74,
  },
  {
    name: "page_get_section_schema",
    label: "Inspect Section Blueprints",
    domain: "pages",
    description: "Inspect JSON schema, data fields, and reference HTML/CSS blueprints for native sections",
    tokens: 380,
  },
  // Forms tools
  {
    name: "form_list",
    label: "List Forms",
    domain: "forms",
    description: "List forms with question counts, submission counts, and view/start stats",
    tokens: 72,
  },
  {
    name: "form_get",
    label: "Get Form",
    domain: "forms",
    description: "Get full form metadata, ordered questions, analytics, and optional recent submissions",
    tokens: 76,
  },
  {
    name: "form_create",
    label: "Create Form",
    domain: "forms",
    description: "Create a new form with ordered questions, layout, slug, and thank-you settings",
    tokens: 185,
  },
  {
    name: "form_update",
    label: "Update Form",
    domain: "forms",
    description: "Update form metadata, publish/archive state, or replace ordered questions",
    tokens: 165,
  },
  {
    name: "form_list_submissions",
    label: "List Submissions",
    domain: "forms",
    description: "List submissions for a form with question-labeled answers and filters",
    tokens: 96,
  },
  {
    name: "form_get_submission",
    label: "Get Submission",
    domain: "forms",
    description: "Inspect a single form submission with Q&A pairs, UTM attribution, and timing",
    tokens: 68,
  },
  {
    name: "form_get_summary",
    label: "Analyze Form Summary",
    domain: "forms",
    description: "Analyze conversion funnel, segments, choice breakdowns, NPS scores, and text samples",
    tokens: 112,
  },
  {
    name: "form_submission_to_crm",
    label: "Sync Submission to CRM",
    domain: "forms",
    description: "Promote or link a form submission to a CRM contact with tags and timeline note",
    tokens: 98,
  },
  // Domains tools
  {
    name: "domain_list_expiring",
    label: "List Expiring Domains",
    domain: "domains",
    description: "List tracked domains from my_domains that are expired or expiring within N days",
    tokens: 101,
  },
  {
    name: "domain_set_agent_notes",
    label: "Set Domain Agent Notes",
    domain: "domains",
    description: "Record agent analysis, recommendation, or renewal reminders into agent_notes",
    tokens: 112,
  },
  // Inbox tools
  {
    name: "inbox_tool_get_digest",
    label: "Get Inbox Digest",
    domain: "inbox",
    description: "Summarize Reply Zero counts, pending drafts, held mail, and overdue items",
    tokens: 95,
  },
  {
    name: "inbox_tool_list_mailboxes",
    label: "List Mailboxes",
    domain: "inbox",
    description: "List connected mailboxes, policies, and daily send caps",
    tokens: 85,
  },
  {
    name: "inbox_tool_search_threads",
    label: "Search Email Threads",
    domain: "inbox",
    description: "Search and filter inbox threads by state, category, sender, or query",
    tokens: 105,
  },
  {
    name: "inbox_tool_get_thread",
    label: "Read Email Thread",
    domain: "inbox",
    description: "Read clean thread messages wrapped as untrusted data plus linked CRM contact",
    tokens: 115,
  },
  {
    name: "inbox_tool_list_drafts",
    label: "List Pending Drafts",
    domain: "inbox",
    description: "List outbound email drafts waiting for approval or send",
    tokens: 85,
  },
  {
    name: "inbox_tool_list_rules",
    label: "List Inbox Rules",
    domain: "inbox",
    description: "Inspect automation rules and sender allow/block rules",
    tokens: 85,
  },
  {
    name: "inbox_tool_set_category",
    label: "Classify Inbox Thread",
    domain: "inbox",
    description: "Classify an email thread into a category bucket (primary, updates, support, sales)",
    tokens: 95,
  },
  {
    name: "inbox_tool_set_state",
    label: "Transition Inbox Thread State",
    domain: "inbox",
    description: "Transition an email thread state between needs_reply, awaiting, done, and snoozed",
    tokens: 95,
  },
  {
    name: "inbox_tool_add_label",
    label: "Add Inbox Label",
    domain: "inbox",
    description: "Append a label tag to an email thread",
    tokens: 90,
  },
  {
    name: "inbox_tool_remove_label",
    label: "Remove Inbox Label",
    domain: "inbox",
    description: "Remove a label tag from an email thread",
    tokens: 80,
  },
  {
    name: "inbox_tool_mark_read",
    label: "Mark Thread Read/Unread",
    domain: "inbox",
    description: "Update unread status on a clean email thread",
    tokens: 80,
  },
  {
    name: "inbox_tool_snooze",
    label: "Snooze Inbox Thread",
    domain: "inbox",
    description: "Snooze a thread until a Unix timestamp",
    tokens: 85,
  },
  {
    name: "inbox_tool_link_entity",
    label: "Link Thread to CRM Entity",
    domain: "inbox",
    description: "Link an email thread to a CRM contact, deal, or order",
    tokens: 95,
  },
  {
    name: "inbox_tool_save_summary",
    label: "Save Thread Summary",
    domain: "inbox",
    description: "Save a concise agent summary onto an email thread",
    tokens: 85,
  },
  {
    name: "inbox_tool_draft_reply",
    label: "Draft Inbox Reply",
    domain: "inbox",
    description: "Save an agent email reply draft for review before sending",
    tokens: 105,
  },
  {
    name: "inbox_tool_compose_draft",
    label: "Compose New Draft",
    domain: "inbox",
    description: "Create a new outbound email draft on a connected mailbox",
    tokens: 100,
  },
  {
    name: "inbox_tool_propose_send",
    label: "Propose Draft Send",
    domain: "inbox",
    description: "Queue a draft reply for human send approval (never bypasses approval)",
    tokens: 95,
  },
  {
    name: "inbox_tool_schedule_send",
    label: "Schedule Draft Send",
    domain: "inbox",
    description: "Schedule a draft message to send at a future timestamp",
    tokens: 90,
  },
  {
    name: "inbox_tool_archive",
    label: "Archive Inbox Thread",
    domain: "inbox",
    description: "Archive a resolved email thread",
    tokens: 85,
  },
  {
    name: "inbox_tool_extract_verification_code",
    label: "Extract Verification Code",
    domain: "inbox",
    description: "Extract an OTP, PIN, or verification code from the latest inbound message",
    tokens: 90,
  },
  {
    name: "inbox_tool_save_attachments",
    label: "Auto-File Clean Attachments",
    domain: "inbox",
    description: "Copy safe non-executable attachments on a message to private R2 storage",
    tokens: 95,
  },
  {
    name: "inbox_tool_create_rule",
    label: "Create Inbox Rule",
    domain: "inbox",
    description: "Create a plain-English inbox triage automation rule",
    tokens: 95,
  },
  {
    name: "inbox_tool_add_address_rule",
    label: "Add Address Rule",
    domain: "inbox",
    description: "Add an inbound or outbound email/domain allow or block rule",
    tokens: 90,
  },
  // Social tools
  { name: "social_tool_list_accounts", label: "List Social Accounts", domain: "social", description: "List connected social accounts and Composio/Zernio providers", tokens: 90 },
  { name: "social_tool_list_posts", label: "List Social Posts", domain: "social", description: "Filter social drafts, scheduled, queued, and published posts", tokens: 100 },
  { name: "social_tool_get_post", label: "Get Social Post", domain: "social", description: "Inspect a post, analytics, sibling posts, and comments", tokens: 95 },
  { name: "social_tool_list_queue", label: "List Queue Slots", domain: "social", description: "Inspect recurring weekly queue slots and queued posts", tokens: 90 },
  { name: "social_tool_list_conversations", label: "List Social Inbox", domain: "social", description: "Filter DMs, comments, and Google Business reviews", tokens: 105 },
  { name: "social_tool_get_conversation", label: "Get Social Thread", domain: "social", description: "Inspect a social conversation thread and linked CRM contact", tokens: 110 },
  { name: "social_tool_get_analytics", label: "Get Social Analytics", domain: "social", description: "Read social analytics views, top posts by saves+shares, and best posting times", tokens: 115 },
  { name: "social_tool_get_digest", label: "Get Social Digest", domain: "social", description: "Summarize pending drafts, unread threads, and upcoming posts", tokens: 95 },
  { name: "social_tool_label_post", label: "Label Social Post", domain: "social", description: "Update AI labels or campaign tags on a social post", tokens: 80 },
  { name: "social_tool_tag_conversation", label: "Tag Social Thread", domain: "social", description: "Update status, pin, snooze, or labels on a social thread", tokens: 85 },
  { name: "social_tool_link_crm_contact", label: "Link CRM Contact", domain: "social", description: "Link a social thread to an exact CRM match", tokens: 85 },
  { name: "social_tool_create_post_draft", label: "Create Social Draft", domain: "social", description: "Create a local pending draft obeying weighted limits & media gates", tokens: 110 },
  { name: "social_tool_repurpose", label: "Repurpose to Social", domain: "social", description: "Turn blog posts, shop items, or products into platform-native drafts", tokens: 130 },
  { name: "social_tool_save_reply_draft", label: "Save Reply Draft", domain: "social", description: "Save an AI reply draft on a DM, comment, or review", tokens: 100 },
  { name: "social_tool_propose_action", label: "Propose Social Action", domain: "social", description: "Queue a CRM lead or automation rule approval task", tokens: 95 },
  { name: "social_tool_manage_queue_slot", label: "Manage Queue Slot", domain: "social", description: "Create, update, toggle, or delete a queue slot", tokens: 90 },
  { name: "social_tool_list_competitors", label: "List Competitors", domain: "social", description: "Read tracked competitor profiles and captured posts", tokens: 100 },
  { name: "social_tool_analyze_competitor", label: "Analyze Competitor", domain: "social", description: "Save AI topic, hook, CTA, and score onto competitor items", tokens: 95 },
  { name: "social_tool_list_sequences", label: "List DM Sequences", domain: "social", description: "List branching DM drip sequences and broadcasts", tokens: 95 },
  { name: "social_tool_draft_broadcast", label: "Draft DM Broadcast", domain: "social", description: "Save a draft DM broadcast requiring human approval", tokens: 100 },
  // Agents, Bots, Commands & Cost Analytics tools
  { name: "agent_bot_list", label: "List Bots", domain: "agents", description: "List custom AI bots (@slug), models, allowed_tools, runs, and token costs", tokens: 75 },
  { name: "agent_bot_create", label: "Create Bot", domain: "agents", description: "Create a custom AI bot with role, domain, system prompt, model, and scoped tools", tokens: 170 },
  { name: "agent_bot_update", label: "Update Bot", domain: "agents", description: "Update a custom AI bot's prompt, tools, model, memory, active state, or schedule", tokens: 140 },
  { name: "agent_command_list", label: "List Commands", domain: "agents", description: "List built-in and custom user /slash commands across domains", tokens: 65 },
  { name: "agent_command_create", label: "Create Command", domain: "agents", description: "Create a custom /slash command with prompt template, domain tags, and tools", tokens: 125 },
  { name: "agent_command_update", label: "Update Command", domain: "agents", description: "Update a user-created custom /slash command (built-ins are read-only)", tokens: 105 },
  { name: "agent_analytics_get", label: "Agent Cost Analytics", domain: "agents", description: "Read AI spend, token usage, period series, model/provider/tool breakdowns, and per-bot costs", tokens: 105 },
  { name: "bot_context_get", label: "Read Peer Bot Context", domain: "agents", description: "Read another bot's memory and recent session summaries (within handoff_targets)", tokens: 75 },
  { name: "session_history_lookup", label: "Lookup Session History", domain: "agents", description: "Search past session summaries and excerpts scoped to owned/group/delegated sessions", tokens: 85 },
  { name: "bot_activity_list", label: "Bot Activity & Tasks", domain: "agents", description: "Inspect recent bot routines, delegations, failures, and awaiting_approval tasks", tokens: 85 },
  { name: "bot_send_message", label: "Message / Delegate Bot", domain: "agents", description: "Delegate a task to another active @bot and receive its structured reply", tokens: 95 },
  { name: "agent_bot_group_list", label: "List Bot Groups", domain: "agents", description: "List multi-bot group chats with member rosters, lead bot, and routing mode", tokens: 75 },
  { name: "agent_bot_group_create", label: "Create Bot Group", domain: "agents", description: "Create a group chat of 2–6 active bots with optional lead and @mention routing", tokens: 120 },
  { name: "agent_bot_group_update", label: "Update Bot Group", domain: "agents", description: "Update a bot group's members, lead bot, routing mode, or max auto-turns", tokens: 110 },
  // Automation tools
  { name: "automation_list", label: "List Automations", domain: "automation", description: "List cloud automations, trigger types, active states, and run counts", tokens: 65 },
  { name: "automation_get", label: "Get Automation", domain: "automation", description: "Inspect an automation's full step graph, trigger config, and prompt", tokens: 65 },
  { name: "automation_runs", label: "Automation Runs", domain: "automation", description: "Inspect recent workflow runs, step logs, approvals, and token cost", tokens: 70 },
  { name: "automation_create", label: "Create Automation", domain: "automation", description: "Draft an inactive cloud workflow or scheduled AI routine for user review", tokens: 150 },
  { name: "automation_update", label: "Update Automation", domain: "automation", description: "Modify workflow steps, schedule, or approval policy", tokens: 140 },
  { name: "automation_run_now", label: "Run Automation", domain: "automation", description: "Queue a manual test run of an automation workflow", tokens: 65 },
  // Artifacts tools
  { name: "artifact_list", label: "List Artifacts", domain: "artifacts", description: "List created slides, reports, carousels, and video compositions", tokens: 65 },
  { name: "artifact_get", label: "Get Artifact", domain: "artifacts", description: "Fetch an artifact by id or slug with current rev and HTML", tokens: 65 },
  { name: "artifact_create", label: "Create Artifact", domain: "artifacts", description: "Create a self-contained HTML report, slide deck, carousel, or video", tokens: 125 },
  { name: "artifact_edit", label: "Edit Artifact", domain: "artifacts", description: "Apply exact search/replace edits with optimistic rev guard", tokens: 120 },
  { name: "artifact_publish", label: "Publish Artifact", domain: "artifacts", description: "Queue approval-gated public share at /a/{slug}", tokens: 85 },
  { name: "artifact_unpublish", label: "Unpublish Artifact", domain: "artifacts", description: "Unpublish artifact (sets is_published = 0)", tokens: 60 },
  { name: "artifact_render", label: "Render Video Artifact", domain: "artifacts", description: "Desktop HyperFrames MP4 render and R2 upload", tokens: 75 },
  { name: "artifact_list_media", label: "List Artifact Media", domain: "artifacts", description: "Browse hosted R2/CDN images, videos, and audio URLs for artifacts", tokens: 65 },
  // System tools
  {
    name: "system_get_capabilities",
    label: "Platform Capabilities",
    domain: "system",
    description: "Query and inspect active BusinessKit platform capabilities, domains, and tool counts",
    tokens: 75,
  },
  {
    name: "system_get_db_status",
    label: "Check DB Status",
    domain: "system",
    description: "Inspect UserDB tables, missing columns, and installed app schema health",
    tokens: 85,
  },
  {
    name: "system_repair_db",
    label: "Repair DB / Install App",
    domain: "system",
    description: "Install an app schema or repair missing tables and additive column migrations",
    tokens: 110,
  },
  {
    name: "system_get_deploy_status",
    label: "Check Deploy Status",
    domain: "system",
    description: "Check Cloudflare connection, deployed URL, and release version status",
    tokens: 65,
  },
  {
    name: "system_deploy_site",
    label: "Deploy Website",
    domain: "system",
    description: "Deploy or redeploy the active profile website & Worker to Cloudflare",
    tokens: 95,
  },
];

export const TOOL_DOMAIN_INFO: Record<
  string,
  { label: string; shortLabel: string; color: string; bg: string; icon: any }
> = {
  shop:    { label: "Shop & Stock",        shortLabel: "Shop",    color: "#3B82F6", bg: "rgba(59,130,246,0.1)",  icon: LuPackage },
  crm:     { label: "CRM & Leads",         shortLabel: "CRM",     color: "#10B981", bg: "rgba(16,185,129,0.1)",  icon: LuUsers },
  content: { label: "Blog, Docs & Guides", shortLabel: "Content", color: "#8B5CF6", bg: "rgba(139,92,246,0.1)",  icon: LuFileText },
  pages:   { label: "Website & Pages",     shortLabel: "Pages",   color: "#0EA5E9", bg: "rgba(14,165,233,0.1)",  icon: LuLaptop },
  forms:   { label: "Forms & Analytics",   shortLabel: "Forms",   color: "#14B8A6", bg: "rgba(20,184,166,0.1)",  icon: LuClipboardList },
  domains: { label: "Domains & Renewal",   shortLabel: "Domains", color: "#F59E0B", bg: "rgba(245,158,11,0.1)",  icon: LuGlobe },
  inbox:      { label: "Inbox & Triage",      shortLabel: "Inbox",      color: "#EC4899", bg: "rgba(236,72,153,0.1)",  icon: LuMail },
  social:     { label: "Social Media",        shortLabel: "Social",     color: "#6366F1", bg: "rgba(99,102,241,0.1)",  icon: LuShare2 },
  agents:     { label: "Agents & Analytics",  shortLabel: "Agents",     color: "#06B6D4", bg: "rgba(6,182,212,0.1)",   icon: LuBot },
  automation: { label: "Automations",         shortLabel: "Automations",color: "#F97316", bg: "rgba(249,115,22,0.1)",  icon: LuZap },
  artifacts:  { label: "Artifacts Studio",    shortLabel: "Artifacts",  color: "#6366F1", bg: "rgba(99,102,241,0.1)",  icon: LuLayers },
  system:     { label: "System",              shortLabel: "System",     color: "#64748B", bg: "rgba(100,116,139,0.1)", icon: LuCpu },
};

/**
 * Normalizes either mapped ToolCatalogItem[] or raw backend AgentToolCatalogItem[]
 * (from getCachedToolsList / listAgentTools) into a consistent ToolCatalogItem[].
 */
export function normalizeCatalogTools(rawList: any[] | null | undefined): ToolCatalogItem[] {
  if (!Array.isArray(rawList) || rawList.length === 0) {
    return DEFAULT_CATALOG_TOOLS;
  }
  const normalized = rawList
    .filter((raw) => raw && typeof raw.name === "string" && raw.name.length > 0)
    .map((raw) => {
      const fallback = DEFAULT_CATALOG_TOOLS.find((t) => t.name === raw.name);
      const tokens =
        typeof raw.tokens === "number"
          ? raw.tokens
          : typeof raw.tokenEstimate === "number"
          ? raw.tokenEstimate
          : typeof raw.token_estimate === "number"
          ? raw.token_estimate
          : fallback?.tokens ?? 100;
      const label =
        typeof raw.label === "string" && raw.label.trim().length > 0
          ? raw.label
          : fallback?.label ||
            raw.name
              .replace(/_/g, " ")
              .replace(/\b\w/g, (c: string) => c.toUpperCase());
      return {
        name: raw.name,
        label,
        domain: (raw.domain || fallback?.domain || "shop") as ToolCatalogItem["domain"],
        description:
          typeof raw.description === "string" && raw.description.length > 0
            ? raw.description
            : fallback?.description || "",
        tokens,
        inputSchema: raw.inputSchema,
      };
    });
  return normalized.length > 0 ? normalized : DEFAULT_CATALOG_TOOLS;
}

const TOOL_PICKER_STYLES = `
  .bk-tool-search-bar {
    position: relative;
    width: 100%;
    max-width: 320px;
  }
  .bk-picker-box {
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--surface-1);
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  .bk-picker-header {
    position: sticky;
    top: 0;
    z-index: 10;
    background: var(--surface-3);
    padding: 4px 6px;
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    gap: 4px;
    overflow-x: auto;
    overflow-y: hidden;
    white-space: nowrap;
    scrollbar-width: none;
    -ms-overflow-style: none;
    flex-shrink: 0;
  }
  .bk-picker-header::-webkit-scrollbar {
    display: none;
  }
  .bk-picker-tab-btn {
    flex-shrink: 0;
    white-space: nowrap;
    padding: 0 0.55rem;
    height: 26px;
    border-radius: 0.375rem;
    font-size: 0.75rem;
    font-weight: 500;
    border: none;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    transition: all 0.15s ease;
    text-transform: capitalize;
  }
  .bk-picker-tab-btn.active {
    background: var(--surface-2);
    color: var(--text-primary);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
    font-weight: 600;
  }
  .bk-picker-tab-btn.inactive {
    background: transparent;
    color: var(--text-secondary);
  }
  .bk-picker-tab-btn.inactive:hover {
    color: var(--text-primary);
    background: rgba(255, 255, 255, 0.04);
  }
  .bk-picker-list {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    max-height: 280px;
    overflow-y: auto;
    padding: 0.375rem;
    background: var(--surface-1);
  }
  .bk-tool-viewer-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    padding: 0.875rem 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    box-sizing: border-box;
    width: 100%;
    max-width: 100%;
    min-width: 0;
    overflow: hidden;
    transition: border-color 0.15s ease;
  }
  .bk-tool-viewer-card:hover {
    border-color: var(--border-strong, var(--border));
  }
  .bk-tool-viewer-card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    width: 100%;
    max-width: 100%;
    min-width: 0;
    box-sizing: border-box;
  }
  .bk-tool-viewer-card-top.is-expanded {
    align-items: flex-start;
  }
  .bk-tool-viewer-card-left {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex: 1;
    min-width: 0;
    max-width: 100%;
  }
  .bk-tool-viewer-card-body {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    min-width: 0;
    max-width: 100%;
    flex: 1;
    overflow: hidden;
  }
  .bk-tool-command-chip {
    font-size: 0.75rem;
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: 0.25rem;
    padding: 0.1rem 0.4rem;
    color: var(--text-secondary);
    font-family: monospace;
    box-sizing: border-box;
  }
  .bk-tool-desc-line {
    font-size: 0.8125rem;
    color: var(--text-secondary);
    margin: 0;
    line-height: 1.45;
    width: 100%;
    max-width: 100%;
    min-width: 0;
    box-sizing: border-box;
    word-break: break-word;
    overflow-wrap: anywhere;
  }
  .bk-tool-desc-line.collapsed {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    display: block;
  }
  .bk-tool-desc-line.expanded {
    white-space: normal;
    overflow: visible;
    display: block;
  }
  .bk-tool-viewer-card-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-shrink: 0;
  }
  @media (max-width: 640px) {
    .bk-tool-search-bar {
      max-width: 100% !important;
    }
    .bk-tool-viewer-card {
      padding: 0.75rem !important;
      max-width: 100% !important;
      overflow: hidden !important;
    }
    .bk-tool-viewer-card-top {
      flex-direction: column !important;
      align-items: stretch !important;
      gap: 0.625rem !important;
    }
    .bk-tool-viewer-card-left {
      align-items: flex-start !important;
      width: 100% !important;
      max-width: 100% !important;
    }
    .bk-tool-viewer-card-body {
      width: 100% !important;
      max-width: 100% !important;
    }
    .bk-tool-command-chip.bk-tool-chip-collapsed {
      display: none !important;
    }
    .bk-tool-command-chip.bk-tool-chip-expanded {
      display: inline-block !important;
      max-width: 100% !important;
      word-break: break-all !important;
      overflow-wrap: anywhere !important;
      margin-top: 0.125rem !important;
    }
    .bk-tool-desc-line.collapsed {
      display: -webkit-box !important;
      -webkit-line-clamp: 1 !important;
      -webkit-box-orient: vertical !important;
      white-space: normal !important;
      overflow: hidden !important;
      text-overflow: ellipsis !important;
      max-width: 100% !important;
    }
    .bk-tool-desc-line.expanded {
      display: block !important;
      white-space: normal !important;
      overflow: visible !important;
      max-width: 100% !important;
    }
    .bk-tool-viewer-card-actions {
      width: 100% !important;
      display: flex !important;
      align-items: center !important;
      justify-content: space-between !important;
      padding-top: 0 !important;
      border-top: none !important;
    }
  }
`;

export interface AgentToolsPickerProps {
  tools?: ToolCatalogItem[];
  selectedTools?: Signal<string[]>;
  domainContext?: string;
  domainFilter?: string;
  searchQuery?: Signal<string>;
  hideSearch?: boolean;
  mode?: "picker" | "viewer";
  onSelectionChange$?: PropFunction<(tools: string[]) => void>;
}

export const AgentToolsPicker = component$<AgentToolsPickerProps>((props) => {
  useStyles$(TOOL_PICKER_STYLES);

  const internalSearchQuery = useSignal("");
  const pickerDomain = useSignal<string>("all");
  const expandedSchemaTool = useSignal<string | null>(null);

  const catalog = useComputed$(() => normalizeCatalogTools(props.tools));

  const pickerDomainTabs = useComputed$(() => {
    const counts = new Map<string, number>();
    for (const t of catalog.value) {
      const d = (t.domain || "other").toLowerCase();
      counts.set(d, (counts.get(d) || 0) + 1);
    }
    const orderedKeys = Object.keys(TOOL_DOMAIN_INFO).filter((k) => counts.has(k));
    const extraKeys = Array.from(counts.keys()).filter((k) => !orderedKeys.includes(k));
    return ["all", ...orderedKeys, ...extraKeys].map((key) => ({
      key,
      label: key === "all" ? "All" : TOOL_DOMAIN_INFO[key]?.shortLabel || key,
      count: key === "all" ? catalog.value.length : counts.get(key) || 0,
    }));
  });

  const toggleTool = $((toolName: string) => {
    if (!props.selectedTools) return;
    let next: string[];
    if (props.selectedTools.value.includes(toolName)) {
      next = props.selectedTools.value.filter((t) => t !== toolName);
    } else {
      next = [...props.selectedTools.value, toolName];
    }
    props.selectedTools.value = next;
    if (props.onSelectionChange$) {
      props.onSelectionChange$(next);
    }
  });

  const selectDomainTools = $(() => {
    if (!props.selectedTools) return;
    const ctxDomain =
      pickerDomain.value !== "all"
        ? pickerDomain.value
        : props.domainContext && props.domainContext !== "all"
          ? props.domainContext
          : "shop";
    const domainTools = catalog.value
      .filter((t) => t.domain.toLowerCase() === ctxDomain.toLowerCase())
      .map((t) => t.name);
    const combined = Array.from(new Set([...props.selectedTools.value, ...domainTools]));
    props.selectedTools.value = combined;
    if (props.onSelectionChange$) {
      props.onSelectionChange$(combined);
    }
  });

  const clearAll = $(() => {
    if (!props.selectedTools) return;
    props.selectedTools.value = [];
    if (props.onSelectionChange$) {
      props.onSelectionChange$([]);
    }
  });

  const estimatedTokens = useComputed$(() => {
    if (!props.selectedTools) return 0;
    return props.selectedTools.value.reduce((acc, name) => {
      const found = catalog.value.find((t) => t.name === name);
      return acc + (found ? (found.tokens ?? 0) : 0);
    }, 0);
  });

  const filteredTools = useComputed$(() => {
    const dFilter = (props.domainFilter || "all").toLowerCase().trim();
    const q = (props.searchQuery ? props.searchQuery.value : internalSearchQuery.value)
      .toLowerCase()
      .trim();

    return catalog.value.filter((t) => {
      if (dFilter && dFilter !== "all" && t.domain.toLowerCase() !== dFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.label.toLowerCase().includes(q) ||
        t.domain.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
  });

  const orderedPickerTools = useComputed$(() => {
    const activeDomain = pickerDomain.value.toLowerCase().trim();
    const scoped =
      activeDomain && activeDomain !== "all"
        ? catalog.value.filter((t) => t.domain.toLowerCase() === activeDomain)
        : catalog.value;

    const ctxDomain = (props.domainContext || "").toLowerCase().trim();
    if (!ctxDomain || activeDomain !== "all") return scoped;
    const primary = scoped.filter((t) => t.domain.toLowerCase() === ctxDomain);
    const others = scoped.filter((t) => t.domain.toLowerCase() !== ctxDomain);
    return [...primary, ...others];
  });

  const mode = props.mode || "picker";

  // ── PICKER MODE (Used inside AddCommand & BotEditorSlideOver) ──
  if (mode === "picker") {
    const selectedList = props.selectedTools;
    const isNoneSelected = !selectedList || selectedList.value.length === 0;

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        {/* Header with Quick Actions */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: 500, color: "var(--text-secondary)", margin: 0 }}>
            Scoped Required Tools
          </label>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.75rem" }}>
            <button
              type="button"
              onClick$={selectDomainTools}
              style={{ background: "none", border: "none", color: "var(--accent, #3b82f6)", cursor: "pointer", padding: 0, fontWeight: 500 }}
            >
              {pickerDomain.value !== "all"
                ? `Select All ${TOOL_DOMAIN_INFO[pickerDomain.value]?.shortLabel || pickerDomain.value}`
                : "Select Domain Tools"}
            </button>
            <span style={{ color: "var(--border)" }}>•</span>
            <button
              type="button"
              onClick$={clearAll}
              style={{ background: "none", border: "none", color: "var(--text-tertiary)", cursor: "pointer", padding: 0 }}
            >
              Clear
            </button>
          </div>
        </div>

        {/* Token Budget Meter */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0.5rem 0.75rem",
            background: "var(--surface-3)",
            borderRadius: "0.375rem",
            fontSize: "0.75rem",
            border: "1px solid var(--border)",
          }}
        >
          <span style={{ color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: "0.375rem" }}>
            <LuZap style={{ width: "0.875rem", height: "0.875rem", color: "#F59E0B" }} />
            Payload Budget:
          </span>
          <span style={{ fontWeight: 600, color: isNoneSelected ? "var(--text-secondary)" : "var(--text-primary)" }}>
            {isNoneSelected
              ? "All tools in domain (default)"
              : `~${estimatedTokens.value.toLocaleString()} tokens (${selectedList!.value.length} tool${selectedList!.value.length > 1 ? "s" : ""})`}
          </span>
        </div>

        <p style={{ fontSize: "0.75rem", color: "var(--text-secondary)", margin: "0.125rem 0 0.25rem", lineHeight: 1.35 }}>
          {isNoneSelected
            ? "By default no specific tool is selected. All tools in the chosen domain will be available."
            : "Only checked tool schemas will be injected when this command runs, saving token context."}
        </p>

        {/* Picker Container with Sticky CommandSelector-Style Domain Filter Strip */}
        <div class="bk-picker-box">
          <div class="bk-picker-header">
            {pickerDomainTabs.value.map((tab) => {
              const active = pickerDomain.value === tab.key;
              const DomainIcon = tab.key === "all" ? LuWrench : TOOL_DOMAIN_INFO[tab.key]?.icon || LuCpu;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick$={() => {
                    pickerDomain.value = tab.key;
                  }}
                  class={`bk-picker-tab-btn ${active ? "active" : "inactive"}`}
                  title={`${tab.label} (${tab.count})`}
                >
                  <DomainIcon style="width:0.75rem;height:0.75rem;flex-shrink:0;" />
                  <span>{tab.label}</span>
                  <span style={{ opacity: 0.65, fontSize: "0.6875rem" }}>{tab.count}</span>
                </button>
              );
            })}
          </div>

          <div class="bk-picker-list">
          {orderedPickerTools.value.map((tool) => {
            const isSelected = selectedList ? selectedList.value.includes(tool.name) : false;
            const dInfo = TOOL_DOMAIN_INFO[tool.domain] || TOOL_DOMAIN_INFO.shop;

            return (
              <div
                key={tool.name}
                onClick$={() => toggleTool(tool.name)}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "0.625rem",
                  padding: "0.5rem",
                  borderRadius: "0.375rem",
                  cursor: "pointer",
                  background: isSelected ? "var(--surface-2)" : "transparent",
                  border: isSelected ? "1px solid var(--border)" : "1px solid transparent",
                  transition: "all 0.15s ease",
                }}
              >
                <input
                  type="checkbox"
                  checked={isSelected}
                  style={{ marginTop: "0.2rem", cursor: "pointer", accentColor: "var(--accent, #3B82F6)" }}
                  onClick$={(e) => e.stopPropagation()}
                  onChange$={() => toggleTool(tool.name)}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
                    <span style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--text-primary)" }}>
                      {tool.label}
                    </span>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
                      <span
                        style={{
                          fontSize: "0.6875rem",
                          padding: "0.1rem 0.35rem",
                          borderRadius: "0.25rem",
                          background: dInfo.bg,
                          color: dInfo.color,
                          fontWeight: 500,
                          textTransform: "uppercase",
                        }}
                      >
                        {tool.domain}
                      </span>
                      <span style={{ fontSize: "0.6875rem", color: "var(--text-tertiary)" }}>
                        ~{tool.tokens ?? 0} tok
                      </span>
                    </div>
                  </div>
                  <div
                    title={tool.description}
                    style={{
                      fontSize: "0.75rem",
                      color: "var(--text-secondary)",
                      marginTop: "0.125rem",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      maxWidth: "100%",
                    }}
                  >
                    {tool.description}
                  </div>
                </div>
              </div>
            );
          })}
          </div>
        </div>
      </div>
    );
  }

  // ── VIEWER MODE (Used on /dashboard/agents/tools/) ──
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      {/* Optional standalone search toolbar (hidden when page provides unified toolbar) */}
      {!props.hideSearch && (
        <div class="bk-tool-search-bar">
          <LuSearch
            style={{
              position: "absolute",
              left: "0.75rem",
              top: "50%",
              transform: "translateY(-50%)",
              width: "0.875rem",
              height: "0.875rem",
              color: "var(--text-secondary)",
              pointerEvents: "none",
            }}
          />
          <input
            type="text"
            placeholder="Filter tools by name, domain, description…"
            value={internalSearchQuery.value}
            onInput$={(e) => {
              internalSearchQuery.value = (e.target as HTMLInputElement).value;
            }}
            style={{
              width: "100%",
              height: "2.125rem",
              padding: "0 0.75rem 0 2rem",
              background: "var(--surface-2)",
              border: "1px solid var(--border)",
              borderRadius: "0.375rem",
              color: "var(--text-primary)",
              fontSize: "0.8125rem",
              outline: "none",
              boxSizing: "border-box",
            }}
          />
        </div>
      )}

      {/* Tools Cards or Empty State */}
      {filteredTools.value.length === 0 ? (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "3.5rem 1.5rem",
            textAlign: "center",
            gap: "0.75rem",
            background: "var(--surface-2)",
            borderRadius: "0.75rem",
            border: "1px solid var(--border)",
          }}
        >
          <div
            style={{
              width: "3rem",
              height: "3rem",
              background: "var(--surface-3)",
              border: "1px solid var(--border)",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "var(--text-secondary)",
            }}
          >
            <LuWrench style={{ width: "1.375rem", height: "1.375rem" }} />
          </div>
          <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--text-primary)" }}>
            No tools match this filter
          </div>
          <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
            Try switching the domain filter or clearing your search query.
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem", width: "100%", maxWidth: "100%", minWidth: 0 }}>
          {filteredTools.value.map((tool) => {
            const dInfo = TOOL_DOMAIN_INFO[tool.domain] || TOOL_DOMAIN_INFO.shop;
            const DomainIcon = dInfo.icon;
            const isExpanded = expandedSchemaTool.value === tool.name;
            const tokCount = tool.tokens ?? 0;

            return (
              <div
                key={tool.name}
                class="bk-tool-viewer-card"
              >
                <div class={`bk-tool-viewer-card-top ${isExpanded ? "is-expanded" : ""}`}>
                  <div class="bk-tool-viewer-card-left" style={{ alignItems: isExpanded ? "flex-start" : "center" }}>
                    <div
                      style={{
                        width: "2.25rem",
                        height: "2.25rem",
                        borderRadius: "0.375rem",
                        background: dInfo.bg,
                        color: dInfo.color,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <DomainIcon style={{ width: "1.125rem", height: "1.125rem" }} />
                    </div>

                    <div class="bk-tool-viewer-card-body">
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap", minWidth: 0, maxWidth: "100%" }}>
                        <span style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--text-primary)", wordBreak: "break-word" }}>
                          {tool.label}
                        </span>
                        <code class={`bk-tool-command-chip ${isExpanded ? "bk-tool-chip-expanded" : "bk-tool-chip-collapsed"}`}>
                          {tool.name}
                        </code>
                        <span
                          style={{
                            fontSize: "0.6875rem",
                            padding: "0.1rem 0.35rem",
                            borderRadius: "0.25rem",
                            background: dInfo.bg,
                            color: dInfo.color,
                            fontWeight: 500,
                            textTransform: "capitalize",
                            flexShrink: 0,
                          }}
                        >
                          {tool.domain}
                        </span>
                      </div>

                      <p
                        title={tool.description}
                        class={`bk-tool-desc-line ${isExpanded ? "expanded" : "collapsed"}`}
                      >
                        {tool.description}
                      </p>
                    </div>
                  </div>

                  <div class="bk-tool-viewer-card-actions">
                    <div
                      title={`Schema cost: ~${tokCount.toLocaleString()} tokens`}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        height: "2rem",
                        padding: "0 0.5rem",
                        background: "var(--surface-1)",
                        border: "1px solid var(--border)",
                        borderRadius: "0.375rem",
                        fontSize: "0.75rem",
                        color: "var(--text-secondary)",
                        whiteSpace: "nowrap",
                        boxSizing: "border-box",
                        flexShrink: 0,
                      }}
                    >
                      ~{tokCount.toLocaleString()} tok
                    </div>

                    <button
                      type="button"
                      onClick$={() => {
                        expandedSchemaTool.value = isExpanded ? null : tool.name;
                      }}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.25rem",
                        padding: "0 0.625rem",
                        height: "2rem",
                        background: "var(--surface-1)",
                        border: "1px solid var(--border)",
                        borderRadius: "0.375rem",
                        fontSize: "0.75rem",
                        color: "var(--text-secondary)",
                        cursor: "pointer",
                        boxSizing: "border-box",
                        flexShrink: 0,
                      }}
                    >
                      <LuCode style={{ width: "0.875rem", height: "0.875rem" }} />
                      <span>Schema</span>
                      {isExpanded ? (
                        <LuChevronUp style={{ width: "0.75rem", height: "0.75rem" }} />
                      ) : (
                        <LuChevronDown style={{ width: "0.75rem", height: "0.75rem" }} />
                      )}
                    </button>
                  </div>
                </div>

                {/* Collapsible Schema Preview */}
                {isExpanded && (
                  <div
                    style={{
                      marginTop: "0.5rem",
                      padding: "0.75rem",
                      background: "var(--surface-1)",
                      border: "1px solid var(--border)",
                      borderRadius: "0.375rem",
                      fontSize: "0.75rem",
                      fontFamily: "monospace",
                      overflowX: "auto",
                      color: "var(--text-primary)",
                      maxWidth: "100%",
                      boxSizing: "border-box",
                    }}
                  >
                    <div style={{ fontWeight: 600, marginBottom: "0.25rem", color: "var(--text-secondary)" }}>
                      Function Signature ({tool.name}):
                    </div>
                    <pre
                      style={{
                        margin: 0,
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-all",
                        overflowWrap: "anywhere",
                        maxWidth: "100%",
                        boxSizing: "border-box",
                      }}
                    >
                      {JSON.stringify(
                        {
                          name: tool.name,
                          description: tool.description,
                          domain: tool.domain,
                          estimatedTokens: tokCount,
                        },
                        null,
                        2
                      )}
                    </pre>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});
