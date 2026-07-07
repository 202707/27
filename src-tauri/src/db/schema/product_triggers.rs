// src-tauri/src/db/schema/product_triggers.rs
use super::Migration;

// ─────────────────────────────────────────────────────────────────────────────
// product-triggers.ts — SQLite Triggers for Links & Products Analytics
//
// Why triggers over app-level aggregation:
//   - Zero CF Worker compute for high-frequency events (link clicks, purchases)
//   - Atomic — counters update in same transaction as the raw event row
//   - Agents / n8n / webhooks writing directly to DB stay in sync automatically
//   - At scale = massive Worker request savings (no aggregateLinkAnalytics() on
//     every page load required for the scalar totals)
//
// ── Triggers in this file ────────────────────────────────────────────────────
//
//   trg_link_click_insert   ← clicks_analytics INSERT
//                             → link_analytics  : total_clicks + 1  (UPSERT)
//                             → profile_analytics: total_clicks + 1 (UPSERT)
//
//   trg_purchase_insert     ← purchases INSERT  (payment_status = 'completed')
//                             → product_analytics: total_sales + 1
//                                                  total_revenue_cents += NEW.amount_cents
//                             → profile_analytics: total_sales + 1
//                                                  total_earnings += NEW.amount_cents
//
//   trg_purchase_refund     ← purchases UPDATE  (status → 'refunded')
//                             Exact reversal of trg_purchase_insert (MAX(0,…) guard)
//
// ── What these triggers do NOT handle ────────────────────────────────────────
//
//   Time-series JSON arrays (analytics_7d, analytics_30d, sales_30d, revenue_30d…)
//   are still computed by aggregateXxx() on page visits — SQLite cannot atomically
//   shift a JSON array. These triggers only own the scalar integer counters that
//   appear prominently in the UI ("Total Clicks", "Total Sales", "Total Earnings").
//
// ── Tables updated ────────────────────────────────────────────────────────────
//
//   link_analytics    — total_clicks               (per-link, already JOINed by UI)
//   profile_analytics — total_clicks               (profile-level sum)
//   product_analytics — total_sales, total_revenue_cents  (per-product)
//   profile_analytics — total_sales, total_earnings       (profile-level sum)
//
// ── Key design choices ────────────────────────────────────────────────────────
//
//   link_analytics uses UPSERT (INSERT … ON CONFLICT DO UPDATE) so the trigger
//   works even on the very first click before any app-side aggregation has run.
//
//   profile_analytics uses the same UPSERT pattern.
//
//   Revenue is NEW.amount_cents (real sale price), NOT a fixed +1.
//
//   No column added to links table — that table is already wide; total_clicks
//   lives in link_analytics where the UI already reads it via JOIN.
//
// ── How to apply ──────────────────────────────────────────────────────────────
//
//   provisionProductTriggers() is called from provisionUserDatabase() in
//   provision.ts after all SCHEMA_SQL tables are created.
//   All triggers use CREATE TRIGGER IF NOT EXISTS — safe to run repeatedly.
//   DROP TRIGGER IF EXISTS runs first so schema changes are always re-applied.
//
// ─────────────────────────────────────────────────────────────────────────────

pub const SCHEMA_SQL: &[&str] = &[
    r#"DROP TRIGGER IF EXISTS trg_link_click_insert"#,
    r#"DROP TRIGGER IF EXISTS trg_purchase_insert"#,
    r#"DROP TRIGGER IF EXISTS trg_purchase_refund"#,
    r#"DROP TRIGGER IF EXISTS trg_product_insert"#,
    r#"DROP TRIGGER IF EXISTS trg_product_delete"#,
    r#"DROP TRIGGER IF EXISTS trg_product_update_published"#,
    r#"DROP TRIGGER IF EXISTS trg_link_insert"#,
    r#"DROP TRIGGER IF EXISTS trg_link_delete"#,
    r#"DROP TRIGGER IF EXISTS trg_link_update_active"#,
    r#"CREATE TRIGGER IF NOT EXISTS trg_link_click_insert
   AFTER INSERT ON clicks_analytics
   BEGIN
     -- Per-link counter in link_analytics (UPSERT in case row doesn't exist yet)
     INSERT INTO link_analytics (id, link_id, profile_id, total_clicks, bot_clicks)
     VALUES (hex(randomblob(16)), NEW.link_id, NEW.profile_id, 1, COALESCE(NEW.is_bot, 0))
     ON CONFLICT(link_id) DO UPDATE SET
       total_clicks = total_clicks + 1,
       bot_clicks   = bot_clicks + COALESCE(NEW.is_bot, 0),
       updated_at   = strftime('%s','now');

     -- Profile-level total_clicks counter in profile_analytics
     INSERT INTO profile_analytics (id, profile_id, total_clicks, bot_clicks)
     VALUES (hex(randomblob(16)), NEW.profile_id, 1, COALESCE(NEW.is_bot, 0))
     ON CONFLICT(profile_id) DO UPDATE SET
       total_clicks = total_clicks + 1,
       bot_clicks   = bot_clicks + COALESCE(NEW.is_bot, 0),
       updated_at   = strftime('%s','now');

     -- Link Analytics By Category counter
     UPDATE link_analytics_by_category SET
       total_clicks = total_clicks + 1,
       bot_clicks   = bot_clicks + COALESCE(NEW.is_bot, 0),
       updated_at   = strftime('%Y-%m-%dT%H:%M:%SZ','now')
     WHERE profile_id = NEW.profile_id
       AND category_id = (SELECT category_id FROM links WHERE id = NEW.link_id);
   END"#,
    r#"CREATE TRIGGER IF NOT EXISTS trg_purchase_insert
   AFTER INSERT ON purchases
   WHEN NEW.payment_status = 'completed'
   BEGIN
     -- Per-product totals in product_analytics
     INSERT INTO product_analytics (id, product_id, profile_id, total_sales, total_revenue_cents)
     VALUES (hex(randomblob(16)), NEW.product_id, NEW.profile_id, 1, NEW.amount_cents)
     ON CONFLICT(product_id) DO UPDATE SET
       total_sales         = total_sales + 1,
       total_revenue_cents = total_revenue_cents + NEW.amount_cents,
       updated_at          = strftime('%s','now');

     -- Profile-level totals in profile_analytics
     INSERT INTO profile_analytics (id, profile_id, total_sales, total_earnings)
     VALUES (hex(randomblob(16)), NEW.profile_id, 1, NEW.amount_cents)
     ON CONFLICT(profile_id) DO UPDATE SET
       total_sales    = total_sales + 1,
       total_earnings = total_earnings + NEW.amount_cents,
       updated_at     = strftime('%s','now');
   END"#
];

pub const MIGRATIONS_SQL: &[Migration] = &[

];
