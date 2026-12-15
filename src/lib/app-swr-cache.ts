// src/lib/app-swr-cache.ts
//
// Unified profile-scoped Stale-While-Revalidate (SWR) data cache, per-tab UI state store,
// scroll-position restorer, and background soft-refresh event bus for Desktop App Tabs.
//
// WHY: Qwik City unmounts route components & layouts on SPA navigation (`nav(targetPath)`).
//      Without synchronous initial cache hydration, revisiting an opened app flashes `loading: true`
//      skeletons and loses table filters/scroll. With synchronous reads + background revalidation:
//      - Re-opening a tab renders cached rows on Frame 0 (zero skeleton flash).
//      - A background fetch runs automatically to pick up changes (including agent edits).
//      - Completed agent tool calls / turns emit targeted invalidations so active & cached tabs stay fresh.

export interface SwrEntry<T = unknown> {
  data: T;
  updatedAt: number;
  stale: boolean;
}

const MAX_CACHE_ENTRIES = 160;
const swrStore = new Map<string, SwrEntry<unknown>>();
const tabUiStateStore = new Map<string, Record<string, unknown>>();
const scrollStore = new Map<string, number>();

let activeProfileId: string | null = null;
const activeSyncKeys = new Map<string, number>();

function effectiveProfile(profileId?: string | null): string {
  if (profileId && profileId.trim().length > 0) return profileId;
  if (activeProfileId && activeProfileId.trim().length > 0) return activeProfileId;
  if (typeof sessionStorage !== "undefined") {
    const winProfile = sessionStorage.getItem("bk-window-profile");
    if (winProfile) return winProfile;
  }
  return "__default__";
}

function makeKey(profileId: string | null | undefined, key: string): string {
  return `${effectiveProfile(profileId)}::${key}`;
}

export function setSwrActiveProfile(profileId: string | null | undefined): void {
  const next = profileId && profileId.trim().length > 0 ? profileId : null;
  if (next && activeProfileId !== next) {
    activeProfileId = next;
  }
}

export function getSwrActiveProfileId(): string | null {
  return effectiveProfile(null) === "__default__" ? null : effectiveProfile(null);
}

export function getSwrEntry<T>(key: string, profileId?: string | null): SwrEntry<T> | null {
  const fullKey = makeKey(profileId, key);
  const entry = swrStore.get(fullKey) as SwrEntry<T> | undefined;
  if (!entry) return null;
  // Refresh LRU order on read
  swrStore.delete(fullKey);
  swrStore.set(fullKey, entry);
  return entry;
}

export function getSwrData<T>(key: string, profileId?: string | null): T | null {
  const entry = getSwrEntry<T>(key, profileId);
  return entry ? entry.data : null;
}

export function isSwrStale(key: string, profileId?: string | null): boolean {
  const entry = getSwrEntry(key, profileId);
  return !entry || entry.stale;
}

export function setSwrData<T>(key: string, data: T, profileId?: string | null): void {
  const fullKey = makeKey(profileId, key);
  if (swrStore.has(fullKey)) {
    swrStore.delete(fullKey);
  } else if (swrStore.size >= MAX_CACHE_ENTRIES) {
    const oldest = swrStore.keys().next().value;
    if (oldest) swrStore.delete(oldest);
  }
  swrStore.set(fullKey, {
    data,
    updatedAt: Date.now(),
    stale: false,
  });
}

export function patchSwrData<T extends object>(
  key: string,
  patch: Partial<T>,
  profileId?: string | null
): void {
  const existing = getSwrData<T>(key, profileId);
  setSwrData<T>(key, { ...(existing || ({} as T)), ...patch }, profileId);
}

/**
 * Mark matching cache entries stale and notify any mounted listeners to soft-refresh.
 * Passing no prefixes (or empty array) invalidates all keys for the active profile.
 */
