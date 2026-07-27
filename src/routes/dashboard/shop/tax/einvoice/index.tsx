// src/routes/dashboard/shop/tax/einvoice/index.tsx
// E-Invoice log — generate IRN + QR for each confirmed invoice.

import { component$, useSignal, useVisibleTask$, $ } from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";

const fmtDate = (ts: number) => new Date(ts * 1000).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default component$(() => {
  const invoices   = useSignal<any[]>([]);
  const einvoices  = useSignal<Map<string, any>>(new Map());
  const loading    = useSignal(true);
  const generating = useSignal<string | null>(null);

  useVisibleTask$(async () => {
    try {
      // Get recent confirmed invoices
      const inv = await invoke("shop_list_invoices", { filters: { status: "confirmed", limit: 50 } }) as any[];
      invoices.value = Array.isArray(inv) ? inv : [];

      // Load any existing e-invoice records for these
      const map = new Map<string, any>();
      for (const doc of invoices.value) {
        try {
          const ei = await invoke("fin_get_einvoice_status", { documentId: doc.id });
          if (ei) map.set(doc.id, ei);
        } catch {}
      }
      einvoices.value = map;
    } finally {
      loading.value = false;
    }
  });

  const handleGenerate = $(async (docId: string) => {
    generating.value = docId;
    try {
      const ei = await invoke("fin_generate_einvoice", { documentId: docId }) as any;
      const map = new Map(einvoices.value);
      map.set(docId, ei);
      einvoices.value = map;
    } catch (e: any) {
      alert("Failed: " + (e?.message ?? String(e)));
    } finally {
      generating.value = null;
    }
  });

  return (
    <div>
      <div style={{ marginBottom: "1.5rem" }}>
        <h1 style={{ fontSize: "1.25rem", fontWeight: 700, margin: "0 0 0.375rem 0" }}>E-Invoice Log</h1>
        <p style={{ color: "var(--text-secondary)", margin: 0, fontSize: "0.8125rem" }}>
          Generate IRN (Invoice Reference Number) and QR code for B2B invoices above ₹5 Crore turnover threshold.
        </p>
      </div>

      {loading.value ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {[...Array(4)].map((_, i) => <div key={i} style={{ height: "72px", background: "var(--surface-2)", borderRadius: "0.625rem", animation: "pulse 2s infinite" }} />)}
        </div>
      ) : invoices.value.length === 0 ? (
        <div style={{ textAlign: "center", padding: "4rem 2rem", color: "var(--text-secondary)", border: "1px dashed var(--border)", borderRadius: "0.75rem" }}>
          No confirmed invoices yet. Create and confirm invoices to generate e-invoices.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {invoices.value.map((doc: any) => {
            const ei  = einvoices.value.get(doc.id);
            const gen = generating.value === doc.id;
            return (
              <div key={doc.id}
                style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0.875rem 1rem", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.625rem", gap: "1rem" }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: "0.875rem", marginBottom: "0.25rem" }}>
                    {doc.doc_number ?? doc.id}
                  </div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                    {doc.customer_name ?? "—"} · ₹{(doc.grand_total ?? 0).toLocaleString("en-IN")}
                  </div>
                </div>

                {ei ? (
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "#10b981", marginBottom: "0.25rem" }}>✓ Generated</div>
                    <div style={{ fontSize: "0.7rem", color: "var(--text-secondary)", fontFamily: "monospace" }}>
                      {ei.irn.slice(0, 20)}…
                    </div>
                    {ei.ack_number && (
                      <div style={{ fontSize: "0.7rem", color: "var(--text-secondary)" }}>ACK: {ei.ack_number}</div>
                    )}
                    {ei.qr_code && (
                      <a href={ei.qr_code} target="_blank" rel="noopener noreferrer"
                        style={{ fontSize: "0.7rem", color: "var(--accent)", textDecoration: "none" }}>
                        View QR →
                      </a>
                    )}
                  </div>
                ) : (
                  <button type="button" onClick$={() => handleGenerate(doc.id)} disabled={gen}
                    style={{ padding: "0.5rem 1rem", border: "1px solid var(--accent)", borderRadius: "0.375rem", background: "transparent", color: "var(--accent)", cursor: gen ? "wait" : "pointer", fontSize: "0.8125rem", fontWeight: 600, flexShrink: 0 }}>
                    {gen ? "Generating…" : "Generate IRN"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});
