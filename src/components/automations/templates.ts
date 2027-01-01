// src/components/automations/templates.ts
//
// WHAT: Starter templates 1-13, vertical packs, fixed action catalog, cron presets,
//       and pure UI helpers for Cloud Automations.
// HOW:  Matches businesskit-web/src/automation/actions.ts & runner.ts P1/P2 schemas.

import type { AutomationApprovalMode, AutomationTriggerType, FlowStep } from "~/lib/types";

export interface AutomationActionDef {
  id: string;
  label: string;
  description: string;
  sendClass?: boolean;
  localOnly?: boolean;
  usesAi?: boolean;
  defaultArgs: Record<string, any>;
  hint: string;
}

export const AUTOMATION_ACTIONS: ReadonlyArray<AutomationActionDef> = [
  {
    id: "crm.draft_payment_chase",
    label: "CRM: Draft Payment Reminder",
    description: "Save an invoice follow-up email draft in Inbox (author='agent').",
    sendClass: true,
    defaultArgs: { contact_id: "{{trigger.data.customer_id}}", invoice_id: "{{trigger.data.invoice_id}}" },
    hint: "Args: contact_id, invoice_id?, subject?, body?",
  },
  {
    id: "crm.draft_followup",
    label: "CRM: Draft Follow-up Email",
    description: "Save a follow-up email draft for a CRM contact in Inbox.",
    defaultArgs: { contact_id: "{{trigger.data.answers.email}}", goal: "following up on your inquiry" },
    hint: "Args: contact_id, subject?, body?, goal?",
  },
  {
    id: "crm.create_contact",
    label: "CRM: Create Contact",
    description: "Create or match a lead/contact in crm_contacts.",
    defaultArgs: { name: "{{trigger.data.answers.name}}", email: "{{trigger.data.answers.email}}" },
    hint: "Args: name, email?, phone?, tags?",
  },
  {
    id: "crm.add_tag",
    label: "CRM: Add Tag to Contact",
    description: "Append a tag to a CRM contact idempotently.",
    defaultArgs: { contact_id: "{{trigger.data.answers.email}}", tag: "form-lead" },
    hint: "Args: contact_id, tag",
  },
  {
    id: "crm.create_task",
    label: "CRM: Create Task",
    description: "Create a follow-up task in crm_tasks.",
    defaultArgs: { title: "Follow up on {{trigger.event}}", priority: "medium" },
    hint: "Args: title, description?, contact_id?, priority? (low|medium|high)",
  },
  {
    id: "shop.low_stock",
    label: "Shop: Check Inventory Levels",
    description: "Query current stock on hand by optional SKU or product name.",
    defaultArgs: { sku: "{{trigger.data.item_id}}" },
    hint: "Args: sku?, category?",
  },
  {
    id: "shop.add_stock",
    label: "Shop: Add Stock",
    description: "Record incoming inventory adjustment (send-class action).",
    sendClass: true,
    defaultArgs: { item_id: "{{trigger.data.item_id}}", qty: 10 },
    hint: "Args: item_id, qty, reason?",
  },
  {
    id: "doc.intake",
    label: "Shop: Document Intake (Extract Only)",
    description: "Extract a customer PO or vendor invoice attachment/body into the Desk review queue (never posts or approves).",
    usesAi: true,
    defaultArgs: {
      kind: "vendor_invoice",
      r2_key: "{{trigger.data.attachments.0.r2_key}}",
      attachment_id: "{{trigger.data.attachments.0.id}}",
      content_type: "{{trigger.data.attachments.0.content_type}}",
      body_text: "{{trigger.data.snippet}}",
      source_ref: "{{trigger.data.message_id}}",
    },
    hint: "Args: kind (customer_po|vendor_invoice), r2_key?, attachment_id?, content_type?, body_text?, source_ref?",
  },
  {
    id: "invoice.send",
    label: "Shop: Queue / Send Invoice",
    description: "Mark or send a customer invoice (send-class action).",
    sendClass: true,
    defaultArgs: { invoice_id: "{{trigger.data.invoice_id}}" },
    hint: "Args: invoice_id",
  },
  {
    id: "inbox.draft_reply",
    label: "Inbox: Draft Reply",
    description: "Save an AI reply draft onto an existing Inbox thread.",
    defaultArgs: { thread_id: "{{trigger.data.thread_id}}", body: "Thanks for reaching out!" },
    hint: "Args: thread_id, body",
  },
  {
    id: "inbox.propose_send",
    label: "Inbox: Propose Send Email",
    description: "Queue an outbound email send (requires approval under Ask mode).",
    sendClass: true,
    defaultArgs: { draft_id: "" },
    hint: "Args: draft_id",
  },
  {
    id: "inbox.primary_brief",
    label: "Inbox: Primary Email Brief",
    description: "Generate a summary brief of recent Primary-tab email threads (skips Promotions/Updates/Forums).",
    localOnly: true,
    usesAi: true,
    defaultArgs: { hours: 24 },
    hint: "Args: hours? (1..168, default 24) · App only",
  },
  {
    id: "inbox.daily_digest",
    label: "Inbox: Daily Inbox Digest",
    description: "Generate the daily inbox count & triage summary notification.",
    localOnly: true,
    defaultArgs: {},
    hint: "Args: none · App only",
  },
  {
    id: "inbox.run_triage",
    label: "Inbox: AI Triage & Auto-Draft",
    description: "Run AI inbox triage plus optional auto-drafting, stale awaiting nudges, and CRM/task proposals.",
    localOnly: true,
    usesAi: true,
    defaultArgs: { auto_draft: true, stale_nudges: true, extract_proposals: true },
    hint: "Args: auto_draft?, stale_nudges?, extract_proposals? · App only",
  },
  {
    id: "crm.run_proactive",
    label: "CRM: Proactive Follow-ups & Weekly Digest",
    description: "Run Primary-email contact/deal proposals, follow-ups, gone-quiet nudges, payment chases, and digest.",
    localOnly: true,
    usesAi: true,
    defaultArgs: { job: "all" },
    hint: "Args: job? (all|capture|followups|gone_quiet|payment_chase|digest) · App only",
  },
  {
    id: "social.run_triage",
    label: "Social: AI Triage & Daily Brief",
    description: "Run AI reply/repurpose triage for social mentions and optionally post a daily social brief.",
    localOnly: true,
    usesAi: true,
    defaultArgs: { daily_brief: true },
    hint: "Args: daily_brief? · App only",
  },
  {
    id: "domains.list_expiring",
    label: "Domains: List Expiring Domains",
    description: "Check registered domains expiring within N days.",
    defaultArgs: { within_days: 30 },
    hint: "Args: within_days?",
  },
  {
    id: "content.create_blog",
    label: "Content: Create Blog Draft",
    description: "Create a new blog post draft.",
    defaultArgs: { title: "{{steps.s1.title}}", content: "{{steps.s1.text}}" },
    hint: "Args: title, content, slug?",
  },
  {
    id: "pages.publish",
    label: "Pages: Publish Page",
    description: "Publish a draft site page (send-class action).",
    sendClass: true,
    defaultArgs: { page_id: "" },
    hint: "Args: page_id",
  },
  {
    id: "automation.handoff",
    label: "Automation: Handoff to Agent",
    description: "Spawn a child Workflow run on another target agent in handoff_targets.",
    defaultArgs: { targetAgentId: "", summary: "{{trigger.event}}" },
    hint: "Args: targetAgentId, plus payload keys",
  },
  {
    id: "http.request",
    label: "HTTP: External HTTPS Webhook / API",
    description: "Send an SSRF-guarded HTTPS GET/POST/PUT/PATCH request (approval gated unless allowlisted).",
    sendClass: true,
    defaultArgs: { url: "https://example.com/webhook", method: "POST", body: { event: "{{trigger.event}}" } },
    hint: "Args: url (https only), method?, headers?, body?",
  },
  {
    id: "system.noop",
    label: "System: Log Snapshot (No-op)",
    description: "Record trigger state and continue cleanly (useful for testing).",
    defaultArgs: { note: "Checkpoint reached" },
    hint: "Args: any metadata JSON",
  },
];

