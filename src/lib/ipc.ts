// src/lib/ipc.ts
// Tauri v2: #[tauri::command] deserializes args as camelCase.
// ALL invoke() arg keys must be camelCase — snake_case silently fails.

import { invoke } from "@tauri-apps/api/core";
import type {
  LicenseStatus, Organization, Profile, ProfileAnalytics,
  UpdateInfo, Deployment,
} from "./types";

// AuthSession — returned by sign_in and auth_status (Tauri Rust command)
export interface AuthSession {
  user_id: string;
  email: string;
  name: string | null;
  token: string;
}

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authStatus = () =>
  invoke<AuthSession | null>("auth_status");

export const signIn = () =>
  invoke<string>("sign_in"); // returns WorkOS auth URL

export const signOut = () =>
  invoke<void>("sign_out");

// ── License ───────────────────────────────────────────────────────────────────
export const getLicenseStatus = () =>
  invoke<LicenseStatus>("get_license_status");

export const refreshLicense = () =>
  invoke<LicenseStatus>("refresh_license");

// ── Organization ──────────────────────────────────────────────────────────────
export const getOrganization = () =>
  invoke<Organization | null>("get_organization");

export const getUserOrganizations = () =>
  invoke<Organization[]>("get_user_organizations");

export const isCentralDbReady = () =>
  invoke<boolean>("is_central_db_ready");

export const getActiveProfileId = () =>
  invoke<string | null>("get_active_profile_id");

export const switchOrganization = (orgId: string) =>
  invoke<void>("switch_organization", { orgId });   // ← camelCase

// ── Projects / Profiles ───────────────────────────────────────────────────────
export const getProjects = () =>
  invoke<Profile[]>("get_projects");

export const createProject = (name: string, slug: string) =>
  invoke<Profile>("create_project", { name, slug });

// Tauri v2: profile_id → profileId
export const switchProject = (profileId: string) =>
  invoke<void>("switch_project", { profileId });    // ← camelCase

export const getUserdbStatus = () =>
  invoke<{
    profile_id: string;
    turso_url: string;
    last_provisioned_at: number | null;
    table_count: number;
    expected_table_count: number;
    tables: { name: string; exists: boolean; rowCount: number | null; colCount: number | null; expectedCols: number }[];
    index_count: number;
    expected_index_count: number;
    indexes: { name: string; table: string }[];
    trigger_count: number;
    expected_trigger_count: number;
    triggers: { name: string; table: string }[];
    view_count: number;
    expected_view_count: number;
    views: { name: string }[];
  }>("get_userdb_status");

/** Lightweight: Central DB only, no UserDB queries. Use for layout redirect check. */
export const getProvisionStatus = () =>
  invoke<{ last_provisioned_at: number | null }>("get_provision_status");

export const provisionUserDbNow = () =>
  invoke<string>("provision_user_db_now");

export const recreateUserTable = (tableName: string) =>
  invoke<string>("recreate_user_table", { tableName });

// ── UserDB connect (manual) ───────────────────────────────────────────────────
export const connectUserDb = (tursoUrl: string, tursoToken: string, orgId: string) =>
  invoke<void>("connect_user_db", { tursoUrl, tursoToken, orgId });  // ← camelCase

// ── API Keys (keychain) ───────────────────────────────────────────────────────
export const saveApiKey = (keyName: string, keyValue: string) =>
  invoke<void>("save_api_key", { keyName, keyValue });  // ← camelCase

export const getApiKey = (keyName: string) =>
  invoke<string | null>("get_api_key", { keyName });   // ← camelCase

export const deleteApiKey = (keyName: string) =>
  invoke<void>("delete_api_key", { keyName });          // ← camelCase

// ── Analytics ─────────────────────────────────────────────────────────────────
export const getProfileAnalytics = () =>
  invoke<ProfileAnalytics | null>("get_profile_analytics");

export const getCategoryAnalytics = () =>
  invoke<import("./types").CategoryAnalyticsRow[]>("get_category_analytics");

export const getSingleCategoryAnalytics = (slug: string) =>
  invoke<import("./types").CategoryAnalyticsRow | null>("get_single_category_analytics", { slug });

export const getLinkAnalytics = () =>
  invoke<import("./types").LinkAnalyticsRow[]>("get_link_analytics");

export const getSingleLinkAnalytics = (linkId: string) =>
  invoke<import("./types").LinkAnalyticsRow | null>("get_single_link_analytics", { linkId });

export const getCmsCategoryAnalytics = async (slug: string): Promise<import("./types").CmsAnalyticsRow | null> => {
  return await invoke("get_cms_analytics", { slug });
};

// ── Deploy ────────────────────────────────────────────────────────────────────
export const checkForUpdates = () =>
  invoke<UpdateInfo>("check_for_updates");

export const getDeploymentStatus = (profileId: string) =>
  invoke<Deployment | null>("get_deployment_status", { profileId });  // ← camelCase

export const connectCloudflare = (cfAccountId: string, cfApiToken: string) =>
  invoke<void>("connect_cloudflare", { cfAccountId, cfApiToken });    // ← camelCase

export const deployFrontend = (profileId: string, deployMode: string) =>
  invoke<void>("deploy_frontend", { profileId, deployMode });          // ← camelCase

// ── Profile editor ────────────────────────────────────────────────────────────
export const getProfile = () =>
  invoke<import("./types").ProfileRow>("get_profile");

export const updateProfile = (data: import("./types").UpdateProfileData) =>
  invoke<import("./types").ProfileRow>("update_profile", { data });

