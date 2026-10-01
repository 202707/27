// src/components/insights/LinkInBioCard.tsx
//
// App: Link in Bio (/dashboard/c/links)
// Card: Link in Bio & Action Clicks (Total Clicks, 7-day Clicks Bar Chart, CTR %, Active Links, Profile Views)

import { component$, useSignal } from "@builder.io/qwik";
import { LuLink, LuTrendingUp } from "@qwikest/icons/lucide";
import {
  type RealAnalyticsState,
  type AnalyticsTimeRange,
  type MiniMetric,
  resolveTimeSeriesData,
} from "./types";

export const LinkInBioCard = component$<{ state?: RealAnalyticsState; timeRange?: AnalyticsTimeRange }>(({ state, timeRange = "7d" }) => {
  const hoveredBar = useSignal<number | null>(null);

  const totalClicks = state?.totalLinkClicks ?? 0;
  const totalVisits = state?.totalVisits ?? 0;
  const uniqueVisits = state?.uniqueVisits ?? 0;
  const activeLinks = state?.activeLinks ?? 0;
  const totalLinks = state?.totalLinks ?? activeLinks;

  const ctr = totalVisits > 0 ? ((totalClicks / totalVisits) * 100).toFixed(1) + "%" : (totalClicks > 0 ? "100%" : "0.0%");

  const timeSeries = resolveTimeSeriesData(
    timeRange,
    state?.linkClicks7d,
    state?.linkClicks30d,
    state?.linkClicks12m,
    state?.linkClicksLifetime,
    totalClicks
  );

  const dataVals = timeSeries.values;
  const maxClicks = Math.max(...dataVals, totalClicks > 0 ? Math.ceil(totalClicks / Math.max(dataVals.length, 1)) : 10);
  const n = dataVals.length;

  const barData = dataVals.map((val, idx) => {
    const heightPct = maxClicks > 0 ? Math.max(Math.round((val / maxClicks) * 100), val > 0 ? 8 : 4) : 4;
    const label = timeSeries.labels[idx] || `P${idx + 1}`;
    return {
      label,
      value: val,
      heightPct: Math.min(heightPct, 100),
      displayVal: val.toLocaleString(),
    };
  });

  const miniMetrics: MiniMetric[] = [
    { label: "ACTIVE LINKS", value: `${activeLinks} Active`, change: totalLinks > 0 ? `${totalLinks} total` : "Live", isPositive: true },
    { label: "CLICK RATE (CTR)", value: ctr, change: totalClicks > 0 ? "+100%" : "0.0%", isPositive: totalClicks > 0 },
    { label: "PROFILE VIEWS", value: totalVisits.toLocaleString(), change: totalVisits > 0 ? "Organic" : "0", isPositive: totalVisits > 0 },
    { label: "UNIQUE VISITORS", value: uniqueVisits.toLocaleString(), change: uniqueVisits > 0 ? "Direct" : "0", isPositive: uniqueVisits > 0 },
  ];

  const formatYClicks = (val: number) => {
    if (val >= 1000) return `${(val / 1000).toFixed(1)}k`;
    return Math.round(val).toString();
  };

  return (
    <div class="dash-big-card">
      <div class="card-top-section">
        <div class="card-top-header">
          <div class="header-text-group">
            <span class="card-date-range">Link in Bio</span>
            <span class="card-date-sub">{timeSeries.subtitle}</span>
          </div>
          <div class="header-app-chip" aria-label="Links">
            <span class="chip-app-name">Links</span>
            <LuLink style="width:14px;height:14px" />
          </div>
        </div>

        <div class="main-metric-section">
          <div class="metric-label-row">
            <span class="metric-title-text uppercase-tracking">Total Link Clicks</span>
            <span class="metric-subtitle-tag">({timeSeries.subtitle})</span>
          </div>
          <div class="metric-value-row">
            <span class="metric-big-number">{totalClicks.toLocaleString()}</span>
            <span class={`pill-badge ${totalClicks > 0 ? "positive" : ""}`}>
              <LuTrendingUp style="width:11px;height:11px" />
              {ctr} CTR
            </span>
          </div>
        </div>

        <div class="chart-container">
          <div class="y-axis-col micro-y">
            <span>{formatYClicks(maxClicks)}</span>
            <span>{formatYClicks(maxClicks * 0.75)}</span>
            <span>{formatYClicks(maxClicks * 0.5)}</span>
            <span>{formatYClicks(maxClicks * 0.25)}</span>
            <span>0</span>
          </div>

          <div class="chart-plot-area">
            <div class="grid-lines-wrap">
              <div class="chart-grid-line" />
              <div class="chart-grid-line" />
              <div class="chart-grid-line" />
              <div class="chart-grid-line" />
            </div>

            <div class="bars-flex-row" style={{ gap: n > 14 ? "3px" : "8px" }}>
              {barData.map((b, idx) => {
                const showLabel = n === 12
                  ? (idx % 2 === 0)
                  : (n < 12 || idx === 0 || idx === n - 1 || idx % 5 === 0);
                return (
                  <div
                    key={`${b.label}-${idx}`}
                    class="bar-column-wrap"
                    onMouseEnter$={() => (hoveredBar.value = idx)}
                    onMouseLeave$={() => (hoveredBar.value = null)}
                  >
                    {hoveredBar.value === idx && (
                      <div class="bar-tooltip">
                        {b.displayVal} clicks ({b.label})
                      </div>
                    )}

                    <div class="bar-track">
                      <div
                        class="bar-fill"
                        style={`height: ${b.heightPct}%; background: linear-gradient(180deg, #3B82F6 0%, #1D4ED8 100%);`}
                      />
                    </div>

                    <span
                      class={`bar-x-label ${hoveredBar.value === idx ? "active" : ""}`}
                      style={{
                        visibility: showLabel ? "visible" : "hidden",
                        fontSize: n > 12 ? "0.68rem" : "0.75rem",
                      }}
                    >
                      {b.label}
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
export const LinksCard = LinkInBioCard;
