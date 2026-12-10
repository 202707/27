// src/lib/app-tabs.ts
//
// Desktop app-tab registry, route-to-app matching, and per-profile session persistence.
//
// WHAT: Tracks open BusinessKit apps as desktop tabs so users can switch between
//       apps without returning to /apps, always resuming each app's exact lastPath.
// HOW:  Pure UI helpers (no DB or IPC calls). Matches routes by longest prefix
//       among already-open tabs first, falling back to APP_TAB_CATALOG.
//       Stores tabs per active profile in sessionStorage.

export interface OpenAppTab {
  /** Stable app identifier (matches Apps page app id or slug) */
  id: string;
  /** Display name shown on the tab */
  name: string;
  /** Accent hex color for the app indicator dot */
  color: string;
  /** Icon id matching AppsDashboardCardIconId */
  iconId: string;
  /** Canonical entry href for the app */
  baseHref: string;
  /** Additional route prefixes belonging to this app */
  matchPrefixes?: string[];
  /** Exact last route (pathname + search) the user worked on in this app */
  lastPath: string;
  /** Timestamp when opened */
  openedAt: number;
}

export interface AppTabCatalogEntry {
  id: string;
  name: string;
  color: string;
  iconId: string;
  baseHref: string;
  matchPrefixes?: string[];
}

export const APP_TAB_CATALOG: ReadonlyArray<AppTabCatalogEntry> = [
  // Business & POS
  { id: "shop", name: "Shop", color: "#F97316", iconId: "shop", baseHref: "/dashboard/shop" },
  { id: "products", name: "Products", color: "#F97316", iconId: "shop", baseHref: "/dashboard/shop/products/" },
  { id: "restaurant", name: "Restaurant", color: "#F97316", iconId: "shop", baseHref: "/dashboard/shop/restaurant/" },
  { id: "hotel-stays", name: "Hotel / Stays", color: "#D97757", iconId: "shop", baseHref: "/dashboard/shop/stays/" },
  { id: "tax", name: "Tax", color: "#14B8A6", iconId: "tax", baseHref: "/dashboard/tax" },
  { id: "accounts", name: "Accounts", color: "#6366F1", iconId: "accounts", baseHref: "/dashboard/accounts" },
  { id: "payroll", name: "Payroll", color: "#EC4899", iconId: "payroll", baseHref: "/dashboard/payroll" },

  // Marketing
  {
    id: "links",
    name: "Link in Bio",
    color: "#3B82F6",
    iconId: "link-in-bio",
    baseHref: "/dashboard/c/links/",
    matchPrefixes: ["/dashboard/c"],
  },
  { id: "website", name: "Website", color: "#0EA5E9", iconId: "website", baseHref: "/dashboard/pages/" },
  { id: "domains", name: "Domains", color: "#F59E0B", iconId: "website", baseHref: "/dashboard/domains" },
  { id: "crm", name: "CRM", color: "#14B8A6", iconId: "crm", baseHref: "/dashboard/crm/" },
  { id: "social", name: "Social", color: "#8B5CF6", iconId: "social", baseHref: "/dashboard/social" },
  { id: "gsc", name: "GSC", color: "#10B981", iconId: "website", baseHref: "/dashboard/gsc" },
  { id: "affiliate", name: "Affiliate", color: "#A855F7", iconId: "link-in-bio", baseHref: "/affiliate" },
  { id: "ads", name: "Ads", color: "#3B82F6", iconId: "sponsorships", baseHref: "/dashboard/ads/" },

  // Content / Blog
  {
    id: "artifacts",
    name: "Artifacts",
    color: "#6366F1",
    iconId: "artifacts",
    baseHref: "/dashboard/artifacts",
    matchPrefixes: ["/dashboard/artifacts"],
  },
  { id: "content", name: "Content", color: "#10B981", iconId: "blog", baseHref: "/dashboard/content/" },
  { id: "blog", name: "Blog", color: "#22C55E", iconId: "blog", baseHref: "/dashboard/content/blog/" },
  { id: "newsletter", name: "Newsletter", color: "#F43F5E", iconId: "newsletter", baseHref: "/dashboard/content/n/" },
  { id: "notes", name: "Notes", color: "#EAB308", iconId: "notes", baseHref: "/dashboard/content/notes/" },
  { id: "docs", name: "Docs", color: "#6366F1", iconId: "docs", baseHref: "/dashboard/content/docs/" },
  { id: "subscribers", name: "Subscribers", color: "#F43F5E", iconId: "newsletter", baseHref: "/dashboard/content/subscribers" },

  // AI & Customer Engagement
  { id: "inbox", name: "Inbox", color: "#3B82F6", iconId: "newsletter", baseHref: "/dashboard/inbox" },
  { id: "chat-agent", name: "Chat Agent", color: "#06B6D4", iconId: "chat-agent", baseHref: "/dashboard/chat" },
  { id: "agents", name: "Agents", color: "#06B6D4", iconId: "agents", baseHref: "/dashboard/agents" },
  {
    id: "automation",
    name: "Automations",
    color: "#F59E0B",
    iconId: "automation",
    baseHref: "/dashboard/automations/",
    matchPrefixes: ["/dashboard/automations"],
  },
  { id: "forms", name: "Form", color: "#F97316", iconId: "form", baseHref: "/dashboard/forms" },
  { id: "feedback", name: "Feedback", color: "#F59E0B", iconId: "form", baseHref: "/dashboard/feedback" },
  { id: "reviews", name: "Reviews", color: "#F43F5E", iconId: "testimonials", baseHref: "/dashboard/testimonials" },
  { id: "jobs", name: "Jobs", color: "#8B5CF6", iconId: "jobs", baseHref: "/dashboard/jobs" },
  { id: "directory", name: "Directory", color: "#A855F7", iconId: "directory", baseHref: "/dashboard/content/" },

  // Community
  { id: "community", name: "Community", color: "#EC4899", iconId: "community", baseHref: "/dashboard/community" },

  // Store (Digital)
  { id: "store", name: "Store (Digital)", color: "#F59E0B", iconId: "digital-download", baseHref: "/dashboard/store" },
  { id: "downloads", name: "Downloads", color: "#F59E0B", iconId: "digital-download", baseHref: "/dashboard/store/digital-download/" },
  { id: "courses", name: "Courses", color: "#6366F1", iconId: "store-courses", baseHref: "/dashboard/store/courses/" },
  { id: "1-1-meetings", name: "1:1 meetings", color: "#EF4444", iconId: "meetings", baseHref: "/dashboard/store/meeting/" },
  { id: "webinars", name: "webinars", color: "#0EA5E9", iconId: "webinars", baseHref: "/dashboard/store/webinar/" },
  { id: "services", name: "Services", color: "#22C55E", iconId: "services", baseHref: "/dashboard/store/service/" },
  { id: "sponsorships", name: "Sponsorships", color: "#A855F7", iconId: "sponsorships", baseHref: "/dashboard/store/sponsorship/" },
  { id: "events", name: "Events", color: "#F97316", iconId: "events", baseHref: "/dashboard/store/event/" },

  // Other Sidebar Apps
  { id: "media", name: "Media", color: "#64748B", iconId: "listings", baseHref: "/dashboard/media" },
  {
    id: "insights",
    name: "Insights",
    color: "#3B82F6",
    iconId: "website",
    baseHref: "/dashboard/insights",
    matchPrefixes: ["/dashboard/analytics"],
  },
  {
    id: "settings",
    name: "Settings",
    color: "#64748B",
    iconId: "settings",
    baseHref: "/dashboard/settings",
    matchPrefixes: ["/dashboard/settings"],
  },
];

