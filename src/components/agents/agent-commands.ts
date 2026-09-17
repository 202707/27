// src/components/agents/agent-commands.ts
// Central configuration for Agent Domains, Starter Commands, Slash Commands, and Suggestions.

import {
  LuLayers,
  LuPackage,
  LuUsers,
  LuFileText,
} from "@qwikest/icons/lucide";

export interface DomainOption {
  id: string;
  name: string;
  shortName: string;
}

export const DOMAIN_OPTIONS: DomainOption[] = [
  { id: "all", name: "All Apps", shortName: "All Apps" },
  { id: "shop", name: "Shop & Stock", shortName: "Shop" },
  { id: "crm", name: "CRM & Leads", shortName: "CRM" },
  { id: "content", name: "Content & Blog", shortName: "CMS" },
];

export const getDomainIcon = (id: string) => {
  switch (id) {
    case "shop":
      return LuPackage;
    case "crm":
      return LuUsers;
    case "content":
      return LuFileText;
    default:
      return LuLayers;
  }
};

export interface StarterCommand {
  cmd: string;
  name: string;
  desc: string;
  iconType: "invoice" | "package" | "contact" | "post" | "sparkles";
}

export const DOMAIN_STARTER_COMMANDS: Record<string, StarterCommand[]> = {
  all: [
    { cmd: "/add-inventory-from-invoice", name: "Receive Stock from Invoice", desc: "Scan purchase invoice or PDF to auto-restock items", iconType: "invoice" },
    { cmd: "/check-stock", name: "Check Stock Levels", desc: "Inspect inventory levels, reorder points & batches", iconType: "package" },
    { cmd: "/create-invoice", name: "Create Customer Invoice", desc: "Draft a new retail or wholesale billing invoice", iconType: "invoice" },
    { cmd: "/add-contact", name: "Add CRM Contact", desc: "Register a new client, vendor, or prospect", iconType: "contact" },
    { cmd: "/draft-post", name: "Draft Marketing Post", desc: "Write brand-aligned articles or announcements", iconType: "post" },
    { cmd: "/crm-summary", name: "CRM Pipeline Summary", desc: "Summarize recent customer interactions and leads", iconType: "contact" },
  ],
  shop: [
    { cmd: "/add-inventory-from-invoice", name: "Receive Stock from Invoice", desc: "Scan purchase invoice or PDF to auto-restock items", iconType: "invoice" },
    { cmd: "/check-stock", name: "Check Stock Levels", desc: "Inspect inventory levels, reorder points & batches", iconType: "package" },
    { cmd: "/adjust-stock", name: "Adjust Stock Quantity", desc: "Record damage, audit variances or stock corrections", iconType: "package" },
    { cmd: "/create-invoice", name: "Create Customer Invoice", desc: "Draft a new retail or wholesale billing invoice", iconType: "invoice" },
    { cmd: "/send-invoice", name: "Send Invoice", desc: "Send an existing invoice to customer via email or link", iconType: "invoice" },
    { cmd: "/check-stock", name: "Low Stock Alerts", desc: "View items running low or nearing expiry dates", iconType: "package" },
  ],
  crm: [
    { cmd: "/add-contact", name: "Add CRM Contact", desc: "Register a new client, vendor, or lead with email/phone", iconType: "contact" },
    { cmd: "/update-contact", name: "Update Contact", desc: "Update details, tags, or company info for a contact", iconType: "contact" },
    { cmd: "/view-customer", name: "Customer Overview", desc: "Fetch customer profile, billing history & invoices", iconType: "contact" },
    { cmd: "/crm-summary", name: "Pipeline Summary", desc: "Summarize recent deals, interactions & prospects", iconType: "contact" },
    { cmd: "/add-contact", name: "Add Supplier Vendor", desc: "Register a new distributor or supplier contact", iconType: "contact" },
    { cmd: "/crm-summary", name: "Recent Lead Activity", desc: "Review upcoming follow-ups and client status", iconType: "contact" },
  ],
  content: [
    { cmd: "/draft-post", name: "Draft Blog Post", desc: "Create and draft a structured article with markdown", iconType: "post" },
    { cmd: "/publish-page", name: "Publish CMS Page", desc: "Create and publish a formatted page to the CMS", iconType: "post" },
    { cmd: "/seo-audit", name: "SEO & Keyword Audit", desc: "Analyze title tags, meta description & keywords", iconType: "sparkles" },
    { cmd: "/draft-post", name: "Product Announcement", desc: "Write social copy or release notes for new stock", iconType: "post" },
    { cmd: "/publish-page", name: "Help & Docs Page", desc: "Draft documentation or FAQ page for customers", iconType: "post" },
    { cmd: "/seo-audit", name: "Content Optimization", desc: "Improve readability, headers and CTA links", iconType: "sparkles" },
  ],
};

export interface SlashCommandItem {
  id: string;
  slash: string;
  name: string;
  desc: string;
  category: "shop" | "content" | "crm";
}

export const SLASH_CATEGORIES: { id: "shop" | "content" | "crm"; name: string }[] = [
  { id: "shop", name: "Shop" },
  { id: "content", name: "Content" },
  { id: "crm", name: "CRM" },
];

