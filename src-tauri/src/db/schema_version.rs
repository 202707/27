// src-tauri/src/db/schema_version.rs

pub const SCHEMA_VERSION: &str = "2026-08-13b";

pub const CORE_MIGRATIONS: &[crate::db::schema::Migration] = &[
    crate::db::schema::Migration {
        id: "settings_language_p220",
        table: "settings",
        sql: "ALTER TABLE settings ADD COLUMN language TEXT",
    },
    crate::db::schema::Migration {
        id: "products_sponsorship_settings_p221",
        table: "products",
        sql: "ALTER TABLE products ADD COLUMN sponsorship_settings TEXT",
    },
    crate::db::schema::Migration {
        id: "user_components_primary_v1",
        table: "user_components",
        sql: "ALTER TABLE user_components ADD COLUMN is_primary INTEGER DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "settings_index_v1",
        table: "settings",
        sql: "ALTER TABLE settings ADD COLUMN \"index\" INTEGER DEFAULT 1",
    },
    // Phase 4 — Money Matters: business home currency + country for tax regime auto-detection
    crate::db::schema::Migration {
        id: "settings_currency_p4v1",
        table: "settings",
        sql: "ALTER TABLE settings ADD COLUMN currency TEXT NOT NULL DEFAULT 'INR'",
    },
    crate::db::schema::Migration {
        id: "settings_country_p4v1",
        table: "settings",
        sql: "ALTER TABLE settings ADD COLUMN country TEXT NOT NULL DEFAULT 'IN'",
    },
    crate::db::schema::Migration {
        id: "shop_items_user_id_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN user_id TEXT NOT NULL DEFAULT 'owner'",
    },
    crate::db::schema::Migration {
        id: "shop_items_updated_by_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN updated_by TEXT NOT NULL DEFAULT 'owner'",
    },
    crate::db::schema::Migration {
        id: "shop_items_shop_category_id_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN shop_category_id TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_items_parent_id_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN parent_id TEXT",
    },
    crate::db::schema::Migration {
        id: "content_updated_by_v1",
        table: "content",
        sql: "ALTER TABLE content ADD COLUMN updated_by TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_documents_user_id_v1",
        table: "shop_documents",
        sql: "ALTER TABLE shop_documents ADD COLUMN user_id TEXT NOT NULL DEFAULT 'owner'",
    },
    crate::db::schema::Migration {
        id: "shop_documents_updated_by_v1",
        table: "shop_documents",
        sql: "ALTER TABLE shop_documents ADD COLUMN updated_by TEXT NOT NULL DEFAULT 'owner'",
    },
    crate::db::schema::Migration {
        id: "pages_updated_by_v1",
        table: "pages",
        sql: "ALTER TABLE pages ADD COLUMN updated_by TEXT",
    },
    crate::db::schema::Migration {
        id: "products_updated_by_v1",
        table: "products",
        sql: "ALTER TABLE products ADD COLUMN updated_by TEXT",
    },
    crate::db::schema::Migration {
        id: "products_parent_id_v1",
        table: "products",
        sql: "ALTER TABLE products ADD COLUMN parent_id TEXT",
    },
    crate::db::schema::Migration {
        id: "content_parent_id_v1",
        table: "content",
        sql: "ALTER TABLE content ADD COLUMN parent_id TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_items_tax_inclusive_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN tax_inclusive INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_document_lines_tax_inclusive_v1",
        table: "shop_document_lines",
        sql: "ALTER TABLE shop_document_lines ADD COLUMN tax_inclusive INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "products_tax_inclusive_v1",
        table: "products",
        sql: "ALTER TABLE products ADD COLUMN tax_inclusive INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "settings_supported_currencies_v1",
        table: "settings",
        sql: "ALTER TABLE settings ADD COLUMN supported_currencies TEXT NOT NULL DEFAULT '[\"INR\",\"USD\",\"EUR\",\"GBP\"]'",
    },
    crate::db::schema::Migration {
        id: "content_add_sections_v1",
        table: "content",
        sql: "ALTER TABLE content ADD COLUMN sections TEXT NOT NULL DEFAULT '[]'",
    },
    crate::db::schema::Migration {
        id: "cms_add_sections_v1",
        table: "cms",
        sql: "ALTER TABLE cms ADD COLUMN sections TEXT NOT NULL DEFAULT '[]'",
    },
    crate::db::schema::Migration {
        id: "content_add_hide_default_sections_v1",
        table: "content",
        sql: "ALTER TABLE content ADD COLUMN hide_default_sections INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "products_add_sections_v1",
        table: "products",
        sql: "ALTER TABLE products ADD COLUMN sections TEXT NOT NULL DEFAULT '[]'",
    },
    crate::db::schema::Migration {
        id: "products_add_hide_default_sections_v1",
        table: "products",
        sql: "ALTER TABLE products ADD COLUMN hide_default_sections INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_items_add_hide_default_sections_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN hide_default_sections INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "cms_add_settings_and_extra_v1",
        table: "cms",
        sql: "ALTER TABLE cms ADD COLUMN settings TEXT NOT NULL DEFAULT '{}'",
    },
    crate::db::schema::Migration {
        id: "cms_add_settings_and_extra_v2",
        table: "cms",
        sql: "ALTER TABLE cms ADD COLUMN extra TEXT NOT NULL DEFAULT '{}'",
    },
    crate::db::schema::Migration {
        id: "collections_add_category_id_v1",
        table: "collections",
        sql: "ALTER TABLE collections ADD COLUMN category_id TEXT",
    },
    crate::db::schema::Migration {
        id: "collections_add_parent_id_v1",
        table: "collections",
        sql: "ALTER TABLE collections ADD COLUMN parent_id TEXT",
    },
    crate::db::schema::Migration {
        id: "collections_add_is_default_v1",
        table: "collections",
        sql: "ALTER TABLE collections ADD COLUMN is_default INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "collections_add_idx_parent_id_v1",
        table: "collections",
        sql: "CREATE INDEX IF NOT EXISTS idx_collections_parent_id ON collections (parent_id)",
    },
    crate::db::schema::Migration {
        id: "content_add_product_id_v1",
        table: "content",
        sql: "ALTER TABLE content ADD COLUMN product_id TEXT",
    },
    crate::db::schema::Migration {
        id: "content_add_item_id_v1",
        table: "content",
        sql: "ALTER TABLE content ADD COLUMN item_id TEXT",
    },
    crate::db::schema::Migration {
        id: "content_add_idx_product_id_v1",
        table: "content",
        sql: "CREATE INDEX IF NOT EXISTS idx_content_product ON content (product_id)",
    },
    crate::db::schema::Migration {
        id: "content_add_idx_item_id_v1",
        table: "content",
        sql: "CREATE INDEX IF NOT EXISTS idx_content_item ON content (item_id)",
    },
    crate::db::schema::Migration {
        id: "media_add_user_id_v1",
        table: "media",
        sql: "ALTER TABLE media ADD COLUMN user_id TEXT NOT NULL DEFAULT 'owner'",
    },
    crate::db::schema::Migration {
        id: "media_add_filename_v1",
        table: "media",
        sql: "ALTER TABLE media ADD COLUMN filename TEXT NOT NULL DEFAULT ''",
    },
    crate::db::schema::Migration {
        id: "media_add_file_type_v1",
        table: "media",
        sql: "ALTER TABLE media ADD COLUMN file_type TEXT NOT NULL DEFAULT 'image'",
    },
    crate::db::schema::Migration {
        id: "media_add_width_v1",
        table: "media",
        sql: "ALTER TABLE media ADD COLUMN width INTEGER",
    },
    crate::db::schema::Migration {
        id: "media_add_height_v1",
        table: "media",
        sql: "ALTER TABLE media ADD COLUMN height INTEGER",
    },
    crate::db::schema::Migration {
        id: "media_add_storage_provider_v1",
        table: "media",
        sql: "ALTER TABLE media ADD COLUMN storage_provider TEXT NOT NULL DEFAULT 'r2'",
    },
    crate::db::schema::Migration {
        id: "media_add_updated_at_v1",
        table: "media",
        sql: "ALTER TABLE media ADD COLUMN updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))",
    },
    crate::db::schema::Migration {
        id: "media_add_local_url_v1",
        table: "media",
        sql: "ALTER TABLE media ADD COLUMN local_url TEXT",
    },
    crate::db::schema::Migration {
        id: "media_add_asset_id_v1",
        table: "media",
        sql: "ALTER TABLE media ADD COLUMN asset_id TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_items_add_media_id_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN media_id TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_items_add_slider_id_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN slider_id TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_items_add_video_url_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN video_url TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_items_add_video_media_id_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN video_media_id TEXT",
    },
    crate::db::schema::Migration {
        id: "purchases_utm_v1",
        table: "purchases",
        sql: "ALTER TABLE purchases ADD COLUMN utm_source TEXT DEFAULT 'Unknown'",
    },
    crate::db::schema::Migration {
        id: "purchases_utm_v2",
        table: "purchases",
        sql: "ALTER TABLE purchases ADD COLUMN utm_medium TEXT DEFAULT 'Unknown'",
    },
    crate::db::schema::Migration {
        id: "purchases_utm_v3",
        table: "purchases",
        sql: "ALTER TABLE purchases ADD COLUMN utm_campaign TEXT DEFAULT 'Unknown'",
    },
    crate::db::schema::Migration {
        id: "forms_description_v1",
        table: "forms",
        sql: "ALTER TABLE forms ADD COLUMN description TEXT",
    },
    crate::db::schema::Migration {
        id: "forms_image_url_v1",
        table: "forms",
        sql: "ALTER TABLE forms ADD COLUMN image_url TEXT",
    },
    crate::db::schema::Migration {
        id: "forms_background_v1",
        table: "forms",
        sql: "ALTER TABLE forms ADD COLUMN background TEXT",
    },
    crate::db::schema::Migration {
        id: "forms_hidden_v1",
        table: "forms",
        sql: "ALTER TABLE forms ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "forms_email_notification_v1",
        table: "forms",
        sql: "ALTER TABLE forms ADD COLUMN email_notification INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "forms_accepting_responses_v1",
        table: "forms",
        sql: "ALTER TABLE forms ADD COLUMN accepting_responses INTEGER NOT NULL DEFAULT 1",
    },
    crate::db::schema::Migration {
        id: "forms_thank_you_settings_v1",
        table: "forms",
        sql: "ALTER TABLE forms ADD COLUMN thank_you_settings TEXT",
    },
    crate::db::schema::Migration {
        id: "forms_collection_id_v1",
        table: "forms",
        sql: "ALTER TABLE forms ADD COLUMN collection_id TEXT",
    },
    crate::db::schema::Migration {
        id: "forms_media_id_v1",
        table: "forms",
        sql: "ALTER TABLE forms ADD COLUMN media_id TEXT",
    },
    crate::db::schema::Migration {
        id: "questions_label_v1",
        table: "questions",
        sql: "ALTER TABLE questions ADD COLUMN label TEXT",
    },
    crate::db::schema::Migration {
        id: "questions_image_url_v1",
        table: "questions",
        sql: "ALTER TABLE questions ADD COLUMN image_url TEXT",
    },
    crate::db::schema::Migration {
        id: "questions_button_text_v1",
        table: "questions",
        sql: "ALTER TABLE questions ADD COLUMN button_text TEXT",
    },
    crate::db::schema::Migration {
        id: "questions_placeholder_v1",
        table: "questions",
        sql: "ALTER TABLE questions ADD COLUMN placeholder TEXT",
    },
    crate::db::schema::Migration {
        id: "questions_ai_follow_up_v1",
        table: "questions",
        sql: "ALTER TABLE questions ADD COLUMN ai_follow_up TEXT",
    },
    crate::db::schema::Migration {
        id: "questions_embed_url_v1",
        table: "questions",
        sql: "ALTER TABLE questions ADD COLUMN embed_url TEXT",
    },
    crate::db::schema::Migration {
        id: "add_likes_given_to_community_leaderboard",
        table: "community_leaderboard",
        sql: "ALTER TABLE community_leaderboard ADD COLUMN likes_given INTEGER NOT NULL DEFAULT 0;",
    },
    crate::db::schema::Migration {
        id: "social_accounts_add_platform_data",
        table: "social_accounts",
        sql: "ALTER TABLE social_accounts ADD COLUMN platform_data TEXT NOT NULL DEFAULT '{}';",
    },
    crate::db::schema::Migration {
        id: "shop_items_seo_title_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN seo_title TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_items_seo_description_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN seo_description TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_items_seo_og_image_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN seo_og_image TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_items_seo_robots_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN seo_robots TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_items_seo_block_indexing_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN seo_block_indexing INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_items_idx_media_id_v1",
        table: "shop_items",
        sql: "CREATE INDEX IF NOT EXISTS idx_shop_items_media_id ON shop_items (profile_id, media_id)",
    },
    crate::db::schema::Migration {
        id: "shop_items_idx_slider_id_v1",
        table: "shop_items",
        sql: "CREATE INDEX IF NOT EXISTS idx_shop_items_slider_id ON shop_items (profile_id, slider_id)",
    },
    crate::db::schema::Migration {
        id: "products_idx_media_id_v1",
        table: "products",
        sql: "CREATE INDEX IF NOT EXISTS idx_products_media_id ON products (profile_id, media_id)",
    },
    crate::db::schema::Migration {
        id: "products_idx_slider_id_v1",
        table: "products",
        sql: "CREATE INDEX IF NOT EXISTS idx_products_slider_id ON products (profile_id, slider_id)",
    },
    crate::db::schema::Migration {
        id: "content_idx_media_id_v1",
        table: "content",
        sql: "CREATE INDEX IF NOT EXISTS idx_content_media_id ON content (profile_id, media_id)",
    },
    crate::db::schema::Migration {
        id: "shop_item_batches_shelf_location_v1",
        table: "shop_item_batches",
        sql: "ALTER TABLE shop_item_batches ADD COLUMN shelf_location TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_document_lines_line_meta_v1",
        table: "shop_document_lines",
        sql: "ALTER TABLE shop_document_lines ADD COLUMN line_meta TEXT NOT NULL DEFAULT '{}'",
    },
    crate::db::schema::Migration {
        id: "profile_apps_pinned_v1",
        table: "profile_apps",
        sql: "ALTER TABLE profile_apps ADD COLUMN pinned TEXT NOT NULL DEFAULT '[]'",
    },
    // Archiving & Soft Deletion Support
    crate::db::schema::Migration {
        id: "content_archived_v1",
        table: "content",
        sql: "ALTER TABLE content ADD COLUMN archived INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "content_archived_at_v1",
        table: "content",
        sql: "ALTER TABLE content ADD COLUMN archived_at INTEGER",
    },
    crate::db::schema::Migration {
        id: "products_archived_v1",
        table: "products",
        sql: "ALTER TABLE products ADD COLUMN archived INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_items_archived_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN archived INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_items_archived_at_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN archived_at INTEGER",
    },
    crate::db::schema::Migration {
        id: "crm_contacts_archived_at_v1",
        table: "crm_contacts",
        sql: "ALTER TABLE crm_contacts ADD COLUMN archived_at INTEGER",
    },
    crate::db::schema::Migration {
        id: "pages_archived_v1",
        table: "pages",
        sql: "ALTER TABLE pages ADD COLUMN archived INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "pages_archived_at_v1",
        table: "pages",
        sql: "ALTER TABLE pages ADD COLUMN archived_at INTEGER",
    },
    crate::db::schema::Migration {
        id: "forms_archived_v1",
        table: "forms",
        sql: "ALTER TABLE forms ADD COLUMN archived INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "forms_archived_at_v1",
        table: "forms",
        sql: "ALTER TABLE forms ADD COLUMN archived_at INTEGER",
    },
    crate::db::schema::Migration {
        id: "collections_archived_v1",
        table: "collections",
        sql: "ALTER TABLE collections ADD COLUMN archived INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "collections_archived_at_v1",
        table: "collections",
        sql: "ALTER TABLE collections ADD COLUMN archived_at INTEGER",
    },
    crate::db::schema::Migration {
        id: "media_archived_v1",
        table: "media",
        sql: "ALTER TABLE media ADD COLUMN archived INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "media_archived_at_v1",
        table: "media",
        sql: "ALTER TABLE media ADD COLUMN archived_at INTEGER",
    },
    crate::db::schema::Migration {
        id: "content_idx_archived_v1",
        table: "content",
        sql: "CREATE INDEX IF NOT EXISTS idx_content_archived ON content (profile_id, archived)",
    },
    crate::db::schema::Migration {
        id: "products_idx_archived_v1",
        table: "products",
        sql: "CREATE INDEX IF NOT EXISTS idx_products_archived ON products (profile_id, archived)",
    },
    crate::db::schema::Migration {
        id: "shop_items_idx_archived_v1",
        table: "shop_items",
        sql: "CREATE INDEX IF NOT EXISTS idx_shop_items_archived ON shop_items (profile_id, archived)",
    },
    crate::db::schema::Migration {
        id: "crm_contacts_idx_archived_v1",
        table: "crm_contacts",
        sql: "CREATE INDEX IF NOT EXISTS idx_crm_contacts_archived ON crm_contacts (profile_id, archived)",
    },
    crate::db::schema::Migration {
        id: "pages_idx_archived_v1",
        table: "pages",
        sql: "CREATE INDEX IF NOT EXISTS idx_pages_archived ON pages (profile_id, archived)",
    },
    crate::db::schema::Migration {
        id: "forms_idx_archived_v1",
        table: "forms",
        sql: "CREATE INDEX IF NOT EXISTS idx_forms_archived ON forms (profile_id, archived)",
    },
    crate::db::schema::Migration {
        id: "collections_idx_archived_v1",
        table: "collections",
        sql: "CREATE INDEX IF NOT EXISTS idx_collections_archived ON collections (profile_id, archived)",
    },
    crate::db::schema::Migration {
        id: "media_idx_archived_v1",
        table: "media",
        sql: "CREATE INDEX IF NOT EXISTS idx_media_archived ON media (profile_id, archived)",
    },
    // Book-Time / Time-Based & Capacity Analytics migrations for shop_billing_analytics
    crate::db::schema::Migration {
        id: "shop_billing_analytics_total_reservations_v1",
        table: "shop_billing_analytics",
        sql: "ALTER TABLE shop_billing_analytics ADD COLUMN total_reservations INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_billing_analytics_total_cancellations_v1",
        table: "shop_billing_analytics",
        sql: "ALTER TABLE shop_billing_analytics ADD COLUMN total_cancellations INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_billing_analytics_total_no_shows_v1",
        table: "shop_billing_analytics",
        sql: "ALTER TABLE shop_billing_analytics ADD COLUMN total_no_shows INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_billing_analytics_total_booked_hours_v1",
        table: "shop_billing_analytics",
        sql: "ALTER TABLE shop_billing_analytics ADD COLUMN total_booked_hours REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_billing_analytics_overall_occupancy_pct_v1",
        table: "shop_billing_analytics",
        sql: "ALTER TABLE shop_billing_analytics ADD COLUMN overall_occupancy_pct REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_billing_analytics_occupancy_7d_v1",
        table: "shop_billing_analytics",
        sql: "ALTER TABLE shop_billing_analytics ADD COLUMN occupancy_7d TEXT NOT NULL DEFAULT '[]'",
    },
    crate::db::schema::Migration {
        id: "shop_billing_analytics_occupancy_30d_v1",
        table: "shop_billing_analytics",
        sql: "ALTER TABLE shop_billing_analytics ADD COLUMN occupancy_30d TEXT NOT NULL DEFAULT '[]'",
    },
    crate::db::schema::Migration {
        id: "shop_billing_analytics_occupancy_12m_v1",
        table: "shop_billing_analytics",
        sql: "ALTER TABLE shop_billing_analytics ADD COLUMN occupancy_12m TEXT NOT NULL DEFAULT '[]'",
    },
    crate::db::schema::Migration {
        id: "shop_billing_analytics_occupancy_lifetime_v1",
        table: "shop_billing_analytics",
        sql: "ALTER TABLE shop_billing_analytics ADD COLUMN occupancy_lifetime TEXT NOT NULL DEFAULT '{}'",
    },
    crate::db::schema::Migration {
        id: "shop_billing_analytics_capacity_utilization_v1",
        table: "shop_billing_analytics",
        sql: "ALTER TABLE shop_billing_analytics ADD COLUMN capacity_utilization REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_billing_analytics_avg_booking_duration_v1",
        table: "shop_billing_analytics",
        sql: "ALTER TABLE shop_billing_analytics ADD COLUMN avg_booking_duration REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_billing_analytics_revpar_v1",
        table: "shop_billing_analytics",
        sql: "ALTER TABLE shop_billing_analytics ADD COLUMN revpar REAL NOT NULL DEFAULT 0",
    },
    // Book-Time / Time-Based & Capacity Analytics migrations for shop_item_billing_analytics
    crate::db::schema::Migration {
        id: "shop_item_billing_analytics_total_reservations_v1",
        table: "shop_item_billing_analytics",
        sql: "ALTER TABLE shop_item_billing_analytics ADD COLUMN total_reservations INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_item_billing_analytics_total_cancellations_v1",
        table: "shop_item_billing_analytics",
        sql: "ALTER TABLE shop_item_billing_analytics ADD COLUMN total_cancellations INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_item_billing_analytics_total_no_shows_v1",
        table: "shop_item_billing_analytics",
        sql: "ALTER TABLE shop_item_billing_analytics ADD COLUMN total_no_shows INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_item_billing_analytics_total_booked_hours_v1",
        table: "shop_item_billing_analytics",
        sql: "ALTER TABLE shop_item_billing_analytics ADD COLUMN total_booked_hours REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_item_billing_analytics_occupancy_pct_v1",
        table: "shop_item_billing_analytics",
        sql: "ALTER TABLE shop_item_billing_analytics ADD COLUMN occupancy_pct REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_item_billing_analytics_capacity_utilization_v1",
        table: "shop_item_billing_analytics",
        sql: "ALTER TABLE shop_item_billing_analytics ADD COLUMN capacity_utilization REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_item_billing_analytics_avg_booking_duration_v1",
        table: "shop_item_billing_analytics",
        sql: "ALTER TABLE shop_item_billing_analytics ADD COLUMN avg_booking_duration REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_item_billing_analytics_revpar_v1",
        table: "shop_item_billing_analytics",
        sql: "ALTER TABLE shop_item_billing_analytics ADD COLUMN revpar REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_item_billing_analytics_occupancy_7d_v1",
        table: "shop_item_billing_analytics",
        sql: "ALTER TABLE shop_item_billing_analytics ADD COLUMN occupancy_7d TEXT NOT NULL DEFAULT '[]'",
    },
    crate::db::schema::Migration {
        id: "shop_item_billing_analytics_occupancy_30d_v1",
        table: "shop_item_billing_analytics",
        sql: "ALTER TABLE shop_item_billing_analytics ADD COLUMN occupancy_30d TEXT NOT NULL DEFAULT '[]'",
    },
    crate::db::schema::Migration {
        id: "shop_item_billing_analytics_occupancy_12m_v1",
        table: "shop_item_billing_analytics",
        sql: "ALTER TABLE shop_item_billing_analytics ADD COLUMN occupancy_12m TEXT NOT NULL DEFAULT '[]'",
    },
    crate::db::schema::Migration {
        id: "shop_item_billing_analytics_occupancy_lifetime_v1",
        table: "shop_item_billing_analytics",
        sql: "ALTER TABLE shop_item_billing_analytics ADD COLUMN occupancy_lifetime TEXT NOT NULL DEFAULT '{}'",
    },
];
