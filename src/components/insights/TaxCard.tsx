// src/components/insights/TaxCard.tsx
//
// App: Tax (/dashboard/tax)
// Card: Tax & Compliance (Regime, GSTIN, 6-Month Collection & Liability, ITC)

import { component$ } from "@builder.io/qwik";
import { LuCheck, LuReceipt } from "@qwikest/icons/lucide";
import {
  type RealAnalyticsState,
  getCurrencySymbol,
} from "./types";

export const TaxCard = component$<{ state?: RealAnalyticsState }>(({ state }) => {
  const sym = state?.currencySymbol || (state?.currency ? getCurrencySymbol(state.currency) : "$");

  const regime = state?.taxRegime && state.taxRegime !== "None" ? state.taxRegime : "Unconfigured";
  const isConfigured = regime !== "Unconfigured";
  const totalTaxCollected = state?.totalTaxCollected ?? 0;
  const netTaxLiability = state?.netTaxLiability ?? 0;
  const totalItc = state?.totalItcClaimed ?? 0;
  const invoicesCount = state?.totalTaxInvoices ?? 0;

  const tax6m = state?.tax6m && state.tax6m.length > 0 ? state.tax6m : [
    { month: "2026-05", label: "May", tax: 0, taxable: 0, itc: 0, liability: 0, invoices: 0 },
    { month: "2026-06", label: "Jun", tax: 0, taxable: 0, itc: 0, liability: 0, invoices: 0 },
    { month: "2026-07", label: "Jul", tax: 0, taxable: 0, itc: 0, liability: 0, invoices: 0 },
    { month: "2026-08", label: "Aug", tax: 0, taxable: 0, itc: 0, liability: 0, invoices: 0 },
    { month: "2026-09", label: "Sep", tax: 0, taxable: 0, itc: 0, liability: 0, invoices: 0 },
    { month: "2026-10", label: "Oct", tax: 0, taxable: 0, itc: 0, liability: 0, invoices: 0 },
  ];

  // Calculate highest metric among all 6 months to dynamically scale bars
  const maxVal = Math.max(
    ...tax6m.map((pt) => Math.max(pt.tax, pt.liability, pt.itc)),
    totalTaxCollected > 0 ? totalTaxCollected : 100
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
            <span class="card-date-sub">6-Month Collection & Liability</span>
          </div>
          <div class="header-app-chip" aria-label="Tax">
            <span class="chip-app-name">Tax</span>
            <LuReceipt style="width:14px;height:14px" />
          </div>
        </div>

        <div class="main-metric-section">
          <div class="metric-label-row">
            <span class="metric-title-text uppercase-tracking">Total Tax Collected</span>
            <span class="metric-subtitle-tag">(Net Due: {sym}{netTaxLiability.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})</span>
          </div>
          <div class="metric-value-row">
            <span class="metric-big-number">
              {sym}{totalTaxCollected.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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

            <div class="customer-bars-flex">
              {tax6m.map((pt) => {
                const taxPct = totalTaxCollected > 0 && pt.tax > 0
                  ? Math.min(100, Math.max(12, (pt.tax / maxVal) * 100))
                  : 4;
                const liabPct = (netTaxLiability > 0 || totalTaxCollected > 0) && pt.liability > 0
                  ? Math.min(100, Math.max(10, (pt.liability / maxVal) * 100))
                  : 4;

                return (
                  <div key={pt.month} class="customer-bar-col" title={`${pt.label}: Collected ${sym}${pt.tax.toFixed(2)}, Liability ${sym}${pt.liability.toFixed(2)}`}>
                    <div class="bar-pair-track">
                      <div
                        class="cbar primary"
                        style={{
                          height: `${taxPct}%`,
                          background: pt.tax > 0 ? "linear-gradient(180deg, #10B981 0%, #059669 100%)" : "var(--border)",
                        }}
                      />
                      <div
                        class="cbar secondary"
                        style={{
                          height: `${liabPct}%`,
                          background: pt.liability > 0 ? "linear-gradient(180deg, #F59E0B 0%, #D97706 100%)" : "var(--border)",
                          opacity: "1",
                        }}
                      />
                    </div>
                    <span class="bar-x-label">{pt.label}</span>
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
