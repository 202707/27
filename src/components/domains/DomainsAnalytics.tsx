// src/components/domains/DomainsAnalytics.tsx
//
// WHAT:  Metric cards and portfolio analytics widget for the Domains dashboard.
//        Patterned after LinksAnalytics.tsx with identical spacing, typography,
//        and CSS variable tokens.
//
// HOW:   Accepts array of `DomainItem[]` and dynamically computes portfolio
//        health KPIs, expiry risk, auto-renew coverage, and registrar breakdown.
//
// RULES: Pure UI component. No server directives.

import { component$, useComputed$, useStylesScoped$, useSignal, $ } from "@builder.io/qwik";
import {
  LuGlobe,
  LuClock,
  LuAlertCircle,
  LuShieldAlert,
  LuServer,
  LuLayers,
} from "@qwikest/icons/lucide";
import type { DomainItem } from "~/lib/types";

export interface DomainsAnalyticsProps {
  domains: DomainItem[];
  showBreakdown?: boolean;
}

const STYLES = `
  .domains-stats-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 1rem;
    margin-bottom: 1.5rem;
    width: 100%;
    box-sizing: border-box;
  }
  @media (max-width: 1024px) {
    .domains-stats-grid { grid-template-columns: repeat(2, 1fr); }
  }
  @media (max-width: 768px) {
    .domains-stats-grid {
      display: flex !important;
      flex-direction: row !important;
      flex-wrap: nowrap !important;
      overflow-x: auto !important;
      scroll-snap-type: x mandatory !important;
      -webkit-overflow-scrolling: touch !important;
      gap: 0.75rem !important;
      padding: 0 0 0.25rem 0 !important;
      scrollbar-width: none !important;
      -ms-overflow-style: none !important;
      margin-bottom: 0.5rem !important;
      width: 100% !important;
      box-sizing: border-box !important;
    }
    .domains-stats-grid::-webkit-scrollbar {
      display: none !important;
    }
    .domains-stats-grid .stat-card {
      scroll-snap-align: start !important;
      scroll-snap-stop: always !important;
      width: 100% !important;
      min-width: 100% !important;
      max-width: 100% !important;
      flex: 0 0 100% !important;
      flex-shrink: 0 !important;
      box-sizing: border-box !important;
    }
  }

  .mobile-dots-indicator {
    display: none;
    justify-content: center;
    align-items: center;
    gap: 6px;
    margin-top: 0.25rem;
    margin-bottom: 1.25rem;
    width: 100%;
  }

  @media (max-width: 768px) {
    .mobile-dots-indicator {
      display: flex;
    }
  }

  .mobile-dot {
    width: 6px;
    height: 6px;
    border-radius: 9999px;
    background: var(--border-strong, #ccc);
    border: none;
    padding: 0;
    margin: 0;
    cursor: pointer;
    transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    outline: none;
  }

  .mobile-dot:hover {
    background: var(--text-secondary, #666);
  }

  .mobile-dot.active {
    width: 20px;
    background: var(--accent, #14161A);
  }
  .stat-card {
    background: var(--surface-2);
    padding: 1.125rem 1.25rem;
    border-radius: 0.75rem;
    border: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    justifyContent: space-between;
    transition: border-color 0.15s ease;
  }
  .stat-card:hover {
    border-color: var(--accent);
  }
  .stat-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.5rem;
  }
  .stat-card h3 {
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--text-secondary);
    margin: 0;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  .stat-value {
    font-size: 1.625rem;
    font-weight: 700;
    color: var(--text-primary);
    margin: 0 0 0.25rem 0;
    line-height: 1.2;
  }
  .stat-description {
    font-size: 0.75rem;
    color: var(--text-secondary);
    margin: 0;
  }
  .breakdown-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
    margin-bottom: 1.5rem;
  }
  @media (max-width: 768px) {
    .breakdown-row { grid-template-columns: 1fr; }
  }
  .breakdown-card {
    background: var(--surface-2);
    border-radius: 0.75rem;
    border: 1px solid var(--border);
    padding: 1.25rem;
  }
  .breakdown-title {
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--text-primary);
    margin: 0 0 0.875rem 0;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .breakdown-list {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .breakdown-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.8125rem;
    color: var(--text-secondary);
  }
  .breakdown-pill {
    padding: 0.125rem 0.5rem;
    background: var(--field-fill);
    border-radius: 9999px;
    font-weight: 600;
    color: var(--text-primary);
    font-size: 0.75rem;
    text-transform: capitalize;
  }
`;

