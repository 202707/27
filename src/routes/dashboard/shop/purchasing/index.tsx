// src/routes/dashboard/shop/purchasing/index.tsx
//
// PO Desk Phase 2 — Purchasing Workspace styled identically to Shop Inventory (inventory/index.tsx).
// Tabs: Purchase Orders | Receipts | Vendor Bills | AP Aging

import {
  component$,
  useSignal,
  useComputed$,
  useVisibleTask$,
  useContext,
  useStylesScoped$,
  $,
} from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { AppContext } from "~/lib/app-context";
import { SlideOver } from "~/components/SlideOver";
import { ThemedNumberInput } from "~/components/shop/ThemedNumberInput";
import { InvoicePrintModal } from "~/components/shop/InvoicePrintModal";
import type { InvoiceDetail } from "~/components/shop/InvoiceDetailSlideOver";
import {
  shopListPurchaseOrders,
  shopGetPurchaseOrder,
  shopCreatePurchaseOrder,
  shopSubmitPurchaseOrder,
  shopApprovePurchaseOrder,
  shopSendPurchaseOrder,
  shopCancelPurchaseOrder,
  shopReceiveAgainstPo,
  shopListVendorBills,
  shopGetVendorBill,
  shopCreateVendorBill,
  shopMatchVendorBill,
  shopPostVendorBill,
  shopGetApAging,
  shopVoidDocument,
} from "~/lib/ipc";
import type {
  PurchaseDocHeader,
  PurchaseDocDetail,
  VendorBillMatchReport,
  ApAgingReport,
} from "~/lib/types";
import { fmtDate, fmtMoney } from "~/lib/fin-format";
import {
  LuPlus,
  LuRefreshCw,
  LuCheckCircle2,
  LuAlertTriangle,
  LuSend,
  LuPackageCheck,
  LuFileText,
  LuTrash2,
  LuPrinter,
  LuSearch,
  LuChevronDown,
} from "@qwikest/icons/lucide";

interface VendorOpt { id: string; name: string; email?: string | null; }
interface ItemOpt { id: string; name: string; sku?: string | null; cost_price?: number; }
interface AccountOpt { id: string; name: string; account_code?: string | null; account_type: string; }
interface ReceiptSummary {
  id: string;
  doc_number: string;
  ref_number?: string | null;
  doc_date: number;
  vendor_bill_date?: number | null;
  status: string;
  vendor_name?: string | null;
  grand_total: number;
  amount_due?: number;
}

const purchasingCache: {
  profileId: string;
  pos: PurchaseDocHeader[];
  bills: PurchaseDocHeader[];
  receipts: ReceiptSummary[];
  aging: ApAgingReport | null;
} = { profileId: "", pos: [], bills: [], receipts: [], aging: null };

const CHIP_TONES = {
  green: { bg: "rgba(16,185,129,0.12)", text: "#10b981", border: "rgba(16,185,129,0.3)" },
  amber: { bg: "rgba(245,158,11,0.12)", text: "#f59e0b", border: "rgba(245,158,11,0.3)" },
  red:   { bg: "rgba(239,68,68,0.12)",  text: "#ef4444", border: "rgba(239,68,68,0.3)" },
  blue:  { bg: "rgba(59,130,246,0.12)", text: "#3b82f6", border: "rgba(59,130,246,0.3)" },
  slate: { bg: "rgba(100,116,139,0.12)", text: "var(--text-secondary)", border: "var(--border)" },
} as const;

const statusTone = (status: string): keyof typeof CHIP_TONES => {
  if (["received", "matched", "posted", "paid", "confirmed"].includes(status)) return "green";
  if (["pending_approval", "partial"].includes(status)) return "amber";
  if (["exception", "void", "cancelled"].includes(status)) return "red";
  if (["open"].includes(status)) return "blue";
  return "slate";
};

const chipStyle = (tone: keyof typeof CHIP_TONES) => {
  const c = CHIP_TONES[tone];
  return {
    display: "inline-block",
    padding: "0.15rem 0.6rem",
    borderRadius: "9999px",
    fontSize: "0.75rem",
    fontWeight: 600,
    background: c.bg,
    color: c.text,
    border: `1px solid ${c.border}`,
    whiteSpace: "nowrap" as const,
    textTransform: "capitalize" as const,
  };
};

const safeCall = async <T,>(cmd: string, args: Record<string, unknown>, fallback: T): Promise<T> => {
  try {
    return await Promise.race([
      invoke<T>(cmd, args),
      new Promise<T>((_, rej) => setTimeout(() => rej(new Error("timeout")), 2500)),
    ]);
  } catch {
    return fallback;
  }
};

