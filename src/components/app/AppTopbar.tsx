// src/components/app/AppTopbar.tsx
//
// WHAT:  Fixed topbar — same position as before (top: 2rem, left: 3rem, right: 0).
//        Right slot changes based on route:
//          /dashboard/c/* → Hide On Profile toggle + SEO button + Eye preview
//          /apps          → grid / list view toggle
//          everything else → <Slot name="actions" />
//
// HOW:   Reads AppContext (profile name, viewMode).
//        Reads CategoryCtx (isHidden, seoOpen, categorySlug, profileSlug).
//        Eye icon uses catCtx.profileSlug if set, falls back to active profile.slug.
//        No prop drilling. No data fetching.

import { component$, $, useSignal, useVisibleTask$, useContext } from "@builder.io/qwik";
import { useLocation, useNavigate, Link } from "@builder.io/qwik-city";
import { LuLayoutGrid, LuList, LuEye, LuRefreshCw, LuBarChart2, LuPanelLeft, LuBot, LuDatabase, LuSearch, LuX, LuMenu, LuLaptop, LuTablet, LuSmartphone, LuPlus, LuArrowLeft, LuArrowRight } from "@qwikest/icons/lucide";
import { useAppContext } from "~/lib/app-context";
import { type DesktopOs, detectDesktopEnvironment, saveAppTabs } from "~/lib/app-tabs";
import { captureRouteDomDraft, hasUnsavedOpenModal } from "~/lib/app-drafts";
import { captureAppScroll, markSwrStale } from "~/lib/app-swr-cache";
import { IconForId } from "~/components/AppsDashboardCard";
import { useCategoryCtx } from "~/lib/category-context";
import { CommunityCtx } from "~/lib/community-context";
import { StoreTabs } from "~/components/StoreTabs";
import { ContentTabs } from "~/components/ContentTabs";
import { JobTabs } from "~/components/JobTabs";
import { FormTabs } from "~/components/FormTabs";
import { FormsBuilderActions } from "~/components/app/FormsBuilderActions";
import { FormsSubmissionsActions } from "./FormsSubmissionsActions";
import { FormsResultsActions } from "./FormsResultsActions";
import { useFormsBuilderCtx } from "~/lib/forms-builder-context";
import { CommunityTabs } from "~/components/community/CommunityTabs";
import { SocialTabs } from "~/components/social/SocialTabs";
import { SettingTabs } from "~/components/SettingTabs";
import { CrmTabs } from "~/components/crm/CrmTabs";
import { PagesEditActions } from "~/components/app/PagesEditActions";
import { ProductTabs } from "~/components/shop/ProductTabs";
import { POTabs } from "~/components/shop/POTabs";
import { RestaurantTabs } from "~/components/shop/restaurant/RestaurantTabs";
import { StaysTabs } from "~/components/shop/stays/StaysTabs";
import { AccountTabs } from "~/components/account/AccountTabs";
import { TaxTabs } from "~/components/account/TaxTabs";
import { MediaTabs } from "~/components/media/MediaTabs";
import { AgentTabs } from "~/components/agents/AgentTabs";
import { NotificationBell } from "~/components/agents/NotificationBell";
import { DomainTabs } from "~/components/DomainTabs";
import { InboxTabs } from "~/components/inbox/InboxTabs";
import { ShopStaffSelector } from "~/components/shop/ShopStaffSelector";

const AppsIcon = (props: { style?: string }) => (
  <svg
    width="43" height="38" viewBox="0 0 43 38" fill="none"
    xmlns="http://www.w3.org/2000/svg"
    style={props.style}
  >
    <path
      fill-rule="evenodd" clip-rule="evenodd"
      d="M34.2 36.3C34.9 37.6 36.5 38 37.8 37.3C39.1 36.6 39.5 34.9 38.8 33.7L36.1 29H40C41.5 29 42.7 27.8 42.7 26.4C42.7 24.9 41.5 23.7 40 23.7H33L25.3 10.4C24 12.1 22.7 14.4 23.2 17.3L34.2 36.3ZM18.3 8.8L15.5 4C14.8 2.7 15.2 1.1 16.5 0.4C17.8 -0.4 19.4 0.1 20.1 1.3L21.3 3.4L22.5 1.3C23.3 0.1 24.9 -0.4 26.2 0.4C27.5 1.1 27.9 2.7 27.2 4L15.8 23.7H24.5C26.1 24.2 27.3 26 27.3 27.7C27.3 28.1 27.2 28.5 27.1 29H2.7C1.2 29 0 27.8 0 26.4C0 24.9 1.2 23.7 2.7 23.7H9.6L18.3 8.8ZM8 30C9.1 30 10.1 30.6 11.2 31.6L8.5 36.3C7.8 37.6 6.1 38 4.9 37.3C3.6 36.6 3.1 34.9 3.9 33.7L5.8 30.3C6.3 30.2 6.6 30.1 6.9 30.1C7.2 30 7.5 30 8 30Z"
      fill="currentColor"
    />
  </svg>
);

interface AppTopbarProps {
  title?: string;
  breadcrumb?: string[];
  showDesktopAppTabs?: boolean;
}

function isNewerVersion(latestTag: string, currentVer: string): boolean {
  const cleanLatest = latestTag.replace(/^v/, "").trim();
  const cleanCurrent = currentVer.replace(/^v/, "").trim();
  if (!cleanLatest || !cleanCurrent) return false;
  if (cleanLatest === cleanCurrent) return false;

  const latestParts = cleanLatest.split(".").map((n) => parseInt(n, 10) || 0);
  const currentParts = cleanCurrent.split(".").map((n) => parseInt(n, 10) || 0);

  const len = Math.max(latestParts.length, currentParts.length);
  for (let i = 0; i < len; i++) {
    const l = latestParts[i] ?? 0;
    const c = currentParts[i] ?? 0;
    if (l > c) return true;
    if (l < c) return false;
  }
  return false;
}

function getOsDownloadInfo(tag = "v0.0.36", assets: any[] = []): { osName: string; url: string; ext: string } {
  const cleanTag = tag.startsWith("v") ? tag : `v${tag}`;
  const version = cleanTag.replace(/^v/, "");

  if (typeof navigator === "undefined") {
    return {
      osName: "macOS (Apple Silicon)",
      url: `https://github.com/businesskitai/businesskit/releases/download/${cleanTag}/BusinessKit_${version}_aarch64.dmg`,
      ext: ".dmg",
    };
  }
  const ua = navigator.userAgent.toLowerCase();
  const platform = (navigator as any).userAgentData?.platform?.toLowerCase() || navigator.platform?.toLowerCase() || "";

  if (ua.includes("mac") || platform.includes("mac")) {
    let isIntel = false;
    try {
      if (typeof document !== "undefined") {
        const canvas = document.createElement("canvas");
        const gl = canvas.getContext("webgl");
        if (gl) {
          const dbg = gl.getExtension("WEBGL_debug_renderer_info");
          if (dbg) {
            const renderer = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL).toLowerCase();
            if (renderer.includes("intel") && !renderer.includes("apple")) {
              isIntel = true;
            }
          }
        }
      }
    } catch {
      // fallback
    }

    const dmgAsset = assets.find((a: any) =>
      typeof a.name === "string" &&
      a.name.endsWith(".dmg") &&
      (isIntel ? a.name.includes("x64") : a.name.includes("aarch64"))
    ) || assets.find((a: any) => typeof a.name === "string" && a.name.endsWith(".dmg"));

    const url = dmgAsset?.browser_download_url ||
      `https://github.com/businesskitai/businesskit/releases/download/${cleanTag}/BusinessKit_${version}_${isIntel ? "x64" : "aarch64"}.dmg`;

    return {
      osName: isIntel ? "macOS (Intel)" : "macOS (Apple Silicon)",
      url,
      ext: ".dmg",
    };
  } else if (ua.includes("win") || platform.includes("win")) {
    const exeAsset = assets.find((a: any) =>
      typeof a.name === "string" &&
      (a.name.endsWith(".exe") || a.name.endsWith(".msi"))
    );
    const url = exeAsset?.browser_download_url ||
      `https://github.com/businesskitai/businesskit/releases/download/${cleanTag}/BusinessKit_${version}_x64-setup.exe`;
    return {
      osName: "Windows",
      url,
      ext: ".exe",
    };
  } else if (ua.includes("linux") || platform.includes("linux")) {
    const linuxAsset = assets.find((a: any) =>
      typeof a.name === "string" &&
      (a.name.endsWith(".AppImage") || a.name.endsWith(".deb"))
    );
    const url = linuxAsset?.browser_download_url ||
      `https://github.com/businesskitai/businesskit/releases/download/${cleanTag}/BusinessKit_${version}_amd64.AppImage`;
    return {
      osName: "Linux",
      url,
      ext: ".AppImage",
    };
  } else if (ua.includes("android")) {
    const apkAsset = assets.find((a: any) =>
      typeof a.name === "string" && a.name.endsWith(".apk")
    );
    const url = apkAsset?.browser_download_url ||
      `https://github.com/businesskitai/businesskit/releases/download/${cleanTag}/app-universal-release.apk`;
    return {
      osName: "Android",
      url,
      ext: ".apk",
    };
  }
  return {
    osName: "Latest Release",
    url: `https://github.com/businesskitai/businesskit/releases/tag/${cleanTag}`,
    ext: "",
  };
}

