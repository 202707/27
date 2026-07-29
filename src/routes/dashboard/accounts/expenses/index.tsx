// src/routes/dashboard/shop/accounts/expenses/index.tsx
// Direct expense logging + list.

import { component$, useSignal, useVisibleTask$, $ } from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { fmtMoney as fmt, fmtDate } from "~/lib/fin-format";

const CATEGORIES = ["Rent", "Salary", "Utilities", "Marketing", "Travel", "COGS", "Other"];
const PAYMENT_MODES = [
  { id: "cash",   label: "💵 Cash" },
  { id: "bank",   label: "🏦 Bank" },
  { id: "card",   label: "💳 Card" },
  { id: "upi",    label: "📱 UPI" },
  { id: "cheque", label: "📄 Cheque" },
];


const CAT_COLORS: Record<string, string> = {
  "Rent": "#3b82f6", "Salary": "#8b5cf6", "Utilities": "#f59e0b",
  "Marketing": "#ec4899", "Travel": "#06b6d4", "COGS": "#ef4444", "Other": "#6b7280",
};

export default component$(() => {
  const expenses  = useSignal<any[]>([]);
  const loading   = useSignal(true);
  const saving    = useSignal(false);
  const showForm  = useSignal(false);
  const err       = useSignal<string | null>(null);

  const form = useSignal({
    category:    "Other",
    amount:      "",
    tax_amount:  "",
    payment_mode:"cash",
    description: "",
  });

  const loadExpenses = $(async () => {
    const data = await invoke("fin_list_expenses", { fromTs: null, toTs: null, category: null }) as any[];
    expenses.value = data;
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    await loadExpenses();
    loading.value = false;
  });

  const handleSave = $(async () => {
    const amount = parseFloat(form.value.amount);
    if (isNaN(amount) || amount <= 0) { err.value = "Enter a valid amount."; return; }
    saving.value = true;
    err.value = null;
    try {
      await invoke("fin_create_expense", {
        args: {
          category:     form.value.category,
          amount,
          tax_amount:   parseFloat(form.value.tax_amount) || null,
          payment_mode: form.value.payment_mode,
          description:  form.value.description || null,
        },
      });
      form.value = { category: "Other", amount: "", tax_amount: "", payment_mode: "cash", description: "" };
      showForm.value = false;
      await loadExpenses();
    } catch (e: any) {
      err.value = e?.message ?? String(e);
    } finally {
      saving.value = false;
    }
  });

  // Summary by category
  const summary = CATEGORIES.reduce((acc, cat) => {
    acc[cat] = expenses.value
      .filter((e: any) => e.category === cat)
      .reduce((s: number, e: any) => s + (e.total_amount ?? 0), 0);
    return acc;
  }, {} as Record<string, number>);
  const totalExpenses = expenses.value.reduce((s: number, e: any) => s + (e.total_amount ?? 0), 0);

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.25rem" }}>
        <h1 style={{ fontSize: "1.25rem", fontWeight: 700, margin: 0 }}>Expenses</h1>
        <button type="button" onClick$={() => showForm.value = !showForm.value}
          class={showForm.value ? "btn btn-secondary" : "btn btn-secondary"}>
          {showForm.value ? "✕ Cancel" : "+ Log Expense"}
        </button>
      </div>

      {showForm.value && (
        <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.75rem", padding: "1.25rem", marginBottom: "1.5rem" }}>
          <h3 style={{ fontSize: "0.9rem", fontWeight: 600, margin: "0 0 1rem 0" }}>New Expense</h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.75rem", marginBottom: "0.75rem" }}>
            <div>
              <label style={{ display: "block", fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.25rem" }}>Category</label>
              <select value={form.value.category}
                onChange$={(e) => { form.value = { ...form.value, category: (e.target as HTMLSelectElement).value }; }}
                style={{ width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "0.375rem", background: "var(--surface-1)", color: "var(--text-primary)", fontSize: "0.875rem", height: "38px" }}>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.25rem" }}>Amount (₹) *</label>
              <input type="number" min={0} step="0.01" value={form.value.amount}
                onInput$={(e) => { form.value = { ...form.value, amount: (e.target as HTMLInputElement).value }; }}
                placeholder="500.00"
                style={{ width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "0.375rem", background: "var(--surface-1)", color: "var(--text-primary)", fontSize: "0.875rem", boxSizing: "border-box" }} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.25rem" }}>Tax Included (₹)</label>
              <input type="number" min={0} step="0.01" value={form.value.tax_amount}
                onInput$={(e) => { form.value = { ...form.value, tax_amount: (e.target as HTMLInputElement).value }; }}
                placeholder="0"
                style={{ width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "0.375rem", background: "var(--surface-1)", color: "var(--text-primary)", fontSize: "0.875rem", boxSizing: "border-box" }} />
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: "0.75rem", marginBottom: "0.75rem" }}>
            <div>
              <label style={{ display: "block", fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.25rem" }}>Payment Mode</label>
              <div style={{ display: "flex", gap: "0.375rem", flexWrap: "wrap" }}>
                {PAYMENT_MODES.map(p => (
                  <button key={p.id} type="button"
                    onClick$={() => { form.value = { ...form.value, payment_mode: p.id }; }}
                    style={{
                      padding: "0.375rem 0.625rem", border: "1px solid",
                      borderColor: form.value.payment_mode === p.id ? "var(--accent)" : "var(--border)",
                      borderRadius: "0.375rem", background: form.value.payment_mode === p.id ? "rgba(99,102,241,0.1)" : "var(--surface-2)",
                      color: form.value.payment_mode === p.id ? "var(--accent)" : "var(--text-secondary)",
                      cursor: "pointer", fontSize: "0.8125rem",
                    }}>
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.25rem" }}>Description</label>
              <input value={form.value.description}
                onInput$={(e) => { form.value = { ...form.value, description: (e.target as HTMLInputElement).value }; }}
                placeholder="e.g. Office rent for July"
                style={{ width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "0.375rem", background: "var(--surface-1)", color: "var(--text-primary)", fontSize: "0.875rem", boxSizing: "border-box" }} />
            </div>
          </div>
          {err.value && <div style={{ color: "#ef4444", fontSize: "0.8125rem", marginBottom: "0.75rem" }}>{err.value}</div>}
          <button type="button" class="btn btn-primary" onClick$={handleSave} disabled={saving.value}>
            {saving.value ? "Saving…" : "Log Expense"}
          </button>
        </div>
      )}

      {/* Summary cards */}
      {expenses.value.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "0.75rem", marginBottom: "1.5rem" }}>
          <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.75rem", padding: "1rem" }}>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginBottom: "0.25rem", fontWeight: 600 }}>TOTAL</div>
            <div style={{ fontSize: "1.25rem", fontWeight: 700, color: "#ef4444", fontVariantNumeric: "tabular-nums" }}>{fmt(totalExpenses)}</div>
          </div>
          {Object.entries(summary).filter(([, v]) => v > 0).map(([cat, total]) => (
            <div key={cat} style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.75rem", padding: "1rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", marginBottom: "0.25rem" }}>
                <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: CAT_COLORS[cat] ?? "var(--accent)" }} />
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 600 }}>{cat.toUpperCase()}</div>
              </div>
              <div style={{ fontSize: "1rem", fontWeight: 700, fontVariantNumeric: "tabular-nums", color: "var(--text-primary)" }}>{fmt(total)}</div>
            </div>
          ))}
        </div>
      )}

      {/* Expense list */}
      {loading.value ? (
        <div style={{ color: "var(--text-secondary)", padding: "2rem" }}>Loading…</div>
      ) : expenses.value.length === 0 ? (
        <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-secondary)", border: "1px dashed var(--border)", borderRadius: "0.75rem" }}>
          No expenses yet. Log your first expense above.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
          {expenses.value.map((e: any) => (
            <div key={e.id}
              style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0.75rem 1rem", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.625rem", gap: "1rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: CAT_COLORS[e.category] ?? "var(--accent)", flexShrink: 0 }} />
                <div>
                  <div style={{ fontWeight: 500, fontSize: "0.875rem" }}>{e.description ?? e.category}</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                    {e.category} · {fmtDate(e.expense_date)} · {e.payment_mode}
                    {e.journal_entry_id ? " · ✓ Journal" : ""}
                  </div>
                </div>
              </div>
              <div style={{ fontWeight: 700, fontSize: "0.9375rem", color: "#ef4444", fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>
                {fmt(e.total_amount)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
});