export const AUTOMATION_EVENTS = [
  { id: "invoice_created", label: "Invoice Created (Shop)", hint: "Payload: invoice_id, customer_id, grand_total, amount_due" },
  { id: "form_submitted", label: "Form Submitted (Public Web)", hint: "Payload: form_id, submission_id, answers" },
  { id: "stock_below_reorder", label: "Low Stock Below Reorder Rule", hint: "Payload: item_id, item_name, current_balance, min_qty, reorder_qty" },
  { id: "inbox_message_received", label: "Inbound Email Received (Hosted)", hint: "Payload: message_id, thread_id, mailbox_id, from, to, subject, snippet" },
  { id: "stay_checked_out", label: "Guest Checked Out (Stays)", hint: "Payload: reservation_id, folio_id, settled_at" },
] as const;

export const CRON_PRESETS = [
  { label: "Every 15 minutes", cron: "*/15 * * * *" },
  { label: "Hourly", cron: "0 * * * *" },
  { label: "Daily at 9:00 AM", cron: "0 9 * * *" },
  { label: "Daily at 9:00 PM", cron: "0 21 * * *" },
  { label: "Weekdays at 9:00 AM", cron: "0 9 * * 1-5" },
  { label: "Weekly Monday 9:00 AM", cron: "0 9 * * 1" },
] as const;

