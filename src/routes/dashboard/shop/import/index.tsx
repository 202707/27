// src/routes/dashboard/shop/import/index.tsx
//
// PO Desk Phase 7 — Bulk CSV/Excel Import & Export styled identically to Shop Inventory (inventory/index.tsx).

import {
  component$,
  useSignal,
  useComputed$,
  useVisibleTask$,
  useContext,
  useStylesScoped$,
  $,
} from "@builder.io/qwik";
import { open, save } from "@tauri-apps/plugin-dialog";
import { listen } from "@tauri-apps/api/event";
import { AppContext } from "~/lib/app-context";
import {
  shopPreviewImportFile,
  shopImportDryRun,
  shopImportCommit,
  shopListImportBatches,
  shopGetImportErrorCsv,
  shopGetImportMappings,
  shopSaveImportMapping,
  shopExportListCsv,
  jobCancel,
} from "~/lib/ipc";
import type {
  ImportKind,
  ExportKind,
  ImportPreview,
  ImportBatchReport,
} from "~/lib/types";
import { fmtDateTime } from "~/lib/fin-format";
import {
  LuUpload,
  LuDownload,
  LuRefreshCw,
  LuCheckCircle2,
  LuAlertTriangle,
  LuX,
  LuSave,
  LuChevronDown,
} from "@qwikest/icons/lucide";

const IMPORT_FIELDS: Record<ImportKind, Array<{ key: string; label: string; required?: boolean }>> = {
  items: [
    { key: "source_ref", label: "External ID (source_ref)" },
    { key: "sku", label: "SKU" },
    { key: "name", label: "Item Name", required: true },
    { key: "price", label: "Sale Price" },
    { key: "cost_price", label: "Cost Price" },
    { key: "opening_qty", label: "Opening Stock Qty" },
    { key: "barcode", label: "Barcode" },
    { key: "hsn_sac_code", label: "HSN / SAC" },
    { key: "description", label: "Description" },
  ],
  customers: [
    { key: "source_ref", label: "External ID (source_ref)" },
    { key: "name", label: "Customer Name", required: true },
    { key: "email", label: "Email" },
    { key: "phone", label: "Phone" },
    { key: "gstin", label: "GSTIN" },
    { key: "pan", label: "PAN" },
    { key: "billing_addr", label: "Billing Address" },
    { key: "city", label: "City" },
    { key: "state", label: "State" },
    { key: "country", label: "Country" },
    { key: "pincode", label: "Pincode" },
    { key: "credit_limit", label: "Credit Limit" },
    { key: "notes", label: "Notes" },
  ],
  vendors: [
    { key: "source_ref", label: "External ID (source_ref)" },
    { key: "name", label: "Vendor Name", required: true },
    { key: "email", label: "Email" },
    { key: "phone", label: "Phone" },
    { key: "gstin", label: "GSTIN" },
    { key: "pan", label: "PAN" },
    { key: "payment_terms", label: "Payment Terms" },
    { key: "credit_limit", label: "Credit Limit" },
    { key: "city", label: "City" },
    { key: "state", label: "State" },
    { key: "country", label: "Country" },
    { key: "notes", label: "Notes" },
  ],
  vendor_items: [
    { key: "vendor_ref", label: "Vendor External ID" },
    { key: "vendor_name", label: "Vendor Name", required: true },
    { key: "item_sku", label: "Item SKU", required: true },
    { key: "item_name", label: "Item Name" },
    { key: "vendor_sku", label: "Vendor Part #" },
    { key: "purchase_price", label: "Purchase Price" },
    { key: "source_ref", label: "External ID" },
  ],
  customer_items: [
    { key: "customer_ref", label: "Customer External ID" },
    { key: "customer_name", label: "Customer Name", required: true },
    { key: "item_sku", label: "Item SKU", required: true },
    { key: "item_name", label: "Item Name" },
    { key: "customer_sku", label: "Customer Part #", required: true },
    { key: "customer_desc", label: "Customer Description" },
    { key: "agreed_price", label: "Agreed Price" },
    { key: "source_ref", label: "External ID" },
  ],
  open_sales_orders: [
    { key: "source_ref", label: "External ID (source_ref)", required: true },
    { key: "doc_number", label: "SO Number" },
    { key: "party_name", label: "Customer Name" },
    { key: "party_ref", label: "Customer External ID" },
    { key: "doc_date", label: "Order Date" },
    { key: "due_date", label: "Due Date" },
    { key: "grand_total", label: "Total Amount" },
    { key: "notes", label: "Notes" },
  ],
  open_purchase_orders: [
    { key: "source_ref", label: "External ID (source_ref)", required: true },
    { key: "doc_number", label: "PO Number" },
    { key: "party_name", label: "Vendor Name" },
    { key: "party_ref", label: "Vendor External ID" },
    { key: "doc_date", label: "Order Date" },
    { key: "due_date", label: "Expected Date" },
    { key: "grand_total", label: "Total Amount" },
    { key: "notes", label: "Notes" },
  ],
  open_ap: [
    { key: "source_ref", label: "External ID (source_ref)", required: true },
    { key: "doc_number", label: "Bill Number" },
    { key: "party_name", label: "Vendor Name" },
    { key: "doc_date", label: "Bill Date" },
    { key: "amount", label: "Open Balance", required: true },
  ],
  open_ar: [
    { key: "source_ref", label: "External ID (source_ref)", required: true },
    { key: "doc_number", label: "Invoice Number" },
    { key: "party_name", label: "Customer Name" },
    { key: "doc_date", label: "Invoice Date" },
    { key: "amount", label: "Open Balance", required: true },
  ],
  coa_mapping: [
    { key: "external_code", label: "External Account Code", required: true },
    { key: "external_name", label: "External Account Name" },
    { key: "account_code", label: "BusinessKit GL Code", required: true },
    { key: "account_name", label: "BusinessKit GL Name" },
  ],
};

