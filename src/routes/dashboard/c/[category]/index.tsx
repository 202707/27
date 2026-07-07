// src/routes/dashboard/c/[category]/index.tsx
//
// WHAT:  Dynamic category page — shows links for the selected category slug.
//        CategorySidebar is rendered HERE as a sticky left column inside
//        app-content. No position:fixed needed — avoids WKWebView clipping.
//
// HOW:   The page wraps its content in a full-bleed flex row that negates
//        app-content's 2rem padding so the sidebar starts flush to the edge.
//        Left column: CategorySidebar (sticky, height fills viewport).
//        Right column: scrollable page content with its own padding.
//
// FLOW:
//   Mount → getLinks() + getProfile() + getPageSettings() (parallel IPC)
//   useTask$(track category) → filter allLinks by category_id === slug
//   useVisibleTask$ → push slug/profileSlug/seoSettings into CategoryCtx
//                     so AppTopbar can render Hide/SEO/Eye buttons
//   Cleanup (unmount) → clear CategoryCtx so AppTopbar reverts to default

import {
  $, component$, useComputed$, useSignal,
  useStylesScoped$, useTask$, useVisibleTask$,
} from "@builder.io/qwik";
import { useLocation } from "@builder.io/qwik-city";
import { LinkModal } from "~/components/LinkModal";
import { CategorySidebar } from "~/components/CategorySidebar";
import { PageTypesModal } from "~/components/PageTypesModal";
import { getLinks, getProfile, getPageSettings } from "~/lib/ipc";
import { deleteLink, updateLink, reorderLinks, updatePageSettings } from "~/lib/ipc";
import { useCategoryCtx } from "~/lib/category-context";
import type { LinkRow, SettingsRow } from "~/lib/types";
import { LuPencil, LuTrash2, LuExternalLink } from "@qwikest/icons/lucide";
import styles from "./category.css?inline";

// ── Helpers ───────────────────────────────────────────────────────────────────

function categoryLabel(slug: string): string {
  const map: Record<string, string> = {
    links: "Links", about: "About", landing: "Landing", all: "All Pages",
    books: "Books", courses: "Courses", events: "Events", gallery: "Gallery",
    faqs: "FAQs", feed: "Feed", gears: "Gears", groups: "Groups",
    movies: "Movies", music: "Music", news: "News", newsletter: "Newsletter",
    portfolio: "Portfolio", shop: "Shop", startups: "Startups",
    tools: "Tools", wears: "Wears", store: "Store", downloads: "Downloads",
  };
  return map[slug] ?? (slug.charAt(0).toUpperCase() + slug.slice(1));
}

// ── Component ─────────────────────────────────────────────────────────────────

