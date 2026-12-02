// src/components/automations/templates.ts
//
// WHAT: Starter templates 1-8, P2 vertical packs (Restaurant & Retail), fixed action
//       catalog, cron presets, and pure UI helpers for Cloud Automations.
// HOW:  Matches businesskit-web/src/automation/actions.ts & runner.ts P1/P2 schemas.

import type { AutomationApprovalMode, AutomationTriggerType, FlowStep } from "~/lib/types";

export interface AutomationActionDef {
  id: string;
  label: string;
  description: string;
  sendClass?: boolean;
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
    description: "Record incoming inventory adjustment.",
    defaultArgs: { item_id: "{{trigger.data.item_id}}", qty: 10 },
    hint: "Args: item_id, qty, reason?",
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
  triggerType: AutomationTriggerType;
  scheduleCron?: string;
  eventName?: string;
  approvalMode: AutomationApprovalMode;
  steps: FlowStep[];
}

export const STARTER_TEMPLATES: ReadonlyArray<AutomationTemplate> = [
  {
    id: "low-stock-reorder-task",
    name: "1. Low Stock Reorder Alert",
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
    name: "2. Unpaid Invoice Follow-up",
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
    name: "3. New Form Lead Nurture",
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
    name: "4. Daily 9 PM Digest",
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
    name: "5. Inbound Enquiry AI Triage",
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
    name: "6. Guest Check-out Review Request",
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
    name: "7. Expiring Domain Alert",
    description: "Weekly check for domains expiring in 30 days and log a renewal reminder task.",
    domain: "general",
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
    name: "8. Weekly Brand Blog Draft",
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
