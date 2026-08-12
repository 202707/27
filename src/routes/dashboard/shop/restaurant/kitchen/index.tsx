// src/routes/dashboard/shop/restaurant/kitchen/index.tsx
//
// Kitchen Display Screen (KDS) — Path: /dashboard/shop/restaurant/kitchen

import { component$, useSignal, useVisibleTask$, $ } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import { LuFlame, LuRefreshCw } from "@qwikest/icons/lucide";
import { KOTQueueCard } from "~/components/shop/restaurant/KOTQueueCard";
import type { ShopKOT } from "~/components/shop/restaurant/KOTQueueCard";

export default component$(() => {
  const kots    = useSignal<ShopKOT[]>([]);
  const loading = useSignal(true);
  const filter  = useSignal("active");

  const loadKOTs = $(async () => {
    try {
      kots.value = await invoke<ShopKOT[]>("shop_list_kots", {});
    } catch (e) {
      console.error("[restaurant/kitchen] load failed:", e);
    } finally {
      loading.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    await loadKOTs();
  });

  const handleUpdateStatus = $(async (kotId: string, newStatus: string) => {
    try {
      await invoke("shop_update_kot_status", { kotId, status: newStatus });
      kots.value = kots.value.map((k) =>
        k.id === kotId ? { ...k, status: newStatus } : k
      );
    } catch (e) {
      console.error("[restaurant/kitchen] status update failed:", e);
    }
  });

  const filteredKOTs = kots.value.filter((k) => {
    if (filter.value === "active") return k.status === "pending" || k.status === "cooking";
    if (filter.value === "ready")  return k.status === "ready";
    return true;
  });

  return (
    <div>

      {/* Filter Tabs */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          {["active", "ready", "all"].map((f) => (
            <button
              key={f}
              onClick$={() => (filter.value = f)}
              style={{
                padding: "0.4rem 0.85rem",
                borderRadius: "0.375rem",
                fontSize: "0.8125rem",
                fontWeight: 500,
                textTransform: "capitalize",
                border: "1px solid var(--border)",
                background: filter.value === f ? "var(--brand-primary, #2563eb)" : "var(--surface-1)",
                color: filter.value === f ? "#fff" : "var(--text-primary)",
                cursor: "pointer",
              }}
            >
              {f === "active" ? "Pending & Cooking" : f}
            </button>
          ))}
        </div>
        <button
          onClick$={loadKOTs}
          style={{
            padding: "0.4rem 0.85rem",
            borderRadius: "0.375rem",
            border: "1px solid var(--border)",
            background: "var(--surface-1)",
            color: "var(--text-primary)",
            fontSize: "0.8125rem",
            fontWeight: 500,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "0.35rem",
          }}
        >
          <LuRefreshCw style="width:0.875rem;height:0.875rem;" />
          Refresh Queue
        </button>
      </div>

      {/* Grid */}
      {loading.value ? (
        <div style={{ padding: "3rem", textAlign: "center", color: "var(--text-secondary)" }}>
          Loading kitchen tickets...
        </div>
      ) : filteredKOTs.length === 0 ? (
        <div style={{ padding: "4rem 2rem", textAlign: "center", background: "var(--surface-2)", borderRadius: "0.75rem", border: "1px dashed var(--border)" }}>
          <LuFlame style="width:3rem;height:3rem;color:var(--text-secondary);margin-bottom:1rem;" />
          <h3 style={{ margin: "0 0 0.5rem 0", fontSize: "1.125rem", fontWeight: 600 }}>Kitchen Queue Clear</h3>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem", margin: 0 }}>
            No active KOT tickets currently in queue.
          </p>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "1rem" }}>
          {filteredKOTs.map((kot) => (
            <KOTQueueCard key={kot.id} kot={kot} onUpdateStatus$={handleUpdateStatus} />
          ))}
        </div>
      )}
    </div>
  );
});

export const head: DocumentHead = {
  title: "Kitchen Display Queue | BusinessKit",
};
