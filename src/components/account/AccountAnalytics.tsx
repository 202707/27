/* eslint-disable @typescript-eslint/no-unused-vars */
// src/components/account/AccountAnalytics.tsx
// Comprehensive Double-Entry Accounts & P&L Analytics view matching Billing Analytics design.
// Features: 7d/30d/6m/12m/lifetime time ranges, metric switcher, expense category breakdown, best income days, and YoY table.

import { component$, useStylesScoped$, useSignal, useVisibleTask$, $, QRL } from "@builder.io/qwik";
import { Link, useNavigate } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import {
  LuArrowLeft,
  LuTrendingUp,
  LuTrendingDown,
  LuReceipt,
  LuRefreshCw,
  LuPercent,
  LuLandmark,
  LuPieChart,
  LuFileSpreadsheet,
} from "@qwikest/icons/lucide";
import { fmtMoney } from "~/lib/fin-format";

const STYLES = `
  .aa-wrap { max-width: 1080px; margin: 0 auto; }
  .aa-stat-grid {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 1rem;
    margin-bottom: 1.5rem;
  }
  @media (max-width: 1100px) { .aa-stat-grid { grid-template-columns: repeat(3, 1fr); } }
  @media (max-width: 768px) { .aa-stat-grid { grid-template-columns: repeat(2, 1fr); } }
  @media (max-width: 540px) { .aa-stat-grid { grid-template-columns: 1fr; } }
  .aa-stat-card {
    padding: 1.25rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    position: relative;
    overflow: hidden;
  }
  .aa-chart-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 1.5rem;
    margin-bottom: 1.5rem;
  }
  .aa-bars-scroll {
    overflow-x: auto;
    overflow-y: visible;
    -webkit-overflow-scrolling: touch;
  }
  .aa-bars {
    height: 190px;
    display: flex;
    align-items: flex-end;
    gap: 4px;
    padding-top: 2.75rem;
    min-width: 100%;
    overflow: visible;
  }
  .aa-bar-wrap {
    flex: 1;
    min-width: 10px;
    position: relative;
    display: flex;
    align-items: flex-end;
    height: 100%;
    cursor: default;
  }
  .aa-bar-tip {
    display: none;
    position: absolute;
    top: 4px;
    left: 50%;
    transform: translateX(-50%);
    background: #1e1e2e;
    border: 1px solid rgba(255,255,255,0.15);
    color: #fff;
    padding: 0.4rem 0.65rem;
    border-radius: 0.4rem;
    font-size: 0.7rem;
    white-space: nowrap;
    z-index: 200;
    pointer-events: none;
    box-shadow: 0 4px 16px rgba(0,0,0,0.5);
  }
  .aa-bar-wrap:hover .aa-bar-tip { display: block; }
  .aa-breakdown-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 1rem;
    margin-bottom: 1.5rem;
  }
  @media (max-width: 960px) { .aa-breakdown-grid { grid-template-columns: 1fr; } }
  .aa-breakdown-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 1.25rem;
  }
  .aa-select {
    height: 2rem;
    padding: 0 0.75rem;
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    font-size: 0.8125rem;
    background: var(--surface-2);
    color: var(--text-primary);
    cursor: pointer;
  }
  .skeleton {
    background: var(--surface-2);
    border-radius: 0.75rem;
    animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
  }
  @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
`;

interface AccountAnalyticsProps {
  backUrl?: string;
  currency?: string;
}

interface PnlDataPoint {
  date?: string;
  month?: string;
  label?: string;
  income?: number;
  cogs?: number;
  gross_profit?: number;
  expenses?: number;
  profit?: number;
}

const parseJson = (s?: string | null, def: any = []) => {
  if (!s) return def;
  try { return JSON.parse(s); } catch { return def; }
};