export default component$(() => {
  useStylesScoped$(styles);
  const loc = useLocation();
  const catCtx = useCategoryCtx();

  // ── Data ──────────────────────────────────────────────────────────────────
  const profileId = useSignal<string | null>(null);
  const allLinks = useSignal<LinkRow[]>([]);
  const seoSettings = useSignal<SettingsRow | null>(null);
  const loading = useSignal(true);
  const loadError = useSignal<string | null>(null);

  // ── Sidebar state ─────────────────────────────────────────────────────────
  const collapsed = useSignal(false);
  const enabledCats = useSignal<string[]>(["links"]);
  const pageTypesOpen = useSignal(false);
  const pageTypesSaving = useSignal(false);

  // ── Filtered view for current category ────────────────────────────────────
  const categoryLinks = useSignal<LinkRow[]>([]);

  // ── UI ────────────────────────────────────────────────────────────────────
  const searchQuery = useSignal("");
  const draggedId = useSignal<string | null>(null);

  // ── Link modal ────────────────────────────────────────────────────────────
  const modalOpen = useSignal(false);
  const editingLink = useSignal<LinkRow | null>(null);
  const profileIdSig = useSignal<string | null>(null);

  // ── Load data on first paint ──────────────────────────────────────────────
  useVisibleTask$(async () => {
    try {
      loading.value = true;
      loadError.value = null;

      const [profile, links, settings] = await Promise.all([
        getProfile(), getLinks(), getPageSettings(),
      ]);

      profileId.value = profile.id;
      profileIdSig.value = profile.id;
      allLinks.value = links;
      console.log("Fetched links:", links);
      seoSettings.value = settings;

      try {
        const parsed = JSON.parse(profile.enabled_categories || "[]") as string[];
        enabledCats.value = [...new Set(["links", ...parsed])];
      } catch { /* keep default ["links"] */ }

      // Push profile info + SEO save handler into CategoryCtx for AppTopbar
      catCtx.profileSlug.value = profile.slug;
      catCtx.profileTitle.value = profile.title;
      catCtx.seoSettings.value = settings;
      catCtx.onSeoSave$.value = $(async (data: any) => {
        if (!profileId.value) return;
        catCtx.seoSaving.value = true;
        try {
          const updated = await updatePageSettings(profileId.value, data);
          seoSettings.value = updated;
          catCtx.seoSettings.value = updated;
          catCtx.seoOpen.value = false;
        } finally {
          catCtx.seoSaving.value = false;
        }
      });
    } catch (e) {
      loadError.value = String(e);
    } finally {
      loading.value = false;
    }

    // Clear CategoryCtx when navigating away from category pages
    return () => { catCtx.categorySlug.value = ""; };
  });

  const currentCategory = useComputed$(() => loc.params.category);

  useTask$(({ track }) => {
    const slug = track(() => currentCategory.value);
    const links = track(() => allLinks.value);
    categoryLinks.value = links.filter((l) => (l.category_slug || l.category_id) === slug);
    catCtx.categorySlug.value = slug;
  });

  useTask$(({ track }) => {
    const isCollapsed = track(() => collapsed.value);
    catCtx.sidebarCollapsed.value = isCollapsed;
  });

  // ── Computed ──────────────────────────────────────────────────────────────
  const filteredLinks = useComputed$(() => {
    const q = searchQuery.value.toLowerCase().trim();
    if (!q) return categoryLinks.value;
    return categoryLinks.value.filter((l) =>
      [l.title, l.description ?? "", l.url, l.keywords ?? ""]
        .some((f) => f.toLowerCase().includes(q))
    );
  });

  const label = categoryLabel(currentCategory.value);

  // ── Handlers ──────────────────────────────────────────────────────────────
  const openAdd$ = $(() => { editingLink.value = null; modalOpen.value = true; });
  const openEdit$ = $((link: LinkRow) => { editingLink.value = link; modalOpen.value = true; });

  const handleLinkSaved$ = $(async (saved: LinkRow) => {
    const idx = allLinks.value.findIndex((l) => l.id === saved.id);
    allLinks.value = idx >= 0
      ? allLinks.value.map((l) => l.id === saved.id ? saved : l)
      : [saved, ...allLinks.value];
    modalOpen.value = false;
    editingLink.value = null;
  });

  const handleDelete$ = $(async (linkId: string) => {
    if (!window.confirm("Delete this link?")) return;
    try {
      await deleteLink(linkId);
      allLinks.value = allLinks.value.filter((l) => l.id !== linkId);
    } catch (e) { console.error("Delete failed:", e); }
  });

  const handleToggle$ = $(async (link: LinkRow) => {
    try {
      const updated = await updateLink(link);
      allLinks.value = allLinks.value.map((l) => l.id === updated.id ? updated : l);
    } catch (e) { console.error("Toggle failed:", e); }
  });

  const handleDrop$ = $(async (targetId: string) => {
    const from = draggedId.value;
    if (!from || from === targetId) { draggedId.value = null; return; }
    const arr = [...categoryLinks.value];
    const fi = arr.findIndex((l) => l.id === from);
    const ti = arr.findIndex((l) => l.id === targetId);
    if (fi < 0 || ti < 0) { draggedId.value = null; return; }
    const [moved] = arr.splice(fi, 1);
    arr.splice(ti, 0, moved);
    const reordered = arr.map((l, i) => ({ ...l, order_index: i }));
    allLinks.value = allLinks.value.map((l) => reordered.find((r) => r.id === l.id) ?? l);
    draggedId.value = null;
    await reorderLinks(reordered);
  });

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <>
      {/* ── CategorySidebar column ── */}
      <CategorySidebar
        collapsed={collapsed}
        allLinks={allLinks}
        enabledCategories={enabledCats}
        onToggle$={$(() => { collapsed.value = !collapsed.value; })}
        onManageCms$={$(() => { pageTypesOpen.value = true; })}
      />

      {/* ── Main content column ── */}
      <div style="flex:1;overflow-y:auto;padding:0;min-width:0;">

        {/* Stats */}
        <div class="category-stats">
          <div class="stat-card">
            <h3>Total {label}</h3>
            <div class="stat-value">{categoryLinks.value.length}</div>
            <div class="stat-description">in this category</div>
          </div>
          <div class="stat-card">
            <h3>Active</h3>
            <div class="stat-value">{categoryLinks.value.filter((l) => l.is_active).length}</div>
            <div class="stat-description">currently visible</div>
          </div>
          <div class="stat-card">
            <h3>Clicks</h3>
            <div class="stat-value">—</div>
            <div class="stat-description">analytics coming soon</div>
          </div>
        </div>

        {/* Toolbar */}
        <div class="links-toolbar">
          <button class="add-link-btn" onClick$={openAdd$}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Add link
          </button>
          <div class="search-bar">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
            </svg>
            <input
              type="text"
              placeholder={`Search ${label.toLowerCase()}…`}
              value={searchQuery.value}
              onInput$={(e) => { searchQuery.value = (e.target as HTMLInputElement).value; }}
            />
          </div>
          <span class="links-count">{filteredLinks.value.length} of {categoryLinks.value.length}</span>
        </div>

        {/* Links table */}
        <div class="links-section">
          {loading.value ? (
            <div class="empty-state"><p>Loading…</p></div>
          ) : loadError.value ? (
            <div class="empty-state"><p style="color:var(--error);">{loadError.value}</p></div>
          ) : filteredLinks.value.length === 0 ? (
            <div class="empty-state">
              {searchQuery.value ? (
                <>
                  <p>No results for "{searchQuery.value}"</p>
                  <button class="add-link-btn" onClick$={() => { searchQuery.value = ""; }}>Clear</button>
                </>
              ) : (
                <>
                  <p>No {label.toLowerCase()} yet.</p>
                  <button class="add-link-btn" onClick$={openAdd$}>Add your first link</button>
                </>
              )}
            </div>
          ) : (
            <div class="table-scroll">
              <table class="links-table">
                <thead>
                  <tr>
                    <th style="width:2rem;" />
                    <th>Title</th>
                    <th>URL</th>
                    <th>Status</th>
                    <th style="text-align:right;">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLinks.value.map((link) => (
                    <tr
                      key={link.id}
                      draggable={!searchQuery.value}
                      onDragStart$={() => { draggedId.value = link.id; }}
                      onDragOver$={(e) => { e.preventDefault(); }}
                      onDrop$={() => handleDrop$(link.id)}
                      style={draggedId.value === link.id ? "opacity:0.5;" : ""}
                    >
                      <td>
                        <span class="drag-handle">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="9" cy="6" r="1" /><circle cx="15" cy="6" r="1" />
                            <circle cx="9" cy="12" r="1" /><circle cx="15" cy="12" r="1" />
                            <circle cx="9" cy="18" r="1" /><circle cx="15" cy="18" r="1" />
                          </svg>
                        </span>
                      </td>
                      <td>
                        <div class="link-title-cell">
                          {link.image_url
                            ? <img src={link.image_url} alt="" width={32} height={32} />
                            : <div class="link-placeholder-sm">{link.title.charAt(0).toUpperCase()}</div>}
                          <span>{link.title}</span>
                        </div>
                      </td>
                      <td class="link-url-cell">{link.url}</td>
                      <td>
                        <button
                          type="button"
                          class={`status-toggle${link.is_active ? " active" : ""}`}
                          onClick$={() => handleToggle$(link)}
                        />
                      </td>
                      <td>
                        <div class="link-actions-cell">
                          <button type="button" class="icon-btn" onClick$={() => openEdit$(link)}>
                            <LuPencil style="width:1rem;height:1rem;" />
                          </button>
                          <a href={link.url} target="_blank" class="icon-btn">
                            <LuExternalLink style="width:1rem;height:1rem;" />
                          </a>
                          <button type="button" class="icon-btn danger" onClick$={() => handleDelete$(link.id)}>
                            <LuTrash2 style="width:1rem;height:1rem;" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      <LinkModal
        open={modalOpen}
        editingLink={editingLink}
        profileId={profileIdSig}
        onSaved$={handleLinkSaved$}
        activeCategory={currentCategory.value}
      />
      <PageTypesModal
        open={pageTypesOpen}
        enabled={enabledCats}
        saving={pageTypesSaving}
        onSave$={async (enabled) => {
          pageTypesSaving.value = true;
          enabledCats.value = [...new Set(["links", ...enabled])];
          pageTypesOpen.value = false;
          pageTypesSaving.value = false;
        }}
      />
    </>
  );
});