export interface AutomationTemplate {
  id: string;
  name: string;
  description: string;
  domain: string;
  usesAi?: boolean;
  localOnly?: boolean;
  unavailableReason?: string;
  allowedTools?: string[];
  triggerType: AutomationTriggerType;
  scheduleCron?: string;
  eventName?: string;
  approvalMode: AutomationApprovalMode;
  steps: FlowStep[];
}

export const STARTER_TEMPLATES: ReadonlyArray<AutomationTemplate> = [
  {
    id: "low-stock-reorder-task",
    name: "Low Stock Reorder Alert",
    description: "When shop stock hits reorder minimum, check live levels and create a high-priority task.",
    domain: "shop",
    triggerType: "event",
    eventName: "stock_below_reorder",
    approvalMode: "auto",
    steps: [
      { id: "s1", type: "action", label: "Verify live stock level", action: "shop.low_stock", args: { sku: "{{trigger.data.item_id}}" } },
      {
        id: "s2",
        type: "action",
        label: "Create reorder task",
        action: "crm.create_task",
        args: {
          title: "Reorder low stock: {{trigger.data.item_name}}",
          description: "Balance {{trigger.data.current_balance}} <= min {{trigger.data.min_qty}} (reorder qty: {{trigger.data.reorder_qty}}).",
          priority: "high",
        },
      },
    ],
  },
  {
    id: "overdue-invoice-followup",
    name: "Unpaid Invoice Follow-up",
    description: "When an invoice has balance due, wait 3 days, ask approval, and draft a payment chase email.",
    domain: "crm",
    triggerType: "event",
    eventName: "invoice_created",
    approvalMode: "ask",
    steps: [
      { id: "s1", type: "filter", label: "Only unpaid invoices", field: "trigger.data.amount_due", op: "gt", value: 0 },
      { id: "s2", type: "delay", label: "Wait 3 days", duration: "3 days" },
      { id: "s3", type: "approval_gate", label: "Approve payment reminder", reason: "Confirm drafting payment reminder for this customer." },
      {
        id: "s4",
        type: "action",
        label: "Draft payment chase email",
        action: "crm.draft_payment_chase",
        args: { contact_id: "{{trigger.data.customer_id}}", invoice_id: "{{trigger.data.invoice_id}}" },
      },
    ],
  },
  {
    id: "new-form-lead-nurture",
    name: "New Form Lead Nurture",
    description: "When a public form is submitted, save CRM contact, tag as lead, and draft a welcome follow-up.",
    domain: "crm",
    triggerType: "event",
    eventName: "form_submitted",
    approvalMode: "ask",
    steps: [
      {
        id: "s1",
        type: "action",
        label: "Create CRM contact",
        action: "crm.create_contact",
        args: { name: "{{trigger.data.answers.name}}", email: "{{trigger.data.answers.email}}" },
      },
      {
        id: "s2",
        type: "action",
        label: "Tag as form-lead",
        action: "crm.add_tag",
        args: { contact_id: "{{trigger.data.answers.email}}", tag: "form-lead" },
      },
      {
        id: "s3",
        type: "action",
        label: "Draft welcome follow-up",
        action: "crm.draft_followup",
        args: { contact_id: "{{trigger.data.answers.email}}", goal: "following up on your form submission" },
      },
    ],
  },
  {
    id: "daily-sales-inventory-digest",
    name: "Daily 9 PM Digest",
    description: "Runs daily at 9:00 PM in your profile timezone to snapshot stock levels and log a daily check.",
    domain: "shop",
    triggerType: "cron",
    scheduleCron: "0 21 * * *",
    approvalMode: "auto",
    steps: [
      { id: "s1", type: "action", label: "Fetch stock levels", action: "shop.low_stock", args: {} },
      { id: "s2", type: "action", label: "Record daily snapshot", action: "system.noop", args: { note: "Daily 9 PM snapshot completed" } },
    ],
  },
  {
    id: "inbox-enquiry-triage",
    name: "Inbound Enquiry AI Triage",
    description: "When a hosted email arrives, AI classifies the enquiry, creates a CRM contact, and saves a reply draft.",
    domain: "inbox",
    usesAi: true,
    triggerType: "event",
    eventName: "inbox_message_received",
    approvalMode: "ask",
    steps: [
      {
        id: "s1",
        type: "ai",
        label: "AI classify & extract lead",
        prompt: "Classify whether this email is a customer/sales enquiry. If yes, extract sender name and draft a helpful reply using brand voice.",
        allowedTools: ["contact_create", "crm_add_tag", "inbox_tool_save_summary", "inbox_tool_draft_reply"],
      },
    ],
  },
  {
    id: "hotel-checkout-review",
    name: "Guest Check-out Review Request",
    description: "When a guest checks out, wait 1 day, ask approval, and create a follow-up task / draft.",
    domain: "crm",
    triggerType: "event",
    eventName: "stay_checked_out",
    approvalMode: "ask",
    steps: [
      { id: "s1", type: "delay", label: "Wait 1 day", duration: "1 day" },
      { id: "s2", type: "approval_gate", label: "Approve review request", reason: "Confirm sending stay review follow-up." },
      {
        id: "s3",
        type: "action",
        label: "Create review follow-up task",
        action: "crm.create_task",
        args: { title: "Send review request for reservation {{trigger.data.reservation_id}}", priority: "medium" },
      },
    ],
  },
  {
    id: "domain-expiry-reminder",
    name: "Expiring Domain Alert",
    description: "Weekly check for domains expiring in 30 days and log a renewal reminder task.",
    domain: "domains",
    triggerType: "cron",
    scheduleCron: "0 9 * * 1",
    approvalMode: "auto",
    steps: [
      { id: "s1", type: "action", label: "Check expiring domains", action: "domains.list_expiring", args: { within_days: 30 } },
      {
        id: "s2",
        type: "action",
        label: "Create renewal check task",
        action: "crm.create_task",
        args: { title: "Review domains expiring within 30 days", priority: "high" },
      },
    ],
  },
  {
    id: "weekly-brand-blog-draft",
    name: "Weekly Brand Blog Draft",
    description: "Every Monday morning, AI drafts an educational blog post from your Brand Foundation and queues publish approval.",
    domain: "content",
    usesAi: true,
    triggerType: "cron",
    scheduleCron: "0 9 * * 1",
    approvalMode: "ask",
    steps: [
      {
        id: "s1",
        type: "ai",
        label: "AI draft blog article",
        prompt: "Write a concise, practical blog post grounded in the brand foundation for our target audience.",
        allowedTools: ["blog_post_create"],
      },
      { id: "s2", type: "approval_gate", label: "Approve draft review", reason: "Review generated blog post draft in Content before publishing." },
    ],
  },
  {
    id: "daily-primary-email-brief",
    name: "Daily Primary Email Brief",
    description: "Every morning at 8:00 AM, summarize the last 24h of Primary inbox threads into one digest notification (skips Promotions & Updates).",
    domain: "inbox",
    usesAi: true,
    localOnly: true,
    triggerType: "cron",
    scheduleCron: "0 8 * * *",
    approvalMode: "auto",
    steps: [
      { id: "s1", type: "action", label: "Generate Primary email brief", action: "inbox.primary_brief", args: { hours: 24 } },
    ],
  },
  {
    id: "daily-inbox-digest",
    name: "Daily Inbox Digest",
    description: "Every weekday morning at 9:00 AM, post the Inbox counts & awaiting-reply digest.",
    domain: "inbox",
    usesAi: false,
    localOnly: true,
    triggerType: "cron",
    scheduleCron: "0 9 * * 1-5",
    approvalMode: "auto",
    steps: [
      { id: "s1", type: "action", label: "Generate daily inbox digest", action: "inbox.daily_digest", args: {} },
    ],
  },
  {
    id: "inbox-ai-triage-auto-draft",
    name: "Hourly Inbox AI Triage & Auto-Draft",
    description: "Every hour, classify untriaged Primary threads with AI, prepare reply drafts, surface stale awaiting threads, and propose CRM contacts/tasks.",
    domain: "inbox",
    usesAi: true,
    localOnly: true,
    triggerType: "cron",
    scheduleCron: "0 * * * *",
    approvalMode: "ask",
    steps: [
      {
        id: "s1",
        type: "action",
        label: "Run Inbox AI triage & drafts",
        action: "inbox.run_triage",
        args: { auto_draft: true, stale_nudges: true, extract_proposals: true },
      },
    ],
  },
  {
    id: "crm-proactive-followups",
    name: "Daily CRM Follow-ups & Lead Proposals",
    description: "Every weekday at 9:30 AM, run Primary-only new contact/deal proposals, follow-ups, gone-quiet nudges, and unpaid invoice chases.",
    domain: "crm",
    usesAi: true,
    localOnly: true,
    triggerType: "cron",
    scheduleCron: "30 9 * * 1-5",
    approvalMode: "ask",
    steps: [
      { id: "s1", type: "action", label: "Run proactive CRM jobs", action: "crm.run_proactive", args: { job: "all" } },
    ],
  },
  {
    id: "social-ai-triage-digest",
    name: "Social AI Triage & Daily Brief",
    description: "Every morning at 10:00 AM, triage unread social mentions/DMs, queue AI reply drafts, and post a Social Daily Brief.",
    domain: "social",
    usesAi: true,
    localOnly: true,
    triggerType: "cron",
    scheduleCron: "0 10 * * *",
    approvalMode: "ask",
    steps: [
      { id: "s1", type: "action", label: "Run Social triage & daily brief", action: "social.run_triage", args: { daily_brief: true } },
    ],
  },
  {
    id: "customer-po-email-to-so",
    name: "Customer PO email -> draft sales order",
    description: "When an inbound email looks like a customer PO, extract it into Desk review to prepare a draft sales order (never approves or posts).",
    domain: "shop",
    usesAi: true,
    unavailableReason: "Unavailable until postal-mime is installed in the email Worker (email event emits attachments: []).",
    allowedTools: ["doc.intake"],
    triggerType: "event",
    eventName: "inbox_message_received",
    approvalMode: "ask",
    steps: [
      {
        id: "s1",
        type: "action",
        label: "Extract customer PO into Desk",
        action: "doc.intake",
        args: {
          kind: "customer_po",
          r2_key: "{{trigger.data.attachments.0.r2_key}}",
          attachment_id: "{{trigger.data.attachments.0.id}}",
          content_type: "{{trigger.data.attachments.0.content_type}}",
          body_text: "{{trigger.data.snippet}}",
          source_ref: "{{trigger.data.message_id}}",
        },
      },
    ],
  },
  {
    id: "vendor-invoice-email-to-bill",
    name: "Vendor invoice email -> draft vendor bill",
    description: "When an inbound email contains a vendor invoice, extract it into Desk review to prepare a draft vendor bill (never approves or posts).",
    domain: "shop",
    usesAi: true,
    unavailableReason: "Unavailable until postal-mime is installed in the email Worker (email event emits attachments: []).",
    allowedTools: ["doc.intake"],
    triggerType: "event",
    eventName: "inbox_message_received",
    approvalMode: "ask",
    steps: [
      {
        id: "s1",
        type: "action",
        label: "Extract vendor invoice into Desk",
        action: "doc.intake",
        args: {
          kind: "vendor_invoice",
          r2_key: "{{trigger.data.attachments.0.r2_key}}",
          attachment_id: "{{trigger.data.attachments.0.id}}",
          content_type: "{{trigger.data.attachments.0.content_type}}",
          body_text: "{{trigger.data.snippet}}",
          source_ref: "{{trigger.data.message_id}}",
        },
      },
    ],
  },
];

