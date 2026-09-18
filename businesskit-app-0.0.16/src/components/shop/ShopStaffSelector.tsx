// src/components/shop/ShopStaffSelector.tsx
//
// WHAT: Unified, reactive staff member selector component for BusinessKit.
//       Maintains real-time sync with localStorage ("bk-active-staff-id") and
//       broadcasts "bk-staff-changed" events across all open modals, POS, and slide-overs.
//
// VARIANTS:
//   - "top-bar": Compact selector placed before close icon in slide-overs and modals.
//   - "form-field": Standard form input with optional label.

import {
  component$,
  useSignal,
  useVisibleTask$,
  $,
  type Signal,
  type PropFunction,
} from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";

export interface ShopStaffMember {
  id: string;
  name: string;
  display_name?: string;
  role?: string;
  is_active?: number | boolean | null;
}

export interface ShopStaffSelectorProps {
  selectedStaffId: Signal<string | null | undefined>;
  staffList?: Signal<ShopStaffMember[]> | ShopStaffMember[];
  onStaffChange$?: PropFunction<(staffId: string | null) => void>;
  variant?: "top-bar" | "form-field";
  label?: string;
  allowGlobalSync?: boolean;
  disabled?: boolean;
}

export const ShopStaffSelector = component$<ShopStaffSelectorProps>((props) => {
  const internalStaffList = useSignal<ShopStaffMember[]>([]);
  const isLoaded = useSignal(false);
  const variant = props.variant || "top-bar";
  const allowGlobalSync = props.allowGlobalSync !== false;

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ cleanup }) => {
    try {
      const staff = await invoke<ShopStaffMember[]>("shop_list_staff", {}).catch(() => []);
      internalStaffList.value = Array.isArray(staff) ? staff.filter((s) => s.is_active !== 0) : [];

      // Initial active staff hydration if not already set by document/parent
      if (!props.selectedStaffId.value && typeof localStorage !== "undefined") {
        const savedStaffId = localStorage.getItem("bk-active-staff-id");
        if (savedStaffId) {
          props.selectedStaffId.value = savedStaffId;
          if (props.onStaffChange$) {
            await props.onStaffChange$(savedStaffId);
          }
        }
      }

      const handleStaffChange = async (e: any) => {
        const newId = e.detail || null;
        if (props.selectedStaffId.value !== newId) {
          props.selectedStaffId.value = newId;
          if (props.onStaffChange$) {
            await props.onStaffChange$(newId);
          }
        }
      };

      if (typeof window !== "undefined") {
        window.addEventListener("bk-staff-changed", handleStaffChange);
        cleanup(() => {
          window.removeEventListener("bk-staff-changed", handleStaffChange);
        });
      }

      isLoaded.value = true;
    } catch (e) {
      console.error("[ShopStaffSelector] load failed:", e);
    }
  });

  const handleChange = $(async (e: Event) => {
    const val = (e.target as HTMLSelectElement).value || null;
    props.selectedStaffId.value = val;

    if (allowGlobalSync && typeof localStorage !== "undefined") {
      if (val) {
        localStorage.setItem("bk-active-staff-id", val);
        window.dispatchEvent(new CustomEvent("bk-staff-changed", { detail: val }));
      } else {
        localStorage.removeItem("bk-active-staff-id");
        window.dispatchEvent(new CustomEvent("bk-staff-changed", { detail: null }));
      }
    }

    if (props.onStaffChange$) {
      await props.onStaffChange$(val);
    }
  });

  const activeStaffList = (() => {
    if (props.staffList) {
      const list = "value" in props.staffList ? props.staffList.value : props.staffList;
      if (Array.isArray(list) && list.length > 0) return list;
    }
    return internalStaffList.value;
  })();

  const currentVal = props.selectedStaffId.value || "";

  if (variant === "top-bar") {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
        <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: "500", whiteSpace: "nowrap" }}>
          {props.label ?? "Staff:"}
        </span>
        <select
          value={currentVal}
          onChange$={handleChange}
          disabled={props.disabled}
          style={{
            height: "1.85rem",
            padding: "0 0.5rem",
            background: "transparent",
            border: "1px solid var(--border)",
            borderRadius: "0.25rem",
            fontSize: "0.75rem",
            color: "var(--text-primary)",
            cursor: props.disabled ? "not-allowed" : "pointer",
            outline: "none",
            fontWeight: "500",
            maxWidth: "140px",
          }}
          title="Select active staff member"
        >
          <option value="" selected={!currentVal}>None (You)</option>
          {activeStaffList.map((s) => (
            <option key={s.id} value={s.id} selected={s.id === currentVal}>
              {`${s.name || s.display_name || "Staff"}${s.role ? ` (${s.role})` : ""}`}
            </option>
          ))}
        </select>
      </div>
    );
  }

  // "form-field" variant
  return (
    <div>
      <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: "500", color: "var(--text-secondary)", marginBottom: "0.375rem" }}>
        {props.label ?? "Staff Member"}
        <span style={{ fontSize: "0.7rem", color: "var(--text-secondary)", marginLeft: "0.25rem" }}>(optional)</span>
      </label>
      <select
        value={currentVal}
        onChange$={handleChange}
        disabled={props.disabled}
        style={{
          width: "100%",
          height: "2.25rem",
          padding: "0 0.75rem",
          background: "var(--field-fill)",
          border: "1px solid var(--border)",
          borderRadius: "0.375rem",
          color: "var(--text-primary)",
          fontSize: "0.875rem",
          outline: "none",
          cursor: props.disabled ? "not-allowed" : "pointer",
          boxSizing: "border-box",
        }}
        title="Select staff member"
      >
        <option value="" selected={!currentVal}>None (You)</option>
        {activeStaffList.map((s) => (
          <option key={s.id} value={s.id} selected={s.id === currentVal}>
            {`${s.name || s.display_name || "Staff"}${s.role ? ` (${s.role})` : ""}`}
          </option>
        ))}
      </select>
    </div>
  );
});
