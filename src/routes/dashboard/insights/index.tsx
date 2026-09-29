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
  LuRefreshCw,
  LuTrendingUp,
  LuLayers,
  LuCheck,
  LuShoppingBag,
  LuGlobe,
  LuUsers,
  LuBookOpen,
  LuBot,
  LuLandmark,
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
  const searchQuery = useSignal<string>("");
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
    cleanup(() => { isMounted = false; });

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
      if (!isMounted) return;
      try {
        const installed = ctx.installedApps.value || [];
        const [profileAppsData, fresh] = await Promise.all([
          safeInvoke<{ installed: string[]; pinned: string[] }>("get_profile_apps", undefined, { installed, pinned: [] }, 1500),
          fetchGlobalAnalytics(installed, true),
        ]);

        if (!isMounted) return;
        const pinned = profileAppsData?.pinned || [];
        const inst = profileAppsData?.installed || installed;

        pinnedApps.value = pinned;
        installedAppsList.value = inst;
        analyticsState.value = fresh;
        setCachedAnalyticsState(fresh);

        insightsSessionCache.current = {
          analytics: fresh,
          pinned,
          installed: inst,
        };
      } catch (err) {
        console.error("[insights] deferred fetch error:", err);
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

      refreshSuccess.value = true;
      setTimeout(() => {
        refreshSuccess.value = false;
      }, 2500);
    } catch (e) {
      console.error("[insights] refresh failed:", e);
    } finally {
      setTimeout(() => {
        isRefreshing.value = false;
      }, 400);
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
    const query = searchQuery.value.toLowerCase().trim();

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
      if (cat === "finance") return cardType === "accounts" || cardType === "tax";
      if (cat === "sales") return cardType === "shop-sales" || cardType === "shop-orders";
      if (cat === "traffic") return cardType === "website" || cardType === "social" || cardType === "links" || cardType === "subscribers";
      if (cat === "crm") return cardType === "crm" || cardType === "shop-sales";
      if (cat === "content") return cardType === "content" || cardType === "subscribers" || cardType === "website";
      if (cat === "agents") return cardType === "agents" || cardType === "community";
      return true;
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
            renderedCards.push(<ShopSalesCard key="shop-sales" state={st} />);
          }
          break;
        case "shop-orders":
          if (matchesSearch("shop-orders", "Shop Orders & Spend", ["orders", "fulfillment", "store", "units", "inventory", "shipping", "spend", "purchases", "cost", "shop", "ads"])) {
            renderedCards.push(<ShopOrdersCard key="shop-orders" state={st} />);
          }
          break;
        case "accounts":
          if (matchesSearch("accounts", "Accounts & Financial Books", ["accounts", "finance", "books", "invoices", "expenses", "cashflow", "balance", "bank", "payroll", "profit", "assets", "liabilities"])) {
            renderedCards.push(<AccountsCard key="accounts" state={st} />);
          }
          break;
        case "tax":
          if (matchesSearch("tax", "Tax & VAT Liability", ["tax", "vat", "gst", "liability", "deductions", "filing", "compliance", "itc", "einvoice", "eway"])) {
            renderedCards.push(<TaxCard key="tax" state={st} />);
          }
          break;
        case "links":
          if (matchesSearch("links", "Link in Bio", ["links", "link in bio", "bio", "clicks", "landing", "profile", "urls", "buttons", "actions", "biolinks"])) {
            renderedCards.push(<LinkInBioCard key="links" state={st} />);
          }
          break;
        case "website":
          if (matchesSearch("website", "Website Traffic & Reach", ["website", "traffic", "visitors", "pageviews", "analytics", "views", "sessions", "web", "reach"])) {
            renderedCards.push(<WebsiteTrafficCard key="website" state={st} />);
          }
          break;
        case "crm":
          if (matchesSearch("crm", "CRM & Sales Pipeline", ["crm", "pipeline", "deals", "contacts", "leads", "customers", "opportunities", "sales"])) {
            renderedCards.push(<CrmCard key="crm" state={st} />);
          }
          break;
        case "content":
          if (matchesSearch("content", "Content & Publishing", ["content", "blog", "posts", "articles", "newsletter", "docs", "media", "publishing", "views"])) {
            renderedCards.push(<ContentCard key="content" state={st} />);
          }
          break;
        case "subscribers":
          if (matchesSearch("subscribers", "Subscribers & Audience", ["subscribers", "subscriber", "newsletter", "email", "audience", "opens", "bounces", "health", "reach"])) {
            renderedCards.push(<SubscribersCard key="subscribers" state={st} />);
          }
          break;
        case "agents":
          if (matchesSearch("agents", "AI Agents & Automations", ["agents", "ai", "automations", "commands", "tools", "tasks", "bot", "chat", "sessions", "tokens", "cost", "models"])) {
            renderedCards.push(<AgentsCard key="agents" state={st} />);
          }
          break;
        case "community":
          if (matchesSearch("community", "Community & Forums", ["community", "forums", "members", "discussions", "engagement", "posts", "threads"])) {
            renderedCards.push(<CommunityCard key="community" state={st} />);
          }
          break;
        case "social":
          if (matchesSearch("social", "Social Media & Growth", ["social", "media", "channels", "followers", "reach", "growth", "posts", "accounts"])) {
            renderedCards.push(<SocialCard key="social" state={st} />);
          }
          break;
      }
    }

    if (renderedCards.length === 0) {
      return (
        <div class="insights-empty-wrap">
          <LuSearch style="width: 28px; height: 28px; color: var(--text-secondary); opacity: 0.5;" />
          <p class="insights-empty-title">
            {query ? `No cards found matching "${searchQuery.value}"` : "No telemetry cards in this category"}
          </p>
          <p class="insights-empty-subtitle">
            {query
              ? 'Try searching for other metrics such as "sales", "tax", "traffic", "crm", or "agents".'
              : "Switch to 'All Active' to view all telemetry cards."}
          </p>
          {(query || cat !== "all") && (
            <button
              type="button"
              class="insights-empty-reset-btn"
              onClick$={() => {
                searchQuery.value = "";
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
      {/* Top Header Card */}
      <div class="insights-header-card">
        <div class="header-left">
          <div class="header-title-row">
            <h1 class="header-title">Insights & Telemetry</h1>
            <span class="header-badge">
              <LuTrendingUp style="width:12px;height:12px" />
              Live Pulse
            </span>
          </div>
          <p class="header-subtitle">
            Omnichannel performance, sales, financial books, traffic & AI automation metrics for your workspace.
          </p>
        </div>
      </div>

      {/* Category Toggle Filter Bar with Search & Refresh at Right End */}
      <div class="filter-bar-container">
        {/* Toggle Group (AgentTabs styling with 0.5rem radius) */}
        <div class="category-toggle-container" role="tablist" aria-label="Insights category filter">
          <button
            type="button"
            class={`toggle-tab-btn ${activeCategory.value === "all" ? "active" : ""}`}
            onClick$={() => { activeCategory.value = "all"; }}
          >
            <LuLayers style="width:13px;height:13px" />
            All Active
          </button>

          <button
            type="button"
            class={`toggle-tab-btn ${activeCategory.value === "finance" ? "active" : ""}`}
            onClick$={() => { activeCategory.value = "finance"; }}
          >
            <LuLandmark style="width:13px;height:13px" />
            Finance & Tax
          </button>

          <button
            type="button"
            class={`toggle-tab-btn ${activeCategory.value === "sales" ? "active" : ""}`}
            onClick$={() => { activeCategory.value = "sales"; }}
          >
            <LuShoppingBag style="width:13px;height:13px" />
            Sales & Spend
          </button>

          <button
            type="button"
            class={`toggle-tab-btn ${activeCategory.value === "traffic" ? "active" : ""}`}
            onClick$={() => { activeCategory.value = "traffic"; }}
          >
            <LuGlobe style="width:13px;height:13px" />
            Audience & Traffic
          </button>

          <button
            type="button"
            class={`toggle-tab-btn ${activeCategory.value === "crm" ? "active" : ""}`}
            onClick$={() => { activeCategory.value = "crm"; }}
          >
            <LuUsers style="width:13px;height:13px" />
            CRM & Pipeline
          </button>

          <button
            type="button"
            class={`toggle-tab-btn ${activeCategory.value === "content" ? "active" : ""}`}
            onClick$={() => { activeCategory.value = "content"; }}
          >
            <LuBookOpen style="width:13px;height:13px" />
            Content & Media
          </button>

          <button
            type="button"
            class={`toggle-tab-btn ${activeCategory.value === "agents" ? "active" : ""}`}
            onClick$={() => { activeCategory.value = "agents"; }}
          >
            <LuBot style="width:13px;height:13px" />
            AI & Community
          </button>
        </div>

        {/* Right-aligned Search Bar and Refresh Button */}
        <div class="filter-right-actions">
          <div class="filter-search-wrap">
            <LuSearch class="filter-search-icon" />
            <input
              type="text"
              class="filter-search-input"
              placeholder="Search metrics or cards..."
              value={searchQuery.value}
              onInput$={(e) => {
                searchQuery.value = (e.target as HTMLInputElement).value;
              }}
              aria-label="Search telemetry cards"
            />
            {searchQuery.value && (
              <button
                type="button"
                class="filter-search-clear-btn"
                onClick$={() => { searchQuery.value = ""; }}
                aria-label="Clear search"
              >
                <LuX style="width: 13px; height: 13px;" />
              </button>
            )}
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
              <LuRefreshCw style={`width:14px;height:14px;${isRefreshing.value ? "animation:spin 1s linear infinite" : ""}`} />
            )}
          </button>
        </div>
      </div>

      {/* Cards Grid: Render direct imported cards dynamically by priority */}
      <div class={["insights-cards-grid", ctx.agentChatOpen?.value ? "agent-open" : ""]}>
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

