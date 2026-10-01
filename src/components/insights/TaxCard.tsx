// src/components/insights/TaxCard.tsx
//
// App: Tax (/dashboard/tax)
// Card: Tax & Compliance (Regime, GSTIN, 6-Month Collection & Liability, ITC)

import { component$, useSignal } from "@builder.io/qwik";
import { LuCheck, LuReceipt } from "@qwikest/icons/lucide";
import {
  type RealAnalyticsState,
  type AnalyticsTimeRange,
  getCurrencySymbol,
  resolveTimeSeriesData,
} from "./types";

export const TaxCard = component$<{ state?: RealAnalyticsState; timeRange?: AnalyticsTimeRange }>(({ state, timeRange = "7d" }) => {
  const hoveredBar = useSignal<number | null>(null);
  const sym = state?.currencySymbol || (state?.currency ? getCurrencySymbol(state.currency) : "$");

  const regime = state?.taxRegime && state.taxRegime !== "None" ? state.taxRegime : "Unconfigured";
  const isConfigured = regime !== "Unconfigured";
  const totalTaxCollected = state?.totalTaxCollected ?? 0;
  const netTaxLiability = state?.netTaxLiability ?? 0;
  const totalItc = state?.totalItcClaimed ?? 0;
  const invoicesCount = state?.totalTaxInvoices ?? 0;

  const taxSeries = resolveTimeSeriesData(
    timeRange,
    state?.tax7d,
    state?.tax30d,
    state?.tax12m,
    state?.taxLifetime,
    totalTaxCollected
  );

  const liabSeries = resolveTimeSeriesData(
    timeRange,
    state?.liability7d,
    state?.liability30d,
    (state?.liability12m && state.liability12m.some(v => v > 0)) ? state.liability12m : state?.tax12m,
    state?.liabilityLifetime ?? state?.taxLifetime,
    netTaxLiability
  );

  const rawTaxSum = taxSeries.values.reduce((sum, v) => sum + v, 0);
  const rawLiabSum = liabSeries.values.reduce((sum, v) => sum + v, 0);

  const periodTaxCollected = timeRange === "all"
    ? totalTaxCollected
    : (rawTaxSum > 0 ? rawTaxSum : (timeRange === "12m" && totalTaxCollected > 0 ? totalTaxCollected : rawTaxSum));

  const periodLiability = timeRange === "all"
    ? netTaxLiability
    : (rawLiabSum > 0 ? rawLiabSum : (timeRange === "12m" && netTaxLiability > 0 ? netTaxLiability : rawLiabSum));

  const n = taxSeries.values.length;
  const maxVal = Math.max(
    ...taxSeries.values,
    ...liabSeries.values,
    1
  );

  const formatYAxis = (val: number) => {
    if (val >= 1_000_000) return `${sym}${(val / 1_000_000).toFixed(1)}M`;
    if (val >= 1_000) return `${sym}${(val / 1_000).toFixed(0)}K`;
    return `${sym}${Math.round(val)}`;
  };

  return (
    <div class="dash-big-card">
      <div class="card-top-section">
        <div class="card-top-header">
          <div class="header-text-group">
            <span class="card-date-range">Tax & Compliance</span>
            <span class="card-date-sub">{taxSeries.subtitle}</span>
          </div>
          <div class="header-app-chip" aria-label="Tax">
            <span class="chip-app-name">Tax</span>
            <LuReceipt style="width:14px;height:14px" />
          </div>
        </div>

        <div class="main-metric-section">
          <div class="metric-label-row">
            <span class="metric-title-text uppercase-tracking">Tax Collected</span>
            <span class="metric-subtitle-tag">(Net Due: {sym}{periodLiability.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})</span>
          </div>
          <div class="metric-value-row">
            <span class="metric-big-number">
              {sym}{periodTaxCollected.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span class={`pill-badge ${isConfigured ? "positive" : ""}`}>
              {isConfigured ? (
                <>
                  <LuCheck style="width:11px;height:11px" />
                  {regime}
                </>
              ) : (
                "Setup Regime"
              )}
            </span>
          </div>
        </div>

        <div class="chart-container">
          <div class="y-axis-col micro-y">
            <span>{formatYAxis(maxVal)}</span>
            <span>{formatYAxis(maxVal * 0.75)}</span>
            <span>{formatYAxis(maxVal * 0.5)}</span>
            <span>{formatYAxis(maxVal * 0.25)}</span>
            <span>{sym}0</span>
          </div>

          <div class="chart-plot-area">
            <div class="chart-inline-header">
              <span class="sub-header-label">Tax Collected vs. Net Liability</span>
              <span class="text-xs text-muted font-medium">ITC: {sym}{totalItc.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>

            <div class="customer-bars-flex" style={{ gap: n > 14 ? "4px" : "10px" }}>
              {taxSeries.labels.map((lbl, idx) => {
                const taxVal = taxSeries.values[idx] || 0;
                const liabVal = liabSeries.values[idx] || 0;
                const showLabel = n === 12
                  ? (idx % 2 === 0)
                  : (n < 12 || idx === 0 || idx === n - 1 || idx % 5 === 0);

                const taxPct = maxVal > 0 && taxVal > 0
                  ? Math.min(100, Math.max(12, Math.round((taxVal / maxVal) * 90)))
                  : 4;
                const liabPct = maxVal > 0 && liabVal > 0
                  ? Math.min(100, Math.max(10, Math.round((liabVal / maxVal) * 90)))
                  : 4;

                return (
                  <div
                    key={`${lbl}-${idx}`}
                    class="customer-bar-col"
                    style={{ position: "relative", overflow: "visible" }}
                    onMouseEnter$={() => (hoveredBar.value = idx)}
                    onMouseLeave$={() => (hoveredBar.value = null)}
                  >
                    {hoveredBar.value === idx && (
                      <div
                        class="bar-tooltip"
                        style={{
                          top: "-28px",
                          left: idx === 0 ? "0" : idx === n - 1 ? "auto" : "50%",
                          right: idx === n - 1 ? "0" : "auto",
                          transform: idx === 0 || idx === n - 1 ? "none" : "translateX(-50%)",
                          whiteSpace: "nowrap",
                          zIndex: 9999,
                        }}
                      >
                        {lbl}: {sym}{taxVal.toFixed(2)} Tax · {sym}{liabVal.toFixed(2)} Due
                      </div>
                    )}
                    <div class="bar-pair-track">
                      <div
                        class="cbar primary"
                        style={{
                          height: `${taxPct}%`,
                          background: taxVal > 0 ? "linear-gradient(180deg, #10B981 0%, #059669 100%)" : "var(--border)",
                        }}
                      />
                      <div
                        class="cbar secondary"
                        style={{
                          height: `${liabPct}%`,
                          background: liabVal > 0 ? "linear-gradient(180deg, #F59E0B 0%, #D97706 100%)" : "var(--border)",
                          opacity: "1",
                        }}
                      />
                    </div>
                    <span
                      class="bar-x-label"
                      style={{
                        visibility: showLabel ? "visible" : "hidden",
                        fontSize: n > 12 ? "0.68rem" : "0.75rem",
                      }}
                    >
                      {lbl}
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
          <div class="mini-metric-tile">
            <span class="mini-label">TOTAL COLLECTED</span>
            <div class="mini-val-row">
              <span class="mini-number">{sym}{totalTaxCollected.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              <span class="mini-pill positive">Invoices: {invoicesCount}</span>
            </div>
          </div>
          <div class="mini-metric-tile">
            <span class="mini-label">NET LIABILITY</span>
            <div class="mini-val-row">
              <span class="mini-number">{sym}{netTaxLiability.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              <span class={`mini-pill ${netTaxLiability > 0 ? "negative" : "positive"}`}>
                {netTaxLiability > 0 ? "Due" : "Clear"}
              </span>
            </div>
          </div>
          <div class="mini-metric-tile">
            <span class="mini-label">INPUT CREDIT (ITC)</span>
            <div class="mini-val-row">
              <span class="mini-number">{sym}{totalItc.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              <span class="mini-pill positive">Offset</span>
            </div>
          </div>
          <div class="mini-metric-tile">
            <span class="mini-label">TAX REGIME</span>
            <div class="mini-val-row">
              <span class="mini-number">{regime}</span>
              <span class={`mini-pill ${isConfigured ? "positive" : ""}`}>
                {isConfigured ? "Active" : "Setup"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

// Alias for backwards compatibility
export const TaxComplianceCard = TaxCard;
