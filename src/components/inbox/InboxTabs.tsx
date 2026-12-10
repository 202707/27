// src/components/inbox/InboxTabs.tsx
//
// WHAT: Topbar tab strip for all Inbox sub-routes — same pattern as StoreTabs/CrmTabs.
//       Tabs: Inbox · Mailboxes · Rules · Address Rules
//       Renders a desktop pill-tabs bar + MobileDock slider.
//
// HOW:  Pure Qwik — useLocation() for active detection, Link for navigation.
//       No data fetching, no state, no IPC. CSS-only hover via inline tabStyle().
//
// RULES: No server$, no routeLoader$. Matches design-system.ts token conventions.

import { component$, useStyles$ } from "@builder.io/qwik";
import { Link, useLocation } from "@builder.io/qwik-city";
import {
  LuInbox, LuMailbox, LuSlidersHorizontal, LuShieldCheck, LuMailMinus, LuCheckSquare,
} from "@qwikest/icons/lucide";
import { MobileDock } from "~/components/MobileDock";

const TAB_STYLES = `
  .tabs-container { display: flex; }
  .tabs-desktop {
    display: flex;
    gap: 0.25rem;
    background: var(--surface-3);
    padding: 2px;
    border-radius: 0.5rem;
    height: 32px;
    box-sizing: border-box;
    align-items: center;
  }
`;

const TABS = [
  { label: "Inbox",        href: "/dashboard/inbox/",             icon: LuInbox },
  { label: "Mailboxes",    href: "/dashboard/inbox/mailboxes/",   icon: LuMailbox },
  { label: "Rules",        href: "/dashboard/inbox/rules/",       icon: LuSlidersHorizontal },
  { label: "Unsubscriber", href: "/dashboard/inbox/unsubscriber/", icon: LuMailMinus },
  { label: "Address Rules",href: "/dashboard/inbox/address-rules/", icon: LuShieldCheck },
  { label: "Review",       href: "/dashboard/inbox/review/",      icon: LuCheckSquare },
];

const tabStyle = (isActive: boolean) =>
  `padding: 0 1rem; border-radius: 0.375rem; font-size: 0.8125rem; font-weight: 500; text-decoration: none; text-transform: capitalize; display: flex; align-items: center; height: 100%; box-sizing: border-box; transition: background 0.15s; ${
    isActive
      ? "background: var(--surface-2); color: var(--text-primary); box-shadow: 0 1px 3px rgba(0,0,0,0.1);"
      : "background: transparent; color: var(--text-secondary);"
  }`;

export const InboxTabs = component$(() => {
  useStyles$(TAB_STYLES);
  const loc = useLocation();
  const path = loc.url.pathname;

  const getIsActive = (href: string) => {
    if (href === "/dashboard/inbox/" || href === "/dashboard/inbox") {
      return path === "/dashboard/inbox/" || path === "/dashboard/inbox";
    }
    return path === href || path.startsWith(href);
  };

  return (
    <div class="tabs-container">
      {/* Desktop pill tabs */}
      <div class="tabs-desktop">
        {TABS.map((t) => {
          const isActive = getIsActive(t.href);
          const Icon = t.icon;
          return (
            <Link key={t.href} href={t.href} style={tabStyle(isActive)}>
              <span style="display: flex; align-items: center; gap: 0.5rem;">
                <Icon style="width: 1rem; height: 1rem;" /> {t.label}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Mobile floating dock */}
      <MobileDock>
        <div class="tabs-dock-slider">
          {TABS.map((t) => {
            const isActive = getIsActive(t.href);
            const Icon = t.icon;
            return (
              <Link key={t.href} href={t.href} class={`dock-tab-item ${isActive ? "active" : ""}`}>
                <Icon style="width: 0.9375rem; height: 0.9375rem; flex-shrink: 0;" />
                <span>{t.label}</span>
              </Link>
            );
          })}
        </div>
      </MobileDock>
    </div>
  );
});

