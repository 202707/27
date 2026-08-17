// src/routes/dashboard/shop/customers/index.tsx
//
// Phase 3 — Customer list + Add Customer + detail slide-out
//
// IPC: shop_list_customers, shop_create_customer, shop_get_customer_detail

import {
  component$,
  useSignal,
  useVisibleTask$,
  useComputed$,
  $,
} from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { SlideOver } from "~/components/SlideOver";

interface Customer {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  gstin?: string;
  pan?: string;
  dl_no?: string;
  billing_addr?: string;
  city?: string;
  state?: string;
  country?: string;
  credit_limit: number;
  credit_used: number;
  loyalty_pts: number;
  total_orders: number;
  total_spent: number;
  is_active: number;
  created_at: number;
}

interface CustomerDetail extends Customer {
  recent_invoices: Array<{ id: string; doc_number: string; doc_date: number; grand_total: number; status: string }>;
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

export default component$(() => {
  const customers     = useSignal<Customer[]>([]);
  const loading       = useSignal(true);
  const search        = useSignal("");
  const showAdd       = useSignal(false);
  const showDetail    = useSignal(false);        // controls SlideOver open state
  const detail        = useSignal<CustomerDetail | null>(null);
  const detailBasic   = useSignal<Customer | null>(null);  // shown instantly from row
  const detailLoading = useSignal(false);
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
  const flimit        = useSignal("0");

  const load = $(async () => {
    loading.value = true;
    try { customers.value = await invoke<Customer[]>("shop_list_customers", {}); }
    catch (e) { console.error("[Customers]", e); }
    finally { loading.value = false; }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => { await load(); });

  const filtered = useComputed$(() => {
    const q = search.value.toLowerCase();
    if (!q) return customers.value;
    return customers.value.filter(c =>
      c.name.toLowerCase().includes(q) ||
      (c.phone ?? "").includes(q) ||
      (c.email ?? "").toLowerCase().includes(q) ||
      (c.gstin ?? "").toLowerCase().includes(q) ||
      (c.dl_no ?? "").toLowerCase().includes(q) ||
      (c.city ?? "").toLowerCase().includes(q)
    );
  });

  // Open detail panel instantly from row data, then fetch full detail in background
  const openDetail = $((c: Customer) => {
    detailBasic.value   = c;
    detail.value        = null;    // clear stale detail
    showDetail.value    = true;    // SlideOver opens NOW — no await
    detailLoading.value = true;
    // Async load in background — panel is already visible
    invoke<CustomerDetail>("shop_get_customer_detail", { customerId: c.id })
      .then(d  => { detail.value = d; })
      .catch(e => console.error("[CustomerDetail]", e))
      .finally(() => { detailLoading.value = false; });
  });

  const handleAdd = $(async () => {
    if (!fname.value.trim()) { error.value = "Name / Firm Name is required"; return; }
    saving.value = true; error.value = null;
    try {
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
          credit_limit: parseFloat(flimit.value) || 0,
        },
      });
      showAdd.value = false;
      fname.value = ""; fphone.value = ""; femail.value = "";
      fgstin.value = ""; fdl_no.value = ""; fpan.value = "";
      fbilling_addr.value = ""; fcity.value = ""; fstate.value = "";
      flimit.value = "0";
      await load();
    } catch (e) { error.value = String(e); }
    finally { saving.value = false; }
  });

  const fmtMoney = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const fmtDate  = (ts: number) => ts
    ? new Date(ts * 1000).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    : "—";

