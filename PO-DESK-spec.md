# PO-DESK-spec.md: purchasing, sales orders and document intake inside BusinessKit Shop

Instruction file for Claude Code. Written from `PO-AUDIT-REPORT.md` (all file:line references come from it). **Do Phase 0 and stop for approval before writing code.** After each phase, stop and report.

## Scope

BusinessKit-native. Customers run their purchasing and sales documents in Shop. Connectors to other ERPs are a separate file.

**This plan:**
- Purchase chain: Purchase Order -> Goods Receipt -> Vendor Bill -> match -> payment -> AP aging.
- Sales chain: Sales Order (partial fulfilment, backorders) -> Invoice, with customer PO number and credit check.
- Document intake: a customer PO or vendor invoice (PDF, image, later email) is read by an agent into a **draft** that a person reviews side by side with the original.
- Approval rules, matching tolerances and an audit trail, all set by the business owner.
- GL coding of non-stock (expense) lines on vendor bills (freight, utilities, services), learned from history and confirmed by a person.
- Import of existing data into BusinessKit.

**Not in this plan:** connectors to other ERPs, RFQ and requisitions, vendor confirmation checks, delivery notes, blanket POs, landed-cost allocation, multi-currency POs, dispatch.

## Reference model

Names and statuses follow what Sage, Epicor and NetSuite share, so migrating users recognize them.

| Chain | Documents (`doc_type`) | Statuses |
|---|---|---|
| Purchase | `purchase_order` -> `goods_receipt` -> `vendor_bill` -> payment | PO: `draft`, `pending_approval`, `open`, `partial`, `received`, `closed`, `cancelled`. Bill: `draft`, `pending_approval`, `matched`, `exception`, `posted`, `partial`, `paid`, `void` |
| Sales | `estimate` -> `sales_order` -> `invoice` -> payment | SO: `draft`, `pending_approval`, `confirmed`, `partial`, `invoiced`, `closed`, `cancelled`, `rejected` |

- Match modes per profile: `none` (direct purchase), `two_way` (PO vs bill), `three_way` (PO vs receipt vs bill).
- Void or reverse, never delete, once a document is posted.

## Rules that apply

- UserDB only. Every query scoped by `profile_id`. No Central DB access from tools.
- No `routeLoader$` / `routeAction$` / `server$` / `window.location.href`. Data in `useVisibleTask$` tracking `activeProfileId`. IPC through `safeInvoke`. No mutating global context signals inside tasks (README gotcha).
- `schema_version.rs`: append only. Add to `run_all()` **and** append a migration, because provisioned profiles skip `run_all()`. Check how existing `ALTER TABLE ... ADD COLUMN` migrations stay idempotent and copy that.
- 5 to 20 line header comment on every new file. `Result<T, String>` for commands. `ipc.ts` wrappers use camelCase keys, types in `types.ts`.
- Money stays `REAL` major units, as in the existing Shop tables. This differs from the integer-units rule in CONTEXT.md #6, so do not mix. Compare amounts with a single `money_eq(a, b, 0.005)` helper.
- New `businesskit-web` exception (needs approval): `src/automation/` changes, `src/email-worker/index.ts`, `wrangler*.jsonc` bindings.
- Every new or changed agent tool follows the parity rule (Rust, `tools.json`, `businesskit-agent`, Worker `/mcp`). Done in Phase 6 only.
- Integrity checks cannot be switched off by any policy. A policy can only reduce who approves, never skip a check.

## App must never freeze (hard rules, every phase)

README records past freezes (reactivity loops, unbounded concurrent `invoke()`). These are requirements and are tested in Verification.