export const AccountAnalytics = component$<AccountAnalyticsProps>(({ backUrl = "/dashboard/accounts/", currency = "INR" }) => {
  useStylesScoped$(STYLES);
  const nav = useNavigate();

  const loading = useSignal(true);
  const syncing = useSignal(false);
  const error = useSignal<string | null>(null);
  const analytics = useSignal<any | null>(null);

  const timeRange = useSignal<"7d" | "30d" | "6m" | "12m" | "lifetime">("6m");
  const metricType = useSignal<"income" | "cogs" | "gross_profit" | "expenses" | "profit">("income");

  const loadData = $(async () => {
    loading.value = true;
    error.value = null;
    try {
      const data = await invoke<any>("fin_get_accounts_analytics");
      analytics.value = data;
    } catch (err: any) {
      console.error("[AccountAnalytics] fetch failed:", err);
      error.value = err?.message || String(err);
    } finally {
      loading.value = false;
    }
  });

  const handleSync = $(async () => {
    syncing.value = true;
    try {
      const fresh = await invoke<any>("fin_aggregate_accounts_analytics");
      analytics.value = fresh;
    } catch (err: any) {
      console.error("[AccountAnalytics] sync failed:", err);
      error.value = err?.message || String(err);
    } finally {
      syncing.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    await loadData();
  });

  const d = analytics.value;

  // Compute chart points based on selection
  const chartPoints: PnlDataPoint[] = (() => {
    if (!d) return [];
    if (timeRange.value === "lifetime") {
      const incObj: Record<string, number> = parseJson(d.income_lifetime, {});
      const cogsObj: Record<string, number> = parseJson(d.cogs_lifetime, {});
      const expObj: Record<string, number> = parseJson(d.expense_lifetime, {});
      const prfObj: Record<string, number> = parseJson(d.profit_lifetime, {});
      const yrs = [...new Set([...Object.keys(incObj), ...Object.keys(cogsObj), ...Object.keys(expObj), ...Object.keys(prfObj)])].sort();
      return yrs.map((y) => {
        const inc = incObj[y] ?? 0;
        const cogs = cogsObj[y] ?? 0;
        const gp = inc - cogs;
        const exp = expObj[y] ?? 0;
        const prf = prfObj[y] ?? (gp - exp);
        return {
          date: y,
          income: inc,
          cogs,
          gross_profit: gp,
          expenses: exp,
          profit: prf,
        };
      });
    }

    if (timeRange.value === "7d") {
      const i7: PnlDataPoint[] = parseJson(d.income_7d, []);
      const c7: PnlDataPoint[] = parseJson(d.cogs_7d, []);
      const e7: PnlDataPoint[] = parseJson(d.expense_7d, []);
      const p7: PnlDataPoint[] = parseJson(d.profit_7d, []);
      return i7.map((pt, i) => {
        const inc = pt.income ?? 0;
        const cogs = c7[i]?.cogs ?? 0;
        const exp = e7[i]?.expenses ?? 0;
        const gp = inc - cogs;
        const prf = p7[i]?.profit ?? (gp - exp);
        return {
          date: pt.date || `D${i + 1}`,
          income: inc,
          cogs,
          gross_profit: gp,
          expenses: exp,
          profit: prf,
        };
      });
    }

    if (timeRange.value === "30d") {
      const i30: PnlDataPoint[] = parseJson(d.income_30d, []);
      const c30: PnlDataPoint[] = parseJson(d.cogs_30d, []);
      const e30: PnlDataPoint[] = parseJson(d.expense_30d, []);
      const p30: PnlDataPoint[] = parseJson(d.profit_30d, []);
      return i30.map((pt, i) => {
        const inc = pt.income ?? 0;
        const cogs = c30[i]?.cogs ?? 0;
        const exp = e30[i]?.expenses ?? 0;
        const gp = inc - cogs;
        const prf = p30[i]?.profit ?? (gp - exp);
        return {
          date: pt.date || `D${i + 1}`,
          income: inc,
          cogs,
          gross_profit: gp,
          expenses: exp,
          profit: prf,
        };
      });
    }

    if (timeRange.value === "6m") {
      const all12: PnlDataPoint[] = parseJson(d.pnl_12m, []);
      return all12.slice(-6);
    }

    // 12m
    return parseJson(d.pnl_12m, []);
  })();

  const maxVal = Math.max(
    ...chartPoints.map((p) => {
      if (metricType.value === "cogs") return p.cogs ?? 0;
      if (metricType.value === "gross_profit") return Math.abs(p.gross_profit ?? 0);
      if (metricType.value === "expenses") return p.expenses ?? 0;
      if (metricType.value === "profit") return Math.abs(p.profit ?? 0);
      return p.income ?? 0;
    }),
    1
  );

  const expBreakdownObj: Record<string, number> = parseJson(d?.expense_breakdown, {});
  const expEntries = Object.entries(expBreakdownObj).sort((a, b) => b[1] - a[1]);
  const totalExpSum = expEntries.reduce((sum, [, val]) => sum + val, 0) || d?.total_expenses || 1;

  // Best income days (from 30d)
  const bestIncomeDays: PnlDataPoint[] = (() => {
    const raw30: PnlDataPoint[] = parseJson(d?.income_30d, []);
    return [...raw30].sort((a, b) => (b.income ?? 0) - (a.income ?? 0)).slice(0, 5);
  })();
  const maxIncomeDay = bestIncomeDays[0]?.income ?? 1;

  // Lifetime Multi-Year Table points
  const yearlyPnl: PnlDataPoint[] = (() => {
    if (!d) return [];
    const incObj: Record<string, number> = parseJson(d.income_lifetime, {});
    const cogsObj: Record<string, number> = parseJson(d.cogs_lifetime, {});
    const expObj: Record<string, number> = parseJson(d.expense_lifetime, {});
    const prfObj: Record<string, number> = parseJson(d.profit_lifetime, {});
    const yrs = [...new Set([...Object.keys(incObj), ...Object.keys(cogsObj), ...Object.keys(expObj), ...Object.keys(prfObj)])].sort();
    return yrs.map((y) => {
      const inc = incObj[y] ?? 0;
      const cogs = cogsObj[y] ?? 0;
      const gp = inc - cogs;
      const exp = expObj[y] ?? 0;
      const prf = prfObj[y] ?? (gp - exp);
      return {
        date: y,
        income: inc,
        cogs,
        gross_profit: gp,
        expenses: exp,
        profit: prf,
      };
    });
  })();

  const isProfitable = (d?.net_profit ?? 0) >= 0;
  const len = chartPoints.length;
  const xLabels = len > 0
    ? [
        chartPoints[0].date || chartPoints[0].label || "",
        len >= 6 ? chartPoints[Math.floor(len / 2)].date || chartPoints[Math.floor(len / 2)].label || "" : null,
        len > 1 ? chartPoints[len - 1].date || chartPoints[len - 1].label || "" : null,
      ].filter(Boolean) as string[]
    : [];

  return (
    <div style={{ padding: "1.5rem" }}>
      <div class="aa-wrap">
        {/* Top Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.5rem", flexWrap: "wrap", gap: "1rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <Link
              href={backUrl}
              style={{
                background: "transparent",
                border: "none",
                color: "var(--text-secondary)",
                textDecoration: "none",
                display: "flex",
                alignItems: "center",
                gap: "0.35rem",
                fontSize: "0.875rem",
                padding: "0.25rem",
              }}
            >
              <LuArrowLeft style="width:1rem;height:1rem;" />
              Accounts Hub
            </Link>
            <span style={{ color: "var(--border)" }}>/</span>
            <h1 style={{ fontSize: "1.125rem", fontWeight: "600", color: "var(--text-primary)", margin: 0 }}>
              Financial & Ledger Analytics
            </h1>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              onClick$={handleSync}
              disabled={syncing.value}
              style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}
            >
              <LuRefreshCw style={`width:0.875rem;height:0.875rem; ${syncing.value ? "animation: spin 1s linear infinite;" : ""}`} />
              {syncing.value ? "Re-aggregating..." : "Sync Analytics"}
            </button>
          </div>
        </div>

        {/* Error Alert */}
        {error.value && (
          <div style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "0.5rem", padding: "1rem", color: "#ef4444", fontSize: "0.875rem", marginBottom: "1.25rem" }}>
            {error.value}
          </div>
        )}

        {/* Skeletons */}
        {loading.value ? (
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: "1rem", marginBottom: "1.25rem" }}>
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} class="skeleton" style={{ height: "100px", animationDelay: `${i * 120}ms` }} />
              ))}
            </div>
            <div class="skeleton" style={{ height: "320px", marginBottom: "1.25rem" }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "1rem" }}>
              <div class="skeleton" style={{ height: "220px" }} />
              <div class="skeleton" style={{ height: "220px" }} />
              <div class="skeleton" style={{ height: "220px" }} />
            </div>
          </div>
        ) : d ? (
          <>
            {/* Multi-Step Stat Cards (QuickBooks Style) */}
            <div class="aa-stat-grid">
              {/* 1. Total Revenue / Income */}
              <div class="aa-stat-card" style="background: linear-gradient(145deg, rgba(16,185,129,0.12), rgba(16,185,129,0.04)); border-color: rgba(16,185,129,0.3);">
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", color: "#10b981", fontSize: "0.8125rem", marginBottom: "0.5rem" }}>
                  <LuReceipt style="width:0.875rem;height:0.875rem;" /> Revenue (Sales)
                </div>
                <div style={{ fontSize: "1.5rem", fontWeight: "700", color: "#10b981", fontVariantNumeric: "tabular-nums" }}>
                  {fmtMoney(d.total_income ?? 0, currency)}
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>
                  {d.active_accounts_count ?? 0} active accounts
                </div>
              </div>

              {/* 2. Cost of Goods Sold (COGS) */}
              <div class="aa-stat-card" style="background: linear-gradient(145deg, rgba(249,115,22,0.12), rgba(249,115,22,0.04)); border-color: rgba(249,115,22,0.3);">
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", color: "#f97316", fontSize: "0.8125rem", marginBottom: "0.5rem" }}>
                  <LuReceipt style="width:0.875rem;height:0.875rem;" /> Cost of Goods (COGS)
                </div>
                <div style={{ fontSize: "1.5rem", fontWeight: "700", color: "#f97316", fontVariantNumeric: "tabular-nums" }}>
                  {fmtMoney(d.total_cogs ?? 0, currency)}
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>
                  Account 5001 • Merchandise
                </div>
              </div>

              {/* 3. Gross Profit & Margin */}
              <div class="aa-stat-card" style="background: linear-gradient(145deg, rgba(6,182,212,0.12), rgba(6,182,212,0.04)); border-color: rgba(6,182,212,0.3);">
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", color: "#06b6d4", fontSize: "0.8125rem", marginBottom: "0.5rem" }}>
                  <LuTrendingUp style="width:0.875rem;height:0.875rem;" /> Gross Profit
                </div>
                <div style={{ fontSize: "1.5rem", fontWeight: "700", color: "#06b6d4", fontVariantNumeric: "tabular-nums" }}>
                  {fmtMoney(d.gross_profit ?? ((d.total_income ?? 0) - (d.total_cogs ?? 0)), currency)}
                </div>
                <div style={{ fontSize: "0.75rem", color: "#06b6d4", marginTop: "0.25rem", fontWeight: 600 }}>
                  {d.gross_margin_pct ? `${d.gross_margin_pct.toFixed(1)}% margin` : "0.0% margin"}
                </div>
              </div>

              {/* 4. Operating Expenses */}
              <div class="aa-stat-card" style="background: linear-gradient(145deg, rgba(245,158,11,0.12), rgba(245,158,11,0.04)); border-color: rgba(245,158,11,0.3);">
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", color: "#f59e0b", fontSize: "0.8125rem", marginBottom: "0.5rem" }}>
                  <LuTrendingDown style="width:0.875rem;height:0.875rem;" /> Operating Expenses
                </div>
                <div style={{ fontSize: "1.5rem", fontWeight: "700", color: "#f59e0b", fontVariantNumeric: "tabular-nums" }}>
                  {fmtMoney(d.total_expenses ?? 0, currency)}
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>
                  {expEntries.length} expense categories
                </div>
              </div>

              {/* 5. Net Profit & Margin */}
              <div class="aa-stat-card" style={`background: linear-gradient(145deg, ${isProfitable ? "rgba(16,185,129,0.08)" : "rgba(239,68,68,0.08)"}, var(--surface-2)); border-color: ${isProfitable ? "rgba(16,185,129,0.3)" : "rgba(239,68,68,0.3)"};`}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", color: isProfitable ? "#10b981" : "#ef4444", fontSize: "0.8125rem", marginBottom: "0.5rem" }}>
                  {isProfitable ? <LuTrendingUp style="width:0.875rem;height:0.875rem;" /> : <LuTrendingDown style="width:0.875rem;height:0.875rem;" />} Net Profit
                </div>
                <div style={{ fontSize: "1.5rem", fontWeight: "700", color: isProfitable ? "var(--text-primary)" : "#ef4444", fontVariantNumeric: "tabular-nums" }}>
                  {fmtMoney(d.net_profit ?? 0, currency)}
                </div>
                <div style={{ fontSize: "0.75rem", color: isProfitable ? "#10b981" : "#ef4444", marginTop: "0.25rem", fontWeight: 600 }}>
                  {d.profit_margin_pct ? `${d.profit_margin_pct.toFixed(1)}% margin` : "0.0% margin"}
                </div>
              </div>
            </div>

            {/* Time Series Bar Chart Card */}
            <div class="aa-chart-card">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.25rem", flexWrap: "wrap", gap: "0.75rem" }}>
                <div>
                  <h3 style={{ fontSize: "1rem", fontWeight: "600", margin: 0, color: "var(--text-primary)" }}>
                    {metricType.value === "income"
                      ? "Revenue & Sales"
                      : metricType.value === "cogs"
                      ? "Cost of Goods Sold (COGS)"
                      : metricType.value === "gross_profit"
                      ? "Gross Profit"
                      : metricType.value === "expenses"
                      ? "Operating Expenses"
                      : "Net Profit / (Loss)"}{" "}
                    Trend
                  </h3>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                    Double-entry ledger stream aggregation
                  </span>
                </div>

                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <select
                    class="aa-select"
                    value={metricType.value}
                    onChange$={(e) => {
                      metricType.value = (e.target as HTMLSelectElement).value as any;
                    }}
                  >
                    <option value="income">Revenue / Sales</option>
                    <option value="cogs">Cost of Goods (COGS)</option>
                    <option value="gross_profit">Gross Profit</option>
                    <option value="expenses">Operating Expenses</option>
                    <option value="profit">Net Profit</option>
                  </select>

                  <select
                    class="aa-select"
                    value={timeRange.value}
                    onChange$={(e) => {
                      timeRange.value = (e.target as HTMLSelectElement).value as any;
                    }}
                  >
                    <option value="7d">Last 7 Days</option>
                    <option value="30d">Last 30 Days</option>
                    <option value="6m">Last 6 Months</option>
                    <option value="12m">Last 12 Months</option>
                    <option value="lifetime">Lifetime (Yearly)</option>
                  </select>
                </div>
              </div>

              {chartPoints.length > 0 ? (
                <>
                  <div class="aa-bars-scroll">
                    <div class="aa-bars">
                      {chartPoints.map((pt, idx) => {
                        const val =
                          metricType.value === "cogs"
                            ? pt.cogs ?? 0
                            : metricType.value === "gross_profit"
                            ? pt.gross_profit ?? 0
                            : metricType.value === "expenses"
                            ? pt.expenses ?? 0
                            : metricType.value === "profit"
                            ? pt.profit ?? 0
                            : pt.income ?? 0;

                        const absVal = Math.abs(val);
                        const h = maxVal > 0 ? Math.max((absVal / maxVal) * 165, absVal > 0 ? 5 : 0) : 0;
                        const dateLabel = pt.date || pt.label || `M${idx + 1}`;

                        const bg =
                          metricType.value === "cogs"
                            ? "linear-gradient(180deg, #f97316 0%, rgba(249,115,22,0.25) 100%)"
                            : metricType.value === "gross_profit"
                            ? val >= 0
                              ? "linear-gradient(180deg, #06b6d4 0%, rgba(6,182,212,0.25) 100%)"
                              : "linear-gradient(180deg, #ef4444 0%, rgba(239,68,68,0.25) 100%)"
                            : metricType.value === "expenses"
                            ? "linear-gradient(180deg, #f59e0b 0%, rgba(245,158,11,0.25) 100%)"
                            : metricType.value === "profit"
                            ? val >= 0
                              ? "linear-gradient(180deg, #10b981 0%, rgba(16,185,129,0.25) 100%)"
                              : "linear-gradient(180deg, #ef4444 0%, rgba(239,68,68,0.25) 100%)"
                            : "linear-gradient(180deg, var(--accent) 0%, rgba(99,102,241,0.25) 100%)";

                        const borderCol =
                          metricType.value === "cogs"
                            ? "#f97316"
                            : metricType.value === "gross_profit"
                            ? val >= 0
                              ? "#06b6d4"
                              : "#ef4444"
                            : metricType.value === "expenses"
                            ? "#f59e0b"
                            : metricType.value === "profit"
                            ? val >= 0
                              ? "#10b981"
                              : "#ef4444"
                            : "var(--accent)";

                        return (
                          <div key={idx} class="aa-bar-wrap">
                            <div class="aa-bar-tip">
                              <div style={{ fontWeight: 600, marginBottom: "0.2rem", fontSize: "0.7rem", color: "rgba(255,255,255,0.6)" }}>
                                {dateLabel}
                              </div>
                              <div style={{ fontWeight: 700 }}>
                                {fmtMoney(val, currency)}
                              </div>
                            </div>
                            <div
                              style={{
                                width: "100%",
                                height: `${h}px`,
                                borderRadius: "0.25rem 0.25rem 0 0",
                                background: bg,
                                border: `1px solid ${borderCol}`,
                              }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "var(--text-secondary)", paddingTop: "0.625rem", borderTop: "1px solid var(--border)" }}>
                    {xLabels[0] && <span style={{ flex: 1, textAlign: "left" }}>{xLabels[0]}</span>}
                    {xLabels.length === 3 && <span style={{ flex: 1, textAlign: "center" }}>{xLabels[1]}</span>}
                    {xLabels.length >= 2 && <span style={{ flex: 1, textAlign: "right" }}>{xLabels[xLabels.length - 1]}</span>}
                  </div>
                </>
              ) : (
                <div style={{ height: "200px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-secondary)", fontSize: "0.875rem" }}>
                  No transaction data recorded yet
                </div>
              )}
            </div>

            {/* Breakdown Cards Grid */}
            <div class="aa-breakdown-grid">
              {/* Expense Category Breakdown */}
              <div class="aa-breakdown-card">
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem" }}>
                  <LuPieChart style="width:1rem;height:1rem;color:#f59e0b;" />
                  <h3 style={{ fontSize: "0.9375rem", fontWeight: 600, margin: 0, color: "var(--text-primary)" }}>
                    Operating Expense Categories
                  </h3>
                </div>

                {expEntries.length > 0 ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    {expEntries.map(([cat, amt]) => {
                      const pct = totalExpSum > 0 ? (amt / totalExpSum) * 100 : 0;
                      return (
                        <div key={cat}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8125rem", marginBottom: "0.25rem" }}>
                            <span style={{ fontWeight: 500, color: "var(--text-primary)" }}>{cat}</span>
                            <span style={{ fontWeight: 600 }}>{fmtMoney(amt, currency)} ({pct.toFixed(1)}%)</span>
                          </div>
                          <div style={{ height: "5px", background: "var(--border)", borderRadius: "3px", overflow: "hidden" }}>
                            <div style={{ height: "100%", width: `${pct}%`, background: "#f59e0b", borderRadius: "3px" }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p style={{ color: "var(--text-secondary)", fontSize: "0.8125rem", margin: 0 }}>
                    No operating expense transactions logged yet
                  </p>
                )}
              </div>

              {/* Best Income Days */}
              <div class="aa-breakdown-card">
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem" }}>
                  <LuTrendingUp style="width:1rem;height:1rem;color:#10b981;" />
                  <h3 style={{ fontSize: "0.9375rem", fontWeight: 600, margin: 0, color: "var(--text-primary)" }}>
                    Best Revenue Days (30d)
                  </h3>
                </div>

                {bestIncomeDays.length > 0 && (bestIncomeDays[0].income ?? 0) > 0 ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    {bestIncomeDays.map((pt, i) => {
                      const inc = pt.income ?? 0;
                      const pct = maxIncomeDay > 0 ? (inc / maxIncomeDay) * 100 : 0;
                      return (
                        <div key={i}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8125rem", marginBottom: "0.25rem" }}>
                            <span style={{ color: "var(--text-secondary)" }}>{pt.date}</span>
                            <span style={{ fontWeight: 600 }}>{fmtMoney(inc, currency)}</span>
                          </div>
                          <div style={{ height: "5px", background: "var(--border)", borderRadius: "3px", overflow: "hidden" }}>
                            <div style={{ height: "100%", width: `${pct}%`, background: "var(--accent)", borderRadius: "3px" }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p style={{ color: "var(--text-secondary)", fontSize: "0.8125rem", margin: 0 }}>
                    No revenue entries in last 30 days
                  </p>
                )}
              </div>

              {/* Multi-Year Overview Table */}
              <div class="aa-breakdown-card">
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem" }}>
                  <LuFileSpreadsheet style="width:1rem;height:1rem;color:var(--accent);" />
                  <h3 style={{ fontSize: "0.9375rem", fontWeight: 600, margin: 0, color: "var(--text-primary)" }}>
                    Year-by-Year Financials
                  </h3>
                </div>

                {yearlyPnl.length > 0 ? (
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8125rem" }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border)" }}>
                        <th style={{ textAlign: "left", padding: "0.4rem 0.5rem", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase" }}>Year</th>
                        <th style={{ textAlign: "right", padding: "0.4rem 0.5rem", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase" }}>Revenue</th>
                        <th style={{ textAlign: "right", padding: "0.4rem 0.5rem", fontSize: "0.75rem", fontWeight: 600, color: "#f97316", textTransform: "uppercase" }}>COGS</th>
                        <th style={{ textAlign: "right", padding: "0.4rem 0.5rem", fontSize: "0.75rem", fontWeight: 600, color: "#06b6d4", textTransform: "uppercase" }}>Gross</th>
                        <th style={{ textAlign: "right", padding: "0.4rem 0.5rem", fontSize: "0.75rem", fontWeight: 600, color: "#f59e0b", textTransform: "uppercase" }}>Expenses</th>
                        <th style={{ textAlign: "right", padding: "0.4rem 0.5rem", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase" }}>Net Profit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...yearlyPnl].reverse().map((pt, i) => {
                        const prf = pt.profit ?? 0;
                        const gp = pt.gross_profit ?? 0;
                        return (
                          <tr key={i} style={{ borderBottom: "1px solid var(--border)" }}>
                            <td style={{ padding: "0.5rem", fontWeight: 600 }}>{pt.date}</td>
                            <td style={{ padding: "0.5rem", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmtMoney(pt.income ?? 0, currency)}</td>
                            <td style={{ padding: "0.5rem", textAlign: "right", color: "#f97316", fontVariantNumeric: "tabular-nums" }}>{fmtMoney(pt.cogs ?? 0, currency)}</td>
                            <td style={{ padding: "0.5rem", textAlign: "right", color: "#06b6d4", fontVariantNumeric: "tabular-nums" }}>{fmtMoney(gp, currency)}</td>
                            <td style={{ padding: "0.5rem", textAlign: "right", color: "#f59e0b", fontVariantNumeric: "tabular-nums" }}>{fmtMoney(pt.expenses ?? 0, currency)}</td>
                            <td style={{ padding: "0.5rem", textAlign: "right", color: prf >= 0 ? "#10b981" : "#ef4444", fontVariantNumeric: "tabular-nums" }}>{fmtMoney(prf, currency)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : (
                  <p style={{ color: "var(--text-secondary)", fontSize: "0.8125rem", margin: 0 }}>
                    No annual financial records yet
                  </p>
                )}
              </div>
            </div>
          </>
        ) : (
          <div style={{ textAlign: "center", padding: "4rem", color: "var(--text-secondary)" }}>
            No accounts analytics data yet — click "Sync Analytics" to aggregate.
          </div>
        )}
      </div>
    </div>
  );
});
