// src/components/insights/DashboardInsightsCard.tsx
//
// WHAT:  Dashboard Dynamic Telemetry & Insights Cards Widget.
// HOW:   Dynamically selects and renders ONLY 4 cards based on priority:
//          1. profile_apps.pinned (pinned apps)
//          2. profile_apps.installed (installed apps)
//          3. default apps (Shop, Website, CRM, Content)
//        Includes mobile horizontal swipe with indicator dots and instant in-memory session caching.

import { component$, useSignal, useStyles$, useVisibleTask$, $ } from "@builder.io/qwik";
import { useAppContext } from "~/lib/app-context";
import cardStyles from "./insights.css?inline";
import {
  type RealAnalyticsState,
  type AnalyticsTimeRange,
  createDefaultAnalyticsState,
  getCachedAnalyticsState,
  setCachedAnalyticsState,
  fetchGlobalAnalytics,
  safeInvoke,
} from "./types";
import { ShopSalesCard } from "./ShopSalesCard";
import { ShopOrdersCard } from "./ShopOrdersCard";
import { WebsiteTrafficCard } from "./WebsiteTrafficCard";
import { AccountsCard } from "./AccountsCard";
import { TaxCard } from "./TaxCard";
import { CrmCard } from "./CrmCard";
import { ContentCard } from "./ContentCard";
import { AgentsCard } from "./AgentsCard";
import { CommunityCard } from "./CommunityCard";
import { SocialCard } from "./SocialCard";
import { LinkInBioCard } from "./LinkInBioCard";
import { SubscribersCard } from "./SubscribersCard";

export interface DashboardInsightsCardProps {
  mode?: "dashboard" | "all";
  category?: string;
  limit?: number;
}

export type DashboardStatsCardsProps = DashboardInsightsCardProps;
export type DashboardStatsCardProps = DashboardInsightsCardProps;

export function getCardCanonicalKey(appId: string): string {
  const norm = appId.toLowerCase().trim();
  if (norm === "shop" || norm === "shop-sales" || norm === "store" || norm === "store-digital" || norm === "store_digital") return "shop-sales";
  if (norm === "shop-orders" || norm === "ads" || norm === "spend" || norm === "orders") return "shop-orders";
  if (norm === "accounts" || norm === "finance" || norm === "payroll") return "accounts";
  if (norm === "tax") return "tax";
  if (norm === "links" || norm === "link-in-bio" || norm === "link_in_bio" || norm === "bio-links" || norm === "biolinks") return "links";
  if (norm === "website" || norm === "pages" || norm === "analytics" || norm === "gsc") return "website";
  if (norm === "crm" || norm === "contacts" || norm === "deals") return "crm";
  if (norm === "subscribers" || norm === "subscriber" || norm === "newsletter" || norm === "audience" || norm === "email") return "subscribers";
  if (norm === "content" || norm === "blog" || norm === "docs" || norm === "notes" || norm === "directory") return "content";
  if (norm === "agents" || norm === "chat" || norm === "chat-agent" || norm === "chat_agent") return "agents";
  if (norm === "community") return "community";
  if (norm === "social") return "social";
  return norm;
}

export function renderCardByAppId(appId: string, state: RealAnalyticsState, keyPrefix = "", timeRange?: AnalyticsTimeRange) {
  const canonical = getCardCanonicalKey(appId);
  switch (canonical) {
    case "links":
      return <LinkInBioCard key={`${keyPrefix}links`} state={state} timeRange={timeRange} />;
    case "subscribers":
      return <SubscribersCard key={`${keyPrefix}subscribers`} state={state} timeRange={timeRange} />;
    case "shop-sales":
      return <ShopSalesCard key={`${keyPrefix}shop-sales`} state={state} timeRange={timeRange} />;
    case "shop-orders":
      return <ShopOrdersCard key={`${keyPrefix}shop-orders`} state={state} timeRange={timeRange} />;
    case "accounts":
      return <AccountsCard key={`${keyPrefix}accounts`} state={state} timeRange={timeRange} />;
    case "tax":
      return <TaxCard key={`${keyPrefix}tax`} state={state} timeRange={timeRange} />;
    case "website":
      return <WebsiteTrafficCard key={`${keyPrefix}website`} state={state} timeRange={timeRange} />;
    case "crm":
      return <CrmCard key={`${keyPrefix}crm`} state={state} timeRange={timeRange} />;
    case "content":
      return <ContentCard key={`${keyPrefix}content`} state={state} timeRange={timeRange} />;
    case "agents":
      return <AgentsCard key={`${keyPrefix}agents`} state={state} timeRange={timeRange} />;
    case "community":
      return <CommunityCard key={`${keyPrefix}community`} state={state} timeRange={timeRange} />;
    case "social":
      return <SocialCard key={`${keyPrefix}social`} state={state} timeRange={timeRange} />;
    default:
      return null;
  }
}

