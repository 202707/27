// src/lib/github-release.ts
// Client-side helper for fetching dynamic download assets from GitHub Releases

export type DetectedOS = "mac" | "windows" | "linux" | "android" | "ios";

export interface ReleaseDownloadInfo {
  downloadUrl: string;
  tagName: string;
  version: string;
  os: DetectedOS;
  osLabel: string;
}

const DEFAULT_REPO = "businesskitai/businesskit";
const FALLBACK_TAG = "v0.0.26";
const FALLBACK_VER = "0.0.26";
const REPO_BASE = `https://github.com/${DEFAULT_REPO}`;

const IN_MEMORY_CACHE = new Map<string, { data: any; cachedAt: number }>();
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 mins

export function detectUserOS(): DetectedOS {
  if (typeof window === "undefined" || !window.navigator) {
    return "mac";
  }

  const ua = window.navigator.userAgent.toLowerCase();
  if (ua.includes("android")) {
    return "android";
  }
  if (ua.includes("iphone") || ua.includes("ipad") || ua.includes("ipod")) {
    return "ios";
  }
  if (ua.includes("win")) {
    return "windows";
  }
  if (ua.includes("linux")) {
    return "linux";
  }
  if (ua.includes("mac") || ua.includes("darwin")) {
    return "mac";
  }

  return "mac";
}

export function getOSLabel(os: DetectedOS): string {
  switch (os) {
    case "mac":
      return "macOS";
    case "windows":
      return "Windows";
    case "linux":
      return "Linux";
    case "android":
      return "Android";
    case "ios":
      return "iOS";
    default:
      return "Download";
  }
}

export function getFallbackDownloadUrl(os: DetectedOS, repo: string = DEFAULT_REPO): string {
  const base = `https://github.com/${repo}/releases/download/${FALLBACK_TAG}`;
  switch (os) {
    case "mac":
      return `${base}/BusinessKit_${FALLBACK_VER}_aarch64.dmg`;
    case "windows":
      return `${base}/BusinessKit_${FALLBACK_VER}_x64-setup.exe`;
    case "linux":
      return `${base}/BusinessKit_${FALLBACK_VER}_amd64.AppImage`;
    case "android":
      return `https://github.com/${repo}/releases/latest/download/app-universal-release.apk`;
    case "ios":
      return `${base}/BusinessKit.ipa`;
    default:
      return `https://github.com/${repo}/releases/latest`;
  }
}

export async function fetchLatestReleaseAsset(
  repo: string = DEFAULT_REPO,
  forcedOs?: DetectedOS
): Promise<ReleaseDownloadInfo> {
  const os = forcedOs || detectUserOS();
  const osLabel = getOSLabel(os);
  const fallbackUrl = getFallbackDownloadUrl(os, repo);

  const fallbackResult: ReleaseDownloadInfo = {
    downloadUrl: fallbackUrl,
    tagName: FALLBACK_TAG,
    version: FALLBACK_VER,
    os,
    osLabel,
  };

  if (typeof window === "undefined") {
    return fallbackResult;
  }

  const cacheKey = `gh_release_${repo}`;
  const now = Date.now();
  let releaseData: any = null;

  // 1. Check in-memory cache
  const memCached = IN_MEMORY_CACHE.get(cacheKey);
  if (memCached && now - memCached.cachedAt < CACHE_TTL_MS) {
    releaseData = memCached.data;
  }

  // 2. Check sessionStorage
  if (!releaseData) {
    try {
      const stored = window.sessionStorage.getItem(cacheKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.cachedAt && now - parsed.cachedAt < CACHE_TTL_MS) {
          releaseData = parsed.data;
          IN_MEMORY_CACHE.set(cacheKey, { data: releaseData, cachedAt: parsed.cachedAt });
        }
      }
    } catch {
      // sessionStorage restricted / unavailable
    }
  }

  // 3. Fetch from GitHub API if not cached
  if (!releaseData) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
        signal: controller.signal,
        headers: {
          Accept: "application/vnd.github.v3+json",
        },
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        releaseData = await res.json();
        IN_MEMORY_CACHE.set(cacheKey, { data: releaseData, cachedAt: now });
        try {
          window.sessionStorage.setItem(cacheKey, JSON.stringify({ data: releaseData, cachedAt: now }));
        } catch {
          // sessionStorage quota/error
        }
      }
    } catch {
      // Offline, network timeout or rate-limited
    }
  }

  if (!releaseData || !Array.isArray(releaseData.assets)) {
    return fallbackResult;
  }

  const tagName = releaseData.tag_name || FALLBACK_TAG;
  const version = tagName.replace(/^v/, "") || FALLBACK_VER;
  const assets: any[] = releaseData.assets;

  const findAssetUrl = (predicate: (name: string) => boolean): string | null => {
    const asset = assets.find((a: any) => predicate((a.name || "").toLowerCase()));
    return asset ? (asset.browser_download_url as string) : null;
  };

  let chosenUrl: string | null = null;

  if (os === "mac") {
    // Detect apple silicon if available
    const isArm =
      typeof navigator !== "undefined" &&
      ((navigator as any).userAgentData?.architecture === "arm" ||
        /macintosh/i.test(navigator.userAgent) && !/intel/i.test(navigator.userAgent));

    if (isArm) {
      chosenUrl =
        findAssetUrl((n) => n.endsWith(".dmg") && (n.includes("aarch64") || n.includes("arm64"))) ||
        findAssetUrl((n) => n.endsWith(".dmg")) ||
        findAssetUrl((n) => n.endsWith(".app.tar.gz"));
    } else {
      chosenUrl =
        findAssetUrl((n) => n.endsWith(".dmg") && (n.includes("x64") || n.includes("x86_64") || n.includes("intel"))) ||
        findAssetUrl((n) => n.endsWith(".dmg")) ||
        findAssetUrl((n) => n.endsWith(".app.tar.gz"));
    }
  } else if (os === "windows") {
    chosenUrl =
      findAssetUrl((n) => n.endsWith(".exe") && !n.endsWith(".sig") && !n.includes("win7")) ||
      findAssetUrl((n) => n.endsWith(".msi") && !n.endsWith(".sig")) ||
      findAssetUrl((n) => n.endsWith(".exe") && !n.endsWith(".sig"));
  } else if (os === "linux") {
    chosenUrl =
      findAssetUrl((n) => n.endsWith(".appimage") && !n.endsWith(".sig")) ||
      findAssetUrl((n) => n.endsWith(".deb") && !n.endsWith(".sig")) ||
      findAssetUrl((n) => n.endsWith(".rpm") && !n.endsWith(".sig"));
  } else if (os === "android") {
    chosenUrl =
      findAssetUrl((n) => n.endsWith(".apk")) ||
      findAssetUrl((n) => n.endsWith(".aab"));
  } else if (os === "ios") {
    chosenUrl = findAssetUrl((n) => n.endsWith(".ipa"));
  }

  return {
    downloadUrl: chosenUrl || fallbackUrl,
    tagName,
    version,
    os,
    osLabel,
  };
}

