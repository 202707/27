// src/components/insights/LinkInBioCard.tsx
//
// App: Link in Bio (/dashboard/c/links)
// Card: Link in Bio & Action Clicks (Total Clicks, 7-day Clicks Bar Chart, CTR %, Active Links, Profile Views)

import { component$, useSignal } from "@builder.io/qwik";
import { LuLink, LuTrendingUp } from "@qwikest/icons/lucide";
import {
  type RealAnalyticsState,
  type MiniMetric,
} from "./types";

export const LinkInBioCard = component$<{ state?: RealAnalyticsState }>(({ state }) => {
  const hoveredBar = useSignal<number | null>(null);

  const totalClicks = state?.totalLinkClicks ?? 0;
  const totalVisits = state?.totalVisits ?? 0;
  const uniqueVisits = state?.uniqueVisits ?? 0;
  const activeLinks = state?.activeLinks ?? 0;
  const totalLinks = state?.totalLinks ?? activeLinks;

  const ctr = totalVisits > 0 ? ((totalClicks / totalVisits) * 100).toFixed(1) + "%" : (totalClicks > 0 ? "100%" : "0.0%");

  const realClicks7d = state?.linkClicks7d && state.linkClicks7d.length === 7
    ? state.linkClicks7d
    : [0, 0, 0, 0, 0, 0, 0];

  const maxClicks = Math.max(...realClicks7d, totalClicks > 0 ? Math.ceil(totalClicks / 7) : 10);
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  const barData = days.map((day, idx) => {
    const val = realClicks7d[idx] ?? (totalClicks > 0 ? Math.round(totalClicks / 7) : 0);
    const heightPct = maxClicks > 0 ? Math.max(Math.round((val / maxClicks) * 100), val > 0 ? 8 : 4) : 4;
    return {
      label: day,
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
            <span class="card-date-sub">Bio Links & Action Clicks</span>
          </div>
          <div class="header-app-chip" aria-label="Links">
            <span class="chip-app-name">Links</span>
            <LuLink style="width:14px;height:14px" />
          </div>
        </div>

        <div class="main-metric-section">
          <div class="metric-label-row">
            <span class="metric-title-text uppercase-tracking">Total Link Clicks</span>
            <span class="metric-subtitle-tag">(Live 7-Day Pulse)</span>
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

            <div class="bars-flex-row">
              {barData.map((b, idx) => (
                <div
                  key={b.label}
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

                  <span class={`bar-x-label ${hoveredBar.value === idx ? "active" : ""}`}>
                    {b.label}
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
export const LinksCard = LinkInBioCard;
