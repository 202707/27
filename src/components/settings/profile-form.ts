// src/components/settings/profile-form.ts
//
// Shared constants, types, and hydration helpers for Profile Info, Social Links,
// Profile Theme, and Profile Preview components.

import {
  LuFacebook, LuGithub, LuInstagram, LuLink, LuLinkedin,
  LuMail, LuMapPin, LuPhone, LuTwitter, LuVideo, LuYoutube,
} from "@qwikest/icons/lucide";
import { PROFILE_THEME_DEFAULT, normalizeProfileTheme, type ProfileThemeSettings } from "~/lib/profile-theme";
import type { ProfileRow } from "~/lib/types";

export const SOCIAL_LINK_DEFINITIONS = [
  { key: "website", label: "Website", icon: LuLink, placeholder: "https://yourwebsite.com", type: "url" },
  { key: "email", label: "Email", icon: LuMail, placeholder: "you@email.com", type: "email" },
  { key: "phone", label: "Phone", icon: LuPhone, placeholder: "+1 (555) 123-4567", type: "tel" },
  { key: "location", label: "Location", icon: LuMapPin, placeholder: "City, Country", type: "text" },
  { key: "instagram", label: "Instagram", icon: LuInstagram, placeholder: "https://instagram.com/username", type: "url" },
  { key: "twitter", label: "X", icon: LuTwitter, placeholder: "https://x.com/username", type: "url" },
  { key: "tiktok", label: "TikTok", icon: LuVideo, placeholder: "https://tiktok.com/@username", type: "url" },
  { key: "github", label: "GitHub", icon: LuGithub, placeholder: "https://github.com/username", type: "url" },
  { key: "linkedin", label: "LinkedIn", icon: LuLinkedin, placeholder: "https://linkedin.com/in/username", type: "url" },
  { key: "youtube", label: "YouTube", icon: LuYoutube, placeholder: "https://youtube.com/@username", type: "url" },
  { key: "facebook", label: "Facebook", icon: LuFacebook, placeholder: "https://facebook.com/username", type: "url" },
] as const;

export const SOCIAL_ICON_MAP: Record<string, any> = SOCIAL_LINK_DEFINITIONS.reduce(
  (acc, d) => ({ ...acc, [d.key]: d.icon }),
  {} as Record<string, any>
);

export interface HomePageOption {
  slug: string;
  name: string;
  type: string;
  path: string;
}

export const DEFAULT_HOME_CATEGORIES: HomePageOption[] = [
  { slug: "all", name: "All Links", type: "Category", path: "/all" },
  { slug: "links", name: "Links", type: "Category", path: "/c/links" },
  { slug: "startups", name: "Startups", type: "Category", path: "/c/startups" },
  { slug: "tools", name: "Tools", type: "Category", path: "/c/tools" },
  { slug: "books", name: "Books", type: "Category", path: "/c/books" },
  { slug: "courses", name: "Courses", type: "Category", path: "/c/courses" },
  { slug: "feed", name: "Feed", type: "Category", path: "/c/feed" },
  { slug: "about", name: "About", type: "Category", path: "/about" },
  { slug: "gears", name: "Gears", type: "Category", path: "/c/gears" },
  { slug: "newsletter", name: "Newsletter", type: "Category", path: "/c/newsletter" },
  { slug: "featured", name: "Featured", type: "Category", path: "/c/featured" },
  { slug: "portfolio", name: "Portfolio", type: "Category", path: "/c/portfolio" },
];

export interface ProfileFormStore {
  slug: string;
  title: string;
  bio: string;
  about: string;
  avatarUrl: string;
  avatarPreview: string;
  homePage: string;
  socialLinks: Record<string, string>;
  themeForm: ProfileThemeSettings;
  availableCategories: HomePageOption[];
}

export function createInitialProfileFormStore(): ProfileFormStore {
  return {
    slug: "",
    title: "",
    bio: "",
    about: "",
    avatarUrl: "",
    avatarPreview: "",
    homePage: "",
    socialLinks: {},
    themeForm: { ...PROFILE_THEME_DEFAULT },
    availableCategories: DEFAULT_HOME_CATEGORIES,
  };
}

export function hydrateProfileFormStore(store: ProfileFormStore, p: ProfileRow): void {
  store.slug = p.slug || "";
  store.title = p.title || "";
  store.bio = p.bio || "";
  store.about = p.about || "";
  store.avatarUrl = p.avatar_url || "";
  store.avatarPreview = p.avatar_url || "";
  store.homePage = p.home_page || "";

  if (p.enabled_categories) {
    try {
      const parsed = JSON.parse(p.enabled_categories);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const customCats: HomePageOption[] = parsed.map((cSlug) => ({
          slug: String(cSlug),
          name: String(cSlug).charAt(0).toUpperCase() + String(cSlug).slice(1),
          type: "Category",
          path: String(cSlug) === "about" ? "/about" : String(cSlug) === "all" ? "/all" : `/c/${cSlug}`,
        }));
        const map = new Map<string, HomePageOption>();
        DEFAULT_HOME_CATEGORIES.forEach((cat) => map.set(cat.slug, cat));
        customCats.forEach((cat) => map.set(cat.slug, cat));
        store.availableCategories = Array.from(map.values());
      }
    } catch {
      // ignore invalid JSON
    }
  }

  const sLinks: Record<string, string> = {};
  if (p.social_links) {
    try {
      const arr = JSON.parse(p.social_links);
      if (Array.isArray(arr)) {
        arr.forEach((i: any) => {
          if (i.platform && i.url) sLinks[String(i.platform).toLowerCase()] = i.url;
        });
      }
    } catch {
      // ignore invalid JSON
    }
  }
  store.socialLinks = sLinks;

  if (p.profile_theme) {
    try {
      const th = JSON.parse(p.profile_theme);
      Object.assign(store.themeForm, normalizeProfileTheme(th));
    } catch {
      // ignore invalid JSON
    }
  }
}
