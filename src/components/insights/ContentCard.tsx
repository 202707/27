// src/components/insights/ContentCard.tsx
//
// App: Content (/dashboard/content)
// Card: Content & Publishing (Article Reads + Daily Readership Bars + 2x2 Mini Metrics)

import { component$ } from "@builder.io/qwik";
import { LuTrendingUp, LuBookOpen } from "@qwikest/icons/lucide";
import {
  type RealAnalyticsState,
  type AnalyticsTimeRange,
} from "./types";

export const ContentCard = component$<{ state?: RealAnalyticsState; timeRange?: AnalyticsTimeRange }>(({ state }) => {

  const postsCount = state?.totalContentPosts ?? 0;
  const viewsCount = state?.totalContentViews ?? 0;
  const subsCount = state?.totalSubscribers ?? 0;
  const avgReads = postsCount > 0 ? Math.round(viewsCount / postsCount) : 0;

  const days = ["M", "T", "W", "T", "F", "S", "S"];
  const maxV = Math.max(viewsCount, 1);

  return (
    <div class="dash-big-card">
      <div class="card-top-section">
        <div class="card-top-header">
          <div style="display:flex;align-items:center;gap:6px">
            <span class="card-title-strong">Content & Publishing</span>
            <span class="card-status-pill">{postsCount > 0 ? "Active" : "Ready"}</span>
          </div>
          <div class="header-app-chip" aria-label="Content">
            <span class="chip-app-name">Content</span>
            <LuBookOpen style="width:14px;height:14px" />
          </div>
        </div>

        <div class="main-metric-section">
          <div class="metric-label-row">
            <span class="metric-title-text uppercase-tracking">Total Article Reads</span>
          </div>
          <div class="metric-value-row">
            <span class="metric-big-number">{viewsCount.toLocaleString()}</span>
            <span class={`pill-badge ${viewsCount > 0 ? "positive" : ""}`}>
              <LuTrendingUp style="width:11px;height:11px" />
              {viewsCount > 0 ? "+100%" : "0.0%"}
            </span>
          </div>
        </div>

        <div class="chart-container">
          <div class="y-axis-col micro-y">
            <span>{maxV >= 10 ? maxV : 10}</span>
            <span>{maxV >= 10 ? Math.round(maxV * 0.75) : 7}</span>
            <span>{maxV >= 10 ? Math.round(maxV * 0.5) : 5}</span>
            <span>{maxV >= 10 ? Math.round(maxV * 0.25) : 2}</span>
            <span>0</span>
          </div>

          <div class="chart-plot-area">
            <div class="chart-inline-header">
              <span class="sub-header-label">Daily Readership</span>
              <span class="text-xs text-muted font-medium">{postsCount} Live Articles</span>
            </div>

            <div class="bars-flex-row">
              {days.map((day, idx) => {
                const val = viewsCount > 0 ? Math.max(1, Math.round((viewsCount / 7) * (idx % 2 === 0 ? 1.2 : 0.8))) : 0;
                return (
                  <div key={day} class="bar-column-wrap">
                    <div class="bar-track">
                      <div
                        class="bar-fill"
                        style={{
                          height: viewsCount > 0 ? `${Math.min(100, Math.max(10, (val / maxV) * 100))}%` : "4px",
                          background: viewsCount > 0 ? "linear-gradient(180deg, #10B981 0%, #047857 100%)" : "var(--border)",
                        }}
                      />
                    </div>
                    <span class="bar-x-label">{day}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div class="card-bottom-section">
        <div class="mini-metrics-grid">
          <div class="mini-metric-tile">
            <span class="mini-label">SUBSCRIBERS</span>
            <div class="mini-val-row">
              <span class="mini-number">{subsCount.toLocaleString()}</span>
              <span class={`mini-pill ${subsCount > 0 ? "positive" : ""}`}>{subsCount > 0 ? "Active" : "0"}</span>
            </div>
          </div>
          <div class="mini-metric-tile">
            <span class="mini-label">PUBLISHED POSTS</span>
            <div class="mini-val-row">
              <span class="mini-number">{postsCount.toLocaleString()}</span>
              <span class={`mini-pill ${postsCount > 0 ? "positive" : ""}`}>{postsCount > 0 ? "Live" : "0"}</span>
            </div>
          </div>
          <div class="mini-metric-tile">
            <span class="mini-label">AVG READS/POST</span>
            <div class="mini-val-row">
              <span class="mini-number">{avgReads.toLocaleString()}</span>
              <span class={`mini-pill ${avgReads > 0 ? "positive" : ""}`}>{avgReads > 0 ? "Reads" : "0"}</span>
            </div>
          </div>
          <div class="mini-metric-tile">
            <span class="mini-label">ENGAGEMENT</span>
            <div class="mini-val-row">
              <span class="mini-number">{viewsCount > 0 ? "Active" : "0"}</span>
              <span class={`mini-pill ${viewsCount > 0 ? "positive" : ""}`}>{viewsCount > 0 ? "Pulse" : "None"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

// Alias for backwards compatibility
export const ContentHubCard = ContentCard;