const IMPORT_KIND_LABELS: Array<{ id: ImportKind; label: string }> = [
  { id: "items", label: "Items (with opening stock & cost)" },
  { id: "customers", label: "Customers" },
  { id: "vendors", label: "Vendors" },
  { id: "vendor_items", label: "Vendor Part Numbers" },
  { id: "customer_items", label: "Customer Part Numbers" },
  { id: "open_sales_orders", label: "Open Sales Orders" },
  { id: "open_purchase_orders", label: "Open Purchase Orders" },
  { id: "open_ap", label: "Open AP (opening journal)" },
  { id: "open_ar", label: "Open AR (opening journal)" },
  { id: "coa_mapping", label: "Chart of Accounts Mapping" },
];

const EXPORT_LISTS: Array<{ id: ExportKind; label: string; desc: string }> = [
  { id: "items", label: "Items", desc: "SKUs, prices, costs, barcodes, HSN" },
  { id: "customers", label: "Customers", desc: "Names, GSTIN, contacts, credit limits" },
  { id: "vendors", label: "Vendors", desc: "Suppliers, terms, GSTIN, addresses" },
  { id: "vendor_items", label: "Vendor Part Numbers", desc: "Vendor SKU & purchase prices" },
  { id: "customer_items", label: "Customer Part Numbers", desc: "Customer SKU & agreed prices" },
  { id: "purchase_orders", label: "Purchase Orders", desc: "All POs & status" },
  { id: "sales_orders", label: "Sales Orders", desc: "All SOs & status" },
  { id: "vendor_bills", label: "Vendor Bills", desc: "All vendor bills & AP dues" },
  { id: "goods_receipts", label: "Goods Receipts", desc: "All GRNs" },
  { id: "invoices", label: "Invoices", desc: "All sales invoices & AR dues" },
  { id: "accounts", label: "Chart of Accounts", desc: "All GL account codes & types" },
];

