// src/lib/ipc.ts
// Tauri v2: #[tauri::command] deserializes args as camelCase.
// ALL invoke() arg keys must be camelCase — snake_case silently fails.

import { invoke } from "@tauri-apps/api/core";
import type {
  LicenseStatus, Organization, Profile, ProfileAnalytics,
  UpdateInfo, Deployment, DomainItem, DomainAvailability,
  RegistrarOption, DomainSyncResult, RdapDomainInfo,
  InboxMailbox, InboxMessage, InboxDnsCheckResult,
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

export const signIn = (screenHint?: "sign-in" | "sign-up") =>
  invoke<string>("sign_in", { screenHint: screenHint ?? "sign-in" });

export const signOut = () =>
  invoke<void>("sign_out");

export const deleteAccount = () =>
  invoke<void>("delete_account");

export interface UserSettingsData {
  id?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  profilePictureUrl?: string;
  bio?: string;
  location?: string;
  website?: string;
  socialLinks?: {
    twitter?: string;
    instagram?: string;
    linkedin?: string;
    github?: string;
  } | string;
}

export const getUserSettings = () =>
  invoke<UserSettingsData>("get_user_settings");

export const updateUserSettings = (data: UserSettingsData) =>
  invoke<{ success: boolean; message?: string }>("update_user_settings", { data });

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

export const createOrganization = (name: string) =>
  invoke<Organization>("create_new_organization", { name });

export const createProject = (name: string, slug: string) =>
  invoke<Profile>("create_project", { name, slug });

export const getPlanAllocations = () =>
  invoke<{
    total_slots: number;
    used_slots: number;
    available_slots: number;
    current_plan: string;
    expires_at: number | null;
    subscription_status: string;
    previous_plan?: string | null;
    started_at?: number | null;
    ended_at?: number | null;
    cancel_at_period_end?: boolean;
    was_trial?: boolean;
  }>("get_plan_allocations");

export const assignProfilePlan = (profileId: string, targetPlan: string) =>
  invoke<Profile>("assign_profile_plan", { profileId, targetPlan });

// Tauri v2: profile_id → profileId
export const switchProject = (profileId: string) =>
  invoke<void>("switch_project", { profileId });    // ← camelCase

export const getUserdbStatus = (force?: boolean) =>
  invoke<{
    profile_id: string;
    turso_url: string;
    last_provisioned_at: number | null;
    table_count: number;
    expected_table_count: number;
    tables: { name: string; module?: string; exists: boolean; rowCount: number | null; colCount: number | null; expectedCols: number }[];
    index_count: number;
    expected_index_count: number;
    indexes: { name: string; table: string; module?: string; exists: boolean }[];
    trigger_count: number;
    expected_trigger_count: number;
    triggers: { name: string; table: string; module?: string; exists: boolean }[];
    view_count: number;
    expected_view_count: number;
    views: { name: string; module?: string }[];
  }>("get_userdb_status", { force });

/** Lightweight: Central DB only, no UserDB queries. Use for layout redirect check. */
export const getProvisionStatus = () =>
  invoke<{ has_userdb: boolean; last_provisioned_at: number | null }>("get_provision_status");

export const provisionUserDbNow = () =>
  invoke<string>("provision_user_db_now");

export const provisionMigrationsNow = () =>
  invoke<string>("provision_migrations_now");

export const recreateUserTable = (tableName: string) =>
  invoke<string>("recreate_user_table", { tableName });

export const recreateUserTriggers = (group?: string) =>
  invoke<string>("recreate_user_triggers", { group });

export const recreateSingleTrigger = (triggerName: string) =>
  invoke<string>("recreate_single_trigger", { triggerName });

export const recreateUserIndexes = (module?: string) =>
  invoke<string>("recreate_user_indexes", { module });

export const recreateSingleIndex = (indexName: string) =>
  invoke<string>("recreate_single_index", { indexName });

export interface RawSqlResult {
  columns: string[];
  rows: any[][];
  rows_affected: number;
  execution_time_ms: number;
}

export const executeRawSql = (sql: string) =>
  invoke<RawSqlResult>("execute_raw_sql", { sql });

// ── UserDB connect (manual) ───────────────────────────────────────────────────
export const connectUserDb = (tursoUrl: string, tursoToken: string, orgId: string, profileId?: string) =>
  invoke<void>("connect_user_db", { tursoUrl, tursoToken, orgId, profileId });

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
  invoke<import("./types").LinkRow>("update_link", { id: linkId, data });

export const deleteLink = (linkId: string) =>
  invoke<void>("delete_link", { id: linkId });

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
export const reorderLinks = (updates: { id: string, order_index: number }[]) => invoke('reorder_links', { updates });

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

export const createCollection = (data: { title: string; slug?: string; description?: string; icon?: string; category_id?: string; parent_id?: string; }) =>
  invoke<any>("create_collection", { data });

export const updateCollection = (collectionId: string, data: { title: string; slug?: string; description?: string; icon?: string; category_id?: string; parent_id?: string; }) =>
  invoke<any>("update_collection", { collectionId, data });

export const listCollections = () =>
  invoke<any[]>("list_collections");

export const reorderCollections = (updates: { id: string; order_index: number }[]) =>
  invoke<void>("reorder_collections", { updates });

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

export const reorderContent = (updates: { id: string; order_index: number }[]) =>
  invoke<void>("reorder_content", { updates });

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

// ── Forms ─────────────────────────────────────────────────────────────────────
// All args must be camelCase — Tauri v2 deserializes that way.

export const listFormsIPC = () =>
  invoke<import("./types").FormRow[]>("list_forms");

export const createFormIPC = (data: import("./types").CreateFormData) =>
  invoke<import("./types").FormRow>("create_form", { data });

export const updateFormIPC = (formId: string, data: import("./types").UpdateFormData) =>
  invoke<import("./types").FormRow>("update_form", { formId, data });

export const deleteFormIPC = (formId: string) =>
  invoke<void>("delete_form", { formId });

export const toggleFormPublishedIPC = (formId: string, published: boolean) =>
  invoke<void>("toggle_form_published", { formId, published });

export const listFormQuestionsIPC = (formId: string) =>
  invoke<import("./types").QuestionRow[]>("list_form_questions", { formId });

export const updateFormQuestionsIPC = (formId: string, questions: import("./types").QuestionData[]) =>
  invoke<void>("update_form_questions", { formId, questions });

export const listSubmissionsIPC = (formId: string, limit?: number) =>
  invoke<import("./types").SubmissionRow[]>("list_submissions", { formId, limit });

export const getFormAnalyticsIPC = (formId: string) =>
  invoke<import("./types").FormAnalyticsRow | null>("get_form_analytics", { formId });

// ── Community ─────────────────────────────────────────────────────────────────

export const listCommunities = () =>
  invoke<import("./types").CommunityRow[]>("list_communities");

export const getCommunity = (communityId: string) =>
  invoke<import("./types").CommunityRow>("get_community", { communityId });

export const createCommunity = (data: { name: string; slug: string; description?: string; icon?: string; cover_image?: string; is_private?: boolean; requires_approval?: boolean; }) =>
  invoke<import("./types").CommunityRow>("create_community", { data });

export const updateCommunity = (communityId: string, data: any) =>
  invoke<void>("update_community", { communityId, data });

export const deleteCommunity = (communityId: string) =>
  invoke<void>("delete_community", { communityId });

export const publishCommunity = (communityId: string) =>
  invoke<void>("publish_community", { communityId });

export const getCommunityMembers = (communityId: string, status?: string, limit?: number) =>
  invoke<any[]>("get_community_members", { communityId, status, limit });

export const approveMember = (memberId: string) =>
  invoke<void>("approve_member", { memberId });

export const banMember = (memberId: string) =>
  invoke<void>("ban_member", { memberId });

export const listCommunityPosts = (communityId: string, postType?: string, pinnedOnly?: boolean, limit?: number) =>
  invoke<import("./types").CommunityPostRow[]>("list_community_posts", { communityId, postType, pinnedOnly, limit });

export const createCommunityPost = (data: any) =>
  invoke<string>("create_post", { data });

export const deleteCommunityPost = (postId: string, communityId: string) =>
  invoke<void>("delete_post", { postId, communityId });

export const pinCommunityPost = (postId: string, communityId: string, pinned: boolean) =>
  invoke<void>("pin_post", { postId, communityId, pinned });

export const getCommunityLeaderboard = (communityId: string, limit?: number) =>
  invoke<import("./types").LeaderboardRow[]>("get_community_leaderboard", { communityId, limit });

export const listCommunityEvents = (communityId: string, includePast?: boolean) =>
  invoke<import("./types").CommunityEventRow[]>("list_community_events", { communityId, includePast });

export const getCommunityAnalytics = (communityId: string) =>
  invoke<import("./types").CommunityAnalyticsRow>("get_community_analytics", { communityId });

export const aggregateCommunityAnalytics = (communityId: string, force?: boolean) =>
  invoke<void>("aggregate_community_analytics", { communityId, force });

export const createCommunityCategory = (communityId: string, name: string, slug: string, description?: string, icon?: string, color?: string) =>
  invoke<string>("create_community_category", { communityId, name, slug, description, icon, color });

export const listCommunityCategories = (communityId: string) =>
  invoke<import("./types").CommunityCategoryRow[]>("list_community_categories", { communityId });

export const startChatSession = (
  title?: string,
  userId?: string,
  staffId?: string,
  model?: string,
  provider?: string,
  domain?: string,
  mode?: string,
  agentId?: string
) =>
  invoke<import("./types").ChatSession>("start_chat_session", {
    title,
    userId,
    staffId,
    model,
    provider,
    domain,
    mode,
    agentId,
  });

export const listChatSessions = () =>
  invoke<import("./types").ChatSession[]>("list_chat_sessions");

export const listAgentCommands = (domain?: string) =>
  invoke<import("./types").AgentCommand[]>("list_agent_commands", { domain });

export const createAgentCommand = (payload: import("./types").CreateAgentCommandPayload) =>
  invoke<import("./types").AgentCommand>("create_agent_command", { payload });

export const updateAgentCommand = (id: string, payload: import("./types").CreateAgentCommandPayload) =>
  invoke<import("./types").AgentCommand>("update_agent_command", { id, payload });

export const deleteAgentCommand = (id: string) =>
  invoke<void>("delete_agent_command", { id });

export const listAgentTools = () =>
  invoke<import("./types").AgentToolCatalogItem[]>("list_agent_tools");

export const getAgentAnalytics = () =>
  invoke<import("./types").AgentAnalytics | null>("get_agent_analytics");

export const getChatHistory = (sessionId: string) =>
  invoke<import("./types").ChatMessage[]>("get_chat_history", { sessionId });

export const sendChatMessage = (
  sessionId: string,
  message: string,
  requestId: string,
  provider?: string,
  model?: string,
  domain?: string,
  attachment?: import("./types").AttachmentPayload,
  reasoningEffort?: string,
  sourceCommandId?: string
) =>
  invoke<void>("send_chat_message", { sessionId, message, requestId, provider, model, domain, attachment, reasoningEffort, sourceCommandId });

export const stopChatSession = (requestId: string) =>
  invoke<void>("stop_chat_session", { requestId });

export const getBrandFoundation = () =>
  invoke<import("./types").BrandFoundation>("get_brand_foundation");

export const saveBrandFoundation = (data: import("./types").SaveBrandFoundationData) =>
  invoke<import("./types").BrandFoundation>("save_brand_foundation", { data });

export interface OpenRouterPriceInfo {
  id: string;
  name: string;
  prompt_price_1m: number;
  completion_price_1m: number;
  formatted: string;
  supports_reasoning?: boolean;
}

export const renameChatSession = (sessionId: string, title: string) =>
  invoke<void>("rename_chat_session", { sessionId, title });

export const togglePinChatSession = (sessionId: string, isPinned: boolean) =>
  invoke<boolean>("toggle_pin_chat_session", { sessionId, isPinned });

export const toggleSaveChatSession = (sessionId: string, isSaved: boolean) =>
  invoke<boolean>("toggle_save_chat_session", { sessionId, isSaved });

export const deleteChatSession = (sessionId: string) =>
  invoke<void>("delete_chat_session", { sessionId });

export const getOpenRouterPricing = () =>
  invoke<Record<string, OpenRouterPriceInfo>>("get_openrouter_pricing");

export interface CliModelStatus {
  provider: string;
  model_id: string;
  active_model: string;
  active_effort: string;
  thinking_enabled: boolean;
  source_path: string;
}

export const getActiveCliModels = () =>
  invoke<Record<string, CliModelStatus>>("get_active_cli_models");

export const setCliActiveModel = (provider: string, modelId: string, effort?: string) =>
  invoke<CliModelStatus>("set_cli_active_model", { provider, modelId, effort });

// ── Window Management (Multi-Window Workspaces) ──────────────────────────────
export const openProfileWindow = (profileId: string, title?: string) =>
  invoke<void>("open_profile_window", { profileId, title });

// ── Phase 9: Terminal Mode (PTY) — desktop only ───────────────────────────────

export interface PtySessionInfo {
  session_id: string;
  workspace_path: string;
  output_dir: string;
  history?: string | null;
}

/** Spawns a real interactive PTY session for the given CLI (claude/codex/antigravity). */
export const startTerminalSession = (
  profileId: string,
  sessionId: string,
  cli: string,
  rows: number,
  cols: number,
  resumeId?: string,
  agentId?: string
) =>
  invoke<PtySessionInfo>("start_terminal_session", {
    profileId,
    sessionId,
    cli,
    rows,
    cols,
    resumeId,
    agentId: agentId ?? null,
  });

/** Sends raw keystroke data to the running PTY process. */
export const writeTerminalInput = (sessionId: string, data: string) =>
  invoke<void>("write_terminal_input", { sessionId, data });

/** Notifies the PTY of a terminal resize (rows × cols). */
export const resizeTerminalSession = (sessionId: string, rows: number, cols: number) =>
  invoke<void>("resize_terminal_session", { sessionId, rows, cols });

/** Kills the running PTY process for this session. */
export const stopTerminalSession = (sessionId: string) =>
  invoke<void>("stop_terminal_session", { sessionId });

/** Returns list of currently active PTY session IDs. */
export const listTerminalSessions = () =>
  invoke<string[]>("list_terminal_sessions");

/** Returns the active profile's agent workspace absolute directory path. */
export const getAgentWorkspacePath = (profileId?: string) =>
  invoke<string>("get_agent_workspace_path", { profileId });

/** Opens a filesystem path in an external app (Finder, Cursor, Antigravity, Devin, Zed, Sublime, Xcode, VS Code, Terminal, etc.). */
export const openPathInApp = (path: string, appName?: string) =>
  invoke<void>("open_path_in_app", { path, appName });

// ── Domains App ─────────────────────────────────────────────────────────────

export const domainsList = () =>
  invoke<DomainItem[]>("domains_list");

export const domainsAdd = (domain: string, userId?: string) =>
  invoke<DomainItem>("domains_add", { domain, userId: userId || null });

export const domainsRefresh = (id?: string) =>
  invoke<number>("domains_refresh", { id });

export const domainsSyncCloudflare = () =>
  invoke<DomainSyncResult>("domains_sync_cloudflare");

export const domainsUpdate = (data: {
  id: string;
  autoRenew?: boolean;
  registrarName?: string;
  registrarUrl?: string;
  logoUrl?: string;
  ipAddress?: string;
  notes?: string;
  expiresAt?: number;
  renewPrice?: number;
  transferPrice?: number;
  updatedBy?: string;
}) =>
  invoke<DomainItem>("domains_update", {
    id: data.id,
    autoRenew: data.autoRenew,
    registrarName: data.registrarName,
    registrarUrl: data.registrarUrl,
    logoUrl: data.logoUrl,
    ipAddress: data.ipAddress,
    notes: data.notes,
    expiresAt: data.expiresAt,
    renewPrice: data.renewPrice,
    transferPrice: data.transferPrice,
    updatedBy: data.updatedBy,
  });

export const domainsDelete = (id: string) =>
  invoke<void>("domains_delete", { id });

export const domainsRdapLookup = (domain: string) =>
  invoke<RdapDomainInfo>("domains_rdap_lookup", { domain });

export const domainsCheckAvailability = (names: string[]) =>
  invoke<DomainAvailability[]>("domains_check_availability", { names });

export const domainsRegistrarOptions = (tld: string) =>
  invoke<RegistrarOption[]>("domains_registrar_options", { tld });

export const domainsOpenUrl = (url: string) =>
  invoke<void>("domains_open_url", { url });




// ── Inbox ──────────────────────────────────────────────────────────────────────
import type {
  InboxThread, InboxRule, InboxAddressRule,
} from './types';

// Mailboxes
export const inboxListMailboxes = () =>
  invoke<InboxMailbox[]>('inbox_list_mailboxes');

export const inboxCreateMailbox = (data: {
  kind: string; address: string; displayName?: string; purpose?: string;
  agentAccess?: string; connectionId?: string; sendProvider?: string;
  sendConnectionId?: string; userId?: string; staffId?: string;
}) => invoke<InboxMailbox>('inbox_create_mailbox', { data });

export const inboxUpdateMailbox = (mailboxId: string, data: {
  displayName?: string; agentAccess?: string; inboundPolicy?: string;
  outboundPolicy?: string; dailySendCap?: number; isActive?: number;
  updatedBy?: string; syncCursor?: string;
}) => invoke<InboxMailbox>('inbox_update_mailbox', { mailboxId, data });

export const inboxDeleteMailbox = (mailboxId: string) =>
  invoke<void>('inbox_delete_mailbox', { mailboxId });

export const inboxCreateAgentMailbox = (
  address: string,
  displayName?: string,
  sendProvider?: string,
  sendConnectionId?: string,
) =>
  invoke<import('./types').InboxMailbox>('inbox_create_agent_mailbox', {
    address,
    displayName: displayName ?? null,
    sendProvider: sendProvider ?? null,
    sendConnectionId: sendConnectionId ?? null,
  });

// Threads
export const inboxListThreads = (opts?: {
  mailboxId?: string; stateFilter?: string; limit?: number;
}) => invoke<InboxThread[]>('inbox_list_threads', {
  mailboxId: opts?.mailboxId ?? null,
  stateFilter: opts?.stateFilter ?? null,
  limit: opts?.limit ?? 50,
});

export const inboxGetThread = (threadId: string) =>
  invoke<InboxThread>('inbox_get_thread', { threadId });

export const inboxUpdateThread = (threadId: string, data: {
  state?: string; category?: string; isUnread?: number; labelsJson?: string;
  snoozedUntil?: number; staffId?: string; userId?: string; updatedBy?: string;
  repliedBy?: string; repliedAt?: number; linkedEntityType?: string;
  linkedEntityId?: string; agentSummary?: string;
}) => invoke<InboxThread>('inbox_update_thread', { threadId, data });

// Messages
export const inboxListMessages = (threadId: string) =>
  invoke<InboxMessage[]>('inbox_list_messages', { threadId });

export const inboxSaveDraft = (data: {
  mailboxId: string; toAddrs: string; ccAddrs?: string; subject?: string;
  bodyText?: string; inReplyTo?: string; threadId?: string;
  userId?: string; staffId?: string;
}) => invoke<InboxMessage>('inbox_save_draft', { data });

export const inboxUpdateDraft = (
  draftId: string,
  data: {
    mailboxId: string; toAddrs: string; ccAddrs?: string; subject?: string;
    bodyText?: string; bodyHtml?: string; inReplyTo?: string; threadId?: string;
  }
) => invoke<InboxMessage>('inbox_update_draft', { draftId, data });

export const inboxUpdateMessageStatus = (messageId: string, sendStatus: string) =>
  invoke<InboxMessage>('inbox_update_message_status', { messageId, sendStatus });

export const inboxApproveDraft = (messageId: string) =>
  invoke<InboxMessage>('inbox_approve_draft', { messageId });

export const inboxListAgentDrafts = () =>
  invoke<InboxMessage[]>('inbox_list_agent_drafts', {});

export const inboxRejectDraft = (messageId: string, reason?: string) =>
  invoke<InboxMessage>('inbox_reject_draft', { messageId, reason: reason ?? null });

export const inboxScheduleSend = (messageId: string, sendAfter: number) =>
  invoke<InboxMessage>('inbox_schedule_send', { messageId, sendAfter });

// Rules
export const inboxListRules = (mailboxId?: string) =>
  invoke<InboxRule[]>('inbox_list_rules', { mailboxId: mailboxId ?? null });

export const inboxCreateRule = (data: {
  mailboxId?: string; name?: string; prompt: string;
  actionsJson: string; conditionsJson?: string; learnedPatternsJson?: string;
  userId?: string; staffId?: string;
}) => invoke<InboxRule>('inbox_create_rule', { data });

export const inboxUpdateRule = (ruleId: string, data: {
  name?: string; prompt?: string; actionsJson?: string;
  conditionsJson?: string; learnedPatternsJson?: string;
  isEnabled?: number; sortOrder?: number; updatedBy?: string;
}) => invoke<InboxRule>('inbox_update_rule', { ruleId, data });

export const inboxDeleteRule = (ruleId: string) =>
  invoke<void>('inbox_delete_rule', { ruleId });

// Address Rules
export const inboxListAddressRules = (mailboxId?: string) =>
  invoke<InboxAddressRule[]>('inbox_list_address_rules', { mailboxId: mailboxId ?? null });

export const inboxAddAddressRule = (data: {
  mailboxId?: string; pattern: string; direction: string;
  action: string; reason?: string; source?: string;
  userId?: string; staffId?: string;
}) => invoke<InboxAddressRule>('inbox_add_address_rule', { data });

export const inboxRemoveAddressRule = (ruleId: string) =>
  invoke<void>('inbox_remove_address_rule', { ruleId });

// ── Inbox Provider IPC wrappers (appended) ────────────────────────────────────

export const inboxConnectGmail = () =>
  invoke<string>('inbox_connect_gmail', {});

export const inboxConnectOutlook = () =>
  invoke<string>('inbox_connect_outlook', {});

export const inboxConnectFromConnection = (connectionId: string, purpose?: string) =>
  invoke<InboxMailbox>('inbox_connect_from_connection', {
    connectionId,
    purpose: purpose ?? null,
  });

export const inboxSetupHostedMailbox = (domain: string, cfAccountId: string, cfApiToken: string) =>
  invoke<import('./types').InboxHostedSetupStatus>('inbox_setup_hosted_mailbox', { domain, cfAccountId, cfApiToken });

export const inboxCreateAlias = (
  aliasAddress: string,
  targetMailboxId: string,
  displayName?: string,
  cfZoneId?: string,
  cfApiToken?: string,
) =>
  invoke<import('./types').InboxMailbox>('inbox_create_alias', {
    aliasAddress,
    targetMailboxId,
    displayName: displayName ?? null,
    cfZoneId: cfZoneId ?? null,
    cfApiToken: cfApiToken ?? null,
  });

export const inboxCheckDns = (mailboxId: string) =>
  invoke<InboxDnsCheckResult>('inbox_check_dns', { mailboxId });

export const inboxSyncMailbox = (mailboxId: string) =>
  invoke<number>('inbox_sync_mailbox', { mailboxId });

export const inboxPurgeRaw = (mailboxId: string) =>
  invoke<number>('inbox_purge_raw', { mailboxId });

export const inboxSetMailboxPolicy = (mailboxId: string, data: {
  purpose?: string; agentAccess?: string; inboundPolicy?: string;
  outboundPolicy?: string; updatedBy?: string;
}) => invoke<InboxMailbox>('inbox_set_mailbox_policy', { mailboxId, data });

export const inboxReleaseHeld = (messageId: string) =>
  invoke<void>('inbox_release_held', { messageId });

export const inboxSend = (draftId: string) =>
  invoke<InboxMessage>('inbox_send', { draftId });

// ── P2 — Scheduled send + send_auto flush ─────────────────────────────────────
export const inboxFlushScheduled = () =>
  invoke<number>('inbox_flush_scheduled', {});

export const inboxFlushSendAuto = () =>
  invoke<number>('inbox_flush_send_auto', {});

// P2 — Inbound screening
export const inboxScreenMessage = (messageId: string) =>
  invoke<string>('inbox_screen_message', { messageId });

// P2 — Cold email
export const inboxMarkColdEmail = (threadId: string) =>
  invoke<void>('inbox_mark_cold_email', { threadId });

// P2 — Unsubscribe
export const inboxUnsubscribe = (messageId: string) =>
  invoke<string>('inbox_unsubscribe', { messageId });

// P2 — Entity linking
export const inboxLinkEntity = (threadId: string, entityType: string, entityId: string) =>
  invoke<void>('inbox_link_entity', { threadId, entityType, entityId });

export const inboxUnlinkEntity = (threadId: string) =>
  invoke<void>('inbox_unlink_entity', { threadId });

// P2 — Rule agent trigger
export const inboxRunRuleAgent = (threadId: string, ruleId: string) =>
  invoke<string>('inbox_run_rule_agent', { threadId, ruleId });

// P2 — Gmail IMAP app-password & generic Custom IMAP/SMTP
export const inboxConnectGmailImap = (email: string, appPassword: string) =>
  invoke<string>('inbox_connect_gmail_imap', { email, appPassword });

export const inboxConnectCustomImap = (payload: {
  email: string;
  displayName?: string | null;
  imapHost: string;
  imapPort?: number;
  smtpHost: string;
  smtpPort?: number;
  username?: string | null;
  password: string;
}) => invoke<InboxMailbox>('inbox_connect_custom_imap', payload);

// P3 — Warmup ramp
export const inboxSetWarmupSchedule = (
  mailboxId: string,
  startCap: number,
  maxCap: number,
  rampPerDay: number,
) => invoke<void>('inbox_set_warmup_schedule', { mailboxId, startCap, maxCap, rampPerDay });

export const inboxTickWarmup = () =>
  invoke<number>('inbox_tick_warmup', {});

// P3 — Verification code extraction
export const inboxExtractVerificationCode = (threadId: string) =>
  invoke<{ code: string; thread_id: string }>('inbox_extract_verification_code', { threadId });

// P3 — Automation app hook
export const inboxFireAutomationHook = (threadId: string, ruleId: string) =>
  invoke<number>('inbox_fire_automation_hook', { threadId, ruleId });

// ── Inbox Agent IPC wrappers ──────────────────────────────────────────────────

export const inboxGetToday = () =>
  safeInvoke<import('./types').InboxTodayPayload | null>('inbox_get_today', {}, null, 5000);

export const inboxGetAgentConfig = () =>
  safeInvoke<import('./types').InboxAgentConfig | null>('inbox_get_agent_config', {}, null, 5000);

export const inboxSetAgentConfig = (jobsEnabled: boolean, dailyLlmCap: number) =>
  invoke<import('./types').InboxAgentConfig>('inbox_set_agent_config', { jobsEnabled, dailyLlmCap });

export const inboxListApprovals = () =>
  safeInvoke<import('./types').InboxApprovalItem[]>('inbox_list_approvals', {}, [], 5000);

export const inboxResolveApproval = (approvalId: string, approve: boolean, reason?: string) =>
  invoke<Record<string, unknown>>('inbox_resolve_approval', {
    approvalId,
    approve,
    reason: reason ?? null,
  });

export const inboxRunTriageNow = () =>
  invoke<import('./types').InboxTriageRunResult>('inbox_run_triage_now', {});

export const inboxDraftWithAgent = (threadId: string, instructions?: string) =>
  invoke<{ message_id: string; thread_id: string; body: string; status: string }>(
    'inbox_draft_with_agent',
    { threadId, instructions: instructions ?? null },
  );

export const inboxRunRuleNow = (ruleId: string) =>
  invoke<import('./types').InboxRuleRunResult>('inbox_run_rule_now', { ruleId });

export const inboxListRuleRuns = () =>
  safeInvoke<import('./types').InboxRuleLastRun[]>('inbox_list_rule_runs', {}, [], 3000);

export const inboxTestRuleDryRun = (ruleId: string) =>
  invoke<import('./types').InboxRuleExecution[]>('inbox_test_rule_dry_run', { ruleId });

export const inboxTestAllRulesDryRun = () =>
  invoke<import('./types').InboxRuleExecution[]>('inbox_test_all_rules_dry_run', {});

export const inboxListRuleExecutions = (ruleId?: string, limit?: number) =>
  safeInvoke<import('./types').InboxRuleExecution[]>(
    'inbox_list_rule_executions',
    { ruleId: ruleId ?? null, limit: limit ?? 60 },
    [],
    3000,
  );

export const inboxFixRuleExecution = (opts: {
  executionId: string;
  fixNote: string;
  patternScope?: 'exclude_sender' | 'exclude_domain' | 'include_sender' | 'include_domain';
  restoreToInbox?: boolean;
}) =>
  invoke<{ execution_id: string; rule_id: string; status: string }>('inbox_fix_rule_execution', {
    executionId: opts.executionId,
    fixNote: opts.fixNote,
    patternScope: opts.patternScope ?? null,
    restoreToInbox: opts.restoreToInbox ?? null,
  });

export const inboxListSubscriptions = (mailboxId?: string, limit?: number) =>
  safeInvoke<import('./types').InboxSubscriptionSender[]>(
    'inbox_list_subscriptions',
    { mailboxId: mailboxId ?? null, limit: limit ?? 100 },
    [],
    4000,
  );

export const inboxUnsubscribeSender = (opts: {
  senderEmail: string;
  messageId?: string;
  alsoAutoArchive?: boolean;
}) =>
  invoke<{
    sender_email: string;
    method: string;
    unsubscribe_url?: string;
    archived_threads: number;
    status: string;
  }>('inbox_unsubscribe_sender', {
    senderEmail: opts.senderEmail,
    messageId: opts.messageId ?? null,
    alsoAutoArchive: opts.alsoAutoArchive ?? true,
  });

export const inboxSetSenderSubscriptionMode = (
  senderEmail: string,
  mode: 'auto_archive' | 'keep' | 'block',
) =>
  invoke<{ sender_email: string; mode: string; status: string }>(
    'inbox_set_sender_subscription_mode',
    { senderEmail, mode },
  );

export const inboxGetColdBlockerConfig = () =>
  safeInvoke<import('./types').InboxColdBlockerConfig | null>(
    'inbox_get_cold_blocker_config',
    {},
    null,
    2500,
  );

export const inboxUpsertColdBlockerConfig = (opts: {
  enabled: boolean;
  archiveOnMatch: boolean;
  prompt: string;
  mailboxId?: string;
}) =>
  invoke<import('./types').InboxColdBlockerConfig>('inbox_upsert_cold_blocker_config', {
    enabled: opts.enabled,
    archiveOnMatch: opts.archiveOnMatch,
    prompt: opts.prompt,
    mailboxId: opts.mailboxId ?? null,
  });

export const inboxMarkNotCold = (threadId: string, alsoAllowSender?: boolean) =>
  invoke<{ thread_id: string; restored_to_inbox: boolean; sender_excluded: string }>(
    'inbox_mark_not_cold',
    { threadId, alsoAllowSender: alsoAllowSender ?? false },
  );

export const inboxGetAssistantProfile = () =>
  safeInvoke<import('./types').InboxAssistantProfile | null>(
    'inbox_get_assistant_profile',
    {},
    null,
    3000,
  );

export const inboxSetAssistantProfile = (opts: {
  sensitiveDataMode: 'off' | 'redact' | 'block';
  draftConfidence: 'all' | 'standard' | 'high';
  staleDays: number;
  needsReplyStaleDays: number;
  skipWeekends: boolean;
  digestEnabled?: boolean;
  digestHour?: number;
  aboutYou: string;
  voiceStyleCard: string;
  knowledgeDocIds: string[];
}) =>
  invoke<import('./types').InboxAssistantProfile>('inbox_set_assistant_profile', {
    sensitiveDataMode: opts.sensitiveDataMode,
    draftConfidence: opts.draftConfidence,
    staleDays: opts.staleDays,
    needsReplyStaleDays: opts.needsReplyStaleDays,
    skipWeekends: opts.skipWeekends,
    digestEnabled: opts.digestEnabled ?? true,
    digestHour: opts.digestHour ?? 9,
    aboutYou: opts.aboutYou,
    voiceStyleCard: opts.voiceStyleCard,
    knowledgeDocIds: opts.knowledgeDocIds,
  });

export const inboxRefreshVoiceStyleCard = () =>
  invoke<string>('inbox_refresh_voice_style_card', {});

export const inboxRecordDraftEdit = (originalBody: string, editedBody: string) =>
  safeInvoke<number>('inbox_record_draft_edit', { originalBody, editedBody }, 0, 1500);

export const inboxListAgingReminders = () =>
  safeInvoke<import('./types').InboxAgingReminder[]>('inbox_list_aging_reminders', {}, [], 2500);

export const inboxExtractProposalsNow = (threadId?: string) =>
  invoke<{ scanned: number; proposals_queued: number }>('inbox_extract_proposals_now', {
    threadId: threadId ?? null,
  });

export const inboxGenerateDigestNow = () =>
  invoke<import('./types').InboxDigestItem>('inbox_generate_digest_now', {});

export const inboxGeneratePrimaryBriefNow = (hours?: number) =>
  invoke<import('./types').InboxPrimaryBriefResult>('inbox_generate_primary_brief_now', {
    hours: hours ?? null,
  });

export const inboxAutoFileThreadAttachments = (threadId: string) =>
  invoke<{
    thread_id: string;
    messages_scanned: number;
    copied_to_r2: number;
    r2_attachments: number;
    provider_attachments: number;
    skipped_executable?: number;
    skipped_oversize?: number;
    skipped_daily_cap?: number;
    max_file_bytes?: number;
    daily_cap?: number;
    daily_bytes_cap?: number;
    note?: string;
  }>('inbox_auto_file_thread_attachments', { threadId });

export const inboxDownloadAttachment = (attachmentId: string) =>
  invoke<{
    id: string;
    filename: string;
    content_type: string;
    content_disposition: string;
    nosniff: boolean;
    size_bytes: number;
    storage: string;
    data_base64: string;
  }>('inbox_download_attachment', { attachmentId });

export const inboxListThreadAttachments = (threadId: string) =>
  safeInvoke<Array<{
    id: string;
    message_id: string;
    filename: string;
    content_type: string;
    size_bytes: number;
    is_inline: boolean;
    storage: string;
    r2_key?: string | null;
    created_at: number;
  }>>('inbox_list_thread_attachments', { threadId }, [], 3000);

export const inboxCreateAttachmentShareLink = (attachmentId: string, expiresDays?: number) =>
  invoke<{
    id: string;
    filename: string;
    url: string;
    expires_in_days: number;
    expires_at: number;
  }>('inbox_create_attachment_share_link', { attachmentId, expiresDays });

export const inboxGetAnalytics = (days?: number) =>
  safeInvoke<import('./types').InboxAnalytics | null>('inbox_get_analytics', { days: days ?? 30 }, null, 3500);

export const inboxGenerateMeetingBrief = (threadId?: string | null, contactId?: string | null) =>
  invoke<import('./types').InboxMeetingBrief>('inbox_generate_meeting_brief', {
    threadId: threadId ?? null,
    contactId: contactId ?? null,
  });

export const inboxListMeetingBriefs = () =>
  safeInvoke<import('./types').InboxMeetingBrief[]>('inbox_list_meeting_briefs', {}, [], 2500);

export const inboxGetWarmupStatus = (mailboxId: string) =>
  safeInvoke<import('./types').InboxWarmupStatus | null>('inbox_get_warmup_status', { mailboxId }, null, 2000);

// ── Social Agent IPC wrappers ─────────────────────────────────────────────────

export const socialGetToday = () =>
  invoke<import('./types').SocialTodayPayload>('social_get_today', {});

export const socialGetAgentConfig = () =>
  safeInvoke<import('./types').SocialAgentConfig | null>('social_get_agent_config', {}, null, 5000);

export const socialSetAgentConfig = (opts: {
  jobsEnabled: boolean;
  autoDraftReplies?: boolean;
  autoRepurpose?: boolean;
  dailyLlmCap?: number;
  analyticsSyncHours?: number;
}) =>
  invoke<import('./types').SocialAgentConfig>('social_set_agent_config', {
    jobsEnabled: opts.jobsEnabled,
    autoDraftReplies: opts.autoDraftReplies ?? null,
    autoRepurpose: opts.autoRepurpose ?? null,
    dailyLlmCap: opts.dailyLlmCap ?? null,
    analyticsSyncHours: opts.analyticsSyncHours ?? null,
  });

export const socialDraftPostWithAgent = (opts: {
  prompt?: string;
  sourceType?: string;
  sourceId?: string;
  targetPlatforms?: string[];
  targetAccountIds?: string[];
  mediaItems?: string[];
  scheduledFor?: number;
}) =>
  invoke<Record<string, any>>('social_draft_post_with_agent', {
    prompt: opts.prompt ?? null,
    sourceType: opts.sourceType ?? null,
    sourceId: opts.sourceId ?? null,
    targetPlatforms: opts.targetPlatforms ?? null,
    targetAccountIds: opts.targetAccountIds ?? null,
    mediaItems: opts.mediaItems ?? null,
    scheduledFor: opts.scheduledFor ?? null,
  });

export const socialApprovePostDraft = (opts: {
  postId: string;
  editedContent?: string;
  mode?: 'publish' | 'schedule' | 'queue';
  scheduledFor?: number;
  connectionId?: string;
}) =>
  invoke<Record<string, any>>('social_approve_post_draft', {
    postId: opts.postId,
    editedContent: opts.editedContent ?? null,
    mode: opts.mode ?? 'publish',
    scheduledFor: opts.scheduledFor ?? null,
    connectionId: opts.connectionId ?? null,
  });

export const socialRejectPostDraft = (postId: string, reason?: string) =>
  invoke<Record<string, any>>('social_reject_post_draft', {
    postId,
    reason: reason ?? null,
  });

export const socialDraftReplyWithAgent = (conversationId: string, messageId?: string, instructions?: string) =>
  invoke<{ conversation_id: string; message_id: string; agent_draft: string; approval_status: string }>(
    'social_draft_reply_with_agent',
    {
      conversationId,
      messageId: messageId ?? null,
      instructions: instructions ?? null,
    },
  );

export const socialApproveReplyDraft = (messageId: string, editedText?: string) =>
  invoke<Record<string, any>>('social_approve_reply_draft', {
    messageId,
    editedText: editedText ?? null,
  });

export const socialRejectReplyDraft = (messageId: string) =>
  invoke<Record<string, any>>('social_reject_reply_draft', { messageId });

export const socialRunTriageNow = (conversationId?: string) =>
  invoke<import('./types').SocialTriageRunResult>('social_run_triage_now', {
    conversationId: conversationId ?? null,
  });

export const socialListApprovals = () =>
  safeInvoke<import('./types').SocialApprovalTaskItem[]>('social_list_approvals', {}, [], 5000);

export const socialResolveApproval = (approvalId: string, approve: boolean, reason?: string) =>
  invoke<Record<string, any>>('social_resolve_approval', {
    approvalId,
    approve,
    reason: reason ?? null,
  });

export const socialListQueueSlots = () =>
  safeInvoke<import('./types').SocialQueueSlotRow[]>('social_list_queue_slots', {}, [], 5000);

export const socialSaveQueueSlot = (opts: {
  id?: string;
  accountId: string;
  dayOfWeek: number;
  timeOfDay: string;
  timezone?: string;
  isActive?: boolean;
}) =>
  invoke<Record<string, any>>('social_save_queue_slot', {
    id: opts.id ?? null,
    accountId: opts.accountId,
    dayOfWeek: opts.dayOfWeek,
    timeOfDay: opts.timeOfDay,
    timezone: opts.timezone ?? 'UTC',
    isActive: opts.isActive ?? true,
  });

export const socialDeleteQueueSlot = (id: string) =>
  invoke<void>('social_delete_queue_slot', { id });

export const socialSyncQueueSlots = () =>
  invoke<{ synced_slots: number }>('social_sync_queue_slots', {});

export interface SocialRepurposeSourceItem {
  id: string;
  source_type: string;
  title: string;
  subtitle?: string | null;
  has_image: boolean;
}

export const socialListRepurposeSources = (sourceType: string, search?: string) =>
  safeInvoke<SocialRepurposeSourceItem[]>(
    'social_list_repurpose_sources',
    { sourceType, search: search ?? null },
    [],
    3000,
  );

// ── Social P3 (Competitors, Sequences, Broadcasts) ───────────────────────────
export const socialListCompetitors = (platform?: string, relationship?: string) =>
  safeInvoke<import('./types').SocialCompetitorRow[]>(
    'social_list_competitors',
    { platform: platform ?? null, relationship: relationship ?? null },
    [],
    3000,
  );

export const socialUpsertCompetitor = (input: {
  id?: string;
  platform: string;
  username: string;
  displayName?: string;
  website?: string;
  niche?: string;
  relationship?: string;
  followerCount?: number;
  analysisNotes?: string;
  isActive?: boolean;
  trackPosts?: boolean;
}) => invoke<import('./types').SocialCompetitorRow>('social_upsert_competitor', { input });

export const socialDeleteCompetitor = (id: string) =>
  invoke<void>('social_delete_competitor', { id });

export const socialListCompetitorPosts = (competitorId?: string, bookmarkedOnly?: boolean, limit?: number) =>
  safeInvoke<import('./types').SocialCompetitorPostRow[]>(
    'social_list_competitor_posts',
    { competitorId: competitorId ?? null, bookmarkedOnly: bookmarkedOnly ?? false, limit: limit ?? 50 },
    [],
    3000,
  );

export const socialUpsertCompetitorPost = (input: {
  id?: string;
  competitorId: string;
  platformPostId?: string;
  platformPostUrl?: string;
  contentPreview: string;
  mediaType?: string;
  postedAt?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  views?: number;
  saves?: number;
}) => invoke<import('./types').SocialCompetitorPostRow>('social_upsert_competitor_post', { input });

export const socialAnalyzeCompetitorPost = (postId: string) =>
  invoke<import('./types').SocialCompetitorPostRow>('social_analyze_competitor_post', { postId });

export const socialListSequences = () =>
  safeInvoke<import('./types').SocialSequenceRow[]>('social_list_sequences', {}, [], 3000);

export const socialUpsertSequence = (input: {
  id?: string;
  accountId: string;
  name: string;
  description?: string;
  platform?: string;
}) => invoke<string>('social_upsert_sequence', { input });

export const socialSetSequenceStatus = (id: string, status: 'draft' | 'active' | 'paused' | 'archived') =>
  invoke<void>('social_set_sequence_status', { id, status });

export const socialDeleteSequence = (id: string) =>
  invoke<void>('social_delete_sequence', { id });

export const socialSaveSequenceStep = (input: {
  id?: string;
  sequenceId: string;
  stepOrder: number;
  delayMinutes?: number;
  messageText: string;
  conditionType?: string;
  conditionValue?: string;
  onConditionTrue?: string;
  onConditionFalse?: string;
}) => invoke<string>('social_save_sequence_step', { input });

export const socialDeleteSequenceStep = (id: string) =>
  invoke<void>('social_delete_sequence_step', { id });

export const socialListSequenceEnrollments = (sequenceId: string) =>
  safeInvoke<import('./types').SocialSequenceEnrollmentRow[]>(
    'social_list_sequence_enrollments',
    { sequenceId },
    [],
    3000,
  );

export const socialOptOutSequenceEnrollment = (enrollmentId: string, reason?: string) =>
  invoke<void>('social_opt_out_sequence_enrollment', { enrollmentId, reason: reason ?? null });

export const socialListBroadcasts = () =>
  safeInvoke<import('./types').SocialBroadcastRow[]>('social_list_broadcasts', {}, [], 3000);

export const socialUpsertBroadcast = (input: {
  id?: string;
  accountId: string;
  name: string;
  platform?: string;
  messageText: string;
  scheduledFor?: number;
  campaignId?: string;
  crmGroupId?: string;
  segmentConfig?: string;
}) => invoke<import('./types').SocialBroadcastRow>('social_upsert_broadcast', { input });

export const socialApproveBroadcast = (id: string) =>
  invoke<import('./types').SocialBroadcastRow>('social_approve_broadcast', { id });

export const socialDeleteBroadcast = (id: string) =>
  invoke<void>('social_delete_broadcast', { id });

// ── CRM Agent IPC (1500ms safeInvoke timeout helper) ─────────────────────────
export async function safeInvoke<T>(
  cmd: string,
  args?: Record<string, unknown>,
  fallback?: T,
  timeoutMs = 1500,
): Promise<T> {
  try {
    const res = await Promise.race([
      invoke<T>(cmd, args),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`IPC timeout: ${cmd}`)), timeoutMs)
      ),
    ]);
    return res;
  } catch (err) {
    if (fallback !== undefined) return fallback;
    throw err;
  }
}

