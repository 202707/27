// src/routes/dashboard/shop/staff/index.tsx
//
// Shop Staff Management — Path: /dashboard/shop/staff
//
// Manages employees, waitstaff, chefs, cashiers, drivers, stylists across all shop verticals.
// Backed by SQLite/Turso `shop_staff` table.

import { component$, useSignal, useVisibleTask$, useComputed$, useStylesScoped$, $ } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import {
  LuUsers,
  LuPlus,
  LuSearch,
  LuPencil,
  LuTrash2,
  LuPhone,
  LuMail,
  LuPercent,
  LuUserCheck,
  LuChevronDown,
  LuX,
} from "@qwikest/icons/lucide";
import { AddStaffSlideOver, type ShopStaffMember } from "~/components/shop/AddStaffSlideOver";

const STYLES = `
  .staff-stats-wrapper {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin-bottom: 1.25rem;
    box-sizing: border-box;
  }
  .staff-stats-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.75rem;
    width: 100%;
    box-sizing: border-box;
    align-items: stretch;
  }
  .staff-stat-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    padding: 0.875rem 1rem;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    box-sizing: border-box;
  }
  .staff-mobile-dots {
    display: none;
    justify-content: center;
    align-items: center;
    gap: 6px;
    margin-top: 0.15rem;
    width: 100%;
  }
  .staff-mobile-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--border, rgba(255, 255, 255, 0.2));
    border: none;
    padding: 0;
    cursor: pointer;
    transition: all 0.2s ease;
  }
  .staff-mobile-dot.active {
    width: 18px;
    border-radius: 3px;
    background: var(--accent, #3b82f6);
  }
  @media (max-width: 768px) {
    .staff-stats-grid {
      display: flex !important;
      flex-direction: row !important;
      flex-wrap: nowrap !important;
      overflow-x: auto !important;
      scroll-snap-type: x mandatory !important;
      -webkit-overflow-scrolling: touch !important;
      gap: 0.75rem !important;
      scrollbar-width: none !important;
      -ms-overflow-style: none !important;
      width: 100% !important;
    }
    .staff-stats-grid::-webkit-scrollbar {
      display: none !important;
    }
    .staff-stat-card {
      width: calc((100% - 0.75rem) / 2) !important;
      min-width: calc((100% - 0.75rem) / 2) !important;
      max-width: calc((100% - 0.75rem) / 2) !important;
      flex: 0 0 calc((100% - 0.75rem) / 2) !important;
    }
    .staff-stat-card:nth-child(2n + 1) {
      scroll-snap-align: start !important;
      scroll-snap-stop: always !important;
    }
    .staff-mobile-dots {
      display: flex !important;
    }
  }
  .staff-toolbar {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 1rem;
    flex-wrap: wrap;
  }
  .staff-toolbar-left {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex: 1 1 280px;
    flex-wrap: wrap;
    min-width: 0;
  }
  .staff-search-wrap {
    position: relative;
    flex: 1 1 200px;
    min-width: 180px;
    max-width: 320px;
  }
  .staff-search-input {
    width: 100%;
    height: 2.125rem;
    padding: 0 0.75rem 0 2.1rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    color: var(--text-primary);
    font-size: 0.8125rem;
    outline: none;
    box-sizing: border-box;
  }
  .staff-search-input:focus {
    border-color: var(--accent, #3b82f6);
  }
  .staff-filter-btn {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    height: 2.125rem;
    padding: 0 0.625rem;
    border-radius: 0.5rem;
    font-size: 0.8125rem;
    font-weight: 500;
    cursor: pointer;
    box-sizing: border-box;
    white-space: nowrap;
    transition: all 0.15s ease;
    background: var(--surface-2);
    color: var(--text-secondary);
    border: 1px solid var(--border);
    gap: 0.35rem;
    min-width: 0;
    max-width: 185px;
    overflow: hidden;
  }
  .staff-filter-btn:hover {
    background: var(--surface-3);
    color: var(--text-primary);
  }
  .staff-filter-btn.active {
    border-color: var(--accent, #3b82f6);
    color: var(--text-primary);
  }
  .staff-filter-label {
    font-size: 0.8125rem;
    color: var(--text-primary);
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }
  .staff-filter-chevron {
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
    color: var(--text-secondary);
  }
  .staff-filter-overlay-select {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
    z-index: 2;
  }
  .staff-clear-btn {
    width: 2.125rem;
    height: 2.125rem;
    padding: 0;
    border-radius: 0.5rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    color: var(--text-secondary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
  }
  .staff-clear-btn:hover {
    background: var(--surface-3);
    color: var(--text-primary);
  }
  .staff-add-btn {
    height: 2.125rem;
    padding: 0 1rem;
    border-radius: 0.5rem;
    border: none;
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    font-weight: 600;
    font-size: 0.8125rem;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.375rem;
    white-space: nowrap;
    margin-left: auto;
  }
  @media (max-width: 640px) {
    .staff-toolbar {
      flex-direction: column;
      align-items: stretch;
      gap: 0.75rem;
    }
    .staff-toolbar-left {
      flex: none;
      width: 100%;
    }
    .staff-search-wrap {
      flex: 1 1 150px;
      min-width: 0;
      max-width: 100%;
    }
    .staff-add-btn {
      width: 100%;
      margin-left: 0;
    }
  }
  .staff-list {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .staff-row-box {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    padding: 0.75rem 1rem;
    display: grid;
    grid-template-columns: minmax(190px, 1.35fr) minmax(200px, 1.5fr) minmax(130px, 0.9fr) auto;
    align-items: center;
    gap: 0.75rem 1rem;
    box-sizing: border-box;
  }
  .staff-row-box:hover {
    border-color: var(--border-hover, var(--border));
    background: var(--surface-2);
  }
  .staff-col-identity {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    min-width: 0;
    flex-wrap: wrap;
  }
  .staff-col-contact {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
    min-width: 0;
    font-size: 0.8125rem;
    color: var(--text-secondary);
  }
  .staff-col-meta {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.75rem;
    color: var(--text-secondary);
    white-space: nowrap;
  }
  .staff-col-actions {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    justify-content: flex-end;
  }
  @media (max-width: 820px) {
    .staff-row-box {
      grid-template-columns: 1fr auto;
      gap: 0.5rem 0.75rem;
    }
    .staff-col-identity {
      grid-column: 1 / 2;
    }
    .staff-col-actions {
      grid-column: 2 / 3;
      grid-row: 1 / 2;
    }
    .staff-col-contact {
      grid-column: 1 / -1;
    }
    .staff-col-meta {
      grid-column: 1 / -1;
      justify-content: space-between;
    }
  }
`;

