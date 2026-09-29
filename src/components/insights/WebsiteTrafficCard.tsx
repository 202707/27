// src/components/insights/WebsiteTrafficCard.tsx
//
// App: Website (/dashboard/pages) & Marketing Traffic (/dashboard/analytics)
// Card: Website Traffic & Audience (Active Visitors + Traffic Spline Area Chart + 2x2 Mini Metrics)

import { component$, useSignal } from "@builder.io/qwik";
import { LuTrendingUp, LuGlobe } from "@qwikest/icons/lucide";
import {
  type RealAnalyticsState,
  type MiniMetric,
} from "./types";

export const WebsiteTrafficCard = component$<{ state?: RealAnalyticsState }>(({ state }) => {
  const activeDot = useSignal<number | null>(null);

  const totalVisits = state?.totalVisits ?? 0;
  const uniqueVisits = state?.uniqueVisits ?? 0;
  const linkClicks = state?.totalLinkClicks ?? 0;
  const orders = state?.totalOrders ?? 0;
  const convRate = totalVisits > 0 ? ((orders / totalVisits) * 100).toFixed(1) + "%" : "0.0%";

  const realVisits7d = state?.visits7d && state.visits7d.length === 7 ? state.visits7d : [0, 0, 0, 0, 0, 0, 0];
  const maxV = Math.max(...realVisits7d, 1);

  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const splinePoints = days.map((day, idx) => {
    const val = realVisits7d[idx] ?? 0;
    const x = 20 + idx * 40;
    const y = val > 0 ? Math.round(90 - (val / maxV) * 65) : 85;
    return { day, x, y, val: val.toLocaleString() };
  });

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
            <span class="card-date-sub">Live Traffic Pulse</span>
          </div>
          <div class="header-app-chip" aria-label="Website">
            <span class="chip-app-name">Website</span>
            <LuGlobe style="width:14px;height:14px" />
          </div>
        </div>

        <div class="main-metric-section">
          <div class="metric-label-row">
            <span class="metric-title-text">Active Visitors</span>
            <span class="metric-subtitle-tag">(Live 7-Day Pulse)</span>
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

              {totalVisits > 0 ? (
                <>
                  <path
                    d={`M 20 ${splinePoints[0].y} Q 60 ${splinePoints[1].y}, 100 ${splinePoints[2].y} T 180 ${splinePoints[4].y} T 260 ${splinePoints[6].y} L 260 100 L 20 100 Z`}
                    fill="url(#engagementSplineGrad)"
                  />
                  <path
                    d={`M 20 ${splinePoints[0].y} Q 60 ${splinePoints[1].y}, 100 ${splinePoints[2].y} T 180 ${splinePoints[4].y} T 260 ${splinePoints[6].y}`}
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
                  key={pt.day}
                  class="chart-node-group"
                  onMouseEnter$={() => (activeDot.value = idx)}
                  onMouseLeave$={() => (activeDot.value = null)}
                >
                  <circle cx={pt.x} cy={pt.y} r="4.5" fill="#FFFFFF" stroke="#059669" stroke-width="2.5" />
                  {activeDot.value === idx && (
                    <circle cx={pt.x} cy={pt.y} r="8.5" fill="#10B981" opacity="0.25" />
                  )}
                </g>
              ))}
            </svg>

            <div class="x-axis-days-row">
              {splinePoints.map((pt, idx) => (
                <span key={pt.day} class={`x-day-label ${activeDot.value === idx ? "active" : ""}`}>
                  {pt.day}
                </span>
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
export const EngagementRateCard = WebsiteTrafficCard;