const STYLES = `
  .inv-stats-wrapper { width: 100%; display: flex; flex-direction: column; gap: 0.5rem; margin-bottom: 1rem; box-sizing: border-box; }
  .inv-stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(135px, 1fr)); gap: 0.75rem; width: 100%; box-sizing: border-box; align-items: stretch; }
  .inv-stat-card { background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; padding: 0.75rem 1rem; display: flex; flex-direction: column; justify-content: space-between; box-sizing: border-box; transition: all 0.15s ease; }
  .inv-stat-card.clickable { cursor: pointer; }
  .inv-stat-card.clickable:hover { border-color: var(--accent, #3b82f6); background: var(--surface-3); transform: translateY(-1px); }
  .inv-stat-card.warn { border-color: rgba(239,68,68,0.35); }
  .inv-toolbar { display: flex; align-items: center; gap: 0.625rem; margin-bottom: 1rem; flex-wrap: wrap; }
  .pb-toolbar-filters { display: flex; align-items: center; gap: 0.375rem; flex: 1 1 auto; min-width: 0; }
  .pb-filter-search { position: relative; width: 14rem; min-width: 10rem; flex-shrink: 1; }
  .pb-filter-input { width: 100%; height: 2rem; padding: 0 0.6rem 0 1.85rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; color: var(--text-primary); font-size: 0.75rem; outline: none; box-sizing: border-box; }
  .pb-filter-input:focus { border-color: var(--accent, #3b82f6); }
  .inv-toggle { display: flex; background: var(--surface-3); padding: 2px; border-radius: 0.5rem; height: 32px; box-sizing: border-box; align-items: center; overflow-x: auto; }
  .inv-tab { padding: 0 0.8rem; border-radius: 0.375rem; font-size: 0.8125rem; font-weight: 500; display: flex; align-items: center; gap: 0.375rem; height: 100%; border: none; cursor: pointer; white-space: nowrap; transition: background 0.15s, color 0.15s; }
  .inv-tab.active { background: var(--surface-2); color: var(--text-primary); box-shadow: 0 1px 3px rgba(0,0,0,0.12); }
  .inv-tab.inactive { background: transparent; color: var(--text-secondary); }
  .inv-tab.inactive:hover { color: var(--text-primary); }
  .inv-badge { background: var(--button-primary-bg, var(--accent)); color: var(--button-primary-text); border-radius: 0.9rem; padding: 0 0.35rem; font-size: 0.65rem; font-weight: 700; min-width: 1rem; text-align: center; line-height: 1.4; }
  .inv-actions { display: flex; align-items: center; gap: 0.5rem; }
  .inv-btn { display: inline-flex; align-items: center; justify-content: center; gap: 0.4rem; height: 2.25rem; padding: 0 0.875rem; border-radius: 0.375rem; font-size: 0.875rem; cursor: pointer; box-sizing: border-box; white-space: nowrap; transition: all 0.15s ease; }
  .inv-btn-primary { background: var(--button-primary-bg); color: var(--button-primary-text); border: none; font-weight: 600; }
  .inv-btn-secondary { background: var(--surface-2); color: var(--text-secondary); border: 1px solid var(--border); font-weight: 500; }
  .inv-btn-secondary:hover:not(:disabled) { background: var(--surface-3); color: var(--text-primary); }
  .inv-btn-danger { background: rgba(239,68,68,0.1); color: #ef4444; border: 1px solid rgba(239,68,68,0.3); font-weight: 500; }
  .inv-btn:disabled { opacity: 0.55; cursor: not-allowed; }
  @keyframes pb-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
  .pb-refresh-btn { height: 2.25rem; width: 2.25rem; padding: 0; border-radius: 0.375rem; background: var(--surface-2); border: 1px solid var(--border); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
  .pb-refresh-btn:hover:not(:disabled) { background: var(--surface-3); color: var(--text-primary); }
  .pb-refresh-spinning { animation: pb-spin 0.75s linear infinite; }
  .inv-table-card { background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; overflow: hidden; }
  .inv-table-wrap { width: 100%; overflow-x: auto; }
  .inv-table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
  .inv-table thead tr { background: var(--surface-3); border-bottom: 1px solid var(--border); }
  .inv-table th { padding: 0.625rem 0.75rem; text-align: left; font-weight: 600; color: var(--text-secondary); font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; white-space: nowrap; }
  .inv-table td { padding: 0.625rem 0.75rem; border-bottom: 1px solid var(--border); color: var(--text-primary); vertical-align: middle; }
  .inv-table tbody tr:last-child td { border-bottom: none; }
  .inv-table-row { cursor: pointer; transition: background 0.12s; }
  .inv-table-row:hover { background: var(--surface-3); }
  .po-pager { display: flex; justify-content: flex-end; gap: 0.5rem; align-items: center; padding: 0.625rem 0.75rem; border-top: 1px solid var(--border); font-size: 0.75rem; color: var(--text-secondary); background: var(--surface-2); }
  .inv-empty { padding: 2.5rem 1rem; text-align: center; color: var(--text-secondary); font-size: 0.875rem; }
  .po-err { margin-bottom: 0.75rem; padding: 0.625rem 0.875rem; border-radius: 0.5rem; background: rgba(239,68,68,0.12); color: #ef4444; font-size: 0.8125rem; border: 1px solid rgba(239,68,68,0.3); font-weight: 500; }
  .po-ok { margin-bottom: 0.75rem; padding: 0.625rem 0.875rem; border-radius: 0.5rem; background: rgba(16,185,129,0.12); color: #10b981; font-size: 0.8125rem; border: 1px solid rgba(16,185,129,0.3); font-weight: 500; }
  .po-inp { width: 100%; height: 2.125rem; padding: 0 0.6rem; background: var(--field-fill); border: 1px solid var(--border); border-radius: 0.5rem; color: var(--text-primary); font-size: 0.8125rem; box-sizing: border-box; font-family: inherit; }
  .po-inp:focus { outline: none; border-color: var(--accent, #3b82f6); }
  .pb-filter-btn { position: relative; display: inline-flex; flex-direction: row; align-items: center; justify-content: space-between; flex-wrap: nowrap; width: 100%; height: 2.125rem; padding: 0 0.6rem; border-radius: 0.5rem; font-size: 0.8125rem; font-weight: 500; cursor: pointer; box-sizing: border-box; white-space: nowrap; transition: all 0.15s ease; background: var(--field-fill); color: var(--text-primary); border: 1px solid var(--border); gap: 0.35rem; min-width: 0; overflow: hidden; }
  .pb-filter-btn:hover { border-color: var(--border-hover, var(--accent, #3b82f6)); }
  .pb-filter-btn.muted { color: var(--text-secondary); }
  .pb-filter-btn-label { display: inline-block; font-size: 0.8125rem; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; line-height: 1.2; }
  .pb-filter-chevron { margin-left: 0.15rem; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; color: var(--text-secondary); line-height: 1; }
  .pb-filter-overlay-select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; z-index: 2; }
  .po-lbl { display: block; font-size: 0.75rem; font-weight: 600; color: var(--text-secondary); margin-bottom: 0.25rem; }
  .po-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; margin-bottom: 0.75rem; }
  @media (max-width: 768px) {
    .inv-stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .po-row { grid-template-columns: 1fr; }
  }
  @media (max-width: 640px) {
    .inv-toolbar { flex-direction: column; align-items: stretch; }
    .inv-toggle { width: 100%; }
    .inv-tab { flex: 1 1 0; justify-content: center; font-size: 0.75rem; padding: 0 0.3rem; }
    .inv-actions { width: 100%; }
    .inv-actions > .inv-btn { flex: 1; font-size: 0.78125rem; padding: 0 0.4rem; }
  }
`;

