// src/components/insights/ShopSalesCard.tsx
//
// App: Shop (/dashboard/shop)
// Card: Shop Sales & Revenue (Gross Sales + 7-Day Bar Chart + 2x2 Mini Metrics)

import { component$, useSignal } from "@builder.io/qwik";
import { LuTrendingUp, LuShoppingBag } from "@qwikest/icons/lucide";
import {
  type RealAnalyticsState,
  type AnalyticsTimeRange,
  type MiniMetric,
  type BarDataPoint,
  getCurrencySymbol,
  resolveTimeSeriesData,
} from "./types";

export const ShopSalesCard = component$<{ state?: RealAnalyticsState; timeRange?: AnalyticsTimeRange }>(({ state, timeRange = "7d" }) => {
  const hoveredBar = useSignal<number | null>(null);

  const sym = state?.currencySymbol || (state?.currency ? getCurrencySymbol(state.currency) : "$");
  const rawRev = state?.totalRevenue ?? 0;

  const timeSeries = resolveTimeSeriesData(
    timeRange,
    state?.revenue7d,
    state?.revenue30d,
    state?.revenue12m,
    state?.revenueLifetime,
    rawRev / 100
  );

  const periodSales = timeRange === "all"
    ? rawRev / 100
    : timeSeries.values.reduce((sum: number, v: number) => sum + v, 0);

  const displayRevenue = `${sym}${periodSales.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const dataVals = timeSeries.values;
  const maxVal = Math.max(...dataVals, 1);
  const n = dataVals.length;

  const barData: BarDataPoint[] = dataVals.map((v, i) => {
    const isZero = v === 0;
    const label = timeSeries.labels[i] || `P${i + 1}`;
    return {
      label,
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
            <span class="card-date-sub">{timeSeries.subtitle}</span>
          </div>
          <div class="header-app-chip" aria-label="Shop">
            <span class="chip-app-name">Shop</span>
            <LuShoppingBag style="width:14px;height:14px" />
          </div>
        </div>

        <div class="main-metric-section">
          <div class="metric-label-row">
            <span class="metric-title-text">Gross Sales</span>
            <span class="metric-subtitle-tag">({timeSeries.subtitle})</span>
          </div>
          <div class="metric-value-row">
            <span class="metric-big-number">{displayRevenue}</span>
            <span class={`pill-badge ${periodSales > 0 ? "positive" : ""}`}>
              <LuTrendingUp style="width:11px;height:11px" />
              {periodSales > 0 ? "+100%" : "0.0%"}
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

            <div class="bars-flex-row" style={{ gap: n > 14 ? "3px" : "8px" }}>
              {barData.map((bar, idx) => {
                const showLabel = n === 12
                  ? (idx % 2 === 0)
                  : (n < 12 || idx === 0 || idx === n - 1 || idx % 5 === 0);
                return (
                  <div
                    key={`${bar.label}-${idx}`}
                    class="bar-column-wrap"
                    style={{ overflow: "visible", position: "relative" }}
                    onMouseEnter$={() => (hoveredBar.value = idx)}
                    onMouseLeave$={() => (hoveredBar.value = null)}
                  >
                    {hoveredBar.value === idx && (
                      <div
                        class="bar-tooltip"
                        style={{
                          top: "-28px",
                          left: idx === 0 ? "0" : idx === n - 1 ? "auto" : "50%",
                          right: idx === n - 1 ? "0" : "auto",
                          transform: idx === 0 || idx === n - 1 ? "none" : "translateX(-50%)",
                          zIndex: 9999,
                        }}
                      >
                        {bar.displayVal}
                      </div>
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
                    <span
                      class={`bar-x-label ${hoveredBar.value === idx ? "active" : ""}`}
                      style={{
                        visibility: showLabel ? "visible" : "hidden",
                        fontSize: n > 12 ? "0.68rem" : "0.75rem",
                      }}
                    >
                      {bar.label}
                    </span>
                  </div>
                );
              })}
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
