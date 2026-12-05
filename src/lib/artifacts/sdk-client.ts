// src/lib/artifacts/sdk-client.ts
//
// Lazy-loads `@hyperframes/sdk@0.10.10` exclusively inside the Artifacts editor route
// so the main app bundle remains lightweight.
// Provides composition helpers, section/slide extraction with comments & notes,
// carousel themes/aspect ratios, and metadata serialization.

import type { Composition, ElementSnapshot } from "@hyperframes/sdk";
import type { ArtifactMetadata, ArtifactType } from "~/lib/types";

export type { Composition, ElementSnapshot };

export async function openArtifactComposition(html: string): Promise<Composition> {
  const sdk = await import("@hyperframes/sdk");
  return sdk.openComposition(html);
}

export interface ArtifactCommentEntry {
  hfId: string;
  tag: string;
  text: string;
  comment: string;
}

export function collectCommentsFromComposition(comp: Composition): ArtifactCommentEntry[] {
  const out: ArtifactCommentEntry[] = [];
  for (const el of comp.getElements()) {
    const c = el.attributes["data-comment"];
    if (c && c.trim()) {
      out.push({
        hfId: el.scopedId || el.id,
        tag: el.tag,
        text: (el.text || "").slice(0, 80),
        comment: c.trim(),
      });
    }
  }
  return out;
}

export interface CssVarEntry {
  name: string;
  value: string;
}

export function extractCssVariablesFromHtml(html: string): CssVarEntry[] {
  const seen = new Map<string, string>();
  const styleMatches = html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi);
  for (const m of styleMatches) {
    const css = m[1] || "";
    const varMatches = css.matchAll(/(--[a-zA-Z0-9_-]+)\s*:\s*([^;}\n]+);/g);
    for (const vm of varMatches) {
      const name = vm[1].trim();
      const value = vm[2].trim();
      if (!seen.has(name)) {
        seen.set(name, value);
      }
    }
  }
  return Array.from(seen.entries()).map(([name, value]) => ({ name, value }));
}

