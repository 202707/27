# Domain Mappings & Database Schema Index

This document maps each business domain to its underlying SQLite tables, views, and triggers across the Central DB and UserDB.

> [!NOTE]
> All schema definitions (DDL statements, indexes, triggers, and migrations) are strictly located in Rust under `src-tauri/src/db/schema/*.rs`.

---

## Central Database (`src-tauri/src/db/schema/centraldb.rs`)

**Tables:**

- `organizations` — Core organization account details
- `profiles` — Profiles created under an organization
- `userdb` — Per-profile Turso DB connection parameters and `last_provisioned_at` gate
- `users` — Authenticated system users
- `license` — License state and key verification records
- `userdb_tokens` — Encrypted authentication credentials per profile

---

## E-Commerce & Item Master (`src-tauri/src/db/schema/shop.rs`)

**Tables (8):**

- `shop_categories` — Hierarchical product category tree
- `shop_brands` — Brand/manufacturer master with storefront layout sections and SEO
- `shop_units` — Units of measurement (kg, piece, hour, night, session, etc.)
- `shop_items` — Master table for all sellable goods, services, events, stays, rentals, and bundles (includes `cost_price` [PTS], `price` [PTR], `default_mrp`, `pack_size`, `conversion_factor`)
- `shop_item_variants` — Product variants (size, color, weight, pack sizes, conversion factors)
- `shop_item_batches` — Batch number, expiry date, batch-specific `mrp`, `landing_cost` (net landed cost per unit), `pack_size`, and `conversion_factor` (perishables, pharma, FMCG)
- `shop_barcodes` — Multiple barcode mappings per item/variant for POS scanners
- `shop_price_lists` — Named price tiers (retail, wholesale, staff, happy hours)

---

## Business Operations, Hospitality & Logistics (`src-tauri/src/db/schema/shop-ops.rs`)

**Tables (44):**

- **Stock (5)**: `shop_warehouses`, `shop_stock_ledger` (unit landed cost tracking), `shop_stock_adjustments`, `shop_reorder_rules`, `shop_stock_transfers`
- **People & Loyalty (8)**: `shop_customers` (credit balance, drug license no., `source_ref`), `shop_customer_credit_ledger`, `shop_loyalty_ledger`, `shop_configs`, `shop_vendors` (`source_ref`), `shop_vendor_items` (`source_ref`), `shop_customer_items` (customer part numbers & agreed prices, `source_ref`), `shop_staff`
- **Documents & Billing (6)**: `shop_documents` (invoices, sales orders, purchase orders, goods receipts, vendor bills, KOTs, stay check-in/out, folios; linking/approval/void/`source`/`source_ref`/`intake_id` columns), `shop_document_lines` (unit landed cost, pack sizes, conversion factors, free/scheme qty, `source_line_id`, `qty_fulfilled`, `qty_billed`, `party_sku`), `shop_document_payments`, `shop_doc_sequences` (atomic per-profile `doc_type` numbering), `shop_doc_events` (append-only document audit trail), `shop_bill_expense_lines` (non-stock GL expense lines on vendor bills)
- **PO Desk & Migration (3)**: `shop_vendor_gl_rules` (learned vendor description -> GL account rules), `shop_intake` (AI document intake queue: `extracting`, `extracted`, `review`, `approved`, `rejected`, `failed`), `shop_import_batches` (dry-run/commit CSV & Excel bulk import batches: `dry_run`, `committed`, `failed`)
- **Storefront & Orders (7)**: `shop_collections`, `shop_orders`, `shop_order_lines`, `shop_order_fulfillments`, `shop_cart_sessions`, `shop_discount_codes`, `shop_shipping_rates`
- **Hospitality & Stays (4)**: `shop_reservations`, `shop_locations` (rooms/tables/counters), `shop_booking_guests`, `shop_folios`
- **Distribution & Routes (2)**: `shop_sales_routes`, `shop_route_visits`
- **Manufacturing & Recipes/BOM (4)**: `shop_bom_headers`, `shop_bom_lines`, `shop_production_orders`, `shop_production_logs`
- **Analytics (3)**: `shop_analytics`, `shop_item_analytics`, `shop_item_billing_analytics`
- **POS Shifts & Demo (2)**: `shop_shifts` (cash float, expected/counted cash, variance tracking), `demo_bills`
- **Specialty Verticals (4)**: `shop_metal_rates`, `shop_making_charges` (Jewellery); `shop_vehicles`, `shop_service_jobs` (Automobile)

