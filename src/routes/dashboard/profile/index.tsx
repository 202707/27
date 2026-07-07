// src/routes/dashboard/profile/index.tsx
//
// WHAT:  Links page — Tauri equivalent of web /dashboard/c/links.
//        Exact pixel-for-pixel match of businesskit-web category page design.
//
// HOW:   useVisibleTask$ → getLinks() → populate signals (no server$, no routeLoader$).
//        category_id in Tauri UserDB = slug string (e.g. "links").
//        So all links returned are shown here (profile page = links category).
//        Mutations → links-service → invoke() → Rust UserDB.
//
// FLOW:
//   Paint → getLinks() → categoryLinks (all links, category_id = "links")
//   + Add → LinkModal(open) → create_link → prepend to list
//   Edit → LinkModal(editing link) → update_link → replace in list
//   Delete → confirm → delete_link → remove from list
//   Toggle → update_link(is_active) → update in list
//   Drag row → reorderLinks() → update order_index on all
//   SEO → SeoSettingsModal → update_page_settings
//
// CSS:  profile.css (exact copy of web category.css).
//       No extra padding — app-content in global.css provides 2rem.
//       .category-header bleeds edge-to-edge: margin: -2rem -2rem 1rem.

import { $, component$, useComputed$, useSignal, useStylesScoped$, useVisibleTask$ } from "@builder.io/qwik";
import { LinkModal } from "~/components/LinkModal";
import { SeoSettingsModal } from "~/components/SeoSettingsModal";
import type { SeoFormData } from "~/components/SeoSettingsModal";
import { getLinks, getProfile, getPageSettings } from "~/lib/ipc";
import { removeLink, toggleLinkActive, reorderLinks, saveSeoSettings } from "~/lib/links-service";
import type { LinkRow, SettingsRow } from "~/lib/types";
import { LuPencil, LuTrash2, LuExternalLink, LuEye } from "@qwikest/icons/lucide";
import styles from "./profile.css?inline";

