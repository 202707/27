// src/lib/artifacts/social-icons.ts
//
// Shared brand SVG icons from `thesvg` for Artifacts social carousels and caption controls.

import { svg as xFormerlyTwitterSvg } from "thesvg/x-formerly-twitter";
import { svg as instagramSvg } from "thesvg/instagram";
import { svg as facebookSvg } from "thesvg/facebook";
import { svg as linkedinSvg } from "thesvg/linkedin";
import { svg as tiktokSvg } from "thesvg/tiktok";
import { svg as threadsSvg } from "thesvg/threads";

const wrapIcon = (svg: string) => svg.replace("<svg ", '<svg style="width:100%;height:100%;display:block;" ');

export const ARTIFACT_PLATFORM_ICONS: Record<string, string> = {
  twitter: wrapIcon(xFormerlyTwitterSvg),
  x: wrapIcon(xFormerlyTwitterSvg),
  instagram: wrapIcon(instagramSvg),
  facebook: wrapIcon(facebookSvg),
  linkedin: wrapIcon(linkedinSvg),
  tiktok: wrapIcon(tiktokSvg),
  threads: wrapIcon(threadsSvg),
  default: `<svg style="width:100%;height:100%;display:block;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
};

export function getArtifactPlatformIconSvg(platform?: string): string {
  const key = (platform || "linkedin").toLowerCase();
  return ARTIFACT_PLATFORM_ICONS[key] || ARTIFACT_PLATFORM_ICONS.default;
}