export const crmListActivities = (contactId?: string, limit?: number) =>
  safeInvoke<import('./types').CrmActivityItem[]>('crm_list_activities', {
    contactId: contactId ?? null,
    limit: limit ?? 50,
  }, []);

export const crmListTasks = (opts?: { status?: string; contactId?: string; overdueOnly?: boolean }) =>
  safeInvoke<import('./types').CrmTaskItem[]>('crm_list_tasks', {
    status: opts?.status ?? null,
    contactId: opts?.contactId ?? null,
    overdueOnly: opts?.overdueOnly ?? false,
  }, []);

export const crmUpdateTask = (
  taskId: string,
  data: { status?: string; title?: string; priority?: string; dueAt?: number }
) =>
  safeInvoke<void>('crm_update_task', {
    taskId,
    status: data.status ?? null,
    title: data.title ?? null,
    priority: data.priority ?? null,
    dueAt: data.dueAt ?? null,
  });

export const crmListNotes = (contactId?: string) =>
  safeInvoke<import('./types').CrmNoteItem[]>('crm_list_notes', {
    contactId: contactId ?? null,
  }, []);

export const crmListApprovals = () =>
  safeInvoke<import('./types').CrmApprovalItem[]>('crm_list_approvals', {}, []);

export const crmResolveApproval = (approvalId: string, approve: boolean, reason?: string) =>
  safeInvoke<any>('crm_resolve_approval', {
    approvalId,
    approve,
    reason: reason ?? null,
  }, null, 5000);

