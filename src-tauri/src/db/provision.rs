// src-tauri/src/db/provision.rs
// Mirror of src/lib/provision.ts → provisionUserDatabase()
// Runs all CREATE TABLE IF NOT EXISTS + indices idempotently on every app launch.
// Pulls SQL strings from the domain lib files (same order as provision.ts).

use anyhow::Result;
use super::user::UserDb;

/// Run all schema SQL against the user's Turso DB.
/// Safe to call multiple times — all statements are CREATE IF NOT EXISTS.
pub async fn provision_user_database(db: &UserDb) -> Result<()> {
    log::info!("Provisioning UserDB schema...");
    let conn = db.conn()?;

    let core_schema = SCHEMA_SQL.to_vec();
    let all_schema_sql = [
        core_schema.as_slice(),
        crate::db::schema::ads::SCHEMA_SQL,
        crate::db::schema::affiliate::SCHEMA_SQL,
        crate::db::schema::agents::SCHEMA_SQL,
        crate::db::schema::community::SCHEMA_SQL,
        crate::db::schema::content::SCHEMA_SQL,
        crate::db::schema::crm::SCHEMA_SQL,
        crate::db::schema::email::SCHEMA_SQL,
        crate::db::schema::feedback::SCHEMA_SQL,
        crate::db::schema::forms::SCHEMA_SQL,
        crate::db::schema::gsc::SCHEMA_SQL,
        crate::db::schema::jobs::SCHEMA_SQL,
        crate::db::schema::review::SCHEMA_SQL,
        crate::db::schema::social::SCHEMA_SQL,
        crate::db::schema::chat_agent::SCHEMA_SQL,
        crate::db::schema::voice_calls::SCHEMA_SQL,
        crate::db::schema::community_triggers::SCHEMA_SQL,
        crate::db::schema::product_triggers::SCHEMA_SQL,
    ].concat();

    // Execute each statement individually (libsql HTTP mode doesn't support multi-statement)
    for (i, sql) in all_schema_sql.iter().enumerate() {
        if let Err(e) = conn.execute(*sql, libsql::params![]).await {
            log::warn!("Schema statement {} failed (may be safe to ignore): {}", i, e);
            // Don't abort — idempotent migration; some may fail if already applied
        }
    }

    log::info!("UserDB core provisioning complete ({} statements)", all_schema_sql.len());
    
    // ── Migrations runner ────────────────────────────────────────────────────────
    
    let core_migrations = vec![
        crate::db::schema::Migration { id: "settings_language_p220", table: "settings", sql: "ALTER TABLE settings ADD COLUMN language TEXT" }
    ];
    let all_migrations = [
        core_migrations.as_slice(),
        crate::db::schema::ads::MIGRATIONS_SQL,
        crate::db::schema::affiliate::MIGRATIONS_SQL,
        crate::db::schema::agents::MIGRATIONS_SQL,
        crate::db::schema::community::MIGRATIONS_SQL,
        crate::db::schema::content::MIGRATIONS_SQL,
        crate::db::schema::crm::MIGRATIONS_SQL,
        crate::db::schema::email::MIGRATIONS_SQL,
        crate::db::schema::feedback::MIGRATIONS_SQL,
        crate::db::schema::forms::MIGRATIONS_SQL,
        crate::db::schema::gsc::MIGRATIONS_SQL,
        crate::db::schema::jobs::MIGRATIONS_SQL,
        crate::db::schema::review::MIGRATIONS_SQL,
        crate::db::schema::social::MIGRATIONS_SQL,
        crate::db::schema::chat_agent::MIGRATIONS_SQL,
        crate::db::schema::voice_calls::MIGRATIONS_SQL,
        crate::db::schema::community_triggers::MIGRATIONS_SQL,
        crate::db::schema::product_triggers::MIGRATIONS_SQL,
    ].concat();

    conn.execute(
        "CREATE TABLE IF NOT EXISTS _schema_migrations (
            id         TEXT PRIMARY KEY,
            applied_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
        )", 
        libsql::params![],
    ).await?;

    let mut applied_ids = std::collections::HashSet::new();
    if let Ok(mut rows) = conn.query("SELECT id FROM _schema_migrations", libsql::params![]).await {
        while let Ok(Some(row)) = rows.next().await {
            if let Ok(id) = row.get::<String>(0) {
                applied_ids.insert(id);
            }
        }
    }

    let mut pending = Vec::new();
    for m in &all_migrations {
        if !applied_ids.contains(m.id) {
            pending.push(*m);
        }
    }

    if !pending.is_empty() {
        let is_bootstrap = applied_ids.is_empty() || pending.len() > 20;
        
        for m in pending {
            if !is_bootstrap {
                if let Err(e) = conn.execute(m.sql, libsql::params![]).await {
                    log::warn!("Migration {} failed: {}", m.id, e);
                    continue; // Skip marking as applied if the SQL failed
                }
            }
            let _ = conn.execute(
                "INSERT OR IGNORE INTO _schema_migrations (id) VALUES (?)", 
                libsql::params![m.id],
            ).await;
        }
    }

    Ok(())
}