---

## Accounts & Double-Entry Bookkeeping (`src-tauri/src/db/schema/accounts.rs`)

**Tables (7):**

- `fin_accounts` — Chart of Accounts (asset, liability, equity, income, expense tree; includes GR/IR Clearing `2050` and Purchase Price Variance `5050` for PO-linked purchase accounting)
- `fin_journal_entries` — Financial events auto-posted from `shop_documents` (`invoice`, `goods_receipt`, `vendor_bill`, never `purchase_order`) or `crm_invoices`; supports `source = 'import'` for opening-balance entries and reversing entries on void
- `fin_journal_lines` — Balanced debit and credit lines per journal entry
- `fin_bank_accounts` — Business bank account master
- `fin_bank_transactions` — Imported bank statement rows for reconciliation
- `fin_expenses` — Direct business expenses not tied to vendor invoices
- `fin_gateway_transactions` — Staging table for payment gateway transactions (Razorpay, Stripe, UPI) and auto-reconciliation

---

## Tax & Compliance (`src-tauri/src/db/schema/tax.rs`)

**Tables (10):**

- `fin_tax_configs` — Regime configuration per profile (India GST, UK/EU VAT, US Sales Tax, Exempt)
- `fin_tax_rates` — Named tax rates with component breakdown (CGST/SGST/IGST, VAT, State/County)
- `fin_hsn_sac_codes` — HSN (goods) and SAC (services) codes mapping to default tax rates
- `fin_tax_returns` — Regime-agnostic tax return filing log (GSTR-1, GSTR-3B, VAT200, State Sales Tax)
- `fin_tax_exemptions` — B2B resale certificates, EU reverse charge, diplomatic & non-profit exemptions
- `fin_tax_nexus` — US economic & physical nexus compliance tracking per jurisdiction/state
- `fin_einvoice_log` — e-Invoice IRN & QR code generation log
- `fin_eway_bill_log` — e-Way bill records for goods movement
- `fin_tds_tcs_entries` — TDS deducted and TCS collected tracking
- `fin_currency_rates` — Daily exchange rates for multi-currency invoicing

---

## Payroll & HR (`src-tauri/src/db/schema/payroll.rs`)

**Tables (5):**

- `shop_employees` — Employee master record (PF, ESI, PAN, bank details)
- `shop_salary_components` — Earnings and deductions per employee (Basic, HRA, PF, TDS)
- `shop_attendance` — Daily attendance and leave tracking log
- `shop_payroll_runs` — Monthly payroll batch processing
- `shop_payslips` — Generated individual payslips per payroll run

---

## Core Platform & Links (`src-tauri/src/db/schema/products.rs`, `links.rs`, `pages.rs`)

**Tables:**

- `profiles`, `users`, `settings`, `credentials`
- `categories`, `collections`, `link_pages`, `links`, `link_analytics`, `link_analytics_by_category`
- `clicks_analytics`, `profile_analytics`, `profile_data`
- `products`, `product_analytics`, `purchases`, `gateways`
- `pages`, `page_analytics`, `media`, `sliders`, `slider_items`, `sessions`, `subscribers`

**Triggers & Views (`product_triggers.rs`):**

- `trg_products_no_delete`, `trg_purchases_no_delete`, `trg_subscribers_no_hard_delete`

---

## Content & CMS (`src-tauri/src/db/schema/content.rs`)

**Tables (`content`, `cms`, `collections`, `categories`):**

