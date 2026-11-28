// src/lib/domains.ts
//
// WHAT:  Domain & registrar utility helpers.
// HOW:   Provides CDN logo resolution for registrars via Brandfetch,
//        URL parsing, and display formatters.

export const BRANDFETCH_CLIENT_ID = "1idAxtQe8Wa3NlwkzTG";

/**
 * Returns a Brandfetch CDN URL for a registrar, resolving from registrarUrl hostname
 * or matched registrar name. Returns null if unknown.
 */
export function getRegistrarLogoUrl(
  registrarName?: string | null,
  registrarUrl?: string | null
): string | null {
  if (registrarUrl) {
    try {
      const trimmed = registrarUrl.trim();
      const u = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
      const hostname = u.hostname.toLowerCase();
      const parts = hostname.split(".");
      if (parts.length >= 2) {
        const secondToLast = parts[parts.length - 2];
        const isSecondLevelTld =
          ["co", "com", "org", "net", "gov", "edu"].includes(secondToLast) && parts.length >= 3;
        const rootDomain = isSecondLevelTld
          ? parts.slice(-3).join(".")
          : parts.slice(-2).join(".");
        return `https://cdn.brandfetch.io/${rootDomain}/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
      }
    } catch {
      // noop
    }
  }

  if (registrarName) {
    const lower = registrarName.toLowerCase();
    if (lower.includes("cloudflare")) return `https://cdn.brandfetch.io/cloudflare.com/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
    if (lower.includes("godaddy")) return `https://cdn.brandfetch.io/godaddy.com/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
    if (lower.includes("namecheap")) return `https://cdn.brandfetch.io/namecheap.com/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
    if (lower.includes("porkbun")) return `https://cdn.brandfetch.io/porkbun.com/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
    if (lower.includes("squarespace") || lower.includes("google")) return `https://cdn.brandfetch.io/squarespace.com/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
    if (lower.includes("hostinger")) return `https://cdn.brandfetch.io/hostinger.com/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
    if (lower.includes("gandi")) return `https://cdn.brandfetch.io/gandi.net/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
    if (lower.includes("dynadot")) return `https://cdn.brandfetch.io/dynadot.com/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
    if (lower.includes("ovh")) return `https://cdn.brandfetch.io/ovhcloud.com/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
    if (lower.includes("bluehost") || lower.includes("fastdomain")) return `https://cdn.brandfetch.io/bluehost.com/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
    if (lower.includes("network solutions")) return `https://cdn.brandfetch.io/networksolutions.com/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
    if (lower.includes("hover") || lower.includes("tucows")) return `https://cdn.brandfetch.io/hover.com/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
    if (lower.includes("namesilo")) return `https://cdn.brandfetch.io/namesilo.com/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
    if (lower.includes("wix")) return `https://cdn.brandfetch.io/wix.com/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
    if (lower.includes("shopify")) return `https://cdn.brandfetch.io/shopify.com/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
    if (lower.includes("amazon") || lower.includes("aws")) return `https://cdn.brandfetch.io/amazon.com/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
    if (lower.includes("alibaba")) return `https://cdn.brandfetch.io/alibabacloud.com/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
    if (lower.includes("ionos") || lower.includes("1&1")) return `https://cdn.brandfetch.io/ionos.com/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
    if (lower.includes("domain.com")) return `https://cdn.brandfetch.io/domain.com/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`;
  }

  return null;
}