  return (
    <>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1.25rem" }}>
        <div style={{ position: "relative", flex: 1, maxWidth: "22rem" }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style={{ position: "absolute", left: "0.65rem", top: "50%", transform: "translateY(-50%)", color: "var(--text-secondary)" }}><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          <input type="search" placeholder="Search name, phone, GSTIN, DL No, city…" value={search.value}
            onInput$={(e) => { search.value = (e.target as HTMLInputElement).value; }}
            style={{ ...inp, paddingLeft: "2rem" }} />
        </div>
        <button type="button" onClick$={() => { showAdd.value = !showAdd.value; error.value = null; }}
          style={{ display: "flex", alignItems: "center", gap: "0.4rem", background: "var(--button-primary-bg)", color: "var(--button-primary-text)", border: "none", borderRadius: "0.375rem", padding: "0 1rem", height: "2.375rem", fontSize: "0.875rem", fontWeight: "600", cursor: "pointer" }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Add Customer
        </button>
      </div>

      {/* Add form */}
      {showAdd.value && (
        <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.5rem", padding: "1.25rem", marginBottom: "1.25rem" }}>
          <div style={{ fontWeight: "600", marginBottom: "1rem", color: "var(--text-primary)" }}>New Customer / Firm</div>
          {error.value && (
            <div style={{ padding: "0.5rem 0.75rem", background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)", borderRadius: "0.375rem", color: "var(--error)", fontSize: "0.8125rem", marginBottom: "1rem" }}>{error.value}</div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem", marginBottom: "0.75rem" }}>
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
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
              <div>
                <label style={lbl}>City</label>
                <input type="text" value={fcity.value} onInput$={(e) => { fcity.value = (e.target as HTMLInputElement).value; }} placeholder="PATNA" style={inp} />
              </div>
              <div>
                <label style={lbl}>State</label>
                <input type="text" value={fstate.value} onInput$={(e) => { fstate.value = (e.target as HTMLInputElement).value; }} placeholder="BIHAR" style={inp} />
              </div>
            </div>
            <div>
              <label style={lbl}>Credit Limit (₹)</label>
              <input type="number" min="0" value={flimit.value} onInput$={(e) => { flimit.value = (e.target as HTMLInputElement).value; }} placeholder="0" style={inp} />
            </div>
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

      {/* List */}
      {loading.value ? (
        <div style={{ textAlign: "center", padding: "3rem 0", color: "var(--text-secondary)", fontSize: "0.875rem" }}>Loading customers…</div>
      ) : filtered.value.length === 0 ? (
        <div style={{ textAlign: "center", padding: "4rem 0" }}>
          <div style={{ fontSize: "2.5rem", marginBottom: "0.5rem" }}>👥</div>
          <div style={{ fontWeight: "500", color: "var(--text-primary)", marginBottom: "0.25rem" }}>No customers yet</div>
          <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>Add a customer to start tracking orders and loyalty.</div>
        </div>
      ) : (
        <div style={{ overflowX: "auto", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.5rem" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
            <thead>
              <tr style={{ background: "var(--surface-3)", borderBottom: "1px solid var(--border)" }}>
                {["Name / Firm", "Phone / Contact", "GSTIN / DL No", "Location", "Orders", "Total Spent", "Loyalty / Credit"].map(h => (
                  <th key={h} style={{ padding: "0.625rem 0.875rem", textAlign: "left", fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.04em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.value.map(c => (
                <tr key={c.id}
                  onClick$={$(() => openDetail(c))}
                  style={{ borderBottom: "1px solid var(--border)", cursor: "pointer", transition: "background 120ms" }}>
                  <td style={{ padding: "0.625rem 0.875rem", fontWeight: "500", color: "var(--text-primary)" }}>
                    {c.name}
                    {c.pan && <div style={{ fontSize: "0.725rem", color: "var(--text-secondary)" }}>PAN: {c.pan}</div>}
                  </td>
                  <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)" }}>
                    <div>{c.phone ?? "—"}</div>
                    {c.email && <div style={{ fontSize: "0.725rem", color: "var(--text-secondary)" }}>{c.email}</div>}
                  </td>
                  <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)", fontSize: "0.8125rem" }}>
                    {c.gstin && <div style={{ fontWeight: "500", color: "var(--text-primary)" }}>GST: {c.gstin}</div>}
                    {c.dl_no && <div>DL: {c.dl_no}</div>}
                    {!c.gstin && !c.dl_no && <span>—</span>}
                  </td>
                  <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)", fontSize: "0.8125rem" }}>
                    {c.city || c.state ? `${c.city ?? ""}${c.state ? `, ${c.state}` : ""}` : "—"}
                  </td>
                  <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>{c.total_orders}</td>
                  <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums", fontWeight: "500" }}>{fmtMoney(c.total_spent)}</td>
                  <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)", fontVariantNumeric: "tabular-nums", fontSize: "0.8125rem" }}>
                    <div>{c.loyalty_pts.toFixed(0)} pts</div>
                    {c.credit_limit > 0 && <div style={{ fontSize: "0.725rem", color: "var(--text-secondary)" }}>Limit: {fmtMoney(c.credit_limit)}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail SlideOver — opens instantly, detail loads in background */}
      <SlideOver open={showDetail}
        title={detailBasic.value?.name ?? "Customer"}
        subtitle={detailBasic.value?.phone ?? detailBasic.value?.email ?? ""}
        width="440px">
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>

          {/* Compliance & Address Info Card */}
          {detailBasic.value && (detailBasic.value.gstin || detailBasic.value.dl_no || detailBasic.value.pan || detailBasic.value.billing_addr || detailBasic.value.city) && (
            <div style={{ background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.375rem", padding: "0.75rem 0.875rem", fontSize: "0.8125rem" }}>
              <div style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5rem" }}>
                Tax &amp; Address Info
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
                {detailBasic.value.gstin && (
                  <div>
                    <span style={{ color: "var(--text-secondary)" }}>GSTIN: </span>
                    <strong style={{ color: "var(--text-primary)" }}>{detailBasic.value.gstin}</strong>
                  </div>
                )}
                {detailBasic.value.dl_no && (
                  <div>
                    <span style={{ color: "var(--text-secondary)" }}>DL No: </span>
                    <strong style={{ color: "var(--text-primary)" }}>{detailBasic.value.dl_no}</strong>
                  </div>
                )}
                {detailBasic.value.pan && (
                  <div>
                    <span style={{ color: "var(--text-secondary)" }}>PAN: </span>
                    <strong style={{ color: "var(--text-primary)" }}>{detailBasic.value.pan}</strong>
                  </div>
                )}
                {(detailBasic.value.city || detailBasic.value.state) && (
                  <div>
                    <span style={{ color: "var(--text-secondary)" }}>City/State: </span>
                    <strong style={{ color: "var(--text-primary)" }}>{detailBasic.value.city ?? ""}{detailBasic.value.state ? `, ${detailBasic.value.state}` : ""}</strong>
                  </div>
                )}
              </div>
              {detailBasic.value.billing_addr && (
                <div style={{ marginTop: "0.375rem", color: "var(--text-secondary)" }}>
                  <span>Address: </span>
                  <span style={{ color: "var(--text-primary)" }}>{detailBasic.value.billing_addr}</span>
                </div>
              )}
            </div>
          )}

          {/* Stats — available immediately from row */}
          {detailBasic.value && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.625rem" }}>
              {[
                { label: "Total Orders", value: String(detailBasic.value.total_orders) },
                { label: "Total Spent",  value: fmtMoney(detailBasic.value.total_spent) },
                { label: "Loyalty Points", value: `${detailBasic.value.loyalty_pts.toFixed(0)} pts` },
                { label: "Credit Used / Limit", value: `${fmtMoney(detailBasic.value.credit_used)} / ${fmtMoney(detailBasic.value.credit_limit)}` },
              ].map(s => (
                <div key={s.label} style={{ background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.375rem", padding: "0.625rem 0.75rem" }}>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>{s.label}</div>
                  <div style={{ fontSize: "0.9375rem", fontWeight: "600", color: "var(--text-primary)", marginTop: "0.2rem" }}>{s.value}</div>
                </div>
              ))}
            </div>
          )}

          {/* Recent invoices — loads async after panel opens */}
          <div>
            <div style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.625rem", paddingBottom: "0.5rem", borderBottom: "1px solid var(--border)" }}>Recent Invoices</div>
            {detailLoading.value ? (
              <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", padding: "0.5rem 0" }}>Loading invoices…</div>
            ) : !detail.value ? null
              : detail.value.recent_invoices.length === 0 ? (
              <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>No invoices yet.</div>
            ) : detail.value.recent_invoices.map(inv => (
              <div key={inv.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.5rem 0", borderBottom: "1px solid var(--border)" }}>
                <div>
                  <div style={{ fontWeight: "500", color: "var(--text-primary)", fontSize: "0.875rem" }}>{inv.doc_number}</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>{fmtDate(inv.doc_date)}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontWeight: "600", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums", fontSize: "0.875rem" }}>{fmtMoney(inv.grand_total)}</div>
                  <div style={{ fontSize: "0.7rem", color: "var(--text-secondary)", textTransform: "uppercase" }}>{inv.status}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </SlideOver>
    </>
  );
});
