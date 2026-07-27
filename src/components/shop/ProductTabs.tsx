// src/components/shop/ProductTabs.tsx
//
// WHAT:  Sub-navigation tabs for the Shop → Products section.
//        Adapted from StoreTabs.tsx — same pill-style desktop tabs +
//        dropdown fallback on small screens.
//
// TABS (Phase 1):
//   Products   → /dashboard/shop/products
//   Orders     → /dashboard/shop/products/orders     (Phase 2)
//   Inventory  → /dashboard/shop/products/inventory  (Phase 2)
//   Analytics  → /dashboard/shop/products/analytics  (Phase 2)
//
// RULES: No server$, no fetch(). Pure routing + UI.

import { component$, useSignal, useStylesScoped$ } from "@builder.io/qwik";
import { Link, useLocation } from "@builder.io/qwik-city";
import {
  LuPackage,
  LuShoppingCart,
  LuWarehouse,
  LuBarChart3,
  LuChevronDown,
  LuAlertTriangle,
} from "@qwikest/icons/lucide";

// ── Styles (same pattern as StoreTabs.tsx) ────────────────────────────────────

const TAB_STYLES = `
  .pt-container {
    display: flex;
  }
  .pt-desktop {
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
    .pt-desktop { display: none; }
  }
  .pt-dropdown {
    display: none;
    position: relative;
  }
  @media (max-width: 768px) {
    .pt-dropdown {
      display: block;
      width: max-content;
      min-width: 160px;
    }
  }
  .pt-trigger {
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
  .pt-menu {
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
  .pt-menu-item {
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
  .pt-menu-item:hover { background: var(--surface-3); color: var(--text-primary); }
  .pt-menu-item.active {
    background: var(--surface-3);
    color: var(--text-primary);
    font-weight: 500;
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

// ── Tab definitions ────────────────────────────────────────────────────────────
// soon: true = shows "soon" badge and is a placeholder (not navigable)

const TABS = [
  { label: "Products",  href: "/dashboard/shop/products",           icon: LuPackage,       soon: false },
  { label: "Inventory", href: "/dashboard/shop/products/inventory", icon: LuWarehouse,     soon: false },
  { label: "Reorder",   href: "/dashboard/shop/products/reorder",   icon: LuAlertTriangle, soon: false },
  { label: "Orders",    href: "/dashboard/shop/products/orders",    icon: LuShoppingCart,  soon: true  },
  { label: "Analytics", href: "/dashboard/shop/products/analytics", icon: LuBarChart3,     soon: true  },
] as const;

// ── Component ─────────────────────────────────────────────────────────────────

export const ProductTabs = component$(() => {
  useStylesScoped$(TAB_STYLES);

  const loc           = useLocation();
  const path          = loc.url.pathname.replace(/\/$/, ""); // strip trailing slash
  const isDropOpen    = useSignal(false);

  const isActive = (href: string) => {
    const clean = href.replace(/\/$/, "");
    // Base products tab only active on exactly that path
    if (clean === "/dashboard/shop/products") {
      return path === clean;
    }
    return path === clean || path.startsWith(clean + "/");
  };

  const activeTab = TABS.find(t => isActive(t.href)) ?? TABS[0];
  const ActiveIcon = activeTab.icon;

  return (
    <div class="pt-container">

      {/* Desktop pill tabs */}
      <div class="pt-desktop">
        {TABS.map(tab => {
          const active = isActive(tab.href);
          const Icon   = tab.icon;
          return (
            <Link key={tab.href} href={tab.href} style={tabItemStyle(active)}>
              <Icon style="width:0.875rem;height:0.875rem;" />
              {tab.label}
              {tab.soon && (
                <span
                  style={{
                    fontSize: "0.625rem",
                    fontWeight: "600",
                    background: "var(--surface-2)",
                    color: "var(--text-secondary)",
                    border: "1px solid var(--border)",
                    borderRadius: "0.25rem",
                    padding: "0.05rem 0.3rem",
                    letterSpacing: "0.03em",
                    marginLeft: "0.15rem",
                  }}
                >
                  soon
                </span>
              )}
            </Link>
          );
        })}
      </div>

      {/* Mobile dropdown */}
      <div class="pt-dropdown">
        <button
          type="button"
          class="pt-trigger"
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
          <div class="pt-menu">
            {TABS.map(tab => {
              const active = isActive(tab.href);
              const Icon   = tab.icon;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  class={`pt-menu-item${active ? " active" : ""}`}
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
