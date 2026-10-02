// src/components/insights/AccountsCard.tsx
//
// App: Accounts (/dashboard/accounts)
// Card: Accounts & Financial Books (Double-Entry Books, Dynamic 7D/30D/12M/ALL, Revenue vs COGS vs OPEX, Net Profit)

import { component$, useSignal } from "@builder.io/qwik";
import { LuTrendingUp, LuTrendingDown, LuLandmark } from "@qwikest/icons/lucide";
import {
  type RealAnalyticsState,
  type AnalyticsTimeRange,
  getCurrencySymbol,
  resolveTimeSeriesData,
} from "./types";

export const AccountsCard = component$<{ state?: RealAnalyticsState; timeRange?: AnalyticsTimeRange }>(({ state, timeRange = "7d" }) => {
  const hoveredBar = useSignal<string | null>(null);
  const sym = state?.currencySymbol || (state?.currency ? getCurrencySymbol(state.currency) : "$");

  const totalRev = (state?.totalRevenue ?? 0) / 100;
  const totalInc = typeof state?.totalIncome === "number" && state.totalIncome > 0
    ? state.totalIncome
    : (state?.incomeLifetime && Object.values(state.incomeLifetime).some(v => v > 0)
        ? Object.values(state.incomeLifetime).reduce((a, b) => a + (Number(b) || 0), 0)
        : totalRev);
  const totalCogs = state?.totalCogs ?? 0;
  const totalOpex = state?.totalExpenses ?? 0;
  const netProfit = state?.netProfit ?? (totalInc - totalCogs - totalOpex);
  const accountsCount = state?.totalAccounts ?? 0;

  // Resolve time-series data for each financial statement line
  const incSeries = resolveTimeSeriesData(
    timeRange,
    (state?.income7d && state.income7d.some(v => v > 0)) ? state.income7d : state?.revenue7d,
    (state?.income30d && state.income30d.some(v => v > 0)) ? state.income30d : state?.revenue30d,
    (state?.income12m && state.income12m.some(v => v > 0)) ? state.income12m : state?.revenue12m,
    (state?.incomeLifetime && Object.values(state.incomeLifetime).some(v => v > 0)) ? state.incomeLifetime : state?.revenueLifetime,
    totalInc
  );

  const cogsSeries = resolveTimeSeriesData(
    timeRange,
    state?.cogs7d,
    state?.cogs30d,
    state?.cogs12m,
    state?.cogsLifetime,
    totalCogs
  );

  const expSeries = resolveTimeSeriesData(
    timeRange,
    state?.expense7d,
    state?.expense30d,
    state?.expense12m,
    state?.expenseLifetime,
    totalOpex
  );

  const profitSeries = resolveTimeSeriesData(
    timeRange,
    state?.profit7d,
    state?.profit30d,
    state?.profit12m,
    state?.profitLifetime,
    netProfit
  );

  // Dynamic range metrics strictly computed for the selected period
  const incSum = incSeries.values.reduce((s, v) => s + v, 0);
  const cogsSum = cogsSeries.values.reduce((s, v) => s + v, 0);
  const expSum = expSeries.values.reduce((s, v) => s + v, 0);
  const profitSum = profitSeries.values.reduce((s, v) => s + v, 0);

  const rangeRev = timeRange === "all" ? (totalInc > 0 ? totalInc : incSum) : incSum;
  const rangeCogs = timeRange === "all" ? totalCogs : cogsSum;
  const rangeOpex = timeRange === "all" ? totalOpex : expSum;
  const rangeNetProfit = timeRange === "all" ? netProfit : (profitSum !== 0 ? profitSum : (rangeRev - rangeCogs - rangeOpex));

  const hasCogs = rangeCogs > 0 || totalCogs > 0;
  const isProfitable = rangeNetProfit >= 0;
  const profitMargin = rangeRev > 0 ? ((rangeNetProfit / rangeRev) * 100).toFixed(1) : "0.0";
  const displayProfit = `${isProfitable ? "+" : "-"}${sym}${Math.abs(rangeNetProfit).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // Bar heights normalized to the maximum metric in this period
  const maxBar = Math.max(rangeRev, hasCogs ? rangeCogs : 0, rangeOpex, Math.abs(rangeNetProfit), 1);
  const revPct = Math.min(100, Math.max(rangeRev > 0 ? 16 : 6, Math.round((rangeRev / maxBar) * 90)));
  const cogsPct = Math.min(100, Math.max(rangeCogs > 0 ? 16 : 6, Math.round((rangeCogs / maxBar) * 90)));
  const opexPct = Math.min(100, Math.max(rangeOpex > 0 ? 16 : 6, Math.round((rangeOpex / maxBar) * 90)));
  const profitPct = Math.min(100, Math.max(Math.abs(rangeNetProfit) > 0 ? 16 : 6, Math.round((Math.abs(rangeNetProfit) / maxBar) * 90)));

  return (
    <div class="dash-big-card">
      <div class="card-top-section">
        <div class="card-top-header">
          <div class="header-text-group">
            <span class="card-date-range">Accounts & Books</span>
            <span class="card-date-sub">{incSeries.subtitle}</span>
          </div>
          <div class="header-app-chip" aria-label="Accounts">
            <span class="chip-app-name">Accounts</span>
            <LuLandmark style="width:14px;height:14px" />
          </div>
        </div>

        <div class="main-metric-section">
          <div class="metric-label-row">
            <span class="metric-title-text uppercase-tracking">Net Profit / Margin</span>
            <span class="metric-subtitle-tag">({incSeries.subtitle})</span>
          </div>
          <div class="metric-value-row">
            <span class="metric-big-number">{displayProfit}</span>
            <span class={`pill-badge ${isProfitable && (rangeRev > 0 || rangeOpex > 0) ? "positive" : ""}`}>
              {isProfitable ? <LuTrendingUp style="width:11px;height:11px" /> : <LuTrendingDown style="width:11px;height:11px" />}
              {profitMargin}%
            </span>
          </div>
        </div>

        <div class="chart-container">
          <div class="y-axis-col micro-y">
            <span>{sym}{maxBar >= 1000 ? `${(maxBar / 1000).toFixed(0)}k` : Math.round(maxBar)}</span>
            <span>{sym}{maxBar >= 1000 ? `${(maxBar * 0.75 / 1000).toFixed(0)}k` : Math.round(maxBar * 0.75)}</span>
            <span>{sym}{maxBar >= 1000 ? `${(maxBar * 0.5 / 1000).toFixed(0)}k` : Math.round(maxBar * 0.5)}</span>
            <span>{sym}{maxBar >= 1000 ? `${(maxBar * 0.25 / 1000).toFixed(0)}k` : Math.round(maxBar * 0.25)}</span>
            <span>{sym}0</span>
          </div>

          <div class="chart-plot-area">
            <div class="chart-inline-header">
              <span class="sub-header-label">Financial Breakdown</span>
              <span class="text-xs text-muted font-medium">{accountsCount} Active Accounts</span>
            </div>

            <div class="customer-bars-flex" style="padding-top: 10px;">
              <div class="customer-bar-col" style="flex: 1;">
                <div class="bar-pair-track" style="gap: 16px; height: calc(100% - 18px); justify-content: center;">
                  {/* Revenue Bar */}
                  <div
                    style="display:flex; flex-direction:column; align-items:center; height:100%; justify-content:flex-end; flex:1; max-width:44px; position:relative; overflow:visible;"
                    onMouseEnter$={() => (hoveredBar.value = "rev")}
                    onMouseLeave$={() => (hoveredBar.value = null)}
                  >
                    {hoveredBar.value === "rev" && (
                      <div class="bar-tooltip" style="top: -28px; left: 0; transform: none; white-space: nowrap; z-index: 9999;">
                        Revenue: {sym}{rangeRev.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    )}
                    <div
                      class="cbar primary"
                      style={{
                        height: `${revPct}%`,
                        width: "100%",
                        maxWidth: "32px",
                        background: rangeRev > 0 ? "linear-gradient(180deg, #10B981 0%, #047857 100%)" : "var(--border)",
                      }}
                    />
                    <span class="bar-x-label" style="margin-top:4px; font-size:0.6875rem;">Revenue</span>
                  </div>

                  {/* COGS Bar — only displayed when business has Cost of Goods */}
                  {hasCogs && (
                    <div
                      style="display:flex; flex-direction:column; align-items:center; height:100%; justify-content:flex-end; flex:1; max-width:44px; position:relative; overflow:visible;"
                      onMouseEnter$={() => (hoveredBar.value = "cogs")}
                      onMouseLeave$={() => (hoveredBar.value = null)}
                    >
                      {hoveredBar.value === "cogs" && (
                        <div class="bar-tooltip" style="top: -28px; left: 50%; transform: translateX(-50%); white-space: nowrap; z-index: 9999;">
                          COGS: {sym}{rangeCogs.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                      )}
                      <div
                        class="cbar"
                        style={{
                          height: `${cogsPct}%`,
                          width: "100%",
                          maxWidth: "32px",
                          background: rangeCogs > 0 ? "linear-gradient(180deg, #0284C7 0%, #0369A1 100%)" : "var(--border)",
                        }}
                      />
                      <span class="bar-x-label" style="margin-top:4px; font-size:0.6875rem;">COGS</span>
                    </div>
                  )}

                  {/* Operating Expenses Bar */}
                  <div
                    style="display:flex; flex-direction:column; align-items:center; height:100%; justify-content:flex-end; flex:1; max-width:44px; position:relative; overflow:visible;"
                    onMouseEnter$={() => (hoveredBar.value = "opex")}
                    onMouseLeave$={() => (hoveredBar.value = null)}
                  >
                    {hoveredBar.value === "opex" && (
                      <div class="bar-tooltip" style="top: -28px; left: 50%; transform: translateX(-50%); white-space: nowrap; z-index: 9999;">
                        OPEX: {sym}{rangeOpex.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    )}
                    <div
                      class="cbar secondary"
                      style={{
                        height: `${opexPct}%`,
                        width: "100%",
                        maxWidth: "32px",
                        background: rangeOpex > 0 ? "linear-gradient(180deg, #F59E0B 0%, #D97706 100%)" : "var(--border)",
                      }}
                    />
                    <span class="bar-x-label" style="margin-top:4px; font-size:0.6875rem;">OPEX</span>
                  </div>

                  {/* Net Profit Bar */}
                  <div
                    style="display:flex; flex-direction:column; align-items:center; height:100%; justify-content:flex-end; flex:1; max-width:44px; position:relative; overflow:visible;"
                    onMouseEnter$={() => (hoveredBar.value = "profit")}
                    onMouseLeave$={() => (hoveredBar.value = null)}
                  >
                    {hoveredBar.value === "profit" && (
                      <div class="bar-tooltip" style="top: -28px; left: auto; right: 0; transform: none; white-space: nowrap; z-index: 9999;">
                        Profit: {sym}{rangeNetProfit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    )}
                    <div
                      class="cbar"
                      style={{
                        height: `${profitPct}%`,
                        width: "100%",
                        maxWidth: "32px",
                        background: isProfitable && Math.abs(rangeNetProfit) > 0
                          ? "linear-gradient(180deg, #10B981 0%, #059669 100%)"
                          : Math.abs(rangeNetProfit) > 0
                            ? "linear-gradient(180deg, #EF4444 0%, #B91C1C 100%)"
                            : "var(--border)",
                      }}
                    />
                    <span class="bar-x-label" style="margin-top:4px; font-size:0.6875rem;">Profit</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="card-bottom-section">
        <div class="mini-metrics-grid">
          <div class="mini-metric-tile">
            <span class="mini-label">REVENUE</span>
            <div class="mini-val-row">
              <span class="mini-number">{sym}{rangeRev.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              <span class="mini-pill positive">Income</span>
            </div>
          </div>
          {hasCogs ? (
            <div class="mini-metric-tile">
              <span class="mini-label">COST OF GOODS (COGS)</span>
              <div class="mini-val-row">
                <span class="mini-number">{sym}{rangeCogs.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                <span class="mini-pill" style="background:rgba(2,132,199,0.12); color:#0284c7;">Direct</span>
              </div>
            </div>
          ) : (
            <div class="mini-metric-tile">
              <span class="mini-label">CHART OF ACCOUNTS</span>
              <div class="mini-val-row">
                <span class="mini-number">{accountsCount}</span>
                <span class="mini-pill positive">Active</span>
              </div>
            </div>
          )}
          <div class="mini-metric-tile">
            <span class="mini-label">OPERATING EXPENSES</span>
            <div class="mini-val-row">
              <span class="mini-number">{sym}{rangeOpex.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              <span class="mini-pill negative">Overhead</span>
            </div>
          </div>
          <div class="mini-metric-tile">
            <span class="mini-label">NET MARGIN</span>
            <div class="mini-val-row">
              <span class="mini-number">{profitMargin}%</span>
              <span class={`mini-pill ${isProfitable ? "positive" : "negative"}`}>
                {isProfitable ? "Profit" : "Loss"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

// Alias for backwards compatibility
export const AccountsFinanceCard = AccountsCard;
