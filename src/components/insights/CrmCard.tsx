// src/components/insights/CrmCard.tsx
//
// App: CRM (/dashboard/crm)
// Card: CRM Pipeline & Customer Acquisition (Won Deals + Leads/Deals Cohort Bars + Pipeline Badge)

import { component$ } from "@builder.io/qwik";
import { Link } from "@builder.io/qwik-city";
import { LuTrendingUp, LuUsers, LuKey, LuCheck, LuPencil } from "@qwikest/icons/lucide";
import {
  type RealAnalyticsState,
  getCurrencySymbol,
} from "./types";

export const CrmCard = component$<{ state?: RealAnalyticsState }>(({ state }) => {
  const sym = state?.currencySymbol || (state?.currency ? getCurrencySymbol(state.currency) : "$");

  const contactsCount = state?.totalContacts ?? 0;
  const dealsCount = state?.totalDeals ?? 0;
  const dealsVal = state?.dealsWonValue
    ? `${sym}${(state.dealsWonValue / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : `${sym}0.00`;
  const pipelineVal = state?.dealsPipelineValue
    ? `${sym}${(state.dealsPipelineValue / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : `${sym}0.00`;

  const days = ["M", "T", "W", "T", "F", "S", "S"];
  const maxBar = Math.max(contactsCount, dealsCount, 1);

  return (
    <div class="dash-big-card">
      <div class="card-top-section">
        <div class="card-top-header">
          <div class="header-text-group">
            <span class="card-date-range">CRM & Pipeline</span>
            <span class="card-date-sub">Contacts & Deal Flow</span>
          </div>
          <div class="header-app-chip" aria-label="CRM">
            <span class="chip-app-name">CRM</span>
            <LuUsers style="width:14px;height:14px" />
          </div>
        </div>

        <div class="main-metric-section">
          <div class="metric-label-row">
            <span class="metric-title-text uppercase-tracking">Won Deals Value</span>
          </div>
          <div class="metric-value-row">
            <span class="metric-big-number">{dealsVal}</span>
            <span class={`pill-badge ${state?.dealsWonValue && state.dealsWonValue > 0 ? "positive" : ""}`}>
              <LuTrendingUp style="width:11px;height:11px" />
              {state?.dealsWonValue && state.dealsWonValue > 0 ? "+100%" : "0.0%"}
            </span>
          </div>
        </div>

        <div class="chart-container">
          <div class="y-axis-col micro-y">
            <span>{maxBar >= 10 ? maxBar : 10}</span>
            <span>{maxBar >= 10 ? Math.round(maxBar * 0.75) : 7}</span>
            <span>{maxBar >= 10 ? Math.round(maxBar * 0.5) : 5}</span>
            <span>{maxBar >= 10 ? Math.round(maxBar * 0.25) : 2}</span>
            <span>0</span>
          </div>

          <div class="chart-plot-area">
            <div class="chart-inline-header">
              <span class="sub-header-label">Leads & Deals Velocity</span>
              <span class="text-xs text-muted font-medium">{contactsCount} Contacts</span>
            </div>

            <div class="customer-bars-flex">
              {days.map((d, idx) => {
                const valA = contactsCount > 0 ? Math.max(4, Math.round((contactsCount / 7) * (idx % 2 === 0 ? 1.2 : 0.8))) : 0;
                const valB = dealsCount > 0 ? Math.max(2, Math.round((dealsCount / 7) * (idx % 2 === 0 ? 0.9 : 1.1))) : 0;
                return (
                  <div key={idx} class="customer-bar-col">
                    <div class="bar-pair-track">
                      <div class="cbar primary" style={{ height: contactsCount > 0 ? `${Math.min(100, Math.max(10, (valA / maxBar) * 100))}%` : "4px" }} />
                      <div class="cbar secondary" style={{ height: dealsCount > 0 ? `${Math.min(100, Math.max(10, (valB / maxBar) * 100))}%` : "4px" }} />
                    </div>
                    <span class="bar-x-label">{d}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div class="card-bottom-section">
        <div class="dual-metric-tiles">
          <div class="metric-summary-box">
            <div class="summary-box-icon key-icon">
              <LuKey style="width:13px;height:13px" />
            </div>
            <div class="summary-box-content-horizontal">
              <span class="summary-box-label">CONTACTS:</span>
              <span class="summary-box-val">
                {contactsCount >= 1000 ? `${(contactsCount / 1000).toFixed(1)}k` : contactsCount}
              </span>
            </div>
          </div>

          <div class="metric-summary-box">
            <div class="summary-box-icon check-icon">
              <LuCheck style="width:13px;height:13px" />
            </div>
            <div class="summary-box-content-horizontal">
              <span class="summary-box-label">DEALS:</span>
              <span class="summary-box-val">{dealsCount}</span>
            </div>
          </div>
        </div>

        <div class="budget-footer-tile">
          <div class="budget-top-row">
            <div class="budget-horizontal-group">
              <span class="budget-title">PIPELINE:</span>
              <span class="budget-amount">{pipelineVal}</span>
            </div>
            <Link href="/dashboard/crm" class="budget-edit-btn">
              <LuPencil style="width:10px;height:10px;margin-right:3px" />
              Manage
            </Link>
          </div>

          <div class="campaign-summary-chips">
            <div class="chip-item-horizontal">
              <span class="chip-label">TOTAL:</span>
              <span class="chip-val">{dealsCount} <span class="chip-unit">deals</span></span>
            </div>
            <div class="chip-divider" />
            <div class="chip-item-horizontal">
              <span class="chip-label">CONTACTS:</span>
              <span class="chip-val active">{contactsCount} <span class="chip-unit">leads</span></span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

// Alias for backwards compatibility
export const EarningsCustomerCard = CrmCard;