export const crmGetToday = () =>
  safeInvoke<import('./types').CrmTodayPayload | null>('crm_get_today', {}, null, 2000);

export const crmLogMeetingNotes = (data: {
  contactId: string;
  dealId?: string;
  title?: string;
  notesText: string;
}) =>
  safeInvoke<import('./types').MeetingNotesResult>('crm_log_meeting_notes', {
    contactId: data.contactId,
    dealId: data.dealId ?? null,
    title: data.title ?? null,
    notesText: data.notesText,
  }, undefined, 3000);

export const crmRunJobNow = (job?: string) =>
  safeInvoke<import('./types').JobRunSummary | null>('crm_run_job_now', {
    job: job ?? 'all',
  }, null, 5000);

export const crmGetConfig = () =>
  safeInvoke<import('./types').CrmConfigPayload | null>('crm_get_config', {}, null);

export const crmSetConfig = (data: {
  staleDays?: number;
  jobsEnabled?: boolean;
  digestDay?: number;
}) =>
  safeInvoke<import('./types').CrmConfigPayload | null>('crm_set_config', {
    staleDays: data.staleDays ?? null,
    jobsEnabled: data.jobsEnabled ?? null,
    digestDay: data.digestDay ?? null,
  }, null);

export const listAgentNotifications = (filter?: string, limit?: number) =>
  invoke<import('./types').AgentNotificationsSummary>('list_agent_notifications', {
    filter: filter ?? null,
    limit: limit ?? null,
  });

