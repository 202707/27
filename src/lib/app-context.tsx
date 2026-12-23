// src/lib/app-context.tsx
//
// WHAT:  Global app context — holds license, org, profiles, active profile, and live analytics telemetry.
//
// HOW:   Created once in layout.tsx on mount via invoke().
//        All child routes read from this context — zero re-fetching.
//        Mutations update signals in-place; Qwik reactivity handles re-renders.
//
// FLOW:
//   layout.tsx boots → invoke(get_license_status + get_organization + get_projects)
//     → stores in AppContext signals → all children read via useAppContext()

import { createContextId, type Signal, useContext } from "@builder.io/qwik";
import type { LicenseStatus, Organization, Profile } from "./types";
import type { OpenAppTab } from "./app-tabs";
import type { AppColorThemeId } from "./app-themes";

export type AnalyticsTimeRange = "7d" | "30d" | "12m" | "all";

export interface RealAnalyticsState {
  currency: string;
  currencySymbol: string;
  // Shop / Billing
  totalRevenue: number;
  revenue7d: number[];
  revenue30d?: number[];
  revenue12m?: number[];
  revenueLifetime?: Record<string, number>;
  totalOrders: number;
  orders7d?: number[];
  orders30d?: number[];
  orders12m?: number[];
  ordersLifetime?: Record<string, number>;
  avgOrderValue: number;
  totalProductViews: number;
  productViews30d?: number[];
  productViews12m?: number[];
  // Traffic / Analytics
  totalVisits: number;
  visits7d: number[];
  visits30d?: number[];
  visits12m?: number[];
  visitsLifetime?: Record<string, number>;
  uniqueVisits: number;
  totalLinkClicks: number;
  linkClicks7d?: number[];
  linkClicks30d?: number[];
  linkClicks12m?: number[];
  linkClicksLifetime?: Record<string, number>;
  // Accounts / Finance
  totalIncome?: number;
  totalExpenses: number;
  totalCogs?: number;
  grossProfit?: number;
  netProfit: number;
  totalAccounts: number;
  cogs7d?: number[];
  cogs30d?: number[];
  cogs12m?: number[];
  cogsLifetime?: Record<string, number>;
  income7d?: number[];
  income30d?: number[];
  income12m?: number[];
  incomeLifetime?: Record<string, number>;
  expense7d?: number[];
  expense30d?: number[];
  expense12m?: number[];
  expenseLifetime?: Record<string, number>;
  profit7d?: number[];
  profit30d?: number[];
  profit12m?: number[];
  profitLifetime?: Record<string, number>;
  pnl30d?: number[];
  pnl12m?: number[];
  pnlLifetime?: Record<string, number>;
  // Tax
  taxRegime: string;
  taxGstin: string;
  taxRatesCount: number;
  taxEinvoiceEnabled: boolean;
  taxEwayEnabled: boolean;
  totalTaxCollected: number;
  totalTaxableAmount: number;
  totalItcClaimed: number;
  netTaxLiability: number;
  totalTaxInvoices: number;
  tax6m: Array<{ month: string; label: string; tax: number; taxable: number; itc: number; liability: number; invoices: number }>;
  tax7d?: number[];
  tax30d?: number[];
  tax12m?: number[] | Array<{ month: string; label: string; tax: number; taxable: number; itc: number; liability: number; invoices: number }>;
  taxLifetime?: Record<string, number>;
  liability7d?: number[];
  liability30d?: number[];
  liability12m?: number[];
  liabilityLifetime?: Record<string, number>;
  // CRM
  totalContacts: number;
  totalDeals: number;
  dealsWonValue: number;
  dealsPipelineValue: number;
  contacts7d?: number[];
  contacts30d?: number[];
  contacts12m?: number[];
  contactsLifetime?: Record<string, number>;
  deals7d?: number[];
  deals30d?: number[];
  deals12m?: number[];
  dealsLifetime?: Record<string, number>;
  // Content / Blog / Newsletters
  totalContentPosts: number;
  totalContentViews: number;
  contentViews7d?: number[];
  contentViews30d?: number[];
  contentViews12m?: number[];
  contentViewsLifetime?: Record<string, number>;
  totalSubscribers: number;
  activeSubscribers?: number;
  subscribers7d?: number[];
  subscribers30d?: number[];
  subscribers12m?: number[];
  subscribersLifetime?: Record<string, number>;
  subscriberOpens?: number;
  subscriberClicks?: number;
  subscriberBounces?: number;
  subscriberSent?: number;
  // AI Agents
  totalAgentRuns: number;
  totalAgentSessions: number;
  totalAgentTokens: number;
  totalAgentCost: number;
  agentToolCalls7d?: number[];
  agentToolCalls30d?: number[];
  agentToolCalls12m?: number[];
  agentToolCallsLifetime?: Record<string, number>;
  agentRuns7d?: number[];
  agentRuns30d?: number[];
  agentRuns12m?: number[];
  agentRunsLifetime?: Record<string, number>;
  agentCost7d?: number[];
  agentCost30d?: number[];
  agentCost12m?: number[];
  agentCostLifetime?: Record<string, number>;
  // Community
  totalCommunityMembers: number;
  totalCommunityPosts: number;
  // Social
  totalSocialAccounts: number;
  totalSocialPosts: number;
  // Links / Link in Bio
  totalLinks?: number;
  activeLinks?: number;
  // Meta
  installedApps: string[];
  loaded: boolean;
}

export interface AppContextState {
  license: Signal<LicenseStatus | null>;
  org: Signal<Organization | null>;
  organizations: Signal<Organization[]>;
  profiles: Signal<Profile[]>;
  activeProfileId: Signal<string | null>;
  installedApps: Signal<string[] | null>;
  theme: Signal<"light" | "dark">;
  colorTheme: Signal<AppColorThemeId>;
  loading: Signal<boolean>;
  viewMode: Signal<"grid" | "list">;
  sidebarMode: Signal<"expanded" | "collapsed" | "hidden">;
  agentChatOpen: Signal<boolean>;
  agentChatWidth: Signal<number>;
  sqlRunnerOpen: Signal<boolean>;
  sqlRunnerInitialQuery: Signal<string>;
  appsSearchQuery: Signal<string>;
  insightsSearchQuery: Signal<string>;
  mobileSidebarOpen: Signal<boolean>;
  analytics: Signal<RealAnalyticsState | null>;
  openAppTabs: Signal<OpenAppTab[]>;
  activeAppTabId: Signal<string | null>;
  appTabsRevealNonce: Signal<number>;
  appTabsBarVisible: Signal<boolean>;
  routeRefreshNonce: Signal<number>;
}

export const AppContext = createContextId<AppContextState>("bk.app-context");

export function useAppContext() {
  return useContext(AppContext);
}
