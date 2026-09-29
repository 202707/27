// src/components/insights/types.ts
//
// Shared types, currency helpers, in-memory singleton cache, and CSS styles for Insights telemetry cards.
// Currency and country are derived directly from the `settings` table (settings.currency, settings.country) and `fin_tax_configs`.

import { invoke } from "@tauri-apps/api/core";
import { type RealAnalyticsState } from "~/lib/app-context";
import { TOP_25_CURRENCIES } from "~/components/common/CountryCurrency";
import { TOP_25_COUNTRIES } from "~/components/common/Country";
import { getCachedAgentAnalytics, setCachedAgentAnalytics } from "~/lib/agent-config";

export type { RealAnalyticsState };

export interface MiniMetric {
  label: string;
  value: string;
  change: string;
  isPositive: boolean;
}

export interface BarDataPoint {
  label: string;
  value: number;
  heightPct: number;
  displayVal: string;
}

// ── Country to Currency Resolver ─────────────────────────────────────────────

export function getCurrencyForCountry(country?: string | null): string {
  if (!country) return "USD";
  const c = country.trim().toUpperCase();
  const match = TOP_25_COUNTRIES.find(
    (item) => item.code.toUpperCase() === c || item.name.toUpperCase() === c
  );
  if (match) return match.currency;
  if (c === "IN" || c === "IND" || c === "INDIA") return "INR";
  if (c === "US" || c === "USA" || c === "UNITED STATES" || c === "AMERICA") return "USD";
  if (c === "GB" || c === "UK" || c === "GBR" || c === "UNITED KINGDOM" || c === "ENGLAND") return "GBP";
  if (c === "EU" || c === "EUROPE" || c === "DE" || c === "GERMANY" || c === "FR" || c === "FRANCE" || c === "IT" || c === "ITALY" || c === "ES" || c === "SPAIN" || c === "NL" || c === "NETHERLANDS") return "EUR";
  if (c === "JP" || c === "JPN" || c === "JAPAN") return "JPY";
  if (c === "AU" || c === "AUS" || c === "AUSTRALIA") return "AUD";
  if (c === "CA" || c === "CAN" || c === "CANADA") return "CAD";
  if (c === "AE" || c === "ARE" || c === "UAE" || c === "UNITED ARAB EMIRATES" || c === "DUBAI") return "AED";
  if (c === "SG" || c === "SGP" || c === "SINGAPORE") return "SGD";
  if (c === "BR" || c === "BRA" || c === "BRAZIL") return "BRL";
  if (c === "CH" || c === "CHE" || c === "SWITZERLAND") return "CHF";
  if (c === "CN" || c === "CHN" || c === "CHINA") return "CNY";
  if (c === "SA" || c === "SAU" || c === "SAUDI ARABIA") return "SAR";
  if (c === "KR" || c === "KOR" || c === "SOUTH KOREA" || c === "KOREA") return "KRW";
  if (c === "MX" || c === "MEX" || c === "MEXICO") return "MXN";
  if (c === "ZA" || c === "ZAF" || c === "SOUTH AFRICA") return "ZAR";
  if (c === "NZ" || c === "NZL" || c === "NEW ZEALAND") return "NZD";
  if (c === "SE" || c === "SWE" || c === "SWEDEN") return "SEK";
  if (c === "NO" || c === "NOR" || c === "NORWAY") return "NOK";
  if (c === "DK" || c === "DNK" || c === "DENMARK") return "DKK";
  if (c === "HK" || c === "HKG" || c === "HONG KONG") return "HKD";
  if (c === "TH" || c === "THA" || c === "THAILAND") return "THB";
  if (c === "MY" || c === "MYS" || c === "MALAYSIA") return "MYR";
  if (c === "ID" || c === "IDN" || c === "INDONESIA") return "IDR";
  if (c === "VN" || c === "VNM" || c === "VIETNAM") return "VND";
  return "USD";
}

export function getResolvedGlobalCurrency(): { code: string; symbol: string } {
  let code = "USD";
  if (typeof window !== "undefined" && (window as any).__finCurrency) {
    code = (window as any).__finCurrency;
  }
  return { code, symbol: getCurrencySymbol(code) };
}

// ── Currency Helpers ──────────────────────────────────────────────────────────

