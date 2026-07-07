// src/lib/links-service.ts
//
// WHAT:  Service layer for all link + page-settings IPC operations.
// WHY:   Keeps IPC logic out of page components. Single responsibility.
//        Page components call these functions — never invoke() directly.
// FLOW:
//   Page component → LinksService method → invoke() → Rust command → DB → response

import {
  getLinks,
  createLink,
  updateLink,
  deleteLink,
  getProfile,
  getPageSettings,
  updatePageSettings,
} from "~/lib/ipc";
import type { LinkRow, ProfileRow, SettingsRow, CreateLinkData, UpdateLinkData, UpsertSettingsData } from "~/lib/types";

// ── Page-level data shape ─────────────────────────────────────────────────────

export interface ProfilePageData {
  profile: ProfileRow;
  links: LinkRow[];
  categoryLinks: LinkRow[];         // filtered: category_id === categorySlug
  settings: SettingsRow | null;
  enabledCategories: string[];
  categoryVisibility: Record<string, boolean>;
}

// ── Load everything for the profile/links page in one call ───────────────────

export async function loadProfilePageData(categorySlug = "links"): Promise<ProfilePageData> {
  const [profile, links, settings] = await Promise.all([
    getProfile(),
    getLinks(),
    getPageSettings(),
  ]);

  const categoryLinks = links.filter((l) => l.category_id === categorySlug);

  let enabledCategories: string[] = ["links"];
  try {
    const parsed = profile.enabled_categories ? JSON.parse(profile.enabled_categories) as string[] : [];
    enabledCategories = [...new Set(["links", ...parsed])];
  } catch { /* keep default */ }

  let categoryVisibility: Record<string, boolean> = {};
  try {
    categoryVisibility = profile.category_visibility
      ? JSON.parse(profile.category_visibility) as Record<string, boolean>
      : {};
  } catch { /* keep default */ }

  return { profile, links, categoryLinks, settings, enabledCategories, categoryVisibility };
}

// ── Link mutations ────────────────────────────────────────────────────────────

export async function addLink(data: CreateLinkData): Promise<LinkRow> {
  return createLink(data);
}

export async function editLink(id: string, data: UpdateLinkData): Promise<LinkRow> {
  return updateLink(id, data);
}

export async function removeLink(id: string): Promise<void> {
  return deleteLink(id);
}

export async function toggleLinkActive(link: LinkRow): Promise<LinkRow> {
  return updateLink(link.id, { is_active: !link.is_active });
}

export async function reorderLinks(links: LinkRow[]): Promise<void> {
  await Promise.all(
    links.map((l, i) => updateLink(l.id, { order_index: i }))
  );
}

// ── SEO settings mutation ─────────────────────────────────────────────────────

export interface SeoFormData {
  og_title: string;
  og_description: string;
  og_image: string;
  robots: string;
  block_indexing: boolean;
}

export async function saveSeoSettings(profileId: string, data: SeoFormData): Promise<SettingsRow> {
  let robots = data.robots.trim() || "index, follow";
  if (data.block_indexing && robots.toLowerCase() === "index, follow") robots = "noindex, nofollow";
  if (!data.block_indexing && robots.toLowerCase() === "noindex, nofollow") robots = "index, follow";

  const payload: UpsertSettingsData = {
    profile_id: profileId,
    og_title: data.og_title.trim() || null,
    og_description: data.og_description.trim() || null,
    og_image: data.og_image.trim() || null,
    robots,
  };

  return updatePageSettings(payload);
}
