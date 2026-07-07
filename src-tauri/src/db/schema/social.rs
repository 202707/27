// src-tauri/src/db/schema/social.rs
use super::Migration;

// ─────────────────────────────────────────────────────────────────────────────
// social.ts — Social Media Schema + Provision Helpers
// Provisioned via provision.ts → provisionUserDatabase()
//
// ── Design principles ────────────────────────────────────────────────────────
//
//  1. social_posts = 1 row per post per platform
//     - If same content posted to 5 platforms → 5 rows
//     - group_id links them (cross-post group, optional)
//     - Content column is platform-specific (Twitter 280 chars, LinkedIn longer)
//     - platform_post_id is a first-class indexed column on this table
//     - Works for Zernio AND direct platform API AND n8n
//
//  2. social_post_analytics = 1 row per social_post.id (the "hot table")
//     - All engagement counters here: likes, comments, shares, impressions etc
//     - Written by: Zernio webhook, direct platform API polling, or analytics sync
//     - Indexed heavily for time-series queries
//
//  3. social_accounts = identity + connection + audience demographics ONLY
//     - NO engagement/analytics columns here
//     - Audience demographics (city/country/gender/age) live here — they describe
//       the account's audience, not its posts
//     - Platform metrics like follower_count and following_count live here
//       because they're account-level, not post-level
//
//  4. social_analytics = per-account aggregate analytics (1 row per account)
//     - Time-series JSON arrays, aggregate totals
//     - Updated by: analytics aggregator job (daily/weekly)
//     - Trigger-updated columns: total_posts (INSERT on social_posts)
//     - API-call-updated: everything else (follower trends, engagement series)
//
//  5. social_analytics_view = 1 row per profile_id (agent fast lookup)
//     - Joins social_accounts + social_analytics across all accounts for a profile
//     - Used by AI agents for cross-platform overview without N queries
//
//  6. social_posts_analytics_view = 1 row per profile_id last-30d summary
//     - Aggregates social_post_analytics for agent briefings
//
//  7. social_post_groups = lightweight table, 1 row per cross-post group
//     - id only + profile_id + created_at
//     - social_posts.group_id → FK → social_post_groups.id
//
//  8. social_competitors + social_competitor_posts = competitor monitoring
//     - Track competitor/inspiration accounts and their posts
//     - For strategy analysis and content inspiration
//
// ── Posting modes ─────────────────────────────────────────────────────────────
//
//  Mode A — Zernio platform key (env.ZERNIO_API_KEY)
//    scheduled_via = 'platform'
//    zernio_post_id set after API call
//    platform_post_id set by Zernio webhook (post.published event)
//
//  Mode B — Zernio BYOK (user's own Zernio key in connections table)
//    scheduled_via = 'byok'
//    zernio_post_id set after API call
//    platform_post_id set by Zernio webhook
//
//  Mode C — Direct platform API (user brings own developer app tokens)
//    scheduled_via = 'direct'
//    zernio_post_id = NULL
//    platform_post_id set by direct API response
//    Requires connections row: service='twitter_direct' etc
//    Schedule: cron reads social_posts WHERE status='scheduled' AND scheduled_for<=now()
//
//  Mode D — n8n webhook
//    scheduled_via = 'n8n'
//    zernio_post_id = NULL
//    Payload forwarded to n8n, callback sets platform_post_id + status
//
// ── Which columns are updated by what ────────────────────────────────────────
//
//  social_posts:
//    status, platform_post_id, platform_post_url, published_at
//      → Zernio webhook (post.published / post.failed)
//      → Direct API response
//      → n8n callback
//    retry_count, last_retry_at
//      → App-level retry logic
//    approval_status
//      → App dashboard approval flow
//
//  social_post_analytics:
//    All engagement columns (likes, comments, shares, impressions, reach, etc.)
//      → Zernio analytics webhook / analytics sync job (daily)
//      → Direct platform API polling (social_accounts.metrics_synced_at gate)
//    analytics_synced_at
//      → Written on every sync
//
//  social_analytics (per-account aggregate):
//    total_posts
//      → DB TRIGGER on social_posts INSERT (when status='published')
//    total_scheduled
//      → DB TRIGGER on social_posts INSERT (when status='scheduled')
//    Everything else (time series, totals, breakdowns)
//      → Analytics aggregator job (daily/on-demand)
//    follower_count mirrored from social_accounts
//      → API call (platform metrics sync)
//
//  social_accounts:
//    follower_count, following_count, post_count
//      → API call (platform metrics sync, scheduled or on-demand)
//    audience_* demographics
//      → API call (Zernio analytics add-on or direct platform API)
//    token_status, health_error
//      → Health check job / webhook token revocation events
//
// ─────────────────────────────────────────────────────────────────────────────

