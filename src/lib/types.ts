// src/lib/types.ts
// Shared TypeScript types — match EXACTLY to Rust command return structs in lib.rs.
// DO NOT add fields that don't exist in Rust — invoke() will return undefined for them.

// ── Auth ────────────────────────────────────────────────────────────────────────
// Matches: src-tauri/src/commands/auth.rs → AuthUser, AuthInfo
export interface AuthUser {
  id: string;
  workos_id: string;
  email: string;
  name: string | null;
  avatar_url: string | null;
}

export interface AuthInfo {
  user: AuthUser;
  has_org: boolean;
  org_id: string | null;
}


// ── License ────────────────────────────────────────────────────────────────────
// Matches: src-tauri/src/lib.rs → LicenseStatus
export interface LicenseStatus {
  status: string;            // "active" | "inactive" | "cancelled" | "grace"
  plan: string;              // "starter" | "pro" | "business"
  expires_at: number | null;
  checked_at: number;
  grace_until: number | null;
}

export function isLicenseActive(lic: LicenseStatus | null): boolean {
  return lic?.status === "active" || lic?.status === "grace";
}

// ── Organization ───────────────────────────────────────────────────────────────
// Matches: src-tauri/src/lib.rs → Organization
export interface Organization {
  id: string;
  name: string;
  slug: string;
  owner_user_id: string;
  plan: string;
  subscription_status: string;
  subscription_expires_at: number | null;
  cf_account_id: string | null;
  cf_api_token: string | null;   // encrypted — never display
  created_at: number;
  updated_at: number;
}

// ── Profile (project) ──────────────────────────────────────────────────────────
// Matches: src-tauri/src/lib.rs → Profile
// NOTE: field is "title" in Rust (from existing DB column), not "name"
export interface Profile {
  id: string;
  user_id: string;
  slug: string;
  title: string;             // ← "title" not "name" — matches DB column
  bio: string | null;
  avatar_url: string | null;
  organization_id: string | null;
  created_at: number | null;
  updated_at: number | null;
}

// ── Deployment ─────────────────────────────────────────────────────────────────
// Matches: src-tauri/src/lib.rs → Deployment
export interface Deployment {
  id: string;
  organization_id: string;
  profile_id: string;
  slug: string;
  deploy_mode: string;       // "project" | "workspace"
  cf_deployment_url: string | null;
  cf_worker_name: string | null;
  current_version: string | null;
  latest_version: string | null;
  status: string;            // "pending" | "active" | "failed"
  deployed_at: number | null;
  created_at: number;
  updated_at: number;
}

// ── Analytics (from profile_analytics table in UserDB) ─────────────────────────
// Matches: src-tauri/src/commands/analytics.rs → ProfileAnalyticsRow
export interface ProfileAnalytics {
  profile_id: string;
  total_visits: number;
  unique_visits: number;
  total_link_clicks: number;
  total_product_views: number;
  total_revenue: number;      // in cents
  updated_at: number;
}

export interface CategoryAnalyticsRow {
  category_id: string;
  category_slug?: string | null;
  profile_id: string;
  total_links: number;
  active_links: number;
  total_clicks: number;
  total_views: number;
  updated_at: string;
}

// ── Auth callback event ────────────────────────────────────────────────────────
// Matches: src-tauri/src/commands/auth.rs → AuthCallbackPayload
export interface AuthCallbackPayload {
  has_org: boolean;
  org_id: string | null;
}

// ── Update check ───────────────────────────────────────────────────────────────
// Matches: src-tauri/src/commands/deploy.rs → check_for_updates return
export interface UpdateInfo {
  current: string;
  latest: string;
  update_available: boolean;
}

// ── ProfileRow (UserDB) ───────────────────────────────────────────────────────
// Matches: src-tauri/src/db/user.rs → ProfileRow
export interface ProfileRow {
  id: string;
  user_id: string;
  slug: string;
  title: string;
  bio: string | null;
  avatar_url: string | null;
  navigation_menu: string | null;
  footer_menu: string | null;
  enabled_categories: string | null;
  home_visibility: string | null;
  category_visibility: string | null;
  profile_theme: string | null;
  collect_emails: string | null;
  social_links: string | null;    // JSON array: [{platform, url}]
  about: string | null;
  cover_images: string | null;
  support_email: string | null;
  is_primary: boolean;
  welcome_video_url: string | null;
  form_id: string | null;
  about_visibility: string | null;
  landing_visibility: string | null;
  info_visibility: string | null;
}

