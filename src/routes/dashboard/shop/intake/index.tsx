// src/routes/dashboard/shop/intake/index.tsx
//
// PO Desk Phase 4 — Document Intake Desk styled identically to Shop Inventory (inventory/index.tsx).
// Tabs: Needs Review | Approved | Rejected | Failed
// Upload uses tauri-plugin-dialog open() to pass a local file path (zero base64 IPC).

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
import { open } from "@tauri-apps/plugin-dialog";
import { listen } from "@tauri-apps/api/event";
import { AppContext } from "~/lib/app-context";
import { SlideOver } from "~/components/SlideOver";
import {
  intakeFailStuckJobs,
  intakeList,
  intakeUpload,
  intakePrepare,
  intakeCorrectMatch,
  intakeUpdatePrepared,
  intakeApprove,
  intakeReject,
  jobCancel,
} from "~/lib/ipc";
import type { IntakeRow, IntakeWarning, PreparedDraft } from "~/lib/types";
import { fmtDateTime, fmtMoney } from "~/lib/fin-format";
import {
  LuUpload,
  LuRefreshCw,
  LuCheckCircle2,
  LuAlertTriangle,
  LuFileText,
  LuSearch,
  LuChevronDown,
  LuX,
  LuEye,
} from "@qwikest/icons/lucide";

interface ItemOpt { id: string; name: string; sku?: string | null; }
interface AccountOpt { id: string; name: string; account_code?: string | null; account_type: string; }
interface PartyOpt { id: string; name: string; }

const intakeCache: { profileId: string; rows: IntakeRow[] } = { profileId: "", rows: [] };