function categoryLabel(slug: string): string {
  const map: Record<string, string> = {
    links: "Links", about: "About", landing: "Landing", all: "All Links",
    books: "Books", courses: "Courses", events: "Events", gallery: "Gallery",
    faqs: "FAQs", feed: "Feed", gears: "Gears", groups: "Groups",
    movies: "Movies", music: "Music", news: "News", newsletter: "Newsletter",
    portfolio: "Portfolio", shop: "Shop", startups: "Startups",
    tools: "Tools", wears: "Wears", store: "Store", downloads: "Downloads",
  };
  return map[slug] ?? (slug.charAt(0).toUpperCase() + slug.slice(1));
}

export default component$<AppTopbarProps>(({ title = "Dashboard", breadcrumb, showDesktopAppTabs = false }) => {
  const ctx = useAppContext();
  const catCtx = useCategoryCtx();
  const commCtx = useContext(CommunityCtx);
  const loc = useLocation();
  const nav = useNavigate();

  const isApps = loc.url.pathname.startsWith("/apps");
  const isInsights = loc.url.pathname.startsWith("/dashboard/insights") || loc.url.pathname === "/dashboard/analytics" || loc.url.pathname === "/dashboard/analytics/";
  const isCatPage = loc.url.pathname.startsWith("/dashboard/c/");
  const isAnalytics = loc.url.pathname.includes("/analytics") && !isInsights;
  const isBillingAnalytics = loc.url.pathname.includes("/billing/analytics");
  const isForms = loc.url.pathname.startsWith("/dashboard/forms");
  // Forms detail sub-routes
  const isFormsDetail = isForms && /\/dashboard\/forms\/[^/]+\/(edit|submissions|summary|analytics)/.test(loc.url.pathname);
  const isFormsEdit = isForms && loc.url.pathname.includes("/edit");
  const isFormsSubmissions = isForms && loc.url.pathname.includes("/submissions");
  const isFormsSummary = isForms && loc.url.pathname.includes("/summary");
  const isCommunity = loc.url.pathname.startsWith("/dashboard/community/");
  const isSocial = loc.url.pathname.startsWith("/dashboard/social");
  const isCrm = loc.url.pathname.startsWith("/dashboard/crm");
  const isCrmDeals = loc.url.pathname === "/dashboard/crm/deals" || loc.url.pathname === "/dashboard/crm/deals/";
  const isPagesEdit = loc.url.pathname.includes("/dashboard/pages/") && loc.url.pathname.includes("/edit");
  const isAccounts = loc.url.pathname.startsWith("/dashboard/accounts");
  const isTax = loc.url.pathname.startsWith("/dashboard/tax");

  // Safe: root layout always provides this context
  const rootBuilder = useFormsBuilderCtx();

  const lastUpdated = useSignal<string | null>(null);
  const isRefreshing = useSignal(false);
  const dynamicBreadcrumb = useSignal<string[] | null>(null);
  const topbarStaffId = useSignal<string | null>(null);
  const currentAppVersion = useSignal("0.0.36");
  const latestReleaseTag = useSignal<string | null>(null);
  const hasUpdate = useSignal(false);
  const latestReleaseAssets = useSignal<any[]>([]);
  const nativeUpdateInfo = useSignal<{
    os: string;
    arch: string;
    display_name: string;
    file_name: string;
    download_url: string;
    latest_version: string;
    current_version: string;
    has_update: boolean;
  } | null>(null);

  const pagesDeviceMode = useSignal<"desktop" | "tablet" | "mobile">("desktop");
  const desktopOs = useSignal<DesktopOs | null>(null);
  const isWin7Desktop = useSignal(false);
  const isHoveringTabs = useSignal(false);
  const isPointerInZone = useSignal(false);
  const isFlashVisible = useSignal(false);
  const recentlyOpenedId = useSignal<string | null>(null);
  const isBackgroundSyncing = useSignal(false);
  const isRouteRefreshing = useSignal(false);
  const pendingTabSwitch = useSignal<{ tabId: string | null; path: string } | null>(null);
  const setPagesDeviceMode = $((mode: "desktop" | "tablet" | "mobile") => {
    pagesDeviceMode.value = mode;
    if (typeof window !== "undefined") {
      localStorage.setItem("bk-pages-device-mode", mode);
      document.dispatchEvent(new CustomEvent('page-device-mode', { detail: mode }));
    }
  });

  // Desktop-only detection + smooth macOS-style top-edge hover reveal
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    if (!showDesktopAppTabs) return;
    const env = detectDesktopEnvironment();
    desktopOs.value = env.isDesktop ? env.os : null;
    if (!env.isDesktop || !env.os) return;

    isWin7Desktop.value = document.documentElement.classList.contains("is-win7");

    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    const clearHideTimer = () => {
      if (hideTimer !== null) {
        clearTimeout(hideTimer);
        hideTimer = null;
      }
    };

    const leftSafePx = env.os === "mac" ? 88 : 132;
    const rightSafePx = env.os === "mac" ? 24 : 148;

    const scheduleHide = () => {
      if (hideTimer !== null) return;
      hideTimer = setTimeout(() => {
        hideTimer = null;
        if (!isPointerInZone.value) {
          isHoveringTabs.value = false;
        }
      }, 180);
    };

    const onMouseMove = (e: MouseEvent) => {
      if (ctx.openAppTabs.value.length === 0) return;

      const inHorizontalSpan = e.clientX >= leftSafePx && e.clientX <= window.innerWidth - rightSafePx;
      const inTriggerBand = e.clientY >= 0 && e.clientY <= 44 && inHorizontalSpan;
      const inKeepBand = isHoveringTabs.value && e.clientY >= 0 && e.clientY <= 52 && inHorizontalSpan;

      if (inTriggerBand || inKeepBand) {
        clearHideTimer();
        isPointerInZone.value = true;
        if (!isHoveringTabs.value) {
          isHoveringTabs.value = true;
        }
      } else {
        isPointerInZone.value = false;
        if (isHoveringTabs.value) {
          scheduleHide();
        }
      }
    };

    const onDocMouseLeave = () => {
      isPointerInZone.value = false;
      if (isHoveringTabs.value) {
        scheduleHide();
      }
    };

    const onSwrSync = (e: Event) => {
      const count = (e as CustomEvent<{ count?: number }>).detail?.count ?? 0;
      isBackgroundSyncing.value = count > 0;
    };

    window.addEventListener("mousemove", onMouseMove, { passive: true });
    document.addEventListener("mouseleave", onDocMouseLeave);
    window.addEventListener("bk-swr-sync", onSwrSync);
    cleanup(() => {
      clearHideTimer();
      window.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseleave", onDocMouseLeave);
      window.removeEventListener("bk-swr-sync", onSwrSync);
    });
  });

  // Reveal animation when an app opens as a tab → hold briefly → disappear
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track, cleanup }) => {
    const nonce = track(() => ctx.appTabsRevealNonce.value);
    if (nonce <= 0) return;
    if (!desktopOs.value || ctx.openAppTabs.value.length === 0) return;

    isFlashVisible.value = true;
    recentlyOpenedId.value = ctx.activeAppTabId.value;

    const hideTimer = setTimeout(() => {
      isFlashVisible.value = false;
      recentlyOpenedId.value = null;
    }, 2200);

    cleanup(() => clearTimeout(hideTimer));
  });

  // Sync visibility to AppContext so TitleBar fades its center title cleanly
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    if (!showDesktopAppTabs) return;
    const os = track(() => desktopOs.value);
    const count = track(() => ctx.openAppTabs.value.length);
    const hovering = track(() => isHoveringTabs.value);
    const flashing = track(() => isFlashVisible.value);
    const pending = track(() => pendingTabSwitch.value);
    ctx.appTabsBarVisible.value = Boolean(os && count > 0 && (hovering || flashing || pending !== null));
  });

  const executeTabSwitch$ = $((tabId: string | null, targetPath: string) => {
    pendingTabSwitch.value = null;
    const currentFullPath = `${loc.url.pathname}${loc.url.search}`;
    captureAppScroll(currentFullPath, ctx.activeProfileId.value);
    captureRouteDomDraft(ctx.activeProfileId.value, currentFullPath);
    ctx.activeAppTabId.value = tabId;
    saveAppTabs(ctx.activeProfileId.value, ctx.openAppTabs.value, tabId);
    nav(targetPath);
  });

  const requestTabSwitch$ = $((tabId: string | null, targetPath: string) => {
    const currentFullPath = `${loc.url.pathname}${loc.url.search}`;
    if (tabId !== null && ctx.activeAppTabId.value === tabId && currentFullPath === targetPath) {
      return;
    }
    if (hasUnsavedOpenModal()) {
      pendingTabSwitch.value = { tabId, path: targetPath };
      isHoveringTabs.value = true;
      return;
    }
    executeTabSwitch$(tabId, targetPath);
  });

  const handleZoneEnter$ = $(() => {
    if (!desktopOs.value || ctx.openAppTabs.value.length === 0) return;
    isPointerInZone.value = true;
    isHoveringTabs.value = true;
  });

  const handleZoneLeave$ = $(() => {
    isPointerInZone.value = false;
    setTimeout(() => {
      if (!isPointerInZone.value) {
        isHoveringTabs.value = false;
      }
    }, 180);
  });

  const handleRefreshCurrentRoute$ = $(() => {
    isRouteRefreshing.value = true;
    markSwrStale();
    ctx.routeRefreshNonce.value = ctx.routeRefreshNonce.value + 1;
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("bk-route-refresh", { detail: { pathname: loc.url.pathname } }));
    }
    setTimeout(() => {
      isRouteRefreshing.value = false;
    }, 550);
  });

  const handleCloseAppTab$ = $((tabId: string) => {
    const current = ctx.openAppTabs.value;
    const idx = current.findIndex((t) => t.id === tabId);
    if (idx === -1) return;

    const nextTabs = current.filter((t) => t.id !== tabId);
    const wasActive = ctx.activeAppTabId.value === tabId;

    let nextActiveId = ctx.activeAppTabId.value;
    let nextRoute: string | null = null;

    if (wasActive) {
      const fallback = nextTabs[idx] ?? nextTabs[idx - 1] ?? null;
      nextActiveId = fallback ? fallback.id : null;
      nextRoute = fallback ? fallback.lastPath : "/apps";
    }

    ctx.openAppTabs.value = nextTabs;
    ctx.activeAppTabId.value = nextActiveId;
    saveAppTabs(ctx.activeProfileId.value, nextTabs, nextActiveId);

    if (nextTabs.length === 0) {
      isHoveringTabs.value = false;
      isFlashVisible.value = false;
      isPointerInZone.value = false;
    }

    if (nextRoute) {
      nav(nextRoute);
    }
  });

  // Fetch running app version and check latest GitHub release once per window session
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    if (typeof window !== "undefined") {
      if ((window as any).__bkTopbarUpdateChecked) return;
      (window as any).__bkTopbarUpdateChecked = true;
    }
    try {
      // Query native updater module (accurate OS + Arch detection from Rust)
      try {
        const { invoke } = await import("@tauri-apps/api/core");
        const info: any = await invoke("get_update_download_info");
        if (info) {
          nativeUpdateInfo.value = info;
          if (info.current_version) currentAppVersion.value = info.current_version;
          if (info.latest_version) latestReleaseTag.value = info.latest_version;
          if (info.has_update) hasUpdate.value = true;
        }
      } catch {
        // browser / non-tauri context fallback
      }

      try {
        const { getVersion } = await import("@tauri-apps/api/app");
        const ver = await getVersion();
        if (ver) currentAppVersion.value = ver;
      } catch {
        // browser / non-tauri context
      }

      // Check updater plugin first if available
      try {
        const { check } = await import("@tauri-apps/plugin-updater");
        const update = await check();
        if (update && update.available) {
          hasUpdate.value = true;
          if (update.version) {
            latestReleaseTag.value = update.version.startsWith("v") ? update.version : `v${update.version}`;
          }
        }
      } catch {
        // updater plugin check fallback
      }

      const res = await fetch("https://api.github.com/repos/businesskitai/businesskit/releases/latest");
      if (res.ok) {
        const data = await res.json();
        if (data && data.tag_name) {
          latestReleaseTag.value = data.tag_name;
          if (isNewerVersion(data.tag_name, currentAppVersion.value)) {
            hasUpdate.value = true;
          }
        }
        if (data && Array.isArray(data.assets)) {
          latestReleaseAssets.value = data.assets;
        }
      }
    } catch (e) {
      console.error("Failed to check for updates:", e);
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(() => {
    if (typeof window !== "undefined") {
      const savedMode = localStorage.getItem("bk-pages-device-mode") as "desktop" | "tablet" | "mobile" | null;
      let initialMode = savedMode;
      if (!initialMode || !["desktop", "tablet", "mobile"].includes(initialMode)) {
        if (window.innerWidth <= 640) initialMode = "mobile";
        else if (window.innerWidth <= 1024) initialMode = "tablet";
        else initialMode = "desktop";
      }
      pagesDeviceMode.value = initialMode;
    }

    const handler = (e: any) => {
      if (e.detail && e.detail.pageTitle) {
        dynamicBreadcrumb.value = ["Pages", e.detail.pageTitle];
      }
    };
    const deviceHandler = (e: any) => {
      if (e.detail && ["desktop", "tablet", "mobile"].includes(e.detail)) {
        pagesDeviceMode.value = e.detail;
      }
    };
    const keyHandler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        ctx.agentChatOpen.value = !ctx.agentChatOpen.value;
        localStorage.setItem("bk-agent-chat-open", ctx.agentChatOpen.value ? "true" : "false");
      }
    };
    const openChatHandler = () => {
      ctx.agentChatOpen.value = true;
      localStorage.setItem("bk-agent-chat-open", "true");
    };

    document.addEventListener('page-status', handler);
    document.addEventListener('page-device-mode', deviceHandler);
    window.addEventListener('keydown', keyHandler);
    window.addEventListener('open-agent-chat', openChatHandler);

    return () => {
      document.removeEventListener('page-status', handler);
      document.removeEventListener('page-device-mode', deviceHandler);
      window.removeEventListener('keydown', keyHandler);
      window.removeEventListener('open-agent-chat', openChatHandler);
    };
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    track(() => loc.url.pathname);
    dynamicBreadcrumb.value = null;
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track, cleanup }) => {
    const currentPath = track(() => loc.url.pathname);
    const isInsightsPage = currentPath.startsWith("/dashboard/insights") || currentPath === "/dashboard/analytics" || currentPath === "/dashboard/analytics/";
    if (!currentPath.includes("/analytics") && !isInsightsPage) {
      lastUpdated.value = null;
      return;
    }

    const fetchLastUpdated = async () => {
      try {
        const { invoke } = await import("@tauri-apps/api/core");
        if (isBillingAnalytics) {
          // Get last_aggregated_at from billing analytics row
          const data: any = await invoke("shop_get_billing_analytics", {});
          if (data && data.last_aggregated_at && data.last_aggregated_at !== "never") {
            const dt = new Date(data.last_aggregated_at);
            const fDate = dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
            const fTime = dt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
            lastUpdated.value = `${fDate}, ${fTime}`;
          } else {
            lastUpdated.value = null;
          }
        } else {
          const profileData: any = await invoke("get_profile_analytics");
          if (profileData && profileData.last_aggregated_at && profileData.last_aggregated_at > 0) {
            const date = new Date(profileData.last_aggregated_at * 1000);
            const formattedDate = date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
            const formattedTime = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
            lastUpdated.value = `${formattedDate}, ${formattedTime}`;
          } else {
            const now = new Date();
            const formattedDate = now.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
            const formattedTime = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
            lastUpdated.value = `${formattedDate}, ${formattedTime}`;
          }
        }
      } catch (e: any) {
        console.error(e);
        const now = new Date();
        const formattedDate = now.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
        const formattedTime = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
        lastUpdated.value = `${formattedDate}, ${formattedTime}`;
      }
    };

    await fetchLastUpdated();

    const handleRefreshEvent = () => {
      fetchLastUpdated();
    };
    window.addEventListener("analytics-refresh", handleRefreshEvent);
    cleanup(() => {
      window.removeEventListener("analytics-refresh", handleRefreshEvent);
    });
  });


  // Profile slug for preview — use context value (set by category page) or fall back
  const activeProfile = ctx.profiles.value.find((p) => p.id === ctx.activeProfileId.value);
  const profileSlugFb = activeProfile?.slug ?? "";
  const profileSlug = catCtx.profileSlug.value || profileSlugFb;
  const categorySlug = catCtx.categorySlug.value || loc.url.pathname.split("/").pop() || "links";

  const licenseExpired =
    ctx.license.value !== null &&
    (ctx.license.value.status === "cancelled" || ctx.license.value.status === "grace");



  // TopBar height = 3.2rem (mobile) / 3.4rem (desktop) + safe area inset. Sticky so it stays visible while scrolling.
  // Left = 0 (width 100%) — app-main already has margin-left so no need to offset here.
  const topbarStyle = `
    position: sticky;
    top: 0;
    left: 0;
    right: 0;
    z-index: 30;
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: calc(var(--header-box-height, 3.4rem) + env(safe-area-inset-top, 0px));
    min-height: calc(var(--header-box-height, 3.4rem) + env(safe-area-inset-top, 0px));
    max-height: calc(var(--header-box-height, 3.4rem) + env(safe-area-inset-top, 0px));
    padding-top: env(safe-area-inset-top, 0px);
    padding-left: var(--topbar-padding-x, 1.5rem);
    padding-right: var(--topbar-padding-x, 1.5rem);
    background: var(--surface-2);
    border-bottom: 1px solid var(--border);
    box-sizing: border-box;
    flex-shrink: 0;
  `;

  return (
    <>
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes bk-pulse {
          0% { transform: scale(0.9); opacity: 0.9; }
          70%, 100% { transform: scale(2.4); opacity: 0; }
        }
        @keyframes bk-app-tab-pop {
          0% { opacity: 0; transform: translateY(-4px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        .bk-app-tabs-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          height: var(--titlebar-height, 2.1rem);
          z-index: 410;
          display: flex;
          align-items: flex-start;
          pointer-events: none;
          box-sizing: border-box;
        }
        .bk-app-tabs-overlay.is-win7-mode {
          top: 0;
          height: 2.1rem;
        }
        .bk-app-tabs-center {
          flex: 1;
          min-width: 0;
          height: 100%;
          display: flex;
          align-items: stretch;
          justify-content: flex-start;
          pointer-events: none;
        }
        .bk-app-tabs-pill {
          display: inline-flex;
          align-items: center;
          gap: 0;
          max-width: 100%;
          height: 100%;
          padding: 0 0.25rem;
          border-radius: 0;
          background: transparent;
          border: none;
          box-shadow: none;
          overflow-x: auto;
          scrollbar-width: none;
          -webkit-app-region: no-drag;
          opacity: 0;
          transform: translate3d(0, -100%, 0);
          will-change: transform, opacity;
          pointer-events: none;
          transition: transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 210ms cubic-bezier(0.22, 1, 0.36, 1);
          box-sizing: border-box;
        }
        .bk-app-tabs-pill::-webkit-scrollbar {
          display: none;
        }
        .bk-app-tabs-pill.is-visible {
          opacity: 1;
          transform: translate3d(0, 0, 0);
          pointer-events: auto;
        }
        .bk-app-tabs-nav {
          display: inline-flex;
          align-items: center;
          height: calc(1.42rem + 2px);
          border-radius: 9999px;
          border: 1px solid var(--border);
          background: var(--surface-2);
          overflow: hidden;
          margin-right: 0.35rem;
          flex-shrink: 0;
          box-sizing: border-box;
        }
        .bk-app-tabs-nav-divider {
          width: 1px;
          height: 0.78rem;
          background: var(--border);
          flex-shrink: 0;
        }
        .bk-app-tabs-nav-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 1.45rem;
          height: 100%;
          border: none;
          background: transparent;
          color: var(--text-secondary);
          cursor: pointer;
          padding: 0;
          flex-shrink: 0;
          transition: color 140ms ease, background 140ms ease;
        }
        .bk-app-tabs-nav-btn:hover {
          color: var(--text-primary);
          background: var(--surface-3);
        }
        .bk-app-tab-item {
          position: relative;
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          height: 1.48rem;
          padding: 0 0.6rem;
          border-radius: 0;
          border: none;
          background: transparent;
          box-shadow: none;
          color: var(--text-secondary);
          font-size: 0.72rem;
          font-weight: 500;
          cursor: pointer;
          white-space: nowrap;
          flex-shrink: 0;
          transition: color 140ms ease;
          box-sizing: border-box;
        }
        .bk-app-tab-item + .bk-app-tab-item::before {
          content: "";
          position: absolute;
          left: 0;
          top: 50%;
          transform: translateY(-50%);
          width: 1px;
          height: 0.85rem;
          background: var(--border);
          pointer-events: none;
        }
        .bk-app-tab-item:hover {
          background: transparent;
          color: var(--text-primary);
        }
        .bk-app-tab-item.is-active {
          background: transparent;
          color: var(--text-primary);
          font-weight: 600;
          border: none;
          box-shadow: none;
        }
        .bk-app-tab-sync-dot {
          width: 5px;
          height: 5px;
          border-radius: 999px;
          background: var(--accent);
          opacity: 0.85;
          flex-shrink: 0;
          animation: bk-tab-sync-pulse 1.1s ease-in-out infinite;
        }
        @keyframes bk-tab-sync-pulse {
          0%, 100% { opacity: 0.35; transform: scale(0.85); }
          50% { opacity: 1; transform: scale(1.1); }
        }
        .bk-app-tab-item.is-newly-opened {
          animation: bk-app-tab-pop 340ms cubic-bezier(0.16, 1, 0.3, 1);
        }
        .bk-app-tab-leading {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 0.9rem;
          height: 0.9rem;
          flex-shrink: 0;
        }
        .bk-app-tab-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          transition: opacity 120ms ease;
        }
        .bk-app-tab-item:hover .bk-app-tab-icon {
          opacity: 0;
        }
        .bk-app-tab-close {
          position: absolute;
          inset: 0;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 0.9rem;
          height: 0.9rem;
          border-radius: 0;
          border: none;
          background: transparent;
          color: var(--text-secondary);
          opacity: 0;
          pointer-events: none;
          cursor: pointer;
          padding: 0;
          flex-shrink: 0;
          transition: color 120ms ease, opacity 120ms ease;
        }
        .bk-app-tab-item:hover .bk-app-tab-close {
          opacity: 0.85;
          pointer-events: auto;
        }
        .bk-app-tab-close:hover {
          background: transparent;
          color: var(--text-primary);
          opacity: 1 !important;
        }
        .bk-app-tabs-add {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 1.38rem;
          height: 1.38rem;
          border: none;
          background: transparent;
          color: var(--text-secondary);
          text-decoration: none;
          cursor: pointer;
          padding: 0;
          margin-left: 0.1rem;
          flex-shrink: 0;
          transition: color 140ms ease;
        }
        .bk-app-tabs-add:hover {
          background: transparent;
          color: var(--text-primary);
        }
        .bk-topbar-logo {
          display: none !important;
          align-items: center;
          justify-content: center;
        }
        .bk-topbar-logo.is-sidebar-hidden {
          display: flex !important;
        }
        .topbar-apps-btn {
          display: none !important;
          align-items: center;
          justify-content: center;
        }
        .topbar-apps-btn.is-sidebar-hidden {
          display: inline-flex !important;
        }
        .panel-sidebar-toggle-btn {
          display: inline-flex !important;
        }
        .mobile-only-menu-btn {
          display: none !important;
        }
        @media (max-width: 768px) {
          .bk-topbar-logo {
            display: flex !important;
          }
          .topbar-apps-btn {
            display: inline-flex !important;
          }
          .panel-sidebar-toggle-btn {
            display: none !important;
          }
          .mobile-only-menu-btn {
            display: inline-flex !important;
          }
          .topbar-page-edit-title {
            display: none !important;
          }
          .bk-app-tabs-overlay {
            display: none !important;
          }
        }
      `}</style>

      {/* Desktop-only Hover App Tabs Bar (leaves left/right space for macOS ●●● and Win/Linux [—][□][×] controls) */}
      {showDesktopAppTabs && desktopOs.value && ctx.openAppTabs.value.length > 0 && (
        <div
          class={`bk-app-tabs-overlay ${isWin7Desktop.value ? "is-win7-mode" : ""}`}
          aria-label="Open apps"
        >
          {/* Left reserved spacer for macOS traffic lights or Win/Linux titlebar brand */}
          <div
            style={`flex-shrink:0;height:100%;pointer-events:none;width:${
              isWin7Desktop.value
                ? "1rem"
                : desktopOs.value === "mac"
                  ? "5.5rem"
                  : "8.25rem"
            };`}
          />

          <div class="bk-app-tabs-center">
            <div
              class={`bk-app-tabs-pill ${(isHoveringTabs.value || isFlashVisible.value || pendingTabSwitch.value !== null) ? "is-visible" : ""}`}
              onMouseEnter$={handleZoneEnter$}
              onMouseLeave$={handleZoneLeave$}
            >
              {pendingTabSwitch.value ? (
                <div style="display:inline-flex;align-items:center;gap:0.45rem;padding:0.15rem 0.5rem;border-radius:0.45rem;border:1px solid var(--border);background:var(--surface-2);box-shadow:0 2px 10px rgba(0,0,0,0.08);font-size:0.72rem;color:var(--text-primary);white-space:nowrap;">
                  <span style="color:#f59e0b;font-weight:600;">Unsaved modal open — switch tab?</span>
                  <button
                    type="button"
                    onClick$={() => {
                      const target = pendingTabSwitch.value;
                      if (target) executeTabSwitch$(target.tabId, target.path);
                    }}
                    style="height:1.3rem;padding:0 0.5rem;border-radius:0.32rem;border:none;background:var(--button-primary-bg);color:var(--button-primary-text);font-size:0.7rem;font-weight:600;cursor:pointer;"
                  >
                    Switch
                  </button>
                  <button
                    type="button"
                    onClick$={() => {
                      pendingTabSwitch.value = null;
                    }}
                    style="height:1.3rem;padding:0 0.5rem;border-radius:0.32rem;border:1px solid var(--border);background:var(--surface-2);color:var(--text-secondary);font-size:0.7rem;font-weight:500;cursor:pointer;"
                  >
                    Stay
                  </button>
                </div>
              ) : (
                <>
                  <div class="bk-app-tabs-nav">
                    <button
                      type="button"
                      class="bk-app-tabs-nav-btn"
                      title="Back"
                      aria-label="Back"
                      onClick$={() => {
                        if (typeof window !== "undefined") {
                          window.history.back();
                        }
                      }}
                    >
                      <LuArrowLeft style="width:0.75rem;height:0.75rem;" />
                    </button>
                    <span class="bk-app-tabs-nav-divider" aria-hidden="true" />
                    <button
                      type="button"
                      class="bk-app-tabs-nav-btn"
                      title="Forward"
                      aria-label="Forward"
                      onClick$={() => {
                        if (typeof window !== "undefined") {
                          window.history.forward();
                        }
                      }}
                    >
                      <LuArrowRight style="width:0.75rem;height:0.75rem;" />
                    </button>
                    <span class="bk-app-tabs-nav-divider" aria-hidden="true" />
                    <button
                      type="button"
                      class="bk-app-tabs-nav-btn"
                      title="Refresh current route"
                      aria-label="Refresh current route"
                      onClick$={handleRefreshCurrentRoute$}
                    >
                      <LuRefreshCw
                        style={`width:0.72rem;height:0.72rem;${isRouteRefreshing.value ? "animation:spin 0.65s linear infinite;" : ""}`}
                      />
                    </button>
                  </div>

                  {ctx.openAppTabs.value.map((tab) => {
                    const isActive = ctx.activeAppTabId.value === tab.id;
                    const isNew = recentlyOpenedId.value === tab.id;
                    return (
                      <div
                        key={tab.id}
                        role="tab"
                        aria-selected={isActive}
                        title={`${tab.name} (${tab.lastPath})`}
                        class={`bk-app-tab-item ${isActive ? "is-active" : ""} ${isNew ? "is-newly-opened" : ""}`}
                        onClick$={() => {
                          requestTabSwitch$(tab.id, tab.lastPath);
                        }}
                      >
                        <span class="bk-app-tab-leading">
                          <span class="bk-app-tab-icon">
                            <IconForId
                              id={tab.iconId}
                              style={`width:0.78rem;height:0.78rem;flex-shrink:0;color:${isActive ? "var(--text-primary)" : "var(--text-secondary)"};`}
                            />
                          </span>
                          <button
                            type="button"
                            class="bk-app-tab-close"
                            title={`Close ${tab.name}`}
                            aria-label={`Close ${tab.name}`}
                            onClick$={(e) => {
                              e.stopPropagation();
                              handleCloseAppTab$(tab.id);
                            }}
                          >
                            <LuX style="width:0.72rem;height:0.72rem;" />
                          </button>
                        </span>
                        <span style="max-width:130px;overflow:hidden;text-overflow:ellipsis;">
                          {tab.name}
                        </span>
                        {isActive && isBackgroundSyncing.value && (
                          <span
                            class="bk-app-tab-sync-dot"
                            title="Soft-refreshing data in background"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    class="bk-app-tabs-add"
                    title="Open another app (/apps)"
                    aria-label="Open another app"
                    onClick$={() => {
                      requestTabSwitch$(null, "/apps");
                    }}
                  >
                    <LuPlus style="width:0.8rem;height:0.8rem;" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Right reserved spacer for Windows/Linux [—][□][×] window controls */}
          <div
            style={`flex-shrink:0;height:100%;pointer-events:none;width:${
              isWin7Desktop.value
                ? "1rem"
                : desktopOs.value === "mac"
                  ? "1.5rem"
                  : "9.25rem"
            };`}
          />
        </div>
      )}

      {/* License warning banner */}
      {licenseExpired && (
        <div style="background:#F59E0B;color:#000;font-size:0.8125rem;font-weight:500;padding:5px 1.5rem;display:flex;align-items:center;gap:8px;flex-shrink:0;">
          ⚠ License expired.
          <a href="https://businesskit.io/billing" target="_blank" style="font-weight:700;text-decoration:underline;">Renew →</a>
        </div>
      )}

      <div class="app-topbar" style={topbarStyle}>

        {/* Left — page title or tabs */}
        <div style="display:flex;align-items:center;min-width:0;gap:0.75rem;">
          {/* BusinessKit Logo: Always on mobile, on desktop/tablet only when sidebar is hidden */}
          <Link
            href="/dashboard"
            title="BusinessKit"
            class={`bk-topbar-logo ${ctx.sidebarMode.value === "hidden" ? "is-sidebar-hidden" : ""}`}
            style="width:var(--header-box-height, 3.4rem);height:var(--header-box-height, 3.4rem);margin-left:calc(-1 * var(--topbar-padding-x, 1.5rem));border-right:1px solid var(--border);color:var(--text-primary);text-decoration:none;flex-shrink:0;box-sizing:border-box;"
          >
            <div style="width:1.85rem;height:1.85rem;border-radius:0.55rem;overflow:hidden;display:flex;align-items:center;justify-content:center;">
              <svg width="24" height="24" viewBox="0 0 512 512" fill="none" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%;">
                <rect width="512" height="512" fill="url(#bk_logo_grad_topbar)" />
                <path d="M256 128C233.909 128 216 145.909 216 168C216 190.091 233.909 208 256 208C278.091 208 296 190.091 296 168C296 145.909 278.091 128 256 128ZM256 128V96M400 303C364.819 342.86 313.345 368 256 368C198.655 368 147.181 342.86 112 303M235.917 202.587L112 416M276.083 202.587L400 416" stroke="#F4F4F4" stroke-width="36" stroke-linecap="round" stroke-linejoin="round" />
                <defs>
                  <linearGradient id="bk_logo_grad_topbar" x1="256" y1="0" x2="256" y2="512" gradientUnits="userSpaceOnUse">
                    <stop stop-color="#BF2F00" />
                    <stop offset="1" stop-color="#D97757" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
          </Link>
          {isApps ? (
            <div style="display:flex;align-items:center;gap:0.75rem;">
              <h1 style="font-size:1rem;font-weight:600;color:var(--text-primary);margin:0;white-space:nowrap;">
                Apps
              </h1>
              {/* Search bar on left end (desktop only) */}
              <div class="hide-on-mobile" style="position:relative;display:flex;align-items:center;">
                <LuSearch style="position:absolute;left:0.55rem;width:0.85rem;height:0.85rem;color:var(--text-secondary);pointer-events:none;" />
                <input
                  type="text"
                  placeholder="Search apps..."
                  value={ctx.appsSearchQuery.value}
                  onInput$={(e) => { ctx.appsSearchQuery.value = (e.target as HTMLInputElement).value; }}
                  style="height:2rem;width:180px;padding:0 1.6rem 0 1.75rem;border-radius:0.5rem;border:1px solid var(--border);background:var(--surface-1);color:var(--text-primary);font-size:0.78rem;outline:none;transition:all 0.2s ease;box-sizing:border-box;"
                  onFocus$={(e: any) => { e.target.style.width = "230px"; e.target.style.borderColor = "var(--primary, #3b82f6)"; }}
                  onBlur$={(e: any) => { e.target.style.width = "180px"; e.target.style.borderColor = "var(--border)"; }}
                />
                {ctx.appsSearchQuery.value && (
                  <button
                    type="button"
                    onClick$={() => { ctx.appsSearchQuery.value = ""; }}
                    style="position:absolute;right:0.35rem;background:transparent;border:none;color:var(--text-secondary);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:2px;border-radius:9999px;"
                    title="Clear search"
                  >
                    <LuX style="width:0.75rem;height:0.75rem;" />
                  </button>
                )}
              </div>
            </div>
          ) : isInsights ? (
            <div style="display:flex;align-items:center;gap:0.75rem;">
              <h1 style="font-size:1rem;font-weight:600;color:var(--text-primary);margin:0;white-space:nowrap;">
                Insights
              </h1>
              {/* Search bar on desktop/tablet only */}
              <div class="hide-on-mobile" style="position:relative;display:flex;align-items:center;">
                <LuSearch style="position:absolute;left:0.55rem;width:0.85rem;height:0.85rem;color:var(--text-secondary);pointer-events:none;" />
                <input
                  type="text"
                  placeholder="Search insights..."
                  value={ctx.insightsSearchQuery.value}
                  onInput$={(e) => { ctx.insightsSearchQuery.value = (e.target as HTMLInputElement).value; }}
                  style="height:2rem;width:180px;padding:0 1.6rem 0 1.75rem;border-radius:0.5rem;border:1px solid var(--border);background:var(--surface-1);color:var(--text-primary);font-size:0.78rem;outline:none;transition:all 0.2s ease;box-sizing:border-box;"
                  onFocus$={(e: any) => { e.target.style.width = "230px"; e.target.style.borderColor = "var(--primary, #3b82f6)"; }}
                  onBlur$={(e: any) => { e.target.style.width = "180px"; e.target.style.borderColor = "var(--border)"; }}
                />
                {ctx.insightsSearchQuery.value && (
                  <button
                    type="button"
                    onClick$={() => { ctx.insightsSearchQuery.value = ""; }}
                    style="position:absolute;right:0.35rem;background:transparent;border:none;color:var(--text-secondary);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:2px;border-radius:9999px;"
                    title="Clear search"
                  >
                    <LuX style="width:0.75rem;height:0.75rem;" />
                  </button>
                )}
              </div>
            </div>
          ) : isCatPage && !isAnalytics && categorySlug !== "all" && categorySlug !== "about" ? (
            <div style="display:flex;gap:0.25rem;background:var(--surface-3);padding:2px;border-radius:0.5rem;height:32px;align-items:center;box-sizing:border-box;">
              <button
                type="button"
                onClick$={() => catCtx.activeTab.value = "Links"}
                style={`padding:0 0.75rem;border-radius:0.375rem;font-size:0.8125rem;font-weight:500;display:flex;align-items:center;height:100%;box-sizing:border-box;transition:background 0.15s;border:none;cursor:pointer;${catCtx.activeTab.value === "Links" ? 'background:var(--surface-2);color:var(--text-primary);box-shadow:0 1px 3px rgba(0,0,0,0.1);' : 'background:transparent;color:var(--text-secondary);'}`}
              >
                {categoryLabel(categorySlug)}
              </button>
              <button
                type="button"
                onClick$={() => catCtx.activeTab.value = "Analytics"}
                style={`padding:0 0.75rem;border-radius:0.375rem;font-size:0.8125rem;font-weight:500;display:flex;align-items:center;height:100%;box-sizing:border-box;transition:background 0.15s;border:none;cursor:pointer;${catCtx.activeTab.value === "Analytics" ? 'background:var(--surface-2);color:var(--text-primary);box-shadow:0 1px 3px rgba(0,0,0,0.1);' : 'background:transparent;color:var(--text-secondary);'}`}
              >
                Analytics
              </button>
            </div>
          ) : isFormsDetail ? (
            /* Form title in left slot — same position as page title */
            <h1 style="font-size:1rem;font-weight:600;color:var(--text-primary);margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:220px;">
              {rootBuilder.formTitle.value || "Untitled Form"}
            </h1>
          ) : (breadcrumb || dynamicBreadcrumb.value) && (breadcrumb || dynamicBreadcrumb.value)!.length > 1 ? (
            <h1 class={isPagesEdit ? "topbar-page-edit-title hide-on-mobile" : undefined} style="font-size:1rem;font-weight:600;color:var(--text-primary);margin:0;display:flex;align-items:center;gap:0;">
              {(breadcrumb || dynamicBreadcrumb.value)!.slice(0, -1).map((c, i) => (
                <span key={i} style="display:flex;align-items:center;">
                  {c === "Pages" ? (
                    <Link href="/dashboard/pages" style="color:var(--text-secondary);font-weight:500;text-decoration:none;transition:color 0.15s;" onMouseEnter$={(e: any) => e.target.style.color = "var(--text-primary)"} onMouseLeave$={(e: any) => e.target.style.color = "var(--text-secondary)"}>
                      {c}
                    </Link>
                  ) : (
                    <span style="color:var(--text-secondary);font-weight:500;">{c}</span>
                  )}
                  <span style="color:var(--text-secondary);opacity:0.5;margin:0 0.25rem;">/</span>
                </span>
              ))}
              <span style="color:var(--text-primary);font-weight:700;">{(breadcrumb || dynamicBreadcrumb.value)![(breadcrumb || dynamicBreadcrumb.value)!.length - 1]}</span>
            </h1>
          ) : (
            <h1 class={isPagesEdit ? "topbar-page-edit-title hide-on-mobile" : undefined} style="font-size:1rem;font-weight:600;color:var(--text-primary);margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              {isCommunity && commCtx.communityTitle.value
                ? commCtx.communityTitle.value
                : isSocial ? "Social"
                  : isCrm ? "CRM"
                    : isAccounts ? "Accounts"
                      : isTax ? "Tax"
                        : loc.url.pathname.startsWith("/dashboard/domains") ? "Domains"
                        : loc.url.pathname.startsWith("/dashboard/shop") ? (
                          <Link href="/dashboard/shop" style="color:inherit;text-decoration:none;" class="hover:underline">
                            Shop
                          </Link>
                        )
                          : loc.url.pathname.startsWith("/dashboard/automations") ? "Automations"
                          : loc.url.pathname.startsWith("/dashboard/agents") ? "Agents"
                            : loc.url.pathname.startsWith("/dashboard/artifacts") ? "Artifacts"
                            : loc.url.pathname.startsWith("/dashboard/media") ? "Media Library"
                              : loc.url.pathname.startsWith("/dashboard/pages") ? "Pages"
                                : loc.url.pathname.startsWith("/dashboard/content/subscribers") ? "Subscribers"
                                  : loc.url.pathname.startsWith("/dashboard/content/n") ? "Newsletter"
                                    : title === "n" || title === "N" ? "Newsletter"
                                      : title}
            </h1>
          )}
        </div>

        {/* Center — tabs per section */}
        <div style="display:flex;justify-content:center;">
          {isPagesEdit && (
            <div
              class="hide-on-mobile"
              style="display:flex;align-items:center;background:var(--surface-3);border-radius:6px;padding:2px;gap:2px;"
              role="group"
              aria-label="Preview Device Mode"
            >
              <button
                type="button"
                onClick$={() => setPagesDeviceMode("desktop")}
                title="Laptop / Desktop View (100%)"
                style={`padding:4px 8px;border-radius:4px;border:none;cursor:pointer;display:flex;align-items:center;gap:5px;font-size:0.75rem;font-weight:500;transition:all 0.15s;${
                  pagesDeviceMode.value === "desktop"
                    ? "background:var(--surface-2);color:var(--text-primary);box-shadow:0 1px 2px rgba(0,0,0,0.08);"
                    : "background:transparent;color:var(--text-secondary);"
                }`}
              >
                <LuLaptop style="width:14px;height:14px;" />
                <span class="hide-on-mobile" style="font-size:0.75rem;">Laptop</span>
              </button>
              <button
                type="button"
                onClick$={() => setPagesDeviceMode("tablet")}
                title="Tablet View (768px)"
                style={`padding:4px 8px;border-radius:4px;border:none;cursor:pointer;display:flex;align-items:center;gap:5px;font-size:0.75rem;font-weight:500;transition:all 0.15s;${
                  pagesDeviceMode.value === "tablet"
                    ? "background:var(--surface-2);color:var(--text-primary);box-shadow:0 1px 2px rgba(0,0,0,0.08);"
                    : "background:transparent;color:var(--text-secondary);"
                }`}
              >
                <LuTablet style="width:14px;height:14px;" />
                <span class="hide-on-mobile" style="font-size:0.75rem;">Tablet</span>
              </button>
              <button
                type="button"
                onClick$={() => setPagesDeviceMode("mobile")}
                title="Mobile View (390px)"
                style={`padding:4px 8px;border-radius:4px;border:none;cursor:pointer;display:flex;align-items:center;gap:5px;font-size:0.75rem;font-weight:500;transition:all 0.15s;${
                  pagesDeviceMode.value === "mobile"
                    ? "background:var(--surface-2);color:var(--text-primary);box-shadow:0 1px 2px rgba(0,0,0,0.08);"
                    : "background:transparent;color:var(--text-secondary);"
                }`}
              >
                <LuSmartphone style="width:14px;height:14px;" />
                <span class="hide-on-mobile" style="font-size:0.75rem;">Mobile</span>
              </button>
            </div>
          )}
          {loc.url.pathname.startsWith("/dashboard/store") && (
            <StoreTabs />
          )}
          {loc.url.pathname.startsWith("/dashboard/content") && (
            <ContentTabs />
          )}
          {loc.url.pathname.startsWith("/dashboard/jobs") && (
            <JobTabs />
          )}
          {isForms && (
            <FormTabs />
          )}
          {loc.url.pathname.startsWith("/dashboard/community/") && loc.params.communityId && (
            <CommunityTabs communityId={loc.params.communityId} />
          )}
          {(loc.url.pathname.startsWith("/dashboard/settings") || loc.url.pathname.startsWith("/dashboard/deploy")) && (
            <SettingTabs />
          )}
          {isSocial && (
            <SocialTabs />
          )}
          {isCrm && (
            <CrmTabs />
          )}
          {loc.url.pathname.startsWith("/dashboard/shop/stays") ? (
            <StaysTabs />
          ) : loc.url.pathname.startsWith("/dashboard/shop/restaurant") ? (
            <RestaurantTabs />
          ) : loc.url.pathname.startsWith("/dashboard/shop/purchasing") ||
              loc.url.pathname.startsWith("/dashboard/shop/intake") ||
              loc.url.pathname.startsWith("/dashboard/shop/import") ||
              loc.url.pathname.startsWith("/dashboard/shop/settings/po-desk") ? (
            <POTabs />
          ) : isTax ? (
            <TaxTabs />
          ) : isAccounts ? (
            <AccountTabs />
          ) : loc.url.pathname.startsWith("/dashboard/shop") && loc.url.pathname.replace(/\/$/, "") !== "/dashboard/shop" ? (
            <ProductTabs />
          ) : null}
          {loc.url.pathname.startsWith("/dashboard/media") && (
            <MediaTabs />
          )}
          {(loc.url.pathname.startsWith("/dashboard/agents") ||
            loc.url.pathname.startsWith("/dashboard/automations") ||
            (loc.url.pathname.startsWith("/dashboard/artifacts") && !loc.url.pathname.includes("/edit"))) && (
            <AgentTabs />
          )}
          {loc.url.pathname.startsWith("/dashboard/domains") && (
            <DomainTabs />
          )}
          {loc.url.pathname.startsWith("/dashboard/inbox") && (
            <InboxTabs />
          )}
        </div>

        {/* Right — route-specific actions */}
        <div style="display:flex;gap:0.5rem;align-items:center;justify-content:flex-end;">

          {(isAnalytics || isInsights) && (
            <div style="display:flex;align-items:center;gap:0.75rem;">
              {lastUpdated.value && (
                <span style="font-size:0.75rem;color:var(--text-secondary);white-space:nowrap;">
                  <span class="hide-on-mobile">Last updated: {lastUpdated.value}</span>
                  <span class="show-on-mobile">
                    Updated: {lastUpdated.value.includes(", ")
                      ? lastUpdated.value.split(", ").slice(1).join(", ")
                      : lastUpdated.value}
                  </span>
                </span>
              )}
              {(isAnalytics || isInsights) && (
                <button
                  type="button"
                  onClick$={$(async () => {
                    if (isRefreshing.value) return;
                    isRefreshing.value = true;
                    if (typeof window !== "undefined") {
                      window.dispatchEvent(new CustomEvent("analytics-sync-start"));
                    }
                    try {
                      const { invoke } = await import("@tauri-apps/api/core");
                      if (isBillingAnalytics) {
                        // Await aggregate so spinner stays on while it runs
                        await invoke("shop_aggregate_billing_analytics", {});
                        // Re-read fresh data and update topbar date
                        const data: any = await invoke("shop_get_billing_analytics", {});
                        if (data && data.last_aggregated_at && data.last_aggregated_at !== "never") {
                          const dt2 = new Date(data.last_aggregated_at);
                          const fDate2 = dt2.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
                          const fTime2 = dt2.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
                          lastUpdated.value = `${fDate2}, ${fTime2}`;
                        }
                        // Signal layout to update its context with fresh data
                        if (typeof window !== "undefined") {
                          window.dispatchEvent(new CustomEvent("analytics-refresh", { detail: { source: "topbar" } }));
                        }
                      } else if (isSocial) {
                        const profileId = localStorage.getItem("bk-active-profile");
                        if (profileId) {
                          await invoke("sync_social_analytics", { profileId });
                          await invoke("sync_social_posts_analytics", { profileId });
                        }
                        if (typeof window !== "undefined") {
                          window.dispatchEvent(new CustomEvent("analytics-refresh", { detail: { source: "topbar" } }));
                        }
                        await nav(loc.url.pathname, { forceReload: true });
                      } else {
                        await Promise.allSettled([
                          invoke("aggregate_analytics", { forceRefresh: true, force_refresh: true }),
                          invoke("shop_aggregate_billing_analytics", {}),
                          invoke("fin_aggregate_accounts_analytics", {}),
                          invoke("fin_aggregate_tax_analytics", {}),
                          invoke("aggregate_crm_analytics", {}),
                          invoke("aggregate_agent_analytics_cmd", {}),
                          invoke("aggregate_content_analytics", {}),
                          invoke("aggregate_community_analytics", {}),
                        ]);
                        const profileData: any = await invoke("get_profile_analytics");
                        if (profileData && profileData.last_aggregated_at && profileData.last_aggregated_at > 0) {
                          const date = new Date(profileData.last_aggregated_at * 1000);
                          const formattedDate = date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
                          const formattedTime = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
                          lastUpdated.value = `${formattedDate}, ${formattedTime}`;
                        }
                        if (typeof window !== "undefined") {
                          window.dispatchEvent(new CustomEvent("analytics-refresh", { detail: { source: "topbar" } }));
                        }
                      }
                    } catch (e: any) {
                      console.error("Refresh failed:", e);
                    } finally {
                      isRefreshing.value = false;
                    }
                  })}
                  style="display:inline-flex;align-items:center;height:2rem;width:2rem;justify-content:center;border-radius:0.5rem;cursor:pointer;border:1px solid var(--border);background:var(--surface-1);color:var(--text-secondary);transition:all 0.2s;"
                  title={isBillingAnalytics ? "Refresh Billing Analytics" : isSocial ? "Sync Social Analytics" : "Force Refresh Analytics"}
                >
                  <LuRefreshCw style={`width:1rem;height:1rem; transition: transform 0.3s; ${isRefreshing.value ? 'animation: spin 1s linear infinite;' : ''}`} />
                </button>
              )}
            </div>
          )}

          {isCatPage && !isAnalytics ? (
            <>
              <button
                type="button"
                class="hide-on-mobile"
                onClick$={() => nav("/dashboard/c/analytics")}
                style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border:none;border-radius:0.375rem;cursor:pointer;background:transparent;color:var(--text-secondary);transition:background 0.15s,color 0.15s;hover:background:var(--surface-2);"
                title="View Analytics"
              >
                <LuBarChart2 style="width: 1.125rem; height: 1.125rem;" />
              </button>

              {/* Hide On Profile toggle */}
              <button
                type="button"
                onClick$={$(async () => {
                  const newVal = !catCtx.isHidden.value;
                  catCtx.isHidden.value = newVal;
                  if (catCtx.onHiddenSave$.value) {
                    await catCtx.onHiddenSave$.value(newVal);
                  }
                })}
                aria-pressed={catCtx.isHidden.value}
                style={`
                  display:inline-flex;align-items:center;gap:0.5rem;
                  height:2rem;padding:0 0.75rem;border-radius:0.5rem;
                  font-size:0.8125rem;font-weight:500;cursor:pointer;
                  border:1px solid ${catCtx.isHidden.value ? "var(--accent)" : "var(--border)"};
                  background:transparent;
                  color:${catCtx.isHidden.value ? "var(--accent)" : "var(--text-secondary)"};
                  white-space:nowrap;
                `}
              >
                <span class="hide-on-mobile">Hide on Profile</span>
                <span style={`
                  position:relative;display:inline-flex;align-items:center;
                  width:2rem;height:1.125rem;border-radius:9999px;flex-shrink:0;
                  background:${catCtx.isHidden.value ? "var(--accent)" : "var(--muted)"};
                  transition:background 0.2s;
                `}>
                  <span style={`
                    position:absolute;top:50%;left:0.125rem;
                    width:0.875rem;height:0.875rem;border-radius:9999px;
                    background:var(--surface-2);
                    transform:translateY(-50%) translateX(${catCtx.isHidden.value ? "0.875rem" : "0"});
                    transition:transform 0.2s;box-shadow:0 1px 3px rgba(0,0,0,0.2);
                  `} />
                </span>
              </button>

              {/* SEO */}
              <button
                type="button"
                class="hide-on-mobile"
                onClick$={$(() => { catCtx.seoOpen.value = true; })}
                style="display:inline-flex;align-items:center;height:2rem;padding:0 0.75rem;border-radius:0.5rem;font-size:0.8125rem;font-weight:500;cursor:pointer;border:1px solid var(--border);background:transparent;color:var(--text-secondary);white-space:nowrap;"
              >
                SEO
              </button>

              {/* Eye — live preview */}
              <a
                href={`https://${profileSlug}.businesskit.co/${categorySlug}`}
                target="_blank"
                title="Live preview"
                class="hide-on-mobile"
                style="display:inline-flex;align-items:center;justify-content:center;width:2rem;height:2rem;border-radius:0.5rem;border:1px solid var(--border);background:transparent;color:var(--text-secondary);text-decoration:none;"
              >
                <LuEye style="width:0.875rem;height:0.875rem;" />
              </a>
            </>

          ) : isFormsEdit ? (
            /* Build tab — full actions: Share | View | Settings | Save | Publish */
            <FormsBuilderActions />

          ) : isFormsSubmissions ? (
            /* Submissions tab — export only */
            <FormsSubmissionsActions />

          ) : isFormsSummary ? (
            /* Summary tab — share + settings only, no Save/Publish */
            <FormsResultsActions />

          ) : isApps ? (
            <div style="display:flex;align-items:center;gap:0.5rem;">
              {/* Staff Selector — only on desktop breakpoint if shop app is installed */}
              {(ctx.installedApps.value || []).includes("shop") && (
                <div class="hide-on-mobile" style="display:inline-flex;align-items:center;">
                  <ShopStaffSelector
                    selectedStaffId={topbarStaffId}
                    variant="button"
                  />
                </div>
              )}

              {/* Grid / list toggle */}
              <div style="display:flex;gap:2px;background:var(--surface-3);padding:3px;border-radius:6px;">
                <button
                  onClick$={() => { ctx.viewMode.value = "grid"; }}
                  title="Grid"
                  style={`padding:4px 5px;border-radius:4px;border:none;cursor:pointer;display:flex;align-items:center;transition:all 0.15s;${ctx.viewMode.value === "grid" ? "background:var(--surface-2);color:var(--text-primary);box-shadow:0 1px 2px rgba(0,0,0,0.08);" : "background:transparent;color:var(--text-secondary);"}`}
                >
                  <LuLayoutGrid style="width:14px;height:14px;" />
                </button>
                <button
                  onClick$={() => { ctx.viewMode.value = "list"; }}
                  title="List"
                  style={`padding:4px 5px;border-radius:4px;border:none;cursor:pointer;display:flex;align-items:center;transition:all 0.15s;${ctx.viewMode.value === "list" ? "background:var(--surface-2);color:var(--text-primary);box-shadow:0 1px 2px rgba(0,0,0,0.08);" : "background:transparent;color:var(--text-secondary);"}`}
                >
                  <LuList style="width:14px;height:14px;" />
                </button>
              </div>
            </div>

          ) : isPagesEdit ? (
            <PagesEditActions />
          ) : isCrmDeals ? (
            <button
              onClick$={() => window.dispatchEvent(new CustomEvent('open-add-deal'))}
              style="background: var(--text-primary); color: var(--surface-1); height: 2rem; padding: 0 1rem; border-radius: 0.5rem; font-size: 0.875rem; font-weight: 500; border: none; cursor: pointer; display: flex; justify-content: center; align-items: center; box-sizing: border-box;"
            >
              + Add Deal
            </button>
          ) : null}

          {/* Direct OS-specific Download Update button (shown whenever a newer version is available across all pages) */}
          {hasUpdate.value && latestReleaseTag.value && (
            <button
              type="button"
              class="hide-on-mobile"
              onClick$={$(async () => {
                try {
                  const { invoke } = await import("@tauri-apps/api/core");
                  await invoke("start_update_download", {
                    url: nativeUpdateInfo.value?.download_url || null,
                  });
                } catch {
                  const fallback = nativeUpdateInfo.value?.download_url || getOsDownloadInfo(latestReleaseTag.value || "", latestReleaseAssets.value).url;
                  if (typeof window !== "undefined") {
                    window.open(fallback, "_blank");
                  }
                }
              })}
              title={`Direct download BusinessKit ${latestReleaseTag.value} for ${nativeUpdateInfo.value?.display_name || getOsDownloadInfo(latestReleaseTag.value || "", latestReleaseAssets.value).osName}`}
              style="display:inline-flex;align-items:center;gap:0.4rem;height:2rem;padding:0 0.65rem;border-radius:0.5rem;font-size:0.75rem;font-weight:600;background:rgba(245,158,11,0.12);color:#f59e0b;border:1px solid rgba(245,158,11,0.35);cursor:pointer;transition:all 0.15s ease;white-space:nowrap;flex-shrink:0;"
            >
              {/* Alert radio / pulsing indicator */}
              <span style="position:relative;display:inline-flex;align-items:center;justify-content:center;width:8px;height:8px;flex-shrink:0;">
                <span style="position:absolute;width:100%;height:100%;border-radius:9999px;background:#f59e0b;opacity:0.75;animation:bk-pulse 1.6s cubic-bezier(0,0,0.2,1) infinite;" />
                <span style="position:relative;width:5px;height:5px;border-radius:9999px;background:#f59e0b;" />
              </span>
              <span>Update {latestReleaseTag.value}</span>
            </button>
          )}

          {/* Secret / Invisible SQL Runner Launcher Button (on Settings/Status and Deploy pages, placed right BEFORE Apps icon) */}
          {(loc.url.pathname.includes("/settings/status") || loc.url.pathname.includes("/dashboard/deploy")) && (
            <button
              type="button"
              onClick$={$(() => {
                ctx.sqlRunnerOpen.value = !ctx.sqlRunnerOpen.value;
              })}
              title="SQL Editor & Runner"
              style="width:1.5rem;height:2rem;border:none;background:transparent;opacity:0;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0;margin-right:-0.25rem;flex-shrink:0;"
              onMouseEnter$={(e, el) => {
                el.style.opacity = "0.35";
              }}
              onMouseLeave$={(e, el) => {
                el.style.opacity = "0";
              }}
            >
              <LuDatabase style="width:0.875rem;height:0.875rem;color:var(--text-secondary);" />
            </button>
          )}

          {/* Apps button — opens /apps on click (shown on mobile only + on desktop/tablet only when sidebar is fully collapsed) */}
          {!loc.url.pathname.startsWith("/apps") && (
            <Link
              href="/apps"
              title="Apps"
              class={`topbar-apps-btn ${ctx.sidebarMode.value === "hidden" ? "is-sidebar-hidden" : ""}`}
              style="width:2rem;height:2rem;border-radius:0.5rem;border:1px solid var(--border);background:var(--surface-1);color:var(--text-secondary);cursor:pointer;transition:all 0.15s ease;flex-shrink:0;text-decoration:none;"
              onMouseEnter$={(e, el) => {
                el.style.color = "var(--text-primary)";
                el.style.borderColor = "var(--text-secondary)";
              }}
              onMouseLeave$={(e, el) => {
                el.style.color = "var(--text-secondary)";
                el.style.borderColor = "var(--border)";
              }}
            >
              <AppsIcon style="width:1rem;height:1rem;flex-shrink:0;" />
            </Link>
          )}

          {/* Agent Notification & Approval Bell */}
          <NotificationBell />

          {/* Agent Chat Launcher Button */}
          <button
            type="button"
            onClick$={$(() => {
              ctx.agentChatOpen.value = !ctx.agentChatOpen.value;
              localStorage.setItem("bk-agent-chat-open", ctx.agentChatOpen.value ? "true" : "false");
            })}
            title="Autonomous Agent Chat (Cmd+J / Ctrl+J)"
            style={`display:inline-flex;align-items:center;justify-content:center;gap:0.375rem;height:2rem;padding:0 0.625rem;border-radius:0.5rem;border:1px solid ${ctx.agentChatOpen.value ? "var(--accent, #6366f1)" : "rgba(99,102,241,0.3)"};background:${ctx.agentChatOpen.value ? "rgba(99,102,241,0.15)" : "rgba(99,102,241,0.08)"};color:#6366f1;font-size:0.75rem;font-weight:500;cursor:pointer;outline:none;box-sizing:border-box;transition:all 0.15s ease;flex-shrink:0;`}
          >
            <LuBot style="width:0.875rem;height:0.875rem;" />
            <span class="hide-on-mobile">Agent</span>
            <span style="width:0.375rem;height:0.375rem;border-radius:9999px;background:#10b981;display:inline-block;" />
          </button>

          {/* Panel Left — 3-state sidebar toggle: Open (expanded) -> Collapse (icon-only) -> Hide (Desktop & Tablet) */}
          <button
            type="button"
            class="panel-sidebar-toggle-btn"
            onClick$={$(() => {
              let next: "expanded" | "collapsed" | "hidden" = "expanded";
              if (ctx.sidebarMode.value === "expanded") next = "collapsed";
              else if (ctx.sidebarMode.value === "collapsed") next = "hidden";
              else if (ctx.sidebarMode.value === "hidden") next = "expanded";

              ctx.sidebarMode.value = next;
              localStorage.setItem("bk-sidebar-mode", next);
            })}
            style="display:inline-flex;align-items:center;justify-content:center;width:2rem;height:2rem;border-radius:0.5rem;border:1px solid var(--border);background:var(--surface-1);color:var(--text-secondary);cursor:pointer;transition:all 0.15s ease;flex-shrink:0;"
            title={`Sidebar mode: ${ctx.sidebarMode.value} (click to toggle Open / Collapse / Hide)`}
          >
            <LuPanelLeft style="width:1rem;height:1rem;" />
          </button>

          {/* Mobile Menu Hamburger Button — opens AppSidebar as slide over on mobile (Right end) */}
          <button
            type="button"
            class="mobile-only-menu-btn"
            onClick$={$(() => {
              ctx.mobileSidebarOpen.value = true;
            })}
            title="Open Menu"
            style="display:none;align-items:center;justify-content:center;width:2rem;height:2rem;border-radius:0.5rem;border:1px solid var(--border);background:var(--surface-1);color:var(--text-secondary);cursor:pointer;transition:all 0.15s ease;flex-shrink:0;padding:0;box-sizing:border-box;"
          >
            <LuMenu style="width:1.05rem;height:1.05rem;" />
          </button>
        </div>
      </div>
    </>
  );
});
