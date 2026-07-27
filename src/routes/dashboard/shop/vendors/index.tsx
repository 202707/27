// src/routes/dashboard/shop/vendors/index.tsx
//
// Phase 3 — Vendor list + Add Vendor slide-over + Vendor detail slide-over
//
// IPC: shop_list_vendors, shop_create_vendor, shop_get_vendor_detail, shop_update_vendor

import {
  component$,
  useSignal,
  useVisibleTask$,
  useComputed$,
  $,
} from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { SlideOver } from "~/components/SlideOver";

interface Vendor {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  gstin?: string;
  payment_terms: string;
  lead_time_days: number;
  credit_used: number;
  is_active: number;
  created_at: number;
}

interface VendorDetail extends Vendor {
  supplied_items: Array<{ item_id: string; item_name: string; purchase_price: number; is_preferred: number }>;
  recent_receipts: Array<{ id: string; doc_number: string; doc_date: number; notes?: string }>;
}

const TERMS = ["immediate", "net7", "net15", "net30", "net60"];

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

export default component$(() => {
  const vendors    = useSignal<Vendor[]>([]);
  const loading    = useSignal(true);
  const search     = useSignal("");
  const showAdd    = useSignal(false);
  const showDetail = useSignal(false);
  const detail     = useSignal<VendorDetail | null>(null);
  const detailBasic  = useSignal<Vendor | null>(null);
  const detailLoading = useSignal(false);
  const saving     = useSignal(false);
  const error      = useSignal<string | null>(null);

  // Add form
  const fname  = useSignal("");
  const fphone = useSignal("");
  const femail = useSignal("");
  const fgstin = useSignal("");
  const fterms = useSignal("immediate");

  const load = $(async () => {
    loading.value = true;
    try { vendors.value = await invoke<Vendor[]>("shop_list_vendors", {}); }
    catch (e) { console.error("[Vendors]", e); }
    finally { loading.value = false; }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => { await load(); });

  const filtered = useComputed$(() => {
    const q = search.value.toLowerCase();
    if (!q) return vendors.value;
    return vendors.value.filter(v =>
      v.name.toLowerCase().includes(q) ||
      (v.phone ?? "").includes(q) ||
      (v.gstin ?? "").toLowerCase().includes(q)
    );
  });

  // Open instantly from row data, load full detail in background
  const openDetail = $((v: Vendor) => {
    detailBasic.value   = v;
    detail.value        = null;
    showDetail.value    = true;
    detailLoading.value = true;
    invoke<VendorDetail>("shop_get_vendor_detail", { vendorId: v.id })
      .then(d  => { detail.value = d; })
      .catch(e => console.error("[VendorDetail]", e))
      .finally(() => { detailLoading.value = false; });
  });

  const handleAdd = $(async () => {
    if (!fname.value.trim()) { error.value = "Name is required"; return; }
    saving.value = true; error.value = null;
    try {
      await invoke("shop_create_vendor", {
        data: {
          name: fname.value.trim(),
          phone: fphone.value.trim() || null,
          email: femail.value.trim() || null,
          gstin: fgstin.value.trim() || null,
          payment_terms: fterms.value,
        },
      });
      showAdd.value = false;
      fname.value = ""; fphone.value = ""; femail.value = "";
      fgstin.value = ""; fterms.value = "immediate";
      await load();
    } catch (e) { error.value = String(e); }
    finally { saving.value = false; }
  });

  const fmtDate = (ts: number) => ts
    ? new Date(ts * 1000).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    : "—";

  const fmtMoney = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <>
      {/* ── Header ── */}
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1.25rem" }}>
        <div style={{ position: "relative", flex: 1, maxWidth: "22rem" }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style={{ position: "absolute", left: "0.65rem", top: "50%", transform: "translateY(-50%)", color: "var(--text-secondary)" }}><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          <input type="search" placeholder="Search vendors…" value={search.value}
            onInput$={(e) => { search.value = (e.target as HTMLInputElement).value; }}
            style={{ ...inp, paddingLeft: "2rem" }} />
        </div>
        <button type="button" onClick$={() => { showAdd.value = !showAdd.value; error.value = null; }}
          style={{ display: "flex", alignItems: "center", gap: "0.4rem", background: "var(--button-primary-bg)", color: "var(--button-primary-text)", border: "none", borderRadius: "0.375rem", padding: "0 1rem", height: "2.375rem", fontSize: "0.875rem", fontWeight: "600", cursor: "pointer" }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Add Vendor
        </button>
      </div>

      {/* ── Add Vendor form (inline) ── */}
      {showAdd.value && (
        <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.5rem", padding: "1.25rem", marginBottom: "1.25rem" }}>
          <div style={{ fontWeight: "600", marginBottom: "1rem", color: "var(--text-primary)" }}>New Vendor</div>
          {error.value && (
            <div style={{ padding: "0.5rem 0.75rem", background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)", borderRadius: "0.375rem", color: "var(--error)", fontSize: "0.8125rem", marginBottom: "1rem" }}>{error.value}</div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem", marginBottom: "0.75rem" }}>
            <div>
              <label style={lbl}>Name *</label>
              <input type="text" value={fname.value} onInput$={(e) => { fname.value = (e.target as HTMLInputElement).value; }} placeholder="e.g. Medico Supplies" style={inp} />
            </div>
            <div>
              <label style={lbl}>Phone</label>
              <input type="tel" value={fphone.value} onInput$={(e) => { fphone.value = (e.target as HTMLInputElement).value; }} placeholder="9876543210" style={inp} />
            </div>
            <div>
              <label style={lbl}>Email</label>
              <input type="email" value={femail.value} onInput$={(e) => { femail.value = (e.target as HTMLInputElement).value; }} placeholder="vendor@email.com" style={inp} />
            </div>
            <div>
              <label style={lbl}>GSTIN</label>
              <input type="text" value={fgstin.value} onInput$={(e) => { fgstin.value = (e.target as HTMLInputElement).value; }} placeholder="22AAAAA0000A1Z5" style={inp} />
            </div>
            <div>
              <label style={lbl}>Payment Terms</label>
              <select value={fterms.value} onChange$={(e) => { fterms.value = (e.target as HTMLSelectElement).value; }} style={{ ...inp, cursor: "pointer" }}>
                {TERMS.map(t => <option key={t} value={t}>{t === "immediate" ? "Immediate" : t.toUpperCase()}</option>)}
              </select>
            </div>
          </div>
          <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
            <button type="button" onClick$={() => { showAdd.value = false; error.value = null; }}
              style={{ padding: "0 1rem", height: "2.25rem", background: "transparent", border: "1px solid var(--border)", borderRadius: "0.375rem", color: "var(--text-secondary)", cursor: "pointer", fontSize: "0.875rem" }}>
              Cancel
            </button>
            <button type="button" disabled={saving.value} onClick$={handleAdd}
              style={{ padding: "0 1.25rem", height: "2.25rem", background: saving.value ? "var(--muted)" : "var(--button-primary-bg)", color: "var(--button-primary-text)", border: "none", borderRadius: "0.375rem", fontSize: "0.875rem", fontWeight: "600", cursor: saving.value ? "not-allowed" : "pointer" }}>
              {saving.value ? "Saving…" : "Save Vendor"}
            </button>
          </div>
        </div>
      )}

      {/* ── List ── */}
      {loading.value ? (
        <div style={{ textAlign: "center", padding: "3rem 0", color: "var(--text-secondary)", fontSize: "0.875rem" }}>Loading vendors…</div>
      ) : filtered.value.length === 0 ? (
        <div style={{ textAlign: "center", padding: "4rem 0" }}>
          <div style={{ fontSize: "2.5rem", marginBottom: "0.5rem" }}>🏪</div>
          <div style={{ fontWeight: "500", color: "var(--text-primary)", marginBottom: "0.25rem" }}>No vendors yet</div>
          <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>Add a vendor to start tracking purchases.</div>
        </div>
      ) : (
        <div style={{ overflowX: "auto", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.5rem" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
            <thead>
              <tr style={{ background: "var(--surface-3)", borderBottom: "1px solid var(--border)" }}>
                {["Name", "Phone", "GSTIN", "Payment Terms", ""].map(h => (
                  <th key={h} style={{ padding: "0.625rem 0.875rem", textAlign: "left", fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.04em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.value.map(v => (
                <tr key={v.id}
                  onClick$={$(() => openDetail(v))}
                  style={{ borderBottom: "1px solid var(--border)", cursor: "pointer", transition: "background 120ms" }}>
                  <td style={{ padding: "0.625rem 0.875rem", fontWeight: "500", color: "var(--text-primary)" }}>{v.name}</td>
                  <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)" }}>{v.phone ?? "—"}</td>
                  <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)", fontFamily: "monospace", fontSize: "0.8125rem" }}>{v.gstin ?? "—"}</td>
                  <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)" }}>{v.payment_terms}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Vendor detail SlideOver — opens instantly */}
      <SlideOver open={showDetail}
        title={detailBasic.value?.name ?? "Vendor"}
        subtitle={detailBasic.value?.phone ?? detailBasic.value?.email ?? ""}
        width="440px">
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>

          {/* Basic stats from row — immediate */}
          {detailBasic.value && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.625rem" }}>
              {[
                { label: "Payment Terms", value: detailBasic.value.payment_terms },
                { label: "GSTIN", value: detailBasic.value.gstin ?? "—" },
              ].map(s => (
                <div key={s.label} style={{ background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.375rem", padding: "0.625rem 0.75rem" }}>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>{s.label}</div>
                  <div style={{ fontSize: "0.9375rem", fontWeight: "600", color: "var(--text-primary)", marginTop: "0.2rem" }}>{s.value}</div>
                </div>
              ))}
            </div>
          )}

          {detailLoading.value ? (
            <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>Loading details…</div>
          ) : detail.value && (
            <>
              {/* Items supplied */}
              <div>
                <div style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.625rem", paddingBottom: "0.5rem", borderBottom: "1px solid var(--border)" }}>Items Supplied</div>
                {detail.value.supplied_items.length === 0 ? (
                  <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>No items linked yet.</div>
                ) : detail.value.supplied_items.map(item => (
                  <div key={item.item_id} style={{ display: "flex", justifyContent: "space-between", padding: "0.5rem 0", borderBottom: "1px solid var(--border)" }}>
                    <span style={{ color: "var(--text-primary)", fontSize: "0.875rem" }}>{item.item_name}{item.is_preferred ? " ⭐" : ""}</span>
                    <span style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>{fmtMoney(item.purchase_price)}</span>
                  </div>
                ))}
              </div>

              {/* Recent receipts */}
              <div>
                <div style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.625rem", paddingBottom: "0.5rem", borderBottom: "1px solid var(--border)" }}>Recent Receipts</div>
                {detail.value.recent_receipts.length === 0 ? (
                  <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>No stock received yet.</div>
                ) : detail.value.recent_receipts.map(r => (
                  <div key={r.id} style={{ display: "flex", justifyContent: "space-between", padding: "0.5rem 0", borderBottom: "1px solid var(--border)" }}>
                    <span style={{ color: "var(--text-primary)", fontSize: "0.875rem" }}>{r.doc_number}</span>
                    <span style={{ color: "var(--text-secondary)", fontSize: "0.8125rem" }}>{fmtDate(r.doc_date)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </SlideOver>
    </>
  );
});