// ── LinkRow ────────────────────────────────────────────────────────────────────
export interface LinkRow {
  id: string;
  profile_id: string;
  category_id: string;
  category_slug: string | null;
  title: string;
  url: string;
  description: string | null;
  image_url: string | null;
  order_index: number | null;
  is_active: boolean;
  keywords: string | null;
  hidden_from_profile: boolean;
  sale_price: string | null;
  price: string | null;
  button_text: string | null;
  location: string | null;
  date: string | null;
  collection_name: string | null;
  slug: string | null;
  platform_name: string | null;
  logo_url: string | null;
  video_url: string | null;
  in_app: boolean;
  post_url: string[] | null;
}

// ── SettingsRow ───────────────────────────────────────────────────────────────
export interface SettingsRow {
  id: string;
  profile_id: string;
  site_title: string | null;
  tagline: string | null;
  site_description: string | null;
  logo_url: string | null;
  favicon: string | null;
  og_title: string | null;
  og_description: string | null;
  og_image: string | null;
  canonical_url: string | null;
  robots: string | null;
  timezone: string | null;
  location: string | null;
  industry: string | null;
  theme: string | null;
  language: string | null;
}

// ── Mutation payloads ─────────────────────────────────────────────────────────
export interface UpdateProfileData {
  title?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
  navigation_menu?: string | null;
  social_links?: string | null;
  about?: string | null;
  support_email?: string | null;
  enabled_categories?: string | null;
  home_visibility?: string | null;
  category_visibility?: string | null;
  about_visibility?: string | null;
  landing_visibility?: string | null;
  info_visibility?: string | null;
}

export interface CreateLinkData {
  profile_id: string;
  category_id: string;
  title: string;
  url: string;
  description?: string | null;
  image_url?: string | null;
  order_index?: number | null;
  keywords?: string | null;
  slug?: string | null;
  platform_name?: string | null;
  logo_url?: string | null;
  video_url?: string | null;
  post_url?: string[] | null;
  sale_price?: string | null;
  price?: string | null;
  button_text?: string | null;
  location?: string | null;
  date?: string | null;
  collection_name?: string | null;
}

export interface UpdateLinkData {
  title?: string | null;
  url?: string | null;
  description?: string | null;
  image_url?: string | null;
  logo_url?: string | null;
  video_url?: string | null;
  order_index?: number | null;
  is_active?: boolean | null;
  keywords?: string | null;
  platform_name?: string | null;
  slug?: string | null;
  post_url?: string[] | null;
  sale_price?: string | null;
  price?: string | null;
  button_text?: string | null;
  location?: string | null;
  date?: string | null;
  collection_name?: string | null;
}

export interface UpsertSettingsData {
  profile_id: string;
  site_title?: string | null;
  tagline?: string | null;
  site_description?: string | null;
  logo_url?: string | null;
  favicon?: string | null;
  og_title?: string | null;
  og_description?: string | null;
  og_image?: string | null;
  canonical_url?: string | null;
  robots?: string | null;
  timezone?: string | null;
  location?: string | null;
  industry?: string | null;
  theme?: string | null;
  language?: string | null;
}

export interface LinkPageRow {
  id: string;
  profile_id: string;
  category_id: string | null;
  category_slug: string;
  seo_title: string | null;
  seo_description: string | null;
  seo_og_image: string | null;
  seo_robots: string | null;
  seo_block_indexing: number;
}

export interface UpsertLinkPageData {
  profile_id: string;
  category_id?: string | null;
  category_slug: string;
  seo_title?: string | null;
  seo_description?: string | null;
  seo_og_image?: string | null;
  seo_robots?: string | null;
  seo_block_indexing?: number;
}
