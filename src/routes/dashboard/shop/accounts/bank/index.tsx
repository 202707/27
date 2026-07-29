// src/routes/dashboard/shop/accounts/bank/index.tsx
// Bank reconciliation — list bank accounts, import CSV, match transactions.

import { component$, useSignal, useVisibleTask$, $ } from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { fmtMoney, fmtDate } from "~/lib/fin-format";

const fmt = (n: number) => fmtMoney(n);

export default component$(() => {
  const bankAccounts  = useSignal<any[]>([]);
  const transactions  = useSignal<any[]>([]);
  const selectedBank  = useSignal<string | null>(null);
  const loading       = useSignal(true);
  const importing     = useSignal(false);
  const showNewBank   = useSignal(false);
  const unmatchOnly   = useSignal(false);
  const importMsg     = useSignal<string | null>(null);

  // New bank account form
  const bankName   = useSignal("");
  const bankNumber = useSignal("");
  const bankIfsc   = useSignal("");

  const loadBankAccounts = $(async () => {
    const data = await invoke("fin_list_bank_accounts") as any[];
    bankAccounts.value = data;
    if (data.length > 0 && !selectedBank.value) selectedBank.value = data[0].id;
  });

  const loadTransactions = $(async (bankId: string) => {
    const data = await invoke("fin_list_bank_transactions", {
      bankAccountId: bankId,
      unmatchedOnly: unmatchOnly.value,
    }) as any[];
    transactions.value = data;
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    await loadBankAccounts();
    loading.value = false;
  });

  const handleImportCSV = $(async () => {
    if (!selectedBank.value) return;
    // Open native file picker
    const { open } = await import("@tauri-apps/plugin-dialog");
    const path = await open({ filters: [{ name: "CSV", extensions: ["csv"] }] });
    if (!path) return;

    importing.value = true;
    importMsg.value = null;
    try {
      // Pass path to Rust — Rust reads the file with std::fs (no plugin-fs needed)
      const count = await invoke("fin_import_bank_statement_from_path", {
        bankAccountId: selectedBank.value,
        filePath: path as string,
      }) as number;
      importMsg.value = `✓ Imported ${count} transactions`;
      await loadTransactions(selectedBank.value);
    } catch (e: any) {
      importMsg.value = `Error: ${e?.message ?? String(e)}`;
    } finally {
      importing.value = false;
    }
  });

  const handleAddBank = $(async () => {
    if (!bankName.value.trim()) return;
    await invoke("fin_create_bank_account", {
      args: {
        bank_name:      bankName.value,
        account_number: bankNumber.value || null,
        ifsc_code:      bankIfsc.value || null,
      },
    });
    bankName.value = "";
    bankNumber.value = "";
    bankIfsc.value = "";
    showNewBank.value = false;
    await loadBankAccounts();
  });

  // When bank selection changes, load its transactions
  const handleBankSelect = $(async (id: string) => {
    selectedBank.value = id;
    await loadTransactions(id);
  });

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.25rem" }}>
        <h1 style={{ fontSize: "1.25rem", fontWeight: 700, margin: 0 }}>Bank Reconciliation</h1>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button type="button" class="btn btn-secondary"
            onClick$={() => showNewBank.value = !showNewBank.value}>
            {showNewBank.value ? "✕ Cancel" : "+ Bank Account"}
          </button>
          {selectedBank.value && (
            <button type="button" class="btn btn-secondary" onClick$={handleImportCSV} disabled={importing.value}>
              {importing.value ? "Importing…" : "Import CSV"}
            </button>
          )}
        </div>
      </div>

      {showNewBank.value && (
        <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.75rem", padding: "1.25rem", marginBottom: "1.25rem" }}>
          <h3 style={{ fontSize: "0.9rem", fontWeight: 600, margin: "0 0 1rem 0" }}>Add Bank Account</h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr auto", gap: "0.75rem", alignItems: "end" }}>
            <div>
              <label style={{ display: "block", fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.25rem" }}>Bank Name *</label>
              <input value={bankName.value} onInput$={(e) => { bankName.value = (e.target as HTMLInputElement).value; }}
                placeholder="HDFC Bank"
                style={{ width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "0.375rem", background: "var(--surface-1)", color: "var(--text-primary)", fontSize: "0.875rem", boxSizing: "border-box" }} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.25rem" }}>Account Number</label>
              <input value={bankNumber.value} onInput$={(e) => { bankNumber.value = (e.target as HTMLInputElement).value; }}
                style={{ width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "0.375rem", background: "var(--surface-1)", color: "var(--text-primary)", fontSize: "0.875rem", boxSizing: "border-box" }} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.25rem" }}>IFSC</label>
              <input value={bankIfsc.value} onInput$={(e) => { bankIfsc.value = (e.target as HTMLInputElement).value; }}
                style={{ width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "0.375rem", background: "var(--surface-1)", color: "var(--text-primary)", fontSize: "0.875rem", boxSizing: "border-box" }} />
            </div>
            <button type="button" class="btn btn-primary btn-sm" onClick$={handleAddBank}>
              Add
            </button>
          </div>
        </div>
      )}

      {bankAccounts.value.length === 0 && !loading.value ? (
        <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-secondary)", border: "1px dashed var(--border)", borderRadius: "0.75rem" }}>
          No bank accounts yet. Add one above to get started.
        </div>
      ) : (
        <>
          {/* Bank account tabs */}
          <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1.25rem", flexWrap: "wrap" }}>
            {bankAccounts.value.map((ba: any) => (
              <button key={ba.id} type="button"
                onClick$={() => handleBankSelect(ba.id)}
                style={{
                  padding: "0.5rem 1rem", border: "1px solid",
                  borderColor: selectedBank.value === ba.id ? "var(--border)" : "var(--border)",
                  borderRadius: "999px",
                  background: selectedBank.value === ba.id ? "var(--text-primary)" : "var(--surface-2)",
                  color: selectedBank.value === ba.id ? "var(--surface-1)" : "var(--text-primary)",
                  cursor: "pointer", fontSize: "0.875rem",
                  fontWeight: selectedBank.value === ba.id ? 600 : 400,
                }}>
                🏦 {ba.bank_name}
                {ba.account_number && <span style={{ opacity: 0.6, fontSize: "0.75rem" }}> ···{ba.account_number.slice(-4)}</span>}
              </button>
            ))}
          </div>

          {importMsg.value && (
            <div style={{ padding: "0.75rem 1rem", borderRadius: "0.5rem", marginBottom: "1rem",
              background: importMsg.value.startsWith("✓") ? "rgba(16,185,129,0.08)" : "rgba(239,68,68,0.08)",
              border: `1px solid ${importMsg.value.startsWith("✓") ? "rgba(16,185,129,0.25)" : "rgba(239,68,68,0.25)"}`,
              color: importMsg.value.startsWith("✓") ? "#10b981" : "#ef4444",
              fontSize: "0.875rem" }}>
              {importMsg.value}
            </div>
          )}

          {/* Transactions list */}
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.75rem" }}>
            <label style={{ display: "flex", alignItems: "center", gap: "0.375rem", fontSize: "0.875rem", cursor: "pointer" }}>
              <input type="checkbox" checked={unmatchOnly.value}
                onChange$={$(async (e) => {
                  unmatchOnly.value = (e.target as HTMLInputElement).checked;
                  if (selectedBank.value) await loadTransactions(selectedBank.value);
                })} />
              Unmatched only
            </label>
            <span style={{ color: "var(--text-secondary)", fontSize: "0.8125rem" }}>
              {transactions.value.length} rows
            </span>
          </div>

          {transactions.value.length > 0 ? (
            <div style={{ border: "1px solid var(--border)", borderRadius: "0.75rem", overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8125rem" }}>
                <thead style={{ background: "var(--surface-2)", borderBottom: "1px solid var(--border)" }}>
                  <tr>
                    {["Date", "Description", "Debit", "Credit", "Balance", "Status"].map(h => (
                      <th key={h} style={{ padding: "0.625rem 0.75rem", textAlign: h === "Debit" || h === "Credit" || h === "Balance" ? "right" : "left", fontWeight: 600, fontSize: "0.75rem", color: "var(--text-secondary)", textTransform: "uppercase" }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {transactions.value.map((t: any) => (
                    <tr key={t.id} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td style={{ padding: "0.625rem 0.75rem", whiteSpace: "nowrap" }}>{fmtDate(t.txn_date)}</td>
                      <td style={{ padding: "0.625rem 0.75rem", maxWidth: "250px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.description ?? "—"}</td>
                      <td style={{ padding: "0.625rem 0.75rem", textAlign: "right", color: t.debit > 0 ? "#ef4444" : "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>
                        {t.debit > 0 ? fmt(t.debit) : "—"}
                      </td>
                      <td style={{ padding: "0.625rem 0.75rem", textAlign: "right", color: t.credit > 0 ? "#10b981" : "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>
                        {t.credit > 0 ? fmt(t.credit) : "—"}
                      </td>
                      <td style={{ padding: "0.625rem 0.75rem", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmt(t.balance)}</td>
                      <td style={{ padding: "0.625rem 0.75rem" }}>
                        <span style={{
                          fontSize: "0.7rem", fontWeight: 600, padding: "0.2rem 0.5rem", borderRadius: "999px",
                          background: t.is_reconciled ? "rgba(16,185,129,0.1)" : "rgba(251,191,36,0.1)",
                          color: t.is_reconciled ? "#10b981" : "#f59e0b",
                        }}>
                          {t.is_reconciled ? "Matched" : "Unmatched"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ textAlign: "center", padding: "2rem", color: "var(--text-secondary)", border: "1px dashed var(--border)", borderRadius: "0.75rem" }}>
              No transactions yet. Import a bank statement CSV to get started.
            </div>
          )}
        </>
      )}
    </div>
  );
});