const CHIP_TONES = {
  green: { bg: "rgba(16,185,129,0.12)", text: "#10b981", border: "rgba(16,185,129,0.3)" },
  amber: { bg: "rgba(245,158,11,0.12)", text: "#f59e0b", border: "rgba(245,158,11,0.3)" },
  red:   { bg: "rgba(239,68,68,0.12)",  text: "#ef4444", border: "rgba(239,68,68,0.3)" },
  blue:  { bg: "rgba(59,130,246,0.12)", text: "#3b82f6", border: "rgba(59,130,246,0.3)" },
  slate: { bg: "rgba(100,116,139,0.12)", text: "var(--text-secondary)", border: "var(--border)" },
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

const statusTone = (status: string): keyof typeof CHIP_TONES => {
  if (status === "approved") return "green";
  if (status === "review" || status === "extracted") return "amber";
  if (status === "failed" || status === "rejected") return "red";
  return "slate";
};

const matchTone = (m: string): keyof typeof CHIP_TONES => {
  if (["party_sku", "barcode", "sku", "exact_name"].includes(m)) return "green";
  if (m === "manual") return "blue";
  if (m === "fuzzy") return "amber";
  return "red";
};

const STYLES = `
  .inv-stats-wrapper { width: 100%; display: flex; flex-direction: column; gap: 0.5rem; margin-bottom: 1rem; box-sizing: border-box; }
  .inv-stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 0.75rem; width: 100%; box-sizing: border-box; align-items: stretch; }
  .inv-stat-card { background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; padding: 0.75rem 1rem; display: flex; flex-direction: column; justify-content: space-between; cursor: pointer; transition: all 0.15s ease; box-sizing: border-box; }
  .inv-stat-card:hover { border-color: var(--accent, #3b82f6); background: var(--surface-3); transform: translateY(-1px); }
  .inv-stat-card.warn { border-color: rgba(239,68,68,0.35); }
  .inv-toolbar { display: flex; align-items: center; gap: 0.625rem; margin-bottom: 1rem; flex-wrap: wrap; }
  .pb-toolbar-filters { display: flex; align-items: center; gap: 0.375rem; flex-wrap: wrap; flex: 1 1 auto; min-width: 0; }
  .pb-filter-search { position: relative; width: 13.5rem; min-width: 10rem; flex-shrink: 1; }
  .pb-filter-input { width: 100%; height: 2rem; padding: 0 0.6rem 0 1.85rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; color: var(--text-primary); font-size: 0.75rem; outline: none; box-sizing: border-box; }
  .pb-filter-input:focus { border-color: var(--accent, #3b82f6); }
  .pb-filter-btn { position: relative; display: inline-flex; align-items: center; justify-content: space-between; gap: 0.3rem; height: 2rem; padding: 0 0.6rem; border-radius: 0.5rem; font-size: 0.75rem; font-weight: 500; cursor: pointer; white-space: nowrap; background: var(--field-fill); color: var(--text-primary); border: 1px solid var(--border); overflow: hidden; box-sizing: border-box; min-width: 0; }
  .pb-filter-btn.muted { color: var(--text-secondary); }
  .pb-filter-btn:hover { border-color: var(--border-hover, var(--accent, #3b82f6)); }
  .pb-filter-btn-label { display: inline-block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
  .pb-filter-overlay-select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; z-index: 2; }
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
  .inv-action-btn { padding: 0.375rem 0.625rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; cursor: pointer; display: inline-flex; align-items: center; gap: 0.35rem; color: var(--text-secondary); font-size: 0.75rem; font-weight: 500; }
  .inv-action-btn:hover { background: var(--surface-3); color: var(--text-primary); border-color: var(--accent, #3b82f6); }
  .dk-progress { margin-bottom: 1rem; padding: 0.75rem 1rem; border-radius: 0.5rem; border: 1px solid var(--border); background: var(--surface-2); display: flex; align-items: center; justify-content: space-between; gap: 1rem; font-size: 0.8125rem; }
  .dk-bar { flex: 1; height: 6px; border-radius: 999px; background: var(--surface-3); overflow: hidden; }
  .dk-bar-fill { height: 100%; background: var(--button-primary-bg, var(--accent, #3b82f6)); transition: width 0.2s; }
  .dk-split { display: grid; grid-template-columns: 1fr 1.35fr; gap: 1rem; align-items: start; }
  .dk-pane { border: 1px solid var(--border); border-radius: 0.5rem; padding: 0.875rem; background: var(--surface-3); }
  .dk-inp { width: 100%; height: 2rem; padding: 0 0.55rem; background: var(--field-fill); border: 1px solid var(--border); border-radius: 0.5rem; color: var(--text-primary); font-size: 0.75rem; box-sizing: border-box; font-family: inherit; }
  .dk-err { margin-bottom: 0.75rem; padding: 0.625rem 0.875rem; border-radius: 0.5rem; background: rgba(239,68,68,0.12); color: #ef4444; border: 1px solid rgba(239,68,68,0.3); font-size: 0.8125rem; font-weight: 500; }
  .dk-ok { margin-bottom: 0.75rem; padding: 0.625rem 0.875rem; border-radius: 0.5rem; background: rgba(16,185,129,0.12); color: #10b981; border: 1px solid rgba(16,185,129,0.3); font-size: 0.8125rem; font-weight: 500; }
  .inv-empty { padding: 2.5rem 1rem; text-align: center; color: var(--text-secondary); font-size: 0.875rem; }
  @media (max-width: 900px) { .dk-split { grid-template-columns: 1fr; } }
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
  const tab = useSignal<"review" | "approved" | "rejected" | "failed">("review");
  const uploadKind = useSignal<"vendor_invoice" | "customer_po">("vendor_invoice");
  const search = useSignal("");
  const rows = useSignal<IntakeRow[]>([]);
  const loading = useSignal(false);
  const busy = useSignal(false);
  const errMsg = useSignal("");
  const okMsg = useSignal("");

  const activeJobId = useSignal("");
  const jobPct = useSignal(0);
  const jobMsg = useSignal("");

  const showReview = useSignal(false);
  const selectedRow = useSignal<IntakeRow | null>(null);
  const draft = useSignal<PreparedDraft | null>(null);
  const warnings = useSignal<IntakeWarning[]>([]);
  const rejectReason = useSignal("");

  const items = useSignal<ItemOpt[]>([]);
  const accounts = useSignal<AccountOpt[]>([]);
  const customers = useSignal<PartyOpt[]>([]);
  const vendors = useSignal<PartyOpt[]>([]);

  const reload = $(async (pid: string | null) => {
    if (!pid) return;
    loading.value = true;
    try {
      const list = await intakeList(undefined, 200, 0);
      rows.value = list;
      intakeCache.profileId = pid;
      intakeCache.rows = list;
    } finally {
      setTimeout(() => { loading.value = false; }, 250);
    }
  });

  const ensureLookups = $(async () => {
    if (items.value.length > 0 && accounts.value.length > 0) return;
    const [its, accs, custs, vends] = await Promise.all([
      invoke<ItemOpt[]>("shop_list_items", { limit: 200 }).catch(() => []),
      invoke<AccountOpt[]>("fin_list_accounts").catch(() => []),
      invoke<PartyOpt[]>("shop_list_customers", { limit: 200 }).catch(() => []),
      invoke<PartyOpt[]>("shop_list_vendors").catch(() => []),
    ]);
    items.value = its;
    accounts.value = accs.filter((a) => a.account_type === "expense" || a.account_type === "asset");
    customers.value = custs;
    vendors.value = vends;
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track, cleanup }) => {
    const pid = track(() => ctx.activeProfileId.value);
    if (!pid) return;
    if (intakeCache.profileId === pid) {
      rows.value = intakeCache.rows;
    }
    await intakeFailStuckJobs();
    await reload(pid);

    const u1 = await listen<any>("job:progress", (ev) => {
      if (activeJobId.value && ev.payload?.job_id !== activeJobId.value) return;
      jobPct.value = ev.payload?.pct ?? 0;
      jobMsg.value = ev.payload?.message ?? "";
    });
    const u2 = await listen<any>("job:done", async (ev) => {
      if (activeJobId.value && ev.payload?.job_id !== activeJobId.value) return;
      activeJobId.value = "";
      jobPct.value = 100;
      okMsg.value = "Document ready for review";
      await reload(ctx.activeProfileId.value);
      tab.value = "review";
    });
    const u3 = await listen<any>("job:error", async (ev) => {
      if (activeJobId.value && ev.payload?.job_id !== activeJobId.value) return;
      activeJobId.value = "";
      errMsg.value = String(ev.payload?.error ?? "Extraction failed");
      await reload(ctx.activeProfileId.value);
    });
    cleanup(() => { u1(); u2(); u3(); });
  });

  const reviewCount = useComputed$(() => rows.value.filter((r) => r.status === "review" || r.status === "extracted").length);
  const approvedCount = useComputed$(() => rows.value.filter((r) => r.status === "approved").length);
  const rejectedCount = useComputed$(() => rows.value.filter((r) => r.status === "rejected").length);
  const failedCount = useComputed$(() => rows.value.filter((r) => r.status === "failed").length);

  const visibleRows = useComputed$(() => {
    const q = search.value.toLowerCase().trim();
    return rows.value.filter((r) => {
      if (tab.value === "review" && !(r.status === "review" || r.status === "extracted")) return false;
      if (tab.value !== "review" && r.status !== tab.value) return false;
      if (!q) return true;
      return (
        r.kind.toLowerCase().includes(q) ||
        r.source.toLowerCase().includes(q) ||
        (r.policy_decision ?? "").toLowerCase().includes(q) ||
        (r.source_ref ?? "").toLowerCase().includes(q) ||
        (r.error ?? "").toLowerCase().includes(q)
      );
    });
  });

  const handleUpload = $(async () => {
    errMsg.value = "";
    const picked = await open({
      multiple: false,
      filters: [{ name: "Documents", extensions: ["pdf", "png", "jpg", "jpeg", "webp"] }],
    });
    if (!picked || typeof picked !== "string") return;
    busy.value = true;
    try {
      const res = await intakeUpload(picked, uploadKind.value, false);
      activeJobId.value = res.job_id;
      jobPct.value = 10;
      jobMsg.value = "Queued background extraction…";
    } catch (e: any) {
      errMsg.value = String(e?.message ?? e);
    } finally {
      busy.value = false;
    }
  });

  const openReview = $(async (row: IntakeRow) => {
    await ensureLookups();
    let target = row;
    if (!target.prepared_json && target.status === "extracted") {
      try {
        target = await intakePrepare(target.id);
      } catch (e: any) {
        errMsg.value = String(e?.message ?? e);
      }
    }
    selectedRow.value = target;
    try {
      draft.value = target.prepared_json ? (JSON.parse(target.prepared_json) as PreparedDraft) : null;
    } catch {
      draft.value = null;
    }
    try {
      warnings.value = JSON.parse(target.warnings_json || "[]") as IntakeWarning[];
    } catch {
      warnings.value = [];
    }
    rejectReason.value = "";
    showReview.value = true;
  });

  return (
    <>
      {/* ── 1. Stats cards ───────────────────────────────────────────────── */}
      <div class="inv-stats-wrapper">
        <div class="inv-stats-grid">
          <div class={`inv-stat-card ${reviewCount.value > 0 ? "warn" : ""}`} onClick$={() => { tab.value = "review"; }}>
            <div style={{ fontSize: "1.5rem", fontWeight: 700, color: reviewCount.value > 0 ? "#f59e0b" : "var(--text-primary)", fontVariantNumeric: "tabular-nums", lineHeight: 1.2 }}>{reviewCount.value}</div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Needs Review</div>
          </div>
          <div class="inv-stat-card" onClick$={() => { tab.value = "approved"; }}>
            <div style={{ fontSize: "1.5rem", fontWeight: 700, color: "#10b981", fontVariantNumeric: "tabular-nums", lineHeight: 1.2 }}>{approvedCount.value}</div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Approved</div>
          </div>
          <div class="inv-stat-card" onClick$={() => { tab.value = "rejected"; }}>
            <div style={{ fontSize: "1.5rem", fontWeight: 700, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums", lineHeight: 1.2 }}>{rejectedCount.value}</div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Rejected</div>
          </div>
          <div class={`inv-stat-card ${failedCount.value > 0 ? "warn" : ""}`} onClick$={() => { tab.value = "failed"; }}>
            <div style={{ fontSize: "1.5rem", fontWeight: 700, color: failedCount.value > 0 ? "var(--error)" : "var(--text-primary)", fontVariantNumeric: "tabular-nums", lineHeight: 1.2 }}>{failedCount.value}</div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Failed</div>
          </div>
        </div>
      </div>

      {/* ── 2. Toolbar ───────────────────────────────────────────────────── */}
      <div class="inv-toolbar">
        <div class="pb-toolbar-filters">
          <div class="pb-filter-search">
            <LuSearch style={{ position: "absolute", left: "0.55rem", top: "50%", transform: "translateY(-50%)", width: "0.8rem", height: "0.8rem", color: "var(--text-secondary)", pointerEvents: "none" }} />
            <input
              type="search"
              class="pb-filter-input"
              placeholder="Search source, ref, policy…"
              value={search.value}
              onInput$={(e) => { search.value = (e.currentTarget as HTMLInputElement).value; }}
            />
          </div>
          <div class="pb-filter-btn" title="Document type for upload">
            <span>{uploadKind.value === "vendor_invoice" ? "Vendor Invoice" : "Customer PO"}</span>
            <LuChevronDown style={{ width: "0.75rem", height: "0.75rem", color: "var(--text-secondary)" }} />
            <select
              class="pb-filter-overlay-select"
              value={uploadKind.value}
              onChange$={(e) => {
                uploadKind.value = (e.currentTarget as HTMLSelectElement).value as "vendor_invoice" | "customer_po";
              }}
            >
              <option value="vendor_invoice">Vendor Invoice</option>
              <option value="customer_po">Customer PO</option>
            </select>
          </div>
        </div>

        <div class="inv-toggle">
          {([
            { id: "review", label: "Review", count: reviewCount.value },
            { id: "approved", label: "Approved", count: approvedCount.value },
            { id: "rejected", label: "Rejected", count: rejectedCount.value },
            { id: "failed", label: "Failed", count: failedCount.value },
          ] as const).map((t) => (
            <button key={t.id} type="button" class={`inv-tab ${tab.value === t.id ? "active" : "inactive"}`} onClick$={() => { tab.value = t.id; }}>
              {t.label}
              {t.count > 0 && <span class="inv-badge">{t.count}</span>}
            </button>
          ))}
        </div>

        <div class="inv-actions">
          <button type="button" class="inv-btn inv-btn-primary" disabled={busy.value} onClick$={handleUpload}>
            <LuUpload style={{ width: "0.875rem", height: "0.875rem" }} />
            Upload PDF / Image
          </button>
          <button type="button" class="pb-refresh-btn" disabled={loading.value} title="Refresh queue" onClick$={() => reload(ctx.activeProfileId.value)}>
            <LuRefreshCw class={loading.value ? "pb-refresh-spinning" : ""} style={{ width: "0.875rem", height: "0.875rem" }} />
          </button>
        </div>
      </div>

      {errMsg.value && <div class="dk-err">{errMsg.value}</div>}
      {okMsg.value && <div class="dk-ok">{okMsg.value}</div>}

      {activeJobId.value && (
        <div class="dk-progress">
          <span>{jobMsg.value || "Processing…"}</span>
          <div class="dk-bar"><div class="dk-bar-fill" style={{ width: `${jobPct.value}%` }} /></div>
          <button type="button" class="inv-btn inv-btn-secondary" style={{ height: "1.875rem", fontSize: "0.75rem" }} onClick$={() => jobCancel(activeJobId.value)}>
            <LuX style={{ width: "0.75rem", height: "0.75rem" }} /> Cancel
          </button>
        </div>
      )}

      {/* ── 3. Table card ────────────────────────────────────────────────── */}
      <div class="inv-table-card">
        {visibleRows.value.length === 0 ? (
          <div class="inv-empty">No documents in this queue. Upload a PDF or image to extract.</div>
        ) : (
          <div class="inv-table-wrap">
            <table class="inv-table">
              <thead>
                <tr>
                  <th>Document Type</th>
                  <th>Source</th>
                  <th>Policy</th>
                  <th>Created</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.value.map((r) => (
                  <tr key={r.id} class="inv-table-row" onClick$={() => openReview(r)}>
                    <td><strong>{r.kind === "customer_po" ? "Customer PO" : "Vendor Invoice"}</strong></td>
                    <td><span style={chipStyle("slate")}>{r.source}</span></td>
                    <td style={{ color: "var(--text-secondary)" }}>{r.policy_decision || "—"}</td>
                    <td style={{ color: "var(--text-secondary)", whiteSpace: "nowrap" }}>{fmtDateTime(r.created_at)}</td>
                    <td>
                      {r.error ? (
                        <span style={{ color: "#ef4444", fontSize: "0.75rem" }}>{r.error.slice(0, 60)}</span>
                      ) : (
                        <span style={chipStyle(statusTone(r.status))}>{r.status}</span>
                      )}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button type="button" class="inv-action-btn" onClick$={(e) => { e.stopPropagation(); openReview(r); }}>
                        <LuEye style={{ width: "0.8rem", height: "0.8rem" }} /> Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Review SlideOver ─────────────────────────────────────────────── */}
      <SlideOver open={showReview} title={selectedRow.value ? `Review ${selectedRow.value.kind === "customer_po" ? "Customer PO" : "Vendor Invoice"}` : "Review"} width="1080px">
        {selectedRow.value && !draft.value && (
          <div class="dk-pane">
            <div style={{ fontWeight: 600, fontSize: "0.875rem", marginBottom: "0.4rem", color: "var(--text-primary)" }}>
              {selectedRow.value.status === "failed" ? "Extraction Failed" : "No Prepared Draft Yet"}
            </div>
            {selectedRow.value.error && (
              <div class="dk-err">{selectedRow.value.error}</div>
            )}
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginBottom: "0.5rem" }}>
              {`Status: ${selectedRow.value.status} · Source: ${selectedRow.value.source} · Provider: ${selectedRow.value.provider || "—"}`}
            </div>
            {selectedRow.value.extracted_json && (
              <pre style={{ fontSize: "0.7rem", maxHeight: "360px", overflow: "auto", background: "var(--surface-2)", padding: "0.6rem", borderRadius: "0.375rem", border: "1px solid var(--border)", whiteSpace: "pre-wrap", color: "var(--text-primary)" }}>
                {selectedRow.value.extracted_json}
              </pre>
            )}
          </div>
        )}
        {selectedRow.value && draft.value && (
          <div class="dk-split">
            <div class="dk-pane">
              <div style={{ fontWeight: 600, fontSize: "0.8125rem", marginBottom: "0.5rem", display: "flex", alignItems: "center", gap: "0.35rem", color: "var(--text-primary)" }}>
                <LuFileText style={{ width: "0.875rem", height: "0.875rem" }} /> Original Document
              </div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginBottom: "0.4rem", wordBreak: "break-all" }}>
                {selectedRow.value.source_ref || selectedRow.value.media_id || "Uploaded via agent"}
              </div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginBottom: "0.5rem" }}>
                Provider: {selectedRow.value.provider || "—"} · Model: {selectedRow.value.model || "—"}
              </div>
              <pre style={{ fontSize: "0.7rem", maxHeight: "420px", overflow: "auto", background: "var(--surface-2)", padding: "0.6rem", borderRadius: "0.375rem", border: "1px solid var(--border)", whiteSpace: "pre-wrap", color: "var(--text-primary)" }}>
                {selectedRow.value.extracted_json || "{}"}
              </pre>
            </div>

            <div>
              {warnings.value.length > 0 && (
                <div style={{ marginBottom: "0.75rem", padding: "0.625rem 0.75rem", borderRadius: "0.5rem", background: "rgba(245,158,11,0.12)", border: "1px solid rgba(245,158,11,0.3)", fontSize: "0.75rem" }}>
                  <div style={{ fontWeight: 600, display: "flex", alignItems: "center", gap: "0.35rem", marginBottom: "0.25rem", color: "#f59e0b" }}>
                    <LuAlertTriangle style={{ width: "0.85rem", height: "0.85rem" }} /> Warnings ({warnings.value.length})
                  </div>
                  {warnings.value.map((w, i) => (
                    <div key={i} style={{ color: w.blocking ? "#ef4444" : "var(--text-secondary)" }}>
                      {`${w.blocking ? "[BLOCKING] " : ""}${w.message}`}
                    </div>
                  ))}
                </div>
              )}

              <div style={{ marginBottom: "0.75rem" }}>
                <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 600, marginBottom: "0.25rem", color: "var(--text-secondary)" }}>
                  {draft.value.kind === "customer_po" ? "Customer" : "Vendor"}
                </label>
                <div class={`pb-filter-btn ${draft.value.party_id ? "" : "muted"}`} style={{ width: "100%" }}>
                  <span class="pb-filter-btn-label">
                    {(() => {
                      const list = draft.value!.kind === "customer_po" ? customers.value : vendors.value;
                      return list.find((p) => p.id === draft.value!.party_id)?.name
                        || `Select ${draft.value!.kind === "customer_po" ? "customer" : "vendor"}… (${draft.value!.party_name})`;
                    })()}
                  </span>
                  <LuChevronDown style={{ width: "0.75rem", height: "0.75rem", color: "var(--text-secondary)", flexShrink: 0 }} />
                  <select
                    aria-label="Party"
                    class="pb-filter-overlay-select"
                    value={draft.value.party_id || ""}
                    onChange$={(e) => {
                      const id = (e.currentTarget as HTMLSelectElement).value;
                      draft.value = { ...draft.value!, party_id: id || null };
                    }}
                  >
                    <option value="">{`Select ${draft.value.kind === "customer_po" ? "customer" : "vendor"}… (${draft.value.party_name})`}</option>
                    {(draft.value.kind === "customer_po" ? customers.value : vendors.value).map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: "grid", gap: "0.4rem", marginBottom: "0.75rem" }}>
                {draft.value.lines.map((l) => (
                  <div key={l.line_no} style={{ padding: "0.55rem 0.65rem", borderRadius: "0.5rem", border: "1px solid var(--border)", background: "var(--surface-2)", fontSize: "0.75rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.3rem", gap: "0.5rem", alignItems: "center" }}>
                      <strong>{`${l.line_no}. ${l.description}`}</strong>
                      <span style={chipStyle(matchTone(l.match_type))}>{l.match_type.replace(/_/g, " ")}</span>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "0.4rem", alignItems: "center" }}>
                      <div class={`pb-filter-btn ${l.item_id ? "" : "muted"}`} style={{ width: "100%" }}>
                        <span class="pb-filter-btn-label">
                          {(() => {
                            const it = items.value.find((x) => x.id === l.item_id);
                            return it ? `${it.name}${it.sku ? ` (${it.sku})` : ""}` : "Pick matching item…";
                          })()}
                        </span>
                        <LuChevronDown style={{ width: "0.75rem", height: "0.75rem", color: "var(--text-secondary)", flexShrink: 0 }} />
                        <select
                          aria-label="Matching item"
                          class="pb-filter-overlay-select"
                          value={l.item_id || ""}
                          onChange$={async (e) => {
                            const iid = (e.currentTarget as HTMLSelectElement).value;
                            if (!iid || !selectedRow.value) return;
                            const updated = await intakeCorrectMatch(selectedRow.value.id, l.line_no, iid, true);
                            selectedRow.value = updated;
                            if (updated.prepared_json) draft.value = JSON.parse(updated.prepared_json) as PreparedDraft;
                          }}
                        >
                          <option value="">Pick matching item…</option>
                          {items.value.map((it) => (
                            <option key={it.id} value={it.id}>{`${it.name}${it.sku ? ` (${it.sku})` : ""}`}</option>
                          ))}
                        </select>
                      </div>
                      <span style={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{`${l.qty} × ${fmtMoney(l.unit_price)}`}</span>
                    </div>
                  </div>
                ))}

                {draft.value.expense_lines.map((e, idx) => (
                  <div key={`exp-${idx}`} style={{ padding: "0.55rem 0.65rem", borderRadius: "0.5rem", border: "1px solid var(--border)", background: "var(--surface-2)", fontSize: "0.75rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.3rem" }}>
                      <strong>{`Expense: ${e.description}`}</strong>
                      <span style={{ fontVariantNumeric: "tabular-nums" }}>{fmtMoney(e.amount)}</span>
                    </div>
                    <div class={`pb-filter-btn ${e.gl_account_id ? "" : "muted"}`} style={{ width: "100%" }}>
                      <span class="pb-filter-btn-label">
                        {(() => {
                          const a = accounts.value.find((x) => x.id === e.gl_account_id);
                          return a ? `${a.account_code ? `${a.account_code} — ` : ""}${a.name}` : "Select GL account…";
                        })()}
                      </span>
                      <LuChevronDown style={{ width: "0.75rem", height: "0.75rem", color: "var(--text-secondary)", flexShrink: 0 }} />
                      <select
                        aria-label="GL account"
                        class="pb-filter-overlay-select"
                        value={e.gl_account_id || ""}
                        onChange$={(ev) => {
                          const gid = (ev.currentTarget as HTMLSelectElement).value;
                          draft.value = {
                            ...draft.value!,
                            expense_lines: draft.value!.expense_lines.map((x, i) =>
                              i === idx ? { ...x, gl_account_id: gid || null, gl_source: "manual" } : x
                            ),
                          };
                        }}
                      >
                        <option value="">Select GL account…</option>
                        {accounts.value.map((a) => (
                          <option key={a.id} value={a.id}>{`${a.account_code ? `${a.account_code} — ` : ""}${a.name}`}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "0.75rem" }}>
                <button type="button" class="inv-btn inv-btn-secondary" disabled={busy.value} onClick$={async () => {
                  if (!selectedRow.value || !draft.value) return;
                  await intakeUpdatePrepared(selectedRow.value.id, JSON.stringify(draft.value));
                  okMsg.value = "Draft saved";
                }}>Save Draft</button>
                <button type="button" class="inv-btn inv-btn-primary" disabled={busy.value || selectedRow.value.status === "approved"} onClick$={async () => {
                  if (!selectedRow.value || !draft.value) return;
                  busy.value = true;
                  try {
                    await intakeUpdatePrepared(selectedRow.value.id, JSON.stringify(draft.value));
                    const res = await intakeApprove(selectedRow.value.id);
                    showReview.value = false;
                    okMsg.value = `Created ${res.doc_number} (${res.doc_type})`;
                    await reload(ctx.activeProfileId.value);
                  } catch (e: any) {
                    errMsg.value = String(e?.message ?? e);
                  } finally {
                    busy.value = false;
                  }
                }}>
                  <LuCheckCircle2 style={{ width: "0.875rem", height: "0.875rem" }} /> Approve & Create Draft
                </button>
              </div>

              <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.75rem" }}>
                <input class="dk-inp" style={{ height: "2.25rem" }} placeholder="Rejection reason" value={rejectReason.value} onInput$={(e) => { rejectReason.value = (e.currentTarget as HTMLInputElement).value; }} />
                <button type="button" class="inv-btn inv-btn-danger" disabled={busy.value} onClick$={async () => {
                  if (!selectedRow.value) return;
                  await intakeReject(selectedRow.value.id, rejectReason.value.trim() || "Rejected in review");
                  showReview.value = false;
                  await reload(ctx.activeProfileId.value);
                }}>Reject</button>
              </div>
            </div>
          </div>
        )}
      </SlideOver>
    </>
  );
});