export const markAgentNotificationRead = (opts: { notificationId?: string; markAll?: boolean }) =>
  safeInvoke<void>('mark_agent_notification_read', {
    notificationId: opts.notificationId ?? null,
    markAll: opts.markAll ?? false,
  });

export const resolveAgentApproval = (approvalId: string, approve: boolean, reason?: string) =>
  safeInvoke<any>('resolve_agent_approval', {
    approvalId,
    approve,
    reason: reason ?? null,
  }, null, 5000);

export const rejectAllAgentApprovals = (reason?: string) =>
  safeInvoke<{ status: string; rejected_count: number }>('reject_all_agent_approvals', {
    reason: reason ?? null,
  }, { status: 'rejected', rejected_count: 0 }, 15000);

export const listApprovalHistory = (filter?: import('./types').ApprovalHistoryFilter) =>
  invoke<import('./types').ApprovalHistoryRow[]>('list_approval_history', {
    filter: filter ?? null,
  });

export const exportApprovalHistory = (
  format: 'json' | 'csv',
  filter?: import('./types').ApprovalHistoryFilter,
) =>
  invoke<import('./types').ApprovalHistoryExport>('export_approval_history', {
    format,
    filter: filter ?? null,
  });

export const getApprovalRetentionDays = () =>
  safeInvoke<number>('get_approval_retention_days', {}, 365, 5000);