export function replaceCssVariableInHtml(html: string, varName: string, nextValue: string): string {
  const escaped = varName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(${escaped}\\s*:\\s*)([^;}\\n]+)(;)`, "i");
  if (re.test(html)) {
    return html.replace(re, `$1${nextValue}$3`);
  }
  return html;
}

export interface SlideInfo {
  index: number;
  hfId: string;
  title: string;
  notes: string;
  comment: string;
  childCommentsCount: number;
}

export function extractSectionsOrSlidesFromComposition(
  comp: Composition,
  type: ArtifactType,
): SlideInfo[] {
  const all = comp.getElements();
  const byId = new Map(all.map((e) => [e.id, e]));

  let containers: ElementSnapshot[];
  if (type === "slides" || type === "carousel") {
    containers = all.filter(
      (el) => el.tag.toLowerCase() === "section" && el.classNames.includes("slide"),
    );
  } else if (type === "report") {
    containers = all.filter((el) => el.tag.toLowerCase() === "section");
  } else {
    containers = all.filter((el) => el.classNames.includes("clip"));
  }

  function findFirstText(el: ElementSnapshot, tags: string[]): string {
    if (tags.includes(el.tag.toLowerCase()) && el.text && el.text.trim()) {
      return el.text.trim();
    }
    for (const ch of el.children) {
      const resolved = byId.get(ch.id) || ch;
      const hit = findFirstText(resolved, tags);
      if (hit) return hit;
    }
    return "";
  }

  function findNotes(el: ElementSnapshot): string {
    if (el.tag.toLowerCase() === "aside" && el.classNames.includes("notes")) {
      return (el.text || "").trim();
    }
    for (const ch of el.children) {
      const resolved = byId.get(ch.id) || ch;
      const n = findNotes(resolved);
      if (n) return n;
    }
    return "";
  }

  function countChildComments(el: ElementSnapshot, isRoot = true): number {
    let count = !isRoot && el.attributes["data-comment"]?.trim() ? 1 : 0;
    for (const ch of el.children) {
      const resolved = byId.get(ch.id) || ch;
      count += countChildComments(resolved, false);
    }
    return count;
  }

  return containers.map((s, idx) => {
    const explicitTitle = s.attributes["data-section-title"]?.trim();
    const defaultLabel =
      type === "report"
        ? `Section ${idx + 1}`
        : type === "video"
        ? `Clip ${idx + 1}`
        : `Slide ${idx + 1}`;
    const title =
      explicitTitle ||
      findFirstText(s, ["h1", "h2", "h3", "div"]) ||
      defaultLabel;
    return {
      index: idx,
      hfId: s.scopedId || s.id,
      title: title.slice(0, 64),
      notes: findNotes(s),
      comment: (s.attributes["data-comment"] || "").trim(),
      childCommentsCount: countChildComments(s),
    };
  });
}

export function extractSlidesFromComposition(comp: Composition): SlideInfo[] {
  return extractSectionsOrSlidesFromComposition(comp, "slides");
}

export function findNotesHfIdForSlide(comp: Composition, slideHfId: string): string | null {
  const slide = comp.getElement(slideHfId);
  if (!slide) return null;
  function walk(el: ElementSnapshot): string | null {
    if (el.tag.toLowerCase() === "aside" && el.classNames.includes("notes")) {
      return el.scopedId || el.id;
    }
    for (const ch of el.children) {
      const res = walk(ch);
      if (res) return res;
    }
    return null;
  }
  return walk(slide);
}

export const CAROUSEL_ASPECT_RATIOS = [
  { id: "4:5", label: "LinkedIn · 4:5", width: 1080, height: 1350, platform: "linkedin" },
  { id: "1:1", label: "Square · 1:1", width: 1080, height: 1080, platform: "instagram" },
  { id: "9:16", label: "Story · 9:16", width: 1080, height: 1920, platform: "instagram" },
  { id: "16:9", label: "Landscape · 16:9", width: 1920, height: 1080, platform: "linkedin" },
] as const;

export const CAROUSEL_THEMES = [
  {
    id: "gradient-corporate",
    label: "Gradient Corporate",
    swatch: "linear-gradient(135deg, #0b1957 0%, #1035ac 100%)",
    slideBg: "linear-gradient(155deg, #0b1957 0%, #1035ac 55%, #091d6a 100%)",
    slideText: "#f8fafc",
    slideMuted: "rgba(226, 232, 240, 0.85)",
    slideAccent: "#60a5fa",
  },
  {
    id: "editorial-ivory",
    label: "Editorial Ivory",
    swatch: "linear-gradient(135deg, #f5f5ef 0%, #e7e5d8 100%)",
    slideBg: "linear-gradient(155deg, #f8f7f2 0%, #edeadd 100%)",
    slideText: "#141413",
    slideMuted: "#57534e",
    slideAccent: "#4f46e5",
  },
  {
    id: "midnight-obsidian",
    label: "Midnight Obsidian",
    swatch: "linear-gradient(135deg, #09090b 0%, #27272a 100%)",
    slideBg: "linear-gradient(155deg, #09090b 0%, #18181b 100%)",
    slideText: "#fafafa",
    slideMuted: "#a1a1aa",
    slideAccent: "#a78bfa",
  },
  {
    id: "emerald-studio",
    label: "Emerald Studio",
    swatch: "linear-gradient(135deg, #064e3b 0%, #047857 100%)",
    slideBg: "linear-gradient(155deg, #052e2b 0%, #065f46 100%)",
    slideText: "#ecfdf5",
    slideMuted: "rgba(209, 250, 229, 0.84)",
    slideAccent: "#34d399",
  },
] as const;

export function parseArtifactMetadata(raw: string | null | undefined): ArtifactMetadata {
  if (!raw || typeof raw !== "string") return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function serializeArtifactMetadata(meta: ArtifactMetadata): string {
  return JSON.stringify(meta);
}

/**
 * Generates self-contained, zero-script (`sandbox=""`) scaled miniature HTML srcdocs
 * for each `<section class="slide">` so bottom thumbnail previews render exact slide data
 * in a box mimicking the target aspect ratio.
 */
export function buildSlideThumbnailSrcdocs(
  html: string,
  extraCss: string | null | undefined,
  thumbW: number,
  thumbH: number,
  slideW: number,
  slideH: number,
  artifactType: ArtifactType = "slides",
): string[] {
  if (!html) return [];
  const styleBlocks = Array.from(html.matchAll(/<style[^>]*>[\s\S]*?<\/style>/gi))
    .map((m) => m[0])
    .join("\n");
  const extraBlock = extraCss && extraCss.trim() ? `<style>${extraCss}</style>` : "";

  if (artifactType === "report") {
    let repSections: string[] = [];
    if (typeof DOMParser !== "undefined") {
      try {
        const doc = new DOMParser().parseFromString(html, "text/html");
        repSections = Array.from(doc.querySelectorAll("section")).map((el) => {
          const clone = el.cloneNode(true) as HTMLElement;
          clone.querySelectorAll("script").forEach((n) => n.remove());
          return clone.outerHTML;
        });
      } catch {
        repSections = [];
      }
    }
    if (repSections.length === 0) {
      repSections = Array.from(html.matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/gi)).map((m) =>
        m[0].replace(/<script[\s\S]*?<\/script>/gi, ""),
      );
    }
    const virtualW = 920;
    const repScale = thumbW / virtualW;
    const minVirtualH = Math.ceil(thumbH / Math.max(0.05, repScale));
    const repOverrideCss = `<style>
