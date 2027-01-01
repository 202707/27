// src/components/shop/ShopMoreMenu.tsx
//
// "More" dropdown using native <details>/<summary> — zero JS state,
// works in any WebView including Tauri/WKWebView. No serialization issues.

import { component$, useSignal, useOnDocument, $ } from "@builder.io/qwik";
import { Link, useLocation } from "@builder.io/qwik-city";
import {
  LuLayoutGrid,
  LuFolderOpen,
  LuSettings,
  LuTag,
  LuChevronDown,
  LuUsers,
  LuTruck,
  LuListChecks,
  LuAward,
  LuGlobe,
  LuScale,
  LuWarehouse,
  LuClipboardList,
  LuInbox,
  LuUpload,
  LuPackage,
  LuWarehouse as LuInv,
} from "@qwikest/icons/lucide";

const itemStyle = (active: boolean) => ({
  display: "flex",
  alignItems: "center",
  gap: "0.625rem",
  padding: "0.5rem 0.75rem",
  borderRadius: "0.375rem",
  fontSize: "0.875rem",
  textDecoration: "none",
  color: active ? "var(--text-primary)" : "var(--text-secondary)",
  fontWeight: active ? "600" : "400",
  background: active ? "var(--surface-3)" : "transparent",
  transition: "background 0.12s, color 0.12s",
  cursor: "pointer",
  border: "none",
  width: "100%",
  boxSizing: "border-box" as const,
});