export function markSwrStale(
  prefixes?: string | string[],
  profileId?: string | null
): void {
  const prof = effectiveProfile(profileId);
  const profPrefix = `${prof}::`;
  const normalized = !prefixes
    ? []
    : Array.isArray(prefixes)
      ? prefixes.filter(Boolean)
      : prefixes
        ? [prefixes]
        : [];

  for (const [fullKey, entry] of swrStore.entries()) {
    if (!fullKey.startsWith(profPrefix)) continue;
    const shortKey = fullKey.slice(profPrefix.length);
    if (
      normalized.length === 0 ||
      normalized.some((p) => shortKey === p || shortKey.startsWith(`${p}:`) || shortKey.startsWith(p))
    ) {
      entry.stale = true;
    }
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("bk-swr-invalidate", {
        detail: {
          profileId: prof,
          prefixes: normalized,
        },
      })
    );
  }
}

export function clearSwrProfile(profileId?: string | null): void {
  const profPrefix = `${effectiveProfile(profileId)}::`;
  for (const key of Array.from(swrStore.keys())) {
    if (key.startsWith(profPrefix)) swrStore.delete(key);
  }
  for (const key of Array.from(tabUiStateStore.keys())) {
    if (key.startsWith(profPrefix)) tabUiStateStore.delete(key);
  }
  for (const key of Array.from(scrollStore.keys())) {
    if (key.startsWith(profPrefix)) scrollStore.delete(key);
  }
}

export function clearAllSwrCaches(): void {
  swrStore.clear();
  tabUiStateStore.clear();
  scrollStore.clear();
}

/**
 * Subscribe a mounted route/layout to background invalidation events.
 * Debounced so rapid multi-tool agent bursts coalesce into one soft refresh.
 */
export function subscribeSwrInvalidate(
  matchPrefixes: string | string[],
  onInvalidate: () => void,
  debounceMs = 180
): () => void {
  if (typeof window === "undefined") return () => {};
  const list = Array.isArray(matchPrefixes) ? matchPrefixes : [matchPrefixes];
  let timer: ReturnType<typeof setTimeout> | null = null;

  const handler = (e: Event) => {
    const detail = (e as CustomEvent<{ profileId?: string; prefixes?: string[] }>).detail;
    const currentProf = effectiveProfile(null);
    if (detail?.profileId && detail.profileId !== currentProf) return;

    const eventPrefixes = detail?.prefixes ?? [];
    const matches =
      eventPrefixes.length === 0 ||
      list.some((target) =>
        eventPrefixes.some(
          (ep) =>
            ep === "*" ||
            target === ep ||
            target.startsWith(`${ep}:`) ||
            ep.startsWith(`${target}:`) ||
            target.startsWith(ep) ||
            ep.startsWith(target)
        )
      );

    if (!matches) return;

    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      onInvalidate();
    }, debounceMs);
  };

  window.addEventListener("bk-swr-invalidate", handler);
  return () => {
    if (timer) clearTimeout(timer);
    window.removeEventListener("bk-swr-invalidate", handler);
  };
}

// ── Background Soft-Refresh Indicator Bus ──────────────────────────────────────

function emitSyncState(): void {
  if (typeof window === "undefined") return;
  let total = 0;
  for (const c of activeSyncKeys.values()) total += c;
  window.dispatchEvent(
    new CustomEvent("bk-swr-sync", {
      detail: {
        count: total,
        keys: Array.from(activeSyncKeys.keys()),
      },
    })
  );
}

export function beginSwrSync(key: string): () => void {
  activeSyncKeys.set(key, (activeSyncKeys.get(key) || 0) + 1);
  emitSyncState();
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    const prev = activeSyncKeys.get(key) || 0;
    if (prev <= 1) {
      activeSyncKeys.delete(key);
    } else {
      activeSyncKeys.set(key, prev - 1);
    }
    emitSyncState();
  };
}

export function getSwrSyncCount(): number {
  let total = 0;
  for (const c of activeSyncKeys.values()) total += c;
  return total;
}