export const setApprovalRetentionDays = (days: number) =>
  safeInvoke<number>('set_approval_retention_days', { days }, days, 5000);

// ── Composio Platform API IPC ─────────────────────────────────────────────────
export interface ComposioLinkResult {
  redirectUrl: string;
  connectedAccountId?: string | null;
}

export interface ComposioSyncedAccount {
  connectionId: string;
  parentId: string;
  service: string;
  externalAccountId: string;
  externalUserId?: string | null;
  email?: string | null;
  displayName?: string | null;
  action: string;
}

export interface ComposioSyncResult {
  totalFetched: number;
  synced: number;
  skipped: number;
  accounts: ComposioSyncedAccount[];
  errors: string[];
}

export const composioCreateLink = (
  connectionId: string,
  toolkitSlug: string,
  callbackUrl?: string
) =>
  invoke<ComposioLinkResult>('composio_create_link', {
    connectionId,
    toolkitSlug,
    callbackUrl: callbackUrl ?? null,
  });

export const composioSyncConnections = (
  connectionId: string,
  toolkits?: string[]
) =>
  invoke<ComposioSyncResult>('composio_sync_connections', {
    connectionId,
    toolkits: toolkits ?? null,
  });

// ── Cloud Automations (P1) IPC ───────────────────────────────────────────────

