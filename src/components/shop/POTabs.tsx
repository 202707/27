// src/components/shop/POTabs.tsx
//
// WHAT:  Sub-navigation tabs for the Shop → PO Desk routes
//        (Purchasing, Intake Desk, Import & Export, PO Desk Settings).
//        Follows the exact pill-style desktop tabs + MobileDock + ShopMoreMenu
//        pattern as ProductTabs.tsx.
//
// RULES: No server$, no fetch(). Pure routing + UI.

import { component$, useStyles$ } from "@builder.io/qwik";
import { Link, useLocation } from "@builder.io/qwik-city";
import {
  LuClipboardList,
  LuInbox,
  LuUpload,
  LuSettings,
} from "@qwikest/icons/lucide";
import { MobileDock } from "~/components/MobileDock";
import { ShopMoreMenu } from "~/components/shop/ShopMoreMenu";

const TAB_STYLES = `
  .po-tabs-container {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .po-tabs-desktop {
    display: flex;
    gap: 0.25rem;
    background: var(--surface-3);
    padding: 2px;
    border-radius: 0.5rem;
    height: 32px;
    box-sizing: border-box;
    align-items: center;
  }
  @media (max-width: 768px) {
    .po-tabs-desktop {
      display: none !important;
    }
  }
`;

const tabItemStyle = (isActive: boolean) =>
  `padding: 0 0.875rem; border-radius: 0.375rem; font-size: 0.8125rem; font-weight: 500;
   text-decoration: none; display: flex; align-items: center; gap: 0.4rem; height: 100%;
   box-sizing: border-box; transition: background 0.15s; white-space: nowrap;
   ${isActive
    ? "background: var(--surface-2); color: var(--text-primary); box-shadow: 0 1px 3px rgba(0,0,0,0.1);"
    : "background: transparent; color: var(--text-secondary);"
  }`;

const TABS = [
  { label: "Purchasing", href: "/dashboard/shop/purchasing", icon: LuClipboardList },
  { label: "Desk", href: "/dashboard/shop/intake", icon: LuInbox },
  { label: "Import & Export", href: "/dashboard/shop/import", icon: LuUpload },
  { label: "Settings", href: "/dashboard/shop/settings/po-desk", icon: LuSettings },
] as const;

export const POTabs = component$(() => {
  useStyles$(TAB_STYLES);

  const loc = useLocation();
  const path = loc.url.pathname.replace(/\/$/, "");

  const isActive = (href: string) => {
    const clean = href.replace(/\/$/, "");
    return path === clean || path.startsWith(clean + "/");
  };

  return (
    <div class="po-tabs-container">
      {/* Desktop pill tabs + ShopMoreMenu */}
      <div class="po-tabs-desktop">
        {TABS.map((tab) => {
          const active = isActive(tab.href);
          const Icon = tab.icon;
          return (
            <Link key={tab.href} href={tab.href} style={tabItemStyle(active)}>
              <Icon style="width:0.875rem;height:0.875rem;" />
              {tab.label}
            </Link>
          );
        })}
        <ShopMoreMenu />
      </div>

      {/* Mobile Floating Dock Slider with ShopMoreMenu attached at right end */}
      <MobileDock>
        <div class="tabs-dock-slider">
          {TABS.map((tab) => {
            const active = isActive(tab.href);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                class={`dock-tab-item ${active ? "active" : ""}`}
              >
                <Icon style="width:0.9375rem;height:0.9375rem;flex-shrink:0;" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </div>
        <div style="flex-shrink:0;height:100%;display:flex;align-items:center;">
          <ShopMoreMenu />
        </div>
      </MobileDock>
    </div>
  );
});