1. **Long work is a job, not a call.** Extraction, document matching, import, email parsing: the command returns a `job_id` in under 200 ms. Work runs in `tokio::spawn`; progress goes out as events (`job:progress`, `job:done`, `job:error`). Add a small `JobManager` in `AppState` with `job_cancel`, like `ChatCancelState`. Caps: 2 concurrent extractions, 1 import commit per profile. Rows left in `extracting` for over 10 minutes (app closed mid-job) are marked `failed` with a retry button, by one cheap query on boot.
2. **No lock across await.** Never hold an `AppState` `RwLock` guard across a network or DB `.await`. Clone the `TursoConn` out of the lock first.
3. **No file bytes through `invoke`.** No base64 files over IPC above 1 MB (today's `FileReader.readAsDataURL` path, `AgentChatSidebar.tsx:1093-1111`, blocks the main thread). Desktop: pass the file path; Rust reads, hashes and downsizes in `spawn_blocking`. Mobile: chunked upload (256 KB) into a temp file. Downscale images to 2000 px on the long edge before sending to a model.
4. **CPU work off the async executor.** Fuzzy matching, image resize, xlsx/csv parsing, hashing: `spawn_blocking`. Fuzzy matching only over a prefiltered candidate set (200 per line at most), never the whole catalog.
5. **Round trips are the cost.** Each Turso call is a network hop. Batch multi-statement writes into one pipeline request. No per-line queries in a loop: the matcher loads candidates for the whole document in one or two queries. Posting a document takes at most 3 round trips. Item catalog cached per profile in memory, invalidated on item writes.
6. **Frontend.** Every read through `safeInvoke` (1500 ms). Lists paginated server-side (default 50) and virtualized above 200 rows. Module-level session caches for first paint. Never mutate global context signals inside `useVisibleTask$`. Remove event listeners on cleanup. No polling faster than 2 s (use job events). PDF pages render one at a time, lazily; if `pdfjs` is chosen it runs in a web worker; revoke object URLs. Debounce (300 ms) any recompute on typing. Handlers use `e.currentTarget` (Code(14)).
7. **Boot stays cheap.** No new work at app start beyond the migration runner and the single stuck-job query. Backfills (sequence seeding, part-number mapping) are lazy or chunked jobs.
8. **Worker.** Size caps, per-step timeouts, retries only on 429/5xx (max 3). If MIME parsing exceeds Worker limits, fall back to storing the raw `.eml` and let the desktop parse it.

## Delivery rules (the app is never left half-working)

- Each phase ships alone: additive migrations only, new commands unused until their UI exists, and a per-profile feature flag (`shop_configs` key `po_desk_flags`) gating new routes and sub-cards.
- No agent path may create an intake or draft before the Desk UI exists to review it. `inventory_receive_purchase_invoice` switches to intake only in Phase 4 after the screen ships. Stricter send-class gating ships in Phase 6.
- Every change to an existing flow (receipt posting, void, approval gating) is listed in the phase report with a one-line rollback (flag off).
- After each phase, before the next starts: app boots, and POS bill, quick receive stock and sales order convert pass a regression run.

## Phase 0: verify and report (no edits)

1. Read `fin/journal.rs:507-793` and report exactly what `goods_receipt`, `purchase_order`, `vendor_bill` post, and which account codes exist for AP, Inventory, ITC (`1310/1320/1330`), and whether a GR/IR clearing account and a purchase price variance account exist.
2. Count existing duplicate `(profile_id, vendor_id, ref_number)` rows on a dev profile, to decide unique index vs app-level check.
3. Verify the TS `total` vs `grand_total` bug (`businesskit-agent/src/tools/shop.ts:289,581,781`) against a Turso dev database with `PRAGMA table_info(shop_documents)`.
4. Test which providers accept a PDF as native input (Anthropic `document` block, Gemini, OpenRouter file input) and which fail with the current `image_url` path (`chat.rs:1975-1991`). Report a table.
5. Test in-webview PDF display on macOS WKWebView, Windows WebView2, iOS, Android: `<iframe>`/`<embed>` vs `pdfjs-dist`. Pick one.
6. Where Shop settings UI lives, and how `deploy.rs` declares Worker bindings (needed for R2 in Phase 5).
7. Whether `strsim` (or similar fuzzy matching) is already in `Cargo.toml`.
8. How the app sends email to a vendor today (Inbox send vs `mailto`), for `po_send`.
9. How a file reaches Rust today, and how drag-drop exposes a file path on desktop and mobile (for path-based upload and the chunked fallback).
10. Whether Turso supports FTS5 or trigram search for the matcher prefilter. If not, token `LIKE` with `LIMIT 50`.
11. How existing code makes multi-statement writes atomic over the Turso pipeline (e.g. `shop_create_invoice`), and how many round trips a 60-line receipt and a 60-line invoice take today.
12. `shop_document_lines.item_id` is `NOT NULL`: confirm how service or expense lines are handled today. List the chart of accounts structure and how `fin_expenses` picks accounts.
13. Deployed Worker plan limits (CPU, memory), and whether `postal-mime` on a 10 MB attachment fits.
14. List any `AppState` lock guard held across an `.await` in `commands/shop/` and `commands/inbox/` hot paths.

## Defaults I chose (Kumar to confirm or change)

- **Accounting:** 3-way mode posts receipt as DR Inventory / CR GR/IR, and bill as DR GR/IR + DR ITC +/- price variance / CR AP. Direct purchase (existing quick "Receive stock") posts DR Inventory + ITC / CR AP in one entry.
- **Existing profiles and purchase accounting:** turned on by an explicit "Enable purchase accounting" action, with an optional "Post past receipts" chunked job. On by default for new profiles. This avoids half-posted books.
- **Tolerances:** price 0%, quantity 0% (strict). Owner raises them.
- **Approvals:** review everything by default. Owner relaxes.
- **Stock leaves at invoice** (unchanged). Open sales orders count as `reserved` in reports only.
- **Limits:** 20 MB per file, 30 pages, 100 extractions per profile per day.

## Phase 1: foundation (schema, integrity, accounting)

New columns, in `CREATE TABLE` and as migrations:

```sql
-- shop_documents
ALTER TABLE shop_documents ADD COLUMN parent_id TEXT;            -- PO for receipt/bill, SO for invoice
ALTER TABLE shop_documents ADD COLUMN customer_po_number TEXT;
ALTER TABLE shop_documents ADD COLUMN requested_date INTEGER;    -- requested delivery / expected receipt
ALTER TABLE shop_documents ADD COLUMN ship_to TEXT;              -- JSON address
ALTER TABLE shop_documents ADD COLUMN source TEXT NOT NULL DEFAULT 'manual';  -- manual|upload|email|agent|import
ALTER TABLE shop_documents ADD COLUMN intake_id TEXT;
ALTER TABLE shop_documents ADD COLUMN approval_status TEXT;      -- NULL|pending|approved|rejected
ALTER TABLE shop_documents ADD COLUMN approved_by TEXT;
ALTER TABLE shop_documents ADD COLUMN approved_at INTEGER;
ALTER TABLE shop_documents ADD COLUMN voided_at INTEGER;
ALTER TABLE shop_documents ADD COLUMN voided_by TEXT;
ALTER TABLE shop_documents ADD COLUMN void_reason TEXT;
-- shop_document_lines
ALTER TABLE shop_document_lines ADD COLUMN source_line_id TEXT;
ALTER TABLE shop_document_lines ADD COLUMN qty_fulfilled REAL NOT NULL DEFAULT 0; -- received (PO) / shipped (SO)
ALTER TABLE shop_document_lines ADD COLUMN qty_billed REAL NOT NULL DEFAULT 0;
ALTER TABLE shop_document_lines ADD COLUMN party_sku TEXT;       -- customer or vendor part no. as written on the document
```

New tables:

```sql
CREATE TABLE IF NOT EXISTS shop_doc_sequences (
  profile_id TEXT NOT NULL, doc_type TEXT NOT NULL,
  prefix TEXT NOT NULL, next_no INTEGER NOT NULL DEFAULT 1, padding INTEGER NOT NULL DEFAULT 4,
  PRIMARY KEY (profile_id, doc_type)
);

CREATE TABLE IF NOT EXISTS shop_doc_events (            -- append-only audit trail
  id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, document_id TEXT NOT NULL,
  event TEXT NOT NULL,   -- created|edited|submitted|approved|rejected|posted|received|matched|voided|payment
  actor_type TEXT NOT NULL CHECK (actor_type IN ('user','agent','automation')),
  actor_id TEXT, before_json TEXT, after_json TEXT, note TEXT,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
);
CREATE INDEX IF NOT EXISTS idx_shop_doc_events_doc ON shop_doc_events (profile_id, document_id, created_at);

CREATE TABLE IF NOT EXISTS shop_customer_items (        -- customer part no. -> our item
  id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, customer_id TEXT NOT NULL, item_id TEXT NOT NULL,
  customer_sku TEXT NOT NULL, customer_desc TEXT, agreed_price REAL,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
  UNIQUE (profile_id, customer_id, customer_sku)
);

CREATE TABLE IF NOT EXISTS shop_bill_expense_lines (    -- non-stock lines on a vendor bill (freight, utilities, services)
  id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, document_id TEXT NOT NULL,
  description TEXT NOT NULL,
  gl_account_id TEXT, gl_source TEXT,                   -- rule | history | ai | manual
  amount REAL NOT NULL DEFAULT 0, tax_rate_id TEXT, tax_rate_pct REAL NOT NULL DEFAULT 0,
  tax_amount REAL NOT NULL DEFAULT 0, line_total REAL NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_shop_bill_expense_doc ON shop_bill_expense_lines (document_id);

CREATE TABLE IF NOT EXISTS shop_vendor_gl_rules (       -- learned GL coding per vendor
  id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, vendor_id TEXT NOT NULL,
  pattern TEXT NOT NULL, gl_account_id TEXT NOT NULL,
  hits INTEGER NOT NULL DEFAULT 1, last_used INTEGER NOT NULL DEFAULT (strftime('%s','now')),
  UNIQUE (profile_id, vendor_id, pattern)
);
```

Work items:

1. **Numbering:** `next_doc_number(conn, profile, doc_type)` using `UPDATE ... SET next_no = next_no + 1 ... RETURNING`. Seed from the current MAX on first use. Replace the MAX+1 code (`billing.rs:361-390`, agent tools) and the `COUNT(*)+1` `GR-` code (`stock.rs:618-631`, `tools/shop.rs`). Prefixes: `PO-`, `GR-`, `VB-`, `SO-`, `INV-`.
2. **Audit trail:** one helper `log_doc_event(...)` called from every state transition added in this plan.
3. **Void:** `shop_void_document(doc_id, reason)`. Posted documents only: reversing journal entry, reversing stock ledger movement, status `void`, event logged. Change the `cancelled`/`draft` path in `shop_update_invoice` (`billing.rs:2231-2246`) so a posted invoice goes through void instead of hard-deleting journal rows.
4. **Receipt accounting:** `shop_receive_stock`, `shop_update_receive_stock` and the agent receipt path call the journal poster per the accounting default above. `purchase_order` must never post (it is a commitment only). Add GR/IR and price variance accounts to `ensure_default_accounts`, seeded on demand for existing profiles. Posting on existing profiles starts only after the owner runs "Enable purchase accounting" (see Defaults). `shop_bill_expense_lines` exists because `shop_document_lines.item_id` is `NOT NULL`, so expense lines cannot live there.
5. **Duplicate vendor invoice:** shared check `(profile_id, vendor_id, ref_number)` for `goods_receipt` and `vendor_bill`, excluding `void`. Unique partial index if Phase 0 found no duplicates, otherwise app-level check only.
6. **Vendor detail:** match receipts by `vendor_id`, not `notes LIKE 'Vendor: NAME%'` (`vendors.rs:294-301`).
7. **Bug fix:** `total` -> `grand_total` in `businesskit-agent/src/tools/shop.ts` (3 places), if Phase 0 confirms it.
8. **Policy store:** `shop_get_doc_policy` / `shop_set_doc_policy` over `shop_configs` (`config_key = 'doc_policy'`), returning defaults merged with saved values.

Default policy JSON:

```json
{
  "approval": {
    "customer_po":    {"mode": "always"},
    "vendor_invoice": {"mode": "always"},
    "purchase_order": {"mode": "above_amount", "amount": 0},
    "approver_roles": ["owner", "manager"],
    "require_different_approver": false
  },
  "matching": {"mode": "three_way", "price_tol_pct": 0, "qty_tol_pct": 0},
  "credit_limit": "warn",
  "unknown_items": "review"
}
```

`mode` is `always | above_amount | never`. `require_different_approver` only applies when the profile has more than one team member. Do not rely on `require_app_access!` (zero call sites); enforce in `policy.rs`.

## Phase 2: purchase chain

Rust `commands/shop/purchasing.rs`, all `Result<T, String>`, registered in `lib.rs`:

`shop_create_purchase_order`, `shop_update_purchase_order`, `shop_list_purchase_orders`, `shop_get_purchase_order`, `shop_submit_purchase_order`, `shop_approve_purchase_order`, `shop_send_purchase_order` (user click only; uses the channel from Phase 0 item 8), `shop_cancel_purchase_order`, `shop_receive_against_po`, `shop_create_vendor_bill`, `shop_match_vendor_bill`, `shop_post_vendor_bill`, `shop_get_ap_aging`.

- `shop_receive_against_po`: extends the receipt flow with `parent_id` and `source_line_id`, adds to `qty_fulfilled`, sets PO `partial` or `received`. Over-receipt beyond `qty_tol_pct` is blocked.
- `shop_match_vendor_bill` returns a match report per line: ordered, received, billed, price vs PO price, variance, and a pass/exception flag per tolerance. Never writes.
- `shop_post_vendor_bill`: needs match `pass`, or a person's explicit exception approval (logged with reason). Updates `qty_billed`, posts the journal entry.
- A vendor bill has two kinds of lines: item lines (matched) and expense lines (`shop_bill_expense_lines`, GL coded). Expense lines skip quantity matching, count toward the total check, and post DR GL account + ITC / CR AP. Policy can force review when an expense line has no confirmed GL account or exceeds an amount.
- Extend `shop_record_vendor_payment` (`payments.rs:471-616`) to apply to a `vendor_bill`.
- `shop_get_ap_aging`: buckets 0-30, 31-60, 61-90, 90+ by `due_date`, per vendor.
- Existing quick "Receive stock" stays as a direct purchase (`match mode = none` behaviour).

UI: `src/routes/dashboard/shop/purchasing/index.tsx`, tabs Purchase orders, Receipts, Vendor bills, AP aging. SlideOver for create/edit, built from `ReceiveStockSlideOver.tsx`. Receipt list stays in Inventory. Apps page: add "Purchasing" as a Shop sub-card in the existing `/dashboard/shop/` branch of `renderAppCard`. No new app.

## Phase 3: sales chain

- `shop_create_sales_order` (draft; `customer_po_number`, `requested_date`, `ship_to`), `shop_confirm_sales_order`, `shop_cancel_sales_order`.
- Confirm runs: credit limit per policy (`warn` | `block` | `off`; today `credit_limit` is display only), and a stock availability warning.
- Extend `shop_convert_sales_order_to_invoice` to take `lines: [{sourceLineId, qty}]`. Updates `qty_billed`. SO becomes `partial` until all lines are billed, then `invoiced`. Remaining qty is the backorder. Set `parent_id` on the invoice (today `sales_order_id` is only an input field, `billing.rs:1055`).
- `inventory_get_levels`: add `reserved` (open SO qty minus billed) and `incoming` (open PO qty minus received) next to on hand; `available = on_hand - reserved`.
- `allow_backorder` on items: enforce at confirm (currently never read).
- Customer part numbers: CRUD for `shop_customer_items`, with a small panel on the customer SlideOver.

## Phase 4: document intake (upload path, desktop)

Extraction never creates a business document. It creates an intake row and a draft.

```sql
CREATE TABLE IF NOT EXISTS shop_intake (
  id TEXT PRIMARY KEY, profile_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('customer_po','vendor_invoice')),
  source TEXT NOT NULL CHECK (source IN ('upload','email','agent')),
  media_id TEXT, attachment_id TEXT, source_ref TEXT,
  content_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'extracting'
    CHECK (status IN ('extracting','extracted','review','approved','rejected','failed')),
  extracted_json TEXT, prepared_json TEXT, warnings_json TEXT NOT NULL DEFAULT '[]',
  party_id TEXT, document_id TEXT, duplicate_of TEXT, policy_decision TEXT, -- review|auto|blocked
  provider TEXT, model TEXT, tokens_in INTEGER, tokens_out INTEGER, cost REAL NOT NULL DEFAULT 0,
  error TEXT, created_by TEXT, reviewed_by TEXT, reviewed_at INTEGER,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
  updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
);
CREATE INDEX IF NOT EXISTS idx_shop_intake_queue ON shop_intake (profile_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shop_intake_hash  ON shop_intake (profile_id, content_hash);
```

Rust `commands/shop/intake/` with `mod.rs`, `extract.rs`, `matcher.rs`, `prepare.rs`, `policy.rs`.

**Extract (`extract.rs`)**
- Input: `media_id` (uploaded file) or text. Normalizes provider differences using the Phase 0 table: native PDF where supported, otherwise page images. No native PDF library on mobile builds.
- Output `ExtractedDoc v1` (JSON schema in one shared file, see parity below): party (name, tax id, email, phone, address), document number and date, `customer_po_number`, currency, lines (`line_no`, `kind` (`item` or `expense`), `description`, `party_sku`, `qty`, `uom`, `unit_price`, `discount_pct`, `tax_rate_pct`, `line_total`, `page`, optional `bbox`, `confidence`), totals, `warnings`.
- Multi-invoice PDFs: the model returns `documents[]`; each becomes its own intake row.
- Rust recomputes every line total and the document total. Arithmetic mismatch is a blocking warning. Never trust model math.
- Enforce the file, page and daily limits. Record tokens and cost on the row.
- Dedupe by `content_hash`; a re-upload warns and needs "upload anyway".

**Match (`matcher.rs`)**
- Item order: `shop_customer_items.customer_sku` or `shop_vendor_items.vendor_sku` -> `shop_barcodes` -> `shop_items.sku` -> normalized exact name -> fuzzy (score, top 3 candidates). Below the threshold the line is `unmatched`. **Never auto-create items or vendors**; the review screen offers an explicit "create item" action.
- Party order: GSTIN/PAN exact -> email exact, then domain -> phone -> fuzzy name.
- Price check: customer PO price vs `shop_resolve_item_price`; vendor invoice price vs PO price, then `shop_vendor_items.purchase_price`.
- When a reviewer corrects a match, upsert the mapping (`shop_customer_items` / `shop_vendor_items.vendor_sku`). This is the main accuracy gain over time.

**GL coding (`gl_suggest.rs`)** (vendor bills, expense lines only)
- Order: `shop_vendor_gl_rules` match (vendor + description pattern) -> the vendor's most used GL from past posted bills -> model suggestion constrained to the profile's chart of accounts (account ids only, no free text) -> none.
- Each suggestion carries `gl_source` and confidence. The reviewer confirms or changes it; a change upserts a rule (`hits` + 1). Policy may auto-accept a rule-based GL only after `hits >= 3` (default). Model suggestions always need confirmation.
- Never create accounts. An unknown account is a blocking warning.

**Prepare and policy (`prepare.rs`, `policy.rs`)**
- Builds the draft: customer PO -> draft `sales_order`; vendor invoice -> draft `vendor_bill` (item lines to document lines, expense lines to `shop_bill_expense_lines`) linked to PO and receipt when found (or draft `goods_receipt` in `none` mode).
- Blocking warnings: unmatched line, unknown party, duplicate, arithmetic mismatch, price outside tolerance, over-receipt, credit block, expense line without a confirmed GL account. They force review whatever the policy says.
- `evaluate_policy(policy, kind, amount, actor, warnings) -> Review | Auto | Blocked(reason)`. `Auto` only when the policy allows it and there are no blocking warnings.
- On approve, the real document is created through the same internal functions as manual entry, so stock, journal and numbering behave identically. Intake row stores `document_id`.
- Review state also creates an `agent_tasks` row (`task_type = 'doc_intake'`, `source_id = intake id`, `awaiting_approval`) so NotificationBell counts it. Inline approve in the bell is disabled for this type; it links to the review screen.

**Existing agent path:** `inventory_receive_purchase_invoice` (`tools/shop.rs:656-733`) now builds an intake row and runs prepare + policy instead of writing directly. Under the default policy it lands in review. The tool name and arguments stay. This is a behaviour change: flag it in the report. Remove the silent auto-create of vendors and items (`helpers.rs:36-80,130-173`).

**Commands:** `intake_upload` (file path or chunked upload; returns a `job_id` at once, progress via job events), `intake_list`, `intake_get`, `intake_retry`, `intake_update_prepared`, `intake_approve`, `intake_reject`, `intake_correct_match`.

**UI:** `src/routes/dashboard/shop/intake/index.tsx`, tabs Needs review, Approved, Rejected, Failed, plus a drop zone. Review SlideOver, full width: original on the left (page navigation, bbox highlight when present), prepared document on the right reusing the line editor from `ReceiveStockSlideOver.tsx`. Per-line badge: matched / fuzzy / unmatched with a candidate dropdown. Warning list above the lines. Actions: Approve, Approve & post, Save draft, Reject (reason). Stacked layout on mobile. Add "Desk" as a Shop sub-card next to Purchasing. Settings panel for the policy JSON on the existing Shop settings page (Phase 0 item 6). The chat attach flow keeps working and now lands in this queue.

## Phase 5: email path (Cloudflare Worker)

Today `handleEmail` stores only the raw `.eml`, sets `has_attachments = 0` and emits no body or attachments (`email-worker/index.ts:441,472-480`), and the Worker LLM client is string-only (`llm.ts:16-22`).

1. Parse MIME in the Worker (`postal-mime`). Save clean Primary/Updates attachments to private R2 `att/<msg_id>/...` under the existing rules (skip executables, archives, HTML/SVG; 10 MB per file; daily caps). Insert `inbox_attachments` rows, set `has_attachments`.
2. Emit `inbox_message_received` with body text and an attachment list (id, filename, content type, size, `r2_key`), never bytes.
3. Give the automation Worker an R2 binding and extend `callCloudLlm` to accept content blocks (`CloudLlmMessage.content: string | Block[]`) for Anthropic, Gemini, OpenRouter.
4. New automation action `doc.intake`: reads the attachment (or the email body) and runs **extraction only**, inserting a `shop_intake` row with status `extracted` plus an `agent_tasks` row.
5. Matching, prepare and policy run in Rust when the desktop opens the intake (`intake_prepare`, idempotent). Email-sourced intake always lands in review in this phase. Hands-off auto-posting from the Worker is a later step.
6. The extraction prompt and `ExtractedDoc v1` schema live in one file copied to each repo, with a parity test that compares hashes (same pattern as `tools.json`).
7. Accepted inputs: PDF, PNG, JPG, WebP, and the email body text. Excel/CSV POs later.
8. Fallback: if MIME parsing exceeds Worker limits (Phase 0 item 13), the Worker stores only the raw `.eml` as today, the desktop sync parses it (existing `inbox_sync_mailbox`), and intake runs from the resulting `inbox_attachments` row. Add `intake_from_attachment(attachment_id)` for this (audit D6).

## Phase 6: agent tools, gating, automation templates

Tools (`surfaces: app, repo, worker` where the Worker can run them):
`po_list`, `po_get`, `po_create_draft`, `sales_order_create_draft`, `intake_list`, `intake_get`, `doc_match_check`. Agents can draft and read. No agent tool approves or posts; humans do.

Gating and security fixes:
- Add to `SEND_CLASS_ACTIONS` (Worker `actions.ts:50-63`) and `is_send_class_action` (`local_runner.rs:101-118`): `inventory_receive_purchase_invoice`, `inventory_add_stock`, `invoice_create`, `shop_create_new_bill`, `po_send`. This is a behaviour change for existing automations: flag it.
- Enforce per-automation `allowedTools` on `action` steps in the Worker (`runner.ts:926` checks only the global list).
- Fix README and docs drift: `tools.json` has 132 tools, not 128.

Automation templates (paused, owner activates): "Customer PO email -> draft sales order", "Vendor invoice email -> draft vendor bill".

Cost per new tool is about 20 files (audit J2). Do all tools in one pass, one parity run.

## Phase 7: import onto BusinessKit

Pattern: `fin_import_bank_statement` (`bank.rs:164-269`). Dry run, then commit.

```sql
CREATE TABLE IF NOT EXISTS shop_import_batches (
  id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, kind TEXT NOT NULL,
  filename TEXT, status TEXT NOT NULL DEFAULT 'dry_run' CHECK (status IN ('dry_run','committed','failed')),
  rows_total INTEGER, rows_ok INTEGER, rows_error INTEGER, report_json TEXT,
  created_by TEXT, created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
);
```

- Importers: items (with opening stock and cost), customers, vendors, vendor and customer part numbers, open sales orders, open purchase orders, open AP and AR (as opening-balance journal entries marked `source = 'import'`), chart of accounts mapping.
- Runs as a job: files parsed in `spawn_blocking` (xlsx via `calamine`), validated and committed in chunks of 500 rows (one pipeline per chunk), progress events, cancel button, UI stays usable. Caps: 50 MB, 200k rows, first 1,000 errors reported.
- Column mapping screen with saved mappings. Presets per source system need sample export files from Kumar before building.
- Idempotent: external id stored as `source_ref`; re-import updates, never duplicates.
- Row-level error report as CSV. Nothing commits if the dry run has blocking errors, unless the user chooses "skip bad rows".
- Export for each list (CSV/Excel), so people can also leave. Print templates for `purchase_order` and `vendor_bill` reuse `InvoicePrintModal`.

## Verification (every phase)

`cargo check`, `tsc`, `cargo test`, `npm test` in `businesskit-agent`, tools parity test. Print actual DB rows. Use a fresh profile **and** an already provisioned profile.

| Test | Expected |
|---|---|
| Existing provisioned profile updates | New columns and tables exist |
| Two receipts created concurrently | Two different `GR-` numbers |
| Same vendor invoice number entered twice | Second blocked with a clear message |
| Receipt posted | Journal entry exists and balances; AP matches vendor ledger |
| PO approved, sent, nothing received | No journal entry |
| Partial receipt, then second receipt | `qty_fulfilled` accumulates; PO `partial` then `received` |
| Bill price 3% over PO, tolerance 0 | Match `exception`; cannot post without logged exception approval |
| Bill qty above received | Blocked |
| Void a posted invoice | Reversing journal, reversing stock ledger, status `void`, event row |
| SO for 100, bill 60 | SO `partial`, backorder 40, `reserved` = 40 |
| Customer over credit limit, policy `block` | Confirm refused |
| Upload customer PO PDF | Intake row, draft SO, no stock or journal change |
| Same file uploaded again | Duplicate warning |
| PDF with 2 invoices | 2 intake rows |
| Wrong arithmetic in extraction | Blocking warning |
| Reviewer fixes an item match | Mapping saved; next upload matches exact |
| Policy `never`, clean match | Auto-created document, event logged as agent |
| Policy `never`, one unmatched line | Still goes to review |
| Agent tool tries to approve | No such tool |
| Email with PDF to the Worker | Attachment in private R2, `inbox_attachments` row, intake `extracted` |
| Import same CSV twice | No duplicates |
| Upload a 30-page PDF | Command returns a `job_id` in under 200 ms; UI stays interactive; no main-thread long task over 100 ms; progress events arrive |
| Close the app mid-extraction, reopen | Row marked `failed` with retry; app boots normally |
| 50k-item profile, match a 60-line PO | At most 2 queries for the document; list calls p95 under 300 ms |
| Import 20k rows | UI stays usable, progress shown, cancel works, chunks of 500 |
| "Freight" expense line on a vendor bill | GL suggested from rule or history; reviewer confirm saves a rule; third identical use auto-accepts |
| Expense line with unknown GL account | Blocking warning, forced to review |
| After every phase: POS bill, quick receive stock, sales order convert | Still work |
| Feature flag off | New routes and sub-cards hidden, old flows unchanged |

Test extraction on real files: clean PDF, phone photo of a printed invoice, scanned multi-page, and a handwritten line item.

## Last step

Update `DOMAINS.md` (new tables, new columns, `doc_type` and status lists), `CODEBASE.md`, `ARCHITECTURE.md`, and the Shop tool counts in all three. Fix the `README.md` tool count.
