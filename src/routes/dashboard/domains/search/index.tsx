// src/routes/dashboard/domains/search/index.tsx
//
// WHAT:  Domain Availability & TLD Price Comparison tab.
//        Part of the Domains application (/dashboard/domains/search/).
//        Displays candidate generation across multiple TLDs, real-time availability checks,
//        live Cloudflare wholesale pricing, and Central DB registrar comparisons with affiliate links.

import {
  $,
  component$,
  useSignal,
  useStylesScoped$,
} from "@builder.io/qwik";
import { useNavigate } from "@builder.io/qwik-city";
import {
  LuSearch,
  LuPlus,
  LuCheck,
  LuAlertTriangle,
  LuShoppingBag,
} from "@qwikest/icons/lucide";
import { triggerHaptic } from "~/lib/haptics";
import {
  domainsCheckAvailability,
  domainsRegistrarOptions,
  domainsOpenUrl,
  domainsAdd,
} from "~/lib/ipc";
import type {
  DomainAvailability,
  RegistrarOption,
} from "~/lib/types";
import styles from "../domains.css?inline";

const POPULAR_TLDS = [
  "com", "net", "org", "io", "ai", "co", "in", "app", "dev", "me"
];

export default component$(() => {
  useStylesScoped$(styles);
  const nav = useNavigate();

  // ── Search State ─────────────────────────────────────────────────────────────
  const searchInput = useSignal("");
  const selectedTlds = useSignal<string[]>(["com", "net", "org", "io", "ai", "in"]);
  const searchChecking = useSignal(false);
  const searchResults = useSignal<DomainAvailability[]>([]);
  const registrarOptionsMap = useSignal<Record<string, RegistrarOption[]>>({});
  const searchError = useSignal<string | null>(null);

  // ── Handle Availability Search ───────────────────────────────────────────────
  const handleCheckAvailability$ = $(async () => {
    const query = searchInput.value.trim().toLowerCase();
    searchError.value = null;

    if (!query) {
      searchError.value = "Please enter a domain name or brand keyword to search.";
      triggerHaptic("error");
      return;
    }

    // Generate candidates
    const candidates: string[] = [];
    if (query.includes(".")) {
      candidates.push(query);
    } else {
      for (const tld of selectedTlds.value) {
        candidates.push(`${query}.${tld}`);
      }
    }

    searchChecking.value = true;
    try {
      const results = await domainsCheckAvailability(candidates);
      searchResults.value = results;
      triggerHaptic("success");

      // For available domains, pre-fetch Central DB registrar options in background
      for (const r of results) {
        if (r.status === "available" && !registrarOptionsMap.value[r.tld]) {
          domainsRegistrarOptions(r.tld)
            .then((opts) => {
              registrarOptionsMap.value = {
                ...registrarOptionsMap.value,
                [r.tld]: opts,
              };
            })
            .catch(() => {});
        }
      }
    } catch (e: any) {
      searchError.value = String(e?.message || e || "Availability check failed.");
      triggerHaptic("error");
    } finally {
      searchChecking.value = false;
    }
  });

  // ── Quick Add to My Domains Tracking ──────────────────────────────────────────
  const handleAddFromSearch$ = $(async (avail: DomainAvailability) => {
    try {
      await domainsAdd(avail.domain);
      triggerHaptic("success");
      await nav("/dashboard/domains/");
    } catch (e) {
      console.error("Failed to add domain from search:", e);
      triggerHaptic("error");
    }
  });

  return (
    <div class="domains-page">
      <div class="search-hero-card">
        <h2 style="font-size:1.125rem;font-weight:700;color:var(--text-primary);margin:0 0 0.5rem 0;">
          Search Domain Availability & Compare Registrar Prices
        </h2>
        <p style="font-size:0.8125rem;color:var(--text-secondary);margin:0 0 1.25rem 0;">
          Check real-time domain availability via RDAP and Cloudflare Registrar API, compare renewal costs across top registrars, and track acquisitions.
        </p>

        <form
          preventdefault:submit
          onSubmit$={handleCheckAvailability$}
          class="search-input-wrap"
        >
          <input
            type="text"
            class="search-large-input"
            placeholder="Search domain or brand keyword (e.g. acme, mybrand.com)..."
            value={searchInput.value}
            onInput$={(e) => { searchInput.value = (e.target as HTMLInputElement).value; }}
          />
          <button
            type="submit"
            class="btn-primary"
            style="height:auto;padding:0 1.25rem;font-size:0.875rem;"
            disabled={searchChecking.value}
          >
            <LuSearch style="width:1rem;height:1rem;" />
            {searchChecking.value ? "Checking…" : "Search"}
          </button>
        </form>

        {/* TLD Selectors */}
        <div>
          <div style="font-size:0.75rem;font-weight:600;color:var(--text-secondary);margin-bottom:0.5rem;text-transform:uppercase;letter-spacing:0.05em;">
            TLDs to check:
          </div>
          <div class="tld-chips">
            {POPULAR_TLDS.map((tld) => {
              const isSelected = selectedTlds.value.includes(tld);
              return (
                <button
                  key={tld}
                  type="button"
                  class={`tld-chip ${isSelected ? "selected" : ""}`}
                  onClick$={() => {
                    if (isSelected) {
                      if (selectedTlds.value.length > 1) {
                        selectedTlds.value = selectedTlds.value.filter((t) => t !== tld);
                      }
                    } else {
                      selectedTlds.value = [...selectedTlds.value, tld];
                    }
                    triggerHaptic("selection");
                  }}
                >
                  .{tld}
                </button>
              );
            })}
          </div>
        </div>

        {searchError.value && (
          <div style="margin-top:0.75rem;color:var(--error, #ef4444);font-size:0.8125rem;">
            {searchError.value}
          </div>
        )}
      </div>

      {/* Results Grid */}
      {searchResults.value.length > 0 && (
        <div class="results-grid">
          {searchResults.value.map((res) => {
            const isAvail = res.status === "available";
            const isTaken = res.status === "taken";
            const regOpts = registrarOptionsMap.value[res.tld] || [];

            return (
              <div key={res.domain} class="result-card">
                <div class="result-header">
                  <div>
                    <div class="result-domain-title">{res.domain}</div>
                    <span style="font-size:0.75rem;color:var(--text-secondary);">
                      Source: {res.source === "cloudflare" ? "Cloudflare Registrar API" : "RDAP Directory"}
                    </span>
                  </div>

                  <div style="display:flex;align-items:center;gap:0.5rem;">
                    {isAvail ? (
                      <span class="badge badge-active" style="font-size:0.8125rem;padding:0.25rem 0.625rem;">
                        <LuCheck style="width:0.875rem;height:0.875rem;" />
                        Available
                      </span>
                    ) : isTaken ? (
                      <span class="badge badge-expired" style="font-size:0.8125rem;padding:0.25rem 0.625rem;">
                        Taken
                      </span>
                    ) : (
                      <span class="badge badge-expiring" style="font-size:0.8125rem;padding:0.25rem 0.625rem;">
                        <LuAlertTriangle style="width:0.875rem;height:0.875rem;" />
                        {res.reason || "Can't confirm"}
                      </span>
                    )}

                    {/* Add to portfolio button */}
                    <button
                      class="btn-secondary"
                      style="height:1.875rem;font-size:0.75rem;"
                      onClick$={() => handleAddFromSearch$(res)}
                      title="Add this domain to My Domains tracking"
                    >
                      <LuPlus style="width:0.75rem;height:0.75rem;" />
                      Track Domain
                    </button>
                  </div>
                </div>

                {/* Live Cloudflare pricing if returned by API */}
                {isAvail && res.price_register && (
                  <div style="font-size:0.8125rem;color:var(--text-primary);padding:0.5rem 0.75rem;background:rgba(34,197,94,0.06);border-radius:0.375rem;display:flex;justify-content:space-between;align-items:center;">
                    <span>
                      Cloudflare At-Cost Registration: <strong>${(res.price_register / 100).toFixed(2)}</strong> / yr
                    </span>
                    {res.price_renew && (
                      <span style="color:var(--text-secondary);font-size:0.75rem;">
                        Renews at ${(res.price_renew / 100).toFixed(2)} / yr
                      </span>
                    )}
                  </div>
                )}

                {/* Registrar options with affiliate acquisition links */}
                {isAvail && regOpts.length > 0 && (
                  <div>
                    <div style="font-size:0.75rem;font-weight:600;color:var(--text-secondary);text-transform:uppercase;margin-bottom:0.5rem;">
                      Registrar Options & Registration Links:
                    </div>
                    <div class="registrar-options-list">
                      {regOpts.map((opt) => {
                        const regPriceStr = opt.register_price
                          ? `$${(opt.register_price / 100).toFixed(2)}`
                          : "Check site";
                        const linkTarget = opt.affiliate_url
                          ? opt.affiliate_url.replace("{domain}", res.domain)
                          : opt.renew_url?.replace("{domain}", res.domain);

                        return (
                          <div key={opt.registrar_id} class="reg-option-card">
                            <div>
                              <div style="display:flex;justify-content:space-between;align-items:center;">
                                <span style="font-weight:600;font-size:0.875rem;color:var(--text-primary);">
                                  {opt.name}
                                </span>
                                <span class="affiliate-badge">Affiliate link</span>
                              </div>
                              <div style="font-size:0.8125rem;color:var(--text-secondary);margin-top:0.25rem;">
                                Registration: <strong style="color:var(--text-primary);">{regPriceStr}</strong>
                              </div>
                            </div>

                            <button
                              class="btn-primary"
                              style="height:1.875rem;font-size:0.75rem;width:100%;justify-content:center;"
                              onClick$={() => {
                                if (linkTarget) {
                                  domainsOpenUrl(linkTarget);
                                  triggerHaptic("selection");
                                }
                              }}
                            >
                              <LuShoppingBag style="width:0.75rem;height:0.75rem;" />
                              Register at {opt.name}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});
