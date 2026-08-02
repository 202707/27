/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
import { $, component$, useComputed$, useSignal, useStylesScoped$, useVisibleTask$ } from "@builder.io/qwik";
import { useNavigate } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import AppSidebar from "~/components/app/AppSidebar";
import AppTopbar from "~/components/app/AppTopbar";
import { useAppContext } from "~/lib/app-context";
import { designSystem } from "~/lib/design-system";
import { ProductTable, type ProductItem } from "~/components/ProductTable";
import type { PageRecord } from "~/lib/types";

const { spacing, borderRadius, typography } = designSystem;

export default component$(() => {
  const nav = useNavigate();
  const appState = useAppContext();
  const search = useSignal("");
  const pagesData = useSignal<PageRecord[]>([]);
  const loading = useSignal(true);

  useStylesScoped$(
    `
      .pages-container {
        padding: ${spacing.lg};
      }

      @media (max-width: 640px) {
        .pages-container {
          padding-left: 1rem;
          padding-right: 1rem;
          padding-bottom: 1rem;
        }
      }
    `,
  );

  const fetchPages = $(async () => {
    loading.value = true;
    try {
      const res = await invoke("get_pages_by_profile");
      pagesData.value = res as PageRecord[];
    } catch (e) {
      console.error("Failed to fetch pages", e);
    } finally {
      loading.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    track(() => appState.activeProfileId);
    if (appState.activeProfileId) {
      fetchPages();
    }
  });

  const pageRows = useComputed$<ProductItem[]>(() => {
    return pagesData.value.map((page) => ({
      id: page.id,
      title: page.title,
      slug: page.slug,
      excerpt: page.excerpt,
      published: page.published,
    }));
  });

  const pages = useComputed$(() => {
    const query = search.value.trim().toLowerCase();
    if (!query) {
      return pageRows.value;
    }
    return pageRows.value.filter((page) => {
      const title = page.title?.toLowerCase() ?? "";
      const slug = page.slug?.toLowerCase() ?? "";
      return title.includes(query) || slug.includes(query);
    });
  });

  const deletePage = $(async (id: string) => {
    const ok = typeof window === "undefined" ? true : window.confirm("Delete this page? This cannot be undone.");
    if (!ok) return;
    try {
      await invoke("delete_page", { id });
      pagesData.value = pagesData.value.filter((item) => item.id !== id);
    } catch (e) {
      console.error("Failed to delete page", e);
    }
  });

  const toggleStatus = $(async (id: string, isActive: boolean) => {
    try {
      await invoke("update_page", { id, data: { published: isActive } });
      pagesData.value = pagesData.value.map(p => p.id === id ? { ...p, published: isActive } : p);
    } catch (e) {
      console.error("Failed to update page status", e);
    }
  });

  return (
    <div class="dashboard" style={{ background: "var(--surface-1)", minHeight: "100vh" }}>
      <AppSidebar />
      <div
        class="dashboard-container"
        style={{
          display: "flex",
          flexDirection: "column",
          gap: spacing.lg,
        }}
      >
        <AppTopbar
          title="Pages"
          previewUrl={`https://${appState.activeProfile?.slug}.businesskit.io`}
          showSales={false}
        />

        <div class="pages-container" style={{ display: "flex", flexDirection: "column", gap: spacing.md }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: spacing.sm, alignItems: "center", justifyContent: "space-between" }}>
            <button
              onClick$={() => nav("/dashboard/pages/new")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: spacing.xs,
                height: "2rem",
                padding: `0 ${spacing.md}`,
                background: "var(--button-primary-bg)",
                color: "var(--button-primary-text)",
                borderRadius: borderRadius.md,
                textDecoration: "none",
                fontSize: typography.sizes.sm,
                fontWeight: typography.weights.medium,
              }}
            >
              New Page
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: spacing.xs }}>
              <input
                type="text"
                placeholder="Search pages"
                value={search.value}
                onInput$={(event) => {
                  search.value = (event.target as HTMLInputElement).value;
                }}
                style={{
                  padding: `0.5rem ${spacing.sm}`,
                  borderRadius: borderRadius.md,
                  border: `1px solid var(--border)`,
                  background: "var(--surface-2)",
                  color: "var(--text-primary)",
                  minWidth: "220px",
                }}
              />
            </div>
          </div>
          {loading.value ? (
            <div style={{ padding: spacing.lg, color: "var(--text-secondary)", textAlign: "center" }}>
              Loading pages...
            </div>
          ) : pages.value.length === 0 ? (
            <div style={{ padding: spacing.lg, color: "var(--text-secondary)", border: "1px dashed var(--border)", borderRadius: borderRadius.lg, textAlign: "center" }}>
              No pages yet. Create your first page.
            </div>
          ) : (
            <ProductTable
              products={pages}
              profileSlug={appState.activeProfile?.slug ?? ""}
              pathPrefix="/"
              onEdit$={$((id: string) => {
                nav(`/dashboard/pages/edit/?id=${id}`);
              })}
              onDelete$={deletePage}
              onToggleStatus$={toggleStatus}
              showPrice={false}
              showSales={false}
              showStatus={true}
              showEdit={true}
              showDelete={true}
              showView={true}
            />
          )}
        </div>
      </div>
    </div>
  );
});