import type {
  AutomationAgentRow,
  AutomationCfStatus,
  AutomationRunRow,
  AutomationTriggerResult,
  BotGroupRow,
  BotRow,
  CreateAutomationInput,
  CreateBotGroupInput,
  CreateBotInput,
  DescribedAutomationDraft,
  UpdateAutomationInput,
  UpdateBotGroupInput,
  UpdateBotInput,
} from './types';

export const checkAutomationCfStatus = () =>
  invoke<AutomationCfStatus>('check_automation_cf_status');

export const listAutomations = () =>
  safeInvoke<AutomationAgentRow[]>('list_automations', undefined, [], 15000);

export const createAutomation = (data: CreateAutomationInput) =>
  invoke<AutomationAgentRow>('create_automation', { data });

export const updateAutomation = (data: UpdateAutomationInput) =>
  invoke<AutomationAgentRow>('update_automation', { data });

export const activateAutomation = (id: string, active: boolean, publishCloud?: boolean) =>
  invoke<AutomationAgentRow>('activate_automation', {
    id,
    active,
    publishCloud: publishCloud ?? null,
  });

export const deleteAutomation = (id: string) =>
  invoke<void>('delete_automation', { id });

export const listAutomationRuns = (agentId: string, limit = 25) =>
  safeInvoke<AutomationRunRow[]>('list_automation_runs', { agentId, limit }, [], 15000);

export const triggerAutomationRun = (
  agentId: string,
  triggerPayload?: Record<string, any> | null,
  target?: 'local' | 'cloud',
) =>
  invoke<AutomationTriggerResult>('trigger_automation_run', {
    agentId,
    triggerPayload: triggerPayload ?? null,
    target: target ?? null,
  });

export const fireAutomationEvent = (eventName: string, payload?: Record<string, any>) =>
  invoke<{ ok: boolean; event: string; triggered: number }>('fire_automation_event', {
    eventName,
    payload: payload ?? {},
  });

export const rotateAutomationSigningSecret = (cfAccountId?: string | null, cfApiToken?: string | null) =>
  invoke<{ ok: boolean; worker_name: string }>('rotate_automation_signing_secret', {
    cfAccountId: cfAccountId ?? null,
    cfApiToken: cfApiToken ?? null,
  });

export const generateAutomationWebhookToken = (id: string) =>
  invoke<{ ok: boolean; tokenOnce: string; webhookUrl: string | null }>(
    'generate_automation_webhook_token',
    { id },
  );

export const revokeAutomationWebhookToken = (id: string) =>
  invoke<{ ok: boolean }>('revoke_automation_webhook_token', { id });

export const describeAutomationFlow = (prompt: string) =>
  invoke<DescribedAutomationDraft>('describe_automation_flow', { prompt });

// ── In-App Bots (is_bot = 1) IPC ───────────────────────────────────────────────