export default component$(() => {
  useStylesScoped$(STYLES);

  const ctx = useContext(AppContext);
  const tab = useSignal<"pos" | "receipts" | "bills" | "aging">("pos");
  const search = useSignal("");
  const loading = useSignal(false);
  const busy = useSignal(false);
  const errMsg = useSignal("");
  const okMsg = useSignal("");

  const pos = useSignal<PurchaseDocHeader[]>([]);
  const receipts = useSignal<ReceiptSummary[]>([]);
  const bills = useSignal<PurchaseDocHeader[]>([]);
  const aging = useSignal<ApAgingReport | null>(null);
  const pageOffset = useSignal(0);

  const vendors = useSignal<VendorOpt[]>([]);
  const items = useSignal<ItemOpt[]>([]);
  const expenseAccounts = useSignal<AccountOpt[]>([]);

  const showPoCreate = useSignal(false);
  const showPoDetail = useSignal(false);
  const selectedPo = useSignal<PurchaseDocDetail | null>(null);
  const showReceive = useSignal(false);
  const showPrintModal = useSignal(false);
  const printDoc = useSignal<InvoiceDetail | null>(null);
  const receiveQtys = useSignal<Record<string, string>>({});
  const receiveRef = useSignal("");

  const showBillCreate = useSignal(false);
  const showBillDetail = useSignal(false);
  const selectedBill = useSignal<PurchaseDocDetail | null>(null);
  const matchReport = useSignal<VendorBillMatchReport | null>(null);
  const exceptionReason = useSignal("");
  const payAmount = useSignal("");
  const voidReason = useSignal("");

  const poVendorId = useSignal("");
  const poNotes = useSignal("");
  const poReqDate = useSignal("");
  const poLines = useSignal<Array<{ item_id: string; qty: string; unit_price: string; tax_rate_pct: string }>>([
    { item_id: "", qty: "1", unit_price: "0", tax_rate_pct: "0" },
  ]);

  const billVendorId = useSignal("");
  const billParentPoId = useSignal("");
  const billRefNo = useSignal("");
  const billDueDate = useSignal("");
  const billNotes = useSignal("");
  const billLines = useSignal<Array<{ item_id: string; source_line_id: string; qty: string; unit_price: string; tax_rate_pct: string }>>([
    { item_id: "", source_line_id: "", qty: "1", unit_price: "0", tax_rate_pct: "0" },
  ]);
  const billExpLines = useSignal<Array<{ description: string; gl_account_id: string; amount: string; tax_rate_pct: string }>>([]);

  const refreshAll = $(async (pid: string | null, offset = 0) => {
    if (!pid) return;
    loading.value = true;
    try {
      const [poList, billList, recList, ag] = await Promise.all([
        shopListPurchaseOrders(undefined, 50, offset),
        shopListVendorBills(undefined, 50, offset),
        safeCall<ReceiptSummary[]>("shop_list_goods_receipts", { limit: 50, offset }, []),
        shopGetApAging(),
      ]);
      pos.value = poList;
      bills.value = billList;
      receipts.value = recList;
      aging.value = ag;
      purchasingCache.profileId = pid;
      purchasingCache.pos = poList;
      purchasingCache.bills = billList;
      purchasingCache.receipts = recList;
      purchasingCache.aging = ag;
    } finally {
      setTimeout(() => { loading.value = false; }, 250);
    }
  });

  const ensureLookups = $(async () => {
    if (vendors.value.length > 0 && items.value.length > 0) return;
    const [vs, its, accs] = await Promise.all([
      safeCall<VendorOpt[]>("shop_list_vendors", {}, []),
      safeCall<ItemOpt[]>("shop_list_items", { limit: 200 }, []),
      safeCall<AccountOpt[]>("fin_list_accounts", {}, []),
    ]);
    vendors.value = vs;
    items.value = its;
    expenseAccounts.value = accs.filter((a) => a.account_type === "expense" || a.account_type === "asset");
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const pid = track(() => ctx.activeProfileId.value);
    if (!pid) return;
    if (purchasingCache.profileId === pid) {
      pos.value = purchasingCache.pos;
      bills.value = purchasingCache.bills;
      receipts.value = purchasingCache.receipts;
      aging.value = purchasingCache.aging;
    }
    await refreshAll(pid, 0);
  });

  const openPoCount = useComputed$(() => pos.value.filter((p) => ["open", "partial"].includes(p.status)).length);
  const exceptionBillCount = useComputed$(() => bills.value.filter((b) => b.status === "exception").length);

  const filteredPos = useComputed$(() => {
    const q = search.value.toLowerCase().trim();
    if (!q) return pos.value;
    return pos.value.filter((p) => p.doc_number.toLowerCase().includes(q) || (p.vendor_name ?? "").toLowerCase().includes(q) || p.status.toLowerCase().includes(q));
  });
  const filteredReceipts = useComputed$(() => {
    const q = search.value.toLowerCase().trim();
    if (!q) return receipts.value;
    return receipts.value.filter((r) => r.doc_number.toLowerCase().includes(q) || (r.ref_number ?? "").toLowerCase().includes(q) || (r.vendor_name ?? "").toLowerCase().includes(q));
  });
  const filteredBills = useComputed$(() => {
    const q = search.value.toLowerCase().trim();
    if (!q) return bills.value;
    return bills.value.filter((b) => b.doc_number.toLowerCase().includes(q) || (b.ref_number ?? "").toLowerCase().includes(q) || (b.vendor_name ?? "").toLowerCase().includes(q) || (b.parent_doc_number ?? "").toLowerCase().includes(q));
  });

  const flashOk = $((msg: string) => {
    errMsg.value = "";
    okMsg.value = msg;
    setTimeout(() => { okMsg.value = ""; }, 4000);
  });

  const openPo = $(async (id: string) => {
    const detail = await shopGetPurchaseOrder(id);
    if (!detail) return;
    selectedPo.value = detail;
    showPoDetail.value = true;
  });

  const openBill = $(async (id: string) => {
    const [detail, report] = await Promise.all([shopGetVendorBill(id), shopMatchVendorBill(id)]);
    if (!detail) return;
    selectedBill.value = detail;
    matchReport.value = report;
    exceptionReason.value = "";
    payAmount.value = detail.header.amount_due > 0 ? String(detail.header.amount_due.toFixed(2)) : "";
    voidReason.value = "";
    showBillDetail.value = true;
  });

  const submitNewPo = $(async () => {
    errMsg.value = "";
    if (!poVendorId.value) { errMsg.value = "Select a vendor"; return; }
    const lines = poLines.value.filter((l) => l.item_id && Number(l.qty) > 0).map((l) => ({
      item_id: l.item_id, qty: Number(l.qty), unit_price: Number(l.unit_price) || 0, tax_rate_pct: Number(l.tax_rate_pct) || 0,
    }));
    if (lines.length === 0) { errMsg.value = "Add at least one item line"; return; }
    busy.value = true;
    try {
      const reqTs = poReqDate.value ? Math.floor(Date.parse(poReqDate.value + "T00:00:00Z") / 1000) : null;
      const created = await shopCreatePurchaseOrder({ vendor_id: poVendorId.value, requested_date: reqTs, notes: poNotes.value.trim() || null, lines });
      showPoCreate.value = false;
      poNotes.value = "";
      poLines.value = [{ item_id: "", qty: "1", unit_price: "0", tax_rate_pct: "0" }];
      await refreshAll(ctx.activeProfileId.value, pageOffset.value);
      await flashOk(`Created ${created.header.doc_number}`);
    } catch (e: any) { errMsg.value = String(e?.message ?? e); } finally { busy.value = false; }
  });

  const submitReceiveAgainstPo = $(async () => {
    if (!selectedPo.value) return;
    errMsg.value = "";
    const lines = selectedPo.value.lines.map((l) => ({ source_line_id: l.id, qty: Number(receiveQtys.value[l.id] || 0) })).filter((l) => l.qty > 0);
    if (lines.length === 0) { errMsg.value = "Enter a quantity to receive"; return; }
    busy.value = true;
    try {
      const gr = await shopReceiveAgainstPo({ po_id: selectedPo.value.header.id, ref_number: receiveRef.value.trim() || null, lines });
      showReceive.value = false;
      receiveRef.value = "";
      await refreshAll(ctx.activeProfileId.value, pageOffset.value);
      await openPo(selectedPo.value.header.id);
      await flashOk(`Received ${gr.header.doc_number}`);
    } catch (e: any) { errMsg.value = String(e?.message ?? e); } finally { busy.value = false; }
  });

  const submitNewBill = $(async () => {
    errMsg.value = "";
    if (!billVendorId.value || !billRefNo.value.trim()) { errMsg.value = "Vendor and vendor invoice # are required"; return; }
    const lines = billLines.value.filter((l) => l.item_id && Number(l.qty) > 0).map((l) => ({
      item_id: l.item_id, source_line_id: l.source_line_id || null, qty: Number(l.qty), unit_price: Number(l.unit_price) || 0, tax_rate_pct: Number(l.tax_rate_pct) || 0,
    }));
    const expense_lines = billExpLines.value.filter((e) => e.description.trim() && Number(e.amount) > 0).map((e) => ({
      description: e.description.trim(), gl_account_id: e.gl_account_id || null, amount: Number(e.amount), tax_rate_pct: Number(e.tax_rate_pct) || 0,
    }));
    if (lines.length === 0 && expense_lines.length === 0) { errMsg.value = "Add at least one item or expense line"; return; }
    busy.value = true;
    try {
      const dueTs = billDueDate.value ? Math.floor(Date.parse(billDueDate.value + "T00:00:00Z") / 1000) : null;
      const created = await shopCreateVendorBill({
        vendor_id: billVendorId.value, parent_id: billParentPoId.value || null, ref_number: billRefNo.value.trim(),
        due_date: dueTs, notes: billNotes.value.trim() || null, lines, expense_lines,
      });
      showBillCreate.value = false;
      billRefNo.value = ""; billNotes.value = ""; billParentPoId.value = "";
      billLines.value = [{ item_id: "", source_line_id: "", qty: "1", unit_price: "0", tax_rate_pct: "0" }];
      billExpLines.value = [];
      await refreshAll(ctx.activeProfileId.value, pageOffset.value);
      await openBill(created.header.id);
      await flashOk(`Created ${created.header.doc_number}`);
    } catch (e: any) { errMsg.value = String(e?.message ?? e); } finally { busy.value = false; }
  });

  return (
    <>
      {/* ── 1. Stats cards ───────────────────────────────────────────────── */}
      <div class="inv-stats-wrapper">
        <div class="inv-stats-grid">
          <div class="inv-stat-card clickable" onClick$={() => { tab.value = "pos"; }}>
            <div style={{ fontSize: "1.5rem", fontWeight: 700, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums", lineHeight: 1.2 }}>{openPoCount.value}</div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Open POs</div>
          </div>
          <div class="inv-stat-card clickable" onClick$={() => { tab.value = "receipts"; }}>
            <div style={{ fontSize: "1.5rem", fontWeight: 700, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums", lineHeight: 1.2 }}>{receipts.value.length}</div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Receipts</div>
          </div>
          <div class="inv-stat-card clickable" onClick$={() => { tab.value = "bills"; }}>
            <div style={{ fontSize: "1.5rem", fontWeight: 700, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums", lineHeight: 1.2 }}>{bills.value.length}</div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Vendor Bills</div>
          </div>
          <div class={`inv-stat-card clickable ${exceptionBillCount.value > 0 ? "warn" : ""}`} onClick$={() => { tab.value = "bills"; }}>
            <div style={{ fontSize: "1.5rem", fontWeight: 700, color: exceptionBillCount.value > 0 ? "var(--error)" : "var(--text-primary)", fontVariantNumeric: "tabular-nums", lineHeight: 1.2 }}>{exceptionBillCount.value}</div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Exceptions</div>
          </div>
          <div class="inv-stat-card clickable" onClick$={() => { tab.value = "aging"; }}>
            <div style={{ fontSize: "1.125rem", fontWeight: 700, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums", lineHeight: 1.2 }}>{fmtMoney(aging.value?.grand_total_due ?? 0)}</div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Total AP Due</div>
          </div>
          <div class={`inv-stat-card clickable ${(aging.value?.total_90_plus ?? 0) > 0 ? "warn" : ""}`} onClick$={() => { tab.value = "aging"; }}>
            <div style={{ fontSize: "1.125rem", fontWeight: 700, color: (aging.value?.total_90_plus ?? 0) > 0 ? "var(--error)" : "var(--text-primary)", fontVariantNumeric: "tabular-nums", lineHeight: 1.2 }}>{fmtMoney(aging.value?.total_90_plus ?? 0)}</div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Overdue 90+ Days</div>
          </div>
        </div>
      </div>

      {/* ── 2. Toolbar ───────────────────────────────────────────────────── */}
      <div class="inv-toolbar">
        <div class="pb-toolbar-filters">
          <div class="pb-filter-search">
            <LuSearch style={{ position: "absolute", left: "0.55rem", top: "50%", transform: "translateY(-50%)", width: "0.8rem", height: "0.8rem", color: "var(--text-secondary)", pointerEvents: "none" }} />
            <input type="search" class="pb-filter-input" placeholder="PO #, bill #, vendor…" value={search.value} onInput$={(e) => { search.value = (e.currentTarget as HTMLInputElement).value; }} />
          </div>
        </div>

        <div class="inv-toggle">
          <button type="button" class={`inv-tab ${tab.value === "pos" ? "active" : "inactive"}`} onClick$={() => { tab.value = "pos"; }}>
            POs {pos.value.length > 0 && <span class="inv-badge">{pos.value.length}</span>}
          </button>
          <button type="button" class={`inv-tab ${tab.value === "receipts" ? "active" : "inactive"}`} onClick$={() => { tab.value = "receipts"; }}>
            Receipts {receipts.value.length > 0 && <span class="inv-badge">{receipts.value.length}</span>}
          </button>
          <button type="button" class={`inv-tab ${tab.value === "bills" ? "active" : "inactive"}`} onClick$={() => { tab.value = "bills"; }}>
            Bills {bills.value.length > 0 && <span class="inv-badge">{bills.value.length}</span>}
          </button>
          <button type="button" class={`inv-tab ${tab.value === "aging" ? "active" : "inactive"}`} onClick$={() => { tab.value = "aging"; }}>AP Aging</button>
        </div>

        <div class="inv-actions">
          <button type="button" class="inv-btn inv-btn-secondary" onClick$={async () => { await ensureLookups(); showBillCreate.value = true; }}>
            <LuFileText style={{ width: "0.875rem", height: "0.875rem" }} /> New Bill
          </button>
          <button type="button" class="inv-btn inv-btn-primary" onClick$={async () => { await ensureLookups(); showPoCreate.value = true; }}>
            <LuPlus style={{ width: "0.875rem", height: "0.875rem" }} /> New PO
          </button>
          <button type="button" class="pb-refresh-btn" disabled={loading.value} title="Refresh purchasing" onClick$={() => refreshAll(ctx.activeProfileId.value, pageOffset.value)}>
            <LuRefreshCw class={loading.value ? "pb-refresh-spinning" : ""} style={{ width: "0.875rem", height: "0.875rem" }} />
          </button>
        </div>
      </div>

      {errMsg.value && <div class="po-err">{errMsg.value}</div>}
      {okMsg.value && <div class="po-ok">{okMsg.value}</div>}

      {/* ── 3. Tab tables ────────────────────────────────────────────────── */}
      {tab.value === "pos" && (
        <div class="inv-table-card">
          {filteredPos.value.length === 0 ? (
            <div class="inv-empty">No purchase orders yet. Click "New PO" to create one.</div>
          ) : (
            <div class="inv-table-wrap">
              <table class="inv-table">
                <thead><tr><th>PO #</th><th>Vendor</th><th>Date</th><th>Status</th><th style={{ textAlign: "right" }}>Total</th></tr></thead>
                <tbody>
                  {filteredPos.value.map((p) => (
                    <tr key={p.id} class="inv-table-row" onClick$={() => openPo(p.id)}>
                      <td><strong>{p.doc_number}</strong></td>
                      <td>{p.vendor_name || "—"}</td>
                      <td style={{ color: "var(--text-secondary)", whiteSpace: "nowrap" }}>{fmtDate(p.doc_date)}</td>
                      <td><span style={chipStyle(statusTone(p.status))}>{p.status.replace(/_/g, " ")}</span></td>
                      <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmtMoney(p.grand_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div class="po-pager">
            <button type="button" class="inv-btn inv-btn-secondary" style={{ height: "1.875rem", fontSize: "0.75rem" }} disabled={pageOffset.value === 0} onClick$={() => {
              const next = Math.max(0, pageOffset.value - 50);
              pageOffset.value = next;
              refreshAll(ctx.activeProfileId.value, next);
            }}>Prev</button>
            <span>Offset {pageOffset.value}</span>
            <button type="button" class="inv-btn inv-btn-secondary" style={{ height: "1.875rem", fontSize: "0.75rem" }} disabled={pos.value.length < 50} onClick$={() => {
              const next = pageOffset.value + 50;
              pageOffset.value = next;
              refreshAll(ctx.activeProfileId.value, next);
            }}>Next</button>
          </div>
        </div>
      )}

      {tab.value === "receipts" && (
        <div class="inv-table-card">
          {filteredReceipts.value.length === 0 ? (
            <div class="inv-empty">No goods receipts recorded yet.</div>
          ) : (
            <div class="inv-table-wrap">
              <table class="inv-table">
                <thead><tr><th>GR #</th><th>Vendor Inv #</th><th>Vendor</th><th>Date</th><th>Status</th><th style={{ textAlign: "right" }}>Total</th></tr></thead>
                <tbody>
                  {filteredReceipts.value.map((r) => (
                    <tr key={r.id}>
                      <td><strong>{r.doc_number}</strong></td>
                      <td style={{ color: "var(--text-secondary)" }}>{r.ref_number || "—"}</td>
                      <td>{r.vendor_name || "—"}</td>
                      <td style={{ color: "var(--text-secondary)", whiteSpace: "nowrap" }}>{fmtDate(r.vendor_bill_date || r.doc_date)}</td>
                      <td><span style={chipStyle(statusTone(r.status))}>{r.status.replace(/_/g, " ")}</span></td>
                      <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmtMoney(r.grand_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab.value === "bills" && (
        <div class="inv-table-card">
          {filteredBills.value.length === 0 ? (
            <div class="inv-empty">No vendor bills yet. Create one standalone or linked to a PO.</div>
          ) : (
            <div class="inv-table-wrap">
              <table class="inv-table">
                <thead><tr><th>Bill #</th><th>Vendor Inv #</th><th>PO</th><th>Vendor</th><th>Status</th><th style={{ textAlign: "right" }}>Total</th><th style={{ textAlign: "right" }}>Due</th></tr></thead>
                <tbody>
                  {filteredBills.value.map((b) => (
                    <tr key={b.id} class="inv-table-row" onClick$={() => openBill(b.id)}>
                      <td><strong>{b.doc_number}</strong></td>
                      <td style={{ color: "var(--text-secondary)" }}>{b.ref_number || "—"}</td>
                      <td style={{ color: "var(--text-secondary)" }}>{b.parent_doc_number || "—"}</td>
                      <td>{b.vendor_name || "—"}</td>
                      <td><span style={chipStyle(statusTone(b.status))}>{b.status.replace(/_/g, " ")}</span></td>
                      <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmtMoney(b.grand_total)}</td>
                      <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmtMoney(b.amount_due)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab.value === "aging" && (
        <div class="inv-table-card">
          {!aging.value || aging.value.vendors.length === 0 ? (
            <div class="inv-empty">No unpaid vendor payables.</div>
          ) : (
            <div class="inv-table-wrap">
              <table class="inv-table">
                <thead>
                  <tr><th>Vendor</th><th style={{ textAlign: "right" }}>Bills</th><th style={{ textAlign: "right" }}>0–30</th><th style={{ textAlign: "right" }}>31–60</th><th style={{ textAlign: "right" }}>61–90</th><th style={{ textAlign: "right" }}>90+</th><th style={{ textAlign: "right" }}>Total Due</th></tr>
                </thead>
                <tbody>
                  {aging.value.vendors.map((v) => (
                    <tr key={v.vendor_id}>
                      <td><strong>{v.vendor_name}</strong></td>
                      <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{v.bill_count}</td>
                      <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmtMoney(v.bucket_0_30)}</td>
                      <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmtMoney(v.bucket_31_60)}</td>
                      <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmtMoney(v.bucket_61_90)}</td>
                      <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmtMoney(v.bucket_90_plus)}</td>
                      <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}><strong>{fmtMoney(v.total_due)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Create PO SlideOver ──────────────────────────────────────────── */}
      <SlideOver open={showPoCreate} title="New Purchase Order" width="760px">
        <div class="po-row">
          <div>
            <label class="po-lbl">Vendor</label>
            <div class={`pb-filter-btn ${poVendorId.value ? "" : "muted"}`}>
              <span class="pb-filter-btn-label">
                {vendors.value.find((v) => v.id === poVendorId.value)?.name || "Select vendor…"}
              </span>
              <span class="pb-filter-chevron">
                <LuChevronDown style={{ width: "0.8rem", height: "0.8rem" }} />
              </span>
              <select aria-label="PO Vendor" class="pb-filter-overlay-select" value={poVendorId.value} onChange$={(e) => { poVendorId.value = (e.currentTarget as HTMLSelectElement).value; }}>
                <option value="">Select vendor…</option>
                {vendors.value.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label class="po-lbl">Requested Delivery Date</label>
            <input type="date" class="po-inp" value={poReqDate.value} onInput$={(e) => { poReqDate.value = (e.currentTarget as HTMLInputElement).value; }} />
          </div>
        </div>
        <div style={{ marginBottom: "0.75rem" }}>
          <label class="po-lbl">Notes</label>
          <input class="po-inp" value={poNotes.value} onInput$={(e) => { poNotes.value = (e.currentTarget as HTMLInputElement).value; }} placeholder="Optional notes" />
        </div>
        <div style={{ marginBottom: "0.5rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <label class="po-lbl" style={{ margin: 0 }}>Lines</label>
          <button type="button" class="inv-btn inv-btn-secondary" style={{ height: "1.9rem", fontSize: "0.75rem" }} onClick$={() => { poLines.value = [...poLines.value, { item_id: "", qty: "1", unit_price: "0", tax_rate_pct: "0" }]; }}>
            <LuPlus style={{ width: "0.75rem", height: "0.75rem" }} /> Add Line
          </button>
        </div>
        {poLines.value.map((ln, idx) => (
          <div key={idx} style={{ display: "grid", gridTemplateColumns: "2fr 0.8fr 1fr 0.8fr auto", gap: "0.4rem", marginBottom: "0.4rem" }}>
            <div class={`pb-filter-btn ${ln.item_id ? "" : "muted"}`}>
              <span class="pb-filter-btn-label">
                {(() => {
                  const it = items.value.find((x) => x.id === ln.item_id);
                  return it ? `${it.name}${it.sku ? ` (${it.sku})` : ""}` : "Item…";
                })()}
              </span>
              <span class="pb-filter-chevron">
                <LuChevronDown style={{ width: "0.8rem", height: "0.8rem" }} />
              </span>
              <select aria-label="PO Line Item" class="pb-filter-overlay-select" value={ln.item_id} onChange$={(e) => {
                const id = (e.currentTarget as HTMLSelectElement).value;
                const it = items.value.find((x) => x.id === id);
                poLines.value = poLines.value.map((r, i) => i === idx ? { ...r, item_id: id, unit_price: it?.cost_price ? String(it.cost_price) : r.unit_price } : r);
              }}>
                <option value="">Item…</option>
                {items.value.map((it) => <option key={it.id} value={it.id}>{`${it.name}${it.sku ? ` (${it.sku})` : ""}`}</option>)}
              </select>
            </div>
            <ThemedNumberInput placeholder="Qty" value={ln.qty} onValueChange$={$((v: string) => { poLines.value = poLines.value.map((r, i) => i === idx ? { ...r, qty: v } : r); })} />
            <ThemedNumberInput placeholder="Price" value={ln.unit_price} onValueChange$={$((v: string) => { poLines.value = poLines.value.map((r, i) => i === idx ? { ...r, unit_price: v } : r); })} />
            <ThemedNumberInput placeholder="Tax %" value={ln.tax_rate_pct} onValueChange$={$((v: string) => { poLines.value = poLines.value.map((r, i) => i === idx ? { ...r, tax_rate_pct: v } : r); })} />
            <button type="button" class="inv-btn inv-btn-secondary" style={{ height: "2.125rem", width: "2.125rem", padding: 0 }} onClick$={() => { poLines.value = poLines.value.filter((_, i) => i !== idx); }}>
              <LuTrash2 style={{ width: "0.8rem", height: "0.8rem" }} />
            </button>
          </div>
        ))}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginTop: "1rem" }}>
          <button type="button" class="inv-btn inv-btn-secondary" onClick$={() => { showPoCreate.value = false; }}>Cancel</button>
          <button type="button" class="inv-btn inv-btn-primary" disabled={busy.value} onClick$={submitNewPo}>Save Draft PO</button>
        </div>
      </SlideOver>

      {/* ── PO Detail SlideOver ──────────────────────────────────────────── */}
      <SlideOver open={showPoDetail} title={selectedPo.value ? `PO ${selectedPo.value.header.doc_number}` : "Purchase Order"} width="760px">
        {selectedPo.value && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem", flexWrap: "wrap", gap: "0.5rem" }}>
              <div>
                <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>{selectedPo.value.header.vendor_name || "Vendor"}</div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Created {fmtDate(selectedPo.value.header.doc_date)} · Total {fmtMoney(selectedPo.value.header.grand_total)}</div>
              </div>
              <span style={chipStyle(statusTone(selectedPo.value.header.status))}>{selectedPo.value.header.status.replace(/_/g, " ")}</span>
            </div>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1rem" }}>
              {selectedPo.value.header.status === "draft" && (
                <button type="button" class="inv-btn inv-btn-primary" disabled={busy.value} onClick$={async () => {
                  try { await shopSubmitPurchaseOrder(selectedPo.value!.header.id); await openPo(selectedPo.value!.header.id); await refreshAll(ctx.activeProfileId.value, pageOffset.value); }
                  catch (e: any) { errMsg.value = String(e?.message ?? e); }
                }}>Submit</button>
              )}
              {(selectedPo.value.header.status === "draft" || selectedPo.value.header.status === "pending_approval") && (
                <button type="button" class="inv-btn inv-btn-primary" disabled={busy.value} onClick$={async () => {
                  try { await shopApprovePurchaseOrder(selectedPo.value!.header.id); await openPo(selectedPo.value!.header.id); await refreshAll(ctx.activeProfileId.value, pageOffset.value); await flashOk("PO approved"); }
                  catch (e: any) { errMsg.value = String(e?.message ?? e); }
                }}><LuCheckCircle2 style={{ width: "0.85rem", height: "0.85rem" }} /> Approve</button>
              )}
              {(selectedPo.value.header.status === "open" || selectedPo.value.header.status === "partial") && (
                <>
                  <button type="button" class="inv-btn inv-btn-secondary" onClick$={async () => {
                    try { const res = await shopSendPurchaseOrder(selectedPo.value!.header.id); window.open(res.mailto_url, "_blank"); await flashOk(`Prepared email for ${res.doc_number}`); }
                    catch (e: any) { errMsg.value = String(e?.message ?? e); }
                  }}><LuSend style={{ width: "0.85rem", height: "0.85rem" }} /> Email Vendor</button>
                  <button type="button" class="inv-btn inv-btn-primary" onClick$={() => {
                    const m: Record<string, string> = {};
                    for (const l of selectedPo.value!.lines) { const rem = Math.max(0, l.qty - l.qty_fulfilled); m[l.id] = rem > 0 ? String(rem) : "0"; }
                    receiveQtys.value = m; showReceive.value = true;
                  }}><LuPackageCheck style={{ width: "0.85rem", height: "0.85rem" }} /> Receive Goods</button>
                </>
              )}
              {!["received", "closed", "cancelled"].includes(selectedPo.value.header.status) && (
                <button type="button" class="inv-btn inv-btn-danger" onClick$={async () => {
                  try { await shopCancelPurchaseOrder(selectedPo.value!.header.id, "Cancelled from Purchasing"); await openPo(selectedPo.value!.header.id); await refreshAll(ctx.activeProfileId.value, pageOffset.value); }
                  catch (e: any) { errMsg.value = String(e?.message ?? e); }
                }}>Cancel PO</button>
              )}
              <button type="button" class="inv-btn inv-btn-secondary" onClick$={() => {
                const d = selectedPo.value!;
                printDoc.value = {
                  id: d.header.id, doc_type: "purchase_order", doc_number: d.header.doc_number, doc_date: d.header.doc_date,
                  status: d.header.status, channel: "dashboard", subtotal: d.header.subtotal, discount_amt: 0, tax_amount: d.header.tax_amount,
                  grand_total: d.header.grand_total, amount_paid: d.header.amount_paid, amount_due: d.header.amount_due, profit: 0,
                  notes: d.header.notes ?? null, created_at: d.header.doc_date, customer_name: d.header.vendor_name ?? "Vendor", payment_mode: null,
                  lines: d.lines.map((l) => ({
                    id: l.id, item_id: l.item_id, description: l.description ?? l.item_name ?? l.item_id, qty: l.qty, unit_price: l.unit_price,
                    unit_cost: l.unit_price, discount_pct: l.discount_pct ?? 0, discount_amt: 0, tax_amount: l.tax_amount ?? 0, line_total: l.line_total,
                  })),
                  payments: [],
                };
                showPrintModal.value = true;
              }}><LuPrinter style={{ width: "0.85rem", height: "0.85rem" }} /> Print PO</button>
            </div>
            <div class="inv-table-card">
              <div class="inv-table-wrap">
                <table class="inv-table">
                  <thead><tr><th>Item</th><th style={{ textAlign: "right" }}>Ordered</th><th style={{ textAlign: "right" }}>Received</th><th style={{ textAlign: "right" }}>Billed</th><th style={{ textAlign: "right" }}>Price</th></tr></thead>
                  <tbody>
                    {selectedPo.value.lines.map((l) => (
                      <tr key={l.id}>
                        <td>{l.item_name || l.description || l.item_id}</td>
                        <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{l.qty}</td>
                        <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{l.qty_fulfilled}</td>
                        <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{l.qty_billed}</td>
                        <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmtMoney(l.unit_price)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </SlideOver>

      {/* ── Receive Against PO SlideOver ─────────────────────────────────── */}
      <SlideOver open={showReceive} title="Receive Goods Against PO" width="520px">
        {selectedPo.value && (
          <div>
            <div style={{ marginBottom: "0.75rem" }}>
              <label class="po-lbl">Delivery / Vendor Invoice # (optional)</label>
              <input class="po-inp" value={receiveRef.value} onInput$={(e) => { receiveRef.value = (e.currentTarget as HTMLInputElement).value; }} />
            </div>
            {selectedPo.value.lines.map((l) => (
              <div key={l.id} style={{ display: "grid", gridTemplateColumns: "1fr 110px", gap: "0.5rem", alignItems: "center", marginBottom: "0.5rem" }}>
                <div>
                  <div style={{ fontSize: "0.8125rem", fontWeight: 600 }}>{l.item_name || l.item_id}</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Ordered {l.qty} · Received {l.qty_fulfilled}</div>
                </div>
                <ThemedNumberInput value={receiveQtys.value[l.id] ?? "0"} onValueChange$={$((v: string) => { receiveQtys.value = { ...receiveQtys.value, [l.id]: v }; })} />
              </div>
            ))}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginTop: "1rem" }}>
              <button type="button" class="inv-btn inv-btn-secondary" onClick$={() => { showReceive.value = false; }}>Cancel</button>
              <button type="button" class="inv-btn inv-btn-primary" disabled={busy.value} onClick$={submitReceiveAgainstPo}>Post Receipt</button>
            </div>
          </div>
        )}
      </SlideOver>

      {/* ── Create Vendor Bill SlideOver ─────────────────────────────────── */}
      <SlideOver open={showBillCreate} title="New Vendor Bill" width="780px">
        <div class="po-row">
          <div>
            <label class="po-lbl">Vendor</label>
            <div class={`pb-filter-btn ${billVendorId.value ? "" : "muted"}`}>
              <span class="pb-filter-btn-label">
                {vendors.value.find((v) => v.id === billVendorId.value)?.name || "Select vendor…"}
              </span>
              <span class="pb-filter-chevron">
                <LuChevronDown style={{ width: "0.8rem", height: "0.8rem" }} />
              </span>
              <select aria-label="Bill Vendor" class="pb-filter-overlay-select" value={billVendorId.value} onChange$={(e) => { billVendorId.value = (e.currentTarget as HTMLSelectElement).value; }}>
                <option value="">Select vendor…</option>
                {vendors.value.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label class="po-lbl">Vendor Invoice #</label>
            <input class="po-inp" value={billRefNo.value} onInput$={(e) => { billRefNo.value = (e.currentTarget as HTMLInputElement).value; }} placeholder="e.g. INV-9921" />
          </div>
        </div>
        <div class="po-row">
          <div>
            <label class="po-lbl">Link to PO (optional)</label>
            <div class={`pb-filter-btn ${billParentPoId.value ? "" : "muted"}`}>
              <span class="pb-filter-btn-label">
                {(() => {
                  const p = pos.value.find((x) => x.id === billParentPoId.value);
                  return p ? `${p.doc_number} — ${p.vendor_name ?? ""}` : "None (direct bill)";
                })()}
              </span>
              <span class="pb-filter-chevron">
                <LuChevronDown style={{ width: "0.8rem", height: "0.8rem" }} />
              </span>
              <select aria-label="Link to PO" class="pb-filter-overlay-select" value={billParentPoId.value} onChange$={(e) => { billParentPoId.value = (e.currentTarget as HTMLSelectElement).value; }}>
                <option value="">None (direct bill)</option>
                {pos.value.filter((p) => ["open", "partial", "received"].includes(p.status)).map((p) => (
                  <option key={p.id} value={p.id}>{`${p.doc_number} — ${p.vendor_name ?? ""}`}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label class="po-lbl">Due Date</label>
            <input type="date" class="po-inp" value={billDueDate.value} onInput$={(e) => { billDueDate.value = (e.currentTarget as HTMLInputElement).value; }} />
          </div>
        </div>
        <div style={{ marginBottom: "0.4rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <label class="po-lbl" style={{ margin: 0 }}>Item Lines</label>
          <button type="button" class="inv-btn inv-btn-secondary" style={{ height: "1.9rem", fontSize: "0.75rem" }} onClick$={() => { billLines.value = [...billLines.value, { item_id: "", source_line_id: "", qty: "1", unit_price: "0", tax_rate_pct: "0" }]; }}>
            <LuPlus style={{ width: "0.75rem", height: "0.75rem" }} /> Add Item
          </button>
        </div>
        {billLines.value.map((ln, idx) => (
          <div key={idx} style={{ display: "grid", gridTemplateColumns: "2fr 0.8fr 1fr 0.8fr auto", gap: "0.4rem", marginBottom: "0.4rem" }}>
            <div class={`pb-filter-btn ${ln.item_id ? "" : "muted"}`}>
              <span class="pb-filter-btn-label">
                {items.value.find((x) => x.id === ln.item_id)?.name || "Item…"}
              </span>
              <span class="pb-filter-chevron">
                <LuChevronDown style={{ width: "0.8rem", height: "0.8rem" }} />
              </span>
              <select aria-label="Bill Line Item" class="pb-filter-overlay-select" value={ln.item_id} onChange$={(e) => {
                const id = (e.currentTarget as HTMLSelectElement).value;
                const it = items.value.find((x) => x.id === id);
                billLines.value = billLines.value.map((r, i) => i === idx ? { ...r, item_id: id, unit_price: it?.cost_price ? String(it.cost_price) : r.unit_price } : r);
              }}>
                <option value="">Item…</option>
                {items.value.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}
              </select>
            </div>
            <ThemedNumberInput placeholder="Qty" value={ln.qty} onValueChange$={$((v: string) => { billLines.value = billLines.value.map((r, i) => i === idx ? { ...r, qty: v } : r); })} />
            <ThemedNumberInput placeholder="Price" value={ln.unit_price} onValueChange$={$((v: string) => { billLines.value = billLines.value.map((r, i) => i === idx ? { ...r, unit_price: v } : r); })} />
            <ThemedNumberInput placeholder="Tax %" value={ln.tax_rate_pct} onValueChange$={$((v: string) => { billLines.value = billLines.value.map((r, i) => i === idx ? { ...r, tax_rate_pct: v } : r); })} />
            <button type="button" class="inv-btn inv-btn-secondary" style={{ height: "2.125rem", width: "2.125rem", padding: 0 }} onClick$={() => { billLines.value = billLines.value.filter((_, i) => i !== idx); }}>
              <LuTrash2 style={{ width: "0.8rem", height: "0.8rem" }} />
            </button>
          </div>
        ))}
        <div style={{ margin: "0.75rem 0 0.4rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <label class="po-lbl" style={{ margin: 0 }}>Expense / GL Lines (freight, utilities, fees)</label>
          <button type="button" class="inv-btn inv-btn-secondary" style={{ height: "1.9rem", fontSize: "0.75rem" }} onClick$={() => { billExpLines.value = [...billExpLines.value, { description: "", gl_account_id: "", amount: "0", tax_rate_pct: "0" }]; }}>
            <LuPlus style={{ width: "0.75rem", height: "0.75rem" }} /> Add Expense
          </button>
        </div>
        {billExpLines.value.map((el, idx) => (
          <div key={idx} style={{ display: "grid", gridTemplateColumns: "1.5fr 1.5fr 0.9fr 0.7fr auto", gap: "0.4rem", marginBottom: "0.4rem" }}>
            <input class="po-inp" placeholder="Description" value={el.description} onInput$={(e) => { const v = (e.currentTarget as HTMLInputElement).value; billExpLines.value = billExpLines.value.map((r, i) => i === idx ? { ...r, description: v } : r); }} />
            <div class={`pb-filter-btn ${el.gl_account_id ? "" : "muted"}`}>
              <span class="pb-filter-btn-label">
                {(() => {
                  const a = expenseAccounts.value.find((x) => x.id === el.gl_account_id);
                  return a ? `${a.account_code ? `${a.account_code} — ` : ""}${a.name}` : "GL account…";
                })()}
              </span>
              <span class="pb-filter-chevron">
                <LuChevronDown style={{ width: "0.8rem", height: "0.8rem" }} />
              </span>
              <select aria-label="Expense GL Account" class="pb-filter-overlay-select" value={el.gl_account_id} onChange$={(e) => { const v = (e.currentTarget as HTMLSelectElement).value; billExpLines.value = billExpLines.value.map((r, i) => i === idx ? { ...r, gl_account_id: v } : r); }}>
                <option value="">GL account…</option>
                {expenseAccounts.value.map((a) => <option key={a.id} value={a.id}>{`${a.account_code ? `${a.account_code} — ` : ""}${a.name}`}</option>)}
              </select>
            </div>
            <ThemedNumberInput placeholder="Amount" value={el.amount} onValueChange$={$((v: string) => { billExpLines.value = billExpLines.value.map((r, i) => i === idx ? { ...r, amount: v } : r); })} />
            <ThemedNumberInput placeholder="Tax %" value={el.tax_rate_pct} onValueChange$={$((v: string) => { billExpLines.value = billExpLines.value.map((r, i) => i === idx ? { ...r, tax_rate_pct: v } : r); })} />
            <button type="button" class="inv-btn inv-btn-secondary" style={{ height: "2.125rem", width: "2.125rem", padding: 0 }} onClick$={() => { billExpLines.value = billExpLines.value.filter((_, i) => i !== idx); }}>
              <LuTrash2 style={{ width: "0.8rem", height: "0.8rem" }} />
            </button>
          </div>
        ))}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginTop: "1rem" }}>
          <button type="button" class="inv-btn inv-btn-secondary" onClick$={() => { showBillCreate.value = false; }}>Cancel</button>
          <button type="button" class="inv-btn inv-btn-primary" disabled={busy.value} onClick$={submitNewBill}>Create Draft Bill</button>
        </div>
      </SlideOver>

      {/* ── Vendor Bill Detail SlideOver ─────────────────────────────────── */}
      <SlideOver open={showBillDetail} title={selectedBill.value ? `Vendor Bill ${selectedBill.value.header.doc_number}` : "Vendor Bill"} width="720px">
        {selectedBill.value && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
              <div>
                <div style={{ fontWeight: 600 }}>{selectedBill.value.header.vendor_name} · Inv #{selectedBill.value.header.ref_number || "—"}</div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Total {fmtMoney(selectedBill.value.header.grand_total)} · Due {fmtMoney(selectedBill.value.header.amount_due)}</div>
              </div>
              <span style={chipStyle(statusTone(selectedBill.value.header.status))}>{selectedBill.value.header.status.replace(/_/g, " ")}</span>
            </div>

            {matchReport.value && (
              <div style={{
                padding: "0.75rem", borderRadius: "0.5rem", marginBottom: "0.75rem",
                border: `1px solid ${matchReport.value.overall_status === "pass" ? "rgba(16,185,129,0.3)" : "rgba(239,68,68,0.3)"}`,
                background: matchReport.value.overall_status === "pass" ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)",
                fontSize: "0.8125rem",
              }}>
                <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: "0.35rem", color: matchReport.value.overall_status === "pass" ? "#10b981" : "#ef4444" }}>
                  {matchReport.value.overall_status === "pass" ? <LuCheckCircle2 style={{ width: "0.875rem", height: "0.875rem" }} /> : <LuAlertTriangle style={{ width: "0.875rem", height: "0.875rem" }} />}
                  Match ({matchReport.value.match_mode}): {matchReport.value.overall_status.toUpperCase()}
                </div>
                {matchReport.value.lines.filter((l) => l.reason).map((l) => (
                  <div key={l.bill_line_id} style={{ marginTop: "0.25rem", color: "#ef4444" }}>• {l.item_name || l.item_id}: {l.reason}</div>
                ))}
                {matchReport.value.missing_gl_count > 0 && (
                  <div style={{ marginTop: "0.25rem", color: "#ef4444" }}>• {matchReport.value.missing_gl_count} expense line(s) missing GL account</div>
                )}
              </div>
            )}

            {["draft", "matched", "exception", "pending_approval"].includes(selectedBill.value.header.status) && (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginBottom: "1rem" }}>
                {matchReport.value?.overall_status === "exception" && !matchReport.value.blocking_qty_exceeded && (
                  <input class="po-inp" placeholder="Exception approval reason (required to override)" value={exceptionReason.value} onInput$={(e) => { exceptionReason.value = (e.currentTarget as HTMLInputElement).value; }} />
                )}
                <button type="button" class="inv-btn inv-btn-primary" disabled={busy.value || Boolean(matchReport.value?.blocking_qty_exceeded)} onClick$={async () => {
                  try {
                    const isEx = matchReport.value?.overall_status === "exception";
                    await shopPostVendorBill(selectedBill.value!.header.id, isEx, exceptionReason.value.trim() || undefined);
                    await refreshAll(ctx.activeProfileId.value, pageOffset.value);
                    await openBill(selectedBill.value!.header.id);
                    await flashOk("Vendor bill posted to journal");
                  } catch (e: any) { errMsg.value = String(e?.message ?? e); }
                }}>{matchReport.value?.overall_status === "exception" ? "Approve Exception & Post" : "Post Vendor Bill"}</button>
              </div>
            )}

            {["posted", "partial"].includes(selectedBill.value.header.status) && selectedBill.value.header.amount_due > 0.005 && (
              <div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.75rem" }}>
                <ThemedNumberInput placeholder="Payment amount" value={payAmount.value} onValueChange$={$((v: string) => { payAmount.value = v; })} />
                <button type="button" class="inv-btn inv-btn-primary" disabled={busy.value} onClick$={async () => {
                  try {
                    await invoke("shop_record_vendor_payment", { data: { doc_id: selectedBill.value!.header.id, amount: Number(payAmount.value), payment_mode: "bank_transfer" } });
                    await refreshAll(ctx.activeProfileId.value, pageOffset.value);
                    await openBill(selectedBill.value!.header.id);
                    await flashOk("Vendor payment recorded");
                  } catch (e: any) { errMsg.value = String(e?.message ?? e); }
                }}>Record Payment</button>
              </div>
            )}

            {["posted", "partial", "paid", "confirmed"].includes(selectedBill.value.header.status) && (
              <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.75rem" }}>
                <input class="po-inp" placeholder="Void reason" value={voidReason.value} onInput$={(e) => { voidReason.value = (e.currentTarget as HTMLInputElement).value; }} />
                <button type="button" class="inv-btn inv-btn-danger" disabled={busy.value} onClick$={async () => {
                  try {
                    await shopVoidDocument(selectedBill.value!.header.id, voidReason.value.trim());
                    await refreshAll(ctx.activeProfileId.value, pageOffset.value);
                    await openBill(selectedBill.value!.header.id);
                    await flashOk("Bill voided with reversing entry");
                  } catch (e: any) { errMsg.value = String(e?.message ?? e); }
                }}>Void</button>
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "0.75rem" }}>
              <button type="button" class="inv-btn inv-btn-secondary" onClick$={() => {
                const d = selectedBill.value!;
                printDoc.value = {
                  id: d.header.id, doc_type: "vendor_bill", doc_number: d.header.doc_number, doc_date: d.header.doc_date,
                  status: d.header.status, channel: "dashboard", subtotal: d.header.subtotal, discount_amt: 0, tax_amount: d.header.tax_amount,
                  grand_total: d.header.grand_total, amount_paid: d.header.amount_paid, amount_due: d.header.amount_due, profit: 0,
                  notes: d.header.notes ?? null, created_at: d.header.doc_date, customer_name: d.header.vendor_name ?? "Vendor", payment_mode: null,
                  lines: [
                    ...d.lines.map((l) => ({
                      id: l.id, item_id: l.item_id, description: l.description ?? l.item_name ?? l.item_id, qty: l.qty, unit_price: l.unit_price,
                      unit_cost: l.unit_price, discount_pct: l.discount_pct ?? 0, discount_amt: 0, tax_amount: l.tax_amount ?? 0, line_total: l.line_total,
                    })),
                    ...(d.expense_lines ?? []).map((el) => ({
                      id: el.id, item_id: el.gl_account_id ?? "expense", description: `[Expense] ${el.description}`, qty: 1,
                      unit_price: el.amount, unit_cost: el.amount, discount_pct: 0, discount_amt: 0, tax_amount: el.tax_amount ?? 0, line_total: el.line_total,
                    })),
                  ],
                  payments: [],
                };
                showPrintModal.value = true;
              }}><LuPrinter style={{ width: "0.85rem", height: "0.85rem" }} /> Print Vendor Bill</button>
            </div>
          </div>
        )}
      </SlideOver>

      <InvoicePrintModal open={showPrintModal} invoice={printDoc} />
    </>
  );
});