interface DashboardInsightsSessionCacheData {
  analytics: RealAnalyticsState;
  pinned: string[];
  installed: string[];
}

const dashboardInsightsSessionCache: { current: DashboardInsightsSessionCacheData | null } = { current: null };

export const DashboardInsightsCard = component$<DashboardInsightsCardProps>(({ mode = "dashboard", limit = 4 }) => {
  useStyles$(cardStyles);
  const ctx = useAppContext();
  const activeSlide = useSignal(0);
  const gridRef = useSignal<HTMLDivElement>();

  // Use module-level in-memory session cache immediately on mount (zero reactive signal loops)
  const initialAnalytics = dashboardInsightsSessionCache.current?.analytics || getCachedAnalyticsState() || createDefaultAnalyticsState(ctx?.installedApps?.value || []);
  const initialPinned = dashboardInsightsSessionCache.current?.pinned || [];
  const initialInstalled = dashboardInsightsSessionCache.current?.installed || ctx?.installedApps?.value || [];

  const analyticsState = useSignal<RealAnalyticsState>(initialAnalytics);
  const pinnedApps = useSignal<string[]>(initialPinned);
  const installedAppsList = useSignal<string[]>(initialInstalled);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    // 1. Instant hydration if session cache or global cache already has populated data
    if (dashboardInsightsSessionCache.current && dashboardInsightsSessionCache.current.analytics.loaded) {
      analyticsState.value = dashboardInsightsSessionCache.current.analytics;
      pinnedApps.value = dashboardInsightsSessionCache.current.pinned;
      installedAppsList.value = dashboardInsightsSessionCache.current.installed;
      return;
    }

    const globalCached = getCachedAnalyticsState();
    if (globalCached && globalCached.loaded) {
      analyticsState.value = globalCached;
      dashboardInsightsSessionCache.current = {
        analytics: globalCached,
        pinned: pinnedApps.value,
        installed: installedAppsList.value,
      };
      return;
    }

    // 2. Fetch profile_apps & analytics with safe timeouts
    try {
      const installed = ctx.installedApps.value || [];
      const [profileAppsData, fresh] = await Promise.all([
        safeInvoke<{ installed: string[]; pinned: string[] }>("get_profile_apps", undefined, { installed, pinned: [] }),
        fetchGlobalAnalytics(installed, false),
      ]);

      const pinned = profileAppsData?.pinned || [];
      const inst = profileAppsData?.installed || installed;

      pinnedApps.value = pinned;
      installedAppsList.value = inst;
      analyticsState.value = fresh;
      setCachedAnalyticsState(fresh);

      dashboardInsightsSessionCache.current = {
        analytics: fresh,
        pinned,
        installed: inst,
      };
    } catch (err) {
      console.error("[DashboardInsightsCard] fetch error:", err);
    }
  });

  const scrollToSlide = $((index: number) => {
    if (gridRef.value) {
      const card = gridRef.value.children[index] as HTMLElement | undefined;
      if (card) {
        card.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
      }
      activeSlide.value = index;
    }
  });

  // Dynamic 4-card selection in order: profile_apps.pinned -> installed -> default app
  const render4Cards = () => {
    const st = analyticsState.value;
    const defaultApps = ["website", "crm", "content", "agents"];
    const seenKeys = new Set<string>();
    const cards: any[] = [];

    const orderedCandidates = [
      ...pinnedApps.value,
      ...installedAppsList.value,
      ...defaultApps,
    ];

    for (const appId of orderedCandidates) {
      if (cards.length >= limit) break;
      const key = getCardCanonicalKey(appId);
      if (!key || seenKeys.has(key)) continue;

      const card = renderCardByAppId(appId, st, "dash-");
      if (card) {
        seenKeys.add(key);
        cards.push(card);
      }
    }

    return cards;
  };

  const totalCardCount = limit;

  return (
    <div class={`dash-stats-wrapper ${mode === "all" ? "mode-all" : "mode-dashboard"}`}>
      <div
        ref={gridRef}
        class="dash-stats-cards-grid"
        onScroll$={(e, target) => {
          const scrollLeft = target.scrollLeft;
          const cardWidth = target.clientWidth || 1;
          const idx = Math.round(scrollLeft / cardWidth);
          if (activeSlide.value !== idx && idx >= 0 && idx < totalCardCount) {
            activeSlide.value = idx;
          }
        }}
      >
        {render4Cards()}
      </div>

      {/* Mobile Slide Indicator Dots (4 dots for dashboard) */}
      <div class="mobile-dots-indicator" role="tablist" aria-label="Dashboard analytics slides">
        {Array.from({ length: totalCardCount }).map((_, i) => (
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
    </div>
  );
});

// Aliases for backwards compatibility
export const DashboardInsightsCards = DashboardInsightsCard;
export const DashboardStatsCard = DashboardInsightsCard;
export const DashboardStatsCards = DashboardInsightsCard;
