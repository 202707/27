// src/routes/dashboard/domains/index.tsx
//
// WHAT:  Domains Portfolio workspace ("My Domains").
//        Features:
//          - RDAP expiry tracking & portfolio metrics
//          - Authoritative Cloudflare auto-renew sync
//          - Synchronized toolbar with status dropdown, search box, sync button, and add button
//          - Responsive table and mobile cards view
//          - SlideOver drawer form (matching LinkModal.tsx)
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
import {
  LuGlobe,
  LuSearch,
  LuRefreshCw,
  LuPlus,
  LuExternalLink,
  LuClock,
  LuTrash2,
  LuPencil,
  LuLock,
  LuCloud,
} from "@qwikest/icons/lucide";
import { useAppContext } from "~/lib/app-context";
import { triggerHaptic } from "~/lib/haptics";
import { BRANDFETCH_CLIENT_ID, getRegistrarLogoUrl } from "~/lib/domains";
import cloudflareLogo from "~/assets/cloudflare.svg?url";
import {
  domainsList,
  domainsRefresh,
  domainsSyncCloudflare,
  domainsUpdate,
  domainsDelete,
  domainsOpenUrl,
} from "~/lib/ipc";
import type { DomainItem } from "~/lib/types";
import {
  beginSwrSync,
  getSwrData,
  getTabUiState,
  setSwrData,
  setTabUiState,
  subscribeSwrInvalidate,
} from "~/lib/app-swr-cache";
import { DomainModal } from "~/components/domains/DomainModal";
import { DomainsAnalytics } from "~/components/domains/DomainsAnalytics";
import styles from "./domains.css?inline";

const DOMAINS_SWR_KEY = "domains:list";
const DOMAINS_UI_KEY = "domains:ui";

