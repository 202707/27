// src/routes/dashboard/insights/index.tsx
//
// WHAT:  Comprehensive Analytics & Performance Insights page.
// HOW:   Imports all 10 telemetry cards directly from ~/components/insights.
//        Dynamically renders ONLY installed + default apps ordered by:
//          1. profile_apps.pinned (pinned apps)
//          2. profile_apps.installed (installed apps)
//          3. default apps (Website, CRM, Content, Agents)

import { component$, useSignal, useStyles$, useVisibleTask$, $ } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import {
  LuRotateCw,
  LuLayers,
  LuCheck,
  LuShoppingBag,
  LuGlobe,
  LuUsers,
  LuBookOpen,
  LuBot,
  LuLandmark,
  LuReceipt,
  LuMail,
  LuShare2,
  LuMessageSquare,
  LuSearch,
  LuX,
} from "@qwikest/icons/lucide";
import {
  ShopSalesCard,
  ShopOrdersCard,
  WebsiteTrafficCard,
  AccountsCard,
  TaxCard,
  CrmCard,
  ContentCard,
  AgentsCard,
  CommunityCard,
  SocialCard,
  LinkInBioCard,
  SubscribersCard,
  fetchGlobalAnalytics,
  createDefaultAnalyticsState,
  getCachedAnalyticsState,
  setCachedAnalyticsState,
  safeInvoke,
  type RealAnalyticsState,
  type AnalyticsTimeRange,
} from "~/components/insights";
import { MobileAppDock } from "~/components/MobileAppDock";
import { useAppContext } from "~/lib/app-context";
import styles from "./insights.css?inline";
import cardStyles from "~/components/insights/insights.css?inline";

interface InsightsSessionCacheData {
  analytics: RealAnalyticsState;
  pinned: string[];
  installed: string[];
}

const insightsSessionCache: { current: InsightsSessionCacheData | null } = { current: null };

