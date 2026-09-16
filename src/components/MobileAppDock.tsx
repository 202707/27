// src/components/MobileAppDock.tsx
//
// iPhone Dock Navigation Component (Icon-Only)
// Specs: 386pt Dock Card width, 60pt (120px@2x / 180px@3x) app icon boxes with 13.5px squircle curvature,
// ultra-clear frosted glass backdrop with safe-area spacing.

import { component$, useStylesScoped$ } from "@builder.io/qwik";
import { Link } from "@builder.io/qwik-city";
import { LuHome, LuLayoutGrid, LuBot, LuSettings } from "@qwikest/icons/lucide";

export interface MobileAppDockProps {
  active?: "home" | "apps" | "agents" | "settings";
}

const STYLES = `
  .iphone-mobile-dock {
    display: none;
  }

  @media (max-width: 768px) {
    .iphone-mobile-dock {
      display: flex !important;
      position: fixed !important;
      bottom: calc(0.75rem + env(safe-area-inset-bottom, 0px)) !important;
      left: 50% !important;
      transform: translateX(-50%) !important;
      z-index: 99 !important;
      align-items: center !important;
      justify-content: center !important;
      gap: 20px !important;
      width: calc(100% - 1.5rem) !important;
      max-width: 386px !important;
      padding: 14px !important;
      background: color-mix(in srgb, var(--surface-2) 78%, transparent) !important;
      backdrop-filter: blur(40px) saturate(190%) !important;
      -webkit-backdrop-filter: blur(40px) saturate(190%) !important;
      border-radius: 24px !important;
      border: 1px solid color-mix(in srgb, var(--border) 60%, rgba(255, 255, 255, 0.35)) !important;
      box-shadow: 
        0 20px 48px rgba(0, 0, 0, 0.32),
        0 4px 14px rgba(0, 0, 0, 0.12),
        inset 0 1px 1.5px rgba(255, 255, 255, 0.35) !important;
      box-sizing: border-box !important;
      user-select: none !important;
    }

    .dock-app-item {
      display: flex !important;
      flex-direction: column !important;
      align-items: center !important;
      justify-content: center !important;
      text-decoration: none !important;
      position: relative !important;
      transition: transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1) !important;
      -webkit-tap-highlight-color: transparent !important;
    }

    .dock-app-item:active {
      transform: scale(0.92) !important;
    }

    .dock-app-icon {
      width: 60px !important;
      height: 60px !important;
      border-radius: 14px !important;
      background: linear-gradient(180deg, rgba(16,16,18,0.96) 0%, rgba(42,42,48,0.96) 100%) !important;
      border: 1px solid rgba(255, 255, 255, 0.12) !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      box-shadow: 0 5px 15px rgba(0, 0, 0, 0.3), inset 0 1px 1px rgba(255, 255, 255, 0.18) !important;
      position: relative !important;
      overflow: hidden !important;
      flex-shrink: 0 !important;
      transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1) !important;
    }

    .dock-app-icon::before {
      content: "" !important;
      position: absolute !important;
      top: 0 !important;
      left: 0 !important;
      right: 0 !important;
      height: 50% !important;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0) 100%) !important;
      pointer-events: none !important;
      border-top-left-radius: 14px !important;
      border-top-right-radius: 14px !important;
    }

    .dock-app-icon svg {
      width: 28px !important;
      height: 28px !important;
      stroke-width: 2px !important;
      color: var(--text-secondary, #9c9a92) !important;
      transition: color 0.2s ease, transform 0.2s ease !important;
      position: relative !important;
      z-index: 1 !important;
    }

    .dock-app-item.active .dock-app-icon {
      border-color: rgba(255, 255, 255, 0.45) !important;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45), inset 0 1px 2px rgba(255, 255, 255, 0.35) !important;
    }

    .dock-app-item.active .dock-app-icon svg {
      color: #ffffff !important;
      transform: scale(1.05) !important;
    }

    .dock-app-dot {
      display: none !important;
      width: 4px !important;
      height: 4px !important;
      border-radius: 50% !important;
      background: var(--accent, #ffffff) !important;
      box-shadow: 0 0 6px var(--accent, #ffffff) !important;
      position: absolute !important;
      bottom: -6px !important;
    }

    .dock-app-item.active .dock-app-dot {
      display: block !important;
    }

    .has-android-3button .iphone-mobile-dock {
      bottom: calc(3.75rem + env(safe-area-inset-bottom, 0px)) !important;
    }
  }
`;

export const MobileAppDock = component$<MobileAppDockProps>((props) => {
  useStylesScoped$(STYLES);

  return (
    <nav class="iphone-mobile-dock" aria-label="Mobile Navigation Dock">
      <Link href="/dashboard" class={`dock-app-item ${props.active === "home" ? "active" : ""}`} title="Home">
        <div class="dock-app-icon">
          <LuHome />
        </div>
        <span class="dock-app-dot" />
      </Link>

      <Link href="/apps" class={`dock-app-item ${props.active === "apps" ? "active" : ""}`} title="Apps">
        <div class="dock-app-icon">
          <LuLayoutGrid />
        </div>
        <span class="dock-app-dot" />
      </Link>

      <Link href="/dashboard/agents" class={`dock-app-item ${props.active === "agents" ? "active" : ""}`} title="Agents">
        <div class="dock-app-icon">
          <LuBot />
        </div>
        <span class="dock-app-dot" />
      </Link>

      <Link href="/dashboard/settings" class={`dock-app-item ${props.active === "settings" ? "active" : ""}`} title="Settings">
        <div class="dock-app-icon">
          <LuSettings />
        </div>
        <span class="dock-app-dot" />
      </Link>
    </nav>
  );
});



