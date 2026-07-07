// src/routes/dashboard/c/[category]/index.tsx
//
// WHAT:  Dynamic category page — renders links for the selected category slug.
//        Exact pixel-match of businesskit-web /dashboard/c/[category].
//
// HOW:   useLocation().params.category → slug (e.g. "links", "books").
//        getLinks() → allLinks → filter by category_id === slug (client-side).
//        Pushes state into CategoryCtx so AppTopbar can render:
//          • Hide On Profile toggle  • SEO button  • Live preview link
//        The category-header is GONE — those actions now live in AppTopbar.
//
// FLOW:
//   Mount → getLinks() + getProfile() + getPageSettings() (parallel)
//   useTask$ tracks params.category → filters allLinks → categoryLinks
//   useTask$ tracks mount → pushes slug/profileSlug/seoSettings into CategoryCtx
//   AppTopbar reads CategoryCtx → renders 3 action buttons in its right slot
//   + Add → LinkModal(open) → create_link({ category_id: slug }) → prepend
//   Edit  → LinkModal(link) → update_link → replace in list
//   Delete → confirm → delete_link → remove from list
//
// RULES:
//   No routeLoader$. No server$. No fetch(). IPC only via links-service / ipc.ts.
//   No category-header in this page — AppTopbar owns those actions now.
//   No extra padding — app-content provides 2rem, c/layout provides margin-left.

import {
  $, component$, useComputed$, useSignal,
  useStylesScoped$, useTask$, useVisibleTask$,
} from "@builder.io/qwik";
import { useLocation } from "@builder.io/qwik-city";
import { LinkModal } from "~/components/LinkModal";
import { getLinks, getProfile, getPageSettings } from "~/lib/ipc";
import { removeLink, toggleLinkActive, reorderLinks, saveSeoSettings } from "~/lib/links-service";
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
  const loc    = useLocation();
  const catCtx = useCategoryCtx();

  // ── Raw data ──────────────────────────────────────────────────────────────
  const profileId    = useSignal<string | null>(null);
  const allLinks     = useSignal<LinkRow[]>([]);
  const seoSettings  = useSignal<SettingsRow | null>(null);
  const loading      = useSignal(true);
  const loadError    = useSignal<string | null>(null);

  // ── Per-category filtered view ────────────────────────────────────────────
  const categoryLinks = useSignal<LinkRow[]>([]);

  // ── UI ────────────────────────────────────────────────────────────────────
  const searchQuery = useSignal("");
  const draggedId   = useSignal<string | null>(null);

  // ── Modal signals ─────────────────────────────────────────────────────────
  const modalOpen    = useSignal(false);
  const editingLink  = useSignal<LinkRow | null>(null);
  const profileIdSig = useSignal<string | null>(null);

  // ── Load all data on first paint ──────────────────────────────────────────
  useVisibleTask$(async () => {
    try {
      loading.value   = true;
      loadError.value = null;

      const [profile, links, settings] = await Promise.all([
        getProfile(), getLinks(), getPageSettings(),
      ]);

      profileId.value    = profile.id;
      profileIdSig.value = profile.id;
      allLinks.value     = links;
      seoSettings.value  = settings;

      // Push profile info into context for AppTopbar
      catCtx.profileSlug.value  = profile.slug;
      catCtx.profileTitle.value = profile.title;
      catCtx.seoSettings.value  = settings;

      // Register SEO save handler so AppTopbar's SeoSettingsModal can call back here
      catCtx.onSeoSave$.value = $(async (data: any) => {
        if (!profileId.value) return;
        catCtx.seoSaving.value = true;
        try {
          const updated = await saveSeoSettings(profileId.value, data);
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
  });

  // ── Re-filter when slug OR allLinks changes ───────────────────────────────
  useTask$(({ track }) => {
    const slug  = track(() => loc.params.category);
    const links = track(() => allLinks.value);
    categoryLinks.value = links.filter((l) => l.category_id === slug);

    // Keep AppTopbar in sync with current category
    catCtx.categorySlug.value = slug;
  });

  // Clear CategoryCtx when navigating away
  useVisibleTask$(({ cleanup }) => {
    cleanup(() => { catCtx.categorySlug.value = ""; });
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

  const slug  = loc.params.category;
  const label = categoryLabel(slug);

  // ── Handlers ──────────────────────────────────────────────────────────────

  const openAdd$  = $(() => { editingLink.value = null; modalOpen.value = true; });
  const openEdit$ = $((link: LinkRow) => { editingLink.value = link; modalOpen.value = true; });

  const handleLinkSaved$ = $(async (saved: LinkRow) => {
    const idx = allLinks.value.findIndex((l) => l.id === saved.id);
    allLinks.value = idx >= 0
      ? allLinks.value.map((l) => l.id === saved.id ? saved : l)
      : [saved, ...allLinks.value];
    modalOpen.value   = false;
    editingLink.value = null;
  });

  const handleDelete$ = $(async (linkId: string) => {
    if (!window.confirm("Delete this link?")) return;
    try {
      await removeLink(linkId);
      allLinks.value = allLinks.value.filter((l) => l.id !== linkId);
    } catch (e) { console.error("Delete failed:", e); }
  });

  const handleToggle$ = $(async (link: LinkRow) => {
    try {
      const updated  = await toggleLinkActive(link);
      allLinks.value = allLinks.value.map((l) => l.id === updated.id ? updated : l);
    } catch (e) { console.error("Toggle failed:", e); }
  });

  const handleDrop$ = $(async (targetId: string) => {
    const from = draggedId.value;
    if (!from || from === targetId) { draggedId.value = null; return; }
    const arr  = [...categoryLinks.value];
    const fi   = arr.findIndex((l) => l.id === from);
    const ti   = arr.findIndex((l) => l.id === targetId);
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
    <div>

      {/* ── Stats ── */}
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

      {/* ── Toolbar ── */}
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

        <span class="links-count">
          {filteredLinks.value.length} of {categoryLinks.value.length}
        </span>
      </div>

      {/* ── Table ── */}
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
                          <circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/>
                          <circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/>
                          <circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>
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
                        title={link.is_active ? "Deactivate" : "Activate"}
                      />
                    </td>
                    <td>
                      <div class="link-actions-cell">
                        <button type="button" class="icon-btn" title="Edit" onClick$={() => openEdit$(link)}>
                          <LuPencil style="width:1rem;height:1rem;" />
                        </button>
                        <a href={link.url} target="_blank" class="icon-btn" title="Open URL">
                          <LuExternalLink style="width:1rem;height:1rem;" />
                        </a>
                        <button type="button" class="icon-btn danger" title="Delete" onClick$={() => handleDelete$(link.id)}>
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

      {/* LinkModal — opened from Add / Edit */}
      <LinkModal
        open={modalOpen}
        editingLink={editingLink}
        profileId={profileIdSig}
        onSaved$={handleLinkSaved$}
        defaultCategorySlug={slug}
      />
    </div>
  );
});