export const SLASH_COMMANDS: SlashCommandItem[] = [
  // ── Shop Domain ──
  {
    id: "add-inventory-from-invoice",
    slash: "/add-inventory-from-invoice",
    name: "Add Inventory from Invoice",
    desc: "Scan purchase invoice or PDF to auto-restock items as a Purchase",
    category: "shop",
  },
  {
    id: "check-stock",
    slash: "/check-stock",
    name: "Check Stock Levels",
    desc: "Query current inventory levels across catalog and warehouses",
    category: "shop",
  },
  {
    id: "adjust-stock",
    slash: "/adjust-stock",
    name: "Adjust Stock Quantity",
    desc: "Add or remove inventory units for a specific SKU",
    category: "shop",
  },
  {
    id: "create-invoice",
    slash: "/create-invoice",
    name: "Create Customer Invoice",
    desc: "Draft a new retail or wholesale billing invoice with line items",
    category: "shop",
  },
  {
    id: "send-invoice",
    slash: "/send-invoice",
    name: "Send Invoice",
    desc: "Send an existing invoice to customer via email or link",
    category: "shop",
  },
  {
    id: "update-pricing",
    slash: "/update-pricing",
    name: "Update Product Pricing",
    desc: "Modify cost price or selling price of an item in catalog",
    category: "shop",
  },

  // ── CRM Domain ──
  {
    id: "add-contact",
    slash: "/add-contact",
    name: "Add CRM Contact",
    desc: "Register a new client, vendor, or lead with email/phone",
    category: "crm",
  },
  {
    id: "update-contact",
    slash: "/update-contact",
    name: "Update CRM Contact",
    desc: "Update tags, phone number, company, or lifecycle stage",
    category: "crm",
  },
  {
    id: "view-customer",
    slash: "/view-customer",
    name: "Customer Overview",
    desc: "Fetch customer profile, billing history & invoices",
    category: "crm",
  },
  {
    id: "crm-summary",
    slash: "/crm-summary",
    name: "CRM Pipeline Summary",
    desc: "Summarize recent deals, interactions & follow-up tasks",
    category: "crm",
  },

  // ── Content Domain ──
  {
    id: "draft-post",
    slash: "/draft-post",
    name: "Draft Blog Post",
    desc: "Create and draft a structured article with markdown",
    category: "content",
  },
  {
    id: "publish-page",
    slash: "/publish-page",
    name: "Publish CMS Page",
    desc: "Create and publish a formatted page to the CMS",
    category: "content",
  },
  {
    id: "seo-audit",
    slash: "/seo-audit",
    name: "SEO & Keyword Audit",
    desc: "Analyze title tags, meta description & keywords",
    category: "content",
  },
];

export interface FollowupChip {
  label: string;
  text: string;
}

export const INVOICE_RESTOCK_TEMPLATE = `/add-inventory-from-invoice \n\nFor New Products:\nSelling Price (Rate) = Cost + % ?\nDiscount = % ?`;

export function getCommandInputText(cmdStr: string): string {
  if (cmdStr.startsWith("/add-inventory-from-invoice")) {
    return INVOICE_RESTOCK_TEMPLATE;
  }
  return cmdStr.endsWith(" ") ? cmdStr : `${cmdStr} `;
}

export const FOLLOWUP_CHIPS: FollowupChip[] = [
  { label: "Restock from invoice", text: INVOICE_RESTOCK_TEMPLATE },
  { label: "Check inventory", text: "/check-stock " },
  { label: "Create invoice", text: "/create-invoice " },
  { label: "Add contact", text: "/add-contact " },
  { label: "Draft post", text: "/draft-post " },
];

/**
 * Real-time domain detector based on command prefix or slash token.
 */
export function detectDomainFromCommand(text: string): "shop" | "crm" | "content" | null {
  const trimmed = text.trim().toLowerCase();
  if (!trimmed) return null;

  // 1. Check shop commands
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
    trimmed.startsWith("/invoice") ||
    trimmed.startsWith("/bill")
  ) {
    return "shop";
  }

  // 2. Check crm commands
  if (
    trimmed.startsWith("/add-contact") ||
    trimmed.startsWith("/update-contact") ||
    trimmed.startsWith("/create-lead") ||
    trimmed.startsWith("/view-customer") ||
    trimmed.startsWith("/crm-summary") ||
    trimmed.startsWith("/crm") ||
    trimmed.startsWith("/lead") ||
    trimmed.startsWith("/contact")
  ) {
    return "crm";
  }

  // 3. Check content commands
  if (
    trimmed.startsWith("/draft-post") ||
    trimmed.startsWith("/publish-page") ||
    trimmed.startsWith("/seo-audit") ||
    trimmed.startsWith("/post") ||
    trimmed.startsWith("/blog") ||
    trimmed.startsWith("/page") ||
    trimmed.startsWith("/article")
  ) {
    return "content";
  }

  // 4. Check if text contains any known slash command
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
export function detectDomainFromRoute(pathname: string): "shop" | "crm" | "content" | null {
  const p = (pathname || "").toLowerCase();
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
    p.includes("/pages") ||
    p.includes("/pagex") ||
    p.includes("/website") ||
    p.includes("/links")
  ) {
    return "content";
  }
  return null;
}

/**
 * Resolves initial/default agent domain.
 * Priority:
 *   1. Active URL route context (Real-time route awareness)
 *   2. If Shop app installed -> "shop", else default -> "content"
 */
export function resolveDefaultDomain(installedApps?: string[] | null, pathname?: string): string {
  const path = pathname || (typeof window !== "undefined" ? window.location.pathname : "");
  const routeDomain = detectDomainFromRoute(path);
  if (routeDomain) {
    return routeDomain;
  }

  if (Array.isArray(installedApps) && (installedApps.includes("shop") || installedApps.includes("store"))) {
    return "shop";
  }

  return "content";
}