const CHIP_TONES = {
  green: { bg: "rgba(16,185,129,0.12)", text: "#10b981", border: "rgba(16,185,129,0.3)" },
  amber: { bg: "rgba(245,158,11,0.12)", text: "#f59e0b", border: "rgba(245,158,11,0.3)" },
  red:   { bg: "rgba(239,68,68,0.12)",  text: "#ef4444", border: "rgba(239,68,68,0.3)" },
} as const;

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

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const STYLES = `
  .inv-stats-wrapper { width: 100%; display: flex; flex-direction: column; gap: 0.5rem; margin-bottom: 1rem; box-sizing: border-box; }
  .inv-stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 0.75rem; width: 100%; box-sizing: border-box; align-items: stretch; }
  .inv-stat-card { background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; padding: 0.75rem 1rem; display: flex; flex-direction: column; justify-content: space-between; box-sizing: border-box; }
  .inv-stat-card.warn { border-color: rgba(239,68,68,0.35); }
  .inv-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 0.625rem; margin-bottom: 1rem; flex-wrap: wrap; }
  .inv-toggle { display: flex; background: var(--surface-3); padding: 2px; border-radius: 0.5rem; height: 32px; box-sizing: border-box; align-items: center; }
  .inv-tab { padding: 0 0.875rem; border-radius: 0.375rem; font-size: 0.8125rem; font-weight: 500; display: flex; align-items: center; gap: 0.375rem; height: 100%; border: none; cursor: pointer; white-space: nowrap; transition: background 0.15s, color 0.15s; }
  .inv-tab.active { background: var(--surface-2); color: var(--text-primary); box-shadow: 0 1px 3px rgba(0,0,0,0.12); }
  .inv-tab.inactive { background: transparent; color: var(--text-secondary); }
  .inv-tab.inactive:hover { color: var(--text-primary); }
  .inv-badge { background: var(--button-primary-bg, var(--accent)); color: var(--button-primary-text); border-radius: 0.9rem; padding: 0 0.35rem; font-size: 0.65rem; font-weight: 700; min-width: 1rem; text-align: center; line-height: 1.4; }
  .inv-actions { display: flex; align-items: center; gap: 0.5rem; }
  .inv-btn { display: inline-flex; align-items: center; justify-content: center; gap: 0.4rem; height: 2.25rem; padding: 0 0.875rem; border-radius: 0.375rem; font-size: 0.875rem; cursor: pointer; box-sizing: border-box; white-space: nowrap; transition: all 0.15s ease; }
  .inv-btn-primary { background: var(--button-primary-bg); color: var(--button-primary-text); border: none; font-weight: 600; }
  .inv-btn-secondary { background: var(--surface-2); color: var(--text-secondary); border: 1px solid var(--border); font-weight: 500; }
  .inv-btn-secondary:hover:not(:disabled) { background: var(--surface-3); color: var(--text-primary); }
  .inv-btn:disabled { opacity: 0.55; cursor: not-allowed; }
  @keyframes pb-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
  .pb-refresh-btn { height: 2.25rem; width: 2.25rem; padding: 0; border-radius: 0.375rem; background: var(--surface-2); border: 1px solid var(--border); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
  .pb-refresh-btn:hover:not(:disabled) { background: var(--surface-3); color: var(--text-primary); }
  .pb-refresh-spinning { animation: pb-spin 0.75s linear infinite; }
  .inv-card { background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; overflow: hidden; margin-bottom: 1rem; }
  .inv-card-head { background: var(--surface-3); border-bottom: 1px solid var(--border); padding: 0.625rem 1rem; font-size: 0.75rem; font-weight: 600; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.04em; display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
  .inv-card-body { padding: 1rem; }
  .ie-inp { width: 100%; height: 2.125rem; padding: 0 0.6rem; background: var(--field-fill); border: 1px solid var(--border); border-radius: 0.5rem; color: var(--text-primary); font-size: 0.8125rem; box-sizing: border-box; }
  .ie-inp:focus { outline: none; border-color: var(--accent, #3b82f6); }
  .pb-filter-btn { position: relative; display: inline-flex; flex-direction: row; align-items: center; justify-content: space-between; flex-wrap: nowrap; height: 2.125rem; padding: 0 0.65rem; border-radius: 0.5rem; font-size: 0.8125rem; font-weight: 500; cursor: pointer; box-sizing: border-box; white-space: nowrap; transition: all 0.15s ease; background: var(--field-fill); color: var(--text-primary); border: 1px solid var(--border); gap: 0.35rem; min-width: 0; overflow: hidden; }
  .pb-filter-btn:hover { border-color: var(--border-hover, var(--accent, #3b82f6)); }
  .pb-filter-btn.muted { color: var(--text-secondary); }
  .pb-filter-btn-label { display: inline-block; font-size: 0.8125rem; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; line-height: 1.2; }
  .pb-filter-chevron { margin-left: 0.15rem; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; color: var(--text-secondary); line-height: 1; }
  .pb-filter-overlay-select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; z-index: 2; }
  .ie-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 0.75rem; }
  .inv-table-wrap { width: 100%; overflow-x: auto; }
  .inv-table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
  .inv-table thead tr { background: var(--surface-3); border-bottom: 1px solid var(--border); }
  .inv-table th { padding: 0.625rem 0.75rem; text-align: left; font-weight: 600; color: var(--text-secondary); font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; white-space: nowrap; }
  .inv-table td { padding: 0.625rem 0.75rem; border-bottom: 1px solid var(--border); color: var(--text-primary); vertical-align: middle; }
  .inv-table tbody tr:last-child td { border-bottom: none; }
  .inv-table tbody tr:hover { background: var(--surface-3); }
  .ie-err { padding: 0.625rem 0.875rem; border-radius: 0.5rem; background: rgba(239,68,68,0.12); color: #ef4444; font-size: 0.8125rem; margin-bottom: 0.75rem; border: 1px solid rgba(239,68,68,0.3); font-weight: 500; }
  .ie-ok { padding: 0.625rem 0.875rem; border-radius: 0.5rem; background: rgba(16,185,129,0.12); color: #10b981; font-size: 0.8125rem; margin-bottom: 0.75rem; border: 1px solid rgba(16,185,129,0.3); font-weight: 500; }
  .ie-prog { height: 6px; border-radius: 999px; background: var(--surface-3); overflow: hidden; margin-top: 0.5rem; }
  .ie-prog-fill { height: 100%; background: var(--button-primary-bg, var(--accent, #3b82f6)); transition: width 0.2s; }
  .ie-exp-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 0.75rem; }
  .ie-exp-card { background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; padding: 0.875rem 1rem; display: flex; flex-direction: column; justify-content: space-between; gap: 0.75rem; transition: border-color 0.15s; }
  .ie-exp-card:hover { border-color: var(--accent, #3b82f6); }
  .inv-empty { padding: 2.5rem 1rem; text-align: center; color: var(--text-secondary); font-size: 0.875rem; }
  @media (max-width: 640px) {
    .inv-stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .inv-toolbar { flex-direction: column; align-items: stretch; }
    .inv-toggle { width: 100%; }
    .inv-tab { flex: 1 1 0; justify-content: center; font-size: 0.75rem; padding: 0 0.3rem; }
    .inv-actions { width: 100%; }
    .inv-actions > .inv-btn { flex: 1; }
  }
`;

