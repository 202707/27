// src/components/account/TaxTabs.tsx
//
// Sub-navigation tabs for the Tax module — all 6 always visible.
// Overview · Settings · GST Returns · E-Invoice · E-Way Bill · TDS/TCS
//
// No regime-conditional hiding — all tabs are always accessible.
// Individual pages handle the "not configured" state themselves.
// Same pill-style pattern as ProductTabs / AccountTabs.

import { component$, useSignal, useStylesScoped$ } from "@builder.io/qwik";
import { Link, useLocation } from "@builder.io/qwik-city";
import {
  LuLayoutDashboard,
  LuSettings,
  LuClipboardList,
  LuFileText,
  LuTruck,
  LuScissors,
  LuChevronDown,
} from "@qwikest/icons/lucide";

const TAB_STYLES = `
  .tt-container { display: flex; }

  .tt-desktop {
    display: flex;
    gap: 0.25rem;
    background: var(--surface-3);
    padding: 2px;
    border-radius: 0.5rem;
    height: 32px;
    box-sizing: border-box;
    align-items: center;
  }
  @media (max-width: 768px) { .tt-desktop { display: none; } }

  .tt-dropdown { display: none; position: relative; }
  @media (max-width: 768px) {
    .tt-dropdown { display: block; width: max-content; min-width: 160px; }
  }

  .tt-trigger {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 1rem;
    background: var(--surface-3);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--text-primary);
    cursor: pointer;
    width: 100%;
    justify-content: space-between;
  }
  .tt-trigger:hover { background: var(--surface-2); }

  .tt-menu {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    margin-top: 0.35rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    box-shadow: 0 4px 16px rgba(0,0,0,0.15);
    z-index: 200;
    display: flex;
    flex-direction: column;
    padding: 0.375rem;
    gap: 0.125rem;
  }
  .tt-menu-item {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.625rem 0.875rem;
    font-size: 0.875rem;
    color: var(--text-secondary);
    text-decoration: none;
    border-radius: 0.375rem;
    transition: background 0.15s, color 0.15s;
  }
  .tt-menu-item:hover { background: var(--surface-3); color: var(--text-primary); }
  .tt-menu-item.active {
    background: var(--surface-3);
    color: var(--text-primary);
    font-weight: 500;
  }
  .tt-sep {
    width: 1px;
    height: 18px;
    background: var(--border);
    margin: 0 0.125rem;
    flex-shrink: 0;
  }
  .tt-divider {
    height: 1px;
    background: var(--border);
    margin: 2px 0.5rem;
  }
`;

const tabItemStyle = (isActive: boolean) =>
  `padding: 0 0.875rem; border-radius: 0.375rem; font-size: 0.8125rem; font-weight: 500;
   text-decoration: none; display: flex; align-items: center; gap: 0.4rem; height: 100%;
   box-sizing: border-box; transition: background 0.15s, color 0.15s; white-space: nowrap;
   ${isActive
     ? "background: var(--surface-2); color: var(--text-primary); box-shadow: 0 1px 3px rgba(0,0,0,0.1);"
     : "background: transparent; color: var(--text-secondary);"
   }`;

// ── All 6 tabs — always visible ────────────────────────────────────────────────

const BASE_TABS = [
  { label: "Overview",  href: "/dashboard/tax/",          icon: LuLayoutDashboard },
  { label: "Settings",  href: "/dashboard/tax/settings/", icon: LuSettings        },
] as const;

const COMPLIANCE_TABS = [
  { label: "GST Returns", href: "/dashboard/tax/gst/",      icon: LuClipboardList },
  { label: "E-Invoice",   href: "/dashboard/tax/einvoice/", icon: LuFileText      },
  { label: "E-Way Bill",  href: "/dashboard/tax/eway/",     icon: LuTruck         },
  { label: "TDS / TCS",  href: "/dashboard/tax/tds/",      icon: LuScissors      },
] as const;

const ALL_TABS = [...BASE_TABS, ...COMPLIANCE_TABS];

// ── Component ─────────────────────────────────────────────────────────────────

export const TaxTabs = component$(() => {
  useStylesScoped$(TAB_STYLES);

  const loc        = useLocation();
  const path       = loc.url.pathname.replace(/\/$/, "");
  const isDropOpen = useSignal(false);

  const isActive = (href: string) => {
    const clean = href.replace(/\/$/, "");
    if (clean === "/dashboard/tax") return path === clean;
    return path === clean || path.startsWith(clean + "/");
  };

  const activeTab  = ALL_TABS.find(t => isActive(t.href)) ?? ALL_TABS[0];
  const ActiveIcon = activeTab.icon;

  return (
    <div class="tt-container">

      {/* ── Desktop pill tabs ─────────────────────────────────────── */}
      <div class="tt-desktop">
        {/* Base: Overview + Settings */}
        {BASE_TABS.map(tab => {
          const active = isActive(tab.href);
          const Icon   = tab.icon;
          return (
            <Link key={tab.href} href={tab.href} style={tabItemStyle(active)}>
              <Icon style="width:0.875rem;height:0.875rem;" />
              {tab.label}
            </Link>
          );
        })}

        {/* Separator */}
        <div class="tt-sep" />

        {/* Compliance: GST Returns · E-Invoice · E-Way Bill · TDS/TCS */}
        {COMPLIANCE_TABS.map(tab => {
          const active = isActive(tab.href);
          const Icon   = tab.icon;
          return (
            <Link key={tab.href} href={tab.href} style={tabItemStyle(active)}>
              <Icon style="width:0.875rem;height:0.875rem;" />
              {tab.label}
            </Link>
          );
        })}
      </div>

      {/* ── Mobile dropdown ───────────────────────────────────────── */}
      <div class="tt-dropdown">
        <button
          type="button"
          class="tt-trigger"
          onClick$={() => { isDropOpen.value = !isDropOpen.value; }}
        >
          <span style="display:flex;align-items:center;gap:0.5rem;">
            <ActiveIcon style="width:1rem;height:1rem;" />
            {activeTab.label}
          </span>
          <LuChevronDown
            style={{
              width: "1rem", height: "1rem",
              transition: "transform 0.2s",
              transform: isDropOpen.value ? "rotate(180deg)" : "none",
            }}
          />
        </button>

        {isDropOpen.value && (
          <div class="tt-menu">
            {BASE_TABS.map(tab => {
              const active = isActive(tab.href);
              const Icon   = tab.icon;
              return (
                <Link key={tab.href} href={tab.href}
                  class={`tt-menu-item${active ? " active" : ""}`}
                  onClick$={() => { isDropOpen.value = false; }}
                >
                  <Icon style="width:0.875rem;height:0.875rem;" />
                  {tab.label}
                </Link>
              );
            })}
            <div class="tt-divider" />
            {COMPLIANCE_TABS.map(tab => {
              const active = isActive(tab.href);
              const Icon   = tab.icon;
              return (
                <Link key={tab.href} href={tab.href}
                  class={`tt-menu-item${active ? " active" : ""}`}
                  onClick$={() => { isDropOpen.value = false; }}
                >
                  <Icon style="width:0.875rem;height:0.875rem;" />
                  {tab.label}
                </Link>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
});