const ROLE_OPTIONS = [
  { value: "all", label: "All Roles" },
  { value: "waiter", label: "🍽️ Waiters / Servers" },
  { value: "chef", label: "👨‍🍳 Chefs & Kitchen" },
  { value: "manager", label: "👔 Managers" },
  { value: "cashier", label: "💳 Cashiers" },
  { value: "stylist", label: "✂️ Stylists" },
  { value: "doctor", label: "🩺 Doctors" },
  { value: "driver", label: "🚚 Drivers" },
  { value: "salesman", label: "💼 Sales Reps" },
  { value: "housekeeper", label: "🧹 Housekeepers" },
  { value: "staff", label: "👤 General Staff" },
];

const ROLE_BADGES: Record<string, { label: string; color: string; bg: string }> = {
  waiter: { label: "🍽️ Waiter / Server", color: "#3b82f6", bg: "rgba(59, 130, 246, 0.1)" },
  chef: { label: "👨‍🍳 Chef / Kitchen", color: "#f97316", bg: "rgba(249, 115, 22, 0.1)" },
  manager: { label: "👔 Manager", color: "#8b5cf6", bg: "rgba(139, 92, 246, 0.1)" },
  cashier: { label: "💳 Cashier / POS", color: "#10b981", bg: "rgba(16, 185, 129, 0.1)" },
  stylist: { label: "✂️ Stylist", color: "#ec4899", bg: "rgba(236, 72, 153, 0.1)" },
  doctor: { label: "🩺 Doctor", color: "#06b6d4", bg: "rgba(6, 182, 212, 0.1)" },
  driver: { label: "🚚 Driver", color: "#eab308", bg: "rgba(234, 179, 8, 0.1)" },
  salesman: { label: "💼 Sales Rep", color: "#6366f1", bg: "rgba(99, 102, 241, 0.1)" },
  housekeeper: { label: "🧹 Housekeeper", color: "#64748b", bg: "rgba(100, 116, 139, 0.1)" },
  staff: { label: "👤 General Staff", color: "#94a3b8", bg: "rgba(148, 163, 184, 0.1)" },
};