export function slugifyAppId(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function normalizeAppPath(path: string): string {
  const clean = path.split("?")[0].split("#")[0];
  if (clean.length > 1 && clean.endsWith("/")) {
    return clean.slice(0, -1);
  }
  return clean || "/";
}

export function pathMatchesPrefix(pathname: string, prefix: string): boolean {
  const cleanPath = normalizeAppPath(pathname);
  const cleanPrefix = normalizeAppPath(prefix);
  if (cleanPrefix === "/") return cleanPath === "/";
  return cleanPath === cleanPrefix || cleanPath.startsWith(cleanPrefix + "/");
}

function getBestPrefixLength(pathname: string, baseHref: string, matchPrefixes?: string[]): number {
  let best = -1;
  const candidates = [baseHref, ...(matchPrefixes ?? [])];
  for (const p of candidates) {
    if (pathMatchesPrefix(pathname, p)) {
      const len = normalizeAppPath(p).length;
      if (len > best) best = len;
    }
  }
  return best;
}

/** Routes that belong to the shell/auth/deploy rather than an app tab. */
export function isNonAppShellRoute(pathname: string): boolean {
  const clean = normalizeAppPath(pathname);
  return (
    clean === "/" ||
    clean === "/apps" ||
    clean === "/dashboard" ||
    clean.startsWith("/login") ||
    clean.startsWith("/auth") ||
    clean.startsWith("/onboarding") ||
    clean.startsWith("/create-org") ||
    clean.startsWith("/dashboard/deploy") ||
    clean.startsWith("/dashboard/commands")
  );
}

/**
 * Find which already-open tab owns `pathname`, prioritizing the longest matching
 * prefix so sub-apps (e.g. Restaurant inside Shop) keep independent context when
 * explicitly opened, while still keeping sub-routes under Shop when only Shop is open.
 */
export function findMatchingOpenTab(
  tabs: ReadonlyArray<OpenAppTab>,
  pathname: string,
  activeTabId?: string | null
): OpenAppTab | null {
  const clean = normalizeAppPath(pathname);

  // Newsletter owns /dashboard/content/subscribers when Newsletter tab is active and Subscribers isn't separately open
  if (
    activeTabId === "newsletter" &&
    pathMatchesPrefix(clean, "/dashboard/content/subscribers") &&
    !tabs.some((t) => t.id === "subscribers")
  ) {
    const nl = tabs.find((t) => t.id === "newsletter");
    if (nl) return nl;
  }

  // Agents workspace tabs (Automations, Artifacts) stay in Agents tab context unless opened separately
  if (activeTabId === "agents") {
    if (
      pathMatchesPrefix(clean, "/dashboard/automations") &&
      !tabs.some((t) => t.id === "automation")
    ) {
      const ag = tabs.find((t) => t.id === "agents");
      if (ag) return ag;
    }
    if (
      pathMatchesPrefix(clean, "/dashboard/artifacts") &&
      !tabs.some((t) => t.id === "artifacts")
    ) {
      const ag = tabs.find((t) => t.id === "agents");
      if (ag) return ag;
    }
  }

  let bestTab: OpenAppTab | null = null;
  let bestLen = -1;

  for (const tab of tabs) {
    const len = getBestPrefixLength(clean, tab.baseHref, tab.matchPrefixes);
    if (len > bestLen || (len === bestLen && len >= 0 && tab.id === activeTabId)) {
      bestLen = len;
      bestTab = tab;
    }
  }

  return bestTab;
}

/** Look up the canonical catalog app matching `pathname` (longest prefix wins). */
export function findCatalogAppForPath(pathname: string): AppTabCatalogEntry | null {
  const clean = normalizeAppPath(pathname);
  let bestEntry: AppTabCatalogEntry | null = null;
  let bestLen = -1;

  for (const entry of APP_TAB_CATALOG) {
    const len = getBestPrefixLength(clean, entry.baseHref, entry.matchPrefixes);
    if (len > bestLen) {
      bestLen = len;
      bestEntry = entry;
    }
  }

  // Handle custom CMS hubs under /dashboard/content/<slug>
  if (bestEntry && bestEntry.id === "content") {
    const match = clean.match(/^\/dashboard\/content\/([^/]+)/);
    if (match && match[1] && !["collections", "analytics", "settings"].includes(match[1])) {
      const slug = match[1];
      const label = slug
        .split("-")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
      return {
        id: `content-${slug}`,
        name: label,
        color: "#10B981",
        iconId: "blog",
        baseHref: `/dashboard/content/${slug}/`,
      };
    }
  }

  return bestEntry;
}

export type DesktopOs = "mac" | "win" | "linux";

/**
 * Detect whether the current runtime is a real desktop device (macOS / Windows / Linux).
 * Excludes iOS, iPadOS (including desktop Safari/WKWebView UA), Android, and mobile browsers.
 */
export function detectDesktopEnvironment(): { isDesktop: boolean; os: DesktopOs | null } {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return { isDesktop: false, os: null };
  }

  const ua = navigator.userAgent || "";
  const platform = (navigator as any).userAgentData?.platform || navigator.platform || "";

  const isTouchOrMobile =
    /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(ua) ||
    (typeof navigator.maxTouchPoints === "number" && navigator.maxTouchPoints > 2 && /Macintosh/i.test(ua));

  if (isTouchOrMobile) {
    return { isDesktop: false, os: null };
  }

  const combined = `${ua} ${platform}`.toLowerCase();
  if (combined.includes("mac")) return { isDesktop: true, os: "mac" };
  if (combined.includes("win")) return { isDesktop: true, os: "win" };
  if (combined.includes("linux") || combined.includes("x11")) return { isDesktop: true, os: "linux" };

  return { isDesktop: false, os: null };
}

