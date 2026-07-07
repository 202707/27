// src/components/app/TitleBar.tsx
//
// Custom title bar painted into macOS "Overlay" titleBarStyle area.
// • Colors match AppSidebar PALETTE exactly (light/dark)
// • Windowed mode: icon hidden (would overlap ●●● traffic lights)
// • Fullscreen mode: compass icon + "BusinessKit" text at left:1rem
// • Center: "ProfileName — RouteName" always centered

import { component$, useSignal, useVisibleTask$ } from "@builder.io/qwik";
import { useLocation } from "@builder.io/qwik-city";
import { useAppContext } from "~/lib/app-context";

const ROUTE_LABELS: Record<string, string> = {
  "/dashboard":                  "Dashboard",
  "/apps":                       "Apps",
  "/dashboard/c/links":          "Links",
  "/dashboard/store":            "Store",
  "/sales":                      "Sales",
  "/subscribers":                "Subscribers",
  "/dashboard/analytics":        "Analytics",
  "/affiliate":                  "Affiliate",
  "/dashboard/settings":         "Settings",
  "/dashboard/settings/profile": "Profile Settings",
};

function getRouteLabel(pathname: string): string {
  if (ROUTE_LABELS[pathname]) return ROUTE_LABELS[pathname];
  const match = Object.keys(ROUTE_LABELS)
    .filter(k => pathname.startsWith(k))
    .sort((a, b) => b.length - a.length)[0];
  return match ? ROUTE_LABELS[match] : "BusinessKit";
}

/** BusinessKit compass icon — stroke #D97757, matches /src/assets/compass.svg */
const CompassIcon = () => (
  <svg
    width="28" height="28" viewBox="0 0 28 28" fill="none"
    xmlns="http://www.w3.org/2000/svg"
    style="width: 0.9rem; height: 0.9rem; flex-shrink: 0;"
  >
    <path
      d="M14 4.66683C12.3892 4.66683 11.0833 5.97267 11.0833 7.5835C11.0833 9.19433 12.3892 10.5002 14 10.5002C15.6108 10.5002 16.9167 9.19433 16.9167 7.5835C16.9167 5.97267 15.6108 4.66683 14 4.66683ZM14 4.66683V2.3335M24.5 17.4272C21.9347 20.3337 18.1814 22.1668 14 22.1668C9.81858 22.1668 6.06531 20.3337 3.5 17.4272M12.5356 10.1055L3.5 25.6668M15.4644 10.1055L24.5 25.6668"
      stroke="#D97757"
      stroke-width="3"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
);

export default component$(() => {
  const ctx = useAppContext();
  const loc = useLocation();

  // Fullscreen detection — compare window outer height to screen available height.
  // Works in Tauri's WKWebView (macOS), WebView2 (Windows), and Android WebView.
  const isFullscreen = useSignal(false);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(() => {
    const check = () => {
      // outerHeight >= availHeight is the most reliable cross-platform check
      isFullscreen.value = window.outerHeight >= screen.availHeight;
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  });

  const isDark = ctx.theme.value === "dark";
  const bg     = isDark ? "#2C2C2C" : "#FFFFFF";
  const border  = isDark ? "#444444" : "#D8D8D8";
  const text    = isDark ? "#BFBFBF" : "#808080";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";

  const activeProfile = ctx.profiles.value.find(p => p.id === ctx.activeProfileId.value);
  const profileName = activeProfile?.title ?? ctx.org.value?.name ?? "";
  const routeName = getRouteLabel(loc.url.pathname);

  return (
    <div
      data-tauri-drag-region
      style={`
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        height: 2rem;
        z-index: 9999;
        display: flex;
        align-items: center;
        justify-content: center;
        background-color: ${bg};
        border-bottom: 1px solid ${border};
        user-select: none;
        -webkit-user-select: none;
        box-sizing: border-box;
      `}
    >
      {/* Fullscreen only: compass icon + "BusinessKit" label at pure left */}
      {isFullscreen.value && (
        <div
          data-tauri-drag-region
          style={`
            position: absolute;
            left: 1rem;
            top: 50%;
            transform: translateY(-50%);
            display: flex;
            align-items: center;
            gap: 0.375rem;
            pointer-events: none;
          `}
        >
          <CompassIcon />
          <span style={`font-size: 0.75rem; font-weight: 600; color: ${textPrimary}; letter-spacing: -0.01em;`}>
            BusinessKit
          </span>
        </div>
      )}

      {/* Center: ProfileName — RouteName (always) */}
      {profileName && (
        <span
          style={`
            font-size: 0.75rem;
            font-weight: 500;
            color: ${text};
            display: flex;
            align-items: center;
            gap: 0.3rem;
            white-space: nowrap;
            letter-spacing: 0.01em;
            pointer-events: none;
          `}
        >
          <span>{profileName}</span>
          <span style="opacity: 0.5;">—</span>
          <span>{routeName}</span>
        </span>
      )}
    </div>
  );
});
