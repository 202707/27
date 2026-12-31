// src/routes/dashboard/shop/customers/index.tsx
//
// Phase 3 & Phase 4C — Customer list + Add Customer + detail slide-out
//
// IPC: shop_list_customers, shop_create_customer, shop_get_customer_detail, shop_update_customer_preferences

import {
  component$,
  useSignal,
  useVisibleTask$,
  useComputed$,
  useStylesScoped$,
  $,
} from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { safeInvoke } from "~/lib/ipc";
import { useAppContext } from "~/lib/app-context";
import { getFallbackPublicSiteBase, resolvePublicSiteBase } from "~/lib/public-site-url";
import { buildSmsSendUrl, buildWhatsAppSendUrl, isTauriRuntime, openExternalUrl } from "~/lib/media-actions";
import { registerScrollUnpinListener } from "~/lib/table-sticky";
import { LuRefreshCw, LuCopy, LuCheck, LuBell, LuMessageSquare, LuX } from "@qwikest/icons/lucide";
import { WhatsAppIcon } from "~/components/shop/InvoicePrintModal";
import { CustomerDetailSlideOver, type CustomerBillingContext } from "~/components/shop/CustomerDetailSlideOver";
import type { CustomerBasic } from "~/components/shop/CustomerLookupSlideOver";

interface Customer extends CustomerBasic {
  credit_limit: number;
  credit_used: number;
  loyalty_pts: number;
  total_orders: number;
  total_spent: number;
  is_active: number;
  created_at: number;
  wallet_balance?: number;
  tags?: string;
  notes?: string;
  collect_taxes?: number;
  accepts_email_marketing?: number;
  accepts_sms_marketing?: number;
}

const inp = {
  width: "100%", height: "2.375rem", padding: "0 0.75rem",
  background: "var(--field-fill)", border: "1px solid var(--border)",
  borderRadius: "0.375rem", color: "var(--text-primary)",
  fontSize: "0.875rem", outline: "none", boxSizing: "border-box" as const,
};
const lbl = {
  display: "block", fontSize: "0.8125rem", fontWeight: "500" as const,
  color: "var(--text-secondary)", marginBottom: "0.375rem",
};

const STYLES = `
  @keyframes cust-spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  .cust-refresh-btn {
    height: 2.375rem;
    width: 2.375rem;
    padding: 0;
    border-radius: 0.375rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    color: var(--text-secondary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: all 0.15s ease;
    flex-shrink: 0;
    box-sizing: border-box;
  }
  .cust-refresh-btn:hover:not(:disabled) {
    background: var(--surface-3);
    color: var(--text-primary);
  }
  .cust-refresh-btn:disabled {
    opacity: 0.65;
    cursor: wait;
  }
  .cust-refresh-spinning {
    animation: cust-spin 0.75s linear infinite;
  }
  .cust-copy-link-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.5rem;
    height: 1.5rem;
    padding: 0;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: transparent;
    color: var(--text-secondary);
    cursor: pointer;
    flex-shrink: 0;
    transition: all 0.15s ease;
  }
  .cust-copy-link-btn:hover {
    background: var(--field-fill, var(--surface-2));
    color: var(--text-primary);
    border-color: var(--border);
  }
  .cust-copy-link-btn.copied {
    color: #10b981;
    border-color: rgba(16, 185, 129, 0.4);
    background: rgba(16, 185, 129, 0.1);
  }
  .cust-table-row {
    border-bottom: 1px solid var(--border);
    cursor: pointer;
    transition: background 120ms;
  }
  .cust-table-row:hover {
    background: var(--surface-3, rgba(255, 255, 255, 0.04));
  }
  .cust-table-row:hover .cust-sticky-actions {
    background: var(--surface-3, rgba(255, 255, 255, 0.04));
  }
  .cust-remind-btn {
    padding: 0.375rem 0.625rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    font-size: 0.75rem;
    font-weight: 500;
    color: var(--text-secondary);
    transition: all 0.15s ease;
  }
  .cust-remind-btn:hover {
    background: var(--field-fill, var(--surface-2));
    color: var(--text-primary);
    border-color: var(--border);
  }
  .cust-remind-btn.has-due {
    color: var(--text-primary);
  }
  .cust-remind-label {
    display: inline;
  }
  .cust-remind-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.48);
    backdrop-filter: blur(2px);
    z-index: 100000;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1rem;
  }
  .cust-remind-sheet {
    width: 100%;
    max-width: 420px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.875rem;
    padding: 1.125rem;
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.32);
    display: flex;
    flex-direction: column;
    gap: 0.875rem;
    box-sizing: border-box;
  }
  .cust-sheet-grabber {
    display: none;
  }
  .cust-sheet-option-btn {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.75rem 0.875rem;
    border-radius: 0.625rem;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-primary);
    cursor: pointer;
    text-align: left;
    transition: background 0.15s ease, border-color 0.15s ease;
    box-sizing: border-box;
  }
  .cust-sheet-option-btn:hover {
    background: var(--field-fill, var(--surface-2));
    border-color: var(--border);
  }
  .cust-sheet-copy-btn {
    width: 3rem;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 0.625rem;
    border: 1px solid var(--border);
    background: transparent;
    color: var(--text-secondary);
    cursor: pointer;
    padding: 0;
    transition: background 0.15s ease, color 0.15s ease;
    box-sizing: border-box;
  }
  .cust-sheet-copy-btn:hover {
    background: var(--field-fill, var(--surface-2));
    color: var(--text-primary);
    border-color: var(--border);
  }
  .cust-sheet-copy-btn.copied {
    color: #10b981;
  }
  .cust-sheet-cancel-btn {
    width: 100%;
    height: 2.5rem;
    margin-top: 0.125rem;
    border-radius: 0.625rem;
    border: 1px solid var(--border);
    background: var(--surface-3);
    color: var(--text-primary);
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s ease;
  }
  .cust-sheet-cancel-btn:hover {
    background: var(--field-fill, var(--surface-2));
    border-color: var(--border);
  }
  @keyframes custSheetSlideUp {
    from { transform: translateY(100%); }
    to { transform: translateY(0); }
  }
  .cust-toolbar {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 1.25rem;
    flex-wrap: nowrap;
  }
  .cust-search-wrap {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    max-width: 22rem;
  }
  .cust-add-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    border: none;
    border-radius: 0.375rem;
    padding: 0 0.875rem;
    height: 2.375rem;
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .cust-add-label-mobile {
    display: none;
  }
  .cust-mobile-col {
    display: none;
  }
  @media (max-width: 768px) {
    .cust-mobile-col {
      display: table-cell;
    }
    .cust-desktop-col {
      display: none;
    }
  }
  @media (max-width: 640px) {
    .cust-add-btn {
      padding: 0 0.65rem;
      font-size: 0.8125rem;
    }
    .cust-add-label-desktop {
      display: none;
    }
    .cust-add-label-mobile {
      display: inline;
    }
    .cust-remind-label {
      display: none;
    }
    .cust-remind-btn {
      padding: 0.375rem;
    }
    .cust-sticky-actions {
      position: sticky;
      right: 0;
      z-index: 2;
      background: var(--surface-2);
      box-shadow: inset 1px 0 0 var(--border);
      padding-left: 0.5rem !important;
      padding-right: 0.5rem !important;
    }
    thead .cust-sticky-actions {
      background: var(--surface-3);
      z-index: 3;
    }
    [data-cust-scroll="true"][data-scrolled="true"] .cust-sticky-actions,
    [data-cust-scroll="true"][data-scrolled="true"] thead .cust-sticky-actions {
      position: static !important;
      right: auto !important;
      box-shadow: none !important;
      background: transparent !important;
      padding-left: 0.5rem !important;
      padding-right: 0.75rem !important;
    }
    .cust-remind-backdrop {
      align-items: flex-end;
      padding: 0;
    }
    .cust-remind-sheet {
      max-width: 100%;
      border-radius: 1.125rem 1.125rem 0 0;
      border-left: none;
      border-right: none;
      border-bottom: none;
      padding: 0.625rem 1rem calc(1rem + env(safe-area-inset-bottom, 0px));
      animation: custSheetSlideUp 220ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    .cust-sheet-grabber {
      display: block;
      width: 2.25rem;
      height: 0.25rem;
      border-radius: 9999px;
      background: var(--border);
      margin: 0 auto 0.125rem;
    }
  }
`;

