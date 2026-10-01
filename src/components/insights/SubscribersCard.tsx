// src/components/insights/SubscribersCard.tsx
//
// App: Content / Subscribers (/dashboard/content/subscribers)
// Card: Newsletter & Audience (Active Subscribers, 7-day Growth Pulse, Open Rate, Click Rate, Unsubscribes)

import { component$, useSignal } from "@builder.io/qwik";
import { LuMail, LuTrendingUp } from "@qwikest/icons/lucide";
import {
  type RealAnalyticsState,
  type AnalyticsTimeRange,
  type MiniMetric,
  resolveTimeSeriesData,
} from "./types";

export const SubscribersCard = component$<{ state?: RealAnalyticsState; timeRange?: AnalyticsTimeRange }>(({ state, timeRange = "7d" }) => {
  const hoveredBar = useSignal<number | null>(null);

  const totalSubs = state?.totalSubscribers ?? 0;
  const activeSubs = state?.activeSubscribers ?? totalSubs;
  const opens = state?.subscriberOpens ?? 0;
  const clicks = state?.subscriberClicks ?? 0;
  const sent = state?.subscriberSent ?? 0;
  const bounces = state?.subscriberBounces ?? 0;

  const openRate = sent > 0 ? ((opens / sent) * 100).toFixed(1) + "%" : (opens > 0 ? "100%" : "0.0%");
  const clickRate = opens > 0 ? ((clicks / opens) * 100).toFixed(1) + "%" : (clicks > 0 ? "100%" : "0.0%");

  const timeSeries = resolveTimeSeriesData(
    timeRange,
    state?.subscribers7d,
    state?.subscribers30d,
    state?.subscribers12m,
    state?.subscribersLifetime,
    activeSubs
  );

  const dataVals = timeSeries.values;
  const maxSubs = Math.max(...dataVals, activeSubs > 0 ? Math.ceil(activeSubs / Math.max(dataVals.length, 1)) : 10);
  const n = dataVals.length;

  const barData = dataVals.map((val, idx) => {
    const heightPct = maxSubs > 0 ? Math.max(Math.round((val / maxSubs) * 100), val > 0 ? 8 : 4) : 4;
    const label = timeSeries.labels[idx] || `P${idx + 1}`;
    return {
      label,
      value: val,
      heightPct: Math.min(heightPct, 100),
      displayVal: val.toLocaleString(),
    };
  });

  const miniMetrics: MiniMetric[] = [
    {
      label: "TOTAL SUBSCRIBERS",
      value: totalSubs.toLocaleString(),
      change: activeSubs > 0 ? `${activeSubs} active` : "Live List",
      isPositive: true,
    },
    {
      label: "AVG OPEN RATE",
      value: openRate,
      change: opens > 0 ? `${opens} opens` : "0 opens",
      isPositive: opens > 0,
    },
    {
      label: "AVG CLICK RATE",
      value: clickRate,
      change: clicks > 0 ? `${clicks} clicks` : "0 clicks",
      isPositive: clicks > 0,
    },
    {
      label: "DELIVERY HEALTH",
      value: bounces > 0 ? `${bounces} Bounced` : "100%",
      change: bounces > 0 ? "Cleaned" : "Optimal",
      isPositive: bounces === 0,
    },
  ];

  const formatYAxis = (val: number) => {
    if (val >= 1000) return `${(val / 1000).toFixed(1)}k`;
    return Math.round(val).toString();
  };

  return (
    <div class="dash-big-card">
      <div class="card-top-section">
        <div class="card-top-header">
          <div class="header-text-group">
            <span class="card-date-range">Subscribers & Audience</span>
            <span class="card-date-sub">{timeSeries.subtitle}</span>
          </div>
          <div class="header-app-chip" aria-label="Subscribers">
            <span class="chip-app-name">Subscribers</span>
            <LuMail style="width:14px;height:14px" />
          </div>
        </div>

        <div class="main-metric-section">
          <div class="metric-label-row">
            <span class="metric-title-text uppercase-tracking">Active Subscribers</span>
            <span class="metric-subtitle-tag">({timeSeries.subtitle})</span>
          </div>
          <div class="metric-value-row">
            <span class="metric-big-number">{activeSubs.toLocaleString()}</span>
            <span class={`pill-badge ${activeSubs > 0 ? "positive" : ""}`}>
              <LuTrendingUp style="width:11px;height:11px" />
              {openRate} Open
            </span>
          </div>
        </div>

        <div class="chart-container">
          <div class="y-axis-col micro-y">
            <span>{formatYAxis(maxSubs)}</span>
            <span>{formatYAxis(maxSubs * 0.75)}</span>
            <span>{formatYAxis(maxSubs * 0.5)}</span>
            <span>{formatYAxis(maxSubs * 0.25)}</span>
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
                        {b.displayVal} subscribers ({b.label})
                      </div>
                    )}

                    <div class="bar-track">
                      <div
                        class="bar-fill"
                        style={`height: ${b.heightPct}%; background: linear-gradient(180deg, #8B5CF6 0%, #6D28D9 100%);`}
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
export const NewsletterCard = SubscribersCard;