export default component$(() => {
  useStylesScoped$(styles);
  const appCtx = useAppContext();
  const initPid = appCtx.activeProfileId.value;
  const cached = initPid ? getSwrData<DomainItem[]>(DOMAINS_SWR_KEY, initPid) : getSwrData<DomainItem[]>(DOMAINS_SWR_KEY);
  const savedUi = getTabUiState<{
    searchQuery: string;
    statusFilter: "all" | "expiring" | "expired" | "cloudflare" | "manual";
  }>(DOMAINS_UI_KEY, initPid);

  // ── Data State ───────────────────────────────────────────────────────────────
  const domains = useSignal<DomainItem[]>(cached || []);
  const loading = useSignal(!cached);
  const isSyncing = useSignal(false);
  const refreshingIds = useSignal<Record<string, boolean>>({});
  const syncBanner = useSignal<string | null>(null);

  // ── Filter & Search State (My Domains) ───────────────────────────────────────
  const searchQuery = useSignal(savedUi.searchQuery || "");
  const statusFilter = useSignal<"all" | "expiring" | "expired" | "cloudflare" | "manual">(savedUi.statusFilter || "all");

  // ── Modal State ──────────────────────────────────────────────────────────────
  const domainModalOpen = useSignal(false);
  const editingDomain = useSignal<DomainItem | null>(null);

  // ── Load Domains with Profile-Scoped SWR Cache ───────────────────────────────
  const loadDomains$ = $(async (force = false, showSpinner = true) => {
    const profileId = appCtx.activeProfileId.value;
    if (!profileId) return;

    const warm = getSwrData<DomainItem[]>(DOMAINS_SWR_KEY, profileId);
    if (!force && warm) {
      domains.value = warm;
      loading.value = false;
    } else if (showSpinner && domains.value.length === 0) {
      loading.value = true;
    }

    const endSync = warm || !showSpinner ? beginSwrSync(DOMAINS_SWR_KEY) : null;
    try {
      const list = await domainsList();
      domains.value = list;
      setSwrData<DomainItem[]>(DOMAINS_SWR_KEY, list, profileId);
    } catch (e) {
      console.error("[domains] load failed:", e);
    } finally {
      loading.value = false;
      endSync?.();
    }
  });

  // ── Lifecycle: Visible Task ──────────────────────────────────────────────────
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track, cleanup }) => {
    const profileId = track(() => appCtx.activeProfileId.value);
    if (!profileId) return;

    const unsub = subscribeSwrInvalidate(["domains"], () => {
      loadDomains$(true, false);
    });
    cleanup(() => {
      unsub();
      setTabUiState(DOMAINS_UI_KEY, {
        searchQuery: searchQuery.value,
        statusFilter: statusFilter.value,
      }, profileId);
    });

    await loadDomains$(false, !getSwrData<DomainItem[]>(DOMAINS_SWR_KEY, profileId));

    // Auto-sync check: if any domain is from Cloudflare or never synced in 6 hours
    const nowSec = Math.floor(Date.now() / 1000);
    const lastSynced = domains.value.reduce<number>((max, d) => Math.max(max, d.last_synced_at || 0), 0);
    const sixHours = 6 * 3600;

    if (lastSynced === 0 || nowSec - lastSynced > sixHours) {
      // Trigger background sync without blocking UI
      domainsSyncCloudflare()
        .then((res) => {
          if (res.total > 0) {
            loadDomains$(true);
          }
        })
        .catch(() => {
          // Cloudflare connection might not be configured, safe to ignore silent background auto-sync
        });
    }
  });

  // ── Handlers ─────────────────────────────────────────────────────────────────
  const handleSyncCloudflare$ = $(async () => {
    isSyncing.value = true;
    syncBanner.value = null;
    triggerHaptic("light");

    try {
      const result = await domainsSyncCloudflare();
      syncBanner.value =
        result.message || `Synced ${result.added} new, updated ${result.updated} domains from Cloudflare.`;
      triggerHaptic("success");
      await loadDomains$(true, false);
    } catch (e: any) {
      console.error("Cloudflare sync failed:", e);
      const msg = String(e?.message || e || "Cloudflare sync failed");
      syncBanner.value = msg.includes("No active Cloudflare connection") || msg.includes("No Cloudflare connection")
        ? "Cloudflare API token not configured. Go to Settings → Credentials to connect."
        : `Sync failed: ${msg}`;
      triggerHaptic("error");
    } finally {
      isSyncing.value = false;
    }
  });

  const handleRefreshRdap$ = $(async (id: string, e?: Event) => {
    if (e) e.stopPropagation();
    if (refreshingIds.value[id]) return;

    refreshingIds.value = { ...refreshingIds.value, [id]: true };
    try {
      triggerHaptic("light");
      await domainsRefresh(id);
      await loadDomains$(true, false);
      triggerHaptic("success");
    } catch (err: any) {
      console.error("RDAP refresh failed:", err);
      triggerHaptic("error");
    } finally {
      const next = { ...refreshingIds.value };
      delete next[id];
      refreshingIds.value = next;
    }
  });

  const handleToggleAutoRenew$ = $(async (domain: DomainItem, e?: Event) => {
    if (e) e.stopPropagation();

    if (domain.source === "cloudflare") {
      alert("Auto-renew is authoritative on Cloudflare. Please toggle in your Cloudflare dashboard.");
      triggerHaptic("error");
      return;
    }

    const nextVal = !domain.auto_renew;
    try {
      const updated = await domainsUpdate({
        id: domain.id,
        autoRenew: nextVal,
      });
      domains.value = domains.value.map((d) => (d.id === domain.id ? updated : d));
      if (appCtx.activeProfileId.value) {
        setSwrData<DomainItem[]>(DOMAINS_SWR_KEY, domains.value, appCtx.activeProfileId.value);
      }
      triggerHaptic("selection");
    } catch (err) {
      console.error("Failed to toggle auto_renew:", err);
      triggerHaptic("error");
    }
  });

  const handleDeleteDomain$ = $(async (id: string, e?: Event) => {
    if (e) e.stopPropagation();
    if (!confirm("Are you sure you want to stop tracking this domain?")) return;

    try {
      await domainsDelete(id);
      domains.value = domains.value.filter((d) => d.id !== id);
      if (appCtx.activeProfileId.value) {
        setSwrData<DomainItem[]>(DOMAINS_SWR_KEY, domains.value, appCtx.activeProfileId.value);
      }
      triggerHaptic("medium");
    } catch (err) {
      console.error("Failed to delete domain:", err);
      triggerHaptic("error");
    }
  });

  const handleOpenRenew$ = $(async (domain: DomainItem, e?: Event) => {
    if (e) e.stopPropagation();
    if (domain.registrar_url) {
      await domainsOpenUrl(domain.registrar_url);
      triggerHaptic("selection");
    } else {
      alert("No registrar renewal URL available for this domain.");
    }
  });

  const handleOpenWebsite$ = $(async (domainName: string, e?: Event) => {
    if (e) e.stopPropagation();
    const targetUrl = domainName.startsWith("http") ? domainName : `https://${domainName}`;
    await domainsOpenUrl(targetUrl);
    triggerHaptic("selection");
  });

  const handleRowClick$ = $((domain: DomainItem) => {
    editingDomain.value = domain;
    domainModalOpen.value = true;
    triggerHaptic("selection");
  });

  // ── Computed Filtered Domains ────────────────────────────────────────────────
  const filteredDomains = useComputed$(() => {
    const q = searchQuery.value.trim().toLowerCase();
    const filter = statusFilter.value;
    const nowSec = Math.floor(Date.now() / 1000);
    const thirtyDaysSec = 30 * 86400;

    return domains.value.filter((d) => {
      // Search matching: domain, registrar, notes
      if (q) {
        const matchDomain = d.domain.toLowerCase().includes(q);
        const matchRegistrar = (d.registrar_name || "").toLowerCase().includes(q);
        const matchNotes = (d.notes || "").toLowerCase().includes(q);
        if (!matchDomain && !matchRegistrar && !matchNotes) return false;
      }

      // Status filtering
      if (filter === "expiring") {
        if (!d.expires_at) return false;
        const diff = d.expires_at - nowSec;
        return diff > 0 && diff <= thirtyDaysSec;
      }

      if (filter === "expired") {
        if (!d.expires_at) return false;
        return d.expires_at <= nowSec;
      }

      if (filter === "cloudflare") return d.source === "cloudflare";
      if (filter === "manual") return d.source === "manual";

      return true;
    });
  });

  return (
    <div class="domains-page">
      {/* ── Sync status banner if active ── */}
      {syncBanner.value && (
        <div
          style={{
            margin: "0 0 1rem 0",
            padding: "0.625rem 1rem",
            background: "rgba(99, 102, 241, 0.08)",
            border: "1px solid rgba(99, 102, 241, 0.25)",
            borderRadius: "0.5rem",
            fontSize: "0.8125rem",
            color: "var(--text-primary)",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
          }}
        >
          <LuCloud style="width:1rem;height:1rem;color:var(--accent);flex-shrink:0;" />
          <span>{syncBanner.value}</span>
        </div>
      )}

      {/* Portfolio Metric Strip */}
      <DomainsAnalytics domains={domains.value} />

      {/* Toolbar: Left = Status dropdown + Count; Right = Search + Sync + Add */}
      <div class="domains-toolbar">
        <div class="toolbar-left">
          <select
            class="filter-select"
            value={statusFilter.value}
            onChange$={(e) => {
              statusFilter.value = (e.target as HTMLSelectElement).value as any;
              triggerHaptic("selection");
            }}
          >
            <option value="all">All Statuses</option>
            <option value="expiring">Expiring Soon (≤30d)</option>
            <option value="expired">Expired</option>
            <option value="cloudflare">Cloudflare Synced</option>
            <option value="manual">Manual Tracking</option>
          </select>

          <span class="item-count">
            {filteredDomains.value.length} of {domains.value.length} domains
          </span>
        </div>

        <div class="toolbar-right">
          <div style="position: relative; flex: 1; min-width: 220px; max-width: 400px;">
            <div style="position: absolute; left: 0.75rem; top: 50%; transform: translateY(-50%); color: var(--text-secondary); display: flex; align-items: center; justify-content: center; pointer-events: none;">
              <LuSearch style="width: 1rem; height: 1rem;" />
            </div>
            <input
              type="text"
              placeholder="Filter domain, registrar, notes…"
              value={searchQuery.value}
              onInput$={(e) => { searchQuery.value = (e.target as HTMLInputElement).value; }}
              style="width: 100%; padding: 0.5rem 1rem 0.5rem 2.25rem; background: var(--surface-1); border: 1px solid var(--divider, rgba(255, 255, 255, 0.1)); border-radius: 0.5rem; color: var(--text-primary); font-size: 0.875rem; height: 2.125rem; box-sizing: border-box;"
            />
          </div>

          <button
            class="btn-secondary"
            onClick$={handleSyncCloudflare$}
            disabled={isSyncing.value}
            title="Sync domains from Cloudflare"
          >
            <LuRefreshCw
              class={isSyncing.value ? "spin-icon" : ""}
              style="width: 0.875rem; height: 0.875rem; flex-shrink: 0;"
            />
            <span>{isSyncing.value ? "Syncing…" : "Sync"}</span>
            <img
              src={cloudflareLogo}
              alt="Cloudflare"
              width={18}
              height={9}
              style="width: 1.125rem; height: auto; display: block; flex-shrink: 0;"
            />
          </button>

          <button
            class="btn-primary"
            onClick$={() => {
              editingDomain.value = null;
              domainModalOpen.value = true;
              triggerHaptic("selection");
            }}
          >
            <LuPlus style="width: 0.875rem; height: 0.875rem;" />
            <span>Add Domain</span>
          </button>
        </div>
      </div>

      {/* Main Domains Section */}
      <div class="domains-card">
        {loading.value ? (
          <div style="padding:3rem 1.5rem;text-align:center;color:var(--text-secondary);font-size:0.875rem;">
            Loading domain portfolio…
          </div>
        ) : filteredDomains.value.length === 0 ? (
          <div class="empty-state">
            <LuGlobe style="width:2.5rem;height:2.5rem;margin:0 auto;color:var(--text-secondary);opacity:0.4;" />
            <h3>No domains match your filters</h3>
            <p>
              Add a domain manually to track its expiration dates via RDAP, or sync all domains automatically from your Cloudflare account.
            </p>
            <button
              class="btn-primary"
              style="margin:0 auto;"
              onClick$={() => {
                editingDomain.value = null;
                domainModalOpen.value = true;
                triggerHaptic("selection");
              }}
            >
              <LuPlus style="width:0.875rem;height:0.875rem;" />
              Add Your First Domain
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div class="table-scroll">
              <table class="domains-table">
                <thead>
                  <tr>
                    <th>Domain</th>
                    <th>Registrar</th>
                    <th>Auto-Renew</th>
                    <th>Expires</th>
                    <th>Source</th>
                    <th style="text-align:right;">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDomains.value.map((d) => {
                    const nowSec = Math.floor(Date.now() / 1000);
                    const daysLeft = d.expires_at ? Math.round((d.expires_at - nowSec) / 86400) : null;
                    const isExpiringSoon = daysLeft !== null && daysLeft <= 30 && daysLeft >= 0;
                    const isExpired = daysLeft !== null && daysLeft < 0;

                    const expiresDateFormatted = d.expires_at
                      ? new Date(d.expires_at * 1000).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })
                      : "Unknown";

                    const domainLogo =
                      d.logo_url || `https://cdn.brandfetch.io/${d.domain}/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
                    const regLogo = getRegistrarLogoUrl(d.registrar_name, d.registrar_url);
                    const isRowRefreshing = !!refreshingIds.value[d.id];

                    return (
                      <tr
                        key={d.id}
                        onClick$={() => handleRowClick$(d)}
                        style="cursor:pointer;"
                      >
                        <td>
                          <div class="domain-name-cell" style="display:flex;align-items:center;gap:0.625rem;">
                            <img
                              key={domainLogo}
                              src={domainLogo}
                              alt=""
                              width="22"
                              height="22"
                              style="border-radius:4px;object-fit:contain;background:var(--surface-2);border:1px solid var(--border);flex-shrink:0;"
                              onError$={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                            />
                            <div style="display:flex;flex-direction:column;gap:0.125rem;">
                              <div style="display:flex;align-items:center;gap:0.375rem;">
                                <span class="domain-name">{d.domain}</span>
                                <button
                                  type="button"
                                  class="inline-link-btn"
                                  onClick$={(e) => handleOpenWebsite$(d.domain, e)}
                                  title={`Open https://${d.domain} in browser`}
                                  aria-label={`Open https://${d.domain} in browser`}
                                >
                                  <LuExternalLink style="width:0.75rem;height:0.75rem;" />
                                </button>
                              </div>
                              <div style="display:flex;align-items:center;gap:0.375rem;font-size:0.6875rem;color:var(--text-secondary);">
                                {d.ip_address && (
                                  <span style="font-family:monospace;opacity:0.8;">{d.ip_address}</span>
                                )}
                                {d.ip_address && d.notes && <span>•</span>}
                                {d.notes && (
                                  <span class="domain-notes-peek" title={d.notes}>
                                    {d.notes}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td>
                          <div style="display:flex;align-items:center;gap:0.4rem;">
                            {regLogo && (
                              <img
                                src={regLogo}
                                alt=""
                                width="16"
                                height="16"
                                style="border-radius:3px;object-fit:contain;background:var(--surface-1);flex-shrink:0;"
                                onError$={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                              />
                            )}
                            <span style="color:var(--text-primary);font-weight:500;">
                              {d.registrar_name || "Unknown"}
                            </span>
                            {d.registrar_url && (
                              <button
                                type="button"
                                class="inline-link-btn"
                                onClick$={(e) => handleOpenRenew$(d, e)}
                                title={`Open ${d.registrar_name || "Registrar"} website`}
                              >
                                <LuExternalLink style="width:0.75rem;height:0.75rem;" />
                              </button>
                            )}
                          </div>
                        </td>

                        <td>
                          {d.source === "cloudflare" ? (
                            <span
                              class={`badge ${d.auto_renew ? "badge-active" : "badge-expired"}`}
                              title="Authoritative from Cloudflare Registrar API"
                            >
                              <LuLock style="width:0.75rem;height:0.75rem;" />
                              {d.auto_renew ? "On (Locked)" : "Off (Locked)"}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick$={(e) => handleToggleAutoRenew$(d, e)}
                              class={`badge ${d.auto_renew ? "badge-active" : "badge-expired"}`}
                              style="border:none;cursor:pointer;"
                              title="Click to toggle auto-renew state"
                            >
                              {d.auto_renew ? "On" : "Off"}
                            </button>
                          )}
                        </td>

                        <td>
                          <div style="display: flex; align-items: center; gap: 0.5rem; white-space: nowrap;">
                            <span style="color: var(--text-primary); font-size: 0.8125rem; font-weight: 500;">
                              {expiresDateFormatted}
                            </span>
                            {isExpired ? (
                              <span class="badge badge-expired">
                                Expired ({Math.abs(daysLeft!)}d ago)
                              </span>
                            ) : isExpiringSoon ? (
                              <span class="badge badge-expiring">
                                <LuClock style="width: 0.75rem; height: 0.75rem;" />
                                {daysLeft}d left
                              </span>
                            ) : daysLeft !== null ? (
                              <span style="font-size: 0.75rem; color: var(--text-secondary);">
                                (in {daysLeft} days)
                              </span>
                            ) : null}
                          </div>
                        </td>

                        <td>
                          {d.source === "cloudflare" ? (
                            <span class="badge badge-source-cf">
                              <LuCloud style="width:0.75rem;height:0.75rem;" />
                              Cloudflare
                            </span>
                          ) : (
                            <span class="badge badge-source">
                              Manual
                            </span>
                          )}
                        </td>

                        <td>
                          <div class="row-actions" onClick$={(e) => e.stopPropagation()}>
                            {/* Refresh RDAP */}
                            <button
                              type="button"
                              class="action-btn"
                              disabled={isRowRefreshing}
                              onClick$={(e) => handleRefreshRdap$(d.id, e)}
                              title="Refresh RDAP expiration & nameservers"
                            >
                              <LuRefreshCw
                                class={isRowRefreshing ? "spin-icon" : ""}
                                style="width: 1rem; height: 1rem;"
                              />
                            </button>

                            {/* Renew Button — opens plain registrar URL */}
                            {d.registrar_url && (
                              <button
                                type="button"
                                class="action-btn"
                                onClick$={(e) => handleOpenRenew$(d, e)}
                                title="Open registrar renewal page"
                              >
                                <LuExternalLink style="width: 1rem; height: 1rem;" />
                              </button>
                            )}

                            {/* Edit */}
                            <button
                              type="button"
                              class="action-btn"
                              onClick$={() => handleRowClick$(d)}
                              title="Edit domain notes & details"
                            >
                              <LuPencil style="width: 1rem; height: 1rem;" />
                            </button>

                            {/* Delete */}
                            <button
                              type="button"
                              class="action-btn danger"
                              onClick$={(e) => handleDeleteDomain$(d.id, e)}
                              title="Remove domain from tracking"
                            >
                              <LuTrash2 style="width: 1rem; height: 1rem;" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List View */}
            <div class="mobile-cards-grid">
              {filteredDomains.value.map((d) => {
                const nowSec = Math.floor(Date.now() / 1000);
                const daysLeft = d.expires_at ? Math.round((d.expires_at - nowSec) / 86400) : null;
                const isExpiringSoon = daysLeft !== null && daysLeft <= 30 && daysLeft >= 0;
                const isExpired = daysLeft !== null && daysLeft < 0;

                const expiresFormatted = d.expires_at
                  ? new Date(d.expires_at * 1000).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })
                  : "Unknown";

                const domainLogo =
                  d.logo_url || `https://cdn.brandfetch.io/${d.domain}/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
                const regLogo = getRegistrarLogoUrl(d.registrar_name, d.registrar_url);
                const isRowRefreshing = !!refreshingIds.value[d.id];

                return (
                  <div
                    key={d.id}
                    class="domain-mobile-card"
                    onClick$={() => handleRowClick$(d)}
                  >
                    <div style="display:flex;align-items:flex-start;gap:0.625rem;">
                      <img
                        key={domainLogo}
                        src={domainLogo}
                        alt=""
                        width="24"
                        height="24"
                        style="border-radius:4px;object-fit:contain;background:var(--surface-2);border:1px solid var(--border);flex-shrink:0;margin-top:2px;"
                        onError$={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                      />
                      <div style="flex:1;min-width:0;">
                        <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                          <div style="display:inline-flex;align-items:center;gap:0.3rem;">
                            <span style="font-weight:700;font-size:0.9375rem;color:var(--text-primary);">
                              {d.domain}
                            </span>
                            <button
                              type="button"
                              class="inline-link-btn"
                              onClick$={(e) => handleOpenWebsite$(d.domain, e)}
                              title={`Open https://${d.domain} in browser`}
                              aria-label={`Open https://${d.domain} in browser`}
                            >
                              <LuExternalLink style="width:0.75rem;height:0.75rem;" />
                            </button>
                          </div>
                          {d.source === "cloudflare" ? (
                            <span class="badge badge-source-cf">
                              <LuCloud style="width:0.75rem;height:0.75rem;" />
                              Cloudflare
                            </span>
                          ) : (
                            <span class="badge badge-source">
                              Manual
                            </span>
                          )}
                        </div>

                        <div style="display:flex;align-items:center;gap:0.375rem;font-size:0.75rem;color:var(--text-secondary);margin-top:0.25rem;">
                          {regLogo && (
                            <img
                              src={regLogo}
                              alt=""
                              width="14"
                              height="14"
                              style="border-radius:3px;object-fit:contain;background:var(--surface-1);flex-shrink:0;"
                              onError$={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                            />
                          )}
                          <span style="color:var(--text-secondary);font-weight:500;">
                            {d.registrar_name || "Unknown Registrar"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.8125rem;padding:0.375rem 0;border-top:1px solid var(--border);border-bottom:1px solid var(--border);">
                      <div>
                        <span style="color:var(--text-secondary);font-size:0.75rem;">Expires: </span>
                        <strong style="color:var(--text-primary);">{expiresFormatted}</strong>
                        {isExpired ? (
                          <span class="badge badge-expired" style="margin-left:0.375rem;">Expired</span>
                        ) : isExpiringSoon ? (
                          <span class="badge badge-expiring" style="margin-left:0.375rem;">{daysLeft}d left</span>
                        ) : null}
                      </div>

                      <div>
                        <span class={`badge ${d.auto_renew ? "badge-active" : "badge-expired"}`}>
                          Auto-renew: {d.auto_renew ? "On" : "Off"}
                        </span>
                      </div>
                    </div>

                    {d.notes && (
                      <div style="font-size:0.75rem;color:var(--text-secondary);background:var(--surface-1);padding:0.375rem 0.5rem;border-radius:0.25rem;">
                        {d.notes}
                      </div>
                    )}

                    <div
                      style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;margin-top:0.25rem;"
                    >
                      <span style="font-family:monospace;font-size:0.75rem;color:var(--text-secondary);opacity:0.85;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                        {d.ip_address || ""}
                      </span>

                      <div
                        style="display:flex;align-items:center;justify-content:flex-end;gap:0.5rem;flex-shrink:0;"
                        onClick$={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          class="action-btn"
                          disabled={isRowRefreshing}
                          onClick$={(e) => handleRefreshRdap$(d.id, e)}
                          title="Refresh"
                        >
                          <LuRefreshCw
                            class={isRowRefreshing ? "spin-icon" : ""}
                            style="width: 1rem; height: 1rem;"
                          />
                        </button>
                        {d.registrar_url && (
                          <button type="button" class="action-btn" onClick$={(e) => handleOpenRenew$(d, e)} title="Renew">
                            <LuExternalLink style="width: 1rem; height: 1rem;" />
                          </button>
                        )}
                        <button type="button" class="action-btn" onClick$={() => handleRowClick$(d)} title="Edit">
                          <LuPencil style="width: 1rem; height: 1rem;" />
                        </button>
                        <button type="button" class="action-btn danger" onClick$={(e) => handleDeleteDomain$(d.id, e)} title="Delete">
                          <LuTrash2 style="width: 1rem; height: 1rem;" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* ── SlideOver Form for Add / Edit ── */}
      <DomainModal
        open={domainModalOpen}
        editingDomain={editingDomain}
        onSaved$={$(async () => {
          await loadDomains$(true, false);
        })}
      />
    </div>
  );
});