// ── Links ─────────────────────────────────────────────────────────────────────
export const getLinks = () =>
  invoke<import("./types").LinkRow[]>("get_links");

export const createLink = (data: import("./types").CreateLinkData) =>
  invoke<import("./types").LinkRow>("create_link", { data });

export const updateLink = (linkId: string, data: import("./types").UpdateLinkData) =>
  invoke<import("./types").LinkRow>("update_link", { linkId, data }); // ← camelCase

export const deleteLink = (linkId: string) =>
  invoke<void>("delete_link", { linkId });                             // ← camelCase

// ── Page settings ─────────────────────────────────────────────────────────────
export const getPageSettings = () =>
  invoke<import("./types").SettingsRow | null>("get_page_settings");

export const updatePageSettings = (data: import("./types").UpsertSettingsData) =>
  invoke<import("./types").SettingsRow>("update_page_settings", { data });

// ── Link Pages ────────────────────────────────────────────────────────────────
export const getLinkPage = (categorySlug: string) =>
  invoke<import("./types").LinkPageRow | null>("get_link_page", { categorySlug });

export const upsertLinkPage = (data: import("./types").UpsertLinkPageData) =>
  invoke<import("./types").LinkPageRow>("upsert_link_page", { data });

// ── Window management ─────────────────────────────────────────────────────────
export const toggleFullscreen = () => invoke<void>("toggle_fullscreen");
export const reorderLinks = (updates: {id: string, order_index: number}[]) => invoke('reorder_links', { updates });

// ── Products ──────────────────────────────────────────────────────────────────
export const getProducts = (productType?: string) =>
  invoke<import("./types").ProductRow[]>("get_products", { productType }); // ← camelCase

export const getProduct = (productId: string) =>
  invoke<import("./types").ProductRow>("get_product", { productId }); // ← camelCase

export const createProduct = (data: import("./types").CreateProductData) =>
  invoke<import("./types").ProductRow>("create_product", { data });

export const updateProduct = (productId: string, data: import("./types").UpdateProductData) =>
  invoke<import("./types").ProductRow>("update_product", { productId, data }); // ← camelCase

// ── Product Analytics ─────────────────────────────────────────────────────────
export const getProductAnalytics = () =>
  invoke<import("./types").ProductAnalyticsRow[]>("get_product_analytics");

// ── Sales ─────────────────────────────────────────────────────────────────────
export const getProductPurchases = (productType?: string) =>
  invoke<import("./types").PurchaseRow[]>("get_product_purchases", { productType });

// ── CMS & Content ─────────────────────────────────────────────────────────────
export const listCms = () =>
  invoke<import("./types").CmsRow[]>("list_cms");

export const updateCms = (cmsId: string, data: import("./types").UpdateCmsData) =>
  invoke<import("./types").CmsRow>("update_cms", { cmsId, data });

export const listContent = (cmsId?: string, limit?: number, offset?: number) =>
  invoke<import("./types").ContentRow[]>("list_content", { cmsId, limit, offset });

export const getContent = (contentId: string) =>
  invoke<import("./types").ContentRow>("get_content", { contentId });

export const createContent = (data: import("./types").CreateContentData) =>
  invoke<import("./types").ContentRow>("create_content", { data });

export const createCollection = (data: { title: string; description?: string; icon?: string; category_id?: string; parent_id?: string; }) =>
  invoke<any>("create_collection", { data });

export const listCollections = () =>
  invoke<any[]>("list_collections");

export const listCategories = () =>
  invoke<any[]>("list_categories");

export const updateContent = (contentId: string, data: import("./types").UpdateContentData) =>
  invoke<import("./types").ContentRow>("update_content", { contentId, data });

export const deleteContent = (contentId: string) =>
  invoke<void>("delete_content", { contentId });

export const publishContent = (contentId: string) =>
  invoke<void>("publish_content", { contentId });

export const unpublishContent = (contentId: string) =>
  invoke<void>("unpublish_content", { contentId });

export const archiveContent = (contentId: string) =>
  invoke<void>("archive_content", { contentId });

// ── Content Analytics ─────────────────────────────────────────────────────────
export const getContentAnalytics = () =>
  invoke<import("./types").ContentAnalyticsRow[]>("get_all_content_analytics");

export const getAllCmsAnalytics = () =>
  invoke<import("./types").CmsAnalyticsRow[]>("get_all_cms_analytics");

// ── Jobs ─────────────────────────────────────────────────────────────────────

export const getJobListingsIPC = () =>
  invoke<import("./types").JobListingRow[]>("get_job_listings");

export const createJobListingIPC = (data: import("./types").CreateJobData) =>
  invoke<import("./types").JobListingRow>("create_job_listing", { data });

export const updateJobListingIPC = (id: string, data: import("./types").UpdateJobData) =>
  invoke<import("./types").JobListingRow>("update_job_listing", { id, data });

export const deleteJobListingIPC = (id: string) =>
  invoke<boolean>("delete_job_listing", { id });

export const getJobApplicationsIPC = () =>
  invoke<import("./types").JobApplicationRow[]>("get_job_applications");

export const updateJobApplicationStatusIPC = (id: string, decision: string | null, stage: string | null) =>
  invoke<import("./types").JobApplicationRow>("update_job_application_status", { id, decision, stage });

export const getJobAnalyticsIPC = () =>
  invoke<import("./types").JobAnalyticsRow[]>("get_job_analytics");

export const aggregateJobAnalyticsIPC = (forceRefresh: boolean = false) =>
  invoke<void>("aggregate_job_analytics", { forceRefresh });
