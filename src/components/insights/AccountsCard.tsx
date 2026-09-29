// src/components/insights/AccountsCard.tsx
//
// App: Accounts (/dashboard/accounts)
// Card: Accounts & Financial Books (Double-Entry Books, Revenue vs Expense, P&L, Ledger Accounts)

import { component$ } from "@builder.io/qwik";
import { LuTrendingUp, LuTrendingDown, LuLandmark } from "@qwikest/icons/lucide";
import {
  type RealAnalyticsState,
  getCurrencySymbol,
} from "./types";

export const AccountsCard = component$<{ state?: RealAnalyticsState }>(({ state }) => {
  const sym = state?.currencySymbol || (state?.currency ? getCurrencySymbol(state.currency) : "$");

  const totalRev = (state?.totalRevenue ?? 0) / 100;
  const totalExp = state?.totalExpenses ?? 0;
  const netProfit = state?.netProfit ?? (totalRev - totalExp);
  const isProfitable = netProfit >= 0;
  const accountsCount = state?.totalAccounts ?? 0;
  const profitMargin = totalRev > 0 ? ((netProfit / totalRev) * 100).toFixed(1) : "0.0";

  const displayProfit = `${isProfitable ? "+" : "-"}${sym}${Math.abs(netProfit).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const maxBar = Math.max(totalRev, totalExp, 1);
  const revPct = Math.min(100, Math.max(8, Math.round((totalRev / maxBar) * 100)));
  const expPct = Math.min(100, Math.max(8, Math.round((totalExp / maxBar) * 100)));

  return (
    <div class="dash-big-card">
      <div class="card-top-section">
        <div class="card-top-header">
          <div class="header-text-group">
            <span class="card-date-range">Accounts & Books</span>
            <span class="card-date-sub">Double-Entry & P&L</span>
          </div>
          <div class="header-app-chip" aria-label="Accounts">
            <span class="chip-app-name">Accounts</span>
            <LuLandmark style="width:14px;height:14px" />
          </div>
        </div>

        <div class="main-metric-section">
          <div class="metric-label-row">
            <span class="metric-title-text uppercase-tracking">Net Profit / Margin</span>
            <span class="metric-subtitle-tag">(Ledger P&L)</span>
          </div>
          <div class="metric-value-row">
            <span class="metric-big-number">{displayProfit}</span>
            <span class={`pill-badge ${isProfitable && (totalRev > 0 || totalExp > 0) ? "positive" : ""}`}>
              {isProfitable ? <LuTrendingUp style="width:11px;height:11px" /> : <LuTrendingDown style="width:11px;height:11px" />}
              {profitMargin}%
            </span>
          </div>
        </div>

        <div class="chart-container">
          <div class="y-axis-col micro-y">
            <span>100%</span>
            <span>75%</span>
            <span>50%</span>
            <span>25%</span>
            <span>0%</span>
          </div>

          <div class="chart-plot-area">
            <div class="chart-inline-header">
              <span class="sub-header-label">Income vs. Expense</span>
              <span class="text-xs text-muted font-medium">{accountsCount} Ledger Accounts</span>
            </div>

            <div class="customer-bars-flex" style="padding-top: 10px;">
              <div class="customer-bar-col" style="flex: 1;">
                <div class="bar-pair-track" style="gap: 16px; height: calc(100% - 18px); justify-content: center;">
                  <div style="display:flex; flex-direction:column; align-items:center; height:100%; justify-content:flex-end; flex:1; max-width:44px;">
                    <div
                      class="cbar primary"
                      style={{
                        height: totalRev > 0 ? `${revPct}%` : "4px",
                        width: "100%",
                        maxWidth: "32px",
                        background: totalRev > 0 ? "linear-gradient(180deg, #10B981 0%, #047857 100%)" : "var(--border)",
                      }}
                    />
                    <span class="bar-x-label" style="margin-top:4px;">Income</span>
                  </div>
                  <div style="display:flex; flex-direction:column; align-items:center; height:100%; justify-content:flex-end; flex:1; max-width:44px;">
                    <div
                      class="cbar secondary"
                      style={{
                        height: totalExp > 0 ? `${expPct}%` : "4px",
                        width: "100%",
                        maxWidth: "32px",
                        background: totalExp > 0 ? "linear-gradient(180deg, #F59E0B 0%, #D97706 100%)" : "var(--border)",
                        opacity: "1",
                      }}
                    />
                    <span class="bar-x-label" style="margin-top:4px;">Expense</span>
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
            <span class="mini-label">TOTAL REVENUE</span>
            <div class="mini-val-row">
              <span class="mini-number">{sym}{totalRev.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              <span class="mini-pill positive">Income</span>
            </div>
          </div>
          <div class="mini-metric-tile">
            <span class="mini-label">TOTAL EXPENSES</span>
            <div class="mini-val-row">
              <span class="mini-number">{sym}{totalExp.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              <span class="mini-pill negative">Outflow</span>
            </div>
          </div>
          <div class="mini-metric-tile">
            <span class="mini-label">CHART OF ACCOUNTS</span>
            <div class="mini-val-row">
              <span class="mini-number">{accountsCount}</span>
              <span class="mini-pill positive">Active</span>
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