export function getCurrencySymbol(code?: string | null): string {
  let raw = code?.trim();
  if (!raw && typeof window !== "undefined" && (window as any).__finCurrency) {
    raw = (window as any).__finCurrency;
  }
  if (!raw) raw = "USD";

  const trimmed = raw.toUpperCase();
  const match = TOP_25_CURRENCIES.find((c) => c.code === trimmed);
  if (match) return match.symbol;
  if (trimmed === "INR") return "₹";
  if (trimmed === "USD") return "$";
  if (trimmed === "EUR") return "€";
  if (trimmed === "GBP") return "£";
  if (trimmed === "JPY" || trimmed === "CNY") return "¥";
  if (trimmed === "CAD" || trimmed === "AUD" || trimmed === "NZD" || trimmed === "SGD") return "$";
  if (trimmed === "AED") return "د.إ";
  return trimmed.length <= 3 ? trimmed + " " : "$";
}

// ── Helper: Safe JSON array parser ────────────────────────────────────────────

export function parseJsonArray(jsonStrOrArr?: any): number[] {
  if (!jsonStrOrArr) return [];
  let parsed = jsonStrOrArr;
  if (typeof jsonStrOrArr === "string") {
    try {
      parsed = JSON.parse(jsonStrOrArr);
    } catch {
      return [];
    }
  }
  if (Array.isArray(parsed)) {
    return parsed.map((item: any) => {
      if (typeof item === "number") return item;
      if (item && typeof item.value === "number") return item.value;
      if (item && typeof item.count === "number") return item.count;
      if (item && typeof item.visits === "number") return item.visits;
      if (item && typeof item.views === "number") return item.views;
      if (item && typeof item.rev === "number") return item.rev;
      return 0;
    });
  }
  return [];
}

// ── Global In-Memory Singleton Cache & Fetcher ────────────────────────────────

let _cachedAnalyticsState: RealAnalyticsState | null = null;
let _inFlightFetch: Promise<RealAnalyticsState> | null = null;

export function getCachedAnalyticsState(): RealAnalyticsState | null {
  return _cachedAnalyticsState;
}

export function setCachedAnalyticsState(state: RealAnalyticsState | null): void {
  _cachedAnalyticsState = state;
}

export function createDefaultAnalyticsState(
  installed: string[] = [],
  currency?: string,
  country?: string
): RealAnalyticsState {
  const globalFin = typeof window !== "undefined" ? (window as any).__finCurrency : undefined;
  const resolvedCurr = currency || globalFin || getCurrencyForCountry(country) || "USD";
  return {
    currency: resolvedCurr,
    currencySymbol: getCurrencySymbol(resolvedCurr),
    totalRevenue: 0,
    revenue7d: [0, 0, 0, 0, 0, 0, 0],
    totalOrders: 0,
    avgOrderValue: 0,
    totalProductViews: 0,
    totalVisits: 0,
    visits7d: [0, 0, 0, 0, 0, 0, 0],
    uniqueVisits: 0,
    totalLinkClicks: 0,
    totalExpenses: 0,
    netProfit: 0,
    totalAccounts: 0,
    taxRegime: "None",
    taxGstin: "",
    taxRatesCount: 0,
    taxEinvoiceEnabled: false,
    taxEwayEnabled: false,
    totalTaxCollected: 0,
    totalTaxableAmount: 0,
    totalItcClaimed: 0,
    netTaxLiability: 0,
    totalTaxInvoices: 0,
    tax6m: [],
    totalContacts: 0,
    totalDeals: 0,
    dealsWonValue: 0,
    dealsPipelineValue: 0,
    totalContentPosts: 0,
    totalContentViews: 0,
    totalSubscribers: 0,
    activeSubscribers: 0,
    subscribers7d: [0, 0, 0, 0, 0, 0, 0],
    subscriberOpens: 0,
    subscriberClicks: 0,
    subscriberBounces: 0,
    subscriberSent: 0,
    totalAgentRuns: 0,
    totalAgentSessions: 0,
    totalAgentTokens: 0,
    totalAgentCost: 0,
    totalCommunityMembers: 0,
    totalCommunityPosts: 0,
    totalSocialAccounts: 0,
    totalSocialPosts: 0,
    totalLinks: 0,
    activeLinks: 0,
    linkClicks7d: [0, 0, 0, 0, 0, 0, 0],
    installedApps: installed,
    loaded: false,
  };
}