- `content` — Unified multi-hub content items (`cms_id`, `collection_id`, `category_id`, `published`, `hidden`, `archived`) supporting **Blog**, **Newsletter (`n`)**, **Docs**, **Guides**, **Changelog**, **Use Cases**, **Solutions**, and dynamic user-created CMS hubs. Stores rich semantic HTML formatted for TipTap extensions (`info-card`, `steps-list`, `accordion-item`, `tech-kbd`, `<pre data-filename="..."><code>`).
- `cms` & `categories` — Hub definitions & categories (including `cat_49`–`cat_54`: Membership, Subscription, AI Tools, Changelog, Use Cases, Solutions, backfilled in `0.0.29`).
- `collections` & `cms_analytics` — Nested section collections and content engagement metrics.

**Views & Triggers:**

- `view_cms_published`
- `after_cms_insert` / `after_cms_update` / `after_cms_delete`

---

## CRM & Sales (`src-tauri/src/db/schema/crm.rs`)

**Tables:**

- `crm_contacts`, `crm_deals`, `crm_activities` (includes `source_thread_id` + index), `crm_notes`, `crm_tasks`
- `crm_groups`, `crm_contact_groups`, `crm_templates`, `crm_config` (opt-in flags for CRM/Inbox/Social proactive AI & digests defaulting to `false`, 14-day rejection cooldowns, zero-column capture/proposal watermarks `crm.capture_watermark` / `inbox.xdom_watermark`, and `idx_crm_config_profile_key` interval leases)
- `crm_proposals`, `crm_invoices`, `crm_imports`, `crm_analytics`

---

## Community (`src-tauri/src/db/schema/community.rs`, `community_triggers.rs`)

**Tables:**

- `community_profiles`, `community_spaces`, `community_members`
- `community_posts`, `community_comments`, `community_events`
- `community_leaderboard`, `community_analytics`

---

## Forms (`src-tauri/src/db/schema/forms.rs`)

**Tables:**

- `forms`, `questions`, `submissions`, `form_analytics`

---

## Jobs (`src-tauri/src/db/schema/jobs.rs`)

**Tables:**

- `job_listings`, `job_applications`

---

## Social Media & Social Agent (`src-tauri/src/db/schema/social.rs`)

**Tables (17) & Views (2):**

- `social_accounts` — Connected social accounts (`platform`, `platform_username`, `follower_count`, `token_status`, `default_timezone`, `dm_opt_out_keyword`, `is_connected`, `is_active`, `metrics_synced_at`)
- `social_account_connections` — Dual-provider link table allowing both **Composio** (`is_primary = 1`) and **Zernio** (`is_primary = 0`) per social account (`external_account_id`)
- `social_post_groups` & `social_posts` — Cross-platform post groups, local drafts, scheduled/queued/published posts (`media_items`, `approval_status`, `source`, `source_id`, `ai_generated`, `ai_labeled`, `ai_label`, `hidden`, `scheduled_via`, `idempotency_key`)
- `social_post_analytics` & `social_analytics` — Per-post metrics (`likes`, `comments`, `shares`, `saves`, `impressions`, `reach`, `engagement_rate` bps) and per-account rollups (`last_synced_at`)
- `social_queue` — Recurring weekly queue slots (`day_of_week`, `time_of_day`, `timezone`, `zernio_slot_id`) mirrored with Zernio `/v1/queue`
- `social_conversations` & `social_messages` — Unified DM, post comment, WhatsApp, and Google Business Profile review threads (`crm_contact_id`, `rating`, `review_title`, `agent_draft`, `agent_sentiment`, `agent_suggested_action`, `agent_processed`, `approval_status`, `replied_by`, `updated_by` approving human)
- `social_labels` & `social_conversation_labels` — Triage labels for social inbox threads
- `social_automations` & `social_automation_logs` — Content/product repurpose triggers (`new_blog_post`, `new_product`) and DM keyword automations
- `social_sequences`, `social_sequence_steps`, `social_sequence_enrollments` & `social_sequence_step_analytics` — Multi-step branching DM drip sequences with `opted_out` / `dm_opt_out_keyword` (`STOP`) compliance
- `social_broadcasts` — Draft/scheduled DM broadcast campaigns gated by explicit human approval
- `social_competitors` & `social_competitor_posts` — Tracked competitor profiles, captured post snippets, AI hook/CTA/topic/score extraction (`ai_score`)
- **Views:** `social_analytics_view` and `social_posts_analytics_view` (last-30d rollups & `ai_label_breakdown`)

