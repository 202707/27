// src/components/insights/SocialCard.tsx
//
// App: Social (/dashboard/social)
// Card: Social Media & Audience Reach (Connected Accounts + Reach Spline + 2x2 Mini Metrics)

import { component$ } from "@builder.io/qwik";
import { LuTrendingUp, LuShare2 } from "@qwikest/icons/lucide";
import {
  type RealAnalyticsState,
  type AnalyticsTimeRange,
} from "./types";

export const SocialCard = component$<{ state?: RealAnalyticsState; timeRange?: AnalyticsTimeRange }>(({ state }) => {

  const channelsCount = state?.totalSocialAccounts ?? 0;
  const postsCount = state?.totalSocialPosts ?? 0;

  return (
    <div class="dash-big-card">
      <div class="card-top-section">
        <div class="card-top-header">
          <div class="header-text-group">
            <span class="card-date-range">Social Media</span>
            <span class="card-date-sub">Omnichannel Sync</span>
          </div>
          <div class="header-app-chip" aria-label="Social">
            <span class="chip-app-name">Social</span>
            <LuShare2 style="width:14px;height:14px" />
          </div>
        </div>

        <div class="main-metric-section">
          <div class="metric-label-row">
            <span class="metric-title-text uppercase-tracking">Connected Accounts</span>
          </div>
          <div class="metric-value-row">
            <span class="metric-big-number">{channelsCount} {channelsCount === 1 ? "Account" : "Accounts"}</span>
            <span class={`pill-badge ${channelsCount > 0 ? "positive" : ""}`}>
              <LuTrendingUp style="width:11px;height:11px" />
              {channelsCount > 0 ? "Synced" : "Offline"}
            </span>
          </div>
        </div>

        <div class="chart-container">
          <div class="y-axis-col micro-y">
            <span>{channelsCount >= 10 ? channelsCount : 10}</span>
            <span>{channelsCount >= 10 ? Math.round(channelsCount * 0.75) : 7}</span>
            <span>{channelsCount >= 10 ? Math.round(channelsCount * 0.5) : 5}</span>
            <span>{channelsCount >= 10 ? Math.round(channelsCount * 0.25) : 2}</span>
            <span>0</span>
          </div>

          <div class="chart-plot-area">
            <div class="chart-inline-header">
              <span class="sub-header-label">Post Reach & Sync</span>
              <span class="text-xs text-muted font-medium">{postsCount} {postsCount === 1 ? "Synced Post" : "Synced Posts"}</span>
            </div>

            <svg viewBox="0 0 280 85" class="spline-svg" preserveAspectRatio="none">
              <defs>
                <linearGradient id="socialGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stop-color="#8B5CF6" stop-opacity="0.38" />
                  <stop offset="100%" stop-color="#8B5CF6" stop-opacity="0.0" />
                </linearGradient>
              </defs>
              {channelsCount > 0 || postsCount > 0 ? (
                <>
                  <path
                    d="M 10 60 Q 60 40, 110 30 T 200 45 T 270 18 L 270 85 L 10 85 Z"
                    fill="url(#socialGrad)"
                  />
                  <path
                    d="M 10 60 Q 60 40, 110 30 T 200 45 T 270 18"
                    fill="none"
                    stroke="#7C3AED"
                    stroke-width="2.5"
                  />
                </>
              ) : (
                <line x1="10" y1="75" x2="270" y2="75" stroke="var(--border)" stroke-width="2" />
              )}
            </svg>

            <div class="x-axis-days-row">
              <span>Mon</span>
              <span>Tue</span>
              <span>Wed</span>
              <span>Thu</span>
              <span>Fri</span>
              <span>Sat</span>
              <span>Sun</span>
            </div>
          </div>
        </div>
      </div>

      <div class="card-bottom-section">
        <div class="mini-metrics-grid">
          <div class="mini-metric-tile">
            <span class="mini-label">CHANNELS</span>
            <div class="mini-val-row">
              <span class="mini-number">{channelsCount}</span>
              <span class={`mini-pill ${channelsCount > 0 ? "positive" : ""}`}>{channelsCount > 0 ? "Synced" : "0"}</span>
            </div>
          </div>
          <div class="mini-metric-tile">
            <span class="mini-label">TOTAL POSTS</span>
            <div class="mini-val-row">
              <span class="mini-number">{postsCount}</span>
              <span class={`mini-pill ${postsCount > 0 ? "positive" : ""}`}>{postsCount > 0 ? "Live" : "0"}</span>
            </div>
          </div>
          <div class="mini-metric-tile">
            <span class="mini-label">SCHEDULED</span>
            <div class="mini-val-row">
              <span class="mini-number">0</span>
              <span class="mini-pill">Queue</span>
            </div>
          </div>
          <div class="mini-metric-tile">
            <span class="mini-label">STATUS</span>
            <div class="mini-val-row">
              <span class="mini-number">{channelsCount > 0 ? "Ready" : "Inactive"}</span>
              <span class={`mini-pill ${channelsCount > 0 ? "positive" : ""}`}>{channelsCount > 0 ? "Online" : "None"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

// Alias for backwards compatibility
export const SocialAudienceCard = SocialCard;