export interface VerticalPack {
  id: string;
  name: string;
  tagline: string;
  templateIds: string[];
}

export const VERTICAL_PACKS: ReadonlyArray<VerticalPack> = [
  {
    id: "restaurant",
    name: "Restaurant Pack",
    tagline: "Daily 9 PM snapshot, low-stock ingredient alert, and guest follow-up.",
    templateIds: ["daily-sales-inventory-digest", "low-stock-reorder-task", "hotel-checkout-review"],
  },
  {
    id: "retail",
    name: "Retail Pack",
    tagline: "Low-stock reorder task, unpaid invoice follow-up, and daily 9 PM digest.",
    templateIds: ["low-stock-reorder-task", "overdue-invoice-followup", "daily-sales-inventory-digest"],
  },
  {
    id: "hotel-stays",
    name: "Hotel / Stays Pack",
    tagline: "Guest check-out review follow-up, daily 9 PM digest, and expiring domains.",
    templateIds: ["hotel-checkout-review", "daily-sales-inventory-digest", "domain-expiry-reminder"],
  },
  {
    id: "agency-freelance",
    name: "Agency / Freelance Pack",
    tagline: "Unpaid invoice follow-up, form lead nurture, AI inbox triage, and weekly blog.",
    templateIds: ["overdue-invoice-followup", "new-form-lead-nurture", "inbox-enquiry-triage", "weekly-brand-blog-draft"],
  },
];

