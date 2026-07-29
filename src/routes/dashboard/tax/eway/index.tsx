// src/routes/dashboard/tax/eway/index.tsx
// E-Way Bill log — generate and track bills for goods movement.
// All buttons use .btn .btn-primary / .btn-secondary for dark-mode safety.

import { component$, useSignal, useVisibleTask$, $ } from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";

const fmtDate = (ts: number) => new Date(ts * 1000).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

const MODES = ["road", "rail", "air", "ship"];

export default component$(() => {
  const bills     = useSignal<any[]>([]);
  const loading   = useSignal(true);
  const showForm  = useSignal(false);
  const invoices  = useSignal<any[]>([]);
  const saving    = useSignal(false);
  const err       = useSignal<string | null>(null);

  const form = useSignal({
    document_id:    "",
    vehicle_number: "",
    transport_mode: "road",
    distance_km:    "",
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    try {
      const inv = await invoke("shop_list_invoices", { filters: { limit: 100 } }) as any[];
      invoices.value = Array.isArray(inv) ? inv : [];
    } catch { /* noop */ }
    loading.value = false;
  });

  const handleGenerate = $(async () => {
    if (!form.value.document_id) { err.value = "Select an invoice first."; return; }
    saving.value = true;
    err.value = null;
    try {
      const bill = await invoke("fin_generate_eway_bill", {
        args: {
          document_id:    form.value.document_id,
          vehicle_number: form.value.vehicle_number || null,
          transport_mode: form.value.transport_mode,
          distance_km:    parseFloat(form.value.distance_km) || null,
        },
      }) as any;
      bills.value = [bill, ...bills.value];
      showForm.value = false;
      form.value = { document_id: "", vehicle_number: "", transport_mode: "road", distance_km: "" };
    } catch (e: any) {
      err.value = e?.message ?? String(e);
    } finally {
      saving.value = false;
    }
  });

  const now = Math.floor(Date.now() / 1000);

  const inputStyle = "width:100%;padding:0.5rem 0.75rem;border:1px solid var(--border);border-radius:0.375rem;background:var(--field-fill,var(--surface-3));color:var(--text-primary);font-size:0.875rem;box-sizing:border-box;";

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.5rem" }}>
        <div>
          <h1 style={{ fontSize: "1.25rem", fontWeight: 700, margin: "0 0 0.25rem 0" }}>E-Way Bill</h1>
          <p style={{ color: "var(--text-secondary)", margin: 0, fontSize: "0.8125rem" }}>
            Required for inter-state goods movement exceeding ₹50,000.
          </p>
        </div>
        <button type="button" class={showForm.value ? "btn btn-secondary" : "btn btn-secondary"}
          onClick$={() => showForm.value = !showForm.value}>
          {showForm.value ? "✕ Cancel" : "+ Generate Bill"}
        </button>
      </div>

      {showForm.value && (
        <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.75rem", padding: "1.25rem", marginBottom: "1.5rem" }}>
          <h3 style={{ fontSize: "0.9rem", fontWeight: 600, margin: "0 0 1rem 0" }}>New E-Way Bill</h3>
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr", gap: "0.75rem", marginBottom: "0.75rem" }}>
            <div>
              <label style={{ display: "block", fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.25rem" }}>Invoice *</label>
              <select value={form.value.document_id}
                onChange$={(e) => { form.value = { ...form.value, document_id: (e.target as HTMLSelectElement).value }; }}
                style={inputStyle + "height:38px;"}>
                <option value="">Select Invoice</option>
                {invoices.value.map((inv: any, i: number) => (
                  <option key={i} value={inv.id}>{`${inv.doc_number || inv.id} — ${inv.customer_name || "?"}`}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.25rem" }}>Vehicle No.</label>
              <input value={form.value.vehicle_number}
                onInput$={(e) => { form.value = { ...form.value, vehicle_number: (e.target as HTMLInputElement).value }; }}
                placeholder="MH12AB1234"
                style={inputStyle} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.25rem" }}>Mode</label>
              <select value={form.value.transport_mode}
                onChange$={(e) => { form.value = { ...form.value, transport_mode: (e.target as HTMLSelectElement).value }; }}
                style={inputStyle + "height:38px;"}>
                {MODES.map(m => <option key={m} value={m}>{m.charAt(0).toUpperCase() + m.slice(1)}</option>)}
              </select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.25rem" }}>Distance (km)</label>
              <input type="number" value={form.value.distance_km}
                onInput$={(e) => { form.value = { ...form.value, distance_km: (e.target as HTMLInputElement).value }; }}
                placeholder="250"
                style={inputStyle} />
            </div>
          </div>
          {err.value && <div style={{ color: "#ef4444", fontSize: "0.8125rem", marginBottom: "0.75rem" }}>{err.value}</div>}
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button type="button" class="btn btn-primary" onClick$={handleGenerate} disabled={saving.value}>
              {saving.value ? "Generating…" : "Generate E-Way Bill"}
            </button>
            <button type="button" class="btn btn-secondary" onClick$={() => { showForm.value = false; err.value = null; }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {loading.value ? (
        <div style={{ height: "150px", background: "var(--surface-2)", borderRadius: "0.75rem", animation: "pulse 2s infinite" }} />
      ) : bills.value.length === 0 ? (
        <div style={{ textAlign: "center", padding: "4rem 2rem", color: "var(--text-secondary)", border: "1px dashed var(--border)", borderRadius: "0.75rem" }}>
          No e-way bills yet. Click <strong>Generate Bill</strong> to create one for a goods shipment.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {bills.value.map((b: any) => {
            const expired = b.valid_upto < now;
            return (
              <div key={b.id}
                style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0.875rem 1rem", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.625rem", gap: "1rem" }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: "0.875rem", marginBottom: "0.25rem" }}>
                    🚚 {b.ewb_number}
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                    {b.document_id} · {b.transport_mode} · {b.distance_km > 0 ? `${b.distance_km} km` : "—"}
                    {b.vehicle_number ? ` · ${b.vehicle_number}` : ""}
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: "0.8125rem", fontWeight: 700, color: expired ? "#ef4444" : "#10b981" }}>
                    {expired ? "⚠ Expired" : "✓ Valid"}
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                    Valid till {fmtDate(b.valid_upto)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});