export const safeInvoke = async <T>(
  cmd: string,
  args?: Record<string, any>,
  fallback: T = null as any,
  timeoutMs = 1500
): Promise<T> => {
  if (typeof window === "undefined") {
    return fallback;
  }
  try {
    const invokePromise = invoke<T>(cmd, args).catch(() => fallback);
    const timerPromise = new Promise<T>((resolve) => setTimeout(() => resolve(fallback), timeoutMs));
    return await Promise.race([invokePromise, timerPromise]);
  } catch {
    return fallback;
  }
};

export async function fetchGlobalAnalytics(
  installed: string[] = [],
  forceRefresh = false
): Promise<RealAnalyticsState> {
  const cached = getCachedAnalyticsState();
  if (!forceRefresh && cached && cached.loaded) {
    return cached;
  }
  if (_inFlightFetch && !forceRefresh) {
    return _inFlightFetch;
  }

  const installedLower = installed.map((s) => s.toLowerCase().trim());
  const hasShop = installedLower.includes("shop") || installedLower.includes("store");
  const hasTax = installedLower.includes("tax");

  _inFlightFetch = (async () => {
    try {
      // Stage 1: Ultra-fast core profile and workspace settings
      const [profileAnalytics, profileSettings] = await Promise.all([
        safeInvoke<any>("get_profile_analytics", undefined, null, 1500),
        safeInvoke<any>("get_settings", undefined, null, 1500),
      ]);

      // Stage 2: Direct pre-aggregated tables (CRM, Email Health, Agents, Social)
      const cachedAgent = getCachedAgentAnalytics();

      const [crmAnalytics, emailHealth, agentAnalytics, socialAccounts] = await Promise.all([
        safeInvoke<any>("get_crm_analytics", undefined, null, 1500),
        safeInvoke<any>("get_email_health", undefined, null, 1500),
        safeInvoke<any>("get_agent_analytics", undefined, cachedAgent, 2500),
        safeInvoke<any[]>("list_social_accounts", undefined, [], 1500),
      ]);

      // Stage 3: Only read lightweight tables for installed apps (Shop billing, Tax config)
      const [shopBillingAnalytics, taxConfig] = await Promise.all([
        hasShop ? safeInvoke<any>("shop_get_billing_analytics", undefined, null, 1500) : Promise.resolve(null),
        hasTax ? safeInvoke<any>("fin_get_tax_config", undefined, null, 1500) : Promise.resolve(null),
      ]);

      // Read from settings table: settings.currency, settings.country, fallback to taxConfig.currency or window.__finCurrency or USD
      let rawCurrency = profileSettings?.currency?.trim();
      if (!rawCurrency && profileSettings?.country) {
        rawCurrency = getCurrencyForCountry(profileSettings.country);
      }
      if (!rawCurrency && typeof window !== "undefined" && (window as any).__finCurrency) {
        rawCurrency = (window as any).__finCurrency;
      }
      if (!rawCurrency && taxConfig?.currency) {
        rawCurrency = taxConfig.currency.trim();
      }
      if (!rawCurrency) {
        rawCurrency = cached?.currency || "USD";
      }

      if (typeof window !== "undefined" && rawCurrency) {
        (window as any).__finCurrency = rawCurrency;
      }

      const resolvedSymbol = getCurrencySymbol(rawCurrency);

      const totalRev = (shopBillingAnalytics && shopBillingAnalytics.total_revenue > 0)
        ? Math.round(shopBillingAnalytics.total_revenue * 100)
        : (profileAnalytics?.total_revenue ?? cached?.totalRevenue ?? 0);

      const totalOrdersCount = (shopBillingAnalytics && typeof shopBillingAnalytics.total_invoices === "number" && shopBillingAnalytics.total_invoices > 0)
        ? shopBillingAnalytics.total_invoices
        : (cached?.totalOrders ?? 0);

      const totalExp = cached?.totalExpenses ?? 0;
      const netProf = totalRev > 0 ? totalRev / 100 - totalExp : (cached?.netProfit ?? 0);
      const totalVis = profileAnalytics?.total_visits ?? cached?.totalVisits ?? 0;
      const parsedVisits7 = parseJsonArray(profileAnalytics?.visits_7d);
      const visits7 = parsedVisits7.length === 7 ? parsedVisits7 : (cached?.visits7d ?? [0, 0, 0, 0, 0, 0, 0]);
      const linkClicks = profileAnalytics?.total_link_clicks ?? profileAnalytics?.total_clicks ?? cached?.totalLinkClicks ?? 0;
      const prodViews = profileAnalytics?.total_product_views ?? profileAnalytics?.total_views ?? cached?.totalProductViews ?? 0;

      const totalLinksCount = profileAnalytics?.total_links ?? cached?.totalLinks ?? 0;
      const activeLinksCount = profileAnalytics?.active_links ?? cached?.activeLinks ?? 0;
      const rawClicks7 = parseJsonArray(profileAnalytics?.clicks_7d);
      const linkClicks7 = rawClicks7.length === 7 ? rawClicks7 : (cached?.linkClicks7d ?? [0, 0, 0, 0, 0, 0, 0]);

      // Direct CRM pre-aggregated metrics (from crm_analytics table)
      const contactsCnt = typeof crmAnalytics?.total_contacts === "number"
        ? crmAnalytics.total_contacts
        : (typeof crmAnalytics?.contacts_count === "number" ? crmAnalytics.contacts_count : (cached?.totalContacts ?? 0));

      const dealsCnt = typeof crmAnalytics?.total_deals === "number"
        ? crmAnalytics.total_deals
        : (typeof crmAnalytics?.deals_count === "number" ? crmAnalytics.deals_count : (cached?.totalDeals ?? 0));

      const dealsWon = typeof crmAnalytics?.won_deal_value_cents === "number"
        ? crmAnalytics.won_deal_value_cents
        : (cached?.dealsWonValue ?? 0);

      const dealsPipeline = typeof crmAnalytics?.total_deal_value_cents === "number"
        ? crmAnalytics.total_deal_value_cents
        : (cached?.dealsPipelineValue ?? 0);

      if (agentAnalytics) {
        setCachedAgentAnalytics(agentAnalytics);
      }
      const effectiveAgent = agentAnalytics || cachedAgent || getCachedAgentAnalytics();

      const agentSessions = effectiveAgent?.totalSessions ?? effectiveAgent?.total_sessions ?? (cached?.totalAgentSessions ?? 0);
      const agentToolCalls = effectiveAgent?.totalToolCalls ?? effectiveAgent?.total_tool_calls ?? 0;
      const agentMessages = effectiveAgent?.totalMessages ?? effectiveAgent?.total_messages ?? 0;
      const agentRuns = (agentToolCalls + agentSessions) > 0 ? (agentToolCalls + agentSessions) : (agentMessages > 0 ? agentMessages : (cached?.totalAgentRuns ?? 0));
      const agentTokens = effectiveAgent?.totalTokens ?? effectiveAgent?.total_tokens ?? (cached?.totalAgentTokens ?? 0);
      let agentCost = typeof effectiveAgent?.totalCost === "number"
        ? effectiveAgent.totalCost
        : (typeof effectiveAgent?.total_cost === "number" ? effectiveAgent.total_cost : (cached?.totalAgentCost ?? 0.0));
      if (agentCost === 0 && agentTokens > 0) {
        agentCost = (agentTokens / 1_000_000) * 1.5;
      }

      // Direct Email Health pre-aggregated metrics (from email_health table)
      const rawSubs7 = parseJsonArray(emailHealth?.subscriber_7d);
      const subs7d = rawSubs7.length === 7 ? rawSubs7 : (cached?.subscribers7d ?? [0, 0, 0, 0, 0, 0, 0]);
      const totalSubs = emailHealth?.total_subscribers ?? cached?.totalSubscribers ?? 0;
      const activeSubs = typeof emailHealth?.total_subscribers === "number"
        ? Math.max(0, (emailHealth.total_subscribers || 0) - (emailHealth.total_blocked || 0) - (emailHealth.total_unsubscribed || 0))
        : (cached?.activeSubscribers ?? totalSubs);
      const subOpens = emailHealth?.total_opens ?? cached?.subscriberOpens ?? 0;
      const subClicks = emailHealth?.total_clicks ?? cached?.subscriberClicks ?? 0;
      const subBounces = emailHealth?.total_bounces ?? cached?.subscriberBounces ?? 0;
      const subSent = emailHealth?.total_sent ?? cached?.subscriberSent ?? 0;

      const avgOrder = totalOrdersCount > 0 ? (totalRev / 100) / totalOrdersCount : (cached?.avgOrderValue ?? 0);
      const parsedRev7d = parseJsonArray(shopBillingAnalytics?.revenue_7d);
      const finalRevenue7d = parsedRev7d.length === 7 ? parsedRev7d : visits7;

      // Direct Social Media pre-aggregated metrics
      const accountsList = Array.isArray(socialAccounts) ? socialAccounts : [];
      const socialAccsCount = accountsList.length > 0 ? accountsList.length : (cached?.totalSocialAccounts ?? 0);
      const socialPostsCount = accountsList.length > 0
        ? accountsList.reduce((sum: number, a: any) => sum + (Number(a.postCount) || Number(a.post_count) || 0), 0)
        : (cached?.totalSocialPosts ?? 0);

      const state: RealAnalyticsState = {
        currency: rawCurrency,
        currencySymbol: resolvedSymbol,
        totalRevenue: totalRev,
        revenue7d: finalRevenue7d,
        totalOrders: totalOrdersCount,
        avgOrderValue: avgOrder,
        totalVisits: totalVis,
        visits7d: visits7.length === 7 ? visits7 : [0, 0, 0, 0, 0, 0, 0],
        uniqueVisits: profileAnalytics?.unique_visits ?? cached?.uniqueVisits ?? 0,
        totalLinkClicks: linkClicks,
        totalProductViews: prodViews,
        totalExpenses: totalExp,
        netProfit: netProf,
        totalAccounts: cached?.totalAccounts ?? 0,
        taxRegime: taxConfig?.regime ?? cached?.taxRegime ?? "None",
        taxGstin: taxConfig?.gstin ?? cached?.taxGstin ?? "",
        taxRatesCount: 0,
        taxEinvoiceEnabled: Boolean(taxConfig?.einvoice_enabled ?? cached?.taxEinvoiceEnabled),
        taxEwayEnabled: Boolean(taxConfig?.eway_enabled ?? cached?.taxEwayEnabled),
        totalTaxCollected: cached?.totalTaxCollected ?? 0,
        totalTaxableAmount: cached?.totalTaxableAmount ?? 0,
        totalItcClaimed: cached?.totalItcClaimed ?? 0,
        netTaxLiability: cached?.netTaxLiability ?? 0,
        totalTaxInvoices: cached?.totalTaxInvoices ?? 0,
        tax6m: cached?.tax6m ?? [],
        totalContacts: contactsCnt,
        totalDeals: dealsCnt,
        dealsWonValue: dealsWon,
        dealsPipelineValue: dealsPipeline,
        totalContentPosts: cached?.totalContentPosts ?? 0,
        totalContentViews: cached?.totalContentViews ?? 0,
        totalSubscribers: totalSubs,
        activeSubscribers: activeSubs,
        subscribers7d: subs7d,
        subscriberOpens: subOpens,
        subscriberClicks: subClicks,
        subscriberBounces: subBounces,
        subscriberSent: subSent,
        totalAgentRuns: agentRuns,
        totalAgentSessions: agentSessions,
        totalAgentTokens: agentTokens,
        totalAgentCost: agentCost,
        totalCommunityMembers: cached?.totalCommunityMembers ?? 0,
        totalCommunityPosts: cached?.totalCommunityPosts ?? 0,
        totalSocialAccounts: socialAccsCount,
        totalSocialPosts: socialPostsCount,
        totalLinks: totalLinksCount,
        activeLinks: activeLinksCount,
        linkClicks7d: linkClicks7,
        installedApps: installed.length > 0 ? installed : (cached?.installedApps ?? []),
        loaded: true,
      };

      setCachedAnalyticsState(state);
      return state;
    } finally {
      _inFlightFetch = null;
    }
  })();

  return _inFlightFetch;
}

// ── Scoped CSS Styles (Global in src/global.css) ──────────────────────────────

export const INSIGHTS_CARD_STYLES = "";
