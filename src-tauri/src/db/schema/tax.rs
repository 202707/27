//! tax.rs — Tax & Compliance schema
//! Path: src-tauri/src/db/schema/tax.rs
//!
//! What lives here: all tax configuration and compliance tracking.
//! Designed regime-agnostic: one schema handles India GST, UK/EU VAT,
//! US Sales Tax, Gulf VAT, or exempt — set once per profile.
//!
//! Tables (8):
//!   shop_tax_configs      — regime setup per profile (GST / VAT / Sales Tax / exempt)
//!   shop_tax_rates        — named rates with component breakdown
//!   shop_hsn_sac_codes    — HSN (goods) + SAC (services) codes for India
//!   shop_gst_returns      — GSTR-1, GSTR-3B, GSTR-2B filing tracker
//!   shop_einvoice_log     — India e-invoice IRN + QR records
//!   shop_eway_bill_log    — India e-way bill for goods movement
//!   shop_tds_tcs_entries  — TDS deducted + TCS collected (India)
//!   shop_currency_rates   — daily exchange rates for multi-currency billing

pub const TAX_SCHEMA: &[&str] = &[

  // ── shop_tax_configs ─────────────────────────────────────────────────────
  // One row per profile. Sets the tax world this business lives in.
  // Changing country = new row. Zero schema changes needed.
  //
  // regime values:
  //   GST        → India. Components: CGST, SGST, IGST, CESS
  //   VAT        → UK, EU, Gulf. Single rate component.
  //   SALES_TAX  → US. Stacked: state + county + city rates.
  //   EXEMPT     → No tax. Zero-rated businesses.
  //
  // components JSON = names of tax parts for this regime:
  //   GST:       ["CGST","SGST","IGST","CESS"]
  //   VAT:       ["VAT"]
  //   SALES_TAX: ["STATE","COUNTY","CITY"]
  //
  // fiscal_year_start = MM-DD:
  //   India: "04-01" (April 1)
  //   Most others: "01-01" (January 1)
  //
  // einvoice_enabled = 1 for India B2B invoices above ₹5Cr annual turnover
  // eway_enabled = 1 for India goods movement above ₹50K value
  r#"CREATE TABLE IF NOT EXISTS shop_tax_configs (
    id                  TEXT PRIMARY KEY,
    profile_id          TEXT NOT NULL UNIQUE,
    regime              TEXT NOT NULL DEFAULT 'GST',
    country             TEXT NOT NULL DEFAULT 'IN',
    currency            TEXT NOT NULL DEFAULT 'INR',
    gstin               TEXT,
    pan                 TEXT,
    tan                 TEXT,
    vat_number          TEXT,
    tax_id              TEXT,
    filing_frequency    TEXT NOT NULL DEFAULT 'monthly',
    einvoice_enabled    INTEGER NOT NULL DEFAULT 0,
    eway_enabled        INTEGER NOT NULL DEFAULT 0,
    components          TEXT NOT NULL DEFAULT '["CGST","SGST","IGST"]',
    fiscal_year_start   TEXT NOT NULL DEFAULT '04-01',
    created_at          INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at          INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,

  // ── shop_tax_rates ───────────────────────────────────────────────────────
  // Named tax rates. Referenced by shop_items.tax_rate_id and
  // shop_document_lines.tax_rate_id (snapshot on every transaction).
  //
  // total_rate = aggregate % shown to user (GST 18%, VAT 20%)
  // components JSON = breakdown per part:
  //   GST 18%:  { "cgst": 9, "sgst": 9, "igst": 18, "cess": 0 }
  //   VAT 20%:  { "vat": 20 }
  //   US 8.5%:  { "state": 6, "county": 1.5, "city": 1 }
  //   Zero:     { "cgst": 0, "sgst": 0, "igst": 0 }
  r#"CREATE TABLE IF NOT EXISTS shop_tax_rates (
    id          TEXT PRIMARY KEY,
    profile_id  TEXT NOT NULL,
    name        TEXT NOT NULL,
    total_rate  REAL NOT NULL DEFAULT 0,
    components  TEXT NOT NULL DEFAULT '{}',
    is_default  INTEGER NOT NULL DEFAULT 0,
    is_active   INTEGER NOT NULL DEFAULT 1,
    created_at  INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
  r#"CREATE INDEX IF NOT EXISTS idx_shop_tax_rates_profile
     ON shop_tax_rates (profile_id)"#,

  // ── shop_hsn_sac_codes ───────────────────────────────────────────────────
  // HSN = Harmonised System of Nomenclature (goods codes)
  // SAC = Services Accounting Code
  // Required on every Indian GST invoice. Maps a code to a default tax rate.
  // Non-India businesses can ignore this table entirely.
  //
  // code_type: HSN | SAC
  // tax_rate_id → shop_tax_rates.id (default rate for items under this code)
  r#"CREATE TABLE IF NOT EXISTS shop_hsn_sac_codes (
    id          TEXT PRIMARY KEY,
    profile_id  TEXT NOT NULL,
    code        TEXT NOT NULL,
    code_type   TEXT NOT NULL DEFAULT 'HSN',
    description TEXT,
    tax_rate_id TEXT,
    created_at  INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
  r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_shop_hsn_sac_codes_code
     ON shop_hsn_sac_codes (profile_id, code)"#,

  // ── shop_gst_returns ─────────────────────────────────────────────────────
  // India GST return filing tracker.
  //
  // return_type:
  //   GSTR1   → outward supplies (what you sold)
  //   GSTR3B  → monthly summary + net tax payment
  //   GSTR2B  → inward supplies auto-populated (what you bought)
  //   GSTR9   → annual return
  //
  // period = 'MM-YYYY' e.g. '03-2025'
  // itc_claimed = Input Tax Credit (tax paid on purchases, offset against liability)
  // net_liability = total_tax - itc_claimed (what you actually pay)
  // arn = Acknowledgement Reference Number from GST portal after filing
  // status: draft | filed | late_filed
  r#"CREATE TABLE IF NOT EXISTS shop_gst_returns (
    id             TEXT PRIMARY KEY,
    profile_id     TEXT NOT NULL,
    return_type    TEXT NOT NULL,
    period         TEXT NOT NULL,
    total_taxable  REAL NOT NULL DEFAULT 0,
    total_cgst     REAL NOT NULL DEFAULT 0,
    total_sgst     REAL NOT NULL DEFAULT 0,
    total_igst     REAL NOT NULL DEFAULT 0,
    total_cess     REAL NOT NULL DEFAULT 0,
    itc_claimed    REAL NOT NULL DEFAULT 0,
    net_liability  REAL NOT NULL DEFAULT 0,
    status         TEXT NOT NULL DEFAULT 'draft',
    filed_at       INTEGER,
    arn            TEXT,
    created_at     INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at     INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
  r#"CREATE INDEX IF NOT EXISTS idx_shop_gst_returns_profile
     ON shop_gst_returns (profile_id, period)"#,

  // ── shop_einvoice_log ────────────────────────────────────────────────────
  // India e-invoice records. Mandatory for B2B invoices above ₹5Cr turnover.
  // IRP = Invoice Registration Portal (government system).
  //
  // irn   = Invoice Reference Number (64-char hash, unique per invoice)
  // ack_no = Acknowledgement number from IRP
  // qr_code = QR code data string — embedded on printed invoice
  // signed_invoice = full signed JSON from IRP (store for audit)
  //
  // status: pending | generated | cancelled | error
  r#"CREATE TABLE IF NOT EXISTS shop_einvoice_log (
    id             TEXT PRIMARY KEY,
    profile_id     TEXT NOT NULL,
    document_id    TEXT NOT NULL,
    irn            TEXT,
    ack_no         TEXT,
    ack_date       INTEGER,
    qr_code        TEXT,
    signed_invoice TEXT,
    status         TEXT NOT NULL DEFAULT 'pending',
    error_msg      TEXT,
    created_at     INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
  r#"CREATE INDEX IF NOT EXISTS idx_shop_einvoice_log_doc
     ON shop_einvoice_log (document_id)"#,
  r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_shop_einvoice_log_irn
     ON shop_einvoice_log (irn)"#,

  // ── shop_eway_bill_log ───────────────────────────────────────────────────
  // India e-way bill records.
  // Required when moving goods worth ₹50K+ between states (or within some states).
  // Linked to a shop_document (delivery_note or invoice).
  //
  // valid_upto = datetime when the bill expires (distance-based)
  // status: pending | generated | cancelled | expired
  r#"CREATE TABLE IF NOT EXISTS shop_eway_bill_log (
    id            TEXT PRIMARY KEY,
    profile_id    TEXT NOT NULL,
    document_id   TEXT NOT NULL,
    ewb_number    TEXT,
    ewb_date      INTEGER,
    valid_upto    INTEGER,
    vehicle_no    TEXT,
    transporter_id TEXT,
    distance_km   INTEGER NOT NULL DEFAULT 0,
    status        TEXT NOT NULL DEFAULT 'pending',
    created_at    INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
  r#"CREATE INDEX IF NOT EXISTS idx_shop_eway_bill_log_doc
     ON shop_eway_bill_log (document_id)"#,

  // ── shop_tds_tcs_entries ─────────────────────────────────────────────────
  // India TDS (Tax Deducted at Source) and TCS (Tax Collected at Source).
  //
  // TDS = you deduct tax from vendor payment before paying them
  //   e.g. pay contractor ₹10,000, deduct TDS ₹1,000, pay ₹9,000
  //
  // TCS = you collect tax from buyer on top of sale price
  //   e.g. sell scrap for ₹1,00,000, collect TCS ₹1,000 extra
  //
  // entry_type: TDS | TCS
  // section_code: '194C' (contractors), '194Q' (goods purchase), '206C' (scrap) etc.
  // challan_no = government payment challan reference after depositing with IT dept
  // period = 'MM-YYYY'
  r#"CREATE TABLE IF NOT EXISTS shop_tds_tcs_entries (
    id             TEXT PRIMARY KEY,
    profile_id     TEXT NOT NULL,
    entry_type     TEXT NOT NULL,
    document_id    TEXT,
    section_code   TEXT NOT NULL,
    party_id       TEXT,
    base_amount    REAL NOT NULL DEFAULT 0,
    rate_pct       REAL NOT NULL DEFAULT 0,
    tds_tcs_amount REAL NOT NULL DEFAULT 0,
    challan_no     TEXT,
    deposited_at   INTEGER,
    period         TEXT,
    created_at     INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
  r#"CREATE INDEX IF NOT EXISTS idx_shop_tds_tcs_profile
     ON shop_tds_tcs_entries (profile_id, period)"#,

  // ── shop_currency_rates ──────────────────────────────────────────────────
  // Daily exchange rates for multi-currency billing.
  // Base currency is set in shop_tax_configs.currency.
  // Rate means: 1 from_currency = rate × to_currency
  //   e.g. from=USD, to=INR, rate=84.5 → 1 USD = ₹84.50
  //
  // source: manual | RBI | ECB | open_exchange_rates
  r#"CREATE TABLE IF NOT EXISTS shop_currency_rates (
    id            TEXT PRIMARY KEY,
    profile_id    TEXT NOT NULL,
    from_currency TEXT NOT NULL,
    to_currency   TEXT NOT NULL,
    rate          REAL NOT NULL,
    rate_date     INTEGER NOT NULL,
    source        TEXT NOT NULL DEFAULT 'manual',
    created_at    INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
  r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_shop_currency_rates_date
     ON shop_currency_rates (profile_id, from_currency, to_currency, rate_date)"#,

];
