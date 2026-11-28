// src/routes/dashboard/domains/analytics/index.tsx
//
// WHAT:  Domain Portfolio Analytics & Registrar Intelligence workspace.
//        Features:
//          - High-level portfolio health KPIs (total, expiring <=30d, expired, auto-renew off)
//          - Comprehensive Registrar Distribution breakdown with progress bars & counts
//          - Top TLD Extensions breakdown with distribution bars & counts
//          - Renewal cost & annual budget estimation
//          - Expiration timeline & risk distribution
//
// RULES: Pure Qwik SSG: no routeLoader$, no server$, invoke() IPC only.

import {
  $,
  component$,
  useComputed$,
  useSignal,
  useStylesScoped$,
  useVisibleTask$,
} from "@builder.io/qwik";
import { Link } from "@builder.io/qwik-city";
import {
  LuGlobe,
  LuClock,
  LuAlertCircle,
  LuShieldAlert,
  LuServer,
  LuLayers,
  LuCreditCard,
  LuShieldCheck,
  LuArrowUpRight,
  LuRefreshCw,
} from "@qwikest/icons/lucide";
import { useAppContext } from "~/lib/app-context";
import { getRegistrarLogoUrl } from "~/lib/domains";
import { domainsList } from "~/lib/ipc";
import type { DomainItem } from "~/lib/types";

const STYLES = `
  .analytics-container {
    padding: 0;
    margin: 0;
    width: 100%;
    display: flex;
    flex-direction: column;
    min-width: 0;
    box-sizing: border-box;
  }

  .analytics-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1.5rem;
    flex-wrap: wrap;
    gap: 1rem;
  }

  .analytics-header h2 {
    font-size: 1.25rem;
    font-weight: 700;
    color: var(--text-primary);
    margin: 0;
  }

  .analytics-header p {
    font-size: 0.8125rem;
    color: var(--text-secondary);
    margin: 0.25rem 0 0 0;
  }

  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 1rem;
    margin-bottom: 1.5rem;
    width: 100%;
    box-sizing: border-box;
  }
  @media (max-width: 1024px) {
    .kpi-grid { grid-template-columns: repeat(2, 1fr); }
  }
  @media (max-width: 768px) {
    .kpi-grid {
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
      margin-bottom: 1.25rem !important;
      width: 100% !important;
      box-sizing: border-box !important;
    }
    .kpi-grid::-webkit-scrollbar {
      display: none !important;
    }
    .kpi-grid .stat-card {
      scroll-snap-align: start !important;
      scroll-snap-stop: always !important;
      width: 80% !important;
      min-width: 220px !important;
      flex: 0 0 80% !important;
      flex-shrink: 0 !important;
      box-sizing: border-box !important;
    }
  }

  .stat-card {
    background: var(--surface-2);
    padding: 1.25rem;
    border-radius: 0.75rem;
    border: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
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
    font-size: 1.75rem;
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

  .grid-two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1.25rem;
    margin-bottom: 1.5rem;
  }
  @media (max-width: 840px) {
    .grid-two { grid-template-columns: 1fr; }
  }

  .card-box {
    background: var(--surface-2);
    border-radius: 0.75rem;
    border: 1px solid var(--border);
    padding: 1.25rem 1.5rem;
  }

  .card-title {
    font-size: 0.875rem;
    font-weight: 600;
    color: var(--text-primary);
    margin: 0 0 1rem 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .card-title-left {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .distribution-list {
    display: flex;
    flex-direction: column;
    gap: 0.875rem;
  }

  .distribution-row {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
  }

  .distribution-info {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.8125rem;
  }

  .distribution-name {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    color: var(--text-primary);
    font-weight: 500;
  }

  .distribution-meta {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    color: var(--text-secondary);
    font-size: 0.75rem;
  }

  .progress-bg {
    width: 100%;
    height: 6px;
    background: var(--surface-3);
    border-radius: 3px;
    overflow: hidden;
  }

  .progress-fill {
    height: 100%;
    background: var(--accent);
    border-radius: 3px;
    transition: width 0.3s ease;
  }

  .progress-fill-alt {
    background: #3b82f6;
  }

  .badge-pill {
    padding: 0.125rem 0.5rem;
    background: var(--field-fill);
    border-radius: 9999px;
    font-weight: 600;
    color: var(--text-primary);
    font-size: 0.75rem;
    border: 1px solid var(--border);
    text-transform: capitalize;
  }

  .empty-box {
    text-align: center;
    padding: 4rem 1.5rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    color: var(--text-secondary);
  }

  .empty-box h3 {
    color: var(--text-primary);
    font-size: 1rem;
    margin: 1rem 0 0.5rem 0;
  }

  .btn-link {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    padding: 0.5rem 1rem;
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    border-radius: 0.5rem;
    font-size: 0.8125rem;
    font-weight: 600;
    text-decoration: none;
    margin-top: 1rem;
  }
`;