export const DomainsAnalytics = component$<DomainsAnalyticsProps>((props) => {
  useStylesScoped$(STYLES);

  const gridRef = useSignal<HTMLDivElement>();
  const activeSlide = useSignal(0);

  const scrollToSlide = $((index: number) => {
    if (!gridRef.value) return;
    const cardWidth = gridRef.value.clientWidth;
    gridRef.value.scrollTo({
      left: index * cardWidth,
      behavior: "smooth",
    });
    activeSlide.value = index;
  });

  const metrics = useComputed$(() => {
    const total = props.domains.length;
    let expired = 0;
    let expiring = 0;
    let autoRenewOff = 0;

    const registrarsMap: Record<string, number> = {};
    const tldMap: Record<string, number> = {};

    for (const d of props.domains) {
      if (d.state === "expired") expired++;
      if (d.state === "expiring") expiring++;
      if (!d.auto_renew) autoRenewOff++;

      const regName = d.registrar_name || "Unassigned";
      registrarsMap[regName] = (registrarsMap[regName] || 0) + 1;

      const tld = d.tld ? `.${d.tld}` : ".other";
      tldMap[tld] = (tldMap[tld] || 0) + 1;
    }

    const topRegistrars = Object.entries(registrarsMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    const topTlds = Object.entries(tldMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    return { total, expired, expiring, autoRenewOff, topRegistrars, topTlds };
  });

  return (
    <>
      {/* ── 4 Primary KPI cards ── */}
      <div
        ref={gridRef}
        class="domains-stats-grid"
        onScroll$={(e, target) => {
          const scrollLeft = target.scrollLeft;
          const cardWidth = target.clientWidth || 1;
          const idx = Math.round(scrollLeft / cardWidth);
          if (activeSlide.value !== idx && idx >= 0 && idx < 4) {
            activeSlide.value = idx;
          }
        }}
      >
        <div class="stat-card">
          <div class="stat-header">
            <h3>Total Domains</h3>
            <LuGlobe style="width:1.125rem;height:1.125rem;color:var(--accent);" />
          </div>
          <div class="stat-value">{metrics.value.total}</div>
          <div class="stat-description">Managed in portfolio</div>
        </div>

        <div class="stat-card" style={metrics.value.expiring > 0 ? "border-color: #f59e0b;" : ""}>
          <div class="stat-header">
            <h3>Expiring ≤ 30 Days</h3>
            <LuClock style={`width:1.125rem;height:1.125rem;color:${metrics.value.expiring > 0 ? '#f59e0b' : 'var(--text-secondary)'};`} />
          </div>
          <div class="stat-value" style={metrics.value.expiring > 0 ? "color: #f59e0b;" : ""}>
            {metrics.value.expiring}
          </div>
          <div class="stat-description">Requires prompt attention</div>
        </div>

        <div class="stat-card" style={metrics.value.expired > 0 ? "border-color: #ef4444;" : ""}>
          <div class="stat-header">
            <h3>Expired</h3>
            <LuAlertCircle style={`width:1.125rem;height:1.125rem;color:${metrics.value.expired > 0 ? '#ef4444' : 'var(--text-secondary)'};`} />
          </div>
          <div class="stat-value" style={metrics.value.expired > 0 ? "color: #ef4444;" : ""}>
            {metrics.value.expired}
          </div>
          <div class="stat-description">Past registry expiration</div>
        </div>

        <div class="stat-card">
          <div class="stat-header">
            <h3>Auto-Renew Off</h3>
            <LuShieldAlert style="width:1.125rem;height:1.125rem;color:var(--text-secondary);" />
          </div>
          <div class="stat-value">{metrics.value.autoRenewOff}</div>
          <div class="stat-description">Manual renewal required</div>
        </div>
      </div>

      {/* Mobile Slide Indicator Dots (4 dots for dashboard) */}
      <div class="mobile-dots-indicator" role="tablist" aria-label="Domain metrics slides">
        {Array.from({ length: 4 }).map((_, i) => (
          <button
            key={i}
            type="button"
            class={`mobile-dot ${activeSlide.value === i ? "active" : ""}`}
            onClick$={() => scrollToSlide(i)}
            aria-label={`Go to slide ${i + 1}`}
            role="tab"
            aria-selected={activeSlide.value === i}
          />
        ))}
      </div>

      {/* ── Breakdown strip (only shown when showBreakdown is true) ── */}
      {props.showBreakdown && props.domains.length > 0 && (
        <div class="breakdown-row">
          <div class="breakdown-card">
            <h4 class="breakdown-title">
              <LuServer style="width:1rem;height:1rem;color:var(--accent);" />
              Registrar Distribution
            </h4>
            <div class="breakdown-list">
              {metrics.value.topRegistrars.map(([reg, count]) => (
                <div key={reg} class="breakdown-item">
                  <span>{reg}</span>
                  <span class="breakdown-pill">{count}</span>
                </div>
              ))}
            </div>
          </div>

          <div class="breakdown-card">
            <h4 class="breakdown-title">
              <LuLayers style="width:1rem;height:1rem;color:var(--accent);" />
              Top TLD Extensions
            </h4>
            <div class="breakdown-list">
              {metrics.value.topTlds.map(([tld, count]) => (
                <div key={tld} class="breakdown-item">
                  <span style="font-family: monospace; font-weight: 500;">{tld}</span>
                  <span class="breakdown-pill">{count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
});
