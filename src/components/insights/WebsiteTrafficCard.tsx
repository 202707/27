// src/components/insights/WebsiteTrafficCard.tsx
//
// App: Website (/dashboard/pages) & Marketing Traffic (/dashboard/analytics)
// Card: Website Traffic & Audience (Active Visitors + Traffic Spline Area Chart + 2x2 Mini Metrics)

import { component$, useSignal } from "@builder.io/qwik";
import { LuTrendingUp, LuGlobe } from "@qwikest/icons/lucide";
import {
  type RealAnalyticsState,
  type AnalyticsTimeRange,
  type MiniMetric,
  resolveTimeSeriesData,
  generateSplinePath,
} from "./types";

export const WebsiteTrafficCard = component$<{ state?: RealAnalyticsState; timeRange?: AnalyticsTimeRange }>(({ state, timeRange = "7d" }) => {
  const activeDot = useSignal<number | null>(null);

  const totalVisits = state?.totalVisits ?? 0;
  const uniqueVisits = state?.uniqueVisits ?? 0;
  const linkClicks = state?.totalLinkClicks ?? 0;
  const orders = state?.totalOrders ?? 0;
  const convRate = totalVisits > 0 ? ((orders / totalVisits) * 100).toFixed(1) + "%" : "0.0%";

  const timeSeries = resolveTimeSeriesData(
    timeRange,
    state?.visits7d,
    state?.visits30d,
    state?.visits12m,
    state?.visitsLifetime,
    totalVisits
  );

  const dataVals = timeSeries.values;
  const maxV = Math.max(...dataVals, 1);
  const n = dataVals.length;

  const splinePoints = dataVals.map((val, idx) => {
    const x = n > 1 ? Math.round(20 + idx * (240 / (n - 1))) : 140;
    const y = val > 0 ? Math.round(90 - (val / maxV) * 65) : 85;
    const label = timeSeries.labels[idx] || `P${idx + 1}`;
    return { label, x, y, val: val.toLocaleString() };
  });

  const { pathD, fillD } = generateSplinePath(splinePoints, 100);

  const miniMetrics: MiniMetric[] = [
    { label: "UNIQUE VISITORS", value: uniqueVisits.toLocaleString(), change: uniqueVisits > 0 ? "+12.0%" : "0.0%", isPositive: uniqueVisits > 0 },
    { label: "TOTAL SESSIONS", value: totalVisits.toLocaleString(), change: totalVisits > 0 ? "+8.5%" : "0.0%", isPositive: totalVisits > 0 },
    { label: "ACTION CLICKS", value: linkClicks.toLocaleString(), change: linkClicks > 0 ? "+15.2%" : "0.0%", isPositive: linkClicks > 0 },
    { label: "CONVERSION RATE", value: convRate, change: convRate !== "0.0%" ? "+1.4%" : "0.0%", isPositive: true },
  ];

  return (
    <div class="dash-big-card">
      <div class="card-top-section">
        <div class="card-top-header">
          <div class="header-text-group">
            <span class="card-date-range">Website Traffic</span>
            <span class="card-date-sub">{timeSeries.subtitle}</span>
          </div>
          <div class="header-app-chip" aria-label="Website">
            <span class="chip-app-name">Website</span>
            <LuGlobe style="width:14px;height:14px" />
          </div>
        </div>

        <div class="main-metric-section">
          <div class="metric-label-row">
            <span class="metric-title-text">Active Visitors</span>
            <span class="metric-subtitle-tag">({timeSeries.subtitle})</span>
          </div>
          <div class="metric-value-row">
            <span class="metric-big-number">{totalVisits.toLocaleString()}</span>
            <span class={`pill-badge ${totalVisits > 0 ? "positive" : ""}`}>
              <LuTrendingUp style="width:11px;height:11px" />
              {totalVisits > 0 ? "+100%" : "0.0%"}
            </span>
          </div>
        </div>

        <div class="chart-container">
          <div class="y-axis-col">
            <span>{maxV >= 1000 ? `${(maxV / 1000).toFixed(0)}K` : maxV}</span>
            <span>{maxV >= 1000 ? `${(maxV * 0.75 / 1000).toFixed(0)}K` : Math.round(maxV * 0.75)}</span>
            <span>{maxV >= 1000 ? `${(maxV * 0.5 / 1000).toFixed(0)}K` : Math.round(maxV * 0.5)}</span>
            <span>{maxV >= 1000 ? `${(maxV * 0.25 / 1000).toFixed(0)}K` : Math.round(maxV * 0.25)}</span>
            <span>0</span>
          </div>

          <div class="chart-plot-area">
            <svg viewBox="0 0 280 110" class="spline-svg" preserveAspectRatio="none">
              <defs>
                <linearGradient id="engagementSplineGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stop-color="#10B981" stop-opacity="0.38" />
                  <stop offset="50%" stop-color="#10B981" stop-opacity="0.12" />
                  <stop offset="100%" stop-color="#10B981" stop-opacity="0.0" />
                </linearGradient>
              </defs>

              <line x1="0" y1="10" x2="280" y2="10" stroke="var(--border)" stroke-dasharray="3 3" opacity="0.6" />
              <line x1="0" y1="32" x2="280" y2="32" stroke="var(--border)" stroke-dasharray="3 3" opacity="0.6" />
              <line x1="0" y1="55" x2="280" y2="55" stroke="var(--border)" stroke-dasharray="3 3" opacity="0.6" />
              <line x1="0" y1="78" x2="280" y2="78" stroke="var(--border)" stroke-dasharray="3 3" opacity="0.6" />
              <line x1="0" y1="100" x2="280" y2="100" stroke="var(--border)" opacity="0.8" />

              {totalVisits > 0 || maxV > 0 ? (
                <>
                  <path d={fillD} fill="url(#engagementSplineGrad)" />
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#059669"
                    stroke-width="2.5"
                    stroke-linecap="round"
                  />
                </>
              ) : (
                <line x1="20" y1="85" x2="260" y2="85" stroke="var(--border-strong, #ccc)" stroke-width="2" stroke-dasharray="4 4" />
              )}

              {splinePoints.map((pt, idx) => (
                <g
                  key={`${pt.label}-${idx}`}
                  class="chart-node-group"
                  onMouseEnter$={() => (activeDot.value = idx)}
                  onMouseLeave$={() => (activeDot.value = null)}
                >
                  <circle cx={pt.x} cy={pt.y} r={n > 12 ? 3 : 4.5} fill="#FFFFFF" stroke="#059669" stroke-width={n > 12 ? 1.5 : 2.5} />
                  {activeDot.value === idx && (
                    <circle cx={pt.x} cy={pt.y} r={n > 12 ? 6 : 8.5} fill="#10B981" opacity="0.25" />
                  )}
                </g>
              ))}
            </svg>

            <div class="x-axis-days-row">
              {splinePoints.map((pt, idx) => {
                const showLabel = n === 12
                  ? (idx % 2 === 0)
                  : (n < 12 || idx === 0 || idx === n - 1 || idx % 5 === 0);
                return (
                  <span
                    key={`${pt.label}-${idx}`}
                    class={`x-day-label ${activeDot.value === idx ? "active" : ""}`}
                    style={{
                      visibility: showLabel ? "visible" : "hidden",
                      fontSize: n > 12 ? "0.68rem" : "0.75rem",
                    }}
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
export const EngagementRateCard = WebsiteTrafficCard;