pub const SCHEMA_SQL: &[&str] = &[
    r#"CREATE TABLE IF NOT EXISTS connections (
    id TEXT PRIMARY KEY,
    profile_id TEXT NOT NULL,

    name TEXT NOT NULL,
    -- Human label: "Main Twitter App", "SES Production", "OpenAI GPT-4o"
    label TEXT,
    -- UI grouping: "Social", "Email", "AI", "Payments", "Automation"
    service TEXT NOT NULL,
    -- 'zernio' | 'twitter_direct' | 'instagram_direct' | 'facebook_direct'
    -- | 'linkedin_direct' | 'tiktok_direct' | 'youtube_direct'
    -- | 'openai' | 'anthropic' | 'resend' | 'ses' | 'stripe' | 'paddle' | 'n8n'

    -- All encrypted at rest via vault.ts
    client_id TEXT,          -- API Key / Access Key ID / Consumer Key / Publishable Key
    client_secret TEXT,      -- API Secret / Secret Key / Consumer Secret
    access_token TEXT,       -- OAuth Access Token / Bearer Token / Secret Key
    refresh_token TEXT,      -- OAuth Refresh Token / OAuth Token Secret (OAuth 1.0a)
    token_expires_at INTEGER,-- Unix timestamp (NULL = non-expiring key)

    -- For services that use a workspace/profile concept (e.g. Zernio profile _id)
    external_profile_id TEXT,

    url TEXT,
    username TEXT,
    password TEXT,

    -- For webhook-based services (n8n, Zapier, custom)
    webhook_url TEXT,

    -- For MCP server integrations
    mcp_server_url TEXT,

    -- OAuth specific fields
    provider TEXT,           -- Identifies the OAuth provider if different from service
    scopes TEXT,             -- Granted OAuth scopes space-separated
    email TEXT,              -- Associated email address from the provider

    -- Extra fields (JSON) for anything not covered above
    -- ses:    {"region":"us-east-1","from_email":"hello@example.com"}
    -- stripe: {"webhook_secret":"whsec_xxx"}
    extra TEXT NOT NULL DEFAULT '{}',

    is_active INTEGER NOT NULL DEFAULT 1,
    is_verified INTEGER NOT NULL DEFAULT 0,  -- passed a test-ping
    last_verified_at INTEGER,
    last_error TEXT,
    error_count INTEGER NOT NULL DEFAULT 0,

    created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_connections_profile     ON connections (profile_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_connections_service     ON connections (profile_id, service)"#,
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_connections_name ON connections (profile_id, name)"#,
    r#"CREATE TABLE IF NOT EXISTS social_accounts (
    id TEXT PRIMARY KEY,
    profile_id TEXT NOT NULL,
    connection_id TEXT NOT NULL,
    connection_mode TEXT NOT NULL DEFAULT 'zernio_platform',
    -- 'zernio_platform' | 'zernio_byok' | 'direct' | 'n8n'

    -- Zernio identifiers (NULL for direct/n8n modes)
    zernio_account_id TEXT UNIQUE,
    zernio_profile_id TEXT,

    -- Platform
    platform TEXT NOT NULL,
    -- 'twitter' | 'instagram' | 'facebook' | 'linkedin' | 'tiktok'
    -- | 'youtube' | 'pinterest' | 'reddit' | 'bluesky' | 'threads'
    -- | 'googlebusiness' | 'telegram' | 'snapchat'

    -- Creator's own account identity (from platform after OAuth/connection)
    platform_username TEXT,
    platform_user_id TEXT,
    platform_display_name TEXT,
    platform_avatar_url TEXT,
    platform_bio TEXT,
    platform_url TEXT,
    platform_website TEXT,
    platform_category TEXT,
    platform_verified INTEGER NOT NULL DEFAULT 0,

    -- Account-level reach metrics (synced periodically from platform / Zernio)
    -- These are ACCOUNT attributes, not post metrics.
    follower_count INTEGER NOT NULL DEFAULT 0,
    following_count INTEGER NOT NULL DEFAULT 0,
    platform_post_count INTEGER NOT NULL DEFAULT 0,
    -- ↑ total posts ever on the platform (their historical count, not ours)

    -- ── Audience Demographics ─────────────────────────────────────────────────
    -- JSON objects with percentage values (floats).
    -- Weighted average across time; updated by API call, not triggers.
    -- Used for media kit page (public-facing creator stats for brand deals).

    audience_city_breakdown TEXT,
    -- {"New York":12.5,"London":8.3,"Mumbai":5.1,...}
    -- Available: Instagram, Facebook, LinkedIn, TikTok, YouTube

    audience_country_breakdown TEXT,
    -- {"US":45.2,"UK":18.1,"IN":8.4,...}
    -- Available: all platforms with analytics APIs

    audience_gender_breakdown TEXT,
    -- {"male":48.2,"female":44.8,"other":7.0}
    -- Available: Instagram, Facebook, TikTok, YouTube, LinkedIn
    -- NOT available: Twitter/X (not provided by platform)

    audience_age_breakdown TEXT,
    -- {"13-17":2.5,"18-24":22.1,"25-34":38.4,"35-44":24.8,"45-54":8.1,"55+":4.1}
    -- Available: Instagram, Facebook, TikTok, YouTube, LinkedIn

    audience_language_breakdown TEXT,
    -- {"en":78.2,"es":11.8,"pt":5.6,"fr":2.1,...}
    -- Available: Instagram, Facebook, TikTok, YouTube

    audience_interest_breakdown TEXT,
    -- {"Technology":44.2,"Business":29.8,"Science":15.1,...}
    -- Available: Instagram, Facebook only (Meta audience insights)

    audience_device_breakdown TEXT,
    -- {"mobile":82.4,"desktop":14.1,"tablet":3.5}
    -- Available: Instagram, Facebook, TikTok, YouTube

    audience_reachability TEXT,
    -- {"mass":35,"micro":28,"nano":37}  — follower distribution of YOUR followers
    -- Useful for LinkedIn B2B positioning

    audience_synced_at INTEGER,
    -- Timestamp of last audience demographics sync (API call)
    metrics_synced_at INTEGER,
    -- Timestamp of last follower_count / platform_post_count sync (API call)

    -- Connection health
    is_connected INTEGER NOT NULL DEFAULT 1,
    is_active INTEGER NOT NULL DEFAULT 1,
    token_status TEXT NOT NULL DEFAULT 'valid',
    -- 'valid' | 'expired' | 'revoked' | 'error'
    token_expires_at INTEGER,
    last_health_check_at INTEGER,
    health_error TEXT,

    -- Secondary selection (Facebook page, LinkedIn org, Pinterest board, GMB location)
    selected_page_id TEXT,
    selected_page_name TEXT,

    -- Posting defaults
    default_timezone TEXT NOT NULL DEFAULT 'UTC',
    auto_post INTEGER NOT NULL DEFAULT 0,

    -- Platform-specific extra data (JSON)
    -- twitter:   {"tweet_mode":"extended","max_tweet_length":280}
    -- instagram: {"ig_user_id":"12345","account_type":"BUSINESS"}
    -- reddit:    {"default_subreddit":"r/webdev"}
    -- youtube:   {"channel_id":"UCxxx","upload_default_privacy":"public"}
    -- tiktok:    {"open_id":"xxx","union_id":"xxx"}
    platform_data TEXT NOT NULL DEFAULT '{}',

    -- DM opt-out compliance
    -- Keyword that triggers opt-out from DM sequences (e.g. 'STOP', 'UNSUBSCRIBE')
    dm_opt_out_keyword TEXT DEFAULT 'STOP',

    connected_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    disconnected_at INTEGER,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_accounts_profile    ON social_accounts (profile_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_accounts_platform   ON social_accounts (profile_id, platform)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_accounts_zernio     ON social_accounts (zernio_account_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_accounts_active     ON social_accounts (profile_id, is_active)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_accounts_connection ON social_accounts (connection_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_accounts_mode       ON social_accounts (profile_id, connection_mode)"#,
    r#"CREATE TABLE IF NOT EXISTS social_post_groups (
    id TEXT PRIMARY KEY,
    profile_id TEXT NOT NULL,
    -- Optional label (e.g. "Product launch Jan 2026")
    name TEXT,
    -- The "source" content before platform-specific adaptation
    -- Useful when AI rewrites content per platform from a single brief
    source_content TEXT,
    -- Number of platforms in this group (denormalized for UI)
    platform_count INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_post_groups_profile ON social_post_groups (profile_id, created_at DESC)"#,
    r#"CREATE TABLE IF NOT EXISTS social_posts (
    id TEXT PRIMARY KEY,
    profile_id TEXT NOT NULL,
    account_id TEXT NOT NULL,    -- FK → social_accounts.id
    group_id TEXT,               -- FK → social_post_groups.id (NULL = single-platform)

    -- Platform (denormalized from social_accounts for fast queries)
    platform TEXT NOT NULL,
    -- 'twitter' | 'instagram' | 'facebook' | 'linkedin' | 'tiktok'
    -- | 'youtube' | 'pinterest' | 'reddit' | 'bluesky' | 'threads'
    -- | 'googlebusiness' | 'telegram' | 'snapchat'

    -- ★ Platform post ID — first-class indexed column
    -- The actual tweet ID / IG media ID / LinkedIn share URN / YouTube video ID etc.
    -- Set by: Zernio webhook (post.published), direct API response, or n8n callback.
    -- NULL = not yet published.
    platform_post_id TEXT,
    platform_post_url TEXT,
    -- Direct URL to the live post on the platform

    -- Zernio identifiers (NULL for direct/n8n modes)
    -- One zernio_post_id per post-per-platform (Zernio gives separate IDs per platform)
    zernio_post_id TEXT UNIQUE,
    zernio_account_id TEXT,      -- mirrors social_accounts.zernio_account_id (fast webhook lookup)

    -- Content
    -- Platform-specific content (can differ per row even in same group)
    -- Twitter: max 280 chars | LinkedIn: max 3000 | Instagram: max 2200 etc.
    content TEXT NOT NULL,
    media_items TEXT NOT NULL DEFAULT '[]',
    -- JSON: [{url, type:'image'|'video'|'document', thumbnail_url?, alt_text?}]
    link_url TEXT,
    link_title TEXT,
    link_description TEXT,
    link_thumbnail_url TEXT,

    -- Platform-specific publishing options (see per-platform JSON schema above)
    platform_specific_data TEXT NOT NULL DEFAULT '{}',

    -- Scheduling
    status TEXT NOT NULL DEFAULT 'draft',
    -- 'draft' | 'scheduled' | 'queued' | 'publishing' | 'published'
    -- | 'partial' | 'failed' | 'cancelled'
    scheduled_for TEXT,          -- ISO 8601 e.g. '2026-04-01T09:00:00'
    timezone TEXT NOT NULL DEFAULT 'UTC',
    publish_now INTEGER NOT NULL DEFAULT 0,
    use_queue INTEGER NOT NULL DEFAULT 0,
    queue_slot_id TEXT,          -- FK → social_queue.id (direct mode queue only)
    published_at INTEGER,        -- Unix timestamp, set when status → 'published'

    -- Agent approval loop
    approval_status TEXT NOT NULL DEFAULT 'auto_sent',
    -- 'pending' | 'approved' | 'rejected' | 'auto_sent'
    approval_requested_at INTEGER,
    approved_at INTEGER,

    -- Content origin / attribution
    source TEXT,
    -- 'manual' | 'agent' | 'blog_crosspost' | 'product_launch'
    -- | 'rss' | 'n8n' | 'automation' | 'competitor_inspired'
    source_id TEXT,              -- FK → posts.id / products.id when cross-posted

    -- AI generation
    ai_generated INTEGER NOT NULL DEFAULT 0,
    ai_prompt TEXT,
    -- Future: ML content classification label (topic, sentiment, content_type)
    -- Written by a background labeling job, NULL until processed
    ai_labeled INTEGER NOT NULL DEFAULT 0,
    ai_label TEXT,
    -- e.g. 'promotional' | 'educational' | 'engagement' | 'testimonial' | 'announcement'

    -- User labels (FK → social_labels.id, JSON array)
    labels TEXT NOT NULL DEFAULT '[]',

    -- Security / posting path tracking
    scheduled_via TEXT NOT NULL DEFAULT 'byok',
    -- 'byok'     = user's own Zernio key
    -- 'platform' = BusinessKit platform Zernio key (capped at FREE_TIER_CAP/month)
    -- 'direct'   = posted directly to platform API (Mode C)
    -- 'n8n'      = dispatched via n8n webhook (Mode D)
    platform_schedule_count INTEGER NOT NULL DEFAULT 0,
    -- Posts sent via 'platform' key this calendar month
    platform_schedule_month TEXT,
    -- 'YYYY-MM' — checked to reset counter on new month

    -- Error state
    error TEXT,
    retry_count INTEGER NOT NULL DEFAULT 0,
    last_retry_at INTEGER,

    hidden INTEGER NOT NULL DEFAULT 0,
    -- P0-1: agent retries use INSERT OR IGNORE on this key to prevent duplicate posts
    idempotency_key TEXT,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_sp_profile          ON social_posts (profile_id, created_at DESC)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_sp_account          ON social_posts (account_id, created_at DESC)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_sp_platform         ON social_posts (profile_id, platform)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_sp_status           ON social_posts (profile_id, status)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_sp_scheduled        ON social_posts (status, scheduled_for ASC)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_sp_queued           ON social_posts (account_id, use_queue, status)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_sp_platform_post_id ON social_posts (platform_post_id)"#,
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_sp_platform_unique ON social_posts (platform, platform_post_id) WHERE platform_post_id IS NOT NULL"#,
    r#"CREATE INDEX IF NOT EXISTS idx_sp_zernio_post      ON social_posts (zernio_post_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_sp_zernio_account   ON social_posts (zernio_account_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_sp_group            ON social_posts (group_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_sp_source           ON social_posts (source_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_sp_approval         ON social_posts (profile_id, approval_status)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_sp_platform_cap     ON social_posts (profile_id, scheduled_via, platform_schedule_month)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_sp_published_at     ON social_posts (profile_id, published_at DESC)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_sp_ai_labeled       ON social_posts (profile_id, ai_labeled)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_posts_scheduled ON social_posts (profile_id, status, scheduled_for) WHERE status = 'scheduled'"#,
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_social_posts_idem ON social_posts (idempotency_key) WHERE idempotency_key IS NOT NULL"#,
    r#"CREATE TABLE IF NOT EXISTS social_post_analytics (
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL UNIQUE,   -- FK → social_posts.id
    profile_id TEXT NOT NULL,       -- denormalized for profile-level aggregation
    account_id TEXT NOT NULL,       -- denormalized for account-level aggregation
    platform TEXT NOT NULL,         -- denormalized for platform-level queries

    -- Engagement counters
    likes INTEGER NOT NULL DEFAULT 0,
    comments INTEGER NOT NULL DEFAULT 0,
    shares INTEGER NOT NULL DEFAULT 0,
    reposts INTEGER NOT NULL DEFAULT 0,  -- Twitter retweets / LinkedIn reshares
    impressions INTEGER NOT NULL DEFAULT 0,
    reach INTEGER NOT NULL DEFAULT 0,
    clicks INTEGER NOT NULL DEFAULT 0,   -- link clicks in post
    saves INTEGER NOT NULL DEFAULT 0,    -- Pinterest saves / Instagram saves
    views INTEGER NOT NULL DEFAULT 0,    -- YouTube/TikTok/Reels video views

    -- Video-specific (NULL for non-video)
    watch_time_seconds INTEGER,
    completion_rate_pct INTEGER,         -- basis points e.g. 6500 = 65.00%
    avg_view_duration_seconds INTEGER,

    -- Derived metric — computed by analytics sync job
    engagement_rate INTEGER NOT NULL DEFAULT 0,
    -- basis points: (likes + comments + shares + saves) / impressions * 10000

    -- Audience breakdown for THIS post (where did impressions come from)
    -- JSON objects, same format as social_accounts audience_* columns
    post_country_breakdown TEXT,
    post_city_breakdown TEXT,
    post_age_breakdown TEXT,
    post_gender_breakdown TEXT,
    post_device_breakdown TEXT,

    -- Raw analytics payload from last sync (cached for re-processing)
    raw_analytics TEXT,

    analytics_synced_at INTEGER,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_spa_post_id      ON social_post_analytics (post_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_spa_profile             ON social_post_analytics (profile_id, created_at DESC)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_spa_account             ON social_post_analytics (account_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_spa_platform            ON social_post_analytics (profile_id, platform)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_spa_sync                ON social_post_analytics (profile_id, analytics_synced_at ASC)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_spa_engagement          ON social_post_analytics (profile_id, engagement_rate DESC)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_spa_impressions         ON social_post_analytics (profile_id, impressions DESC)"#,
    r#"CREATE TABLE IF NOT EXISTS social_analytics (
    id TEXT PRIMARY KEY,
    profile_id TEXT NOT NULL,
    account_id TEXT NOT NULL UNIQUE, -- FK → social_accounts.id

    -- Mirrored from social_accounts (set by aggregator, not trigger)
    follower_count INTEGER NOT NULL DEFAULT 0,
    follower_change_7d INTEGER NOT NULL DEFAULT 0,
    follower_change_30d INTEGER NOT NULL DEFAULT 0,

    -- Post volume (trigger-updated for published/scheduled; aggregator for the rest)
    total_posts INTEGER NOT NULL DEFAULT 0,       -- TRIGGER: INSERT published
    total_scheduled INTEGER NOT NULL DEFAULT 0,   -- TRIGGER: INSERT scheduled
    total_published INTEGER NOT NULL DEFAULT 0,   -- TRIGGER: UPDATE → published
    total_failed INTEGER NOT NULL DEFAULT 0,      -- TRIGGER: UPDATE → failed

    -- Engagement aggregates (aggregator job)
    total_likes INTEGER NOT NULL DEFAULT 0,
    total_comments INTEGER NOT NULL DEFAULT 0,
    total_shares INTEGER NOT NULL DEFAULT 0,
    total_impressions INTEGER NOT NULL DEFAULT 0,
    total_reach INTEGER NOT NULL DEFAULT 0,
    total_clicks INTEGER NOT NULL DEFAULT 0,
    total_saves INTEGER NOT NULL DEFAULT 0,
    total_views INTEGER NOT NULL DEFAULT 0,
    avg_engagement_rate INTEGER NOT NULL DEFAULT 0, -- basis points

    -- Time series (aggregator job — int arrays, index 0 = oldest)
    posts_7d TEXT NOT NULL DEFAULT '[]',
    posts_30d TEXT NOT NULL DEFAULT '[]',
    posts_12m TEXT NOT NULL DEFAULT '[]',
    impressions_7d TEXT NOT NULL DEFAULT '[]',
    impressions_30d TEXT NOT NULL DEFAULT '[]',
    impressions_12m TEXT NOT NULL DEFAULT '[]',
    engagement_7d TEXT NOT NULL DEFAULT '[]',
    engagement_30d TEXT NOT NULL DEFAULT '[]',
    engagement_12m TEXT NOT NULL DEFAULT '[]',
    follower_7d TEXT NOT NULL DEFAULT '[]',
    follower_30d TEXT NOT NULL DEFAULT '[]',

    -- Breakdown analytics (aggregator job)
    top_posts TEXT NOT NULL DEFAULT '[]',
    best_time_breakdown TEXT NOT NULL DEFAULT '{}',
    content_type_breakdown TEXT NOT NULL DEFAULT '{}',
    -- {"image":42,"video":18,"text":7,"link":3}

    -- Raw Zernio analytics response cache (for re-processing without API call)
    zernio_analytics_raw TEXT,

    last_aggregated_at INTEGER,
    last_synced_at INTEGER,    -- last platform metrics sync (follower_count etc)
    created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_social_analytics_account ON social_analytics (account_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_analytics_profile        ON social_analytics (profile_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_analytics_sync           ON social_analytics (last_synced_at ASC)"#,
    r#"CREATE TABLE IF NOT EXISTS social_queue (
    id TEXT PRIMARY KEY,
    profile_id TEXT NOT NULL,
    account_id TEXT NOT NULL,
    zernio_slot_id TEXT UNIQUE,
    day_of_week INTEGER NOT NULL,
    -- 0=Sunday 1=Monday 2=Tuesday 3=Wednesday 4=Thursday 5=Friday 6=Saturday
    time_of_day TEXT NOT NULL,   -- HH:MM 24-hour e.g. '09:00'
    timezone TEXT NOT NULL DEFAULT 'UTC',
    is_active INTEGER NOT NULL DEFAULT 1,
    last_used_at INTEGER,
    next_scheduled_at INTEGER,   -- computed Unix timestamp of next slot occurrence
    -- P0-1: agent retries use INSERT OR IGNORE on this key to prevent duplicate queue slots
    idempotency_key TEXT,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_queue_profile  ON social_queue (profile_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_queue_account  ON social_queue (account_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_queue_next     ON social_queue (is_active, next_scheduled_at ASC)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_queue_schedule ON social_queue (account_id, day_of_week, time_of_day)"#,
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_social_queue_idem ON social_queue (idempotency_key) WHERE idempotency_key IS NOT NULL"#,
    r#"CREATE TABLE IF NOT EXISTS social_inbox (
    id TEXT PRIMARY KEY,
    profile_id TEXT NOT NULL,
    account_id TEXT NOT NULL,
    inbox_source TEXT NOT NULL DEFAULT 'zernio',
    -- 'zernio' | 'direct' | 'n8n' | 'manual'

    -- Zernio identifiers (NULL for direct/n8n)
    zernio_thread_id TEXT,
    zernio_message_id TEXT,

    -- Classification
    type TEXT NOT NULL,
    -- 'dm' | 'comment' | 'review'
    platform TEXT NOT NULL,

    -- Sender identity
    sender_platform_id TEXT,
    sender_username TEXT,
    sender_display_name TEXT,
    sender_avatar_url TEXT,
    sender_profile_url TEXT,
    sender_follower_count INTEGER,

    -- ★ CRM bridge — cross-platform sync point
    crm_contact_id TEXT,
    -- FK → crm_contacts.id (NULL if not yet linked)

    -- Linked post context (for comments)
    post_id TEXT,                -- FK → social_posts.id (if comment on our post)
    platform_post_id TEXT,       -- platform-native post ID (indexed for inbox linking)

    -- Content
    content TEXT,
    media_urls TEXT NOT NULL DEFAULT '[]',

    -- Review fields
    rating INTEGER,
    review_title TEXT,

    -- State
    status TEXT NOT NULL DEFAULT 'unread',
    -- 'unread' | 'read' | 'replied' | 'archived' | 'spam'
    is_starred INTEGER NOT NULL DEFAULT 0,
    is_pinned INTEGER NOT NULL DEFAULT 0,
    sentiment TEXT,
    -- 'positive' | 'neutral' | 'negative' (AI-derived, set by agent)

    -- User labels
    labels TEXT NOT NULL DEFAULT '[]',

    -- Reply tracking
    reply_content TEXT,
    replied_at INTEGER,
    replied_by TEXT,             -- 'agent' | 'user'

    -- DM thread history
    thread_messages TEXT NOT NULL DEFAULT '[]',

    -- Agent processing state
    agent_draft TEXT,
    agent_sentiment TEXT,
    agent_suggested_action TEXT,
    -- 'reply' | 'archive' | 'escalate' | 'add_to_crm' | 'ignore'
    agent_processed INTEGER NOT NULL DEFAULT 0,
    approval_status TEXT NOT NULL DEFAULT 'auto_sent',
    -- 'pending' | 'approved' | 'rejected' | 'auto_sent'

    -- ── Auto-reply tracking ───────────────────────────────────────────────────
    -- Was this item auto-replied by an automation (dm_keyword_reply / comment_keyword_dm)?
    auto_reply_sent INTEGER NOT NULL DEFAULT 0,
    auto_reply_automation_id TEXT,        -- FK → social_automations.id
    auto_reply_sent_at INTEGER,

    -- ── Conversation threading ────────────────────────────────────────────────
    -- Stable ID for the ongoing relationship with this sender on this platform.
    -- All messages with same sender+platform share one conversation_id.
    -- Links to crm_contacts — one conversation per contact per platform.
    -- Required for rendering a proper chat thread view.
    conversation_id TEXT,

    -- ── Assignment / snooze ───────────────────────────────────────────────────
    assigned_to TEXT,      -- 'agent' | 'user' | team_member_id
    assigned_at INTEGER,
    snoozed_until INTEGER, -- snooze thread, reappear at this Unix timestamp

    -- ── Read receipt ─────────────────────────────────────────────────────────
    read_at INTEGER,       -- when this item was opened/read

    -- ── Email columns ─────────────────────────────────────────────────────────
    -- Used when type = 'email' (Gmail thread via connections table)
    email_message_id TEXT, -- Gmail message ID
    email_thread_id TEXT,  -- Gmail thread ID
    email_subject TEXT,    -- email subject line
    email_from TEXT,       -- sender email address
    email_to TEXT,         -- recipient email address

    received_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_inbox_profile       ON social_inbox (profile_id, received_at DESC)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_inbox_account       ON social_inbox (account_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_inbox_status        ON social_inbox (profile_id, status)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_inbox_type          ON social_inbox (profile_id, type)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_inbox_platform      ON social_inbox (profile_id, platform)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_inbox_crm           ON social_inbox (crm_contact_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_inbox_thread        ON social_inbox (zernio_thread_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_inbox_sender        ON social_inbox (profile_id, sender_platform_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_inbox_platform_post ON social_inbox (platform_post_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_inbox_unread        ON social_inbox (profile_id, status, received_at DESC)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_inbox_approval      ON social_inbox (profile_id, approval_status)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_inbox_conversation  ON social_inbox (conversation_id, received_at ASC)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_inbox_assigned      ON social_inbox (profile_id, assigned_to)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_inbox_snoozed       ON social_inbox (profile_id, snoozed_until) WHERE snoozed_until IS NOT NULL"#,
    r#"CREATE TABLE IF NOT EXISTS social_labels (
    id TEXT PRIMARY KEY,
    profile_id TEXT NOT NULL,
    name TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT '#6366f1',
    icon TEXT,
    usage_count INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_social_labels_profile    ON social_labels (profile_id)"#,
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_social_labels_name ON social_labels (profile_id, name)"#,
    r#","#,
    r#","#,
    r#","#,
    r#","#,
    r#","#,
    r#","#,
    r#","#,
    r#","#,
    r#",

  // ── social_sequence_step_analytics ───────────────────────────────────────────
  // Per-step funnel metrics for DM sequences.
  // Enables ManyChat-style open rate / reply rate / branch analytics per step.
  //
  // Update pattern:
  //   upsertStepAnalytics() in social-service.ts does INSERT + ON CONFLICT DO UPDATE
  //   with atomic increments (sql"#,
    r#") — safe under concurrent webhook writes.
  //
  // condition_true_count  = contacts that took the TRUE branch at a conditional step
  // condition_false_count = contacts that took the FALSE branch
  // skipped_count         = step was skipped (condition type = non-linear, condition not evaluated)"#,
    r#","#,
    r#","#,
    r#"DROP TRIGGER IF EXISTS trg_social_post_published_insert"#,
    r#"DROP TRIGGER IF EXISTS trg_social_post_scheduled_insert"#,
    r#"DROP TRIGGER IF EXISTS trg_social_post_status_published"#,
    r#"DROP TRIGGER IF EXISTS trg_social_post_status_failed"#,
    r#"DROP TRIGGER IF EXISTS trg_social_post_analytics_insert"#,
    r#"DROP TRIGGER IF EXISTS trg_social_post_group_count"#,
    r#"CREATE TRIGGER IF NOT EXISTS trg_social_post_published_insert
   AFTER INSERT ON social_posts
   WHEN NEW.status = 'published'
   BEGIN
     INSERT INTO social_analytics (id, profile_id, account_id, total_posts, total_published)
     VALUES (hex(randomblob(16)), NEW.profile_id, NEW.account_id, 1, 1)
     ON CONFLICT(account_id) DO UPDATE SET
       total_posts     = total_posts + 1,
       total_published = total_published + 1,
       updated_at      = strftime('%s','now');
   END"#,
    r#"CREATE TRIGGER IF NOT EXISTS trg_social_post_scheduled_insert
   AFTER INSERT ON social_posts
   WHEN NEW.status = 'scheduled'
   BEGIN
     INSERT INTO social_analytics (id, profile_id, account_id, total_posts, total_scheduled)
     VALUES (hex(randomblob(16)), NEW.profile_id, NEW.account_id, 1, 1)
     ON CONFLICT(account_id) DO UPDATE SET
       total_posts     = total_posts + 1,
       total_scheduled = total_scheduled + 1,
       updated_at      = strftime('%s','now');
   END"#,
    r#"CREATE TRIGGER IF NOT EXISTS trg_social_post_status_published
   AFTER UPDATE OF status ON social_posts
   WHEN NEW.status = 'published'
     AND OLD.status != 'published'
   BEGIN
     UPDATE social_analytics SET
       total_published  = total_published + 1,
       total_scheduled  = MAX(0, total_scheduled - CASE
                               WHEN OLD.status IN ('scheduled','queued','publishing','draft') THEN 1
                               ELSE 0 END),
       updated_at       = strftime('%s','now')
     WHERE account_id = NEW.account_id;
   END"#,
    r#"CREATE TRIGGER IF NOT EXISTS trg_social_post_status_failed
   AFTER UPDATE OF status ON social_posts
   WHEN NEW.status = 'failed'
     AND OLD.status != 'failed'
   BEGIN
     UPDATE social_analytics SET
       total_failed    = total_failed + 1,
       total_scheduled = MAX(0, total_scheduled - CASE
                              WHEN OLD.status IN ('scheduled','queued','publishing','draft') THEN 1
                              ELSE 0 END),
       updated_at      = strftime('%s','now')
     WHERE account_id = NEW.account_id;
   END"#,
    r#"CREATE TRIGGER IF NOT EXISTS trg_social_post_analytics_insert
   AFTER INSERT ON social_posts
   BEGIN
     INSERT OR IGNORE INTO social_post_analytics
       (id, post_id, profile_id, account_id, platform)
     VALUES
       (hex(randomblob(16)), NEW.id, NEW.profile_id, NEW.account_id, NEW.platform);
   END"#,
    r#"CREATE TRIGGER IF NOT EXISTS trg_social_post_group_count
   AFTER INSERT ON social_posts
   WHEN NEW.group_id IS NOT NULL
   BEGIN
     UPDATE social_post_groups SET
       platform_count = platform_count + 1
     WHERE id = NEW.group_id;
   END"#
];

pub const MIGRATIONS_SQL: &[Migration] = &[

];