const fmtMoney = (n: number) =>
  `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function buildCustomerPortalUrl(c: Customer, resolvedBase: string): string {
  const cleanPhone = (c.phone || "").trim();
  const cleanEmail = (c.email || "").trim();
  const cleanBase = resolvedBase.replace(/\/+$/, "");
  if (!cleanPhone && !cleanEmail) {
    return `${cleanBase}/b2b/`;
  }
  const url = new URL(`${cleanBase}/b2b/`);
  url.searchParams.set("customers_id", c.id);
  if (cleanPhone) url.searchParams.set("phone", cleanPhone);
  if (cleanEmail) url.searchParams.set("email", cleanEmail);
  return url.toString();
}

function buildCustomerReminderMessage(opts: {
  customer: Customer;
  context: CustomerBillingContext | null;
  storeName: string;
  portalUrl: string;
}): string {
  const { customer, context, storeName, portalUrl } = opts;
  const outstanding = context?.outstanding_invoices || [];
  const openingPrior = context?.opening_prior_dues ?? 0;
  const totalDue = context?.credit_used ?? customer.credit_used ?? 0;

  const lines: string[] = [
    `Hello ${customer.name},`,
    `Payment reminder from ${storeName}:`,
    ``,
  ];

  const shown = outstanding.slice(0, 12);
  const mentionedInvoicesTotal = shown.reduce((sum, inv) => sum + (inv.grand_total || 0), 0);

  if (shown.length > 0) {
    lines.push(`Pending Invoices:`);
    for (const inv of shown) {
      lines.push(`• ${inv.doc_number}: Due ${fmtMoney(inv.amount_due)} (Total: ${fmtMoney(inv.grand_total)})`);
    }
    if (outstanding.length > shown.length) {
      lines.push(`• +${outstanding.length - shown.length} more pending invoice(s)`);
    }
  }

  if (openingPrior > 0.005) {
    lines.push(`Prior Dues: ${fmtMoney(openingPrior)}`);
  }

  if (shown.length > 0 || openingPrior > 0.005) {
    lines.push(``);
  }

  lines.push(`Total Dues: ${fmtMoney(totalDue)}`);
  lines.push(`Total Orders Value: ${fmtMoney(mentionedInvoicesTotal)}`);
  lines.push(``);
  lines.push(`View full details online:`);
  lines.push(portalUrl);

  return lines.join("\n");
}

async function copyPlainText(text: string): Promise<void> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  if (typeof document !== "undefined") {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
  }
}

const CustomerBalanceSummary = component$<{ customer: Customer }>(({ customer: c }) => (
  <>
    {c.wallet_balance && c.wallet_balance > 0 ? (
      <div style={{ fontWeight: "600", color: "#10b981" }}>Wallet: {fmtMoney(c.wallet_balance)}</div>
    ) : null}
    {c.credit_used > 0 && (
      <div style={{ fontSize: "0.725rem", color: "var(--error, #ef4444)", fontWeight: "600" }}>
        Prior Dues: {fmtMoney(c.credit_used)}
      </div>
    )}
    {c.credit_limit > 0 && (
      <div style={{ fontSize: "0.725rem", color: "var(--text-secondary)" }}>
        {c.credit_used > 0 ? (
          <>
            Limit: {fmtMoney(Math.max(0, c.credit_limit - c.credit_used))}
            <span style={{ textDecoration: "line-through", opacity: 0.6, marginLeft: "0.35rem" }}>
              {fmtMoney(c.credit_limit)}
            </span>
          </>
        ) : (
          <>Limit: {fmtMoney(c.credit_limit)}</>
        )}
      </div>
    )}
    {!c.wallet_balance && !c.credit_limit && !c.credit_used && (
      <div>{c.loyalty_pts.toFixed(0)} pts</div>
    )}
  </>
));

export default component$(() => {
  useStylesScoped$(STYLES);
  const appState      = useAppContext();
  const activeProfile = appState.profiles.value.find((p) => p.id === appState.activeProfileId.value);
  const siteBase      = useSignal<string>(getFallbackPublicSiteBase(activeProfile?.slug));
  const siteBaseReady = useSignal(false);
  const copiedCustId  = useSignal<string | null>(null);
  const custScrolled  = useSignal(false);
  const touchStartX   = useSignal<number | null>(null);
  const remindCust    = useSignal<Customer | null>(null);
  const remindCtx     = useSignal<CustomerBillingContext | null>(null);
  const remindStore   = useSignal<string>(activeProfile?.title || activeProfile?.slug || "Our Store");
  const remindLoading = useSignal(false);
  const copiedRemind  = useSignal(false);

  const customers     = useSignal<Customer[]>([]);
  const loading       = useSignal(true);
  const isRefreshing  = useSignal(false);
  const search        = useSignal("");
  const showAdd       = useSignal(false);
  const showDetail    = useSignal(false);        // controls CustomerDetailSlideOver open state
  const selectedCust  = useSignal<CustomerBasic | null>(null);
  const saving        = useSignal(false);
  const error         = useSignal<string | null>(null);

  // form fields
  const fname         = useSignal("");
  const fphone        = useSignal("");
  const femail        = useSignal("");
  const fgstin        = useSignal("");
  const fdl_no        = useSignal("");
  const fpan          = useSignal("");
  const fbilling_addr = useSignal("");
  const fcity         = useSignal("");
  const fstate        = useSignal("");
  const fpincode      = useSignal("");
  const flimit        = useSignal("0");
  const fpriorDues    = useSignal("0");
  const fstoreCredit  = useSignal("0");
  const fnotes        = useSignal("");
  const ftags         = useSignal("");
  const fpriceList    = useSignal("");
  const fcollectTaxes = useSignal(true);
  const femailMarketing = useSignal(false);
  const fsmsMarketing = useSignal(false);
  const priceLists    = useSignal<{ id: string; name: string; discount_pct: number }[]>([]);

  const load = $(async (silent = false) => {
    if (!silent) loading.value = true;
    try {
      const [custs, pls] = await Promise.all([
        safeInvoke<Customer[]>("shop_list_customers", {}, [], 15000),
        safeInvoke<{ id: string; name: string; discount_pct: number }[]>("shop_list_price_lists", {}, [], 10000),
      ]);
      customers.value = Array.isArray(custs) ? custs : [];
      priceLists.value = Array.isArray(pls) ? pls : [];
    } catch (e) {
      console.error("[Customers]", e);
    } finally {
      loading.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const slug = track(() => {
      const p = appState.profiles.value.find((item) => item.id === appState.activeProfileId.value);
      return p?.slug ?? "";
    });
    siteBase.value = await resolvePublicSiteBase(slug);
    siteBaseReady.value = true;
  });

  const ensureResolvedSiteBase = $(async () => {
    const activeProf = appState.profiles.value.find((item) => item.id === appState.activeProfileId.value);
    if (!siteBaseReady.value) {
      siteBase.value = await resolvePublicSiteBase(activeProf?.slug);
      siteBaseReady.value = true;
    }
    return siteBase.value || getFallbackPublicSiteBase(activeProf?.slug);
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => { await load(); });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    const off = registerScrollUnpinListener("data-cust-scroll", (scrolled) => {
      if (custScrolled.value !== scrolled) {
        custScrolled.value = scrolled;
      }
    });
    cleanup(off);
  }, { strategy: "document-ready" });

  const openRemindSheet = $(async (e: Event, c: Customer) => {
    e.stopPropagation();
    remindCust.value = c;
    remindCtx.value = null;
    copiedRemind.value = false;
    remindLoading.value = true;
    const activeProf = appState.profiles.value.find((item) => item.id === appState.activeProfileId.value);
    remindStore.value = activeProf?.title || activeProf?.slug || "Our Store";
    try {
      const [ctx, cfg] = await Promise.all([
        invoke<CustomerBillingContext>("shop_get_customer_billing_context", { customerId: c.id }).catch(() => null),
        invoke<any>("fin_get_tax_config", {}).catch(() => null),
      ]);
      remindCtx.value = ctx;
      if (cfg?.legal_name) {
        remindStore.value = String(cfg.legal_name);
      }
    } finally {
      remindLoading.value = false;
    }
  });

  const handleSendReminder = $(async (channel: "sms" | "whatsapp") => {
    const c = remindCust.value;
    if (!c) return;
    const phone = (remindCtx.value?.phone || c.phone || "").trim();
    const email = (remindCtx.value?.email || c.email || "").trim();
    if (!phone && !email) return;

    const resolvedBase = await ensureResolvedSiteBase();
    const mergedCust = { ...c, phone, email };
    const portalUrl = buildCustomerPortalUrl(mergedCust, resolvedBase);
    const text = buildCustomerReminderMessage({
      customer: mergedCust,
      context: remindCtx.value,
      storeName: remindStore.value,
      portalUrl,
    });
    const targetUrl = channel === "sms"
      ? buildSmsSendUrl(text, phone)
      : buildWhatsAppSendUrl(text, phone);

    remindCust.value = null;
    const opened = await openExternalUrl(targetUrl);
    if (opened) return;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: `Reminder for ${c.name}`, text });
        return;
      } catch { /* cancelled or unsupported */ }
    }

    if (typeof window !== "undefined" && !isTauriRuntime()) {
      if (channel === "sms") {
        window.location.href = targetUrl;
      } else {
        window.open(targetUrl, "_blank", "noopener,noreferrer");
      }
    }
  });

  const handleCopyRemindText = $(async () => {
    const c = remindCust.value;
    if (!c) return;
    const phone = (remindCtx.value?.phone || c.phone || "").trim();
    const email = (remindCtx.value?.email || c.email || "").trim();
    const resolvedBase = await ensureResolvedSiteBase();
    const mergedCust = { ...c, phone, email };
    const text = buildCustomerReminderMessage({
      customer: mergedCust,
      context: remindCtx.value,
      storeName: remindStore.value,
      portalUrl: buildCustomerPortalUrl(mergedCust, resolvedBase),
    });
    try {
      await copyPlainText(text);
      copiedRemind.value = true;
      setTimeout(() => {
        copiedRemind.value = false;
      }, 2000);
    } catch (err) {
      console.error("[Customers] Failed to copy reminder message:", err);
    }
  });

  const handleCopyB2BLink = $(async (e: Event, c: Customer) => {
    e.stopPropagation();
    const cleanPhone = (c.phone || "").trim();
    const cleanEmail = (c.email || "").trim();
    if (!cleanPhone && !cleanEmail) return;

    const resolvedBase = await ensureResolvedSiteBase();
    const linkText = buildCustomerPortalUrl(c, resolvedBase);

    try {
      await copyPlainText(linkText);
      copiedCustId.value = c.id;
      setTimeout(() => {
        if (copiedCustId.value === c.id) copiedCustId.value = null;
      }, 2000);
    } catch (err) {
      console.error("[Customers] Failed to copy B2B portal link:", err);
    }
  });

  const handleRefresh = $(async () => {
    if (isRefreshing.value) return;
    isRefreshing.value = true;
    const started = Date.now();
    try {
      await load(true);
      const elapsed = Date.now() - started;
      if (elapsed < 300) {
        await new Promise((r) => setTimeout(r, 300 - elapsed));
      }
    } finally {
      isRefreshing.value = false;
    }
  });

  const filtered = useComputed$(() => {
    const q = search.value.toLowerCase();
    if (!q) return customers.value;
    return customers.value.filter(c =>
      c.name.toLowerCase().includes(q) ||
      (c.phone ?? "").includes(q) ||
      (c.email ?? "").toLowerCase().includes(q) ||
      (c.gstin ?? "").toLowerCase().includes(q) ||
      (c.dl_no ?? "").toLowerCase().includes(q) ||
      (c.city ?? "").toLowerCase().includes(q) ||
      (c.pincode ?? "").includes(q) ||
      (c.tags ?? "").toLowerCase().includes(q)
    );
  });

  const openDetail = $((c: Customer) => {
    selectedCust.value = c;
    showDetail.value = true;
  });

  const handleAdd = $(async () => {
    if (!fname.value.trim()) { error.value = "Name / Firm Name is required"; return; }
    saving.value = true; error.value = null;
    try {
      const parsedTags = ftags.value.trim()
        ? JSON.stringify(ftags.value.split(",").map(t => t.trim()).filter(Boolean))
        : "[]";

      await invoke("shop_create_customer", {
        data: {
          name:         fname.value.trim(),
          phone:        fphone.value.trim() || null,
          email:        femail.value.trim() || null,
          gstin:        fgstin.value.trim() || null,
          dl_no:        fdl_no.value.trim() || null,
          pan:          fpan.value.trim() || null,
          billing_addr: fbilling_addr.value.trim() || null,
          city:         fcity.value.trim() || null,
          state:        fstate.value.trim() || null,
          pincode:      fpincode.value.trim() || null,
          credit_limit: parseFloat(flimit.value) || 0,
          credit_used: Math.max(0, parseFloat(fpriorDues.value) || 0),
          wallet_balance: parseFloat(fstoreCredit.value) || 0,
          price_list_id: fpriceList.value || null,
          notes:        fnotes.value.trim() || null,
          tags:         parsedTags,
          collect_taxes: fcollectTaxes.value ? 1 : 0,
          accepts_email_marketing: femailMarketing.value ? 1 : 0,
          accepts_sms_marketing: fsmsMarketing.value ? 1 : 0,
          addresses:    "[]",
        },
      });
      showAdd.value = false;
      fname.value = ""; fphone.value = ""; femail.value = "";
      fgstin.value = ""; fdl_no.value = ""; fpan.value = "";
      fbilling_addr.value = ""; fcity.value = ""; fstate.value = ""; fpincode.value = "";
      flimit.value = "0"; fpriorDues.value = "0"; fstoreCredit.value = "0"; fnotes.value = ""; ftags.value = ""; fpriceList.value = "";
      fcollectTaxes.value = true; femailMarketing.value = false; fsmsMarketing.value = false;
      await load();
    } catch (e) { error.value = String(e); }
    finally { saving.value = false; }
  });

  const thStyle = { padding: "0.625rem 0.875rem", textAlign: "left" as const, fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.75rem", textTransform: "uppercase" as const, letterSpacing: "0.04em", whiteSpace: "nowrap" as const };
  const balTdStyle = { padding: "0.625rem 0.875rem", color: "var(--text-secondary)", fontVariantNumeric: "tabular-nums", fontSize: "0.8125rem", whiteSpace: "nowrap" as const };

  return (
    <>
      {/* Header */}
      <div class="cust-toolbar">
        <div class="cust-search-wrap">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style={{ position: "absolute", left: "0.65rem", top: "50%", transform: "translateY(-50%)", color: "var(--text-secondary)", pointerEvents: "none" }}><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          <input type="search" placeholder="Search name, phone, GSTIN, tags, city…" value={search.value}
            onInput$={(e) => { search.value = (e.target as HTMLInputElement).value; }}
            style={{ ...inp, paddingLeft: "2rem" }} />
        </div>
        <button
          type="button"
          onClick$={handleRefresh}
          disabled={isRefreshing.value}
          class="cust-refresh-btn"
          title="Refresh customers"
          aria-label="Refresh customers"
        >
          <LuRefreshCw
            style={{ width: "0.9375rem", height: "0.9375rem" }}
            class={isRefreshing.value ? "cust-refresh-spinning" : ""}
          />
        </button>
        <button
          type="button"
          class="cust-add-btn"
          onClick$={() => { showAdd.value = !showAdd.value; error.value = null; }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          <span class="cust-add-label-desktop">Add Customer</span>
          <span class="cust-add-label-mobile">Customer</span>
        </button>
      </div>

      {/* Add form */}
      {showAdd.value && (
        <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.5rem", padding: "1.25rem", marginBottom: "1.25rem" }}>
          <div style={{ fontWeight: "600", marginBottom: "1rem", color: "var(--text-primary)" }}>New Customer / Firm</div>
          {error.value && (
            <div style={{ padding: "0.5rem 0.75rem", background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)", borderRadius: "0.375rem", color: "var(--error)", fontSize: "0.8125rem", marginBottom: "1rem" }}>{error.value}</div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "0.75rem", marginBottom: "0.75rem" }}>
            <div>
              <label style={lbl}>Name / Firm Name *</label>
              <input type="text" value={fname.value} onInput$={(e) => { fname.value = (e.target as HTMLInputElement).value; }} placeholder="e.g. M/S VISHAL ENTERPRISES" style={inp} />
            </div>
            <div>
              <label style={lbl}>Phone</label>
              <input type="tel" value={fphone.value} onInput$={(e) => { fphone.value = (e.target as HTMLInputElement).value; }} placeholder="9876543210" style={inp} />
            </div>
            <div>
              <label style={lbl}>Email</label>
              <input type="email" value={femail.value} onInput$={(e) => { femail.value = (e.target as HTMLInputElement).value; }} placeholder="customer@email.com" style={inp} />
            </div>
            <div>
              <label style={lbl}>GSTIN</label>
              <input type="text" value={fgstin.value} onInput$={(e) => { fgstin.value = (e.target as HTMLInputElement).value; }} placeholder="10ECBPK4595M1ZE" style={inp} />
            </div>
            <div>
              <label style={lbl}>Drug License No. (DL No.)</label>
              <input type="text" value={fdl_no.value} onInput$={(e) => { fdl_no.value = (e.target as HTMLInputElement).value; }} placeholder="BR-PAT139474/139475" style={inp} />
            </div>
            <div>
              <label style={lbl}>PAN No.</label>
              <input type="text" value={fpan.value} onInput$={(e) => { fpan.value = (e.target as HTMLInputElement).value; }} placeholder="AAAAA0000A" style={inp} />
            </div>
            <div>
              <label style={lbl}>Billing Address</label>
              <input type="text" value={fbilling_addr.value} onInput$={(e) => { fbilling_addr.value = (e.target as HTMLInputElement).value; }} placeholder="RC PLACE G.M ROAD" style={inp} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.5rem" }}>
              <div>
                <label style={lbl}>City</label>
                <input type="text" value={fcity.value} onInput$={(e) => { fcity.value = (e.target as HTMLInputElement).value; }} placeholder="PATNA" style={inp} />
              </div>
              <div>
                <label style={lbl}>State</label>
                <input type="text" value={fstate.value} onInput$={(e) => { fstate.value = (e.target as HTMLInputElement).value; }} placeholder="BIHAR" style={inp} />
              </div>
              <div>
                <label style={lbl}>PIN / ZIP Code</label>
                <input type="text" value={fpincode.value} onInput$={(e) => { fpincode.value = (e.target as HTMLInputElement).value; }} placeholder="800004" style={inp} />
              </div>
            </div>
            <div>
              <label style={lbl}>Credit Limit (₹)</label>
              <input type="number" min="0" value={flimit.value} onInput$={(e) => { flimit.value = (e.target as HTMLInputElement).value; }} placeholder="0" style={inp} />
            </div>
            <div>
              <label style={lbl}>Prior Dues (₹)</label>
              <input type="number" min="0" step="0.01" value={fpriorDues.value} onInput$={(e) => { fpriorDues.value = (e.target as HTMLInputElement).value; }} placeholder="0" style={inp} />
            </div>
            <div>
              <label style={lbl}>Store Credit / Wallet (₹)</label>
              <input type="number" min="0" value={fstoreCredit.value} onInput$={(e) => { fstoreCredit.value = (e.target as HTMLInputElement).value; }} placeholder="0" style={inp} />
            </div>
            <div>
              <label style={lbl}>Tags (comma separated)</label>
              <input type="text" value={ftags.value} onInput$={(e) => { ftags.value = (e.target as HTMLInputElement).value; }} placeholder="VIP, Wholesale, Retail" style={inp} />
            </div>
            <div>
              <label style={lbl}>Notes</label>
              <input type="text" value={fnotes.value} onInput$={(e) => { fnotes.value = (e.target as HTMLInputElement).value; }} placeholder="Customer preferences or delivery notes…" style={inp} />
            </div>
            <div>
              <label style={lbl}>Pricing Tier / Price List</label>
              <select
                value={fpriceList.value}
                onChange$={(e) => { fpriceList.value = (e.target as HTMLSelectElement).value; }}
                style={{ ...inp, cursor: "pointer" }}
              >
                <option value="">Standard Base Pricing (Default)</option>
                {priceLists.value.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {`${pl.name}${pl.discount_pct > 0 ? ` (${pl.discount_pct}% off)` : ""}`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Preferences checkboxes */}
          <div style={{ display: "flex", gap: "1.5rem", margin: "1rem 0", flexWrap: "wrap" }}>
            <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.8125rem", color: "var(--text-primary)", cursor: "pointer" }}>
              <input type="checkbox" checked={fcollectTaxes.value} onChange$={(e) => { fcollectTaxes.value = (e.target as HTMLInputElement).checked; }} style={{ accentColor: "var(--accent)" }} />
              Collect Taxes (Uncheck for tax-exempt)
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.8125rem", color: "var(--text-primary)", cursor: "pointer" }}>
              <input type="checkbox" checked={femailMarketing.value} onChange$={(e) => { femailMarketing.value = (e.target as HTMLInputElement).checked; }} style={{ accentColor: "var(--accent)" }} />
              Email Marketing Opt-in
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.8125rem", color: "var(--text-primary)", cursor: "pointer" }}>
              <input type="checkbox" checked={fsmsMarketing.value} onChange$={(e) => { fsmsMarketing.value = (e.target as HTMLInputElement).checked; }} style={{ accentColor: "var(--accent)" }} />
              SMS Marketing Opt-in
            </label>
          </div>

          <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
            <button type="button" onClick$={() => { showAdd.value = false; error.value = null; }}
              style={{ padding: "0 1rem", height: "2.25rem", background: "transparent", border: "1px solid var(--border)", borderRadius: "0.375rem", color: "var(--text-secondary)", cursor: "pointer", fontSize: "0.875rem" }}>
              Cancel
            </button>
            <button type="button" disabled={saving.value} onClick$={handleAdd}
              style={{ padding: "0 1.25rem", height: "2.25rem", background: saving.value ? "var(--muted)" : "var(--button-primary-bg)", color: "var(--button-primary-text)", border: "none", borderRadius: "0.375rem", fontSize: "0.875rem", fontWeight: "600", cursor: saving.value ? "not-allowed" : "pointer" }}>
              {saving.value ? "Saving…" : "Save Customer"}
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      {loading.value ? (
        <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-secondary)" }}>Loading customers…</div>
      ) : filtered.value.length === 0 ? (
        <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-secondary)", background: "var(--surface-2)", borderRadius: "0.5rem", border: "1px solid var(--border)" }}>
          {search.value ? "No customers match your search." : "No customers added yet."}
        </div>
      ) : (
        <div
          data-cust-scroll="true"
          data-scrolled={custScrolled.value ? "true" : "false"}
          onTouchStart$={(e) => {
            touchStartX.value = e.touches[0]?.clientX ?? null;
          }}
          onTouchMove$={(e, el) => {
            const x = e.touches[0]?.clientX;
            const movedLeft = touchStartX.value !== null && x !== undefined && touchStartX.value - x > 2;
            if (el.scrollLeft > 1 || movedLeft) {
              el.setAttribute("data-scrolled", "true");
              if (!custScrolled.value) custScrolled.value = true;
            }
          }}
          onTouchEnd$={(_, el) => {
            touchStartX.value = null;
            setTimeout(() => {
              const scrolled = el.scrollLeft > 1;
              el.setAttribute("data-scrolled", scrolled ? "true" : "false");
              custScrolled.value = scrolled;
            }, 120);
          }}
          onWheel$={(e, el) => {
            if (Math.abs(e.deltaX) > 1 || el.scrollLeft > 1) {
              const scrolled = el.scrollLeft + e.deltaX > 1;
              el.setAttribute("data-scrolled", scrolled ? "true" : "false");
              if (custScrolled.value !== scrolled) custScrolled.value = scrolled;
            }
          }}
          style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.5rem", overflowX: "auto", WebkitOverflowScrolling: "touch" }}
        >
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
            <thead>
              <tr style={{ background: "var(--surface-3)", borderBottom: "1px solid var(--border)" }}>
                <th style={thStyle}>Name / Firm</th>
                <th class="cust-mobile-col" style={thStyle}>Wallet (Credit) / Limit</th>
                <th style={thStyle}>Phone / Contact</th>
                <th style={thStyle}>GSTIN / DL No</th>
                <th style={thStyle}>Location</th>
                <th style={thStyle}>Orders</th>
                <th style={thStyle}>Total Spent</th>
                <th class="cust-desktop-col" style={thStyle}>Wallet (Credit) / Limit</th>
                <th class={!custScrolled.value ? "cust-sticky-actions" : undefined} style={{ ...thStyle, textAlign: "right" }} />
              </tr>
            </thead>
            <tbody>
              {filtered.value.map(c => {
                let parsedTags: string[] = [];
                try {
                  if (c.tags) {
                    const t = JSON.parse(c.tags);
                    if (Array.isArray(t)) parsedTags = t;
                  }
                } catch {
                  if (c.tags) parsedTags = c.tags.split(",").map(t => t.trim()).filter(Boolean);
                }

                const matchedPl = c.price_list_id ? priceLists.value.find(p => p.id === c.price_list_id) : null;

                return (
                  <tr key={c.id}
                    class="cust-table-row"
                    onClick$={$((e: MouseEvent) => {
                      if ((e.target as HTMLElement | null)?.closest?.("button, a, [data-stop-row-click]")) {
                        return;
                      }
                      openDetail(c);
                    })}>
                    <td style={{ padding: "0.625rem 0.875rem", fontWeight: "500", color: "var(--text-primary)", whiteSpace: "nowrap" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                        <span>{c.name}</span>
                        {((c.phone || "").trim() || (c.email || "").trim()) && (
                          <button
                            type="button"
                            class={["cust-copy-link-btn", copiedCustId.value === c.id ? "copied" : ""].join(" ")}
                            title={copiedCustId.value === c.id ? "B2B portal link copied!" : "Copy B2B portal link"}
                            aria-label="Copy B2B portal link"
                            onClick$={(e) => handleCopyB2BLink(e, c)}
                          >
                            {copiedCustId.value === c.id ? (
                              <LuCheck style={{ width: "0.8125rem", height: "0.8125rem" }} />
                            ) : (
                              <LuCopy style={{ width: "0.8125rem", height: "0.8125rem" }} />
                            )}
                          </button>
                        )}
                        {matchedPl && (
                          <span style={{ fontSize: "0.6875rem", background: "rgba(16, 185, 129, 0.1)", border: "1px solid rgba(16, 185, 129, 0.25)", color: "#10b981", borderRadius: "0.25rem", padding: "0.08rem 0.35rem", fontWeight: "600" }}>
                            {matchedPl.name} {matchedPl.discount_pct > 0 ? `(${matchedPl.discount_pct}% off)` : ""}
                          </span>
                        )}
                      </div>
                      {parsedTags.length > 0 && (
                        <div style={{ display: "flex", gap: "0.25rem", flexWrap: "wrap", marginTop: "0.2rem" }}>
                          {parsedTags.map(tag => (
                            <span key={tag} style={{ fontSize: "0.6875rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.25rem", padding: "0.1rem 0.35rem", color: "var(--text-secondary)" }}>{tag}</span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td class="cust-mobile-col" style={balTdStyle}>
                      <CustomerBalanceSummary customer={c} />
                    </td>
                    <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                      <div>{c.phone || "—"}</div>
                      {c.email && <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.15rem" }}>{c.email}</div>}
                    </td>
                    <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)", fontSize: "0.8125rem", fontFamily: "monospace", whiteSpace: "nowrap" }}>
                      {c.gstin && <div>GST: {c.gstin}</div>}
                      {c.dl_no && <div>DL: {c.dl_no}</div>}
                      {!c.gstin && !c.dl_no && <span>—</span>}
                    </td>
                    <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)", fontSize: "0.8125rem", whiteSpace: "nowrap" }}>
                      {c.city || c.state ? `${c.city ?? ""}${c.state ? `, ${c.state}` : ""}${c.pincode ? ` - ${c.pincode}` : ""}` : (c.pincode ?? "—")}
                    </td>
                    <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{c.total_orders}</td>
                    <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums", fontWeight: "500", whiteSpace: "nowrap" }}>{fmtMoney(c.total_spent)}</td>
                    <td class="cust-desktop-col" style={balTdStyle}>
                      <CustomerBalanceSummary customer={c} />
                    </td>
                    <td
                      data-stop-row-click="true"
                      class={!custScrolled.value ? "cust-sticky-actions" : undefined}
                      style={{ padding: "0.625rem 0.5rem", paddingRight: "0.875rem", textAlign: "right", whiteSpace: "nowrap" }}
                    >
                      <button
                        type="button"
                        class={["cust-remind-btn", c.credit_used > 0 ? "has-due" : ""].join(" ")}
                        title="Send payment reminder (SMS or WhatsApp)"
                        aria-label="Send payment reminder"
                        onClick$={(e) => openRemindSheet(e, c)}
                      >
                        <LuBell style={{ width: "0.9375rem", height: "0.9375rem" }} />
                        <span class="cust-remind-label">Remind</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Remind Action Sheet / Modal (Bottom Sheet on Mobile matching iOS) */}
      {remindCust.value && (() => {
        const c = remindCust.value!;
        const phone = (remindCtx.value?.phone || c.phone || "").trim();
        const email = (remindCtx.value?.email || c.email || "").trim();
        const hasContact = Boolean(phone || email);
        const activeProf = appState.profiles.value.find((item) => item.id === appState.activeProfileId.value);
        const resolvedBase = siteBase.value || getFallbackPublicSiteBase(activeProf?.slug);
        const mergedCust = { ...c, phone, email };
        const previewText = buildCustomerReminderMessage({
          customer: mergedCust,
          context: remindCtx.value,
          storeName: remindStore.value,
          portalUrl: buildCustomerPortalUrl(mergedCust, resolvedBase),
        });
        const dueAmt = remindCtx.value?.credit_used ?? c.credit_used ?? 0;

        return (
          <div
            class="cust-remind-backdrop"
            onClick$={() => { remindCust.value = null; }}
          >
            <div
              class="cust-remind-sheet"
              onClick$={(e) => e.stopPropagation()}
            >
              <div class="cust-sheet-grabber" />
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "0.75rem" }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: "0.9375rem", fontWeight: "700", color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    Remind {c.name}
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.15rem" }}>
                    {phone
                      ? `Recipient: ${phone}`
                      : email
                        ? `Email: ${email} · search contact in app`
                        : "Phone or email required"}
                    {dueAmt > 0.005 ? ` · Due ${fmtMoney(dueAmt)}` : ""}
                  </div>
                </div>
                <button
                  type="button"
                  onClick$={() => { remindCust.value = null; }}
                  aria-label="Close"
                  style={{
                    background: "transparent",
                    border: "1px solid var(--border)",
                    borderRadius: "0.375rem",
                    color: "var(--text-secondary)",
                    width: "1.75rem",
                    height: "1.75rem",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    flexShrink: 0,
                  }}
                >
                  <LuX style={{ width: "0.9375rem", height: "0.9375rem" }} />
                </button>
              </div>

              {remindLoading.value ? (
                <div
                  style={{
                    background: "var(--surface-1)",
                    border: "1px solid var(--border)",
                    borderRadius: "0.5rem",
                    padding: "0.875rem",
                    fontSize: "0.8125rem",
                    color: "var(--text-secondary)",
                    textAlign: "center",
                  }}
                >
                  Loading pending invoices &amp; totals…
                </div>
              ) : !hasContact ? (
                <>
                  <div
                    style={{
                      background: "rgba(245, 158, 11, 0.1)",
                      border: "1px solid rgba(245, 158, 11, 0.3)",
                      borderRadius: "0.5rem",
                      padding: "0.75rem 0.875rem",
                      fontSize: "0.8125rem",
                      lineHeight: 1.45,
                      color: "var(--text-primary)",
                    }}
                  >
                    First add customer phone or email before sending a reminder. At least one contact detail is required to share reminders and web portal access.
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                    <button
                      type="button"
                      class="cust-sheet-option-btn"
                      style={{ justifyContent: "center", fontWeight: "600", fontSize: "0.875rem" }}
                      onClick$={() => {
                        remindCust.value = null;
                        openDetail(c);
                      }}
                    >
                      Add Phone or Email
                    </button>
                    <button
                      type="button"
                      class="cust-sheet-cancel-btn"
                      onClick$={() => { remindCust.value = null; }}
                    >
                      Cancel
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div
                    style={{
                      background: "var(--surface-1)",
                      border: "1px solid var(--border)",
                      borderRadius: "0.5rem",
                      padding: "0.625rem 0.75rem",
                      fontSize: "0.75rem",
                      lineHeight: 1.45,
                      color: "var(--text-secondary)",
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                      maxHeight: "10rem",
                      overflowY: "auto",
                    }}
                  >
                    {previewText}
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                    <button
                      type="button"
                      class="cust-sheet-option-btn"
                      onClick$={() => handleSendReminder("sms")}
                    >
                      <span
                        style={{
                          width: "2.25rem",
                          height: "2.25rem",
                          borderRadius: "0.5rem",
                          background: "rgba(59, 130, 246, 0.14)",
                          color: "#3b82f6",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <LuMessageSquare style={{ width: "1.125rem", height: "1.125rem" }} />
                      </span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: "0.875rem", fontWeight: "600", color: "var(--text-primary)" }}>
                          Send via SMS
                        </div>
                        <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.1rem" }}>
                          {phone ? `Open Messages for ${phone}` : "Open Messages to search contact"}
                        </div>
                      </div>
                    </button>

                    <div style={{ display: "flex", alignItems: "stretch", gap: "0.5rem" }}>
                      <button
                        type="button"
                        class="cust-sheet-option-btn"
                        style={{ flex: 1, minWidth: 0 }}
                        onClick$={() => handleSendReminder("whatsapp")}
                      >
                        <span
                          style={{
                            width: "2.25rem",
                            height: "2.25rem",
                            borderRadius: "0.5rem",
                            background: "rgba(37, 211, 102, 0.14)",
                            color: "#25D366",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          <WhatsAppIcon style={{ width: "1.125rem", height: "1.125rem" }} />
                        </span>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontSize: "0.875rem", fontWeight: "600", color: "var(--text-primary)" }}>
                            Send via WhatsApp
                          </div>
                          <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.1rem" }}>
                            {phone ? `Open WhatsApp chat for ${phone}` : "Open WhatsApp to search contact"}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        class={["cust-sheet-copy-btn", copiedRemind.value ? "copied" : ""].join(" ")}
                        onClick$={handleCopyRemindText}
                        title={copiedRemind.value ? "Reminder message copied!" : "Copy reminder message"}
                        aria-label="Copy reminder message"
                      >
                        {copiedRemind.value ? (
                          <LuCheck style={{ width: "1.0625rem", height: "1.0625rem" }} />
                        ) : (
                          <LuCopy style={{ width: "1.0625rem", height: "1.0625rem" }} />
                        )}
                      </button>
                    </div>

                    <button
                      type="button"
                      class="cust-sheet-cancel-btn"
                      onClick$={() => { remindCust.value = null; }}
                    >
                      Cancel
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })()}

      {/* Customer Detail Drawer */}
      <CustomerDetailSlideOver
        open={showDetail}
        customer={selectedCust}
        onCustomerUpdated$={$(async () => {
          await load();
        })}
      />
    </>
  );
});
