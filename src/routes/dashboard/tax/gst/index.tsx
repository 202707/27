// src/routes/dashboard/shop/tax/gst/index.tsx
// GST return tracking — monthly summary, mark as filed.

import { component$, useSignal, useVisibleTask$, $ } from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { fmtMoney as fmt } from "~/lib/fin-format";


function getLast6Periods(): string[] {
  const d = new Date();
  const periods: string[] = [];
  for (let i = 0; i < 6; i++) {
    const m = d.getMonth() - i;
    const y = d.getFullYear() + Math.floor((d.getMonth() - i) / 12);
    const month = ((m % 12) + 12) % 12 + 1;
    const year = y - (month > d.getMonth() + 1 ? 1 : 0);
    const correctedMonth = m >= 0 ? m + 1 : 12 + m + 1;
    const correctedYear  = m >= 0 ? d.getFullYear() : d.getFullYear() - 1;
    periods.push(`${String(correctedMonth).padStart(2, "0")}-${correctedYear}`);
  }
  return periods;
}

export default component$(() => {
  const periods      = getLast6Periods();
  const selectedPeriod = useSignal(periods[1]); // default = last month
  const summary      = useSignal<any | null>(null);
  const loading      = useSignal(false);
  const filing       = useSignal(false);
  const returnType   = useSignal("GSTR-3B");
  const arn          = useSignal("");

  const loadSummary = $(async (period: string, rtype: string) => {
    loading.value = true;
    try {
      summary.value = await invoke("fin_get_gst_return_summary", { period, returnType: rtype });
    } finally {
      loading.value = false;
    }
  });

  useVisibleTask$(async () => {
    await loadSummary(selectedPeriod.value, returnType.value);
  });

  const handleMarkFiled = $(async () => {
    filing.value = true;
    try {
      await invoke("fin_mark_return_filed", {
        args: {
          period:      selectedPeriod.value,
          return_type: returnType.value,
          arn:         arn.value || null,
          filed_at:    null,
        },
      });
      await loadSummary(selectedPeriod.value, returnType.value);
    } finally {
      filing.value = false;
    }
  });

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
        <h1 style={{ fontSize: "1.25rem", fontWeight: 700, margin: 0 }}>GST Returns</h1>
        <select value={returnType.value}
          onChange$={$(async (e) => {
            returnType.value = (e.target as HTMLSelectElement).value;
            await loadSummary(selectedPeriod.value, returnType.value);
          })}
          style={{ padding: "0.375rem 0.75rem", border: "1px solid var(--border)", borderRadius: "0.375rem", background: "var(--surface-2)", color: "var(--text-primary)", fontSize: "0.875rem" }}>
          {["GSTR-1", "GSTR-3B"].map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>

      {/* Period selector */}
      <div style={{ display: "flex", gap: "0.375rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
        {periods.map(p => (
          <button key={p} type="button"
            onClick$={$(async () => {
              selectedPeriod.value = p;
              await loadSummary(p, returnType.value);
            })}
            style={{
              padding: "0.375rem 0.875rem", border: "1px solid",
              borderColor: selectedPeriod.value === p ? "var(--accent)" : "var(--border)",
              borderRadius: "999px",
              background: selectedPeriod.value === p ? "rgba(99,102,241,0.1)" : "var(--surface-2)",
              color: selectedPeriod.value === p ? "var(--accent)" : "var(--text-secondary)",
              cursor: "pointer", fontSize: "0.8125rem",
            }}>
            {p}
          </button>
        ))}
      </div>

      {loading.value ? (
        <div style={{ height: "200px", background: "var(--surface-2)", borderRadius: "0.75rem", animation: "pulse 2s infinite" }} />
      ) : summary.value ? (() => {
        const s = summary.value;
        return (
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem", marginBottom: "1.5rem" }}>
              {[
                { label: "Taxable Sales", value: s.total_sales, color: "var(--text-primary)" },
                { label: "Total Tax",     value: s.total_tax,   color: "#ef4444" },
                { label: "Net Liability", value: s.net_liability, color: "#ef4444" },
              ].map(k => (
                <div key={k.label} style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.75rem", padding: "1.25rem" }}>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 600, marginBottom: "0.375rem", textTransform: "uppercase" }}>{k.label}</div>
                  <div style={{ fontSize: "1.375rem", fontWeight: 800, color: k.color, fontVariantNumeric: "tabular-nums" }}>{fmt(k.value)}</div>
                </div>
              ))}
            </div>

            {/* GST breakdown */}
            <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.75rem", padding: "1.25rem", marginBottom: "1.5rem" }}>
              <h3 style={{ fontSize: "0.875rem", fontWeight: 600, margin: "0 0 1rem 0" }}>Tax Breakdown</h3>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "1rem" }}>
                {[
                  { label: "CGST", value: s.cgst_collected },
                  { label: "SGST", value: s.sgst_collected },
                  { label: "IGST", value: s.igst_collected },
                ].map(t => (
                  <div key={t.label} style={{ textAlign: "center" }}>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 600, marginBottom: "0.25rem" }}>{t.label}</div>
                    <div style={{ fontSize: "1.125rem", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{fmt(t.value)}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Status + filing */}
            <div style={{ background: s.status === "filed" ? "rgba(16,185,129,0.06)" : "rgba(251,191,36,0.06)", border: `1px solid ${s.status === "filed" ? "rgba(16,185,129,0.25)" : "rgba(251,191,36,0.25)"}`, borderRadius: "0.75rem", padding: "1.25rem" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontWeight: 700, color: s.status === "filed" ? "#10b981" : "#f59e0b", marginBottom: "0.25rem" }}>
                    {s.status === "filed" ? "✓ Filed" : "⏳ Pending Filing"}
                  </div>
                  {s.arn && <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>ARN: {s.arn}</div>}
                </div>
                {s.status !== "filed" && (
                  <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
                    <input value={arn.value}
                      onInput$={(e) => { arn.value = (e.target as HTMLInputElement).value; }}
                      placeholder="Enter ARN (optional)"
                      style={{ padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "0.375rem", background: "var(--surface-1)", color: "var(--text-primary)", fontSize: "0.875rem", width: "220px" }}
                    />
                    <button type="button" onClick$={handleMarkFiled} disabled={filing.value}
                      style={{ padding: "0.5rem 1.25rem", background: "#10b981", border: "none", borderRadius: "0.375rem", color: "#fff", fontWeight: 600, cursor: "pointer" }}>
                      {filing.value ? "Marking…" : "Mark as Filed"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })() : <div style={{ padding: "2rem", textAlign: "center", color: "var(--text-secondary)" }}>No data for this period.</div>}
    </div>
  );
});