function tabsStorageKey(profileId: string | null): string {
  return `bk-app-tabs-${profileId || "default"}`;
}

function activeTabStorageKey(profileId: string | null): string {
  return `bk-active-app-tab-${profileId || "default"}`;
}

export function loadAppTabs(profileId: string | null): OpenAppTab[] {
  if (typeof sessionStorage === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(tabsStorageKey(profileId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (t): t is OpenAppTab =>
        t &&
        typeof t.id === "string" &&
        typeof t.name === "string" &&
        typeof t.baseHref === "string" &&
        typeof t.lastPath === "string"
    );
  } catch {
    return [];
  }
}

export function saveAppTabs(profileId: string | null, tabs: OpenAppTab[], activeTabId?: string | null): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(tabsStorageKey(profileId), JSON.stringify(tabs));
    if (activeTabId !== undefined) {
      if (activeTabId) {
        sessionStorage.setItem(activeTabStorageKey(profileId), activeTabId);
      } else {
        sessionStorage.removeItem(activeTabStorageKey(profileId));
      }
    }
  } catch {
    // ignore storage quota errors
  }
}

export function loadActiveAppTabId(profileId: string | null): string | null {
  if (typeof sessionStorage === "undefined") return null;
  try {
    return sessionStorage.getItem(activeTabStorageKey(profileId));
  } catch {
    return null;
  }
}