// ── Per-Tab Transient UI State (filters, search, sorting, limits) ──────────────

export function getTabUiState<T extends object>(
  routeKey: string,
  profileId?: string | null
): Partial<T> {
  const fullKey = makeKey(profileId, routeKey);
  return (tabUiStateStore.get(fullKey) as Partial<T> | undefined) || {};
}

export function setTabUiState<T extends object>(
  routeKey: string,
  patch: Partial<T>,
  profileId?: string | null
): void {
  const fullKey = makeKey(profileId, routeKey);
  const current = (tabUiStateStore.get(fullKey) as Partial<T> | undefined) || {};
  tabUiStateStore.set(fullKey, { ...current, ...patch });
}

// ── Frame-Accurate Scroll Capture & Restore ───────────────────────────────────

export function captureAppScroll(fullPath: string, profileId?: string | null): void {
  if (typeof document === "undefined" || !fullPath) return;
  const content = document.querySelector(".app-content") as HTMLElement | null;
  if (!content) return;
  const fullKey = makeKey(profileId, `scroll:${fullPath}`);
  if (content.scrollTop > 0) {
    scrollStore.set(fullKey, content.scrollTop);
  } else {
    scrollStore.delete(fullKey);
  }
}

export function restoreAppScrollWhenReady(fullPath: string, profileId?: string | null): void {
  if (typeof document === "undefined" || typeof window === "undefined" || !fullPath) return;
  const fullKey = makeKey(profileId, `scroll:${fullPath}`);
  const target = scrollStore.get(fullKey);
  if (!target || target <= 0) return;

  const applyScroll = (attempt: number) => {
    const content = document.querySelector(".app-content") as HTMLElement | null;
    if (!content) return;
    const maxScrollable = content.scrollHeight - content.clientHeight;
    if (maxScrollable >= Math.min(target, 40) || attempt >= 10) {
      content.scrollTop = target;
      return;
    }
    requestAnimationFrame(() => applyScroll(attempt + 1));
  };

  requestAnimationFrame(() => requestAnimationFrame(() => applyScroll(0)));
}

// ── Map Agent Tool Names to Affected App Prefixes ──────────────────────────────

export function inferSwrPrefixesFromToolName(toolName?: string): string[] {
  if (!toolName) return [];
  const t = toolName.toLowerCase();

  if (t.includes("sql") || t.includes("sqlite") || t.includes("query_db") || t.includes("bash") || t.includes("shell")) {
    return ["*"];
  }
  if (t.startsWith("crm_") || t.includes("contact_") || t.includes("deal")) return ["crm"];
  if (t.startsWith("inbox_")) return ["inbox", "crm"];
  if (t.startsWith("content_") || t.startsWith("blog_") || t.startsWith("collection_") || t.includes("cms")) {
    return ["content"];
  }
  if (t.startsWith("page_") || t.startsWith("component_")) return ["pages", "content"];
  if (
    t.startsWith("shop_") ||
    t.startsWith("product_") ||
    t.startsWith("inventory_") ||
    t.startsWith("invoice_") ||
    t.includes("restaurant") ||
    t.includes("stays") ||
    t.includes("hotel")
  ) {
    return ["shop", "store", "accounts", "tax"];
  }
  if (t.startsWith("fin_") || t.startsWith("tax_")) return ["accounts", "tax"];
  if (t.startsWith("social_")) return ["social"];
  if (t.startsWith("domain_")) return ["domains"];
  if (t.startsWith("form_")) return ["forms"];
  if (t.startsWith("job_")) return ["jobs"];
  if (t.startsWith("community_")) return ["community"];
  if (t.startsWith("artifact_")) return ["artifacts"];
  if (t.startsWith("automation_")) return ["automations"];
  if (t.startsWith("setting") || t.startsWith("profile_")) return ["settings"];

  return ["*"];
}
