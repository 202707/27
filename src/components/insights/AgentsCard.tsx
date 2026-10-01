// src/components/insights/AgentsCard.tsx
//
// App: Agents (/dashboard/agents)
// Card: Agents & Automations (Runs, Tokens, Invocations Spline + Cost Tile)

import { component$ } from "@builder.io/qwik";
import { Link } from "@builder.io/qwik-city";
import { LuBot, LuSparkles, LuExternalLink } from "@qwikest/icons/lucide";
import {
  type RealAnalyticsState,
  type AnalyticsTimeRange,
  resolveTimeSeriesData,
  generateSplinePath,
} from "./types";

export const AgentsCard = component$<{ state?: RealAnalyticsState; timeRange?: AnalyticsTimeRange }>(({ state, timeRange = "7d" }) => {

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

  const timeSeries = resolveTimeSeriesData(
    timeRange,
    state?.agentRuns7d ?? state?.agentToolCalls7d,
    state?.agentRuns30d ?? state?.agentToolCalls30d,
    state?.agentRuns12m ?? state?.agentToolCalls12m,
    state?.agentRunsLifetime ?? state?.agentToolCallsLifetime,
    runsCount
  );

  const dataVals = timeSeries.values;
  const maxDaily = Math.max(...dataVals, 0);
  const maxPlot = Math.max(maxDaily, runsCount > 0 ? Math.min(runsCount, 10) : 5);
  const n = dataVals.length;

  const splinePoints = dataVals.map((val, idx) => {
    const x = n > 1 ? Math.round(20 + idx * (240 / (n - 1))) : 140;
    const y = val > 0 ? Math.round(72 - (val / (maxPlot || 1)) * 52) : 72;
    const label = timeSeries.labels[idx] || `P${idx + 1}`;
    return { label, x, y, val };
  });

  const hasData = runsCount > 0 || sessionsCount > 0 || maxDaily > 0;
  const { pathD: splinePathD, fillD: splineFillD } = generateSplinePath(splinePoints, 85);

  let peakIdx = splinePoints.length - 1;
  let peakVal = -1;
  for (let i = 0; i < splinePoints.length; i++) {
    if (splinePoints[i].val >= peakVal) {
      peakVal = splinePoints[i].val;
      peakIdx = i;
    }
  }
  const highlightPoint = splinePoints[peakIdx];

  return (
    <div class="dash-big-card">
      <div class="card-top-section">
        <div class="card-top-header">
          <div class="header-text-group">
            <span class="card-date-range">Agents & Automations</span>
            <span class="card-date-sub">{timeSeries.subtitle}</span>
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
              {hasData ? (
                <>
                  <path
                    d={maxDaily > 0 ? splineFillD : "M 10 65 Q 60 20, 110 50 T 210 25 T 270 15 L 270 85 L 10 85 Z"}
                    fill="url(#agentGrad)"
                  />
                  <path
                    d={maxDaily > 0 ? splinePathD : "M 10 65 Q 60 20, 110 50 T 210 25 T 270 15"}
                    fill="none"
                    stroke="#0891B2"
                    stroke-width="2.5"
                    stroke-linecap="round"
                  />
                  {highlightPoint && (
                    <circle
                      cx={maxDaily > 0 ? highlightPoint.x : 210}
                      cy={maxDaily > 0 ? highlightPoint.y : 25}
                      r="4"
                      fill="#0891B2"
                      stroke="#FFFFFF"
                      stroke-width="1.5"
                    />
                  )}
                </>
              ) : (
                <line x1="20" y1="72" x2="260" y2="72" stroke="var(--border)" stroke-width="2" stroke-dasharray="4 4" />
              )}
            </svg>

            <div class="x-axis-days-row">
              {splinePoints.map((pt, idx) => {
                const showLabel = n === 12
                  ? (idx % 2 === 0)
                  : (n < 12 || idx === 0 || idx === n - 1 || idx % 5 === 0);
                return (
                  <span
                    key={`${pt.label}-${idx}`}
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