export function parseFlowSteps(raw: string | null | undefined): FlowStep[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function parseTriggerConfig(raw: string | null | undefined): Record<string, any> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export const LOCAL_ONLY_ACTION_NAMES = new Set<string>([
  "inbox.primary_brief",
  "inbox_run_primary_brief",
  "inbox.daily_digest",
  "inbox_run_daily_digest",
  "inbox.run_triage",
  "inbox_run_triage",
  "crm.run_proactive",
  "crm_run_proactive",
  "social.run_triage",
  "social_run_triage",
]);

export function isLocalOnlyActionUi(action: string | null | undefined): boolean {
  if (!action) return false;
  const trimmed = action.trim();
  if (LOCAL_ONLY_ACTION_NAMES.has(trimmed)) return true;
  const def = AUTOMATION_ACTIONS.find((a) => a.id === trimmed);
  return Boolean(def?.localOnly);
}

export function hasLocalOnlyFlowSteps(
  rawOrSteps: string | ReadonlyArray<FlowStep> | null | undefined,
): boolean {
  const steps = typeof rawOrSteps === "string" ? parseFlowSteps(rawOrSteps) : rawOrSteps;
  if (!Array.isArray(steps) || steps.length === 0) return false;
  for (const step of steps) {
    if (!step || typeof step !== "object") continue;
    if (step.type === "action" && isLocalOnlyActionUi(step.action)) return true;
    if (step.type === "branch") {
      if (hasLocalOnlyFlowSteps(step.thenSteps) || hasLocalOnlyFlowSteps(step.elseSteps)) {
        return true;
      }
    }
  }
  return false;
}

export const AI_USING_ACTION_NAMES = new Set<string>([
  "inbox.primary_brief",
  "inbox_run_primary_brief",
  "inbox.run_triage",
  "inbox_run_triage",
  "crm.run_proactive",
  "crm_run_proactive",
  "social.run_triage",
  "social_run_triage",
]);

export function usesAiActionUi(action: string | null | undefined): boolean {
  if (!action) return false;
  const trimmed = action.trim();
  if (AI_USING_ACTION_NAMES.has(trimmed)) return true;
  const def = AUTOMATION_ACTIONS.find((a) => a.id === trimmed);
  return Boolean(def?.usesAi);
}

export function usesAiFlowSteps(
  rawOrSteps: string | ReadonlyArray<FlowStep> | null | undefined,
): boolean {
  const steps = typeof rawOrSteps === "string" ? parseFlowSteps(rawOrSteps) : rawOrSteps;
  if (!Array.isArray(steps) || steps.length === 0) return false;
  for (const step of steps) {
    if (!step || typeof step !== "object") continue;
    if (step.type === "ai") return true;
    if (step.type === "action" && usesAiActionUi(step.action)) return true;
    if (step.type === "branch") {
      if (usesAiFlowSteps(step.thenSteps) || usesAiFlowSteps(step.elseSteps)) {
        return true;
      }
    }
  }
  return false;
}

export function isSendClassActionUi(action: string | undefined): boolean {
  if (!action) return false;
  const def = AUTOMATION_ACTIONS.find((a) => a.id === action);
  if (def?.sendClass) return true;
  return ["invoice_send", "inbox_tool_propose_send", "inbox_tool_schedule_send", "crm_draft_payment_chase", "page_publish"].includes(
    action,
  );
}

export function formatUnixTs(ts: number | null | undefined): string {
  if (!ts) return "Never";
  const ms = ts > 10_000_000_000 ? ts : ts * 1000;
  try {
    return new Date(ms).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(ts);
  }
}

export function stepSummary(step: FlowStep): string {
  switch (step.type) {
    case "action": {
      const found = AUTOMATION_ACTIONS.find((a) => a.id === step.action);
      return found?.label ?? step.action ?? "Action";
    }
    case "ai":
      return step.label || (step.prompt ? `AI: ${step.prompt.slice(0, 48)}…` : "AI Step");
    case "filter":
      return step.condition || `If ${step.field || "field"} ${step.op || "eq"} ${JSON.stringify(step.value ?? "")}`;
    case "delay":
      return `Wait ${step.duration || "5 minutes"}`;
    case "approval_gate":
      return step.reason || "Human approval gate";
    case "branch":
      return `Branch (${step.condition || `${step.field || "field"} ${step.op || "eq"} ${JSON.stringify(step.value ?? "")}`})`;
    default:
      return step.label || step.type;
  }
}
