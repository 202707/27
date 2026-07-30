//! shop.rs — Item master schema
//! Path: src-tauri/src/db/schema/shop.rs
//!
//! What lives here: everything needed to display and sell items
//! on the public storefront and POS.
//!
//! Tables (8):
//!   shop_categories      — product category tree
//!   shop_brands          — brand / manufacturer master
//!   shop_units           — units of measurement (kg, piece, hour, night)
//!   shop_items           — every sellable thing (physical/service/event/stay/rental/bundle)
//!   shop_item_variants   — size / color / weight variants of an item
//!   shop_item_batches    — batch + expiry tracking (pharma, food, perishables)
//!   shop_barcodes        — multiple barcodes per item/variant for scanner billing
//!   shop_price_lists     — named price tiers (retail/wholesale/staff/happy-hours)

pub const SHOP_SCHEMA: &[&str] = &[
    // ── shop_categories ──────────────────────────────────────────────────────
    // Hierarchical product categories. parent_id = NULL means root category.
    // Example: Electronics → Phones → Android
    r#"CREATE TABLE IF NOT EXISTS shop_categories (
    id          TEXT PRIMARY KEY,
    profile_id  TEXT NOT NULL,
    parent_id   TEXT,
    name        TEXT NOT NULL,
    slug        TEXT NOT NULL,
    description TEXT,
    media_id    TEXT,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    is_active   INTEGER NOT NULL DEFAULT 1,
    created_at  INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_shop_categories_profile
     ON shop_categories (profile_id)"#,
    // ── shop_brands ──────────────────────────────────────────────────────────
    // Brand or manufacturer master. Referenced by shop_items.brand_id.
    r#"CREATE TABLE IF NOT EXISTS shop_brands (
    id             TEXT PRIMARY KEY,
    profile_id     TEXT NOT NULL,
    name           TEXT NOT NULL,
    slug           TEXT NOT NULL,
    country_origin TEXT,
    media_id       TEXT,
    is_active      INTEGER NOT NULL DEFAULT 1,
    created_at     INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_shop_brands_profile
     ON shop_brands (profile_id)"#,
    // ── shop_units ───────────────────────────────────────────────────────────
    // How quantity is counted on every transaction.
    // Examples: piece, kg, litre, dozen, box, carton, hour, night, session.
    // is_decimal = 1 means 2.5 kg is valid; 0 means whole numbers only.
    r#"CREATE TABLE IF NOT EXISTS shop_units (
    id         TEXT PRIMARY KEY,
    profile_id TEXT NOT NULL,
    name       TEXT NOT NULL,
    symbol     TEXT NOT NULL,
    unit_type  TEXT NOT NULL DEFAULT 'count',
    is_decimal INTEGER NOT NULL DEFAULT 0,
    is_active  INTEGER NOT NULL DEFAULT 1
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_shop_units_profile
     ON shop_units (profile_id)"#,
    // ── shop_items ───────────────────────────────────────────────────────────
    // The backbone. Every product, service, event, room, or rental starts here.
    //
    // item_type drives all logic:
    //   physical  → has stock, sold by qty (retail, pharmacy, grocery)
    //   service   → sold by time slot (salon, doctor, web dev, restaurant)
    //   event     → has date + seat capacity (concerts, workshops)
    //   stay      → booked by date range (hotel room, homestay)
    //   rental    → borrowed for a period (car, equipment)
    //   bundle    → group of other items sold together
    //
    // category_id links to the main categories table (cat_5 Store,
    // cat_8 Events, cat_25 Services, cat_30 Booking, cat_50 Stays, cat_51 Rentals)
    //
    // cost_price + price → margin = price - cost_price
    // track_inventory = 1 for physical goods only
    // item_meta = JSON bag for type-specific extras that are never filtered:
    //   event:   { event_date, venue, total_seats }
    //   stay:    { max_occupancy, amenities, check_in_time }
    //   service: { slot_duration_mins, buffer_mins }
    //   rental:  { deposit_amount, rental_unit }
    r#"CREATE TABLE IF NOT EXISTS shop_items (
    id              TEXT PRIMARY KEY,
    profile_id      TEXT NOT NULL,
    item_type       TEXT NOT NULL DEFAULT 'physical',
    category_id     TEXT NOT NULL,
    collection_id   TEXT,
    name            TEXT NOT NULL,
    slug            TEXT NOT NULL,
    description     TEXT,
    sku             TEXT,
    brand_id        TEXT,
    unit_id         TEXT,
    hsn_sac_code    TEXT,
    tax_rate_id     TEXT,
    price           REAL NOT NULL DEFAULT 0,
    cost_price      REAL NOT NULL DEFAULT 0,
    compare_price   REAL,
    default_mrp     REAL NOT NULL DEFAULT 0,    -- Maximum Retail Price ceiling, prefilled on sale lines
    discount_pct    REAL NOT NULL DEFAULT 0,    -- Default % discount on this item (10 = 10% off)
    currency        TEXT NOT NULL DEFAULT 'INR',
    is_taxable      INTEGER NOT NULL DEFAULT 1,
    track_inventory INTEGER NOT NULL DEFAULT 0,
    allow_backorder INTEGER NOT NULL DEFAULT 0,
    is_active       INTEGER NOT NULL DEFAULT 1,
    is_featured     INTEGER NOT NULL DEFAULT 0,
    published       INTEGER NOT NULL DEFAULT 0,
    sort_order      INTEGER NOT NULL DEFAULT 0,
    media_id        TEXT,
    item_meta       TEXT NOT NULL DEFAULT '{}',
    tags            TEXT NOT NULL DEFAULT '[]',
    created_at      INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at      INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_shop_items_profile
     ON shop_items (profile_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_shop_items_type
     ON shop_items (profile_id, item_type)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_shop_items_category
     ON shop_items (profile_id, category_id)"#,
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_shop_items_slug
     ON shop_items (profile_id, slug)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_shop_items_collection
     ON shop_items (profile_id, collection_id)"#,
    // ── shop_item_variants ───────────────────────────────────────────────────
    // Colour/size/weight variants of a parent item.
    // Each variant is its own stockable unit with its own price delta and SKU.
    // attributes JSON example: { "color": "Red", "size": "XL", "weight": "500g" }
    // price_delta is added to parent item price (can be negative for smaller sizes).
    r#"CREATE TABLE IF NOT EXISTS shop_item_variants (
    id          TEXT PRIMARY KEY,
    profile_id  TEXT NOT NULL,
    item_id     TEXT NOT NULL,
    name        TEXT NOT NULL,
    sku         TEXT,
    barcode     TEXT,
    price_delta REAL NOT NULL DEFAULT 0,
    cost_price  REAL NOT NULL DEFAULT 0,
    stock_qty   REAL NOT NULL DEFAULT 0,
    media_id    TEXT,
    attributes  TEXT NOT NULL DEFAULT '{}',
    is_active   INTEGER NOT NULL DEFAULT 1,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at  INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_shop_item_variants_item
     ON shop_item_variants (item_id)"#,
    // ── shop_item_batches ────────────────────────────────────────────────────
    // Batch tracking for pharma, food, ayurvedic, cosmetics, perishables.
    // One item can have multiple active batches with different expiry dates.
    // When you sell, you sell from a specific batch → complete audit trail.
    // qty_remaining updated by stock_ledger trigger when goods are sold.
    r#"CREATE TABLE IF NOT EXISTS shop_item_batches (
    id             TEXT PRIMARY KEY,
    profile_id     TEXT NOT NULL,
    item_id        TEXT NOT NULL,
    variant_id     TEXT,
    batch_no       TEXT NOT NULL,
    mfg_date       INTEGER,
    expiry_date    INTEGER,
    qty_received   REAL NOT NULL DEFAULT 0,
    qty_remaining  REAL NOT NULL DEFAULT 0,
    purchase_price REAL NOT NULL DEFAULT 0,
    warehouse_id   TEXT,
    is_active      INTEGER NOT NULL DEFAULT 1,
    notes          TEXT,
    created_at     INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_shop_item_batches_item
     ON shop_item_batches (item_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_shop_item_batches_expiry
     ON shop_item_batches (expiry_date)"#,
    // ── shop_barcodes ────────────────────────────────────────────────────────
    // One item can have multiple barcodes (manufacturer + your own + QR).
    // Tauri POS scans these to look up items instantly.
    // barcode_type: EAN13 | UPC | QR | CODE128 | custom
    r#"CREATE TABLE IF NOT EXISTS shop_barcodes (
    id           TEXT PRIMARY KEY,
    profile_id   TEXT NOT NULL,
    item_id      TEXT NOT NULL,
    variant_id   TEXT,
    barcode      TEXT NOT NULL,
    barcode_type TEXT NOT NULL DEFAULT 'EAN13',
    is_primary   INTEGER NOT NULL DEFAULT 0,
    created_at   INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_shop_barcodes_item
     ON shop_barcodes (item_id)"#,
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_shop_barcodes_value
     ON shop_barcodes (profile_id, barcode)"#,
    // ── shop_price_lists ─────────────────────────────────────────────────────
    // Named price tiers per customer segment.
    // Examples: Retail, Wholesale, Staff Discount, Happy Hours (6–8pm only).
    //
    // valid_from_time / valid_until_time = "18:00" / "20:00" (24h, optional)
    // days_of_week = JSON array: ["mon","tue","wed","thu","fri"] (optional)
    // price_list_items = JSON map: { "item_id": override_price, ... }
    // discount_pct = global % off base price for all items not in price_list_items
    r#"CREATE TABLE IF NOT EXISTS shop_price_lists (
    id               TEXT PRIMARY KEY,
    profile_id       TEXT NOT NULL,
    name             TEXT NOT NULL,
    description      TEXT,
    currency         TEXT NOT NULL DEFAULT 'INR',
    discount_pct     REAL NOT NULL DEFAULT 0,
    price_list_items TEXT NOT NULL DEFAULT '{}',
    valid_from_time  TEXT,
    valid_until_time TEXT,
    days_of_week     TEXT NOT NULL DEFAULT '[]',
    is_active        INTEGER NOT NULL DEFAULT 1,
    created_at       INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_shop_price_lists_profile
     ON shop_price_lists (profile_id)"#,
];