// ── All CREATE TABLE / INDEX / TRIGGER SQL ────────────────────────────────────
// Matches provision.ts SCHEMA_SQL array exactly.

const SCHEMA_SQL: &[&str] = &[

    // _schema_migrations
    r#"CREATE TABLE IF NOT EXISTS _schema_migrations (
        id          TEXT PRIMARY KEY,
        applied_at  INTEGER NOT NULL DEFAULT (strftime('%s','now')),
        duration_ms INTEGER,
        error       TEXT
    )"#, 

    // users
    r#"CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        workos_id TEXT UNIQUE,
        email TEXT NOT NULL UNIQUE,
        first_name TEXT,
        last_name TEXT,
        username TEXT UNIQUE,
        bio TEXT,
        location TEXT,
        website TEXT,
        social_links TEXT NOT NULL DEFAULT '[]',
        profile_picture_url TEXT,
        created_at INTEGER DEFAULT (strftime('%s','now')),
        updated_at INTEGER DEFAULT (strftime('%s','now')),
        last_login INTEGER,
        is_active INTEGER DEFAULT 1
    )"#, 

    // credentials
    r#"CREATE TABLE IF NOT EXISTS credentials (
        id TEXT PRIMARY KEY,
        profile_id TEXT,
        ses_access_key TEXT,
        ses_secret_key TEXT,
        ses_region TEXT,
        ses_from_email TEXT,
        openai_api_key TEXT,
        anthropic_api_key TEXT,
        resend_api_key TEXT,
        n8n_webhook_url TEXT,
        created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
        updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    )"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_credentials_profile ON credentials (profile_id)"#, 

    // settings
    r#"CREATE TABLE IF NOT EXISTS settings (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        site_title TEXT,
        tagline TEXT,
        site_description TEXT,
        logo_url TEXT,
        favicon TEXT,
        og_title TEXT,
        og_description TEXT,
        og_image TEXT,
        canonical_url TEXT,
        robots TEXT DEFAULT 'index,follow',
        google_tag_manager_id TEXT,
        ga_tracking_id TEXT,
        google_site_verification TEXT,
        timezone TEXT,
        location TEXT,
        industry TEXT,
        theme TEXT NOT NULL DEFAULT '{}',
        working_hours TEXT DEFAULT '{}',
        crm_auto_approve INTEGER NOT NULL DEFAULT 0,
        pipeline_stages TEXT DEFAULT '[\"new\",\"contacted\",\"proposal\",\"negotiation\",\"won\",\"lost\"]',
        invoice_sequence INTEGER NOT NULL DEFAULT 0,
        proposal_sequence INTEGER NOT NULL DEFAULT 0,
        language TEXT,
        created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
        updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    )"#, 
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_settings_profile ON settings (profile_id)"#, 

    // categories
    r#"CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        slug TEXT NOT NULL UNIQUE,
        description TEXT,
        created_at INTEGER DEFAULT (strftime('%s','now')),
        order_index INTEGER DEFAULT 0
    )"#, 

    // profiles
    r#"CREATE TABLE IF NOT EXISTS profiles (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        slug TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        bio TEXT,
        navigation_menu TEXT DEFAULT '[]',
        footer_menu TEXT NOT NULL DEFAULT '[]',
        created_at INTEGER DEFAULT (strftime('%s','now')),
        updated_at INTEGER DEFAULT (strftime('%s','now')),
        enabled_categories TEXT DEFAULT '[\"links\", \"startups\"]',
        home_visibility TEXT DEFAULT '{}',
        category_visibility TEXT DEFAULT '{}',
        avatar_url TEXT,
        home_page TEXT,
        about TEXT,
        profile_theme TEXT DEFAULT '{}',
        collect_emails TEXT NOT NULL DEFAULT '{}',
        collect_emails_enabled INTEGER NOT NULL DEFAULT 1,
        social_links TEXT NOT NULL DEFAULT '[]',
        about_visibility TEXT NOT NULL DEFAULT '{}',
        landing_visibility TEXT NOT NULL DEFAULT '{}',
        cover_images TEXT NOT NULL DEFAULT '[]',
        info_visibility TEXT NOT NULL DEFAULT '{}',
        chat_agent_enabled INTEGER NOT NULL DEFAULT 0,
        chat_agent_model TEXT NOT NULL DEFAULT 'google/gemini-3.1-flash-lite-preview',
        chat_agent_greeting TEXT,
        chat_agent_personality TEXT,
        chat_agent_accent_color TEXT NOT NULL DEFAULT '#6366f1',
        voice_agent_enabled INTEGER NOT NULL DEFAULT 0,
        voice_agent_show_circle INTEGER NOT NULL DEFAULT 1,
        voice_agent_personality TEXT,
        support_email TEXT,
        from_email TEXT,
        chat_widget_tab TEXT NOT NULL DEFAULT '[]',
        page_visibility TEXT NOT NULL DEFAULT '{}',
        type TEXT,
        niche TEXT,
        minimum_age INTEGER NOT NULL DEFAULT 0,
        resume TEXT,
        is_primary INTEGER NOT NULL DEFAULT 0,
        welcome_video_url TEXT,
        avatar_agent_enabled INTEGER NOT NULL DEFAULT 0,
        avatar_agent_show_circle INTEGER NOT NULL DEFAULT 0,
        avatar_agent_personality TEXT,
        form_id TEXT,
        is_hiring INTEGER NOT NULL DEFAULT 0
    )"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_profiles_user_id ON profiles (user_id)"#, 

    // links
    r#"CREATE TABLE IF NOT EXISTS links (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        media_id TEXT,
        category_id TEXT NOT NULL,
        title TEXT NOT NULL,
        url TEXT NOT NULL,
        description TEXT,
        image_url TEXT,
        order_index INTEGER DEFAULT 0,
        is_active INTEGER DEFAULT 1,
        created_at INTEGER DEFAULT (strftime('%s','now')),
        updated_at INTEGER DEFAULT (strftime('%s','now')),
        keywords TEXT DEFAULT '',
        hidden_from_profile INTEGER DEFAULT 0,
        sale_price TEXT,
        price TEXT,
        button_text TEXT,
        location TEXT,
        date TEXT,
        collection_name TEXT,
        video_url TEXT,
        logo_url TEXT,
        post_url TEXT,
        platform_name TEXT,
        collection_id TEXT,
        slug TEXT UNIQUE,
        in_app INTEGER NOT NULL DEFAULT 0,
        geo_redirect TEXT NOT NULL DEFAULT '{}'
    )"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_links_profile_id ON links (profile_id)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_links_category_id ON links (category_id)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_links_collection_id ON links (collection_id)"#, 

    // link_analytics
    r#"CREATE TABLE IF NOT EXISTS link_analytics (
        id TEXT PRIMARY KEY,
        link_id TEXT NOT NULL UNIQUE,
        profile_id TEXT NOT NULL,
        total_clicks INTEGER DEFAULT 0,
        device_clicks TEXT DEFAULT '{}',
        os_clicks TEXT DEFAULT '{}',
        browser_clicks TEXT DEFAULT '{}',
        country_clicks TEXT DEFAULT '{}',
        city_clicks TEXT DEFAULT '{}',
        referrer_clicks TEXT DEFAULT '{}',
        last_clicked INTEGER,
        created_at INTEGER DEFAULT (strftime('%s','now')),
        updated_at INTEGER DEFAULT (strftime('%s','now'))
    )"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_link_analytics_link_id ON link_analytics (link_id)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_link_analytics_profile_id ON link_analytics (profile_id)"#, 

    // clicks_analytics
    r#"CREATE TABLE IF NOT EXISTS clicks_analytics (
        id TEXT PRIMARY KEY,
        link_id TEXT NOT NULL,
        profile_id TEXT NOT NULL,
        clicked_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
        device TEXT,
        os TEXT,
        browser TEXT,
        country TEXT,
        city TEXT,
        referrer TEXT,
        ip_hash TEXT
    )"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_clicks_analytics_link_id ON clicks_analytics (link_id)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_clicks_analytics_profile_id ON clicks_analytics (profile_id)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_clicks_analytics_clicked_at ON clicks_analytics (clicked_at)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_clicks_profile_time ON clicks_analytics (profile_id, clicked_at)"#, 

    // collections
    r#"CREATE TABLE IF NOT EXISTS collections (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        name TEXT NOT NULL,
        slug TEXT NOT NULL,
        description TEXT,
        type TEXT NOT NULL DEFAULT 'links',
        category_id TEXT,
        cover_image TEXT,
        is_active INTEGER NOT NULL DEFAULT 1,
        order_index INTEGER DEFAULT 0,
        created_at INTEGER DEFAULT (strftime('%s','now')),
        updated_at INTEGER DEFAULT (strftime('%s','now'))
    )"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_collections_profile_id ON collections (profile_id)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_collections_profile_type ON collections (profile_id, type)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_collections_profile_slug ON collections (profile_id, slug)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_collections_category_id ON collections (category_id)"#, 

    // products
    r#"CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        user_id TEXT,
        category_id TEXT,
        collection_id TEXT,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        slug TEXT UNIQUE,
        description TEXT,
        content TEXT,
        price TEXT,
        sale_price TEXT,
        currency TEXT DEFAULT 'USD',
        image_url TEXT,
        gallery_images TEXT DEFAULT '[]',
        video_url TEXT,
        preview_url TEXT,
        download_url TEXT,
        external_url TEXT,
        button_text TEXT,
        is_active INTEGER NOT NULL DEFAULT 1,
        is_featured INTEGER NOT NULL DEFAULT 0,
        order_index INTEGER DEFAULT 0,
        date TEXT,
        duration TEXT,
        location TEXT,
        capacity INTEGER,
        tags TEXT DEFAULT '[]',
        meta_title TEXT,
        meta_description TEXT,
        embed_code TEXT,
        cta_clicks INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER DEFAULT (strftime('%s','now')),
        updated_at INTEGER DEFAULT (strftime('%s','now'))
    )"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_products_profile ON products (profile_id)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_products_user ON products (user_id)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_products_type ON products (type)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_products_category ON products (category_id)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_products_collection_id ON products (collection_id)"#, 

    // subscribers
    r#"CREATE TABLE IF NOT EXISTS subscribers (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        email TEXT NOT NULL,
        name TEXT,
        source TEXT,
        tags TEXT DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'active',
        created_at INTEGER DEFAULT (strftime('%s','now')),
        updated_at INTEGER DEFAULT (strftime('%s','now'))
    )"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_subscribers_profile ON subscribers (profile_id)"#, 
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_subscribers_email_profile ON subscribers (profile_id, email)"#, 

    // purchases
    r#"CREATE TABLE IF NOT EXISTS purchases (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        buyer_email TEXT NOT NULL,
        buyer_name TEXT,
        amount TEXT,
        currency TEXT DEFAULT 'USD',
        status TEXT NOT NULL DEFAULT 'pending',
        payment_provider TEXT,
        payment_id TEXT,
        created_at INTEGER DEFAULT (strftime('%s','now')),
        updated_at INTEGER DEFAULT (strftime('%s','now'))
    )"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_purchases_profile ON purchases (profile_id)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_purchases_product ON purchases (product_id)"#, 

    // sessions
    r#"CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        profile_id TEXT,
        token TEXT NOT NULL UNIQUE,
        expires_at INTEGER NOT NULL,
        created_at INTEGER DEFAULT (strftime('%s','now'))
    )"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions (token)"#, 

    // profile_analytics
    r#"CREATE TABLE IF NOT EXISTS profile_analytics (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL UNIQUE,
        total_views INTEGER DEFAULT 0,
        unique_visitors INTEGER DEFAULT 0,
        total_clicks INTEGER DEFAULT 0,
        device_views TEXT DEFAULT '{}',
        os_views TEXT DEFAULT '{}',
        browser_views TEXT DEFAULT '{}',
        country_views TEXT DEFAULT '{}',
        city_views TEXT DEFAULT '{}',
        referrer_views TEXT DEFAULT '{}',
        last_visited INTEGER,
        created_at INTEGER DEFAULT (strftime('%s','now')),
        updated_at INTEGER DEFAULT (strftime('%s','now'))
    )"#, 

    // visits_analytics
    r#"CREATE TABLE IF NOT EXISTS visits_analytics (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        visited_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
        device TEXT,
        os TEXT,
        browser TEXT,
        country TEXT,
        city TEXT,
        referrer TEXT,
        ip_hash TEXT,
        entity_type TEXT,
        entity_id TEXT,
        cms_id TEXT,
        duration_seconds INTEGER
    )"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_visits_analytics_profile ON visits_analytics (profile_id, visited_at DESC)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_visits_analytics_cms ON visits_analytics (profile_id, cms_id)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_visits_analytics_entity ON visits_analytics (profile_id, entity_type, entity_id)"#, 

    // ── CRM ──────────────────────────────────────────────────────────────────

    r#"CREATE TABLE IF NOT EXISTS crm_contacts (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        user_id TEXT,
        first_name TEXT NOT NULL,
        last_name TEXT,
        email TEXT,
        phone TEXT,
        avatar_url TEXT,
        company TEXT,
        job_title TEXT,
        website TEXT,
        contact_type TEXT DEFAULT 'professional',
        city TEXT,
        country TEXT,
        timezone TEXT,
        platform TEXT,
        platform_username TEXT,
        platform_url TEXT,
        social_links TEXT NOT NULL DEFAULT '[]',
        bio TEXT,
        recent_post TEXT,
        recent_post_url TEXT,
        recent_post_at INTEGER,
        pain_point TEXT,
        audience_size INTEGER,
        company_size TEXT,
        industry TEXT,
        business_model TEXT,
        estimated_revenue TEXT,
        lead_score INTEGER NOT NULL DEFAULT 0,
        lead_score_reason TEXT,
        icp_match TEXT NOT NULL DEFAULT 'unknown',
        urgency TEXT NOT NULL DEFAULT 'unknown',
        buying_intent TEXT NOT NULL DEFAULT 'unknown',
        outreach_status TEXT NOT NULL DEFAULT 'new',
        outreach_attempts INTEGER NOT NULL DEFAULT 0,
        next_follow_up_at INTEGER,
        follow_up_count INTEGER NOT NULL DEFAULT 0,
        next_action TEXT,
        suggested_dm TEXT,
        dm_sent INTEGER NOT NULL DEFAULT 0,
        dm_sent_at INTEGER,
        conversation_thread TEXT NOT NULL DEFAULT '[]',
        last_reply_at INTEGER,
        last_reply_channel TEXT,
        reply_sentiment TEXT,
        email_subject TEXT,
        email_draft TEXT,
        email_sent INTEGER NOT NULL DEFAULT 0,
        email_sent_at INTEGER,
        status TEXT NOT NULL DEFAULT 'lead',
        source TEXT,
        source_id TEXT,
        tags TEXT NOT NULL DEFAULT '[]',
        custom_fields TEXT NOT NULL DEFAULT '{}',
        notes TEXT,
        message TEXT,
        groups TEXT NOT NULL DEFAULT '[]',
        device TEXT,
        os TEXT,
        browser TEXT,
        referrer TEXT,
        utm_source TEXT,
        utm_medium TEXT,
        utm_campaign TEXT,
        utm_term TEXT,
        utm_content TEXT,
        campaign_id TEXT,
        total_spent_cents INTEGER NOT NULL DEFAULT 0,
        total_purchases INTEGER NOT NULL DEFAULT 0,
        last_purchase_at INTEGER,
        subscription_status TEXT,
        subscription_plan TEXT,
        subscription_value_cents INTEGER DEFAULT 0,
        subscription_renewal_at INTEGER,
        mrr_cents INTEGER DEFAULT 0,
        last_contacted_at INTEGER,
        last_activity_at INTEGER,
        unread_count INTEGER NOT NULL DEFAULT 0,
        agent_status TEXT NOT NULL DEFAULT 'pending',
        agent_version TEXT,
        agent_confidence INTEGER,
        agent_error TEXT,
        agent_retry_count INTEGER NOT NULL DEFAULT 0,
        agent_last_run_at INTEGER,
        agent_next_run_at INTEGER,
        agent_context TEXT NOT NULL DEFAULT '{}',
        agent_instructions TEXT,
        agent_paused INTEGER NOT NULL DEFAULT 0,
        agent_paused_until INTEGER,
        auto_approve INTEGER NOT NULL DEFAULT 0,
        last_signal TEXT,
        last_signal_at INTEGER,
        signal_data TEXT NOT NULL DEFAULT '{}',
        enriched_at INTEGER,
        enrichment_source TEXT,
        is_duplicate INTEGER NOT NULL DEFAULT 0,
        duplicate_of TEXT,
        archived INTEGER NOT NULL DEFAULT 0,
        disqualified INTEGER NOT NULL DEFAULT 0,
        disqualified_reason TEXT,
        merged_into TEXT,
        merged_at INTEGER,
        created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
        updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    )"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_contacts_profile   ON crm_contacts (profile_id, created_at DESC)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_contacts_email     ON crm_contacts (profile_id, email)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_contacts_status    ON crm_contacts (profile_id, status)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_contacts_outreach  ON crm_contacts (profile_id, outreach_status)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_contacts_score     ON crm_contacts (profile_id, lead_score DESC)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_contacts_agent     ON crm_contacts (profile_id, agent_status)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_contacts_followup  ON crm_contacts (profile_id, next_follow_up_at ASC)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_contacts_activity  ON crm_contacts (profile_id, last_activity_at DESC)"#, 
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_crm_contacts_email_unique ON crm_contacts (profile_id, email) WHERE email IS NOT NULL"#, 

    r#"CREATE TABLE IF NOT EXISTS crm_deals (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        contact_id TEXT NOT NULL,
        title TEXT NOT NULL,
        value_cents INTEGER NOT NULL DEFAULT 0,
        currency TEXT NOT NULL DEFAULT 'usd',
        stage TEXT NOT NULL DEFAULT 'new',
        probability INTEGER NOT NULL DEFAULT 0,
        expected_close_at INTEGER,
        closed_at INTEGER,
        lost_reason TEXT,
        notes TEXT,
        product_id TEXT,
        line_items TEXT DEFAULT '[]',
        created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
        updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    )"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_deals_profile ON crm_deals (profile_id, created_at DESC)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_deals_contact ON crm_deals (contact_id)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_deals_stage   ON crm_deals (profile_id, stage)"#, 

    r#"CREATE TABLE IF NOT EXISTS crm_activities (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        contact_id TEXT NOT NULL,
        deal_id TEXT,
        type TEXT NOT NULL,
        direction TEXT NOT NULL DEFAULT 'outbound',
        sender TEXT NOT NULL DEFAULT 'agent',
        subject TEXT,
        body TEXT,
        outcome TEXT,
        metadata TEXT NOT NULL DEFAULT '{}',
        searchable_context TEXT,
        approval_status TEXT DEFAULT 'auto_sent',
        approval_requested_at INTEGER,
        approved_at INTEGER,
        read_at INTEGER,
        ai_summary TEXT,
        occurred_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
        created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
        idempotency_key TEXT
    )"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_activities_contact  ON crm_activities (contact_id, occurred_at DESC)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_activities_profile  ON crm_activities (profile_id, occurred_at DESC)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_activities_deal     ON crm_activities (deal_id)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_activities_type     ON crm_activities (profile_id, type)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_activities_approval ON crm_activities (profile_id, approval_status)"#, 
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_crm_activities_idem ON crm_activities (idempotency_key) WHERE idempotency_key IS NOT NULL"#, 

    r#"CREATE TABLE IF NOT EXISTS crm_tasks (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        contact_id TEXT,
        deal_id TEXT,
        title TEXT NOT NULL,
        description TEXT,
        due_at INTEGER,
        priority TEXT NOT NULL DEFAULT 'medium',
        status TEXT NOT NULL DEFAULT 'open',
        completed_at INTEGER,
        idempotency_key TEXT,
        created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
        updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    )"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_tasks_profile ON crm_tasks (profile_id, due_at ASC)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_tasks_contact ON crm_tasks (contact_id)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_tasks_status  ON crm_tasks (profile_id, status)"#, 
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_crm_tasks_idem ON crm_tasks (idempotency_key) WHERE idempotency_key IS NOT NULL"#, 

    r#"CREATE TABLE IF NOT EXISTS crm_notes (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        contact_id TEXT NOT NULL,
        deal_id TEXT,
        body TEXT NOT NULL,
        pinned INTEGER NOT NULL DEFAULT 0,
        idempotency_key TEXT,
        created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
        updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    )"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_notes_contact ON crm_notes (contact_id, created_at DESC)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_notes_profile ON crm_notes (profile_id)"#, 
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_crm_notes_idem ON crm_notes (idempotency_key) WHERE idempotency_key IS NOT NULL"#, 

    r#"CREATE TABLE IF NOT EXISTS crm_groups (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        name TEXT NOT NULL,
        icon TEXT,
        color TEXT,
        contact_count INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    )"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_groups_profile ON crm_groups (profile_id)"#, 
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_crm_groups_name ON crm_groups (profile_id, name)"#, 

    r#"CREATE TABLE IF NOT EXISTS crm_contact_groups (
        contact_id TEXT NOT NULL,
        group_id   TEXT NOT NULL,
        added_at   INTEGER NOT NULL DEFAULT (strftime('%s','now')),
        PRIMARY KEY (contact_id, group_id)
    )"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_ccg_group   ON crm_contact_groups(group_id)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_ccg_contact ON crm_contact_groups(contact_id)"#, 

    r#"CREATE TABLE IF NOT EXISTS crm_templates (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        subject TEXT,
        body TEXT NOT NULL,
        platform TEXT,
        tags TEXT NOT NULL DEFAULT '[]',
        use_count INTEGER NOT NULL DEFAULT 0,
        reply_rate_pct INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
        updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    )"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_templates_profile ON crm_templates (profile_id)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_crm_templates_type    ON crm_templates (profile_id, type)"#, 

    // ── Phase 4: Subscribers + Email Tracking ────────────────────────────────
    r#"CREATE TABLE IF NOT EXISTS subscribers (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        email TEXT NOT NULL,
        name TEXT,
        phone TEXT,
        referrer_domain TEXT,
        timezone TEXT,
        browser_name TEXT,
        os_name TEXT,
        device_type TEXT,
        ip_address TEXT,
        country TEXT,
        city TEXT,
        is_blocked INT DEFAULT 0,
        is_unsubscribed INT DEFAULT 0,
        blocked_at INTEGER,
        unsubscribed_at INTEGER,
        block_reason TEXT,
        topics TEXT DEFAULT '[]',
        signup_timestamp INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    )"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_subscribers_profile_id ON subscribers (profile_id)"#, 
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_subscribers_email_profile ON subscribers (profile_id, email)"#, 
    r#"CREATE INDEX IF NOT EXISTS idx_subscribers_active ON subscribers (is_blocked, is_unsubscribed)"#, 

    r#"CREATE TABLE IF NOT EXISTS newsletter_topics (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        name TEXT NOT NULL,
        slug TEXT NOT NULL,
        description TEXT,
        is_active INTEGER DEFAULT 1,
        created_at INTEGER DEFAULT (strftime('%s','now'))
    )"#, 
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_newsletter_topics_profile_slug ON newsletter_topics (profile_id, slug)"#
];