export const ShopMoreMenu = component$(() => {
  const loc  = useLocation();
  const path = loc.url.pathname.replace(/\/$/, "");
  const detailsRef = useSignal<HTMLDetailsElement>();

  const closeMenu = $(() => {
    if (detailsRef.value) {
      detailsRef.value.open = false;
    }
  });

  useOnDocument(
    "pointerdown",
    $((ev: Event) => {
      const el = detailsRef.value;
      if (!el || !el.open) return;
      const target = ev.target as Node | null;
      if (target && !el.contains(target)) {
        el.open = false;
      }
    })
  );

  useOnDocument(
    "keydown",
    $((ev: KeyboardEvent) => {
      if (ev.key === "Escape" && detailsRef.value?.open) {
        detailsRef.value.open = false;
      }
    })
  );

  const isActive = (href: string) =>
    path === href || path.startsWith(href + "/");

  const isPoDesk =
    isActive("/dashboard/shop/purchasing") ||
    isActive("/dashboard/shop/intake") ||
    isActive("/dashboard/shop/import") ||
    isActive("/dashboard/shop/settings/po-desk");

  const anyActive =
    isActive("/dashboard/shop/staff") ||
    isActive("/dashboard/shop/customers") ||
    isActive("/dashboard/shop/vendors") ||
    isActive("/dashboard/shop/warehouses") ||
    (!isPoDesk && (
      isActive("/dashboard/shop/purchasing") ||
      isActive("/dashboard/shop/intake") ||
      isActive("/dashboard/shop/import") ||
      isActive("/dashboard/shop/settings/po-desk")
    )) ||
    isActive("/dashboard/shop/collections") ||
    isActive("/dashboard/shop/categories") ||
    isActive("/dashboard/shop/brands") ||
    isActive("/dashboard/shop/units") ||
    isActive("/dashboard/shop/settings/price-lists") ||
    isActive("/dashboard/shop/settings/discounts") ||
    isActive("/dashboard/shop/settings/currency");

  return (
    <details ref={detailsRef} style={{ position: "relative", listStyle: "none", height: "100%", display: "flex", alignItems: "center" }}>
      <summary
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.35rem",
          height: "100%",
          padding: "0 0.75rem",
          borderRadius: "0.375rem",
          fontSize: "0.8125rem",
          fontWeight: anyActive ? "600" : "500",
          cursor: "pointer",
          listStyle: "none",
          border: "none",
          background: anyActive ? "var(--surface-2)" : "transparent",
          color: anyActive ? "var(--text-primary)" : "var(--text-secondary)",
          boxShadow: anyActive ? "0 1px 3px rgba(0,0,0,0.1)" : "none",
          userSelect: "none",
          whiteSpace: "nowrap",
          boxSizing: "border-box",
          transition: "background 0.15s, color 0.15s",
        }}
      >
        More
        <LuChevronDown style="width:0.75rem;height:0.75rem;margin-left:0.1rem;" />
      </summary>

      <div
        class="shop-more-menu-panel"
        onClick$={closeMenu}
      >
        {/* ── Products (shown when on PO Desk routes where ProductTabs is replaced) ── */}
        {isPoDesk && (
          <>
            <Link href="/dashboard/shop/products" style={itemStyle(path === "/dashboard/shop/products")}>
              <LuPackage style="width:1rem;height:1rem;flex-shrink:0;" />
              Products
            </Link>

            <Link href="/dashboard/shop/products/inventory" style={itemStyle(isActive("/dashboard/shop/products/inventory"))}>
              <LuInv style="width:1rem;height:1rem;flex-shrink:0;" />
              Inventory
            </Link>

            <div style={{ height: "1px", background: "var(--border)", margin: "0.25rem -0.375rem" }} />
          </>
        )}

        {/* ── Operations ─────────────────────── */}
        <Link href="/dashboard/shop/staff" style={itemStyle(isActive("/dashboard/shop/staff"))}>
          <LuUsers style="width:1rem;height:1rem;flex-shrink:0;" />
          Staff
        </Link>

        <Link href="/dashboard/shop/customers" style={itemStyle(isActive("/dashboard/shop/customers"))}>
          <LuUsers style="width:1rem;height:1rem;flex-shrink:0;" />
          Customers
        </Link>

        <Link href="/dashboard/shop/vendors" style={itemStyle(isActive("/dashboard/shop/vendors"))}>
          <LuTruck style="width:1rem;height:1rem;flex-shrink:0;" />
          Vendors
        </Link>

        <Link href="/dashboard/shop/warehouses" style={itemStyle(isActive("/dashboard/shop/warehouses"))}>
          <LuWarehouse style="width:1rem;height:1rem;flex-shrink:0;" />
          Warehouses
        </Link>

        {!isPoDesk && (
          <>
            <div style={{ height: "1px", background: "var(--border)", margin: "0.25rem -0.375rem" }} />

            <Link href="/dashboard/shop/purchasing" style={itemStyle(isActive("/dashboard/shop/purchasing"))}>
              <LuClipboardList style="width:1rem;height:1rem;flex-shrink:0;" />
              Purchasing
            </Link>

            <Link href="/dashboard/shop/intake" style={itemStyle(isActive("/dashboard/shop/intake"))}>
              <LuInbox style="width:1rem;height:1rem;flex-shrink:0;" />
              Intake Desk
            </Link>

            <Link href="/dashboard/shop/import" style={itemStyle(isActive("/dashboard/shop/import"))}>
              <LuUpload style="width:1rem;height:1rem;flex-shrink:0;" />
              Import & Export
            </Link>

            <Link href="/dashboard/shop/settings/po-desk" style={itemStyle(isActive("/dashboard/shop/settings/po-desk"))}>
              <LuSettings style="width:1rem;height:1rem;flex-shrink:0;" />
              PO Desk Settings
            </Link>
          </>
        )}

        <div style={{ height: "1px", background: "var(--border)", margin: "0.25rem -0.375rem" }} />

        {/* ── Finance ────────────────────────── */}
        <div style={{ padding: "0.25rem 0.75rem 0.1rem", fontSize: "0.7rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
          Finance
        </div>

        <Link href="/dashboard/shop/settings/currency/" style={itemStyle(isActive("/dashboard/shop/settings/currency"))}>
          <LuGlobe style="width:1rem;height:1rem;flex-shrink:0;" />
          Currency & Rates
        </Link>

        <div style={{ height: "1px", background: "var(--border)", margin: "0.25rem -0.375rem" }} />

        {/* ── Catalogue ──────────────────────── */}
        <div style={{ padding: "0.25rem 0.75rem 0.1rem", fontSize: "0.7rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
          Catalogue
        </div>

        <Link href="/dashboard/shop/collections" style={itemStyle(isActive("/dashboard/shop/collections"))}>
          <LuLayoutGrid style="width:1rem;height:1rem;flex-shrink:0;" />
          Collections
        </Link>

        <Link href="/dashboard/shop/categories" style={itemStyle(isActive("/dashboard/shop/categories"))}>
          <LuFolderOpen style="width:1rem;height:1rem;flex-shrink:0;" />
          Categories
        </Link>

        <Link href="/dashboard/shop/brands" style={itemStyle(isActive("/dashboard/shop/brands"))}>
          <LuAward style="width:1rem;height:1rem;flex-shrink:0;" />
          Brands
        </Link>

        <Link href="/dashboard/shop/units" style={itemStyle(isActive("/dashboard/shop/units"))}>
          <LuScale style="width:1rem;height:1rem;flex-shrink:0;" />
          Units of Measure
        </Link>

        <div style={{ height: "1px", background: "var(--border)", margin: "0.25rem -0.375rem" }} />

        <Link href="/dashboard/shop/settings/price-lists" style={itemStyle(isActive("/dashboard/shop/settings/price-lists"))}>
          <LuListChecks style="width:1rem;height:1rem;flex-shrink:0;" />
          Price Lists
        </Link>

        <Link href="/dashboard/shop/settings/discounts" style={itemStyle(isActive("/dashboard/shop/settings/discounts"))}>
          <LuTag style="width:1rem;height:1rem;flex-shrink:0;" />
          Discounts
        </Link>
      </div>
    </details>
  );
});
