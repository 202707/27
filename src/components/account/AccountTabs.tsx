// src/components/account/AccountTabs.tsx
//
// Sub-navigation tabs for all Account module routes:
//   Accounts   → /dashboard/shop/accounts/
//   Journal    → /dashboard/shop/accounts/journal/
//   Bank       → /dashboard/shop/accounts/bank/
//   Expenses   → /dashboard/shop/accounts/expenses/
//   Reports    → /dashboard/shop/accounts/reports/
//
// Follows the exact same pattern as ProductTabs.tsx:
//   - Desktop pill tabs inside a surface-3 pill container
//   - Mobile dropdown with native details/summary
//   - Uses design-system CSS variables — works in light AND dark mode
//   - No server$, no fetch(). Pure routing + UI.

import { component$, useSignal, useStylesScoped$ } from "@builder.io/qwik";
import { Link, useLocation } from "@builder.io/qwik-city";
import {
  LuBookOpen,
  LuScroll,
  LuLandmark,
  LuReceipt,
  LuBarChart3,
  LuChevronDown,
} from "@qwikest/icons/lucide";

// ── Scoped styles (mirrors ProductTabs TAB_STYLES exactly) ────────────────────

const TAB_STYLES = `
  .at-container {
    display: flex;
  }

  /* ── Desktop pill bar ─────────────────────────── */
  .at-desktop {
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
    .at-desktop { display: none; }
  }

  /* ── Mobile dropdown ──────────────────────────── */
  .at-dropdown {
    display: none;
    position: relative;
  }
  @media (max-width: 768px) {
    .at-dropdown {
      display: block;
      width: max-content;
      min-width: 160px;
    }
  }

  /* Dropdown trigger uses design-system button vars — dark mode safe */
  .at-trigger {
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
  .at-trigger:hover {
    background: var(--surface-2);
  }

  /* Dropdown panel */
  .at-menu {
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
  .at-menu-item {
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
  .at-menu-item:hover {
    background: var(--surface-3);
    color: var(--text-primary);
  }
  .at-menu-item.active {
    background: var(--surface-3);
    color: var(--text-primary);
    font-weight: 500;
  }
`;

// Active = white card lift on dark surface-3 rail (same as ProductTabs)
const tabItemStyle = (isActive: boolean) =>
  `padding: 0 0.875rem; border-radius: 0.375rem; font-size: 0.8125rem; font-weight: 500;
   text-decoration: none; display: flex; align-items: center; gap: 0.4rem; height: 100%;
   box-sizing: border-box; transition: background 0.15s, color 0.15s; white-space: nowrap;
   ${isActive
     ? "background: var(--surface-2); color: var(--text-primary); box-shadow: 0 1px 3px rgba(0,0,0,0.1);"
     : "background: transparent; color: var(--text-secondary);"
   }`;

// ── Tab definitions ────────────────────────────────────────────────────────────

const TABS = [
  { label: "Accounts",  href: "/dashboard/accounts/",           icon: LuBookOpen,  soon: false },
  { label: "Journal",   href: "/dashboard/accounts/journal/",   icon: LuScroll,    soon: false },
  { label: "Bank",      href: "/dashboard/accounts/bank/",      icon: LuLandmark,  soon: false },
  { label: "Expenses",  href: "/dashboard/accounts/expenses/",  icon: LuReceipt,   soon: false },
  { label: "Reports",   href: "/dashboard/accounts/reports/",   icon: LuBarChart3, soon: false },
] as const;

// ── Component ─────────────────────────────────────────────────────────────────

export const AccountTabs = component$(() => {
  useStylesScoped$(TAB_STYLES);

  const loc        = useLocation();
  const path       = loc.url.pathname.replace(/\/$/, "");
  const isDropOpen = useSignal(false);

  const isActive = (href: string) => {
    const clean = href.replace(/\/$/, "");
    // Base accounts tab: exact match only
    if (clean === "/dashboard/accounts") {
      return path === clean;
    }
    return path === clean || path.startsWith(clean + "/");
  };

  const activeTab  = TABS.find(t => isActive(t.href)) ?? TABS[0];
  const ActiveIcon = activeTab.icon;

  return (
    <div class="at-container">

      {/* ── Desktop pill tabs ─────────────────────────────────────── */}
      <div class="at-desktop">
        {TABS.map(tab => {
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
      <div class="at-dropdown">
        <button
          type="button"
          class="at-trigger"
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
          <div class="at-menu">
            {TABS.map(tab => {
              const active = isActive(tab.href);
              const Icon   = tab.icon;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  class={`at-menu-item${active ? " active" : ""}`}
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
