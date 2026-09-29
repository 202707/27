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

export interface RealAnalyticsState {
  currency: string;
  currencySymbol: string;
  // Shop / Billing
  totalRevenue: number;
  revenue7d: number[];
  totalOrders: number;
  avgOrderValue: number;
  totalProductViews: number;
  // Traffic / Analytics
  totalVisits: number;
  visits7d: number[];
  uniqueVisits: number;
  totalLinkClicks: number;
  // Accounts / Finance
  totalExpenses: number;
  netProfit: number;
  totalAccounts: number;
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
  // CRM
  totalContacts: number;
  totalDeals: number;
  dealsWonValue: number;
  dealsPipelineValue: number;
  // Content / Blog / Newsletters
  totalContentPosts: number;
  totalContentViews: number;
  totalSubscribers: number;
  activeSubscribers?: number;
  subscribers7d?: number[];
  subscriberOpens?: number;
  subscriberClicks?: number;
  subscriberBounces?: number;
  subscriberSent?: number;
  // AI Agents
  totalAgentRuns: number;
  totalAgentSessions: number;
  totalAgentTokens: number;
  totalAgentCost: number;
  // Community
  totalCommunityMembers: number;
  totalCommunityPosts: number;
  // Social
  totalSocialAccounts: number;
  totalSocialPosts: number;
  // Links / Link in Bio
  totalLinks?: number;
  activeLinks?: number;
  linkClicks7d?: number[];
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
  loading: Signal<boolean>;
  viewMode: Signal<"grid" | "list">;
  sidebarMode: Signal<"expanded" | "collapsed" | "hidden">;
  agentChatOpen: Signal<boolean>;
  agentChatWidth: Signal<number>;
  sqlRunnerOpen: Signal<boolean>;
  sqlRunnerInitialQuery: Signal<string>;
  appsSearchQuery: Signal<string>;
  mobileSidebarOpen: Signal<boolean>;
  analytics: Signal<RealAnalyticsState | null>;
}

export const AppContext = createContextId<AppContextState>("bk.app-context");

export function useAppContext() {
  return useContext(AppContext);
}
