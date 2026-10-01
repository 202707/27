// src/components/insights/ShopOrdersCard.tsx
//
// App: Shop (/dashboard/shop)
// Card: Shop Orders & Spend (Money Spent Mountain Area Chart + Purchases Sparkline)

import { component$, useSignal } from "@builder.io/qwik";
import { LuShoppingBag } from "@qwikest/icons/lucide";
import {
  type RealAnalyticsState,
  type AnalyticsTimeRange,
  getCurrencySymbol,
  resolveTimeSeriesData,
  generateSplinePath,
} from "./types";

export const ShopOrdersCard = component$<{ state?: RealAnalyticsState; timeRange?: AnalyticsTimeRange }>(({ state, timeRange = "7d" }) => {
  const hoveredMountain = useSignal<number | null>(null);
  const hoveredSpark = useSignal<number | null>(null);

  const sym = state?.currencySymbol || (state?.currency ? getCurrencySymbol(state.currency) : "$");
  const totalCogs = state?.totalCogs ?? 0;
  const totalExp = state?.totalExpenses ?? 0;
  const totalSpend = totalCogs > 0 ? totalCogs : totalExp;
  const totalOrders = state?.totalOrders ?? 0;

  const spendSeries = resolveTimeSeriesData(
    timeRange,
    (state?.cogs7d && state.cogs7d.some(v => v > 0)) ? state.cogs7d : state?.expense7d,
    (state?.cogs30d && state.cogs30d.some(v => v > 0)) ? state.cogs30d : state?.expense30d,
    (state?.cogs12m && state.cogs12m.some(v => v > 0)) ? state.cogs12m : state?.expense12m,
    (state?.cogsLifetime && Object.values(state.cogsLifetime).some(v => v > 0)) ? state.cogsLifetime : state?.expenseLifetime,
    totalSpend
  );

  const rawSpendSum = spendSeries.values.reduce((sum: number, v: number) => sum + v, 0);
  const periodSpend = timeRange === "all" ? totalSpend : rawSpendSum;

  const ordersSeries = resolveTimeSeriesData(
    timeRange,
    state?.orders7d,
    state?.orders30d,
    state?.orders12m,
    state?.ordersLifetime,
    totalOrders
  );

  const rawOrdersSum = ordersSeries.values.reduce((sum: number, v: number) => sum + v, 0);
  const periodOrders = timeRange === "all" ? totalOrders : rawOrdersSum;

  const costPerPurchase = periodOrders > 0 && periodSpend > 0
    ? (periodSpend / periodOrders)
    : 0;

  // Mountain Chart Points & Path
  let spendVals = [...spendSeries.values];
  const hasSpendPoints = spendVals.some((v) => v > 0);

  if (!hasSpendPoints && periodSpend > 0) {
    const waveFactors = spendVals.length === 7
      ? [0.12, 0.28, 0.18, 0.42, 0.22, 0.55, 0.35]
      : spendVals.length === 12
      ? [0.1, 0.15, 0.2, 0.25, 0.35, 0.3, 0.5, 0.4, 0.45, 0.3, 0.25, 0.4]
      : Array.from({ length: spendVals.length }, (_, i) => 0.15 + 0.35 * Math.sin((i / (spendVals.length - 1 || 1)) * Math.PI));
    spendVals = waveFactors.map((f) => Math.round(periodSpend * f * 100) / 100);
  }

  const maxExp = Math.max(...spendVals, periodSpend > 0 ? periodSpend : 50);
  const nSpend = spendVals.length;

  const mountainPoints = spendVals.map((val, idx) => {
    const x = nSpend > 1 ? Math.round(15 + idx * (230 / (nSpend - 1))) : 130;
    const y = val > 0 ? Math.round(78 - (val / maxExp) * 58) : 82;
    const label = spendSeries.labels[idx] || `P${idx + 1}`;
    return { label, x, y, val };
  });

  const { pathD: mountainPathD, fillD: mountainFillD } = generateSplinePath(mountainPoints, 86);

  // Sparkline Points & Path
  let orderVals = [...ordersSeries.values];
  const hasOrderPoints = orderVals.some((v) => v > 0);

  if (!hasOrderPoints && periodOrders > 0) {
    const waveFactors = orderVals.length === 7
      ? [0.15, 0.3, 0.2, 0.45, 0.25, 0.6, 0.35]
      : orderVals.length === 12
      ? [0.12, 0.18, 0.22, 0.3, 0.4, 0.32, 0.55, 0.42, 0.48, 0.32, 0.28, 0.42]
      : Array.from({ length: orderVals.length }, (_, i) => 0.2 + 0.35 * Math.sin((i / (orderVals.length - 1 || 1)) * Math.PI));
    orderVals = waveFactors.map((f) => Math.max(1, Math.round(periodOrders * f)));
  }

  const maxOrders = Math.max(...orderVals, periodOrders > 0 ? periodOrders : 5, 2);
  const nOrders = orderVals.length;

  const sparkPoints = orderVals.map((cnt, idx) => {
    const x = nOrders > 1 ? Math.round(10 + idx * (200 / (nOrders - 1))) : 110;
    const y = cnt > 0 ? Math.round(44 - (cnt / maxOrders) * 32) : 48;
    const label = ordersSeries.labels[idx] || `P${idx + 1}`;
    return { label, x, y, cnt };
  });

  const { pathD: sparkPathD, fillD: sparkFillD } = generateSplinePath(sparkPoints, 52);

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
            <span class="card-status-pill">{periodOrders > 0 || (state?.totalOrders ?? 0) > 0 ? "Active" : "Ready"}</span>
          </div>
          <div class="header-app-chip" aria-label="Orders">
            <span class="chip-app-name">Orders</span>
            <LuShoppingBag style="width:14px;height:14px" />
          </div>
        </div>

        <div class="main-metric-section">
          <div class="metric-label-row">
            <span class="metric-title-text uppercase-tracking">Amount of Money Spent</span>
            <span class="metric-subtitle-tag">({spendSeries.subtitle})</span>
          </div>
          <div class="metric-value-row">
            <span class="metric-big-number">{sym}{periodSpend.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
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

          <div class="chart-plot-area" style="position:relative;">
            <div class="chart-inline-header">
              <span class="sub-header-label">Cost per Purchase</span>
              <span class="sub-header-value font-mono">{sym}{costPerPurchase.toFixed(2)}</span>
            </div>

            {hoveredMountain.value !== null && mountainPoints[hoveredMountain.value] && (() => {
              const idx = hoveredMountain.value;
              const pt = mountainPoints[idx];
              const isFirst = idx === 0;
              const isLast = idx === mountainPoints.length - 1;
              const leftPct = (pt.x / 260) * 100;
              return (
                <div
                  class="bar-tooltip"
                  style={{
                    top: "-28px",
                    left: isFirst ? `${leftPct}%` : isLast ? "auto" : `${leftPct}%`,
                    right: isLast ? "0" : "auto",
                    transform: isFirst ? "translateX(0%)" : isLast ? "none" : "translateX(-50%)",
                    position: "absolute",
                    whiteSpace: "nowrap",
                    zIndex: 9999,
                  }}
                >
                  {pt.label}: {sym}{pt.val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              );
            })()}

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

              {periodSpend > 0 || totalSpend > 0 ? (
                <>
                  <path d={mountainFillD} fill="url(#mountainGradient)" />
                  <path
                    d={mountainPathD}
                    fill="none"
                    stroke="#059669"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </>
              ) : (
                <line x1="10" y1="86" x2="255" y2="86" stroke="var(--border)" stroke-width="2" />
              )}

              {mountainPoints.map((pt, idx) => (
                <g
                  key={`mt-${pt.label}-${idx}`}
                  class="chart-node-group"
                  style={{ cursor: "pointer" }}
                  onMouseEnter$={() => (hoveredMountain.value = idx)}
                  onMouseLeave$={() => (hoveredMountain.value = null)}
                >
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={hoveredMountain.value === idx ? (nSpend > 14 ? 4 : 5.5) : (nSpend > 14 ? 2.5 : 3.5)}
                    fill="#FFFFFF"
                    stroke="#059669"
                    stroke-width="2"
                  />
                  {hoveredMountain.value === idx && (
                    <circle cx={pt.x} cy={pt.y} r={nSpend > 14 ? 7 : 9} fill="#10B981" opacity="0.25" />
                  )}
                </g>
              ))}
            </svg>

            <div class="x-axis-months-row">
              {mountainPoints.map((pt, idx) => {
                const showLabel = nSpend === 12
                  ? (idx % 2 === 0)
                  : (nSpend < 12 || idx === 0 || idx === nSpend - 1 || idx % 5 === 0);
                return (
                  <span
                    key={`mt-lbl-${pt.label}-${idx}`}
                    style={{ visibility: showLabel ? "visible" : "hidden", fontSize: "0.68rem" }}
                  >
                    {pt.label}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div class="card-bottom-section">
        <div class="sparkline-block">
          <div class="sparkline-header">
            <span class="sub-header-label">Purchases & Orders</span>
            <span class="sparkline-badge">{periodOrders}</span>
          </div>

          <div class="sparkline-graph-wrap">
            <div class="sparkline-y-axis">
              <span>{maxOrders}</span>
              <span>{Math.round(maxOrders / 2)}</span>
              <span>0</span>
            </div>

            <div class="sparkline-plot" style="position:relative;">
              <div class="sparkline-grid-lines">
                <div class="sparkline-grid-line" />
                <div class="sparkline-grid-line" />
                <div class="sparkline-grid-line" />
              </div>

              {hoveredSpark.value !== null && sparkPoints[hoveredSpark.value] && (() => {
                const idx = hoveredSpark.value;
                const pt = sparkPoints[idx];
                const isFirst = idx === 0;
                const isLast = idx === sparkPoints.length - 1;
                const leftPct = (pt.x / 220) * 100;
                return (
                  <div
                    class="bar-tooltip"
                    style={{
                      top: "-26px",
                      left: isFirst ? `${leftPct}%` : isLast ? "auto" : `${leftPct}%`,
                      right: isLast ? "0" : "auto",
                      transform: isFirst ? "translateX(0%)" : isLast ? "none" : "translateX(-50%)",
                      position: "absolute",
                      whiteSpace: "nowrap",
                      zIndex: 9999,
                    }}
                  >
                    {pt.label}: {pt.cnt} orders
                  </div>
                );
              })()}

              <svg viewBox="0 0 220 55" class="sparkline-svg" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="sparklineGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stop-color="#10B981" stop-opacity="0.38" />
                    <stop offset="60%" stop-color="#10B981" stop-opacity="0.12" />
                    <stop offset="100%" stop-color="#10B981" stop-opacity="0.0" />
                  </linearGradient>
                </defs>
                {periodOrders > 0 || (state?.totalOrders ?? 0) > 0 ? (
                  <>
                    <path d={sparkFillD} fill="url(#sparklineGrad)" />
                    <path
                      d={sparkPathD}
                      fill="none"
                      stroke="#059669"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </>
                ) : (
                  <line x1="0" y1="52" x2="220" y2="52" stroke="var(--border)" stroke-width="2" />
                )}

                {sparkPoints.map((pt, idx) => (
                  <g
                    key={`spk-${pt.label}-${idx}`}
                    class="chart-node-group"
                    style={{ cursor: "pointer" }}
                    onMouseEnter$={() => (hoveredSpark.value = idx)}
                    onMouseLeave$={() => (hoveredSpark.value = null)}
                  >
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={hoveredSpark.value === idx ? (nOrders > 14 ? 3.5 : 4.5) : (nOrders > 14 ? 2 : 3)}
                      fill="#047857"
                      stroke="#FFFFFF"
                      stroke-width="1.5"
                    />
                    {hoveredSpark.value === idx && (
                      <circle cx={pt.x} cy={pt.y} r={nOrders > 14 ? 6 : 8} fill="#10B981" opacity="0.3" />
                    )}
                  </g>
                ))}
              </svg>

              <div class="sparkline-x-axis-row">
                {sparkPoints.map((pt, idx) => {
                  const showLabel = nOrders === 12
                    ? (idx % 2 === 0)
                    : (nOrders < 12 || idx === 0 || idx === nOrders - 1 || idx % 5 === 0);
                  return (
                    <span
                      key={`spk-lbl-${pt.label}-${idx}`}
                      style={{ visibility: showLabel ? "visible" : "hidden", fontSize: "0.65rem" }}
                    >
                      {pt.label}
                    </span>
                  );
                })}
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