export const listBots = (includePaused = false) =>
  safeInvoke<BotRow[]>('list_bots', { includePaused }, undefined, 15000);

export const createBot = (data: CreateBotInput) =>
  invoke<BotRow>('create_bot', { data });

export const updateBot = (data: UpdateBotInput) =>
  invoke<BotRow>('update_bot', { data });

export const clearBotMemory = (id: string) =>
  invoke<BotRow>('clear_bot_memory', { id });

export const markBotRoutinesRead = (botId: string) =>
  invoke<void>('mark_bot_routines_read', { botId });

export const deleteBot = (id: string) =>
  invoke<void>('delete_bot', { id });

export const openBotSession = (botId: string) =>
  invoke<import('./types').ChatSession>('open_bot_session', { botId });

export const newBotSession = (botId: string) =>
  invoke<import('./types').ChatSession>('new_bot_session', { botId });

export const checkWorkerBotPublishReady = () =>
  invoke<{ ok: boolean; bot_routines: boolean; worker_url?: string }>(
    'check_worker_bot_publish_ready',
  );

export const listBotSessions = (botId: string) =>
  safeInvoke<import('./types').ChatSession[]>('list_bot_sessions', { botId }, [], 15000);

export const updateChatSessionSummary = (sessionId: string, summary: string) =>
  invoke<import('./types').ChatSession>('update_chat_session_summary', { sessionId, summary });

export const seedStarterBots = () =>
  invoke<BotRow[]>('seed_starter_bots');

export const listBotGroups = () =>
  safeInvoke<BotGroupRow[]>('list_bot_groups', undefined, [], 15000);

export const createBotGroup = (data: CreateBotGroupInput) =>
  invoke<BotGroupRow>('create_bot_group', { data });

export const updateBotGroup = (data: UpdateBotGroupInput) =>
  invoke<BotGroupRow>('update_bot_group', { data });

export const deleteBotGroup = (id: string) =>
  invoke<void>('delete_bot_group', { id });

export const openBotGroupSession = (groupId: string) =>
  invoke<import('./types').ChatSession>('open_bot_group_session', { groupId });

export const newBotGroupSession = (groupId: string) =>
  invoke<import('./types').ChatSession>('new_bot_group_session', { groupId });

export const listBotGroupSessions = (groupId: string) =>
  safeInvoke<import('./types').ChatSession[]>('list_bot_group_sessions', { groupId }, [], 15000);

// ── Artifacts (slides, report, video, carousel) IPC ──────────────────────────

export const listArtifacts = (
  opts?:
    | string
    | null
    | {
      typeFilter?: string | null;
      domainFilter?: string | null;
      cmsIdFilter?: string | null;
      includeArchived?: boolean;
    },
) => {
  const params =
    typeof opts === 'string' || opts == null
      ? { typeFilter: opts ?? null, domainFilter: null, cmsIdFilter: null, includeArchived: false }
      : {
        typeFilter: opts.typeFilter ?? null,
        domainFilter: opts.domainFilter ?? null,
        cmsIdFilter: opts.cmsIdFilter ?? null,
        includeArchived: Boolean(opts.includeArchived),
      };
  return safeInvoke<import('./types').ArtifactRecord[]>('list_artifacts', params, [], 15000);
};

export const getArtifact = (id: string) =>
  safeInvoke<import('./types').ArtifactRecord | null>('get_artifact', { id }, undefined, 15000);

export const createArtifact = (data: {
  name: string;
  description?: string | null;
  type: import('./types').ArtifactType;
  domain?: string | null;
  cms_id?: string | null;
  cms_slug?: string | null;
  html: string;
  css?: string | null;
  js?: string | null;
  schema?: string | null;
  metadata?: string | null;
  source?: string | null;
  source_id?: string | null;
  source_type?: string | null;
  collection?: string | null;
  agent_id?: string | null;
  session_id?: string | null;
  slug?: string | null;
  thumbnail_url?: string | null;
  user_id?: string | null;
  updated_by?: string | null;
}) => invoke<import('./types').ArtifactRecord>('create_artifact', { data });

export const updateArtifact = (
  id: string,
  baseRev: number,
  patch: {
    name?: string;
    description?: string;
    domain?: string;
    cms_id?: string;
    cms_slug?: string;
    html?: string;
    css?: string;
    js?: string;
    schema?: string;
    metadata?: string;
    collection?: string;
    thumbnail_url?: string;
    session_id?: string;
    slug?: string;
    is_posted?: number;
    is_archived?: number;
    updated_by?: string;
  },
) =>
  invoke<import('./types').UpdateArtifactResult>('update_artifact', {
    id,
    baseRev,
    patch,
  });

export const archiveArtifact = (id: string, archived = true) =>
  invoke<import('./types').ArtifactRecord>('archive_artifact', { id, archived });

export const deleteArtifact = (id: string) =>
  invoke<void>('delete_artifact', { id });

export const revertArtifact = (id: string) =>
  invoke<import('./types').ArtifactRecord>('revert_artifact', { id });

export const publishArtifact = (id: string, slug?: string | null) =>
  invoke<import('./types').ArtifactRecord>('publish_artifact', {
    id,
    slug: slug ?? null,
  });

export const unpublishArtifact = (id: string) =>
  invoke<import('./types').ArtifactRecord>('unpublish_artifact', { id });

export const getArtifactShareInfo = () =>
  safeInvoke<import('./types').ArtifactShareInfo>(
    'get_artifact_share_info',
    {},
    { cloudflareConnected: false, workerDeployed: false, siteUrl: null, profileSlug: '' },
    15000,
  );

export const renderArtifactVideo = (id: string) =>
  invoke<import('./types').RenderArtifactResult>('render_artifact_video', { id });

export const openArtifactInStudio = (id: string) =>
  invoke<import('./types').StudioPreviewInfo>('open_artifact_in_studio', { id });

export const pullArtifactFromStudio = (id: string, baseRev?: number | null) =>
  invoke<import('./types').UpdateArtifactResult>('pull_artifact_from_studio', {
    id,
    baseRev: baseRev ?? null,
  });

export const checkHyperframesSetup = () =>
  safeInvoke<import('./types').HyperframesSetupStatus>(
    'check_hyperframes_setup',
    {},
    {
      supported: false,
      nodeOk: false,
      nodeVersion: null,
      ffmpegOk: false,
      ffprobeOk: false,
      hyperframesOk: false,
      hyperframesVersion: null,
      message: 'Check timed out',
    },
    5000,
  );

export const importSubscribers = (
  items: Array<{ email: string; name?: string | null; phone?: string | null; topics?: string | null }>,
) =>
  invoke<{ imported: number; skipped: number; total: number }>('import_subscribers', {
    items: items.map((item) => ({
      email: item.email,
      name: item.name ?? null,
      phone: item.phone ?? null,
      topics: item.topics ?? null,
    })),
  });

// ── PO Desk Foundation & Purchase Chain (Phase 1 & 2) ────────────────────────

export const shopGetPoDeskFlags = () =>
  safeInvoke<import('./types').PoDeskFlags>(
    'shop_get_po_desk_flags',
    {},
    { enabled: false, purchase_accounting_enabled: false },
    1500,
  );

export const shopSetPoDeskFlags = (flags: import('./types').PoDeskFlags) =>
  invoke<import('./types').PoDeskFlags>('shop_set_po_desk_flags', { flags });

export const shopGetDocPolicy = () =>
  safeInvoke<import('./types').DocPolicy | null>('shop_get_doc_policy', {}, null, 1500);

export const shopSetDocPolicy = (policy: Partial<import('./types').DocPolicy>) =>
  invoke<import('./types').DocPolicy>('shop_set_doc_policy', { policy });

export const shopVoidDocument = (docId: string, reason: string) =>
  invoke<{ document_id: string; doc_number: string; status: string; reversal_entries: number; stock_reversals: number }>(
    'shop_void_document',
    { docId, reason },
  );

export const shopBackfillPurchaseJournals = (batchSize?: number) =>
  invoke<import('./types').BackfillResult>('shop_backfill_purchase_journals', { batchSize });

export const shopListDocEvents = (docId: string) =>
  safeInvoke<import('./types').DocEvent[]>('shop_list_doc_events', { docId }, [], 1500);

export const shopListPurchaseOrders = (statusFilter?: string, limit = 50, offset = 0) =>
  safeInvoke<import('./types').PurchaseDocHeader[]>(
    'shop_list_purchase_orders',
    { statusFilter: statusFilter ?? null, limit, offset },
    [],
    1500,
  );

export const shopGetPurchaseOrder = (poId: string) =>
  safeInvoke<import('./types').PurchaseDocDetail | null>('shop_get_purchase_order', { poId }, null, 1500);

export const shopCreatePurchaseOrder = (data: {
  vendor_id: string;
  warehouse_id?: string | null;
  requested_date?: number | null;
  ship_to?: string | null;
  notes?: string | null;
  terms?: string | null;
  source?: string | null;
  lines: Array<{
    item_id: string;
    source_line_id?: string | null;
    party_sku?: string | null;
    description?: string | null;
    qty: number;
    unit_price: number;
    discount_pct?: number;
    tax_rate_pct?: number;
  }>;
}) => invoke<import('./types').PurchaseDocDetail>('shop_create_purchase_order', { data });

