// src/components/insights/CommunityCard.tsx
//
// App: Community (/dashboard/community)
// Card: Community & Member Discussions (Active Members + Spline + 2x2 Mini Metrics)

import { component$ } from "@builder.io/qwik";
import { LuTrendingUp, LuMessageSquare } from "@qwikest/icons/lucide";
import {
  type RealAnalyticsState,
  type AnalyticsTimeRange,
} from "./types";

export const CommunityCard = component$<{ state?: RealAnalyticsState; timeRange?: AnalyticsTimeRange }>(({ state }) => {

  const membersCount = state?.totalCommunityMembers ?? 0;
  const postsCount = state?.totalCommunityPosts ?? 0;

  return (
    <div class="dash-big-card">
      <div class="card-top-section">
        <div class="card-top-header">
          <div class="header-text-group">
            <span class="card-date-range">Community</span>
            <span class="card-date-sub">Members & Discussions</span>
          </div>
          <div class="header-app-chip" aria-label="Community">
            <span class="chip-app-name">Community</span>
            <LuMessageSquare style="width:14px;height:14px" />
          </div>
        </div>

        <div class="main-metric-section">
          <div class="metric-label-row">
            <span class="metric-title-text uppercase-tracking">Active Members</span>
          </div>
          <div class="metric-value-row">
            <span class="metric-big-number">{membersCount.toLocaleString()}</span>
            <span class={`pill-badge ${membersCount > 0 ? "positive" : ""}`}>
              <LuTrendingUp style="width:11px;height:11px" />
              {membersCount > 0 ? "Active" : "Ready"}
            </span>
          </div>
        </div>

        <div class="chart-container">
          <div class="y-axis-col micro-y">
            <span>{membersCount >= 10 ? membersCount : 10}</span>
            <span>{membersCount >= 10 ? Math.round(membersCount * 0.75) : 7}</span>
            <span>{membersCount >= 10 ? Math.round(membersCount * 0.5) : 5}</span>
            <span>{membersCount >= 10 ? Math.round(membersCount * 0.25) : 2}</span>
            <span>0</span>
          </div>

          <div class="chart-plot-area">
            <div class="chart-inline-header">
              <span class="sub-header-label">Discussion Volume</span>
              <span class="text-xs text-muted font-medium">{postsCount} Topics</span>
            </div>

            <svg viewBox="0 0 280 85" class="spline-svg" preserveAspectRatio="none">
              <defs>
                <linearGradient id="commGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stop-color="#EC4899" stop-opacity="0.38" />
                  <stop offset="100%" stop-color="#EC4899" stop-opacity="0.0" />
                </linearGradient>
              </defs>
              {membersCount > 0 ? (
                <>
                  <path
                    d="M 10 70 Q 70 30, 130 55 T 230 20 T 270 30 L 270 85 L 10 85 Z"
                    fill="url(#commGrad)"
                  />
                  <path
                    d="M 10 70 Q 70 30, 130 55 T 230 20 T 270 30"
                    fill="none"
                    stroke="#DB2777"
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
            <span class="mini-label">DISCUSSIONS</span>
            <div class="mini-val-row">
              <span class="mini-number">{postsCount}</span>
              <span class={`mini-pill ${postsCount > 0 ? "positive" : ""}`}>{postsCount > 0 ? "Active" : "0"}</span>
            </div>
          </div>
          <div class="mini-metric-tile">
            <span class="mini-label">MEMBERS</span>
            <div class="mini-val-row">
              <span class="mini-number">{membersCount}</span>
              <span class={`mini-pill ${membersCount > 0 ? "positive" : ""}`}>{membersCount > 0 ? "Joined" : "0"}</span>
            </div>
          </div>
          <div class="mini-metric-tile">
            <span class="mini-label">REACTIONS</span>
            <div class="mini-val-row">
              <span class="mini-number">0</span>
              <span class="mini-pill">0%</span>
            </div>
          </div>
          <div class="mini-metric-tile">
            <span class="mini-label">LEADERBOARD</span>
            <div class="mini-val-row">
              <span class="mini-number">{membersCount > 0 ? "Active" : "None"}</span>
              <span class={`mini-pill ${membersCount > 0 ? "positive" : ""}`}>{membersCount > 0 ? "Live" : "Empty"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

// Alias for backwards compatibility
export const CommunityHubCard = CommunityCard;
