// src/components/shop/ShopMoreMenu.tsx
//
// "More" dropdown using native <details>/<summary> — zero JS state,
// works in any WebView including Tauri/WKWebView. No serialization issues.

import { component$ } from "@builder.io/qwik";
import { Link, useLocation } from "@builder.io/qwik-city";
import {
  LuReceipt,
  LuLayoutGrid,
  LuFolderOpen,
  LuSettings,
  LuTag,
  LuChevronDown,
  LuUsers,
  LuTruck,
  LuListChecks,
  LuLandmark,
  LuFileText,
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

  const isActive = (href: string) =>
    path === href || path.startsWith(href + "/");

  const anyActive =
    isActive("/dashboard/shop/billing") ||
    isActive("/dashboard/shop/collections") ||
    isActive("/dashboard/shop/categories") ||
    isActive("/dashboard/shop/customers") ||
    isActive("/dashboard/shop/vendors") ||
    isActive("/dashboard/shop/settings") ||
    isActive("/dashboard/tax") ||
    isActive("/dashboard/accounts");

  return (
    <details style={{ position: "relative", listStyle: "none" }}>
      <summary
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.35rem",
          height: "32px",
          padding: "0 0.75rem",
          borderRadius: "0.5rem",
          fontSize: "0.8125rem",
          fontWeight: "500",
          cursor: "pointer",
          listStyle: "none",
          border: "1px solid var(--border)",
          background: anyActive ? "var(--surface-2)" : "var(--surface-3)",
          color: anyActive ? "var(--text-primary)" : "var(--text-secondary)",
          userSelect: "none",
          whiteSpace: "nowrap",
        }}
      >
        More
        <LuChevronDown style="width:0.75rem;height:0.75rem;margin-left:0.1rem;" />
      </summary>

      <div
        style={{
          position: "absolute",
          top: "calc(100% + 0.35rem)",
          right: 0,
          minWidth: "210px",
          background: "var(--surface-2)",
          border: "1px solid var(--border)",
          borderRadius: "0.5rem",
          boxShadow: "0 8px 32px rgba(0,0,0,0.18)",
          zIndex: 400,
          padding: "0.375rem",
          display: "flex",
          flexDirection: "column",
          gap: "2px",
        }}
      >
        {/* ── Operations ─────────────────────── */}
        <Link href="/dashboard/shop/billing" style={itemStyle(isActive("/dashboard/shop/billing"))}>
          <LuReceipt style="width:1rem;height:1rem;flex-shrink:0;" />
          Billing
        </Link>

        <Link href="/dashboard/shop/customers" style={itemStyle(isActive("/dashboard/shop/customers"))}>
          <LuUsers style="width:1rem;height:1rem;flex-shrink:0;" />
          Customers
        </Link>

        <Link href="/dashboard/shop/vendors" style={itemStyle(isActive("/dashboard/shop/vendors"))}>
          <LuTruck style="width:1rem;height:1rem;flex-shrink:0;" />
          Vendors
        </Link>

        <div style={{ height: "1px", background: "var(--border)", margin: "0.25rem 0" }} />

        {/* ── Finance ────────────────────────── */}
        <div style={{ padding: "0.25rem 0.75rem 0.1rem", fontSize: "0.7rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
          Finance
        </div>

        <Link href="/dashboard/tax/" style={itemStyle(isActive("/dashboard/tax"))}>
          <LuFileText style="width:1rem;height:1rem;flex-shrink:0;" />
          Tax
        </Link>

        <Link href="/dashboard/accounts/" style={itemStyle(isActive("/dashboard/accounts"))}>
          <LuLandmark style="width:1rem;height:1rem;flex-shrink:0;" />
          Accounts
        </Link>

        <div style={{ height: "1px", background: "var(--border)", margin: "0.25rem 0" }} />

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

        <div style={{ height: "1px", background: "var(--border)", margin: "0.25rem 0" }} />

        <Link href="/dashboard/shop/settings/price-lists" style={itemStyle(isActive("/dashboard/shop/settings/price-lists"))}>
          <LuListChecks style="width:1rem;height:1rem;flex-shrink:0;" />
          Price Lists
        </Link>

        <div style={{ ...itemStyle(false), opacity: 0.45, cursor: "not-allowed" }}>
          <LuTag style="width:1rem;height:1rem;flex-shrink:0;" />
          <span style="flex:1;">Discounts</span>
          <span style={{ fontSize: "0.6rem", fontWeight: "700", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.2rem", padding: "0.05rem 0.3rem", color: "var(--text-secondary)" }}>soon</span>
        </div>

        <div style={{ ...itemStyle(false), opacity: 0.45, cursor: "not-allowed" }}>
          <LuSettings style="width:1rem;height:1rem;flex-shrink:0;" />
          <span style="flex:1;">Settings</span>
          <span style={{ fontSize: "0.6rem", fontWeight: "700", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.2rem", padding: "0.05rem 0.3rem", color: "var(--text-secondary)" }}>soon</span>
        </div>
      </div>
    </details>
  );
});