export default component$(() => {
  useStylesScoped$(styles);

  // ── Data ────────────────────────────────────────────────────────────────────
  const profileId    = useSignal<string | null>(null);
  const profileSlug  = useSignal<string>("");
  const profileTitle = useSignal<string>("");
  const links        = useSignal<LinkRow[]>([]);
  const seoSettings  = useSignal<SettingsRow | null>(null);
  const loading      = useSignal(true);
  const loadError    = useSignal<string | null>(null);

  // ── UI ──────────────────────────────────────────────────────────────────────
  const searchQuery  = useSignal("");
  const draggedId    = useSignal<string | null>(null);
  const isHidden     = useSignal(false);   // category visibility (persisted later via update_profile)

  // ── Modal signals ───────────────────────────────────────────────────────────
  // Must be Signal<T> because LinkModal/SeoSettingsModal accept Signal props
  const modalOpen    = useSignal(false);
  const editingLink  = useSignal<LinkRow | null>(null);
  const profileIdSig = useSignal<string | null>(null);

  const seoOpen   = useSignal(false);
  const seoSaving = useSignal(false);

  // ── Computed ────────────────────────────────────────────────────────────────
  const filteredLinks = useComputed$(() => {
    const q = searchQuery.value.toLowerCase().trim();
    if (!q) return links.value;
    return links.value.filter((l) =>
      [l.title, l.description ?? "", l.url, l.keywords ?? ""]
        .some((f) => f.toLowerCase().includes(q))
    );
  });

  // ── Load data on first paint ─────────────────────────────────────────────
  useVisibleTask$(async () => {
    try {
      loading.value   = true;
      loadError.value = null;

      const [profile, allLinks, settings] = await Promise.all([
        getProfile(),
        getLinks(),
        getPageSettings(),
      ]);

      profileId.value    = profile.id;
      profileSlug.value  = profile.slug;
      profileTitle.value = profile.title;
      links.value        = allLinks;   // category_id = "links" slug in Tauri UserDB
      seoSettings.value  = settings;
      profileIdSig.value = profile.id;
    } catch (e) {
      loadError.value = String(e);
      console.error("[profile page] load failed:", e);
    } finally {
      loading.value = false;
    }
  });

  // ── Handlers ────────────────────────────────────────────────────────────────

  const openAdd$  = $(() => { editingLink.value = null; modalOpen.value = true; });
  const openEdit$ = $((link: LinkRow) => { editingLink.value = link; modalOpen.value = true; });

  const handleLinkSaved$ = $(async (saved: LinkRow) => {
    const idx = links.value.findIndex((l) => l.id === saved.id);
    links.value = idx >= 0
      ? links.value.map((l) => l.id === saved.id ? saved : l)
      : [saved, ...links.value];
    modalOpen.value   = false;
    editingLink.value = null;
  });

  const handleDelete$ = $(async (linkId: string) => {
    if (!window.confirm("Delete this link?")) return;
    try {
      await removeLink(linkId);
      links.value = links.value.filter((l) => l.id !== linkId);
    } catch (e) { console.error("Delete failed:", e); }
  });

  const handleToggle$ = $(async (link: LinkRow) => {
    try {
      const updated = await toggleLinkActive(link);
      links.value = links.value.map((l) => l.id === updated.id ? updated : l);
    } catch (e) { console.error("Toggle failed:", e); }
  });

  const handleDrop$ = $(async (targetId: string) => {
    const from = draggedId.value;
    if (!from || from === targetId) { draggedId.value = null; return; }
    const arr     = [...links.value];
    const fromIdx = arr.findIndex((l) => l.id === from);
    const toIdx   = arr.findIndex((l) => l.id === targetId);
    if (fromIdx < 0 || toIdx < 0) { draggedId.value = null; return; }
    const [moved] = arr.splice(fromIdx, 1);
    arr.splice(toIdx, 0, moved);
    links.value = arr.map((l, i) => ({ ...l, order_index: i }));
    draggedId.value = null;
    await reorderLinks(links.value);
  });

  const handleSeoSave$ = $(async (data: SeoFormData) => {
    if (!profileId.value) return;
    seoSaving.value = true;
    try {
      const updated    = await saveSeoSettings(profileId.value, data);
      seoSettings.value = updated;
      seoOpen.value    = false;
    } catch (e) { console.error("SEO save failed:", e); }
    finally { seoSaving.value = false; }
  });

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div>

      {/* ── Header — bleeds edge-to-edge within app-content's 2rem padding ── */}
      <header class="category-header">
        <h1>Links</h1>

        <div class="header-actions">

          {/* Hide on Profile toggle */}
          <button
            type="button"
            class={`visibility-btn${isHidden.value ? " is-hidden" : ""}`}
            aria-pressed={isHidden.value}
            onClick$={() => { isHidden.value = !isHidden.value; }}
          >
            <span class="visibility-label">Hide On Profile</span>
            <span class={`visibility-switch${isHidden.value ? " active" : ""}`}>
              <span class="switch-thumb" />
            </span>
          </button>

          {/* SEO */}
          <button type="button" class="seo-settings-btn"
            onClick$={() => { seoOpen.value = true; }}>
            SEO
          </button>

          {/* Live preview */}
          {profileSlug.value && (
            <a
              href={`https://${profileSlug.value}.businesskit.co/links`}
              target="_blank"
              class="icon-btn"
              title="Live preview"
            >
              <LuEye style="width:1rem;height:1rem;" />
            </a>
          )}
        </div>
      </header>

      {/* ── Stats ─────────────────────────────────────────────────────────── */}
      <div class="category-stats">
        <div class="stat-card">
          <h3>Total Links</h3>
          <div class="stat-value">{links.value.length}</div>
          <div class="stat-description">in this category</div>
        </div>
        <div class="stat-card">
          <h3>Active</h3>
          <div class="stat-value">{links.value.filter((l) => l.is_active).length}</div>
          <div class="stat-description">currently visible</div>
        </div>
        <div class="stat-card">
          <h3>Clicks</h3>
          <div class="stat-value">—</div>
          <div class="stat-description">analytics coming soon</div>
        </div>
      </div>

      {/* ── Toolbar ───────────────────────────────────────────────────────── */}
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
            placeholder="Search links…"
            value={searchQuery.value}
            onInput$={(e) => { searchQuery.value = (e.target as HTMLInputElement).value; }}
          />
        </div>

        <span class="links-count">
          {filteredLinks.value.length} of {links.value.length} links
        </span>
      </div>

      {/* ── Table ─────────────────────────────────────────────────────────── */}
      <div class="links-section">
        {loading.value ? (
          <div class="empty-state"><p>Loading…</p></div>
        ) : loadError.value ? (
          <div class="empty-state">
            <p style="color:var(--error);">{loadError.value}</p>
          </div>
        ) : filteredLinks.value.length === 0 ? (
          <div class="empty-state">
            {searchQuery.value ? (
              <>
                <p>No links match "{searchQuery.value}"</p>
                <button class="add-link-btn" onClick$={() => { searchQuery.value = ""; }}>Clear search</button>
              </>
            ) : (
              <>
                <p>No links in this category yet.</p>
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
                    {/* Drag handle */}
                    <td>
                      <span class="drag-handle">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/>
                          <circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/>
                          <circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>
                        </svg>
                      </span>
                    </td>

                    {/* Title + avatar */}
                    <td>
                      <div class="link-title-cell">
                        {link.image_url
                          ? <img src={link.image_url} alt="" width={32} height={32} />
                          : <div class="link-placeholder-sm">{link.title.charAt(0).toUpperCase()}</div>}
                        <span>{link.title}</span>
                      </div>
                    </td>

                    {/* URL */}
                    <td class="link-url-cell">{link.url}</td>

                    {/* Active toggle */}
                    <td>
                      <button
                        type="button"
                        class={`status-toggle${link.is_active ? " active" : ""}`}
                        onClick$={() => handleToggle$(link)}
                        title={link.is_active ? "Deactivate" : "Activate"}
                      />
                    </td>

                    {/* Actions */}
                    <td>
                      <div class="link-actions-cell">
                        <button type="button" class="icon-btn" title="Edit"
                          onClick$={() => openEdit$(link)}>
                          <LuPencil style="width:1rem;height:1rem;" />
                        </button>
                        <a href={link.url} target="_blank" class="icon-btn" title="Open URL">
                          <LuExternalLink style="width:1rem;height:1rem;" />
                        </a>
                        <button type="button" class="icon-btn danger" title="Delete"
                          onClick$={() => handleDelete$(link.id)}>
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

      {/* ── Modals ────────────────────────────────────────────────────────── */}
      <LinkModal
        open={modalOpen}
        editingLink={editingLink}
        profileId={profileIdSig}
        onSaved$={handleLinkSaved$}
      />

      <SeoSettingsModal
        open={seoOpen}
        profileTitle={profileTitle.value}
        initialValues={seoSettings}
        saving={seoSaving}
        onSave$={handleSeoSave$}
      />
    </div>
  );
});