export default component$(() => {
  useStylesScoped$(STYLES);
  const appCtx = useAppContext();

  const domains = useSignal<DomainItem[]>([]);
  const loading = useSignal(true);

  // Load domain portfolio
  const loadDomains$ = $(async () => {
    loading.value = true;
    try {
      domains.value = await domainsList();
    } catch (e) {
      console.error("[domains-analytics] failed to load:", e);
    } finally {
      loading.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const profileId = track(() => appCtx.activeProfileId.value);
    if (!profileId) return;
    await loadDomains$();
  });

  // Computed metrics
  const metrics = useComputed$(() => {
    const total = domains.value.length;
    let expired = 0;
    let expiring = 0; // <=30d
    let warning = 0; // 31-90d
    let healthy = 0; // >90d
    let autoRenewOn = 0;
    let autoRenewOff = 0;
    let cloudflareCount = 0;
    let manualCount = 0;
    let totalAnnualCents = 0;
    let pricedCount = 0;

    const registrarsMap: Record<string, { count: number; logo?: string; url?: string }> = {};
    const tldMap: Record<string, number> = {};

    const nowSec = Math.floor(Date.now() / 1000);
    const thirtyDaysSec = 30 * 86400;
    const ninetyDaysSec = 90 * 86400;

    for (const d of domains.value) {
      if (d.source === "cloudflare") cloudflareCount++;
      else manualCount++;

      if (d.auto_renew) autoRenewOn++;
      else autoRenewOff++;

      if (d.renew_price) {
        totalAnnualCents += d.renew_price;
        pricedCount++;
      }

      // Expiration health
      if (d.expires_at) {
        const diff = d.expires_at - nowSec;
        if (diff <= 0) expired++;
        else if (diff <= thirtyDaysSec) expiring++;
        else if (diff <= ninetyDaysSec) warning++;
        else healthy++;
      } else {
        healthy++;
      }

      // Registrar distribution
      const regName = d.registrar_name?.trim() || "Unassigned";
      if (!registrarsMap[regName]) {
        registrarsMap[regName] = {
          count: 0,
          logo: getRegistrarLogoUrl(regName, d.registrar_url) || undefined,
          url: d.registrar_url || undefined,
        };
      }
      registrarsMap[regName].count += 1;

      // TLD distribution
      const tld = d.tld ? `.${d.tld.toLowerCase()}` : ".other";
      tldMap[tld] = (tldMap[tld] || 0) + 1;
    }

    const registrarsList = Object.entries(registrarsMap)
      .map(([name, data]) => ({
        name,
        count: data.count,
        percent: total > 0 ? Math.round((data.count / total) * 100) : 0,
        logo: data.logo,
        url: data.url,
      }))
      .sort((a, b) => b.count - a.count);

    const tldsList = Object.entries(tldMap)
      .map(([tld, count]) => ({
        tld,
        count,
        percent: total > 0 ? Math.round((count / total) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    return {
      total,
      expired,
      expiring,
      warning,
      healthy,
      autoRenewOn,
      autoRenewOff,
      cloudflareCount,
      manualCount,
      totalAnnualCents,
      pricedCount,
      registrarsList,
      tldsList,
    };
  });

  return (
    <div class="analytics-container">
      <div class="analytics-header">
        <div>
          <h2>Domain Portfolio Analytics</h2>
          <p>Registrar distribution, TLD extensions, renewal health, and cost analysis</p>
        </div>
        <button
          type="button"
          onClick$={loadDomains$}
          style="padding: 0.375rem 0.75rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; cursor: pointer; display: flex; align-items: center; gap: 0.375rem; color: var(--text-primary); font-size: 0.8125rem;"
          title="Refresh metrics"
        >
          <LuRefreshCw style={`width: 0.875rem; height: 0.875rem; ${loading.value ? 'animation: spin 1s linear infinite;' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {loading.value ? (
        <div class="empty-box">
          <p>Loading domain intelligence & metrics…</p>
        </div>
      ) : metrics.value.total === 0 ? (
        <div class="empty-box">
          <LuGlobe style="width: 2.5rem; height: 2.5rem; margin: 0 auto; color: var(--text-secondary); opacity: 0.4;" />
          <h3>No domains found</h3>
          <p>Add domains to your portfolio to view registrar distribution and renewal analytics.</p>
          <Link href="/dashboard/domains/" class="btn-link">
            Go to My Domains <LuArrowUpRight style="width: 0.875rem; height: 0.875rem;" />
          </Link>
        </div>
      ) : (
        <>
          {/* ── 4 Primary KPI cards ── */}
          <div class="kpi-grid">
            <div class="stat-card">
              <div class="stat-header">
                <h3>Total Domains</h3>
                <LuGlobe style="width: 1.125rem; height: 1.125rem; color: var(--accent);" />
              </div>
              <div class="stat-value">{metrics.value.total}</div>
              <div class="stat-description">
                {metrics.value.cloudflareCount} Cloudflare • {metrics.value.manualCount} Manual
              </div>
            </div>

            <div class="stat-card" style={metrics.value.expiring > 0 ? "border-color: #f59e0b;" : ""}>
              <div class="stat-header">
                <h3>Expiring ≤ 30 Days</h3>
                <LuClock style={`width: 1.125rem; height: 1.125rem; color: ${metrics.value.expiring > 0 ? '#f59e0b' : 'var(--text-secondary)'};`} />
              </div>
              <div class="stat-value" style={metrics.value.expiring > 0 ? "color: #f59e0b;" : ""}>
                {metrics.value.expiring}
              </div>
              <div class="stat-description">Requires immediate renewal</div>
            </div>

            <div class="stat-card" style={metrics.value.expired > 0 ? "border-color: #ef4444;" : ""}>
              <div class="stat-header">
                <h3>Expired</h3>
                <LuAlertCircle style={`width: 1.125rem; height: 1.125rem; color: ${metrics.value.expired > 0 ? '#ef4444' : 'var(--text-secondary)'};`} />
              </div>
              <div class="stat-value" style={metrics.value.expired > 0 ? "color: #ef4444;" : ""}>
                {metrics.value.expired}
              </div>
              <div class="stat-description">Past registry expiration</div>
            </div>

            <div class="stat-card">
              <div class="stat-header">
                <h3>Auto-Renew Off</h3>
                <LuShieldAlert style="width: 1.125rem; height: 1.125rem; color: var(--text-secondary);" />
              </div>
              <div class="stat-value">{metrics.value.autoRenewOff}</div>
              <div class="stat-description">
                {metrics.value.autoRenewOn} protected with auto-renew
              </div>
            </div>
          </div>

          {/* ── Two Column: Registrar Distribution & Top TLD Extensions ── */}
          <div class="grid-two">
            {/* Card 1: Registrar Distribution */}
            <div class="card-box">
              <div class="card-title">
                <div class="card-title-left">
                  <LuServer style="width: 1rem; height: 1rem; color: var(--accent);" />
                  <span>Registrar Distribution</span>
                </div>
                <span class="badge-pill">{metrics.value.registrarsList.length} registrars</span>
              </div>

              <div class="distribution-list">
                {metrics.value.registrarsList.map((reg) => (
                  <div key={reg.name} class="distribution-row">
                    <div class="distribution-info">
                      <div class="distribution-name">
                        {reg.logo && (
                          <img
                            src={reg.logo}
                            alt=""
                            width="16"
                            height="16"
                            style="border-radius:3px;object-fit:contain;background:var(--surface-1);flex-shrink:0;"
                            onError$={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                          />
                        )}
                        <span>{reg.name}</span>
                      </div>
                      <div class="distribution-meta">
                        <span>{reg.percent}%</span>
                        <span class="badge-pill">{reg.count}</span>
                      </div>
                    </div>
                    <div class="progress-bg">
                      <div
                        class="progress-fill"
                        style={`width: ${reg.percent}%;`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Card 2: Top TLD Extensions */}
            <div class="card-box">
              <div class="card-title">
                <div class="card-title-left">
                  <LuLayers style="width: 1rem; height: 1rem; color: #3b82f6;" />
                  <span>Top TLD Extensions</span>
                </div>
                <span class="badge-pill">{metrics.value.tldsList.length} extensions</span>
              </div>

              <div class="distribution-list">
                {metrics.value.tldsList.map((tld) => (
                  <div key={tld.tld} class="distribution-row">
                    <div class="distribution-info">
                      <div class="distribution-name">
                        <span style="font-family: monospace; font-weight: 600; color: var(--text-primary);">
                          {tld.tld}
                        </span>
                      </div>
                      <div class="distribution-meta">
                        <span>{tld.percent}%</span>
                        <span class="badge-pill">{tld.count}</span>
                      </div>
                    </div>
                    <div class="progress-bg">
                      <div
                        class="progress-fill progress-fill-alt"
                        style={`width: ${tld.percent}%;`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ── Portfolio Health & Financial Forecast ── */}
          <div class="grid-two">
            {/* Expiration Health Timeline */}
            <div class="card-box">
              <div class="card-title">
                <div class="card-title-left">
                  <LuShieldCheck style="width: 1rem; height: 1rem; color: #22c55e;" />
                  <span>Renewal Health Timeline</span>
                </div>
              </div>

              <div style="display: flex; flex-direction: column; gap: 0.75rem;">
                <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.8125rem;">
                  <span style="color: var(--text-secondary); display: flex; align-items: center; gap: 0.375rem;">
                    <span style="width: 8px; height: 8px; border-radius: 50%; background: #22c55e;" />
                    Healthy (&gt; 90 days)
                  </span>
                  <span style="font-weight: 600; color: var(--text-primary);">{metrics.value.healthy} domains</span>
                </div>

                <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.8125rem;">
                  <span style="color: var(--text-secondary); display: flex; align-items: center; gap: 0.375rem;">
                    <span style="width: 8px; height: 8px; border-radius: 50%; background: #f59e0b;" />
                    Warning (31 – 90 days)
                  </span>
                  <span style="font-weight: 600; color: var(--text-primary);">{metrics.value.warning} domains</span>
                </div>

                <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.8125rem;">
                  <span style="color: var(--text-secondary); display: flex; align-items: center; gap: 0.375rem;">
                    <span style="width: 8px; height: 8px; border-radius: 50%; background: #ea580c;" />
                    Critical (&le; 30 days)
                  </span>
                  <span style="font-weight: 600; color: #ea580c;">{metrics.value.expiring} domains</span>
                </div>

                <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.8125rem;">
                  <span style="color: var(--text-secondary); display: flex; align-items: center; gap: 0.375rem;">
                    <span style="width: 8px; height: 8px; border-radius: 50%; background: #ef4444;" />
                    Expired
                  </span>
                  <span style="font-weight: 600; color: #ef4444;">{metrics.value.expired} domains</span>
                </div>
              </div>
            </div>

            {/* Renewal Cost Forecast */}
            <div class="card-box">
              <div class="card-title">
                <div class="card-title-left">
                  <LuCreditCard style="width: 1rem; height: 1rem; color: var(--accent);" />
                  <span>Renewal Cost Forecast</span>
                </div>
                {metrics.value.pricedCount > 0 && (
                  <span class="badge-pill">{metrics.value.pricedCount} priced</span>
                )}
              </div>

              <div style="display: flex; flex-direction: column; gap: 0.75rem;">
                <div style="font-size: 1.5rem; font-weight: 700; color: var(--text-primary);">
                  ${(metrics.value.totalAnnualCents / 100).toFixed(2)}
                  <span style="font-size: 0.75rem; color: var(--text-secondary); font-weight: 400; margin-left: 0.375rem;">
                    est. annual renewal spend
                  </span>
                </div>

                <div style="font-size: 0.8125rem; color: var(--text-secondary); line-height: 1.5;">
                  Based on registrar pricing snapshot from Central DB and RDAP records across tracked portfolio domains.
                </div>

                <div style="display: flex; gap: 0.5rem; margin-top: 0.5rem;">
                  <div style="flex: 1; padding: 0.625rem; background: var(--surface-3); border-radius: 0.5rem; text-align: center;">
                    <div style="font-size: 0.6875rem; color: var(--text-secondary); text-transform: capitalize;">Cloudflare</div>
                    <div style="font-size: 0.9375rem; font-weight: 600; color: var(--text-primary); margin-top: 2px;">
                      {metrics.value.cloudflareCount}
                    </div>
                  </div>
                  <div style="flex: 1; padding: 0.625rem; background: var(--surface-3); border-radius: 0.5rem; text-align: center;">
                    <div style="font-size: 0.6875rem; color: var(--text-secondary); text-transform: capitalize;">Manual</div>
                    <div style="font-size: 0.9375rem; font-weight: 600; color: var(--text-primary); margin-top: 2px;">
                      {metrics.value.manualCount}
                    </div>
                  </div>
                  <div style="flex: 1; padding: 0.625rem; background: var(--surface-3); border-radius: 0.5rem; text-align: center;">
                    <div style="font-size: 0.6875rem; color: var(--text-secondary); text-transform: capitalize;">Auto-Renew</div>
                    <div style="font-size: 0.9375rem; font-weight: 600; color: #22c55e; margin-top: 2px;">
                      {metrics.value.autoRenewOn}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
});
