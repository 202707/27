# PO-AUDIT-REPORT.md — BusinessKit PO / Purchasing / AP Automation Audit

**Mode:** Read-only audit per [PO-AUDIT.md](file:///Users/2.o/businesskit/PO-AUDIT.md). No existing files modified, no DB writes, no network calls.  
**DB inspection note:** Production uses remote Turso Cloud (`TursoConn`). All three local SQLite files (`src-tauri/businesskit.db`, `src-tauri/centraldb.sqlite`, `src-tauri/user_db.sqlite`) returned empty output from `sqlite3 -readonly ... ".tables"`. All table evidence below is from DDL in `src-tauri/src/db/schema/*.rs`.  
**No design proposals are included in this report.**

---

## 1. Audit Table (A1–K2)

| ID | Status | Evidence | Notes (max 3 lines) |
|---|---|---|---|
| **A1** | **PARTIAL** | `src-tauri/src/db/schema/shop-ops.rs:365-374,385,401`; `src-tauri/src/commands/shop/billing.rs:361-368,1279,2881,2993,3030,3053`; `src-tauri/src/commands/shop/stock.rs:620,676`; `src-tauri/src/commands/shop/stays.rs:1428`; `src-tauri/src/commands/fin/journal.rs:508-793`; `src-tauri/src/commands/fin/tax.rs:782,909`; `src-tauri/src/commands/fin/gst.rs:156,241` | Schema comment lists `invoice \| purchase_order \| goods_receipt \| sales_order \| challan \| delivery_note \| credit_note \| debit_note \| estimate \| proforma \| return \| job_order`, hospitality (`booking \| checkin \| checkout \| kot \| folio_charge`), finance (`payment \| receipt \| journal \| expense`), and statuses `draft \| confirmed \| partial \| paid \| cancelled \| void`. No SQL `CHECK` constraint enforces either. Code inserts `goods_receipt`, `invoice`, `checkout` (plus billing accepts `job_order`, `estimate`, `proforma`, `sales_order`) and uses extra statuses `invoiced`, `rejected`, `pending_approval`. `purchase_order` and `vendor_bill` appear only in `journal.rs`/`tax.rs`/`gst.rs` queries; `rfq`, `requisition`, `vendor_quote`, `challan` (as doc), `delivery_note` have zero command implementations (`tds.rs` `challan_no` is tax deposit challan). |
| **A2** | **MISSING** | `src-tauri/src/db/schema/shop-ops.rs:380-433` (`shop_documents`); `src-tauri/src/commands/shop/billing.rs:162,182,1051-1059,2658` | No `parent_doc_id`, `source_doc_id`, `customer_po_number`, `requested_delivery_date`, or `ship_to` columns exist. Only `ref_number` (vendor bill/order #), `vendor_bill_date`, `due_date`, `doc_date`, `media_id`, `customer_id`, `vendor_id`, `warehouse_id`, `transporter_name`, `lr_number`, `vehicle_number`, and untyped `meta TEXT DEFAULT '{}'` exist. `sales_order_id` exists only on the Rust input struct to update the SO status to `'invoiced'` — it is not persisted as a FK column on the invoice. |
| **A3** | **PARTIAL** | `src-tauri/src/commands/shop/billing.rs:361-390`; `src-tauri/src/commands/shop/stock.rs:617-631`; `src-tauri/src/commands/agents/tools/shop.rs:138-152,1050-1066,1324-1340`; `src-tauri/src/db/schema/shop-ops.rs:448-449` | Unique index `idx_shop_documents_number` enforces uniqueness on `(profile_id, doc_type, doc_number)`. Billing and agent invoice tools use `MAX(CAST(SUBSTR(doc_number, len+2) AS INTEGER)) + 1` per `(profile_id, doc_type)` (`INV-`, `JOB-`, `EST-`, `PRO-`, `SO-`), with no sequence table or lock (concurrent race possible). `shop_receive_stock` and `inventory_receive_purchase_invoice` use `COUNT(*) + 1` (`GR-{:04}`), which collides after any deletion or gap. |
| **A4** | **PARTIAL** | `src-tauri/src/db/schema/shop-ops.rs:458-492` (`shop_document_lines`) | Has `qty`, `free_qty`, `unit_id`, `pack_size`, `conversion_factor`, `unit_price`, `unit_cost`, `landing_cost`, `mrp`, `scheme_on`, `scheme_free`, `discount_pct`, `discount_amt`, `taxable_amt`, `tax_rate_id`, `tax_rate_pct`, `tax_inclusive`, `tax_amount`, `tax_breakdown`, `line_meta`, `pricing_snapshot`, `line_total`. Has NO `qty_ordered`, `qty_received`, `qty_billed`, `qty_shipped`, or `source_line_id` columns to track ordered vs received vs billed. |
| **A5** | **PARTIAL** | `src-tauri/src/db/schema/shop-ops.rs:157-196` (`shop_customers`), `271-302` (`shop_vendors`), `311-324` (`shop_vendor_items`) | `shop_vendors` has `contact_id`, `name`, `phone`, `email`, `gstin`, `pan`, `payment_terms`, `credit_limit`, `credit_used`, `lead_time_days`, `address`, `bank_details`, `rating`, `gst_compliance_rating`, `on_time_pct`, `defect_rate_pct`, `price_variance_pct`, `dl_no`. `shop_vendor_items` has `vendor_sku`, `purchase_price`, `min_order_qty`, `lead_time_days`, `is_preferred` (unique on `(vendor_id, item_id)`). `shop_customers` has NO customer-specific item code column and no `shop_customer_items` table exists. |
| **A6** | **FOUND** | `src-tauri/src/db/schema/shop-ops.rs:157-622`; `src-tauri/src/commands/shop/payments.rs:21-29` (`normalize_payment_ts`) | All money fields are `REAL` (floating-point major currency units, default `currency = 'INR'`, `exchange_rate = 1`). All timestamps are `INTEGER` Unix epoch seconds (`strftime('%s','now')` / `unixepoch()`), except `normalize_payment_ts` defensively divides values `> 20_000_000_000` by `1000` to handle ms inputs from UI. |
| **A7** | **FOUND** | `grep -rnE "purchase_order\|\bpo_\|rfq\|requisition\|three_way\|vendor_bill\|bill_match\|tolerance"` across `src-tauri/src`, `src`, `businesskit-agent/src`, `businesskit-web/src` (+ extra check on `businesskit-agent/{agents,commands,skills,tools.json}`) | **28 hits across 10 files** (0 hits in `businesskit-web/src`; 0 extra hits in `businesskit-agent/{agents,commands,skills,tools.json}`). Full hit list reproduced verbatim in [Appendix A](#appendix-a-a7-grep-output-verbatim). Only `purchase_order`, `vendor_bill`, and `vendor_bill_date` appear; zero hits for `po_`, `rfq`, `requisition`, `three_way`, `bill_match`, or `tolerance`. |
| **B1** | **FOUND** (receipt only) | `src-tauri/src/commands/shop/stock.rs:595-984` (`shop_receive_stock`), `1881-2100` (`shop_update_receive_stock`); `src-tauri/src/commands/agents/tools/shop.rs:66-784` (`inventory_receive_purchase_invoice`) | A "purchase invoice" is stored only as a `shop_documents` row with `doc_type = 'goods_receipt'` (`stock.rs:676`, `tools/shop.rs:687`), NOT a separate `vendor_bill` or `purchase_order` document. Receipt creates `shop_stock_ledger` (`movement_type = 'purchase'`), optional `shop_item_batches`, `shop_document_lines`, updates `shop_items` cost/price/MRP/pack/scheme, and writes `shop_document_payments` if `amount_paid > 0`. |
| **B2** | **PARTIAL** | `src-tauri/src/commands/shop/stock.rs:788-984`; `src-tauri/src/commands/shop/payments.rs:569-592`; `src-tauri/src/commands/fin/journal.rs:601-638`; `src-tauri/src/commands/fin/gst.rs:219-290` (`fin_get_vendor_itc_summary`) | On receipt, `shop_receive_stock` posts to `shop_stock_ledger` and (if upfront paid) `shop_document_payments`; it **never calls `post_document_to_journal`**, so no AP liability or Inventory Asset journal entry is created automatically. Vendor installment payments (`payments.rs:569-592`) DO post DR AP (`2001`) / CR Cash (`1001`) or Bank (`1002`). `fin_get_vendor_itc_summary` reads from `shop_vendors LEFT JOIN shop_documents` (`doc_type IN ('purchase_order','goods_receipt','vendor_bill','expense')`, `status IN ('confirmed','paid','partial')`) plus `fin_journal_lines` debits on account codes `'1310'`, `'1320'`, `'1330'`. |
| **B3** | **PARTIAL** | `src-tauri/src/commands/shop/payments.rs:471-616` (`record_vendor_payment_inner`, `shop_record_vendor_payment`); `src-tauri/src/commands/fin/reports.rs:166,225,255,382,918`; `src-tauri/src/commands/shop/vendors.rs:230-315` | Partial/installment vendor payments against `goods_receipt` exist (`shop_record_vendor_payment`). No AP aging report (30/60/90-day buckets) exists in `fin/reports.rs` or `shop/`. Note: `shop_get_vendor_detail` (`vendors.rs:294-301`) matches recent receipts via `notes LIKE 'Vendor: NAME%'` instead of `vendor_id`. |
| **B4** | **MISSING** | `src-tauri/src/commands/shop/stock.rs:671,684,2078,2091`; `src-tauri/src/commands/agents/tools/shop.rs:687`; `src-tauri/src/db/schema/shop-ops.rs:434-449` | `ref_number` (vendor invoice #) is stored verbatim with no uniqueness index and no duplicate `(profile_id, vendor_id, ref_number)` check in `shop_receive_stock`, `shop_update_receive_stock`, or `inventory_receive_purchase_invoice`. Duplicate vendor invoices are accepted silently. |
| **C1** | **FOUND** | `src-tauri/src/commands/shop/billing.rs:2835-2970` (`shop_list_sales_orders`), `2982-3035` (`shop_convert_sales_order_to_invoice`), `3038-3060` (`shop_reject_sales_order`); grep of `shop_orders` across `src-tauri/src/` | Both `shop_list_sales_orders` and `shop_convert_sales_order_to_invoice` use **`shop_documents`** (`doc_type IN ('sales_order', 'order')` or `channel = 'online' AND doc_type != 'invoice'`), NOT `shop_orders`. `shop_orders` has zero Rust query/insert references outside DDL comments (`shop-ops.rs:541`). |
| **C2** | **PARTIAL** | `src-tauri/src/commands/shop/billing.rs:874-1048`; `src-tauri/src/commands/shop/stock.rs:2333-2372` (`shop_get_b2b_hold_stats`) | `shop_create_invoice` (`billing.rs:874`) deducts stock immediately for **any** `final_status != "draft"` regardless of `doc_type` (no separate reserve/allocate ledger movement). `shop_get_b2b_hold_stats` dynamically sums `l.qty + COALESCE(l.free_qty, 0.0)` on open `sales_order`/`order` rows in `shop_documents` as a read-only hold stat; `inventory_get_levels` does not subtract it. |
| **C3** | **MISSING** | `src-tauri/src/commands/shop/variants.rs:56,106,151,217,295,401,545`; `src-tauri/src/db/schema/shop.rs:171,298`; `src-tauri/src/commands/shop/billing.rs:3029-3032` | `allow_backorder` exists on `shop_items`/`shop_item_variants` (CRUD only) and is never read by billing/stock logic. No backorder queue, partial shipment, or partial SO→invoice conversion exists; converting a SO always marks the entire SO `status = 'invoiced'` (`billing.rs:1055,3030`). |
| **C4** | **MISSING** | `src-tauri/src/commands/shop/customers.rs:412,759,908-941`; grep of `credit_limit`/`is_over_limit` in `src-tauri/src/commands/shop/billing.rs` | `credit_limit` and `credit_used` (opening `credit_used` + unpaid invoice dues) and `is_over_limit` are computed for display in `customers.rs`. Zero checks or blocks against `credit_limit` exist during invoice/SO creation in `billing.rs` or agent tools. |
| **C5** | **PARTIAL** | `src-tauri/src/commands/shop/restaurant.rs:1236-1495` (`shop_ingest_aggregator_order`) | Usable pattern for idempotency (`(profile_id, 'invoice', prefix+order_id)` check, returns `is_duplicate: true`), customer find-or-create by `phone`, and tax-regime split. Weak as a direct PO template because it hardcodes `doc_type='invoice'`, `status='confirmed'`, `amount_due=0`, skips line-item matching/stock ledger, and posts aggregator commission expenses (`5350`/`1250`). |
| **D1** | **FOUND** | UI: `src/components/agents/AgentChatSidebar.tsx:1093-1111,1522-1580,2473`, `src/routes/dashboard/agents/index.tsx:1394-1412,1817-1882,3123` (`FileReader.readAsDataURL`). IPC: `src/lib/ipc.ts:492-496` → `src-tauri/src/commands/agents/chat.rs:1516,1694-1991` (`send_chat_message`, `execute_chat_turn_core`). Storage: `src-tauri/src/commands/media.rs:740-885` (`upload_invoice_attachment`: `~/.businesskit/media` → Webflow → R2 → local + `media` row). Prompt: `src-tauri/src/commands/agents/prompts/shop.rs:6-50`. Schema/impl: `tools/mod.rs:66-120`, `tools/shop.rs:66-784`. Provider: `chat.rs:26-27,225-546` (defaults `google/gemini-3.5-flash-lite` on OpenRouter, `claude-haiku-5-5` on Anthropic). | No dedicated OCR/extractor pipeline; chat loop sends base64 inline to the active LLM. Anthropic uses `{type:"document",source:{type:"base64",media_type:"application/pdf"}}` / `{type:"image",...}` (`chat.rs:1944-1974`); OpenAI-compatible providers (OpenRouter/Gemini/OpenAI) send ALL attachments including PDFs as `{type:"image_url",image_url:{url:"data:{mime};base64,..."}}` (`chat.rs:1975-1991`). Validation checks only required tool fields (`vendor_name`, non-empty `line_items`, `item` per line in `tools/shop.rs:74-104,179-185`). |
| **D2** | **MISSING** | `src-tauri/src/commands/agents/tools/mod.rs:70-119`; `src-tauri/src/commands/agents/prompts/shop.rs:34-40`; `src-tauri/src/commands/agents/chat.rs:1944-1991` | Zero per-field confidence or bounding-box/page/source-location fields in prompt or schema. No PDF splitting or page-by-page loop; raw PDF base64 is sent as one block and `inventory_receive_purchase_invoice` accepts a single `vendor_name`/`invoice_number` object per call. |
| **D3** | **MISSING** (writes directly) | `src-tauri/src/commands/agents/tools/shop.rs:497,656-733`; `src-tauri/src/commands/agents/chat.rs:2151-2300`; `src-tauri/src/commands/agents/tools/helpers.rs:36-80,130-260` | Writes directly with NO human review or draft state: inserts `shop_documents` (`doc_type='goods_receipt'`, `status='paid'` or `'confirmed'`), appends `shop_stock_ledger` (`'purchase'`), creates batches, updates `shop_items` prices/cost/MRP, auto-creates missing vendors/items silently, and inserts payment if paid. |
| **D4** | **FOUND** (Desktop only) | Desktop: `src-tauri/src/commands/agents/chat.rs:1621-1667,1869-1991`. Worker: `businesskit-web/src/automation/llm.ts:16-22,282-389` (`CloudLlmMessage.content: string`), `runner.ts:703-775` (0 grep hits for `attachment\|pdf\|image\|base64\|document\|vision\|inline_data\|image_url` in `businesskit-web/src/automation/`). | **Automations cannot read PDFs or images when the desktop app is closed.** Worker `callCloudLlm` only accepts plain-string `content` messages (no multimodal blocks). Additionally, `chat.rs:1621-1667` (`cli:*` providers) ignores `attachment` even on desktop. |
| **D5** | **PARTIAL** | `AgentChatSidebar.tsx:1093-1111`; `routes/dashboard/agents/index.tsx:1394-1412`; `chat.rs:25,557,947,2086-2093,2151-2165,2646`; `src-tauri/src/db/turso.rs:130-131`; `src-tauri/src/commands/inbox/provider.rs:7323-7325` | No file-size limit, page-count limit, or per-document cost cap on invoice uploads (routine cost ceiling `DEFAULT_ROUTINE_MAX_COST_PER_RUN_USD` estimates text tokens only, not PDF/image cost). Anthropic `max_tokens = 4096` (`chat.rs:947`), `MAX_TOOL_ITERS = 8`, HTTP timeout = `180s` (`turso.rs:131`), `complete_text_with_profile_ai` = `60s`, `run_headless_ai_step` = `120s`. Separate inbox R2 auto-file caps are 10 MiB/file, 50/day, 100 MiB/day. |
| **D6** | **MISSING** | `src-tauri/src/commands/agents/chat.rs:58-64,1871-1888` (`AttachmentPayload`); `tools/inbox.rs:804-860` (`inbox_tool_save_attachments`); `local_runner.rs:1128-1129,1626-1627` | Cannot invoke invoice reading with an `inbox_attachments` row or R2 key. `chat.rs` accepts only inline `data_base64` via `AttachmentPayload`; `inbox_attachments` is never referenced in `chat.rs`, `media.rs`, `tools/shop.rs`, or `businesskit-web/src/`. |
| **E1** | **PARTIAL** | `src-tauri/src/commands/agents/tools/helpers.rs:130-173` (`resolve_or_create_item_with_params`); `tools/shop.rs:1429,1728`; `businesskit-agent/src/tools/shop.ts:223,334,415,725`; `src-tauri/src/commands/shop/stock.rs:1384-1410` (`shop_find_item_by_barcode`) | Agent tools match `shop_items` by `sku = ? OR id = ? OR LOWER(name) = LOWER(?) OR name LIKE '%?%'` (Rust also checks `shop_item_variants` by `sku`/`name`). NO fuzzy matching (Levenshtein/Jaro/trigram), NO barcode lookup, NO `shop_vendor_items` lookup; unmatched items are auto-created. `shop_find_item_by_barcode` does exact `shop_barcodes` lookup for POS only. |
| **E2** | **PARTIAL** | `tools/helpers.rs:36-80` (`resolve_or_create_vendor`); `tools/shop.ts:160,546,683`; `tools/shop.rs:1025,1293-1295`; `src-tauri/src/commands/shop/customers.rs:505-534,786-806`; `vendors.rs:188-260` | Agent vendor lookup matches **name only** (`LOWER(name) = LOWER(?) OR name LIKE '%?%'`), ignoring `email`, `gstin`, `pan`, and auto-creates on miss. Rust agent customer lookup checks `id`, `name`, `email`, and (`shop_create_new_bill` only) `phone` — NO `gstin`/`pan` (TS checks name only). `shop_search_customers` (`customers.rs:517`) searches `gstin LIKE ?` (no `pan`/`email`); `shop_vendors` has no search command by email/tax id. |
| **E3** | **FOUND** | `src-tauri/src/commands/shop/price_lists.rs:234-313` (`shop_resolve_item_price`, registered `src-tauri/src/lib.rs:1555`) | Tauri IPC command only (not an agent/MCP tool). Resolves `price_list_id` from `shop_customers` (fallback `crm_contacts`), fetches active `shop_price_lists` (`price_list_items` JSON map + `discount_pct`), returns exact JSON override `map[item_id]` if present else `max(0, base_price * (1 - discount_pct / 100))`. |
| **F1** | **PARTIAL** | Worker: `businesskit-web/src/automation/actions.ts:20-44,206-218,346-400`, `runner.ts:418,705,843-947`. Desktop: `src-tauri/src/commands/agents/local_runner.rs:226,1122-1131,1158-1168`, `tools/mod.rs:2577-2585`. | `flow_steps` `action` steps can call Shop tools via aliases (`shop.create_bill`, `shop.add_stock`, `shop.low_stock`, `invoice.create`, `invoice.send`) or canonical names. **Allowlist gap:** Worker `runner.ts:926` checks only global `WORKER_ALLOWED_TOOLS`, NOT per-automation `loaded.allowedTools`; `ai` steps (`runner.ts:705`) pass `undefined` (no tools) if `s.allowedTools` is omitted. Desktop `local_runner.rs:1158-1168` falls back to `agent.allowed_tools` on `ai` steps; `action` steps call `execute_canonical_action` → `tools::execute` directly. |
| **F2** | **FOUND** | `businesskit-agent/tools.json` (**132 tools** total); `businesskit-agent/src/tools/shop.ts:32,309,388,471,516,597,636`; `businesskit-web/src/automation/actions.ts:206-218,379-391`; `routes.ts:207-300`; `tools/mod.rs:68,123,141,159,171,196,209` | All **7 Shop tools** carry `"surfaces": ["app", "repo", "worker"]` and are in `WORKER_ALLOWED_TOOLS` (plus `crm_get_client_billing`). Default `ai`-step fallback (`actions.ts:379-391`) includes only `inventory_get_levels`. Shop Tauri IPC commands (`shop_resolve_item_price`, `shop_find_item_by_barcode`, `shop_search_customers`, etc.) are desktop-only. *(Note: `tools.json` currently has 132 entries, not 128 as stated in `README.md`.)* |
| **F3** | **FOUND** (`invoice_send` only) | Worker: `businesskit-web/src/automation/actions.ts:50-63` (`SEND_CLASS_ACTIONS`), `97-111` (`requiresApprovalBeforeAction`). Desktop: `src-tauri/src/commands/agents/local_runner.rs:101-118` (`is_send_class_action`). | Only **`invoice_send`** is in `SEND_CLASS_ACTIONS` / `is_send_class_action`. `inventory_receive_purchase_invoice`, `inventory_add_stock`, `product_update_pricing`, `invoice_create`, and `shop_create_new_bill` are NOT approval-gated under `ask` mode (only under `always_ask`). |
| **F4** | **MISSING** | `businesskit-web/src/email-worker/index.ts:252-270,429-481,483-578`; `businesskit-web/wrangler.email.jsonc:1-48`; `businesskit-web/src/automation/types.ts:12-26`; `llm.ts:16-22,282-389` | `handleEmail` saves raw `.eml` to `raw/{msgId}.eml` in `INBOX_BUCKET`, inserts `has_attachments = 0` (`index.ts:441`), and triggers `event='inbox_message_received'` with `{message_id, thread_id, mailbox_id, from, to, subject, snippet}` — **no body, no attachment list, no `r2_key`, no bytes**. `AutomationEnv` has no R2 binding, `wrangler.email.jsonc` lacks `AGENT_WORKFLOW`, and `callCloudLlm` takes string-only messages. |
| **F5** | **PARTIAL** | `businesskit-web/wrangler.jsonc:1-94`; `wrangler.email.jsonc:1-48`; `src/automation/routes.ts:56,89-91,161-164`; `actions.ts:183,220-225`; `runner.ts:440,520,730,813,865,920-922` | No explicit `limits` (CPU/memory/subrequests) configured in `wrangler.jsonc` or `wrangler.email.jsonc`; no `1 MiB` step-result constant appears in code. Code caps: webhook body 32 KB (`routes.ts:56`), webhook inline trigger 4 KB (`routes.ts:162`), HTTP action response 64 KB (`actions.ts:183`), tool result truncation 4000 chars / max 32,768 (`actions.ts:223-225`), step timeouts 2–5 min. |
| **G1** | **PARTIAL** | `src-tauri/src/db/schema/agents.rs:55-81` (`AGENT_TASKS_CREATE_SQL`); `src-tauri/src/commands/agents/tasks.rs:57-82,721-730` | Generic TEXT columns `input` (stores JSON `{tool, args, reason, sources}`), `output`, `task_type`, `source_id`, `idempotency_key` can hold a proposed document JSON plus attachment pointer string. No dedicated media/attachment FK column or typed before/after diff column. Verbatim DDL in [Section 5](#5-verbatim-ddl-excerpts). |
| **G2** | **PARTIAL** | `src/components/agents/NotificationBell.tsx:720-778`; `src/routes/dashboard/agents/notifications/index.tsx:672-755`; `src/components/automations/RunHistorySlideOver.tsx:390-428`; `src/routes/dashboard/agents/bots/index.tsx:3689-3729` | No reusable `ApprovalCard` component exists. Existing cards render `agentId`, status, `title`, `reason`/`output`/`error`, optional `sources` links, and Approve/Reject buttons calling `resolveAgentApproval` (bots card adds `<pre class="bots-approval-args">` JSON dump). None render original vs prepared side by side. |
| **G3** | **PARTIAL** | `src-tauri/src/db/schema/shop-ops.rs:383-384,428-430,1288-1310`; `billing.rs:2193-2197`; `stock.rs:2083-2087`; `demo.rs:86`; `provision.rs:723-730`; `mcp_server.rs:384-432` | `shop_documents` tracks `user_id`, `updated_by`, `is_modified`, `modified_at`, `modified_by` — no before/after values. `demo_bills` stores `lines_snapshot` for demo/modified bill actions. No DB `audit` table exists under `src-tauri/src/db/schema/` (`team_activity_log` in `provision.rs:723-730`; `social_automation_logs` in `social.rs:747`). File-based MCP write audit log exists at `~/.businesskit/profiles/{id}/mcp_audit.log`. |
| **G4** | **FOUND** (delete guarded; no void cmd) | `src-tauri/src/commands/shop/billing.rs:1149-1200` (`shop_delete_invoice`), `1627-1629` (`shop_update_invoice`), `3038-3060` (`shop_reject_sales_order`); `restaurant.rs:1739` (`shop_cancel_aggregator_order`) | `shop_delete_invoice` checks `SELECT status FROM shop_documents ...` and errors if `status != "draft"`; deletes ledger rows, lines, then doc `WHERE ... AND status = 'draft'`. `shop_update_invoice` blocks editing `cancelled` invoices. No dedicated `shop_void_invoice` / `shop_cancel_invoice` command exists. |
| **G5** | **MISSING** | `src-tauri/src/rbac.rs:1-126` (`TeamAccessRow`, `get_my_access`, `get_user_access`, `require_app_access!`); `src-tauri/src/db/provision.rs:713-721` (`team_access`) | Role hierarchy is `owner (4) > manager (3) > editor (2) > viewer (1)` with `app_access: Vec<String>`. No creator≠approver separation and no amount-based approval thresholds exist. `require_app_access!` has **zero call sites** in `src-tauri/src/`. |
| **G6** | **PARTIAL** | `src-tauri/src/db/schema/shop-ops.rs:256-264` (`shop_configs`); `src-tauri/src/commands/shop/customers.rs:1597-1643,1650,1720`; `payments.rs:308`; `src-tauri/src/lib.rs:1539-1540` | Key-value JSON table `shop_configs(id, profile_id, config_key, config_val, updated_at)` with unique index `(profile_id, config_key)` and IPC commands `shop_get_config`/`shop_set_config` already exist. Only loyalty config helpers currently call them; no frontend UI in `src/` calls either command yet. |
| **H1** | **PARTIAL** | `src-tauri/src/commands/shop/billing.rs:230-295,402,874-1048,1636-1641`; `src-tauri/src/commands/fin/journal.rs:507-793,816-845` (`post_document_to_journal`, `fin_post_document`, `sync_shop_documents_to_journal`) | When `final_status != "draft"`, `shop_create_invoice` calls `post_document_to_journal` (soft-fail `let _ = ...`), decrements batches/variants, and writes `shop_stock_ledger` (`'sale'`). Tax comes from item/variant `tax_rate_id` or `fin_tax_configs.global_tax_rate_id`. Journal switch handles `invoice\|pos\|sales_order\|booking\|folio_charge`, `purchase_order\|goods_receipt\|vendor_bill`, `credit_note`, `debit_note`, `payment\|receipt`, `expense`; batch sync only queries `('invoice','pos','sales_order')`, and `stock.rs` never calls it. |
| **H2** | **PARTIAL** | `src-tauri/src/commands/fin/journal.rs:640-741`; `src-tauri/src/commands/fin/einvoice.rs:52-53`; `billing.rs:2231-2246,2517-2570`; `payments.rs:133-142,431-458` | `credit_note`/`debit_note` journal rules and `CRN`/`DBN` prefixes exist, but no `shop_create_credit_note` or `shop_create_debit_note` command exists. Setting an invoice to `draft`/`cancelled` in `shop_update_invoice` hard-deletes `fin_journal_lines`/`fin_journal_entries` instead of posting a reversal and does NOT auto-reverse stock (only line qty reductions insert `'return'`). Payment refunds (`amount < 0`) post DR AR / CR Cash-Bank. |
| **H3** | **FOUND** (on-hand only) | Rust: `src-tauri/src/commands/agents/tools/shop.rs:941-995` (`inventory_get_levels`). TS: `businesskit-agent/src/tools/shop.ts:471-514`. | Both compute `SUM(qty_in - qty_out)` from `shop_stock_ledger` (`quantity_on_hand` / `stock_on_hand`). Neither models reserved/allocated or incoming PO quantities. |
| **I1** | **MISSING** (bank CSV only) | `src-tauri/src/commands/fin/bank.rs:164-269` (`fin_import_bank_statement`, `fin_import_bank_statement_from_path`); `src/routes/dashboard/accounts/bank/index.tsx:48-51`; `stays.rs:1736-1830` (iCal only) | Only bank statement CSV/TXT/TSV import (`date, description, debit, credit, balance`) exists. Zero importers exist for items, customers, vendors, opening stock, opening balances, open SOs/POs, or open AP/AR. |
| **I2** | **PARTIAL** | `src/components/shop/InvoicePrintModal.tsx` (2149 lines); `src/components/shop/PurchaseInvoiceView.tsx` (2225 lines); `billing.rs:2677,2745` (`shop_open_pdf`, `shop_download_pdf`); `src/routes/dashboard/tax/gst/index.tsx:75-117`; `stays.rs:1961` | Print/PDF templates (`dotmatrix`, `thermal`, `standard`, `original` + WhatsApp share) exist for invoices and `goods_receipt`s. CSV/JSON export exists only for GST reports (plus iCal export for stays). No CSV/Excel exporters for shop docs/lists and no PO email-to-vendor command or `mailto:` exist. |
| **I3** | **MISSING** | `src-tauri/src/commands/fin/accounts.rs:369` (`ensure_default_accounts`); `expenses.rs:42-63`; `journal.rs:124-150,507-793` | No Sage/Epicor/NetSuite/Tally/QuickBooks migration, COA-mapping, or tax-code-mapping helpers exist. Only hardcoded default account seeding and hardcoded `doc_type`→code resolution exist. |
| **J1** | **FOUND** | Rust: `src-tauri/src/commands/agents/tools/mod.rs:67,122,140,158,170,195,208` (dispatch `2579-2585`). TS: `businesskit-agent/src/tools/shop.ts:32,309,388,471,516,597,636`. Manifest: `businesskit-agent/tools.json:10,149,196,248,272,322,349`. | **7 Shop tools** in full name parity across all 3 registries: `inventory_receive_purchase_invoice`, `product_update_pricing`, `inventory_add_stock`, `inventory_get_levels`, `invoice_create`, `invoice_send`, `shop_create_new_bill` (all `["app","repo","worker"]`). |
| **J2** | **FOUND** | See itemized list below (`invoice_create`). | Touching one write tool spans **~20 source files** across Rust tools/registry/bots/commands/local_runner/mcp_server/prompts/tests, `businesskit-agent` manifest/handlers/index/agents/commands/skills/AGENTS.md, `businesskit-web/src/automation/actions.ts` (+ built worker bundles), and 4 frontend agent UI files. |
| **K1** | **FOUND** (no PO/SO/GRN routes) | `src/routes/dashboard/shop/products/billing/index.tsx:515,533,555,592,600`; `src/routes/dashboard/shop/products/inventory/index.tsx:624,827,829`; `src/routes/dashboard/shop/vendors/index.tsx:106` | Billing route hosts both invoices and sales orders (`shop_list_sales_orders`). Inventory route hosts goods receipts (`ReceiveStockSlideOver`, `PurchaseInvoiceView`). Vendors route uses `SlideOver` + `VendorLookupSlideOver`. No dedicated `/purchase-orders`, `/goods-receipts`, or `/sales-orders` routes exist under `src/routes/dashboard/shop/`. |
| **K2** | **FOUND** | `src/components/shop/ReceiveStockSlideOver.tsx` (1953 lines); `InvoiceDetailSlideOver.tsx` (1178 lines); `NewBillModal.tsx` (5014 lines — comment notes it renders as a `SlideOver`); `CustomNewBill.tsx` (4255 lines); `OnlineOrderReviewSlideOver.tsx` (1019 lines); `InvoicePrintModal.tsx` (2149 lines); `PurchaseInvoiceView.tsx` (2225 lines) | Creation/editing/detail flows use `SlideOver`; print/preview uses full-screen Modal. Closest line-item document editors: `ReceiveStockSlideOver.tsx` (purchase/GRN lines, batch/expiry/discounts/tax/media attachment) and `CustomNewBill.tsx` (wholesale bill with inline rate/disc/qty/tax table). |

### J2 Detail — Every File Touched by `invoice_create`
- **Rust (`src-tauri/src/commands/`):** `agents/tools/shop.rs:997`, `agents/tools/mod.rs:13,170,2297,2583,2817`, `agents/bots.rs:144,307`, `agents/commands.rs:119,1403`, `agents/local_runner.rs:84`, `agents/mcp_server.rs:389`, `agents/prompts/shop.rs:12-13`, `inbox/agent.rs:548,4694,4897,4940,5847` (incl. test).
- **TS / Manifest / Worker:** `businesskit-agent/tools.json:272`, `businesskit-agent/src/tools/shop.ts:516`, `businesskit-agent/src/tools/index.ts:43`, `businesskit-web/src/automation/actions.ts:36` (plus rebuilt bundles `businesskit-web/server/entry.cloudflare-pages.js` and `businesskit-web/automation-worker/index.js`).
- **Prompts / Skills / Docs:** `businesskit-agent/agents/shop.md:14,28`, `businesskit-agent/commands/create-invoice.md:7,15,43,47`, `businesskit-agent/skills/README.md:15`, `businesskit-agent/skills/billing/SKILL.md:16,41,43`, `businesskit-agent/AGENTS.md:11,17`.
- **Frontend UI (`src/components/agents/`):** `AgentChatModal.tsx:1484,1511`, `AgentToolsPicker.tsx:76`, `ToolResultCard.tsx:40,72`, `agent-commands.ts:163,506,755`.

---

## 2. Reuse List (Existing Code with Paths)

- **Document & Operations Schema:** `src-tauri/src/db/schema/shop-ops.rs` (`shop_documents`, `shop_document_lines`, `shop_document_payments`, `shop_vendors`, `shop_vendor_items`, `shop_customers`, `shop_stock_ledger`, `shop_configs`, `demo_bills`).
- **Item Master & Pricing:** `src-tauri/src/db/schema/shop.rs` (`shop_items`, `shop_item_variants`, `shop_item_batches`, `shop_barcodes`, `shop_price_lists`), `src-tauri/src/commands/shop/price_lists.rs:234-313` (`shop_resolve_item_price`), `src-tauri/src/commands/shop/stock.rs:1384-1410` (`shop_find_item_by_barcode`).
- **Purchase Receipt & Vendor Payments:** `src-tauri/src/commands/shop/stock.rs:595,1881` (`shop_receive_stock`, `shop_update_receive_stock`), `src-tauri/src/commands/shop/payments.rs:471-616` (`record_vendor_payment_inner`, `shop_record_vendor_payment`), `src-tauri/src/commands/shop/vendors.rs`.
- **Sales Order Conversion & Idempotent Ingestion Pattern:** `src-tauri/src/commands/shop/billing.rs:2835,2982,3038` (`shop_list_sales_orders`, `shop_convert_sales_order_to_invoice`, `shop_reject_sales_order`), `src-tauri/src/commands/shop/restaurant.rs:1236` (`shop_ingest_aggregator_order` idempotency check).
- **Double-Entry Accounting & Tax ITC:** `src-tauri/src/commands/fin/journal.rs:284,601-741,816` (`post_document_to_journal`, `fin_post_document`, already has `purchase_order`/`vendor_bill`/`credit_note`/`debit_note` branches), `src-tauri/src/commands/fin/gst.rs:219` (`fin_get_vendor_itc_summary`).
- **Per-Profile Config Store:** `src-tauri/src/commands/shop/customers.rs:1597-1643` (`shop_get_config`, `shop_set_config` over `shop_configs`).
- **Media Upload & R2 Attachment Schema:** `src-tauri/src/commands/media.rs:740-885` (`upload_invoice_attachment`), `src-tauri/src/db/schema/inbox.rs:220-238` (`inbox_attachments`), `src-tauri/src/commands/agents/tools/inbox.rs:804` (`inbox_tool_save_attachments`).
- **Approval Queue & Tool Surface Plumbing:** `src-tauri/src/db/schema/agents.rs:55-81` (`agent_tasks`), `src-tauri/src/commands/agents/tasks.rs`, `src-tauri/src/commands/agents/local_runner.rs:101-118` (`is_send_class_action`), `businesskit-web/src/automation/actions.ts:50-63,97-111` (`SEND_CLASS_ACTIONS`), `src-tauri/src/commands/agents/mcp_server.rs:384-432` (`mcp_audit.log`).
- **RBAC Skeleton:** `src-tauri/src/rbac.rs:1-126` (`TeamAccessRow`, `get_my_access`, `get_user_access`, `require_app_access!`).
- **CSV Import Pattern:** `src-tauri/src/commands/fin/bank.rs:164-269` (`fin_import_bank_statement`).
- **Print/PDF & Line-Item SlideOver UI:** `src/components/shop/ReceiveStockSlideOver.tsx`, `src/components/shop/CustomNewBill.tsx`, `src/components/shop/InvoiceDetailSlideOver.tsx`, `src/components/shop/OnlineOrderReviewSlideOver.tsx`, `src/components/shop/PurchaseInvoiceView.tsx`, `src/components/shop/InvoicePrintModal.tsx`.
- **Approval UI Surfaces:** `src/components/agents/NotificationBell.tsx`, `src/routes/dashboard/agents/notifications/index.tsx`, `src/components/automations/RunHistorySlideOver.tsx`, `src/routes/dashboard/agents/bots/index.tsx`.

---

## 3. Top 5 Blockers (Ranked)

1. **Missing ERP Document Chain, Line Quantities, Linking, Duplicate Detection & Receipt Accounting:** `shop_documents` has no `parent_doc_id`/`source_doc_id`, `customer_po_number`, `requested_delivery_date`, or `ship_to`; `shop_document_lines` lacks `qty_ordered`/`qty_received`/`qty_billed`; no `purchase_order`, `vendor_bill`, `rfq`, `requisition`, `delivery_note`, or `credit_note`/`debit_note` creation commands exist; no duplicate `(profile_id, vendor_id, ref_number)` guard exists; `GR-` numbering uses collision-prone `COUNT(*) + 1` (`stock.rs:618-631`); and `shop_receive_stock` posts zero journal entries (`stock.rs` never calls `post_document_to_journal`).
2. **PDF/Image Extraction Is Desktop-Only, Inline-Base64-Only, and Writes Directly Without Review or Confidence:** `chat.rs:1869-1991` cannot accept `inbox_attachments`/R2 keys, ignores attachments on `cli:*` providers, has no Worker multimodal support (`businesskit-web/src/automation/llm.ts:16-22` is string-only), has no file-size/page/cost caps or multi-invoice splitting, returns no confidence or source locations, and `inventory_receive_purchase_invoice` (`tools/shop.rs:656-733`) directly mutates stock, batches, items, and payments with no draft/approval gate.
3. **Inbound Email Automation Drops Body and Attachments:** `businesskit-web/src/email-worker/index.ts:441,472-480` stores only `raw/{msgId}.eml`, hardcodes `has_attachments = 0`, and emits no body/attachment list/`r2_key`/bytes to `inbox_message_received`. `AutomationEnv` (`types.ts:12-26`) has no R2 binding and `wrangler.email.jsonc` lacks the `AGENT_WORKFLOW` binding.
4. **No Segregation of Duties, Approval Thresholds, Immutable Void/Reverse, or Before/After Audit Trail:** `rbac.rs` has no creator≠approver enforcement or amount thresholds (`require_app_access!` has 0 call sites); only `invoice_send` is in `SEND_CLASS_ACTIONS` (all other Shop writes bypass `ask` mode); `shop_update_invoice` hard-deletes journal entries on cancel (`billing.rs:2231-2243`) without reversing stock; no DB audit table records before/after document state.
5. **Broken TS Shop Tool Parity & Missing Matching/Onboarding Primitives:** `businesskit-agent/src/tools/shop.ts:289,581,781` writes to nonexistent column `total` on `shop_documents` (DDL column is `grand_total`); agent matching lacks barcode, `shop_vendor_items`, vendor email/GSTIN/PAN lookup, and fuzzy matching while auto-creating unmatched vendors/items silently; no importers exist beyond bank CSV; no AP aging report exists; Worker `runner.ts:926` does not enforce per-automation `loaded.allowedTools` on `action` steps.

---

## 4. Open Questions

- **Live Turso Cloud schema vs local DDL:** Production Turso Cloud was not queried (read-only / no network). Local SQLite files in `src-tauri/` are empty.
- **TS `shop.ts` `total` column bug at runtime:** `businesskit-agent/src/tools/shop.ts:289,581,781` inserts into `total` instead of `grand_total`; confirm whether Turso Cloud has a legacy `total` column or if those 3 tools currently fail against production DBs.
- **Cloudflare Workers plan limits:** No `limits` (CPU, memory, subrequests) or `1 MiB` step-result constants appear in `wrangler.jsonc` / `wrangler.email.jsonc`; actual limits depend on the deployed Cloudflare account plan.
- **Provider PDF/image limits & cost:** No file-size, page-count, or token-cost caps are enforced in `chat.rs` or the upload UI; exact effective limits and per-document cost depend on the user's selected provider/model (e.g. `google/gemini-3.5-flash-lite` via OpenRouter vs `claude-haiku-5-5` via Anthropic).
- **Storefront `shop_orders` usage in `businesskit-web`:** `shop_orders` has zero Rust command references in `src-tauri/src/`, and its `businesskit-web` storefront routes were not traced end-to-end here.
- **`demo_bills` intent:** `demo_bills` records `lines_snapshot` for modified bills (`demo.rs:86`); confirm whether it is meant strictly for demo/reprint flows or also for real-invoice edit history.
- **Parity doc drift:** `README.md:52` states `businesskit-agent/tools.json` has `128` tools, whereas the file on disk currently contains **`132`** entries.

---

## 5. Verbatim DDL Excerpts

> Source: `src-tauri/src/db/schema/*.rs` (no populated local SQLite DB available for `PRAGMA table_info`).

### `shop_documents` (`src-tauri/src/db/schema/shop-ops.rs:380-449`)
```sql
CREATE TABLE IF NOT EXISTS shop_documents (
    id            TEXT PRIMARY KEY,
    profile_id    TEXT NOT NULL,
    user_id       TEXT NOT NULL DEFAULT 'owner',
    updated_by    TEXT NOT NULL DEFAULT 'owner',
    doc_type      TEXT NOT NULL,
    doc_number    TEXT NOT NULL,
    ref_number    TEXT,                         -- Vendor invoice / bill / order #
    transaction_id TEXT,                        -- Payment Txn / UTR reference ID
    payment_method TEXT,                        -- cash | upi | bank_transfer | card | credit
    media_id      TEXT,                         -- invoice screenshot / document attachment
    doc_date      INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    due_date      INTEGER,
    vendor_bill_date INTEGER,                   -- Vendor's actual invoice/bill date
    customer_id   TEXT,
    vendor_id     TEXT,
    warehouse_id  TEXT,
    location_id   TEXT,
    staff_id      TEXT,
    channel       TEXT NOT NULL DEFAULT 'dashboard',
    service_mode  TEXT NOT NULL DEFAULT 'dine_in',              -- dine_in | takeaway | delivery | drive_thru
    status        TEXT NOT NULL DEFAULT 'draft',
    currency      TEXT NOT NULL DEFAULT 'INR',
    exchange_rate REAL NOT NULL DEFAULT 1,
    subtotal      REAL NOT NULL DEFAULT 0,
    discount_amt  REAL NOT NULL DEFAULT 0,
    cash_discount_pct REAL NOT NULL DEFAULT 0,  -- Cash discount % (CD Rate)
    cash_discount_amt REAL NOT NULL DEFAULT 0,  -- Cash discount amount
    inward_expense REAL NOT NULL DEFAULT 0,     -- Inward freight, loading, octroi, and handling expenses
    taxable_amt   REAL NOT NULL DEFAULT 0,
    tax_amount    REAL NOT NULL DEFAULT 0,
    tax_breakdown TEXT NOT NULL DEFAULT '{}',
    round_off     REAL NOT NULL DEFAULT 0,
    grand_total   REAL NOT NULL DEFAULT 0,
    amount_paid   REAL NOT NULL DEFAULT 0,
    amount_due    REAL NOT NULL DEFAULT 0,
    commission_amount REAL NOT NULL DEFAULT 0,  -- Aggregator / marketplace fee on pre-tax subtotal
    profit        REAL NOT NULL DEFAULT 0,  -- SUM((unit_price - unit_cost)*qty) snapshot
    transporter_name TEXT,                  -- Transporter / Courier name
    lr_number     TEXT,                     -- Lorry Receipt (LR) / Bilty / Airway Bill No.
    vehicle_number TEXT,                    -- Vehicle / Truck registration number
    city          TEXT,                     -- snapshot from customer at billing time
    state         TEXT,
    country       TEXT,
    notes         TEXT,
    agent_notes   TEXT,
    terms         TEXT,
    meta          TEXT NOT NULL DEFAULT '{}',
    is_modified   INTEGER NOT NULL DEFAULT 0,
    modified_at   INTEGER,
    modified_by   TEXT,
    created_at    INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at    INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )
-- Indexes:
--   idx_shop_documents_profile (profile_id, doc_type)
--   idx_shop_documents_modified (profile_id, is_modified, modified_at DESC)
--   idx_shop_documents_user (profile_id, user_id)
--   idx_shop_documents_updated_by (profile_id, updated_by)
--   idx_shop_documents_customer (customer_id)
--   idx_shop_documents_vendor (vendor_id)
--   idx_shop_documents_status (profile_id, status, doc_date)
--   UNIQUE idx_shop_documents_number (profile_id, doc_type, doc_number)
```

### `shop_document_lines` (`src-tauri/src/db/schema/shop-ops.rs:458-500`)
```sql
CREATE TABLE IF NOT EXISTS shop_document_lines (
    id            TEXT PRIMARY KEY,
    profile_id    TEXT NOT NULL,
    document_id   TEXT NOT NULL,
    item_id       TEXT NOT NULL,
    variant_id    TEXT,
    batch_id      TEXT,
    imei          TEXT,
    description   TEXT,
    hsn_sac_code  TEXT,
    qty           REAL NOT NULL DEFAULT 1,
    unit_id       TEXT,
    pack_size     TEXT,                       -- Packaging spec snapshot (e.g. "15.00x1X10")
    conversion_factor REAL NOT NULL DEFAULT 1, -- Units per pack
    unit_price    REAL NOT NULL DEFAULT 0,
    unit_cost     REAL NOT NULL DEFAULT 0,
    landing_cost  REAL NOT NULL DEFAULT 0,    -- Computed landed cost per unit after schemes, discounts & taxes
    mrp           REAL NOT NULL DEFAULT 0,    -- MRP snapshot at time of this line
    free_qty      REAL NOT NULL DEFAULT 0,    -- Free scheme units (pharma "buy 200 get 10 free") — not billed, still stock
    scheme_on     REAL NOT NULL DEFAULT 0,    -- Scheme Buy criteria (e.g. Buy 9)
    scheme_free   REAL NOT NULL DEFAULT 0,    -- Scheme Free quantity (e.g. Get 1 Free)
    discount_pct  REAL NOT NULL DEFAULT 0,
    discount_amt  REAL NOT NULL DEFAULT 0,
    taxable_amt   REAL NOT NULL DEFAULT 0,
    tax_rate_id   TEXT,
    tax_rate_pct  REAL NOT NULL DEFAULT 0,
    tax_inclusive INTEGER NOT NULL DEFAULT 0,
    tax_amount    REAL NOT NULL DEFAULT 0,
    tax_breakdown TEXT NOT NULL DEFAULT '{}',
    line_meta     TEXT NOT NULL DEFAULT '{}',
    pricing_snapshot TEXT,                     -- Purchase pricing breakdown JSON: { rate, discount, discount2, tax, tax_code }
    line_total    REAL NOT NULL DEFAULT 0,
    sort_order    INTEGER NOT NULL DEFAULT 0,
    created_at    INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )
-- Indexes:
--   idx_shop_document_lines_doc (document_id)
--   idx_shop_document_lines_tax_inclusive (document_id, tax_inclusive)
--   idx_shop_document_lines_item (item_id)
--   idx_shop_document_lines_imei (imei) WHERE imei IS NOT NULL
```

### `shop_document_payments` (`src-tauri/src/db/schema/shop-ops.rs:508-524`)
```sql
CREATE TABLE IF NOT EXISTS shop_document_payments (
    id           TEXT PRIMARY KEY,
    profile_id   TEXT NOT NULL,
    document_id  TEXT NOT NULL,
    amount       REAL NOT NULL,
    tip_amount   REAL NOT NULL DEFAULT 0,
    currency     TEXT NOT NULL DEFAULT 'INR',
    payment_mode TEXT NOT NULL DEFAULT 'cash',
    reference    TEXT,
    payment_date INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    notes        TEXT,
    created_at   INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )
-- Indexes:
--   idx_shop_document_payments_doc (document_id)
--   UNIQUE idx_shop_document_payments_gateway_ref (profile_id, reference) WHERE reference IS NOT NULL
```

### `shop_vendors` (`src-tauri/src/db/schema/shop-ops.rs:271-306`)
```sql
CREATE TABLE IF NOT EXISTS shop_vendors (
    id                TEXT PRIMARY KEY,
    profile_id        TEXT NOT NULL,
    contact_id        TEXT,
    name              TEXT NOT NULL,
    phone             TEXT,
    email             TEXT,
    gstin             TEXT,
    pan               TEXT,
    payment_terms     TEXT NOT NULL DEFAULT 'immediate',
    credit_limit      REAL NOT NULL DEFAULT 0,
    credit_used       REAL NOT NULL DEFAULT 0,
    lead_time_days    INTEGER NOT NULL DEFAULT 3,
    address           TEXT NOT NULL DEFAULT '{}',
    city              TEXT,
    state             TEXT,
    country           TEXT,
    bank_details      TEXT NOT NULL DEFAULT '{}',
    rating            INTEGER NOT NULL DEFAULT 0,
    gst_compliance_rating INTEGER,
    on_time_pct       REAL NOT NULL DEFAULT 0,
    defect_rate_pct   REAL NOT NULL DEFAULT 0,
    price_variance_pct REAL NOT NULL DEFAULT 0,
    notes             TEXT,
    agent_notes       TEXT,
    dl_no             TEXT,                                      -- Drug License No. (pharma/medical invoices)
    media_id          TEXT,
    image_url         TEXT,
    is_active         INTEGER NOT NULL DEFAULT 1,
    created_at        INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at        INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )
```

### `shop_vendor_items` (`src-tauri/src/db/schema/shop-ops.rs:311-324`)
```sql
CREATE TABLE IF NOT EXISTS shop_vendor_items (
    id             TEXT PRIMARY KEY,
    profile_id     TEXT NOT NULL,
    vendor_id      TEXT NOT NULL,
    item_id        TEXT NOT NULL,
    vendor_sku     TEXT,
    purchase_price REAL NOT NULL DEFAULT 0,
    min_order_qty  REAL NOT NULL DEFAULT 1,
    lead_time_days INTEGER NOT NULL DEFAULT 3,
    is_preferred   INTEGER NOT NULL DEFAULT 0,
    created_at     INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )
-- UNIQUE idx_shop_vendor_items_uniq (vendor_id, item_id)
```

### `shop_customers` (`src-tauri/src/db/schema/shop-ops.rs:157-200`)
```sql
CREATE TABLE IF NOT EXISTS shop_customers (
    id                      TEXT PRIMARY KEY,
    profile_id              TEXT NOT NULL,
    contact_id              TEXT,
    name                    TEXT NOT NULL,
    phone                   TEXT,
    email                   TEXT,
    gstin                   TEXT,
    pan                     TEXT,
    billing_addr            TEXT,
    pincode                 TEXT,
    city                    TEXT,
    state                   TEXT,
    country                 TEXT,
    price_list_id           TEXT,
    credit_limit            REAL NOT NULL DEFAULT 0,
    credit_used             REAL NOT NULL DEFAULT 0,
    wallet_balance          REAL NOT NULL DEFAULT 0,
    loyalty_pts             REAL NOT NULL DEFAULT 0,
    loyalty_pts_expiring_at INTEGER,
    total_orders            INTEGER NOT NULL DEFAULT 0,
    total_spent             REAL NOT NULL DEFAULT 0,
    notes                   TEXT,
    agent_notes             TEXT,
    tags                    TEXT NOT NULL DEFAULT '[]',
    collect_taxes           INTEGER NOT NULL DEFAULT 1,
    accepts_email_marketing    INTEGER NOT NULL DEFAULT 0,
    accepts_sms_marketing      INTEGER NOT NULL DEFAULT 0,
    accepts_whatsapp_marketing INTEGER NOT NULL DEFAULT 0,
    date_of_birth           TEXT,
    anniversary             TEXT,
    addresses               TEXT NOT NULL DEFAULT '[]',
    gst_supply_type         TEXT NOT NULL DEFAULT 'regular',               -- regular | sez | export | overseas_consumer
    dl_no                   TEXT,                                          -- Drug License No. (pharma/medical invoices)
    media_id                TEXT,
    image_url               TEXT,
    is_active               INTEGER NOT NULL DEFAULT 1,
    created_at              INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at              INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )
```

### `shop_configs` (`src-tauri/src/db/schema/shop-ops.rs:256-264`)
```sql
CREATE TABLE IF NOT EXISTS shop_configs (
    id          TEXT PRIMARY KEY,
    profile_id  TEXT NOT NULL,
    config_key  TEXT NOT NULL,
    config_val  TEXT NOT NULL DEFAULT '{}',
    updated_at  INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )
-- UNIQUE idx_shop_configs_profile_key (profile_id, config_key)
```

### `shop_orders` (`src-tauri/src/db/schema/shop-ops.rs:541-576`)
```sql
CREATE TABLE IF NOT EXISTS shop_orders (
    id                 TEXT PRIMARY KEY,
    profile_id         TEXT NOT NULL,
    order_number       TEXT NOT NULL,
    customer_id        TEXT,
    customer_name      TEXT,
    customer_email     TEXT,
    customer_phone     TEXT,
    channel            TEXT NOT NULL DEFAULT 'online',
    service_mode       TEXT NOT NULL DEFAULT 'delivery',            -- delivery | takeaway | dine_in
    status             TEXT NOT NULL DEFAULT 'pending',
    payment_status     TEXT NOT NULL DEFAULT 'unpaid',
    fulfillment_status TEXT NOT NULL DEFAULT 'unfulfilled',
    currency           TEXT NOT NULL DEFAULT 'INR',
    subtotal           REAL NOT NULL DEFAULT 0,
    discount_amt       REAL NOT NULL DEFAULT 0,
    discount_code_id   TEXT,
    shipping_amount    REAL NOT NULL DEFAULT 0,
    tax_amount         REAL NOT NULL DEFAULT 0,
    grand_total        REAL NOT NULL DEFAULT 0,
    amount_paid        REAL NOT NULL DEFAULT 0,
    shipping_addr      TEXT NOT NULL DEFAULT '{}',
    billing_addr       TEXT NOT NULL DEFAULT '{}',
    document_id        TEXT,
    gateway_payment_id TEXT,
    notes              TEXT,
    meta               TEXT NOT NULL DEFAULT '{}',
    placed_at          INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at         INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )
```

### `shop_stock_ledger` (`src-tauri/src/db/schema/shop-ops.rs:64-85`)
```sql
CREATE TABLE IF NOT EXISTS shop_stock_ledger (
    id            TEXT PRIMARY KEY,
    profile_id    TEXT NOT NULL,
    item_id       TEXT NOT NULL,
    variant_id    TEXT,
    batch_id      TEXT,
    warehouse_id  TEXT NOT NULL,
    movement_type TEXT NOT NULL,
    qty_in        REAL NOT NULL DEFAULT 0,
    qty_out       REAL NOT NULL DEFAULT 0,
    balance_after REAL NOT NULL DEFAULT 0,
    unit_cost     REAL NOT NULL DEFAULT 0,
    document_id   TEXT,
    notes         TEXT,
    created_at    INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )
```

### `agent_tasks` (`src-tauri/src/db/schema/agents.rs:55-81`)
```sql
CREATE TABLE IF NOT EXISTS agent_tasks (
    id                   TEXT PRIMARY KEY,
    agent_id             TEXT NOT NULL,
    profile_id           TEXT NOT NULL,
    parent_task_id       TEXT,
    workflow_instance_id TEXT,
    wait_event_type      TEXT,
    title                TEXT NOT NULL,
    input                TEXT,
    output               TEXT,
    status               TEXT NOT NULL DEFAULT 'pending',
    task_type            TEXT,
    source_id            TEXT,
    idempotency_key      TEXT,
    provider_used        TEXT,
    model_used           TEXT,
    tokens_in            INTEGER,
    tokens_out           INTEGER,
    cost                 REAL NOT NULL DEFAULT 0.0,
    is_read              INTEGER NOT NULL DEFAULT 0,
    error                TEXT,
    started_at           INTEGER,
    completed_at         INTEGER,
    next_run_at          INTEGER,
    created_at           INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at           INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )
```

### `inbox_attachments` (`src-tauri/src/db/schema/inbox.rs:220-238`)
```sql
CREATE TABLE IF NOT EXISTS inbox_attachments (
  id                     TEXT PRIMARY KEY,
  profile_id             TEXT NOT NULL,
  user_id                TEXT,
  staff_id               TEXT,
  message_id             TEXT NOT NULL REFERENCES inbox_messages(id) ON DELETE CASCADE,
  filename               TEXT NOT NULL,
  content_type           TEXT,
  size_bytes             INTEGER NOT NULL DEFAULT 0,
  content_id             TEXT,
  is_inline              INTEGER NOT NULL DEFAULT 0 CHECK (is_inline IN (0, 1)),
  storage                TEXT NOT NULL CHECK (storage IN ('r2', 'provider')),
  r2_key                 TEXT,
  provider_attachment_id TEXT,
  created_at             INTEGER NOT NULL,
  updated_at             INTEGER,
  CHECK (storage <> 'r2' OR r2_key IS NOT NULL),
  CHECK (storage <> 'provider' OR provider_attachment_id IS NOT NULL)
)
```

### `demo_bills` (`src-tauri/src/db/schema/shop-ops.rs:1288-1310`)
```sql
CREATE TABLE IF NOT EXISTS demo_bills (
    id                  TEXT PRIMARY KEY,
    profile_id          TEXT NOT NULL DEFAULT 'default',
    original_invoice_id TEXT,
    doc_number          TEXT NOT NULL,
    doc_date            INTEGER NOT NULL,
    payment_mode        TEXT NOT NULL DEFAULT 'cash',
    customer_name       TEXT,
    customer_phone      TEXT,
    customer_address    TEXT,
    customer_gstin      TEXT,
    customer_dl_no      TEXT,
    subtotal            REAL NOT NULL DEFAULT 0,
    discount_amt        REAL NOT NULL DEFAULT 0,
    tax_amount          REAL NOT NULL DEFAULT 0,
    grand_total         REAL NOT NULL DEFAULT 0,
    notes               TEXT,
    lines_snapshot      TEXT NOT NULL DEFAULT '[]',
    user_id             TEXT,
    staff_id            TEXT,
    action              TEXT,
    created_at          INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )
```

---

## Appendix A: A7 Grep Output (Verbatim)

Command:
```sh
grep -rnE "purchase_order|\bpo_|rfq|requisition|three_way|vendor_bill|bill_match|tolerance" \
  --include="*.rs" --include="*.ts" --include="*.tsx" --include="*.js" --include="*.json" --include="*.sql" --include="*.md" \
  src-tauri/src src businesskit-agent/src businesskit-web/src
```

Output (28 hits across 10 files; 0 in `businesskit-web/src`; 0 additional hits in `businesskit-agent/{agents,commands,skills,tools.json}`):
```text
src-tauri/src/db/schema/shop-ops.rs:366:    //   Physical goods:  invoice | purchase_order | goods_receipt | sales_order |
src-tauri/src/db/schema/shop-ops.rs:393:    vendor_bill_date INTEGER,                   -- Vendor's actual invoice/bill date
src-tauri/src/commands/fin/journal.rs:601:        "purchase_order" | "goods_receipt" | "vendor_bill" => {
src-tauri/src/commands/fin/tax.rs:782:               AND doc_type IN ('vendor_bill', 'purchase_order', 'goods_receipt', 'expense')
src-tauri/src/commands/fin/tax.rs:909:         WHERE profile_id = ?1 AND doc_type IN ('vendor_bill', 'purchase_order', 'goods_receipt', 'expense') AND status IN ('confirmed', 'paid', 'partial')
src-tauri/src/commands/fin/gst.rs:156:                   AND doc_type IN ('purchase_order', 'goods_receipt', 'vendor_bill', 'expense')
src-tauri/src/commands/fin/gst.rs:241:               AND d.doc_type IN ('purchase_order', 'goods_receipt', 'vendor_bill', 'expense')
src-tauri/src/commands/shop/stock.rs:54:    pub vendor_bill_date: Option<i64>,   // Vendor Invoice Date
src-tauri/src/commands/shop/stock.rs:671:         (id, profile_id, user_id, updated_by, staff_id, doc_type, doc_number, ref_number, vendor_bill_date, transaction_id, payment_method, media_id, \
src-tauri/src/commands/shop/stock.rs:685:            data.vendor_bill_date,
src-tauri/src/commands/shop/stock.rs:1546:    pub vendor_bill_date: Option<i64>,
src-tauri/src/commands/shop/stock.rs:1638:            "SELECT d.id, d.doc_number, d.ref_number, d.doc_date, d.vendor_bill_date, d.status, \
src-tauri/src/commands/shop/stock.rs:1676:            vendor_bill_date: row.get(4).ok(),
src-tauri/src/commands/shop/stock.rs:1731:            "SELECT d.id, d.doc_number, d.ref_number, d.doc_date, d.vendor_bill_date, d.status, \
src-tauri/src/commands/shop/stock.rs:1769:                vendor_bill_date: row.get(4).ok(),
src-tauri/src/commands/shop/stock.rs:2078:         ref_number = ?, vendor_bill_date = ?, transaction_id = ?, payment_method = ?, media_id = ?, \
src-tauri/src/commands/shop/stock.rs:2092:            data.vendor_bill_date,
src-tauri/src/commands/agents/tools/shop.rs:154:    let vendor_bill_date = parse_date_to_timestamp(invoice_date_str);
src-tauri/src/commands/agents/tools/shop.rs:687:         (id, profile_id, user_id, updated_by, doc_type, doc_number, ref_number, vendor_bill_date, payment_method, \
src-tauri/src/commands/agents/tools/shop.rs:698:            vendor_bill_date,
src-tauri/src/commands/agents/tools/shop.rs:1623:          amount_paid, amount_due, doc_date, vendor_bill_date, notes, agent_notes, meta) \
src/components/shop/ReceiveStockSlideOver.tsx:290:      const dateVal = doc.doc_date || summary.doc_date || doc.vendor_bill_date || summary.vendor_bill_date;
src/components/shop/ReceiveStockSlideOver.tsx:475:        vendor_bill_date: vendorBillDate.value && vendorBillDate.value.trim() ? Math.floor(Date.parse(vendorBillDate.value + "T00:00:00Z") / 1000) : undefined,
src/components/shop/PurchaseInvoiceView.tsx:73:  vendor_bill_date?: number | null;
src/components/shop/PurchaseInvoiceView.tsx:839:  const dateVal = receipt.vendor_bill_date || receipt.doc_date || receipt.created_at || Math.floor(Date.now() / 1000);
src/routes/dashboard/shop/products/inventory/index.tsx:454:  vendor_bill_date?: number;
src/routes/dashboard/shop/products/inventory/index.tsx:1545:                      {fmtDate(r.vendor_bill_date || r.doc_date || r.created_at)}
businesskit-agent/src/tools/shop.ts:781:        `INSERT INTO shop_documents (id, profile_id, doc_type, doc_number, doc_date, vendor_bill_date, customer_id, warehouse_id, total, status, notes, created_at, updated_at)
```
