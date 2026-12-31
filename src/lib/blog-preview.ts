// src/lib/blog-preview.ts
// Helpers to map bot/agent blog tool approval payloads to CMS links and read-only ArticleModal previews.

import type { ContentRow } from "~/lib/types";

export interface BlogCmsLinkInfo {
  slug: string;
  title: string;
  href: string;
  label: string;
}

const CONTENT_TOOL_NAMES = new Set([
  "blog_post_create",
  "content_update",
  "content_publish",
  "content_delete",
]);

function pickString(obj: Record<string, any> | null | undefined, keys: string[]): string {
  if (!obj || typeof obj !== "object") return "";
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}

function normalizeCmsMeta(raw: string): { slug: string; title: string; label: string } {
  const s = raw.trim().toLowerCase();
  if (s === "docs" || s === "doc" || s.includes("doc")) {
    return { slug: "docs", title: "Docs", label: "Open in Docs" };
  }
  if (s === "guides" || s === "guide") {
    return { slug: "guides", title: "Guides", label: "Open in Guides" };
  }
  if (s === "n" || s === "newsletter" || s.includes("newsletter")) {
    return { slug: "n", title: "Newsletter", label: "Open in Newsletter" };
  }
  return { slug: "blog", title: "Blog", label: "Open in Blog" };
}

export function getBlogCmsLinkInfo(
  toolName: string | null | undefined,
  args: Record<string, any> | null | undefined,
): BlogCmsLinkInfo | null {
  if (!toolName || !CONTENT_TOOL_NAMES.has(toolName)) return null;
  const rawType = pickString(args, ["content_type", "cms_slug", "hub", "type"]);
  const meta = normalizeCmsMeta(rawType);
  return {
    slug: meta.slug,
    title: meta.title,
    href: `/dashboard/content/${meta.slug}/`,
    label: meta.label,
  };
}

export function canPreviewContentArgs(
  toolName: string | null | undefined,
  args: Record<string, any> | null | undefined,
): boolean {
  if (!toolName || !CONTENT_TOOL_NAMES.has(toolName) || !args || typeof args !== "object") {
    return false;
  }
  const body = pickString(args, ["body_html", "html", "content", "body_or_brief", "body"]);
  const title = pickString(args, ["title"]);
  return Boolean(body || title);
}

export function buildContentPreviewFromArgs(
  toolName: string | null | undefined,
  args: Record<string, any> | null | undefined,
  idSeed: string,
): { article: ContentRow; cmsSlug: string; cmsTitle: string } | null {
  if (!canPreviewContentArgs(toolName, args)) return null;
  const safeArgs = args as Record<string, any>;
  const rawType = pickString(safeArgs, ["content_type", "cms_slug", "hub", "type"]);
  const meta = normalizeCmsMeta(rawType);
  const title = pickString(safeArgs, ["title"]) || "(Untitled Draft)";
  const slug =
    pickString(safeArgs, ["slug"]) ||
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") ||
    "draft-preview";
  const body = pickString(safeArgs, ["body_html", "html", "content", "body_or_brief", "body"]);
  const excerpt = pickString(safeArgs, ["excerpt", "summary"]) || null;
  const aiSummary = pickString(safeArgs, ["ai_summary"]) || null;
  const heroImageUrl = pickString(safeArgs, ["hero_image_url", "cover_image_url", "image_url"]) || null;
  const ctaUrl = pickString(safeArgs, ["cta_button_url"]) || null;
  const ctaText = pickString(safeArgs, ["cta_button_text"]) || null;
  const detailsRaw = safeArgs.additional_details;
  const additionalDetails =
    typeof detailsRaw === "string"
      ? detailsRaw
      : Array.isArray(detailsRaw) || (detailsRaw && typeof detailsRaw === "object")
        ? JSON.stringify(detailsRaw)
        : "[]";
  const pubRaw = safeArgs.published;
  const published = pubRaw === true || pubRaw === 1 || pubRaw === "1" || pubRaw === "true" ? 1 : 0;
  const nowIso = new Date().toISOString();

  return {
    cmsSlug: meta.slug,
    cmsTitle: meta.title,
    article: {
      id: `preview_${idSeed}`,
      cms_id: pickString(safeArgs, ["cms_id"]) || null,
      category_id: null,
      profile_id: "",
      user_id: "",
      media_id: null,
      slug,
      title,
      content: body || null,
      excerpt,
      hero_image_url: heroImageUrl,
      cta_button_url: ctaUrl,
      cta_button_text: ctaText,
      additional_details: additionalDetails,
      published,
      hidden: 0,
      collection_id: null,
      hide_author: 0,
      image_ads: null,
      ai_summary: aiSummary,
      created_at: nowIso,
      updated_at: nowIso,
    },
  };
}