export default component$(() => {
  useStylesScoped$(STYLES);

  const ctx = useContext(AppContext);
  const tab = useSignal<"import" | "export" | "history">("import");
  const kind = useSignal<ImportKind>("items");
  const filePath = useSignal("");
  const preview = useSignal<ImportPreview | null>(null);
  const mapping = useSignal<Record<string, string>>({});
  const savedMappings = useSignal<Record<string, Record<string, Record<string, string>>>>({});
  const presetName = useSignal("");
  const dryRun = useSignal<ImportBatchReport | null>(null);
  const skipBadRows = useSignal(false);
  const batches = useSignal<ImportBatchReport[]>([]);
  const busy = useSignal(false);
  const refreshing = useSignal(false);
  const errMsg = useSignal("");
  const okMsg = useSignal("");

  const activeJobId = useSignal("");
  const jobPct = useSignal(0);
  const jobMsg = useSignal("");

  const refreshData = $(async () => {
    refreshing.value = true;
    try {
      const [b, m] = await Promise.all([
        shopListImportBatches(50, 0),
        shopGetImportMappings(),
      ]);
      batches.value = b;
      savedMappings.value = m;
    } finally {
      setTimeout(() => { refreshing.value = false; }, 250);
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track, cleanup }) => {
    const pid = track(() => ctx.activeProfileId.value);
    if (!pid) return;
    await refreshData();

    const unProg = await listen<any>("job:progress", (ev) => {
      if (ev.payload?.job_id && ev.payload.job_id === activeJobId.value) {
        jobPct.value = Number(ev.payload.pct ?? 0);
        jobMsg.value = String(ev.payload.message ?? "");
      }
    });
    const unDone = await listen<any>("job:done", async (ev) => {
      if (ev.payload?.job_id && ev.payload.job_id === activeJobId.value) {
        activeJobId.value = "";
        jobPct.value = 100;
        const r = ev.payload.result as ImportBatchReport | undefined;
        okMsg.value = r
          ? `Imported ${r.rows_ok}/${r.rows_total} rows (${r.created} created, ${r.updated} updated, ${r.rows_error} errors)`
          : "Import complete";
        await refreshData();
      }
    });
    const unErr = await listen<any>("job:error", async (ev) => {
      if (ev.payload?.job_id && ev.payload.job_id === activeJobId.value) {
        activeJobId.value = "";
        errMsg.value = String(ev.payload.error ?? "Import failed");
        await refreshData();
      }
    });
    cleanup(() => { unProg(); unDone(); unErr(); });
  });

  const lastBatchErrs = useComputed$(() => batches.value[0]?.rows_error ?? 0);
  const committedCount = useComputed$(() => batches.value.filter((b) => b.status === "committed").length);

  const pickFile = $(async () => {
    errMsg.value = "";
    okMsg.value = "";
    const picked = await open({
      multiple: false,
      filters: [{ name: "Spreadsheets", extensions: ["csv", "tsv", "xlsx", "xls", "ods"] }],
    });
    if (!picked || typeof picked !== "string") return;
    busy.value = true;
    try {
      const p = await shopPreviewImportFile(picked);
      filePath.value = picked;
      preview.value = p;
      dryRun.value = null;
      const auto: Record<string, string> = {};
      const lowerHeaders = new Map(p.headers.map((h) => [h.trim().toLowerCase(), h]));
      for (const f of IMPORT_FIELDS[kind.value]) {
        const hit = lowerHeaders.get(f.key.toLowerCase());
        if (hit) auto[f.key] = hit;
      }
      mapping.value = auto;
    } catch (e: any) {
      errMsg.value = String(e?.message ?? e);
    } finally {
      busy.value = false;
    }
  });

  const runDryRun = $(async () => {
    if (!filePath.value) return;
    busy.value = true;
    errMsg.value = "";
    okMsg.value = "";
    try {
      const rep = await shopImportDryRun(kind.value, filePath.value, JSON.stringify(mapping.value));
      dryRun.value = rep;
      await refreshData();
      if (rep.rows_error === 0) okMsg.value = `Dry run passed: ${rep.rows_ok} row(s) ready to commit.`;
      else errMsg.value = `Dry run found ${rep.rows_error} error row(s) out of ${rep.rows_total}.`;
    } catch (e: any) {
      errMsg.value = String(e?.message ?? e);
    } finally {
      busy.value = false;
    }
  });

  const runCommit = $(async () => {
    if (!dryRun.value || !filePath.value) return;
    busy.value = true;
    errMsg.value = "";
    okMsg.value = "";
    try {
      const res = await shopImportCommit(dryRun.value.id, filePath.value, JSON.stringify(mapping.value), skipBadRows.value);
      activeJobId.value = res.job_id;
      jobPct.value = 5;
      jobMsg.value = "Queued background import job…";
    } catch (e: any) {
      errMsg.value = String(e?.message ?? e);
    } finally {
      busy.value = false;
    }
  });

  const savePreset = $(async () => {
    const name = presetName.value.trim();
    if (!name) return;
    try {
      savedMappings.value = await shopSaveImportMapping(kind.value, name, JSON.stringify(mapping.value));
      presetName.value = "";
      okMsg.value = `Saved column mapping "${name}".`;
    } catch (e: any) {
      errMsg.value = String(e?.message ?? e);
    }
  });

  const exportList = $(async (expKind: ExportKind) => {
    errMsg.value = "";
    okMsg.value = "";
    try {
      const dest = await save({ defaultPath: `${expKind}.csv`, filters: [{ name: "CSV", extensions: ["csv"] }] });
      if (dest && typeof dest === "string") {
        const res = await shopExportListCsv(expKind, dest);
        okMsg.value = `Exported ${res.row_count} rows to ${res.path}`;
      } else {
        const res = await shopExportListCsv(expKind);
        if (res.csv) {
          downloadText(res.filename, res.csv);
          okMsg.value = `Downloaded ${res.filename} (${res.row_count} rows)`;
        }
      }
    } catch (e: any) {
      errMsg.value = String(e?.message ?? e);
    }
  });

  const kindPresets = savedMappings.value[kind.value] ?? {};

  return (
    <>
      {/* ── 1. Stats cards ───────────────────────────────────────────────── */}
      <div class="inv-stats-wrapper">
        <div class="inv-stats-grid">
          <div class="inv-stat-card">
            <div style={{ fontSize: "1.5rem", fontWeight: 700, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums", lineHeight: 1.2 }}>{IMPORT_KIND_LABELS.length}</div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Import Types</div>
          </div>
          <div class="inv-stat-card">
            <div style={{ fontSize: "1.5rem", fontWeight: 700, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums", lineHeight: 1.2 }}>{EXPORT_LISTS.length}</div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Export Lists</div>
          </div>
          <div class="inv-stat-card">
            <div style={{ fontSize: "1.5rem", fontWeight: 700, color: "#10b981", fontVariantNumeric: "tabular-nums", lineHeight: 1.2 }}>{committedCount.value}</div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Committed Batches</div>
          </div>
          <div class={`inv-stat-card ${lastBatchErrs.value > 0 ? "warn" : ""}`}>
            <div style={{ fontSize: "1.5rem", fontWeight: 700, color: lastBatchErrs.value > 0 ? "var(--error)" : "var(--text-primary)", fontVariantNumeric: "tabular-nums", lineHeight: 1.2 }}>{lastBatchErrs.value}</div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Latest Batch Errors</div>
          </div>
        </div>
      </div>

      {/* ── 2. Toolbar ───────────────────────────────────────────────────── */}
      <div class="inv-toolbar">
        <div class="inv-toggle">
          <button type="button" class={`inv-tab ${tab.value === "import" ? "active" : "inactive"}`} onClick$={() => { tab.value = "import"; }}>Import</button>
          <button type="button" class={`inv-tab ${tab.value === "export" ? "active" : "inactive"}`} onClick$={() => { tab.value = "export"; }}>Export</button>
          <button type="button" class={`inv-tab ${tab.value === "history" ? "active" : "inactive"}`} onClick$={() => { tab.value = "history"; }}>
            History
            {batches.value.length > 0 && <span class="inv-badge">{batches.value.length}</span>}
          </button>
        </div>

        <div class="inv-actions">
          <button type="button" class="inv-btn inv-btn-primary" disabled={busy.value} onClick$={pickFile}>
            <LuUpload style={{ width: "0.875rem", height: "0.875rem" }} />
            Choose CSV / Excel
          </button>
          <button type="button" class="pb-refresh-btn" disabled={refreshing.value} title="Refresh batches" onClick$={refreshData}>
            <LuRefreshCw class={refreshing.value ? "pb-refresh-spinning" : ""} style={{ width: "0.875rem", height: "0.875rem" }} />
          </button>
        </div>
      </div>

      {errMsg.value && <div class="ie-err">{errMsg.value}</div>}
      {okMsg.value && <div class="ie-ok">{okMsg.value}</div>}

      {activeJobId.value && (
        <div class="inv-card">
          <div class="inv-card-body">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
              <div style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--text-primary)" }}>{jobMsg.value || "Importing…"} ({jobPct.value}%)</div>
              <button type="button" class="inv-btn inv-btn-secondary" style={{ height: "1.875rem", fontSize: "0.75rem" }} onClick$={async () => { await jobCancel(activeJobId.value); }}>
                <LuX style={{ width: "0.75rem", height: "0.75rem" }} /> Cancel
              </button>
            </div>
            <div class="ie-prog"><div class="ie-prog-fill" style={{ width: `${jobPct.value}%` }} /></div>
          </div>
        </div>
      )}

      {tab.value === "import" && (
        <>
          <div class="inv-card">
            <div class="inv-card-head">Select Import Source</div>
            <div class="inv-card-body">
              <div style={{ display: "flex", gap: "0.75rem", alignItems: "end", flexWrap: "wrap" }}>
                <div style={{ minWidth: "260px", flex: 1 }}>
                  <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 600, marginBottom: "0.25rem", color: "var(--text-secondary)" }}>Target Table / Type</label>
                  <div class="pb-filter-btn" style={{ width: "100%" }}>
                    <span class="pb-filter-btn-label">
                      {IMPORT_KIND_LABELS.find((k) => k.id === kind.value)?.label ?? kind.value}
                    </span>
                    <span class="pb-filter-chevron">
                      <LuChevronDown style={{ width: "0.8rem", height: "0.8rem" }} />
                    </span>
                    <select
                      aria-label="Target import type"
                      class="pb-filter-overlay-select"
                      value={kind.value}
                      onChange$={(e) => { kind.value = (e.currentTarget as HTMLSelectElement).value as ImportKind; dryRun.value = null; mapping.value = {}; }}
                    >
                      {IMPORT_KIND_LABELS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
                    </select>
                  </div>
                </div>
                <button type="button" class="inv-btn inv-btn-secondary" disabled={busy.value} onClick$={pickFile}>
                  <LuUpload style={{ width: "0.875rem", height: "0.875rem" }} /> Pick File
                </button>
              </div>
              {preview.value && (
                <div style={{ marginTop: "0.65rem", fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
                  Loaded <strong style={{ color: "var(--text-primary)" }}>{preview.value.filename}</strong> · {preview.value.total_rows} rows · {(preview.value.file_size_bytes / 1024).toFixed(1)} KB · {preview.value.format.toUpperCase()}
                </div>
              )}
            </div>
          </div>

          {preview.value && (
            <div class="inv-card">
              <div class="inv-card-head">
                <span>Column Mapping</span>
                <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", alignItems: "center", textTransform: "none", letterSpacing: "normal" }}>
                  {Object.keys(kindPresets).length > 0 && (
                    <div class="pb-filter-btn muted" style={{ width: "160px", height: "1.9rem" }}>
                      <span class="pb-filter-btn-label">Load preset…</span>
                      <span class="pb-filter-chevron">
                        <LuChevronDown style={{ width: "0.75rem", height: "0.75rem" }} />
                      </span>
                      <select
                        aria-label="Load saved preset"
                        class="pb-filter-overlay-select"
                        onChange$={(e) => {
                          const k = (e.currentTarget as HTMLSelectElement).value;
                          if (k && kindPresets[k]) mapping.value = { ...kindPresets[k] };
                        }}
                      >
                        <option value="">Load preset…</option>
                        {Object.keys(kindPresets).map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </div>
                  )}
                  <input class="ie-inp" style={{ width: "150px", height: "1.9rem" }} placeholder="Preset name" value={presetName.value} onInput$={(e) => { presetName.value = (e.currentTarget as HTMLInputElement).value; }} />
                  <button type="button" class="inv-btn inv-btn-secondary" style={{ height: "1.9rem", fontSize: "0.75rem" }} onClick$={savePreset}>
                    <LuSave style={{ width: "0.75rem", height: "0.75rem" }} /> Save
                  </button>
                </div>
              </div>
              <div class="inv-card-body">
                <div class="ie-grid">
                  {IMPORT_FIELDS[kind.value].map((f) => (
                    <div key={f.key}>
                      <label style={{ display: "block", fontSize: "0.75rem", color: "var(--text-secondary)", marginBottom: "0.2rem" }}>
                        {f.label}{f.required ? " *" : ""}
                      </label>
                      <div class={`pb-filter-btn ${mapping.value[f.key] ? "" : "muted"}`} style={{ width: "100%" }}>
                        <span class="pb-filter-btn-label">
                          {mapping.value[f.key] || "— unmapped —"}
                        </span>
                        <span class="pb-filter-chevron">
                          <LuChevronDown style={{ width: "0.8rem", height: "0.8rem" }} />
                        </span>
                        <select
                          aria-label={`Map ${f.label}`}
                          class="pb-filter-overlay-select"
                          value={mapping.value[f.key] ?? ""}
                          onChange$={(e) => {
                            const v = (e.currentTarget as HTMLSelectElement).value;
                            mapping.value = { ...mapping.value, [f.key]: v };
                          }}
                        >
                          <option value="">— unmapped —</option>
                          {preview.value!.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", marginTop: "1rem", flexWrap: "wrap" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
                    <input type="checkbox" checked={skipBadRows.value} onChange$={(e) => { skipBadRows.value = (e.currentTarget as HTMLInputElement).checked; }} />
                    Skip bad rows on commit
                  </label>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button type="button" class="inv-btn inv-btn-secondary" disabled={busy.value} onClick$={runDryRun}>Run Dry Run</button>
                    <button type="button" class="inv-btn inv-btn-primary" disabled={busy.value || !dryRun.value || (dryRun.value.rows_error > 0 && !skipBadRows.value) || Boolean(activeJobId.value)} onClick$={runCommit}>Commit Import</button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {dryRun.value && (
            <div class="inv-card">
              <div class="inv-card-head">
                <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                  {dryRun.value.rows_error === 0
                    ? <LuCheckCircle2 style={{ width: "0.9rem", height: "0.9rem", color: "#10b981" }} />
                    : <LuAlertTriangle style={{ width: "0.9rem", height: "0.9rem", color: "#f59e0b" }} />}
                  {`Dry Run: ${dryRun.value.rows_ok} OK · ${dryRun.value.rows_error} Error(s) · ${dryRun.value.rows_total} Total`}
                </span>
                {dryRun.value.rows_error > 0 && (
                  <button type="button" class="inv-btn inv-btn-secondary" style={{ height: "1.9rem", fontSize: "0.75rem" }} onClick$={async () => {
                    const csv = await shopGetImportErrorCsv(dryRun.value!.id);
                    downloadText(`import_errors_${dryRun.value!.id}.csv`, csv);
                  }}>
                    <LuDownload style={{ width: "0.75rem", height: "0.75rem" }} /> Download Error CSV
                  </button>
                )}
              </div>
              {dryRun.value.errors.length > 0 && (
                <div class="inv-table-wrap">
                  <table class="inv-table">
                    <thead><tr><th>Row</th><th>Field</th><th>Message</th><th>Snippet</th></tr></thead>
                    <tbody>
                      {dryRun.value.errors.slice(0, 50).map((er, i) => (
                        <tr key={i}><td>{er.row}</td><td>{er.field}</td><td>{er.message}</td><td style={{ color: "var(--text-secondary)" }}>{er.raw}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {tab.value === "export" && (
        <div class="ie-exp-grid">
          {EXPORT_LISTS.map((ex) => (
            <div key={ex.id} class="ie-exp-card">
              <div>
                <div style={{ fontWeight: 600, fontSize: "0.875rem", color: "var(--text-primary)" }}>{ex.label}</div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>{ex.desc}</div>
              </div>
              <button type="button" class="inv-btn inv-btn-secondary" style={{ height: "2rem", fontSize: "0.8125rem" }} onClick$={() => exportList(ex.id)}>
                <LuDownload style={{ width: "0.8rem", height: "0.8rem" }} /> Export CSV
              </button>
            </div>
          ))}
        </div>
      )}

      {tab.value === "history" && (
        <div class="inv-card">
          {batches.value.length === 0 ? (
            <div class="inv-empty">No import batches yet.</div>
          ) : (
            <div class="inv-table-wrap">
              <table class="inv-table">
                <thead>
                  <tr><th>Date</th><th>Kind</th><th>File</th><th>Status</th><th style={{ textAlign: "right" }}>OK / Total</th><th style={{ textAlign: "right" }}>Errors</th><th></th></tr>
                </thead>
                <tbody>
                  {batches.value.map((b) => (
                    <tr key={b.id}>
                      <td style={{ color: "var(--text-secondary)", whiteSpace: "nowrap" }}>{fmtDateTime(b.created_at)}</td>
                      <td><strong>{b.kind}</strong></td>
                      <td style={{ color: "var(--text-secondary)" }}>{b.filename || "—"}</td>
                      <td><span style={chipStyle(b.status === "committed" ? "green" : b.status === "failed" ? "red" : "amber")}>{b.status}</span></td>
                      <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{`${b.rows_ok} / ${b.rows_total}`}</td>
                      <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{b.rows_error}</td>
                      <td style={{ textAlign: "right" }}>
                        {b.rows_error > 0 && (
                          <button type="button" class="inv-btn inv-btn-secondary" style={{ height: "1.8rem", fontSize: "0.75rem", padding: "0 0.55rem" }} onClick$={async () => {
                            const csv = await shopGetImportErrorCsv(b.id);
                            downloadText(`import_errors_${b.id}.csv`, csv);
                          }}>Errors CSV</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </>
  );
});
