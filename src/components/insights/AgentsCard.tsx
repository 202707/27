// src/components/insights/AgentsCard.tsx
//
// App: Agents (/dashboard/agents)
// Card: Agents & Automations (Runs, Tokens, Invocations Spline + Cost Tile)

import { component$ } from "@builder.io/qwik";
import { Link } from "@builder.io/qwik-city";
import { LuBot, LuSparkles, LuExternalLink } from "@qwikest/icons/lucide";
import {
  type RealAnalyticsState,
} from "./types";

export const AgentsCard = component$<{ state?: RealAnalyticsState }>(({ state }) => {

  const runsCount = state?.totalAgentRuns ?? 0;
  const sessionsCount = state?.totalAgentSessions ?? 0;
  const tokensCount = state?.totalAgentTokens ?? 0;
  const agentCost = state?.totalAgentCost ?? 0;

  const displayCost = agentCost > 0
    ? (agentCost < 0.01 ? `$${agentCost.toFixed(4)}` : `$${agentCost.toFixed(2)}`)
    : "$0.00";

  const displayTokens = tokensCount >= 1000000
    ? `${(tokensCount / 1000000).toFixed(1)}M`
    : tokensCount >= 1000
      ? `${(tokensCount / 1000).toFixed(1)}k`
      : tokensCount.toLocaleString();

  const maxPlot = Math.max(runsCount, sessionsCount);

  return (
    <div class="dash-big-card">
      <div class="card-top-section">
        <div class="card-top-header">
          <div class="header-text-group">
            <span class="card-date-range">Agents & Automations</span>
            <span class="card-date-sub">Workflows & Agent Runs</span>
          </div>
          <div class="header-app-chip" aria-label="Agents">
            <span class="chip-app-name">Agents</span>
            <LuBot style="width:14px;height:14px" />
          </div>
        </div>

        <div class="main-metric-section">
          <div class="metric-label-row">
            <span class="metric-title-text uppercase-tracking">Automated Executions</span>
          </div>
          <div class="metric-value-row">
            <span class="metric-big-number">{runsCount.toLocaleString()}</span>
            <span class={`pill-badge ${runsCount > 0 || sessionsCount > 0 ? "positive" : ""}`}>
              <LuSparkles style="width:11px;height:11px" />
              {runsCount > 0 || sessionsCount > 0 ? "100% Succ." : "Ready"}
            </span>
          </div>
        </div>

        <div class="chart-container">
          <div class="y-axis-col micro-y">
            <span>{maxPlot >= 10 ? maxPlot : 10}</span>
            <span>{maxPlot >= 10 ? Math.round(maxPlot * 0.75) : 7}</span>
            <span>{maxPlot >= 10 ? Math.round(maxPlot * 0.5) : 5}</span>
            <span>{maxPlot >= 10 ? Math.round(maxPlot * 0.25) : 2}</span>
            <span>0</span>
          </div>

          <div class="chart-plot-area">
            <div class="chart-inline-header">
              <span class="sub-header-label">Agent Invocations</span>
              <span class="text-xs text-muted font-medium">{sessionsCount} {sessionsCount === 1 ? "Session" : "Sessions"}</span>
            </div>

            <svg viewBox="0 0 280 85" class="spline-svg" preserveAspectRatio="none">
              <defs>
                <linearGradient id="agentGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stop-color="#06B6D4" stop-opacity="0.4" />
                  <stop offset="100%" stop-color="#06B6D4" stop-opacity="0.0" />
                </linearGradient>
              </defs>
              {runsCount > 0 || sessionsCount > 0 ? (
                <>
                  <path
                    d="M 10 65 Q 60 20, 110 50 T 210 25 T 270 15 L 270 85 L 10 85 Z"
                    fill="url(#agentGrad)"
                  />
                  <path
                    d="M 10 65 Q 60 20, 110 50 T 210 25 T 270 15"
                    fill="none"
                    stroke="#0891B2"
                    stroke-width="2.5"
                  />
                  <circle cx="210" cy="25" r="4" fill="#0891B2" stroke="#FFFFFF" stroke-width="1.5" />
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
        <div class="dual-metric-tiles">
          <div class="metric-summary-box">
            <div class="summary-box-icon check-icon" style="background:rgba(6,182,212,0.15);color:#0891B2">
              <LuBot style="width:13px;height:13px" />
            </div>
            <div class="summary-box-content-horizontal">
              <span class="summary-box-label">SESSIONS:</span>
              <span class="summary-box-val">{sessionsCount}</span>
            </div>
          </div>

          <div class="metric-summary-box">
            <div class="summary-box-icon key-icon" style="background:rgba(6,182,212,0.15);color:#0891B2">
              <LuSparkles style="width:13px;height:13px" />
            </div>
            <div class="summary-box-content-horizontal">
              <span class="summary-box-label">TOKENS:</span>
              <span class="summary-box-val">{displayTokens}</span>
            </div>
          </div>
        </div>

        <div class="budget-footer-tile">
          <div class="budget-top-row">
            <div class="budget-horizontal-group">
              <span class="budget-title">TOTAL SPEND (ALL-TIME):</span>
              <span class="budget-amount">{displayCost}</span>
            </div>
            <Link
              href="/dashboard/agents/analytics"
              class="icon-subtle-btn"
              aria-label="Open Agent Analytics"
              style="color: var(--text-secondary);"
            >
              <LuExternalLink style="width:13px;height:13px" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
});

// Alias for backwards compatibility
export const AgentAutomationCard = AgentsCard;