---

## AI Agents & Autonomous System (`src-tauri/src/db/schema/agents.rs`)

**Tables (8):**

- `agent_analytics` — Usage & cost aggregation per profile (sessions, messages, tokens, estimated spend, rolling 7d/30d/12m arrays, provider/model/tool breakdowns)
- `agent_chat_sessions` — Conversation, routine, delegation, and terminal threads (`agent_id`, `group_id`, `title`, `summary`, `mode`: `hosted | cli | pty`, `domain`, `cli_resume_ref`, token/cost tallies, `is_pinned`, `is_saved`)
- `agent_chat_messages` — Ordered conversation message history (`role`, `content`, `tool_calls_json`, `sender_agent_id`, `sender_name`, `metadata_json`, timestamps)
- `agent_commands` — Built-in and custom slash commands (`slash`, `prompt_template`, `domain_tags`, `cms_id`, `cms_slug`, `required_tools`, `is_builtin`)
- `brand_foundation` — Brand identity, brand voice, working style, and strategic business goals per profile
- `agents` — Agent, Bot (`is_bot = 1`), & Automation (`is_bot = 0`) definitions (`name`, `slug`, `description`, `role`, `domain`, `mode` `'chat' | 'cli'`, `provider`, `model`, `system_prompt`, `user_prompt`, `allowed_tools`, `approval_mode`, `max_steps`, `handoff_targets`, optional hybrid `flow_steps`, `trigger_type`, `schedule_cron`, `schedule_tz` (explicit IANA zone), `trigger_config` (`webhook_token_hash`, `activated_at`, `allowlist`, `auto_paused_at`, `auto_paused_reason`, `routine_max_cost_per_run`, `routine_daily_spend_cap`), `workflow_name`, `is_active`, `is_published` (`0` = App only, `1` = App + Cloud), `memory`, `cms_id`, `cms_slug`, `image_url`, `is_archived`, lifetime rollups `total_runs` / `total_tokens` / `total_cost`, `last_run_at`, `next_run_at`)
- `bot_groups` — Multi-bot rooms (`name`, `description`, `member_ids`, `lead_agent_id`, `routing_mode`, `max_auto_turns`, `is_archived`)
- `agent_tasks` — Queued/scheduled/webhook/handoff/local-delayed runs (`task_type`: `automation`, `bot_routine`, `bot_delegation`, `bot_approval`, `worker_mcp_approval`, `idempotency_fence`), Cloudflare Workflow instances (`workflow_instance_id`, `wait_event_type`, `parent_task_id`, `source_id`, `idempotency_key` cron/slot dedupe lock via `idx_agent_tasks_idem`), human-in-the-loop approval gates (`status`: `pending`, `delayed`, `running`, `completed`, `failed`, `awaiting_approval`, `approved`, `rejected`), per-run token/cost ledger (`provider_used`, `model_used`, `tokens_in`, `tokens_out`, `cost`), compact step JSON logs / delegation context JSON (`input` / `output`), credential-free `error`, and unified notification feed (`is_read`, auto-pruned for terminal rows older than 120 days)

---

## Artifacts Studio (`src-tauri/src/db/schema/artifacts.rs`)

**Table (`1` + `3` indexes):**

