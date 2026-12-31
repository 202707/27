// src/lib/public-site-url.ts
//
// WHAT:  Resolves the live public site base URL for the active profile in Tauri.
//        Never returns localhost/tauri origins — uses deployed custom_domain first,
//        then {profileSlug}.businesskit.in (when settings.country is IN/India) or
//        {profileSlug}.businesskit.io, deploy_url, or fallback.

import { invoke } from "@tauri-apps/api/core";
import { listFormsIPC } from "~/lib/ipc";

function cleanHandle(profileSlug?: string | null): string {
  return (profileSlug || "").trim().replace(/^@+/, "");
}

export function getBusinessKitDomainSuffix(
  country?: string | null,
): "businesskit.in" | "businesskit.io" {
  const c = (country || "").trim().toLowerCase();
  return c === "in" || c === "india" ? "businesskit.in" : "businesskit.io";
}

export function resolveActiveFormId(rawId: string): string {
  if (rawId && rawId !== "default" && rawId !== "new") return rawId;
  if (typeof window === "undefined") return rawId;
  return (
    new URLSearchParams(window.location.search).get("id") ||
    window.sessionStorage.getItem("__bk_last_edit_form_id") ||
    rawId
  );
}

export function getFallbackPublicSiteBase(
  profileSlug?: string | null,
  country?: string | null,
): string {
  const handle = cleanHandle(profileSlug);
  const suffix = getBusinessKitDomainSuffix(country);
  return handle ? `https://${handle}.${suffix}` : `https://${suffix}`;
}

export async function resolvePublicSiteBase(
  profileSlug?: string | null,
  countryOverride?: string | null,
): Promise<string> {
  const handle = cleanHandle(profileSlug);
  try {
    const [dep, setts] = await Promise.all([
      invoke<any>("get_deployment_status").catch(() => null),
      countryOverride !== undefined
        ? Promise.resolve(null)
        : invoke<any>("get_settings").catch(() => null),
    ]);
    const country = countryOverride !== undefined ? countryOverride : setts?.country;
    const suffix = getBusinessKitDomainSuffix(country);

    if (dep && dep.status && dep.status !== "not_deployed") {
      const cleanDom = dep.custom_domain
        ? String(dep.custom_domain).trim().replace(/^https?:\/\//, "").replace(/\/+$/, "")
        : "";
      if (cleanDom) return `https://${cleanDom}`;
      if (handle) return `https://${handle}.${suffix}`;
      if (dep.deploy_url) {
        const cleanDeploy = String(dep.deploy_url).trim().replace(/\/+$/, "");
        if (cleanDeploy) return cleanDeploy;
      }
    }
    return getFallbackPublicSiteBase(handle, country);
  } catch {
    /* ignore */
  }
  return getFallbackPublicSiteBase(handle, countryOverride);
}

export async function resolveFormPublicUrl(
  rawFormId: string,
  profileSlug?: string | null,
): Promise<string> {
  const targetId = resolveActiveFormId(rawFormId);
  const [siteBase, forms] = await Promise.all([
    resolvePublicSiteBase(profileSlug),
    listFormsIPC().catch(() => []),
  ]);
  const matched = forms.find((f) => f.id === targetId);
  const slugOrId = (matched?.slug || targetId || "").trim();
  return slugOrId ? `${siteBase}/form/${encodeURIComponent(slugOrId)}` : siteBase;
}
