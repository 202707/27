// src/routes/dashboard/accounts/reports/index.tsx
// Financial reports — P&L, Balance Sheet, Trial Balance with period selector.
// Accrual-basis statements dynamically computed from the double-entry general ledger.

import { component$, useSignal, useVisibleTask$, $ } from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { fmtMoney as fmt } from "~/lib/fin-format";

const PERIODS = [
  { label: "This Month",    key: "month" },
  { label: "Last 3 Months", key: "q3" },
  { label: "This Year",     key: "year" },
  { label: "All Time",      key: "all" },
];

function periodTs(key: string): [number, number] {
  const now = Math.floor(Date.now() / 1000);
  const d = new Date();
  if (key === "month") {
    const start = new Date(d.getFullYear(), d.getMonth(), 1);
    return [Math.floor(start.getTime() / 1000), now];
  }
  if (key === "q3") return [now - 90 * 86400, now];
  if (key === "year") {
    const start = new Date(d.getFullYear(), 0, 1);
    return [Math.floor(start.getTime() / 1000), now];
  }
  return [0, now];
}

type Tab = "pl" | "bs" | "tb";

export default component$(() => {
  const activeTab    = useSignal<Tab>("pl");
  const activePeriod = useSignal("month");
  const plData       = useSignal<any | null>(null);
  const bsData       = useSignal<any | null>(null);
  const tbData       = useSignal<any | null>(null);
  const loading      = useSignal(false);

  const loadReport = $(async (tab: Tab, period: string) => {
    loading.value = true;
    const [from, to] = periodTs(period);
    try {
      if (tab === "pl") {
        plData.value = await invoke("fin_get_profit_and_loss", { fromTs: from, toTs: to });
      } else if (tab === "bs") {
        bsData.value = await invoke("fin_get_balance_sheet", { asOfTs: to });
      } else {
        tbData.value = await invoke("fin_get_trial_balance", { asOfTs: to });
      }
    } catch (e) {
      console.error(e);
    } finally {
      loading.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    await loadReport("pl", "month");
  });

  const handleTab = $(async (tab: Tab) => {
    activeTab.value = tab;
    await loadReport(tab, activePeriod.value);
  });

  const handlePeriod = $(async (period: string) => {
    activePeriod.value = period;
    await loadReport(activeTab.value, period);
  });

  const tabs: { key: Tab; label: string }[] = [
    { key: "pl", label: "Profit & Loss" },
    { key: "bs", label: "Balance Sheet" },
    { key: "tb", label: "Trial Balance" },
  ];

  const currentPeriodLabel = PERIODS.find(p => p.key === activePeriod.value)?.label ?? "Custom Period";

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
      <style>{`
        .rep-controls-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 1.25rem;
          flex-wrap: wrap;
          gap: 0.75rem;
        }
        .rep-toggle-group {
          display: flex;
          background: var(--surface-2);
          border-radius: 0.5rem;
          padding: 3px;
          gap: 3px;
          border: 1px solid var(--border);
        }
        .rep-toggle-btn {
          padding: 0.375rem 0.875rem;
          border: none;
          border-radius: 0.375rem;
          cursor: pointer;
          font-size: 0.8125rem;
          transition: all 150ms;
          white-space: nowrap;
          text-align: center;
        }
        @media (max-width: 768px) {
          .rep-controls-bar {
            flex-direction: column;
            align-items: stretch;
            gap: 0.75rem;
            width: 100%;
          }
          .rep-toggle-group {
            width: 100%;
            box-sizing: border-box;
            display: flex;
          }
          .rep-toggle-btn {
            flex: 1;
            min-width: 0;
            padding: 0.5rem 0.2rem;
            font-size: clamp(0.6875rem, 2.4vw, 0.75rem);
            white-space: nowrap;
            text-align: center;
          }
        }
      `}</style>

      {/* Top Controls Bar: P&L toggle on left end, Period toggle on right end */}
      <div class="rep-controls-bar">
        {/* Left End: Report Tab Switcher */}
        <div class="rep-toggle-group">
          {tabs.map(t => (
            <button
              key={t.key}
              type="button"
              class="rep-toggle-btn"
              onClick$={() => handleTab(t.key)}
              style={{
                background: activeTab.value === t.key ? "var(--text-primary)" : "transparent",
                color: activeTab.value === t.key ? "var(--surface-1)" : "var(--text-secondary)",
                fontWeight: activeTab.value === t.key ? 600 : 400,
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Right End: Period Selector (same segmented toggle design as P&L toggle) */}
        <div class="rep-toggle-group">
          {PERIODS.map(p => (
            <button
              key={p.key}
              type="button"
              class="rep-toggle-btn"
              onClick$={() => handlePeriod(p.key)}
              style={{
                background: activePeriod.value === p.key ? "var(--text-primary)" : "transparent",
                color: activePeriod.value === p.key ? "var(--surface-1)" : "var(--text-secondary)",
                fontWeight: activePeriod.value === p.key ? 600 : 400,
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {loading.value ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          {[...Array(4)].map((_, i) => (
            <div key={i} style={{ height: "72px", background: "var(--surface-2)", borderRadius: "0.625rem", animation: "pulse 2s infinite" }} />
          ))}
        </div>
      ) : (
        <>
          {/* ═══════════════════════════════════════════════════════════════════
              PROFIT & LOSS STATEMENT
             ═══════════════════════════════════════════════════════════════════ */}
          {activeTab.value === "pl" && plData.value && (() => {
            const pl = plData.value;
            const cogsList = pl.cogs ?? (pl.expenses ?? []).filter((a: any) =>
              a.account_code === "5001" ||
              a.account_name?.toLowerCase().includes("cost of goods") ||
              a.account_name?.toLowerCase().includes("cogs")
            );
            const opexList = pl.operating_expenses ?? (pl.expenses ?? []).filter((a: any) =>
              a.account_code !== "5001" &&
              !a.account_name?.toLowerCase().includes("cost of goods") &&
              !a.account_name?.toLowerCase().includes("cogs")
            );
            const totalCogs = pl.total_cogs ?? cogsList.reduce((sum: number, a: any) => sum + Math.abs(a.balance), 0);
            const grossProfit = pl.gross_profit ?? (pl.total_revenue - totalCogs);
            const grossMarginPct = pl.gross_margin_pct ?? (pl.total_revenue > 0.0001 ? Math.round((grossProfit / pl.total_revenue) * 1000) / 10 : 0);
            const totalOpex = pl.total_expenses ?? opexList.reduce((sum: number, a: any) => sum + Math.abs(a.balance), 0);
            const netProfit = pl.net_profit ?? (grossProfit - totalOpex);
            const netMarginPct = pl.total_revenue > 0.0001 ? Math.round((netProfit / pl.total_revenue) * 1000) / 10 : 0;

            return (
              <div>
                {/* Executive KPI Metric Row — Matching Journal and Card styling */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "0.75rem", marginBottom: "1.25rem" }}>
                  <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.625rem", padding: "1rem" }}>
                    <div style={{ fontSize: "0.7rem", color: "var(--text-secondary)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.35rem" }}>
                      1. Revenue
                    </div>
                    <div style={{ fontSize: "1.25rem", fontWeight: 700, color: "#10b981", fontVariantNumeric: "tabular-nums" }}>
                      {fmt(pl.total_revenue)}
                    </div>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>
                      Operating sales & income
                    </div>
                  </div>

                  <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.625rem", padding: "1rem" }}>
                    <div style={{ fontSize: "0.7rem", color: "var(--text-secondary)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.35rem" }}>
                      2. Cost of Goods (COGS)
                    </div>
                    <div style={{ fontSize: "1.25rem", fontWeight: 700, color: "#0284c7", fontVariantNumeric: "tabular-nums" }}>
                      {fmt(totalCogs)}
                    </div>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>
                      Direct inventory acquisition
                    </div>
                  </div>

                  <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.625rem", padding: "1rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.35rem" }}>
                      <div style={{ fontSize: "0.7rem", color: "var(--text-secondary)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                        3. Gross Profit
                      </div>
                      <span style={{ fontSize: "0.6875rem", fontWeight: 600, padding: "0.1rem 0.4rem", borderRadius: "999px", background: "rgba(16,185,129,0.1)", color: "#10b981" }}>
                        {grossMarginPct}%
                      </span>
                    </div>
                    <div style={{ fontSize: "1.25rem", fontWeight: 700, color: grossProfit >= 0 ? "#10b981" : "#ef4444", fontVariantNumeric: "tabular-nums" }}>
                      {fmt(grossProfit)}
                    </div>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>
                      Revenue minus COGS
                    </div>
                  </div>

                  <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.625rem", padding: "1rem" }}>
                    <div style={{ fontSize: "0.7rem", color: "var(--text-secondary)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.35rem" }}>
                      4. Operating Expenses
                    </div>
                    <div style={{ fontSize: "1.25rem", fontWeight: 700, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                      {fmt(totalOpex)}
                    </div>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>
                      Overhead & SG&A expenses
                    </div>
                  </div>

                  <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.625rem", padding: "1rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.35rem" }}>
                      <div style={{ fontSize: "0.7rem", color: "var(--text-secondary)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                        5. Net Profit
                      </div>
                      <span style={{ fontSize: "0.6875rem", fontWeight: 600, padding: "0.1rem 0.4rem", borderRadius: "999px", background: netProfit >= 0 ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)", color: netProfit >= 0 ? "#10b981" : "#ef4444" }}>
                        {netMarginPct}%
                      </span>
                    </div>
                    <div style={{ fontSize: "1.25rem", fontWeight: 700, color: netProfit >= 0 ? "#10b981" : "#ef4444", fontVariantNumeric: "tabular-nums" }}>
                      {fmt(netProfit)}
                    </div>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>
                      Bottom line earnings
                    </div>
                  </div>
                </div>

                {/* Master Financial Statement Card — Clean Journal Design */}
                <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.625rem", overflow: "hidden" }}>
                  {/* Statement Card Header */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.875rem 1.25rem", borderBottom: "1px solid var(--border)", background: "var(--surface-2)" }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: "0.9375rem", color: "var(--text-primary)" }}>
                        Statement of Profit & Loss
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "2px" }}>
                        {currentPeriodLabel} · Accrual Basis
                      </div>
                    </div>
                    <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", padding: "0.25rem 0.625rem", borderRadius: "999px", background: "var(--surface-1)", border: "1px solid var(--border)" }}>
                      Double-Entry Books
                    </span>
                  </div>

                  {/* Statement Table */}
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8125rem" }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border)", background: "var(--surface-1)" }}>
                        <th style={{ padding: "0.5rem 1.25rem", textAlign: "left", color: "var(--text-secondary)", fontWeight: 600, fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                          Account & Line Item
                        </th>
                        <th style={{ padding: "0.5rem 1rem", textAlign: "left", color: "var(--text-secondary)", fontWeight: 600, fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: "0.05em", width: "120px" }}>
                          Code
                        </th>
                        <th style={{ padding: "0.5rem 1.25rem", textAlign: "right", color: "var(--text-secondary)", fontWeight: 600, fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: "0.05em", width: "160px" }}>
                          Amount
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {/* 1. Operating Revenue */}
                      <tr style={{ background: "rgba(16,185,129,0.03)", borderBottom: "1px solid var(--border)" }}>
                        <td colSpan={3} style={{ padding: "0.5rem 1.25rem", fontWeight: 700, fontSize: "0.75rem", color: "#10b981", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                          Operating Revenue & Sales
                        </td>
                      </tr>
                      {pl.revenue.length > 0 ? (
                        pl.revenue.map((a: any) => (
                          <tr key={a.account_id} style={{ borderBottom: "1px solid var(--border)" }}>
                            <td style={{ padding: "0.625rem 1.25rem", color: "var(--text-primary)", fontWeight: 500 }}>
                              {a.account_name}
                            </td>
                            <td style={{ padding: "0.625rem 1rem", color: "var(--text-secondary)", fontFamily: "monospace", fontSize: "0.75rem" }}>
                              {a.account_code ?? "—"}
                            </td>
                            <td style={{ padding: "0.625rem 1.25rem", textAlign: "right", color: "#10b981", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                              {fmt(a.balance)}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr style={{ borderBottom: "1px solid var(--border)" }}>
                          <td colSpan={3} style={{ padding: "0.625rem 1.25rem", color: "var(--text-secondary)", fontStyle: "italic" }}>
                            No revenue recorded in this period
                          </td>
                        </tr>
                      )}
                      <tr style={{ borderBottom: "1px solid var(--border)", background: "var(--surface-1)" }}>
                        <td colSpan={2} style={{ padding: "0.5rem 1.25rem", fontWeight: 600, color: "var(--text-primary)", fontSize: "0.78rem" }}>
                          Total Operating Revenue
                        </td>
                        <td style={{ padding: "0.5rem 1.25rem", textAlign: "right", fontWeight: 700, color: "#10b981", fontVariantNumeric: "tabular-nums" }}>
                          {fmt(pl.total_revenue)}
                        </td>
                      </tr>

                      {/* 2. Cost of Goods Sold */}
                      <tr style={{ background: "rgba(2,132,199,0.03)", borderBottom: "1px solid var(--border)" }}>
                        <td colSpan={3} style={{ padding: "0.5rem 1.25rem", fontWeight: 700, fontSize: "0.75rem", color: "#0284c7", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                          Cost of Goods Sold (Direct Costs)
                        </td>
                      </tr>
                      {cogsList.length > 0 ? (
                        cogsList.map((a: any) => (
                          <tr key={a.account_id} style={{ borderBottom: "1px solid var(--border)" }}>
                            <td style={{ padding: "0.625rem 1.25rem", color: "var(--text-primary)", fontWeight: 500 }}>
                              {a.account_name}
                            </td>
                            <td style={{ padding: "0.625rem 1rem", color: "var(--text-secondary)", fontFamily: "monospace", fontSize: "0.75rem" }}>
                              {a.account_code ?? "—"}
                            </td>
                            <td style={{ padding: "0.625rem 1.25rem", textAlign: "right", color: "#0284c7", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                              {fmt(Math.abs(a.balance))}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr style={{ borderBottom: "1px solid var(--border)" }}>
                          <td colSpan={3} style={{ padding: "0.625rem 1.25rem", color: "var(--text-secondary)", fontStyle: "italic" }}>
                            No direct product costs recorded in this period
                          </td>
                        </tr>
                      )}
                      <tr style={{ borderBottom: "1px solid var(--border)", background: "var(--surface-1)" }}>
                        <td colSpan={2} style={{ padding: "0.5rem 1.25rem", fontWeight: 600, color: "var(--text-primary)", fontSize: "0.78rem" }}>
                          Total Cost of Goods Sold
                        </td>
                        <td style={{ padding: "0.5rem 1.25rem", textAlign: "right", fontWeight: 700, color: "#0284c7", fontVariantNumeric: "tabular-nums" }}>
                          {fmt(totalCogs)}
                        </td>
                      </tr>

                      {/* 3. GROSS PROFIT ROW */}
                      <tr style={{ background: "rgba(16,185,129,0.06)", borderTop: "2px solid var(--border)", borderBottom: "2px solid var(--border)" }}>
                        <td colSpan={2} style={{ padding: "0.75rem 1.25rem" }}>
                          <span style={{ fontWeight: 700, fontSize: "0.85rem", color: "var(--text-primary)" }}>
                            = Gross Profit (Revenue − COGS)
                          </span>
                          <span style={{ marginLeft: "0.75rem", fontSize: "0.7rem", fontWeight: 600, padding: "0.15rem 0.45rem", borderRadius: "999px", background: "rgba(16,185,129,0.12)", color: "#10b981" }}>
                            {grossMarginPct}% Margin
                          </span>
                        </td>
                        <td style={{ padding: "0.75rem 1.25rem", textAlign: "right", fontWeight: 700, fontSize: "0.9375rem", color: grossProfit >= 0 ? "#10b981" : "#ef4444", fontVariantNumeric: "tabular-nums" }}>
                          {fmt(grossProfit)}
                        </td>
                      </tr>

                      {/* 4. Operating Expenses (OPEX) */}
                      <tr style={{ background: "rgba(244,63,94,0.02)", borderBottom: "1px solid var(--border)" }}>
                        <td colSpan={3} style={{ padding: "0.5rem 1.25rem", fontWeight: 700, fontSize: "0.75rem", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                          Operating Expenses (OPEX)
                        </td>
                      </tr>
                      {opexList.length > 0 ? (
                        opexList.map((a: any) => (
                          <tr key={a.account_id} style={{ borderBottom: "1px solid var(--border)" }}>
                            <td style={{ padding: "0.625rem 1.25rem", color: "var(--text-primary)", fontWeight: 500 }}>
                              {a.account_name}
                            </td>
                            <td style={{ padding: "0.625rem 1rem", color: "var(--text-secondary)", fontFamily: "monospace", fontSize: "0.75rem" }}>
                              {a.account_code ?? "—"}
                            </td>
                            <td style={{ padding: "0.625rem 1.25rem", textAlign: "right", color: "var(--text-primary)", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                              {fmt(Math.abs(a.balance))}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr style={{ borderBottom: "1px solid var(--border)" }}>
                          <td colSpan={3} style={{ padding: "0.625rem 1.25rem", color: "var(--text-secondary)", fontStyle: "italic" }}>
                            No operating expenses recorded in this period
                          </td>
                        </tr>
                      )}
                      <tr style={{ borderBottom: "1px solid var(--border)", background: "var(--surface-1)" }}>
                        <td colSpan={2} style={{ padding: "0.5rem 1.25rem", fontWeight: 600, color: "var(--text-primary)", fontSize: "0.78rem" }}>
                          Total Operating Expenses
                        </td>
                        <td style={{ padding: "0.5rem 1.25rem", textAlign: "right", fontWeight: 700, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                          {fmt(totalOpex)}
                        </td>
                      </tr>

                      {/* 5. NET PROFIT BOTTOM LINE */}
                      <tr style={{ background: netProfit >= 0 ? "rgba(16,185,129,0.08)" : "rgba(239,68,68,0.08)", borderTop: "2px solid var(--border)" }}>
                        <td colSpan={2} style={{ padding: "0.875rem 1.25rem" }}>
                          <span style={{ fontWeight: 700, fontSize: "0.9375rem", color: "var(--text-primary)" }}>
                            = Net Profit / (Loss)
                          </span>
                          <span style={{ marginLeft: "0.75rem", fontSize: "0.7rem", fontWeight: 600, padding: "0.15rem 0.5rem", borderRadius: "999px", background: netProfit >= 0 ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)", color: netProfit >= 0 ? "#10b981" : "#ef4444" }}>
                            {netMarginPct}% Net Margin
                          </span>
                        </td>
                        <td style={{ padding: "0.875rem 1.25rem", textAlign: "right", fontWeight: 800, fontSize: "1.125rem", color: netProfit >= 0 ? "#10b981" : "#ef4444", fontVariantNumeric: "tabular-nums" }}>
                          {fmt(netProfit)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {/* ═══════════════════════════════════════════════════════════════════
              BALANCE SHEET STATEMENT
             ═══════════════════════════════════════════════════════════════════ */}
          {activeTab.value === "bs" && bsData.value && (() => {
            const bs = bsData.value;
            const diff = Math.abs(bs.total_assets - (bs.total_liabilities + bs.total_equity));
            const isBalanced = diff < 1;

            const sections = [
              { label: "Assets",      data: bs.assets,      total: bs.total_assets,      color: "#10b981" },
              { label: "Liabilities", data: bs.liabilities, total: bs.total_liabilities, color: "#f43f5e" },
              { label: "Equity",      data: bs.equity,      total: bs.total_equity,      color: "#8b5cf6" },
            ];

            return (
              <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                {/* Balance Status Banner */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0.75rem 1rem", background: "var(--surface-2)", border: `1px solid ${isBalanced ? "var(--border)" : "#ef4444"}`, borderRadius: "0.625rem" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <span style={{ color: isBalanced ? "#10b981" : "#ef4444", fontWeight: 700 }}>
                      {isBalanced ? "✓" : "⚠"}
                    </span>
                    <span style={{ fontWeight: 600, fontSize: "0.875rem", color: "var(--text-primary)" }}>
                      {isBalanced ? "Balance Sheet Equation Balanced" : "Balance Sheet Out of Balance"}
                    </span>
                    <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                      (Assets = Liabilities + Equity)
                    </span>
                  </div>
                  <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>
                    Assets: {fmt(bs.total_assets)} · L+E: {fmt(bs.total_liabilities + bs.total_equity)}
                  </div>
                </div>

                {/* Sections */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "1rem" }}>
                  {sections.map(s => (
                    <div key={s.label} style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.625rem", overflow: "hidden" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.75rem 1rem", borderBottom: "1px solid var(--border)", background: "var(--surface-1)" }}>
                        <span style={{ fontWeight: 700, fontSize: "0.8125rem", textTransform: "uppercase", letterSpacing: "0.05em", color: s.color }}>
                          {s.label}
                        </span>
                        <span style={{ fontWeight: 700, fontSize: "0.875rem", color: s.color, fontVariantNumeric: "tabular-nums" }}>
                          {fmt(s.total)}
                        </span>
                      </div>
                      <div style={{ padding: "0.5rem 0" }}>
                        {s.data.length > 0 ? (
                          s.data.map((a: any) => (
                            <div key={a.account_id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.4rem 1rem" }}>
                              <span style={{ fontSize: "0.8125rem", color: "var(--text-primary)" }}>
                                {a.account_code ? `[${a.account_code}] ` : ""}{a.account_name}
                              </span>
                              <span style={{ fontSize: "0.8125rem", fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>
                                {fmt(Math.abs(a.balance))}
                              </span>
                            </div>
                          ))
                        ) : (
                          <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", padding: "0.5rem 1rem", fontStyle: "italic" }}>
                            No accounts in this category
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* ═══════════════════════════════════════════════════════════════════
              TRIAL BALANCE STATEMENT
             ═══════════════════════════════════════════════════════════════════ */}
          {activeTab.value === "tb" && tbData.value && (() => {
            const tb = tbData.value;
            return (
              <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                {/* Balance Status Banner */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0.75rem 1rem", background: "var(--surface-2)", border: `1px solid ${tb.is_balanced ? "var(--border)" : "#ef4444"}`, borderRadius: "0.625rem" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <span style={{ color: tb.is_balanced ? "#10b981" : "#ef4444", fontWeight: 700 }}>
                      {tb.is_balanced ? "✓" : "⚠"}
                    </span>
                    <span style={{ fontWeight: 600, fontSize: "0.875rem", color: "var(--text-primary)" }}>
                      {tb.is_balanced ? "Trial Balance Perfectly Balanced" : "Trial Balance Unbalanced — Check Journal Entries"}
                    </span>
                  </div>
                  <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>
                    Debit: {fmt(tb.total_debit)} · Credit: {fmt(tb.total_credit)}
                  </div>
                </div>

                <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.625rem", overflow: "hidden" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8125rem" }}>
                    <thead style={{ background: "var(--surface-1)", borderBottom: "1px solid var(--border)" }}>
                      <tr>
                        {["Code", "Account", "Debit", "Credit", "Net Balance"].map(h => (
                          <th
                            key={h}
                            style={{
                              padding: "0.5rem 1rem",
                              textAlign: h === "Code" || h === "Account" ? "left" : "right",
                              fontWeight: 600,
                              fontSize: "0.72rem",
                              color: "var(--text-secondary)",
                              textTransform: "uppercase",
                              letterSpacing: "0.05em",
                            }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {tb.rows.map((r: any) => (
                        <tr key={r.account_id} style={{ borderBottom: "1px solid var(--border)" }}>
                          <td style={{ padding: "0.5rem 1rem", fontFamily: "monospace", fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                            {r.account_code ?? "—"}
                          </td>
                          <td style={{ padding: "0.5rem 1rem", color: "var(--text-primary)", fontWeight: 500 }}>
                            {r.account_name}
                          </td>
                          <td style={{ padding: "0.5rem 1rem", textAlign: "right", fontVariantNumeric: "tabular-nums", color: r.total_debit > 0 ? "var(--text-primary)" : "var(--text-secondary)" }}>
                            {r.total_debit > 0 ? fmt(r.total_debit) : "—"}
                          </td>
                          <td style={{ padding: "0.5rem 1rem", textAlign: "right", color: r.total_credit > 0 ? "#10b981" : "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>
                            {r.total_credit > 0 ? fmt(r.total_credit) : "—"}
                          </td>
                          <td style={{ padding: "0.5rem 1rem", textAlign: "right", fontWeight: 600, fontVariantNumeric: "tabular-nums", color: r.net_balance >= 0 ? "var(--text-primary)" : "#ef4444" }}>
                            {fmt(r.net_balance)}
                          </td>
                        </tr>
                      ))}
                      <tr style={{ borderTop: "2px solid var(--border)", fontWeight: 700, background: "var(--surface-1)" }}>
                        <td colSpan={2} style={{ padding: "0.625rem 1rem", fontSize: "0.75rem", color: "var(--text-secondary)", textTransform: "uppercase" }}>
                          Total
                        </td>
                        <td style={{ padding: "0.625rem 1rem", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                          {fmt(tb.total_debit)}
                        </td>
                        <td style={{ padding: "0.625rem 1rem", textAlign: "right", color: "#10b981", fontVariantNumeric: "tabular-nums" }}>
                          {fmt(tb.total_credit)}
                        </td>
                        <td style={{ padding: "0.625rem 1rem", textAlign: "right", fontVariantNumeric: "tabular-nums" }} />
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}
        </>
      )}
    </div>
  );
});