html,body{margin:0!important;padding:0!important;width:${thumbW}px!important;height:${thumbH}px!important;overflow:hidden!important;background:#ffffff!important;}
.bk-rep-thumb-root{width:${virtualW}px!important;min-height:${minVirtualH}px!important;margin:0!important;padding:0!important;border:none!important;border-radius:0!important;box-shadow:none!important;transform-origin:top left!important;transform:scale(${repScale.toFixed(5)})!important;box-sizing:border-box!important;}
.bk-rep-thumb-root>section{width:100%!important;margin:0!important;border-radius:0!important;box-sizing:border-box!important;}
</style>`;
    return repSections.map(
      (sec) =>
        `<!DOCTYPE html><html><head><meta charset="utf-8">${styleBlocks}${extraBlock}${repOverrideCss}</head><body><main class="report-shell bk-rep-thumb-root">${sec}</main></body></html>`,
    );
  }

  let sections: string[] = [];
  if (typeof DOMParser !== "undefined") {
    try {
      const doc = new DOMParser().parseFromString(html, "text/html");
      sections = Array.from(doc.querySelectorAll("section.slide")).map((el) => {
        const clone = el.cloneNode(true) as HTMLElement;
        clone.querySelectorAll("script,aside.notes").forEach((n) => n.remove());
        return clone.outerHTML;
      });
    } catch {
      sections = [];
    }
  }
  if (sections.length === 0) {
    sections = Array.from(html.matchAll(/<section\b[^>]*class=["'][^"']*\bslide\b[^"']*["'][^>]*>[\s\S]*?<\/section>/gi)).map(
      (m) => m[0].replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<aside\b[^>]*class=["'][^"']*notes[^"']*["'][^>]*>[\s\S]*?<\/aside>/gi, ""),
    );
  }

  const scale = Math.min(thumbW / Math.max(1, slideW), thumbH / Math.max(1, slideH));
  const overrideCss = `<style>
html,body{margin:0!important;padding:0!important;width:${thumbW}px!important;height:${thumbH}px!important;overflow:hidden!important;background:transparent!important;}
section.slide{width:${slideW}px!important;height:${slideH}px!important;position:fixed!important;left:0!important;top:0!important;margin:0!important;display:flex!important;transform-origin:top left!important;transform:scale(${scale.toFixed(5)})!important;box-sizing:border-box!important;}
aside.notes{display:none!important;}
</style>`;

  return sections.map(
    (sec) =>
      `<!DOCTYPE html><html><head><meta charset="utf-8">${styleBlocks}${extraBlock}${overrideCss}</head><body>${sec}</body></html>`,
  );
}