export default component$(() => {
  useStyles$(styles);
  useStyles$(cardStyles);
  const ctx = useAppContext();
  const activeCategory = useSignal<string>("all");
  const selectedTimeRange = useSignal<AnalyticsTimeRange>("7d");
  const isRefreshing = useSignal(false);
  const refreshSuccess = useSignal(false);

  // Instant initialization from module in-memory session cache (matching crm/index.tsx pattern)
  const initialAnalytics = insightsSessionCache.current?.analytics || getCachedAnalyticsState() || createDefaultAnalyticsState(ctx?.installedApps?.value || []);
  const initialPinned = insightsSessionCache.current?.pinned || [];
  const initialInstalled = insightsSessionCache.current?.installed || ctx?.installedApps?.value || [];

  const analyticsState = useSignal<RealAnalyticsState>(initialAnalytics);
  const pinnedApps = useSignal<string[]>(initialPinned);
  const installedAppsList = useSignal<string[]>(initialInstalled);

  // Sync analytics data and profile_apps preferences in deferred background task post-mount
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ cleanup }) => {
    let isMounted = true;

    // Helper to fetch and apply fresh analytics to state & caches
    const syncFreshData = async () => {
      insightsSessionCache.current = null;
      const currentInstalled = ctx.installedApps.value || [];
      const [profileAppsData, freshData] = await Promise.all([
        safeInvoke<{ installed: string[]; pinned: string[] }>("get_profile_apps", undefined, { installed: currentInstalled, pinned: [] }, 1500),
        fetchGlobalAnalytics(currentInstalled, true),
      ]);
      const pinned = profileAppsData?.pinned || [];
      const inst = profileAppsData?.installed || currentInstalled;

      if (isMounted) {
        pinnedApps.value = pinned;
        installedAppsList.value = inst;
        analyticsState.value = freshData;
        refreshSuccess.value = true;
        setTimeout(() => {
          if (isMounted) refreshSuccess.value = false;
        }, 1500);
      }
      setCachedAnalyticsState(freshData);
      insightsSessionCache.current = {
        analytics: freshData,
        pinned,
        installed: inst,
      };
    };

    const handleSyncStart = () => {
      if (isMounted) isRefreshing.value = true;
    };

    const handleAnalyticsRefresh = async (e?: any) => {
      if (e?.detail?.source === "insights") return;
      if (isMounted) isRefreshing.value = true;
      try {
        if (typeof window !== "undefined") {
          localStorage.setItem("bk-insights-last-recompute", String(Date.now()));
        }
        await syncFreshData();
      } catch (err) {
        console.error("[insights] sync on analytics-refresh failed:", err);
      } finally {
        if (isMounted) {
          setTimeout(() => {
            if (isMounted) isRefreshing.value = false;
          }, 250);
        }
      }
    };

    window.addEventListener("analytics-sync-start", handleSyncStart);
    window.addEventListener("analytics-refresh", handleAnalyticsRefresh);

    cleanup(() => {
      isMounted = false;
      window.removeEventListener("analytics-sync-start", handleSyncStart);
      window.removeEventListener("analytics-refresh", handleAnalyticsRefresh);
    });

    // 1. Instant synchronous hydration if session cache or global cache already has populated data
    if (insightsSessionCache.current && insightsSessionCache.current.analytics.loaded) {
      analyticsState.value = insightsSessionCache.current.analytics;
      pinnedApps.value = insightsSessionCache.current.pinned;
      installedAppsList.value = insightsSessionCache.current.installed;
    } else {
      const globalCached = getCachedAnalyticsState();
      if (globalCached && globalCached.loaded) {
        analyticsState.value = globalCached;
        pinnedApps.value = initialPinned;
        installedAppsList.value = initialInstalled;
      }
    }

    // 2. Non-blocking deferred background fetch (after app startup / routing completes)
    const runDeferredFetch = async () => {
      try {
        const installed = ctx.installedApps.value || [];

        // 60-minute recomputation window: only recompute CTEs automatically on visit once every 60 minutes
        const RECOMPUTE_INTERVAL_MS = 60 * 60 * 1000; // 60 min
        const lastRecompute = typeof window !== "undefined"
          ? Number(localStorage.getItem("bk-insights-last-recompute") || 0)
          : 0;
        const now = Date.now();
        const shouldRecompute = (now - lastRecompute) >= RECOMPUTE_INTERVAL_MS;

        if (shouldRecompute) {
          if (isMounted) isRefreshing.value = true;
          if (typeof window !== "undefined") {
            localStorage.setItem("bk-insights-last-recompute", String(now));
          }

          // Force all active domain aggregation CTEs to recompute against latest transactions
          // Runs to completion on the Tauri runtime even if user navigates away
          await Promise.allSettled([
            safeInvoke("aggregate_analytics", { forceRefresh: true, force_refresh: true }, null, 5000),
            safeInvoke("aggregate_content_analytics", undefined, null, 5000),
            safeInvoke("aggregate_agent_analytics_cmd", undefined, null, 5000),
            safeInvoke("aggregate_crm_analytics", undefined, null, 5000),
            safeInvoke("shop_aggregate_billing_analytics", undefined, null, 5000),
            safeInvoke("fin_aggregate_accounts_analytics", undefined, null, 5000),
            safeInvoke("fin_aggregate_tax_analytics", undefined, null, 5000),
            safeInvoke("aggregate_community_analytics", undefined, null, 5000),
          ]);
        }

        const [profileAppsData, fresh] = await Promise.all([
          safeInvoke<{ installed: string[]; pinned: string[] }>("get_profile_apps", undefined, { installed, pinned: [] }, 1500),
          fetchGlobalAnalytics(installed, true),
        ]);

        const pinned = profileAppsData?.pinned || [];
        const inst = profileAppsData?.installed || installed;

        if (isMounted) {
          pinnedApps.value = pinned;
          installedAppsList.value = inst;
          analyticsState.value = fresh;
        }
        setCachedAnalyticsState(fresh);

        insightsSessionCache.current = {
          analytics: fresh,
          pinned,
          installed: inst,
        };

        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("analytics-refresh", { detail: { source: "insights" } }));
        }

        if (shouldRecompute && isMounted) {
          refreshSuccess.value = true;
          setTimeout(() => {
            if (isMounted) refreshSuccess.value = false;
          }, 2000);
        }
      } catch (err) {
        console.error("[insights] deferred fetch error:", err);
      } finally {
        if (isMounted) {
          setTimeout(() => {
            if (isMounted) isRefreshing.value = false;
          }, 300);
        }
      }
    };

    // Run when browser/webview is idle or 50ms after mount to ensure 0ms initial page load
    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      (window as any).requestIdleCallback(() => runDeferredFetch(), { timeout: 150 });
    } else {
      setTimeout(runDeferredFetch, 50);
    }
  });

  const handleRefresh = $(async () => {
    if (isRefreshing.value) return;
    isRefreshing.value = true;
    try {
      insightsSessionCache.current = null;
      const currentInstalled = ctx.installedApps.value || [];

      // Force all active domain aggregation CTEs to recompute against latest transactions
      await Promise.allSettled([
        safeInvoke("aggregate_analytics", { forceRefresh: true, force_refresh: true }, null, 5000),
        safeInvoke("aggregate_content_analytics", undefined, null, 5000),
        safeInvoke("aggregate_agent_analytics_cmd", undefined, null, 5000),
        safeInvoke("aggregate_crm_analytics", undefined, null, 5000),
        safeInvoke("shop_aggregate_billing_analytics", undefined, null, 5000),
        safeInvoke("fin_aggregate_accounts_analytics", undefined, null, 5000),
        safeInvoke("fin_aggregate_tax_analytics", undefined, null, 5000),
        safeInvoke("aggregate_community_analytics", undefined, null, 5000),
      ]);

      const [profileAppsData, freshData] = await Promise.all([
        safeInvoke<{ installed: string[]; pinned: string[] }>("get_profile_apps", undefined, { installed: currentInstalled, pinned: [] }, 1500),
        fetchGlobalAnalytics(currentInstalled, true),
      ]);
      const pinned = profileAppsData?.pinned || [];
      const inst = profileAppsData?.installed || currentInstalled;

      pinnedApps.value = pinned;
      installedAppsList.value = inst;
      analyticsState.value = freshData;
      setCachedAnalyticsState(freshData);

      insightsSessionCache.current = {
        analytics: freshData,
        pinned,
        installed: inst,
      };

      if (typeof window !== "undefined") {
        localStorage.setItem("bk-insights-last-recompute", String(Date.now()));
        window.dispatchEvent(new CustomEvent("analytics-refresh", { detail: { source: "insights" } }));
      }

      refreshSuccess.value = true;
      setTimeout(() => {
        refreshSuccess.value = false;
      }, 1500);
    } catch (e) {
      console.error("[insights] refresh failed:", e);
    } finally {
      setTimeout(() => {
        isRefreshing.value = false;
      }, 250);
    }
  });

  // Core default apps that are always present in the workspace
  const DEFAULT_CORE_APPS = ["website", "crm", "content", "agents", "subscribers"] as const;

  const expandAppToCards = (rawAppId: string): string[] => {
    const appId = rawAppId.toLowerCase().trim();
    if (appId === "shop" || appId === "store") return ["shop-sales", "shop-orders"];
    if (appId === "shop-sales") return ["shop-sales"];
    if (appId === "shop-orders" || appId === "ads" || appId === "spend" || appId === "orders") return ["shop-orders"];
    if (appId === "accounts" || appId === "finance" || appId === "payroll") return ["accounts"];
    if (appId === "tax") return ["tax"];
    if (appId === "links" || appId === "link-in-bio" || appId === "link_in_bio" || appId === "bio-links" || appId === "biolinks") return ["links"];
    if (appId === "website" || appId === "pages" || appId === "analytics" || appId === "gsc") return ["website"];
    if (appId === "crm" || appId === "contacts" || appId === "deals") return ["crm"];
    if (appId === "content" || appId === "blog" || appId === "docs" || appId === "notes" || appId === "directory") return ["content", "subscribers"];
    if (appId === "subscribers" || appId === "subscriber" || appId === "newsletter" || appId === "audience" || appId === "email") return ["subscribers"];
    if (appId === "agents" || appId === "chat" || appId === "chat-agent" || appId === "chat_agent") return ["agents"];
    if (appId === "community" || appId === "forums") return ["community"];
    if (appId === "social") return ["social"];
    return [appId];
  };

  // Render cards for installed + pinned + default apps
  const renderInstalledAndDefaultCards = () => {
    const st = analyticsState.value;
    const cat = activeCategory.value;
    const query = ctx.insightsSearchQuery.value.toLowerCase().trim();

    // Priority ordering: Pinned Apps -> Installed Apps -> Default Core Apps
    const orderedCardKeys: string[] = [];
    const seenKeys = new Set<string>();

    const addKeys = (rawApps: string[]) => {
      for (const raw of rawApps) {
        const expanded = expandAppToCards(raw);
        for (const k of expanded) {
          if (!seenKeys.has(k)) {
            seenKeys.add(k);
            orderedCardKeys.push(k);
          }
        }
      }
    };

    addKeys(pinnedApps.value);
    addKeys(installedAppsList.value);
    addKeys(DEFAULT_CORE_APPS as unknown as string[]);

    const isEligibleCategory = (cardType: string) => {
      if (cat === "all") return true;
      if (cat === "shop") return cardType === "shop-sales" || cardType === "shop-orders";
      if (cat === "accounts") return cardType === "accounts";
      if (cat === "tax") return cardType === "tax";
      if (cat === "crm") return cardType === "crm";
      if (cat === "website") return cardType === "website" || cardType === "links";
      if (cat === "agents") return cardType === "agents";
      if (cat === "content") return cardType === "content";
      if (cat === "subscribers") return cardType === "subscribers";
      if (cat === "social") return cardType === "social";
      if (cat === "community") return cardType === "community";
      return cardType === cat;
    };

    const matchesSearch = (cardKey: string, cardTitle: string, keywords: string[] = []) => {
      if (!query) return true;
      if (cardKey.toLowerCase().includes(query)) return true;
      if (cardTitle.toLowerCase().includes(query)) return true;
      return keywords.some((k) => k.toLowerCase().includes(query));
    };

    const renderedCards: any[] = [];

    for (const cardKey of orderedCardKeys) {
      if (!isEligibleCategory(cardKey)) continue;

      switch (cardKey) {
        case "shop-sales":
          if (matchesSearch("shop-sales", "Shop Sales & Revenue", ["sales", "revenue", "orders", "store", "ecommerce", "income", "gmv", "gross", "shop"])) {
            renderedCards.push(<ShopSalesCard key="shop-sales" state={st} timeRange={selectedTimeRange.value} />);
          }
          break;
        case "shop-orders":
          if (matchesSearch("shop-orders", "Shop Orders & Spend", ["orders", "fulfillment", "store", "units", "inventory", "shipping", "spend", "purchases", "cost", "shop", "ads"])) {
            renderedCards.push(<ShopOrdersCard key="shop-orders" state={st} timeRange={selectedTimeRange.value} />);
          }
          break;
        case "accounts":
          if (matchesSearch("accounts", "Accounts & Financial Books", ["accounts", "finance", "books", "invoices", "expenses", "cashflow", "balance", "bank", "payroll", "profit", "assets", "liabilities"])) {
            renderedCards.push(<AccountsCard key="accounts" state={st} timeRange={selectedTimeRange.value} />);
          }
          break;
        case "tax":
          if (matchesSearch("tax", "Tax & VAT Liability", ["tax", "vat", "gst", "liability", "deductions", "filing", "compliance", "itc", "einvoice", "eway"])) {
            renderedCards.push(<TaxCard key="tax" state={st} timeRange={selectedTimeRange.value} />);
          }
          break;
        case "links":
          if (matchesSearch("links", "Link in Bio", ["links", "link in bio", "bio", "clicks", "landing", "profile", "urls", "buttons", "actions", "biolinks"])) {
            renderedCards.push(<LinkInBioCard key="links" state={st} timeRange={selectedTimeRange.value} />);
          }
          break;
        case "website":
          if (matchesSearch("website", "Website Traffic & Reach", ["website", "traffic", "visitors", "pageviews", "analytics", "views", "sessions", "web", "reach"])) {
            renderedCards.push(<WebsiteTrafficCard key="website" state={st} timeRange={selectedTimeRange.value} />);
          }
          break;
        case "crm":
          if (matchesSearch("crm", "CRM & Sales Pipeline", ["crm", "pipeline", "deals", "contacts", "leads", "customers", "opportunities", "sales"])) {
            renderedCards.push(<CrmCard key="crm" state={st} timeRange={selectedTimeRange.value} />);
          }
          break;
        case "content":
          if (matchesSearch("content", "Content & Publishing", ["content", "blog", "posts", "articles", "newsletter", "docs", "media", "publishing", "views"])) {
            renderedCards.push(<ContentCard key="content" state={st} timeRange={selectedTimeRange.value} />);
          }
          break;
        case "subscribers":
          if (matchesSearch("subscribers", "Subscribers & Audience", ["subscribers", "subscriber", "newsletter", "email", "audience", "opens", "bounces", "health", "reach"])) {
            renderedCards.push(<SubscribersCard key="subscribers" state={st} timeRange={selectedTimeRange.value} />);
          }
          break;
        case "agents":
          if (matchesSearch("agents", "AI Agents & Automations", ["agents", "ai", "automations", "commands", "tools", "tasks", "bot", "chat", "sessions", "tokens", "cost", "models"])) {
            renderedCards.push(<AgentsCard key="agents" state={st} timeRange={selectedTimeRange.value} />);
          }
          break;
        case "community":
          if (matchesSearch("community", "Community & Forums", ["community", "forums", "members", "discussions", "engagement", "posts", "threads"])) {
            renderedCards.push(<CommunityCard key="community" state={st} timeRange={selectedTimeRange.value} />);
          }
          break;
        case "social":
          if (matchesSearch("social", "Social Media & Growth", ["social", "media", "channels", "followers", "reach", "growth", "posts", "accounts"])) {
            renderedCards.push(<SocialCard key="social" state={st} timeRange={selectedTimeRange.value} />);
          }
          break;
      }
    }

    if (renderedCards.length === 0) {
      return (
        <div class="insights-empty-wrap">
          <LuSearch style="width: 28px; height: 28px; color: var(--text-secondary); opacity: 0.5;" />
          <p class="insights-empty-title">
            {query ? `No cards found matching "${ctx.insightsSearchQuery.value}"` : "No telemetry cards in this category"}
          </p>
          <p class="insights-empty-subtitle">
            {query
              ? 'Try searching for other metrics such as "sales", "tax", "traffic", "crm", or "agents".'
              : "Switch to 'All' to view all telemetry cards."}
          </p>
          {(query || cat !== "all") && (
            <button
              type="button"
              class="insights-empty-reset-btn"
              onClick$={() => {
                ctx.insightsSearchQuery.value = "";
                activeCategory.value = "all";
              }}
            >
              Reset Filters
            </button>
          )}
        </div>
      );
    }

    return renderedCards;
  };

  return (
    <div class="insights-page-root">
      {/* Category Toggle Filter Bar with Search & Refresh at Right End */}
      <div class="filter-bar-container">
        {/* Toggle Group (AgentTabs styling with 0.5rem radius, fits ~9 items on screen then smoothly scrolls) */}
        <div
          class="category-toggle-container"
          role="tablist"
          aria-label="Insights category filter"
          onWheel$={(e, target) => {
            if (e.deltaY !== 0 && target.scrollWidth > target.clientWidth) {
              target.scrollLeft += e.deltaY;
            }
          }}
        >
          <button
            type="button"
            class={`toggle-tab-btn ${activeCategory.value === "all" ? "active" : ""}`}
            onClick$={(e, target) => {
              activeCategory.value = "all";
              target.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
            }}
          >
            <LuLayers style="width:13px;height:13px" />
            All
          </button>

          <button
            type="button"
            class={`toggle-tab-btn ${activeCategory.value === "shop" ? "active" : ""}`}
            onClick$={(e, target) => {
              activeCategory.value = "shop";
              target.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
            }}
          >
            <LuShoppingBag style="width:13px;height:13px" />
            Shop
          </button>

          <button
            type="button"
            class={`toggle-tab-btn ${activeCategory.value === "accounts" ? "active" : ""}`}
            onClick$={(e, target) => {
              activeCategory.value = "accounts";
              target.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
            }}
          >
            <LuLandmark style="width:13px;height:13px" />
            Accounts
          </button>

          <button
            type="button"
            class={`toggle-tab-btn ${activeCategory.value === "tax" ? "active" : ""}`}
            onClick$={(e, target) => {
              activeCategory.value = "tax";
              target.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
            }}
          >
            <LuReceipt style="width:13px;height:13px" />
            Tax
          </button>

          <button
            type="button"
            class={`toggle-tab-btn ${activeCategory.value === "crm" ? "active" : ""}`}
            onClick$={(e, target) => {
              activeCategory.value = "crm";
              target.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
            }}
          >
            <LuUsers style="width:13px;height:13px" />
            CRM
          </button>

          <button
            type="button"
            class={`toggle-tab-btn ${activeCategory.value === "website" ? "active" : ""}`}
            onClick$={(e, target) => {
              activeCategory.value = "website";
              target.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
            }}
          >
            <LuGlobe style="width:13px;height:13px" />
            Website
          </button>

          <button
            type="button"
            class={`toggle-tab-btn ${activeCategory.value === "agents" ? "active" : ""}`}
            onClick$={(e, target) => {
              activeCategory.value = "agents";
              target.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
            }}
          >
            <LuBot style="width:13px;height:13px" />
            Agents
          </button>

          <button
            type="button"
            class={`toggle-tab-btn ${activeCategory.value === "content" ? "active" : ""}`}
            onClick$={(e, target) => {
              activeCategory.value = "content";
              target.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
            }}
          >
            <LuBookOpen style="width:13px;height:13px" />
            Content
          </button>

          <button
            type="button"
            class={`toggle-tab-btn ${activeCategory.value === "subscribers" ? "active" : ""}`}
            onClick$={(e, target) => {
              activeCategory.value = "subscribers";
              target.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
            }}
          >
            <LuMail style="width:13px;height:13px" />
            Subscribers
          </button>

          <button
            type="button"
            class={`toggle-tab-btn ${activeCategory.value === "social" ? "active" : ""}`}
            onClick$={(e, target) => {
              activeCategory.value = "social";
              target.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
            }}
          >
            <LuShare2 style="width:13px;height:13px" />
            Social
          </button>

          <button
            type="button"
            class={`toggle-tab-btn ${activeCategory.value === "community" ? "active" : ""}`}
            onClick$={(e, target) => {
              activeCategory.value = "community";
              target.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
            }}
          >
            <LuMessageSquare style="width:13px;height:13px" />
            Community
          </button>
        </div>

        {/* Right-aligned Search Bar, Time Range & Refresh Button */}
        <div class="filter-right-actions">
          {/* Search bar (mobile only on page; on desktop/tablet it lives in AppTopbar) */}
          <div class="filter-search-wrap">
            <LuSearch class="filter-search-icon" />
            <input
              type="text"
              class="filter-search-input"
              placeholder="Search..."
              value={ctx.insightsSearchQuery.value}
              onInput$={(e) => {
                ctx.insightsSearchQuery.value = (e.target as HTMLInputElement).value;
              }}
              aria-label="Search telemetry cards"
            />
            {ctx.insightsSearchQuery.value && (
              <button
                type="button"
                class="filter-search-clear-btn"
                onClick$={() => { ctx.insightsSearchQuery.value = ""; }}
                aria-label="Clear search"
              >
                <LuX style="width: 13px; height: 13px;" />
              </button>
            )}
          </div>

          {/* Time Horizon Segmented Control (ALL | 7D | 30D | 12M) directly before refresh button */}
          <div class="time-range-toggle-group" role="group" aria-label="Time horizon filter">
            <button
              type="button"
              class={`time-range-btn ${selectedTimeRange.value === "all" ? "active" : ""}`}
              onClick$={() => { selectedTimeRange.value = "all"; }}
            >
              ALL
            </button>
            <button
              type="button"
              class={`time-range-btn ${selectedTimeRange.value === "7d" ? "active" : ""}`}
              onClick$={() => { selectedTimeRange.value = "7d"; }}
            >
              7D
            </button>
            <button
              type="button"
              class={`time-range-btn ${selectedTimeRange.value === "30d" ? "active" : ""}`}
              onClick$={() => { selectedTimeRange.value = "30d"; }}
            >
              30D
            </button>
            <button
              type="button"
              class={`time-range-btn ${selectedTimeRange.value === "12m" ? "active" : ""}`}
              onClick$={() => { selectedTimeRange.value = "12m"; }}
            >
              12M
            </button>
          </div>

          <button
            type="button"
            class="chip-refresh-btn"
            onClick$={handleRefresh}
            disabled={isRefreshing.value}
            aria-label="Refresh live data"
            title="Refresh live metrics"
          >
            {refreshSuccess.value ? (
              <LuCheck style="width:14px;height:14px;color:var(--success)" />
            ) : (
              <LuRotateCw style={`width:14px;height:14px;${isRefreshing.value ? "animation:spin 1s linear infinite" : ""}`} />
            )}
          </button>
        </div>
      </div>

      {/* Cards Grid: Render direct imported cards dynamically by priority */}
      <div class={`insights-cards-grid ${isRefreshing.value ? "is-refreshing" : ""}`}>
        {renderInstalledAndDefaultCards()}
      </div>

      {/* iPhone 4-Icon Mobile Dock (mobile breakpoint only) */}
      <MobileAppDock active="home" />
    </div>
  );
});

export const head: DocumentHead = {
  title: "Insights & Telemetry — BusinessKit",
};

