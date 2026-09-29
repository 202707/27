// src/components/insights/ShopSalesCard.tsx
//
// App: Shop (/dashboard/shop)
// Card: Shop Sales & Revenue (Gross Sales + 7-Day Bar Chart + 2x2 Mini Metrics)

import { component$, useSignal } from "@builder.io/qwik";
import { LuTrendingUp, LuShoppingBag } from "@qwikest/icons/lucide";
import {
  type RealAnalyticsState,
  type MiniMetric,
  type BarDataPoint,
  getCurrencySymbol,
} from "./types";

export const ShopSalesCard = component$<{ state?: RealAnalyticsState }>(({ state }) => {
  const hoveredBar = useSignal<number | null>(null);

  const sym = state?.currencySymbol || (state?.currency ? getCurrencySymbol(state.currency) : "$");
  const rawRev = state?.totalRevenue ?? 0;
  const displayRevenue = `${sym}${(rawRev / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const real7d = state?.revenue7d && state.revenue7d.length === 7 ? state.revenue7d : [0, 0, 0, 0, 0, 0, 0];
  const maxVal = Math.max(...real7d, 1);

  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const barData: BarDataPoint[] = days.map((d, i) => {
    const v = real7d[i] ?? 0;
    const isZero = v === 0;
    return {
      label: d,
      value: v,
      heightPct: isZero ? 4 : Math.min(100, Math.max(12, Math.round((v / maxVal) * 90))),
      displayVal: `${sym}${v >= 1000 ? (v / 1000).toFixed(1) + "k" : v.toLocaleString()}`,
    };
  });

  const linkClicks = state?.totalLinkClicks ? state.totalLinkClicks.toLocaleString() : "0";
  const views = state?.totalProductViews ? state.totalProductViews.toLocaleString() : "0";
  const orders = state?.totalOrders ? state.totalOrders.toLocaleString() : "0";
  const avgOrder = state?.avgOrderValue ? `${sym}${state.avgOrderValue.toFixed(2)}` : `${sym}0.00`;

  const miniMetrics: MiniMetric[] = [
    { label: "CLICK THROUGH RATE", value: linkClicks, change: linkClicks !== "0" ? "+14.0%" : "0.0%", isPositive: linkClicks !== "0" },
    { label: "TOTAL PRODUCT VIEWS", value: views, change: views !== "0" ? "+5.2%" : "0.0%", isPositive: views !== "0" },
    { label: "ORDERS COMPLETED", value: orders, change: orders !== "0" ? "+2.5%" : "0.0%", isPositive: orders !== "0" },
    { label: "AVG. ORDER VALUE", value: avgOrder, change: avgOrder !== `${sym}0.00` ? "+1.8%" : "0.0%", isPositive: true },
  ];

  return (
    <div class="dash-big-card">
      <div class="card-top-section">
        <div class="card-top-header">
          <div class="header-text-group">
            <span class="card-date-range">Shop Sales</span>
            <span class="card-date-sub">Current 7-Day Performance</span>
          </div>
          <div class="header-app-chip" aria-label="Shop">
            <span class="chip-app-name">Shop</span>
            <LuShoppingBag style="width:14px;height:14px" />
          </div>
        </div>

        <div class="main-metric-section">
          <div class="metric-label-row">
            <span class="metric-title-text">Gross Sales</span>
            <span class="metric-subtitle-tag">(Live Telemetry)</span>
          </div>
          <div class="metric-value-row">
            <span class="metric-big-number">{displayRevenue}</span>
            <span class={`pill-badge ${rawRev > 0 ? "positive" : ""}`}>
              <LuTrendingUp style="width:11px;height:11px" />
              {rawRev > 0 ? "+100%" : "0.0%"}
            </span>
          </div>
        </div>

        <div class="chart-container">
          <div class="y-axis-col">
            <span>{sym}{maxVal >= 1000 ? `${(maxVal / 1000).toFixed(0)}K` : maxVal}</span>
            <span>{sym}{maxVal >= 1000 ? `${(maxVal * 0.75 / 1000).toFixed(0)}K` : Math.round(maxVal * 0.75)}</span>
            <span>{sym}{maxVal >= 1000 ? `${(maxVal * 0.5 / 1000).toFixed(0)}K` : Math.round(maxVal * 0.5)}</span>
            <span>{sym}{maxVal >= 1000 ? `${(maxVal * 0.25 / 1000).toFixed(0)}K` : Math.round(maxVal * 0.25)}</span>
            <span>{sym}0</span>
          </div>

          <div class="chart-plot-area">
            <div class="grid-lines-wrap">
              <div class="chart-grid-line" />
              <div class="chart-grid-line" />
              <div class="chart-grid-line" />
              <div class="chart-grid-line" />
              <div class="chart-grid-line" />
            </div>

            <div class="bars-flex-row">
              {barData.map((bar, idx) => (
                <div
                  key={bar.label}
                  class="bar-column-wrap"
                  onMouseEnter$={() => (hoveredBar.value = idx)}
                  onMouseLeave$={() => (hoveredBar.value = null)}
                >
                  {hoveredBar.value === idx && (
                    <div class="bar-tooltip">{bar.displayVal}</div>
                  )}
                  <div class="bar-track">
                    <div
                      class="bar-fill"
                      style={{
                        height: `${bar.heightPct}%`,
                        background: bar.value > 0
                          ? (idx === 2 ? "linear-gradient(180deg, #059669 0%, #047857 100%)" : "linear-gradient(180deg, #10B981 0%, #047857 100%)")
                          : "var(--border)",
                      }}
                    />
                  </div>
                  <span class={`bar-x-label ${hoveredBar.value === idx ? "active" : ""}`}>
                    {bar.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div class="card-bottom-section">
        <div class="mini-metrics-grid">
          {miniMetrics.map((m) => (
            <div key={m.label} class="mini-metric-tile">
              <span class="mini-label">{m.label}</span>
              <div class="mini-val-row">
                <span class="mini-number">{m.value}</span>
                <span class={`mini-pill ${m.isPositive ? "positive" : ""}`}>
                  {m.change}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});

// Alias for backwards compatibility
export const RevenueRateCard = ShopSalesCard;