- `artifacts` — Self-contained HTML/CSS/JS creative & analytical deliverables (`type`: `'slides' | 'report' | 'video' | 'carousel'`, `name`, `description`, `domain`, `cms_id`, `cms_slug`, `thumbnail_url`, `html`, `css`, `js`, `schema`, `metadata`, `source`, `source_id`, `source_type`, `collection`, `agent_id`, `session_id`, optimistic concurrency `rev`, single-step undo `prev_html`, public URL `slug`, `is_published`, `is_archived`, `published_html`, `published_at`, `export_url`, timestamps)
  - Indexes: `idx_artifacts_profile` (`profile_id, is_archived, type, updated_at DESC`), `idx_artifacts_domain` (`profile_id, domain, cms_id, updated_at DESC`), unique `idx_artifacts_slug` (`profile_id, slug WHERE slug IS NOT NULL`).

---

## Affiliate Program (`src-tauri/src/db/schema/affiliate.rs`)

**Tables:**

- `user_affiliate_programs`, `user_affiliate_commissions`, `user_affiliate_payouts`

---

## Email & Tracking (`src-tauri/src/db/schema/email.rs`)

**Tables:**

- `email_templates`, `email_campaigns`, `email_tracking_events`, `email_tracking_stats`

---

## Unified Inbox & Inbox Agent (`src-tauri/src/db/schema/inbox.rs`)

**Tables (7):**

- `inbox_mailboxes` — Connected Gmail, Outlook, IMAP, hosted Cloudflare Email Routing, and alias mailboxes (`purpose`: `'general' | 'agent'`, `agent_access`: `'none' | 'triage' | 'draft' | 'send_auto'`, `inbound_policy` / `outbound_policy`, `send_provider`: `'provider' | 'ses' | 'cf_email' | 'smtp'`, `daily_send_cap`, `sync_cursor`)
- `inbox_threads` — Multi-mailbox conversation threads tracking the Reply Zero state machine (`state`: `'none' | 'needs_reply' | 'awaiting' | 'done' | 'snoozed'`, `snoozed_until`, `category`, `labels_json`, `linked_entity_type`, `linked_entity_id`, `agent_summary`, `replied_by`, `replied_at`)
- `inbox_messages` — Individual inbound/outbound messages & agent drafts (`direction`: `'in' | 'out'`, `author`: `'external' | 'human' | 'agent' | 'rule'`, `body_status`, `raw_r2_key`, `send_status`, `send_after`, `screen_status`, `contact_id`, `updated_at`)
- `inbox_attachments` — Attachment metadata pointing to private Cloudflare R2 (`businesskit-inbox` under `att/<msg_id>/...`, `storage = 'r2'`, `r2_key`, accessible via `inbox_download_attachment` or temporary SigV4 signed `inbox_create_attachment_share_link`, never public CDN URLs) or on-demand provider attachment IDs (`storage = 'provider'`)
- `inbox_rules` — Plain-English triage & automation rules per mailbox or profile (`prompt`, `conditions_json`, `learned_patterns_json`, `actions_json`, `is_enabled`, `sort_order`)
- `inbox_rule_executions` — Dry-run (`is_dry_run`) and live rule execution logs for Rules v2 `Test` / `Test All` and `Fix` feedback loops
- `inbox_address_rules` — Allowlist/blocklist/suppression address patterns (`direction`, `action`, `reason`, `source`)

---

## Feedback & Reviews (`src-tauri/src/db/schema/feedback.rs`, `review.rs`)

**Tables:**

- `feedback_boards`, `feedback_posts`, `feedback_votes`
- `reviews`, `review_analytics`

---

## Google Search Console & Ads (`src-tauri/src/db/schema/gsc.rs`, `ads.rs`)

**Tables:**

- `gsc_sites`, `gsc_analytics`
- `ads_campaigns`, `ads_analytics`

---

## Chat & Voice Assistants (`src-tauri/src/db/schema/chat_agent.rs`, `voice_calls.rs`)

**Tables:**

- `chat_conversations`, `chat_messages`
- `voice_calls`, `voice_call_analytics`
