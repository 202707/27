// src/routes/dashboard/shop/accounts/journal/index.tsx
// Read-only journal entries list for accountants.

import { component$, useSignal, useVisibleTask$, $ } from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { fmtMoney as fmt, fmtDate } from "~/lib/fin-format";

export default component$(() => {
  const entries  = useSignal<any[]>([]);
  const loading  = useSignal(true);
  const expanded = useSignal<string | null>(null);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    try {
      const data = await invoke("fin_list_journal_entries", { fromTs: null, toTs: null, limit: 100 }) as any[];
      entries.value = data;
    } finally {
      loading.value = false;
    }
  });

  if (loading.value) return <div style={{ padding: "2rem", textAlign: "center", color: "var(--text-secondary)" }}>Loading journal entries…</div>;

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.5rem" }}>
        <div>
          <h1 style={{ fontSize: "1.25rem", fontWeight: 700, margin: "0 0 0.25rem 0" }}>Journal Entries</h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.8125rem", margin: 0 }}>
            Auto-posted by the system on every invoice, payment, and expense. Read-only.
          </p>
        </div>
      </div>

      {entries.value.length === 0 ? (
        <div style={{ textAlign: "center", padding: "4rem", color: "var(--text-secondary)" }}>
          No journal entries yet. Create an invoice or log an expense to see auto-posted entries here.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {entries.value.map((e: any) => {
            const isOpen = expanded.value === e.id;
            return (
              <div key={e.id} style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.625rem", overflow: "hidden" }}>
                <button type="button"
                  onClick$={$(() => { expanded.value = isOpen ? null : e.id; })}
                  style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0.875rem 1rem", background: "transparent", border: "none", cursor: "pointer", textAlign: "left", gap: "1rem" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flex: 1 }}>
                    <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: e.is_reconciled ? "#10b981" : "var(--accent)", flexShrink: 0 }} />
                    <div>
                      <div style={{ fontWeight: 500, fontSize: "0.875rem", color: "var(--text-primary)" }}>{e.narration}</div>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                        {fmtDate(e.entry_date)}
                        {e.document_id && ` · ${e.document_id}`}
                        {e.is_reconciled ? " · ✓ Reconciled" : ""}
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: "0.875rem", fontVariantNumeric: "tabular-nums" }}>{fmt(e.total_debit)}</div>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>{e.entry_type}</div>
                  </div>
                  <span style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>{isOpen ? "▲" : "▼"}</span>
                </button>

                {isOpen && e.lines?.length > 0 && (
                  <div style={{ borderTop: "1px solid var(--border)", padding: "0.75rem 1rem" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8125rem" }}>
                      <thead>
                        <tr style={{ borderBottom: "1px solid var(--border)" }}>
                          {["Account", "Description", "Debit", "Credit"].map(h => (
                            <th key={h} style={{ padding: "0.375rem 0.5rem", textAlign: h === "Debit" || h === "Credit" ? "right" : "left", color: "var(--text-secondary)", fontWeight: 600, fontSize: "0.75rem", textTransform: "uppercase" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {e.lines.map((l: any) => (
                          <tr key={l.id} style={{ borderBottom: "1px solid var(--border)" }}>
                            <td style={{ padding: "0.375rem 0.5rem", fontWeight: 500 }}>{l.account_name ?? l.account_id}</td>
                            <td style={{ padding: "0.375rem 0.5rem", color: "var(--text-secondary)" }}>{l.description ?? "—"}</td>
                            <td style={{ padding: "0.375rem 0.5rem", textAlign: "right", color: l.debit > 0 ? "var(--text-primary)" : "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>
                              {l.debit > 0 ? fmt(l.debit) : "—"}
                            </td>
                            <td style={{ padding: "0.375rem 0.5rem", textAlign: "right", color: l.credit > 0 ? "#10b981" : "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>
                              {l.credit > 0 ? fmt(l.credit) : "—"}
                            </td>
                          </tr>
                        ))}
                        <tr style={{ borderTop: "2px solid var(--border)", fontWeight: 700 }}>
                          <td colSpan={2} style={{ padding: "0.5rem", color: "var(--text-secondary)", fontSize: "0.75rem", textTransform: "uppercase" }}>Total</td>
                          <td style={{ padding: "0.5rem", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmt(e.total_debit)}</td>
                          <td style={{ padding: "0.5rem", textAlign: "right", color: "#10b981", fontVariantNumeric: "tabular-nums" }}>{fmt(e.total_credit)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});
