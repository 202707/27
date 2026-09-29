// src/components/insights/ShopOrdersCard.tsx
//
// App: Shop (/dashboard/shop)
// Card: Shop Orders & Spend (Money Spent Mountain Area Chart + Purchases Sparkline)

import { component$ } from "@builder.io/qwik";
import { LuShoppingBag } from "@qwikest/icons/lucide";
import {
  type RealAnalyticsState,
  getCurrencySymbol,
} from "./types";

export const ShopOrdersCard = component$<{ state?: RealAnalyticsState }>(({ state }) => {
  const sym = state?.currencySymbol || (state?.currency ? getCurrencySymbol(state.currency) : "$");
  const totalExp = state?.totalExpenses ?? 0;
  const ordersCount = state?.totalOrders ?? 0;
  const costPerPurchase = ordersCount > 0 ? (totalExp / ordersCount) : 0;
  const maxExp = Math.max(totalExp, 50);

  const formatYExp = (val: number) => {
    if (val >= 1_000_000) return `${sym}${(val / 1_000_000).toFixed(1)}M`;
    if (val >= 1_000) return `${sym}${(val / 1_000).toFixed(0)}K`;
    return `${sym}${val.toFixed(2)}`;
  };

  return (
    <div class="dash-big-card">
      <div class="card-top-section">
        <div class="card-top-header">
          <div style="display:flex;align-items:center;gap:6px">
            <span class="card-title-strong">Shop Orders & Spend</span>
            <span class="card-status-pill">{ordersCount > 0 ? "Active" : "Ready"}</span>
          </div>
          <div class="header-app-chip" aria-label="Orders">
            <span class="chip-app-name">Orders</span>
            <LuShoppingBag style="width:14px;height:14px" />
          </div>
        </div>

        <div class="main-metric-section">
          <div class="metric-label-row">
            <span class="metric-title-text uppercase-tracking">Amount of Money Spent</span>
          </div>
          <div class="metric-value-row">
            <span class="metric-big-number">{sym}{totalExp.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
        </div>

        <div class="chart-container">
          <div class="y-axis-col mini-y">
            <span>{formatYExp(maxExp)}</span>
            <span>{formatYExp(maxExp * 0.75)}</span>
            <span>{formatYExp(maxExp * 0.5)}</span>
            <span>{formatYExp(maxExp * 0.25)}</span>
            <span>{sym}0.00</span>
          </div>

          <div class="chart-plot-area">
            <div class="chart-inline-header">
              <span class="sub-header-label">Cost per Purchase</span>
              <span class="sub-header-value font-mono">{sym}{costPerPurchase.toFixed(2)}</span>
            </div>

            <svg viewBox="0 0 260 90" class="mountain-svg" preserveAspectRatio="none">
              <defs>
                <linearGradient id="mountainGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stop-color="#10B981" stop-opacity="0.45" />
                  <stop offset="60%" stop-color="#10B981" stop-opacity="0.12" />
                  <stop offset="100%" stop-color="#10B981" stop-opacity="0.01" />
                </linearGradient>
              </defs>

              <line x1="0" y1="8" x2="260" y2="8" stroke="var(--border)" stroke-dasharray="2 2" opacity="0.4" />
              <line x1="0" y1="28" x2="260" y2="28" stroke="var(--border)" stroke-dasharray="2 2" opacity="0.4" />
              <line x1="0" y1="48" x2="260" y2="48" stroke="var(--border)" stroke-dasharray="2 2" opacity="0.4" />
              <line x1="0" y1="68" x2="260" y2="68" stroke="var(--border)" stroke-dasharray="2 2" opacity="0.4" />
              <line x1="0" y1="86" x2="260" y2="86" stroke="var(--border)" opacity="0.7" />

              {totalExp > 0 ? (
                <>
                  <path
                    d="M 10 70 L 35 52 L 55 56 L 80 36 L 105 44 L 130 22 L 150 32 L 175 26 L 195 60 L 215 46 L 235 72 L 255 78 L 255 86 L 10 86 Z"
                    fill="url(#mountainGradient)"
                  />
                  <path
                    d="M 10 70 L 35 52 L 55 56 L 80 36 L 105 44 L 130 22 L 150 32 L 175 26 L 195 60 L 215 46 L 235 72 L 255 78"
                    fill="none"
                    stroke="#059669"
                    stroke-width="2"
                    stroke-linejoin="round"
                  />
                </>
              ) : (
                <line x1="10" y1="86" x2="255" y2="86" stroke="var(--border)" stroke-width="2" />
              )}
            </svg>

            <div class="x-axis-months-row">
              <span>M1</span>
              <span>M2</span>
              <span>M3</span>
              <span>M4</span>
              <span>M5</span>
              <span>M6</span>
            </div>
          </div>
        </div>
      </div>

      <div class="card-bottom-section">
        <div class="sparkline-block">
          <div class="sparkline-header">
            <span class="sub-header-label">Purchases & Orders</span>
            <span class="sparkline-badge">{ordersCount}</span>
          </div>

          <div class="sparkline-graph-wrap">
            <div class="sparkline-y-axis">
              <span>{ordersCount > 10 ? ordersCount : 10}</span>
              <span>{ordersCount > 10 ? Math.round(ordersCount / 2) : 5}</span>
              <span>0</span>
            </div>

            <div class="sparkline-plot">
              <div class="sparkline-grid-lines">
                <div class="sparkline-grid-line" />
                <div class="sparkline-grid-line" />
                <div class="sparkline-grid-line" />
              </div>

              <svg viewBox="0 0 220 55" class="sparkline-svg" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="sparklineGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stop-color="#10B981" stop-opacity="0.38" />
                    <stop offset="60%" stop-color="#10B981" stop-opacity="0.12" />
                    <stop offset="100%" stop-color="#10B981" stop-opacity="0.0" />
                  </linearGradient>
                </defs>
                {ordersCount > 0 ? (
                  <>
                    <path
                      d="M 0 42 Q 25 45, 45 28 T 85 22 T 125 36 T 165 14 T 195 20 L 220 22 L 220 52 L 0 52 Z"
                      fill="url(#sparklineGrad)"
                    />
                    <path
                      d="M 0 42 Q 25 45, 45 28 T 85 22 T 125 36 T 165 14 T 195 20 L 220 22"
                      fill="none"
                      stroke="#059669"
                      stroke-width="2"
                    />
                    <circle cx="165" cy="14" r="4" fill="#047857" stroke="#FFFFFF" stroke-width="1.5" />
                  </>
                ) : (
                  <line x1="0" y1="52" x2="220" y2="52" stroke="var(--border)" stroke-width="2" />
                )}
              </svg>

              <div class="sparkline-x-axis-row">
                <span>W1</span>
                <span>W2</span>
                <span>W3</span>
                <span>W4</span>
                <span>W5</span>
                <span>W6</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

// Alias for backwards compatibility
export const CampaignPerformanceCard = ShopOrdersCard;