export default component$(() => {
  useStylesScoped$(STYLES);

  const staffList = useSignal<ShopStaffMember[]>([]);
  const loading = useSignal(true);
  const search = useSignal("");
  const selectedRole = useSignal("all");
  const showAddModal = useSignal(false);
  const editingStaff = useSignal<ShopStaffMember | null>(null);
  const activeStatsSlide = useSignal(0);
  const statsGridRef = useSignal<HTMLDivElement>();
  const scrollToStatsSlide = $((index: number) => {
    const el = statsGridRef.value;
    if (!el) return;
    const card = el.children[index * 2] as HTMLElement | undefined;
    if (card) {
      el.scrollTo({ left: card.offsetLeft, behavior: "smooth" });
    }
    activeStatsSlide.value = index;
  });

  const loadStaff = $(async () => {
    try {
      const res = await invoke<ShopStaffMember[]>("shop_list_staff", {});
      staffList.value = res;
    } catch (e) {
      console.error("[shop/staff] load failed:", e);
    } finally {
      loading.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    await loadStaff();
  });

  const handleDelete$ = $(async (staffId: string, name: string) => {
    if (!confirm(`Are you sure you want to remove ${name}?`)) return;
    try {
      await invoke("shop_delete_staff", { staffId });
      staffList.value = staffList.value.filter((s) => s.id !== staffId);
    } catch (e) {
      alert(`Failed to delete staff: ${e}`);
    }
  });

  const filteredStaff = useComputed$(() => {
    const q = search.value.toLowerCase().trim();
    const r = selectedRole.value;

    return staffList.value.filter((s) => {
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        (s.phone && s.phone.toLowerCase().includes(q)) ||
        (s.email && s.email.toLowerCase().includes(q));

      const matchRole = r === "all" || s.role === r;

      return matchSearch && matchRole;
    });
  });

  // Role counts
  const waiterCount = staffList.value.filter((s) => s.role === "waiter").length;
  const chefCount = staffList.value.filter((s) => s.role === "chef").length;
  const otherCount = staffList.value.length - waiterCount - chefCount;

  return (
    <>
      {/* Summary KPI Strip (2x slide on mobile) */}
      <div class="staff-stats-wrapper">
        <div
          ref={statsGridRef}
          class="staff-stats-grid"
          onScroll$={(_, target) => {
            const maxScroll = Math.max(1, target.scrollWidth - target.clientWidth);
            const idx = target.scrollLeft >= maxScroll - 8 ? 1 : 0;
            if (activeStatsSlide.value !== idx) {
              activeStatsSlide.value = idx;
            }
          }}
        >
          <div class="staff-stat-card">
            <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)", fontSize: "0.75rem", fontWeight: 500 }}>
              <span>Total Active Staff</span>
              <LuUsers style="width:1rem;height:1rem;color:var(--brand-primary);" />
            </div>
            <div style={{ fontSize: "1.5rem", fontWeight: 700, marginTop: "0.35rem", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
              {staffList.value.length}
            </div>
            <div style={{ fontSize: "0.6875rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Registered personnel</div>
          </div>

          <div class="staff-stat-card">
            <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)", fontSize: "0.75rem", fontWeight: 500 }}>
              <span>Waiters / Servers</span>
              <span style={{ fontSize: "0.875rem" }}>🍽️</span>
            </div>
            <div style={{ fontSize: "1.5rem", fontWeight: 700, marginTop: "0.35rem", color: "#3b82f6", fontVariantNumeric: "tabular-nums" }}>
              {waiterCount}
            </div>
            <div style={{ fontSize: "0.6875rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Dining & table service</div>
          </div>

          <div class="staff-stat-card">
            <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)", fontSize: "0.75rem", fontWeight: 500 }}>
              <span>Kitchen & Chefs</span>
              <span style={{ fontSize: "0.875rem" }}>👨‍🍳</span>
            </div>
            <div style={{ fontSize: "1.5rem", fontWeight: 700, marginTop: "0.35rem", color: "#f97316", fontVariantNumeric: "tabular-nums" }}>
              {chefCount}
            </div>
            <div style={{ fontSize: "0.6875rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Food prep & cooking</div>
          </div>

          <div class="staff-stat-card">
            <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)", fontSize: "0.75rem", fontWeight: 500 }}>
              <span>Management & POS</span>
              <span style={{ fontSize: "0.875rem" }}>👔</span>
            </div>
            <div style={{ fontSize: "1.5rem", fontWeight: 700, marginTop: "0.35rem", color: "#8b5cf6", fontVariantNumeric: "tabular-nums" }}>
              {otherCount > 0 ? otherCount : 0}
            </div>
            <div style={{ fontSize: "0.6875rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Supervisors & billing</div>
          </div>
        </div>

        <div class="staff-mobile-dots" role="tablist" aria-label="Staff stats slides">
          {[0, 1].map((i) => (
            <button
              key={i}
              type="button"
              class={`staff-mobile-dot ${activeStatsSlide.value === i ? "active" : ""}`}
              onClick$={() => scrollToStatsSlide(i)}
              aria-label={`Go to slide ${i + 1}`}
              role="tab"
              aria-selected={activeStatsSlide.value === i}
            />
          ))}
        </div>
      </div>

      {/* Search, Role Dropdown & + Add Staff Toolbar */}
      <div class="staff-toolbar">
        <div class="staff-toolbar-left">
          <div class="staff-search-wrap">
            <LuSearch style="width:0.9rem;height:0.9rem;position:absolute;left:0.65rem;top:50%;transform:translateY(-50%);color:var(--text-secondary);pointer-events:none;" />
            <input
              type="search"
              class="staff-search-input"
              placeholder="Search staff by name, phone or email…"
              value={search.value}
              onInput$={(e) => { search.value = (e.target as HTMLInputElement).value; }}
            />
          </div>

          <div
            class={["staff-filter-btn", selectedRole.value !== "all" ? "active" : ""].join(" ")}
            title="Filter by role"
          >
            <LuUserCheck style="width:0.875rem;height:0.875rem;flex-shrink:0;color:var(--text-secondary);" />
            <span class="staff-filter-label">
              {ROLE_OPTIONS.find((r) => r.value === selectedRole.value)?.label || "All Roles"}
            </span>
            <span class="staff-filter-chevron">
              <LuChevronDown style="width:0.8125rem;height:0.8125rem;" />
            </span>
            <select
              aria-label="Filter staff by role"
              value={selectedRole.value}
              class="staff-filter-overlay-select"
              onChange$={(e) => { selectedRole.value = (e.target as HTMLSelectElement).value; }}
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} selected={selectedRole.value === opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {(search.value.trim() || selectedRole.value !== "all") && (
            <button
              type="button"
              class="staff-clear-btn"
              onClick$={() => {
                search.value = "";
                selectedRole.value = "all";
              }}
              title="Clear filters"
              aria-label="Clear staff filters"
            >
              <LuX style="width:0.875rem;height:0.875rem;" />
            </button>
          )}
        </div>

        <button
          type="button"
          class="staff-add-btn"
          onClick$={() => {
            editingStaff.value = null;
            showAddModal.value = true;
          }}
        >
          <LuPlus style="width:0.9375rem;height:0.9375rem;" />
          Add Staff Member
        </button>
      </div>

      {/* Staff Grid */}
      {loading.value ? (
        <div style={{ padding: "4rem", textAlign: "center", color: "var(--text-secondary)" }}>
          Loading staff roster...
        </div>
      ) : filteredStaff.value.length === 0 ? (
        <div style={{ padding: "4rem 2rem", textAlign: "center", background: "var(--surface-2)", borderRadius: "0.75rem", border: "1px dashed var(--border)" }}>
          <LuUserCheck style="width:3rem;height:3rem;color:var(--text-secondary);margin-bottom:1rem;" />
          <h3 style={{ margin: "0 0 0.5rem 0", fontSize: "1.125rem", fontWeight: 600 }}>No Staff Members Found</h3>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem", margin: 0 }}>
            {search.value || selectedRole.value !== "all"
              ? "No staff matching your search query or role filter."
              : "Click '+ Add Staff Member' above to create your shop team roster."}
          </p>
        </div>
      ) : (
        <div class="staff-list">
          {filteredStaff.value.map((member) => {
            const badge = ROLE_BADGES[member.role] || ROLE_BADGES.staff;
            return (
              <div key={member.id} class="staff-row-box">
                <div class="staff-col-identity">
                  <span style={{ fontWeight: 600, fontSize: "0.9375rem", color: "var(--text-primary)" }}>
                    {member.name}
                  </span>
                  <span
                    style={{
                      display: "inline-block",
                      padding: "0.15rem 0.5rem",
                      borderRadius: "0.375rem",
                      fontSize: "0.7rem",
                      fontWeight: 600,
                      color: badge.color,
                      background: badge.bg,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {badge.label}
                  </span>
                </div>

                <div class="staff-col-contact">
                  {member.phone && (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                      <LuPhone style="width:0.75rem;height:0.75rem;flex-shrink:0;" />
                      {member.phone}
                    </span>
                  )}
                  {member.email && (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                      <LuMail style="width:0.75rem;height:0.75rem;flex-shrink:0;" />
                      {member.email}
                    </span>
                  )}
                  {(member.commission_pct || 0) > 0 && (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem", color: "#10b981", fontWeight: 500 }}>
                      <LuPercent style="width:0.75rem;height:0.75rem;flex-shrink:0;" />
                      {member.commission_pct}% Commission
                    </span>
                  )}
                  {!member.phone && !member.email && !(member.commission_pct && member.commission_pct > 0) && (
                    <span style={{ opacity: 0.6 }}>—</span>
                  )}
                </div>

                <div class="staff-col-meta">
                  <span style={{ color: "#10b981", fontWeight: 600 }}>Active</span>
                  <span style={{ fontSize: "0.7rem", fontFamily: "monospace", opacity: 0.7 }}>
                    {member.id.slice(0, 12)}
                  </span>
                </div>

                <div class="staff-col-actions">
                  <button
                    type="button"
                    title="Edit Staff"
                    onClick$={() => {
                      editingStaff.value = member;
                      showAddModal.value = true;
                    }}
                    style={{
                      padding: "0.375rem",
                      borderRadius: "0.375rem",
                      background: "var(--surface-1)",
                      border: "1px solid var(--border)",
                      cursor: "pointer",
                      color: "var(--text-secondary)",
                      display: "flex",
                    }}
                  >
                    <LuPencil style="width:0.875rem;height:0.875rem;" />
                  </button>

                  <button
                    type="button"
                    title="Delete Staff"
                    onClick$={() => handleDelete$(member.id, member.name)}
                    style={{
                      padding: "0.375rem",
                      borderRadius: "0.375rem",
                      background: "var(--surface-1)",
                      border: "1px solid var(--border)",
                      cursor: "pointer",
                      color: "#ef4444",
                      display: "flex",
                    }}
                  >
                    <LuTrash2 style="width:0.875rem;height:0.875rem;" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Staff SlideOver */}
      <AddStaffSlideOver
        open={showAddModal}
        editingStaff={editingStaff}
        onSaved$={$(async () => {
          await loadStaff();
        })}
      />
    </>
  );
});

export const head: DocumentHead = {
  title: "Staff & Team Management | BusinessKit",
};