export const shopUpdatePurchaseOrder = (data: {
  po_id: string;
  vendor_id?: string | null;
  warehouse_id?: string | null;
  requested_date?: number | null;
  ship_to?: string | null;
  notes?: string | null;
  terms?: string | null;
  lines: Array<{
    item_id: string;
    source_line_id?: string | null;
    party_sku?: string | null;
    description?: string | null;
    qty: number;
    unit_price: number;
    discount_pct?: number;
    tax_rate_pct?: number;
  }>;
}) => invoke<import('./types').PurchaseDocDetail>('shop_update_purchase_order', { data });

export const shopSubmitPurchaseOrder = (poId: string) =>
  invoke<import('./types').PurchaseDocHeader>('shop_submit_purchase_order', { poId });

export const shopApprovePurchaseOrder = (poId: string) =>
  invoke<import('./types').PurchaseDocHeader>('shop_approve_purchase_order', { poId });

export const shopSendPurchaseOrder = (poId: string) =>
  invoke<{ po_id: string; doc_number: string; vendor_email?: string | null; mailto_url: string; status: string }>(
    'shop_send_purchase_order',
    { poId },
  );

export const shopCancelPurchaseOrder = (poId: string, reason?: string) =>
  invoke<import('./types').PurchaseDocHeader>('shop_cancel_purchase_order', { poId, reason: reason ?? null });

export const shopReceiveAgainstPo = (data: {
  po_id: string;
  ref_number?: string | null;
  vendor_bill_date?: number | null;
  notes?: string | null;
  lines: Array<{ source_line_id: string; qty: number; batch_no?: string | null; expiry_date?: number | null }>;
}) => invoke<import('./types').PurchaseDocDetail>('shop_receive_against_po', { data });

export const shopListVendorBills = (statusFilter?: string, limit = 50, offset = 0) =>
  safeInvoke<import('./types').PurchaseDocHeader[]>(
    'shop_list_vendor_bills',
    { statusFilter: statusFilter ?? null, limit, offset },
    [],
    1500,
  );

export const shopGetVendorBill = (billId: string) =>
  safeInvoke<import('./types').PurchaseDocDetail | null>('shop_get_vendor_bill', { billId }, null, 1500);

export const shopCreateVendorBill = (data: {
  vendor_id: string;
  parent_id?: string | null;
  ref_number: string;
  vendor_bill_date?: number | null;
  due_date?: number | null;
  notes?: string | null;
  source?: string | null;
  lines: Array<{
    item_id: string;
    source_line_id?: string | null;
    party_sku?: string | null;
    description?: string | null;
    qty: number;
    unit_price: number;
    discount_pct?: number;
    tax_rate_pct?: number;
  }>;
  expense_lines?: Array<{
    description: string;
    gl_account_id?: string | null;
    gl_source?: string | null;
    amount: number;
    tax_rate_id?: string | null;
    tax_rate_pct?: number;
  }>;
}) => invoke<import('./types').PurchaseDocDetail>('shop_create_vendor_bill', { data });

export const shopMatchVendorBill = (billId: string) =>
  safeInvoke<import('./types').VendorBillMatchReport | null>('shop_match_vendor_bill', { billId }, null, 2000);

export const shopPostVendorBill = (billId: string, exceptionApproved?: boolean, exceptionReason?: string) =>
  invoke<import('./types').PurchaseDocDetail>('shop_post_vendor_bill', {
    billId,
    exceptionApproved: exceptionApproved ?? false,
    exceptionReason: exceptionReason ?? null,
  });

export const shopGetApAging = () =>
  safeInvoke<import('./types').ApAgingReport | null>('shop_get_ap_aging', {}, null, 2000);

// ── PO Desk Sales Chain & Customer Part Numbers (Phase 3) ────────────────────

export const shopCreateSalesOrder = (data: {
  customer_id: string;
  customer_po_number?: string | null;
  requested_date?: number | null;
  ship_to?: string | null;
  notes?: string | null;
  source?: string | null;
  lines: Array<{
    item_id: string;
    party_sku?: string | null;
    description?: string | null;
    qty: number;
    unit_price: number;
    discount_pct?: number;
    tax_rate_pct?: number;
  }>;
}) => invoke<import('./types').SalesOrderHeader>('shop_create_sales_order', { data });

export const shopConfirmSalesOrder = (orderId: string) =>
  invoke<import('./types').ConfirmSalesOrderResult>('shop_confirm_sales_order', { orderId });

export const shopCancelSalesOrder = (orderId: string, reason?: string) =>
  invoke<import('./types').SalesOrderHeader>('shop_cancel_sales_order', { orderId, reason: reason ?? null });

export const shopListCustomerItems = (customerId: string) =>
  safeInvoke<import('./types').CustomerItemMapping[]>('shop_list_customer_items', { customerId }, [], 1500);

export const shopUpsertCustomerItem = (data: {
  customer_id: string;
  item_id: string;
  customer_sku: string;
  customer_desc?: string | null;
  agreed_price?: number | null;
}) => invoke<import('./types').CustomerItemMapping>('shop_upsert_customer_item', { data });

export const shopDeleteCustomerItem = (id: string) =>
  invoke<void>('shop_delete_customer_item', { id });

// ── PO Desk Document Intake (Phase 4) ────────────────────────────────────────

export const intakeFailStuckJobs = () =>
  safeInvoke<number>('intake_fail_stuck_jobs', {}, 0, 1500);

export const jobCancel = (jobId: string) =>
  invoke<boolean>('job_cancel', { jobId });

export const intakeUpload = (filePath: string, kind: 'customer_po' | 'vendor_invoice', forceDuplicate = false) =>
  invoke<import('./types').IntakeJobStart>('intake_upload', { filePath, kind, forceDuplicate });

export const intakeList = (statusFilter?: string, limit = 50, offset = 0) =>
  safeInvoke<import('./types').IntakeRow[]>(
    'intake_list',
    { statusFilter: statusFilter ?? null, limit, offset },
    [],
    1500,
  );

export const intakeGet = (intakeId: string) =>
  safeInvoke<import('./types').IntakeRow | null>('intake_get', { intakeId }, null, 1500);

export const intakeUpdatePrepared = (intakeId: string, preparedJson: string) =>
  invoke<import('./types').IntakeRow>('intake_update_prepared', { intakeId, preparedJson });

export const intakeCorrectMatch = (intakeId: string, lineNo: number, itemId: string, saveMapping = true) =>
  invoke<import('./types').IntakeRow>('intake_correct_match', { intakeId, lineNo, itemId, saveMapping });

export const intakeApprove = (intakeId: string) =>
  invoke<{ intake_id: string; document_id: string; doc_number: string; doc_type: string }>('intake_approve', { intakeId });

export const intakeReject = (intakeId: string, reason: string) =>
  invoke<import('./types').IntakeRow>('intake_reject', { intakeId, reason });

export const intakePrepare = (intakeId: string) =>
  invoke<import('./types').IntakeRow>('intake_prepare', { intakeId });

export const intakeFromAttachment = (attachmentId: string, kind: 'customer_po' | 'vendor_invoice') =>
  invoke<import('./types').IntakeRow>('intake_from_attachment', { attachmentId, kind });

// ── PO Desk Bulk Import & Export (Phase 7) ──────────────────────────────────

export const shopPreviewImportFile = (filePath: string) =>
  invoke<import('./types').ImportPreview>('shop_preview_import_file', { filePath });

export const shopImportDryRun = (kind: string, filePath: string, mappingJson: string) =>
  invoke<import('./types').ImportBatchReport>('shop_import_dry_run', { kind, filePath, mappingJson });

export const shopImportCommit = (
  batchId: string,
  filePath: string,
  mappingJson: string,
  skipBadRows: boolean,
) => invoke<{ job_id: string; batch_id: string }>('shop_import_commit', {
  batchId,
  filePath,
  mappingJson,
  skipBadRows,
});

export const shopListImportBatches = (limit = 50, offset = 0) =>
  safeInvoke<import('./types').ImportBatchReport[]>('shop_list_import_batches', { limit, offset }, [], 1500);

export const shopGetImportErrorCsv = (batchId: string) =>
  invoke<string>('shop_get_import_error_csv', { batchId });

export const shopGetImportMappings = () =>
  safeInvoke<Record<string, Record<string, Record<string, string>>>>('shop_get_import_mappings', {}, {}, 1500);

export const shopSaveImportMapping = (kind: string, name: string, mappingJson: string) =>
  invoke<Record<string, Record<string, Record<string, string>>>>('shop_save_import_mapping', {
    kind,
    name,
    mappingJson,
  });

export const shopExportListCsv = (kind: string, destPath?: string) =>
  invoke<import('./types').ExportResult>('shop_export_list_csv', { kind, destPath: destPath ?? null });


