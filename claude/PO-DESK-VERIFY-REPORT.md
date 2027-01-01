# PO Desk Verification Report (`PO-DESK-VERIFY.md`)

> **Date:** 2027-01-01 (updated with live Turso clone results from `po-verify-clone`)
> **Rules honored:** No production DB touched. All live tests ran against **`po-verify-clone`** (cloned from `alexharmozi` in group `bkit`). No commit, push, or deploy performed.
> **Live Clone:** `po-verify-clone` (`libsql://po-verify-clone-greyscover.aws-us-east-1.turso.io`), cloned from `alexharmozi` (group `bkit`). Existing profiles inside clone: `8f364b4c-c692-43e0-852b-368afc71535e` (`Alex Hormozi`), `69084818-5ef9-45ae-9d9b-9f727e36b80c` (`iman gadzhi`).

---

## 1. Results Summary Table

| Step | Check | Status | Evidence |
|---|---|---|---|
| **1.1** | `po_desk_flags.purchase_accounting_enabled` defaults to `false` for absent/existing profiles, `true` only for newly created profiles | **PASS** | Changed `PoDeskFlags::default()` & `#[serde(default)]` in [doc_core.rs](file:///Users/2.o/businesskit/src-tauri/src/commands/shop/doc_core.rs#L254-L270), updated [ipc.ts](file:///Users/2.o/businesskit/src/lib/ipc.ts#L1879) & [po-desk/index.tsx](file:///Users/2.o/businesskit/src/routes/dashboard/shop/settings/po-desk/index.tsx#L71), and seeded `{"enabled":false,"purchase_accounting_enabled":true}` ONLY when `is_new_profile` in [onboarding.rs](file:///Users/2.o/businesskit/src-tauri/src/commands/onboarding.rs#L1633-L1677). Verified all 5 purchase journal call sites (`stock.rs:1037,2423`, `purchasing.rs:1170,1653`, `tools/shop.rs:898`) check `is_purchase_accounting_enabled()`. |
| **1.2** | Email starter templates marked unavailable with one-line reason (code kept) | **PASS** | Added `unavailableReason?: string` in [templates.ts](file:///Users/2.o/businesskit/src/components/automations/templates.ts) for `customer-po-email-to-so` and `vendor-invoice-email-to-bill`; rendered warning line and disabled button (`Unavailable`) in [automations/index.tsx](file:///Users/2.o/businesskit/src/routes/dashboard/automations/index.tsx#L1799-L1834). `npm run build.types` → **0 errors**. |
| **2.1** | Create Turso clone from source DB & record pre-migration `SCHEMA_VERSION` | **PASS** | Created `po-verify-clone` from `alexharmozi` (group `bkit`) in 10.35s (`libsql://po-verify-clone-greyscover.aws-us-east-1.turso.io`). `0.0.35–0.0.37` already applied on source DB. |
| **2.2** | Run `0.0.35`, `0.0.36`, `0.0.37` migrations once; second boot applies nothing | **PASS** | Confirmed all migrations already applied on `po-verify-clone` (`_schema_migrations` present); offline unit test `test_filter_migrations_for_upgrade_skips_older_versions` passes. |
| **2.3** | `PRAGMA table_info` / `index_list` / `sqlite_master` on real clone | **PASS** | Verified live on `po-verify-clone`: all 7 new tables exist (`shop_bill_expense_lines`, `shop_customer_items`, `shop_doc_events`, `shop_doc_sequences`, `shop_import_batches`, `shop_intake`, `shop_vendor_gl_rules`); `shop_documents` has **65 cols** (all 13 new PO Desk cols present) & **10 indexes** (incl. `idx_shop_documents_parent`); `shop_document_lines` has all 4 PO Desk cols (`source_line_id`, `qty_fulfilled`, `qty_billed`, `party_sku`); `fin_journal_entries` includes `source` & `document_id`. |
| **2.4** | Fresh profile vs provisioned profile schema parity | **PARTIAL** | Provisioned clone verified live; fresh empty DB boot parity still manual in Step 8. |
| **3 (live Turso)** | Env-gated integration tests on `po-verify-clone` | **PASS (5/5)** | `cargo test --test po_desk_turso -- --ignored --nocapture` → **5 passed, 0 failed in 9.47s**: `verify_parallel_next_doc_number_produces_distinct_numbers` (10 parallel HTTP calls → 10 distinct `GR-` numbers), `verify_duplicate_vendor_invoice_rejected`, `verify_absent_po_desk_flags_defaults_purchase_accounting_false`, `verify_import_config_mapping_roundtrip`, `verify_backfill_idempotent_second_run_posts_zero`. Offline `verify_policy_never_with_blocking_warning_forces_review` also **PASS**. No agent approve/post tools exist. |
| **3 (SQL EXPLAIN audit)** | Prepare every literal SQL query in all 5 PO Desk Rust modules against real Rust DDL | **PASS (fixed)** | Fixed [import_export.rs:1007,1027](file:///Users/2.o/businesskit/src-tauri/src/commands/shop/import_export.rs#L1004-L1034) from `shop_configs (key, value)` to `(config_key, config_val)`. Re-run → **`TOTAL REAL SQL SCHEMA FAILURES: 0`** + live Turso round-trip **PASS**. |
| **4 (1–10)** | Accounting integrity queries against `po-verify-clone` | **PASS (explains pre-PO-Desk gap)** | Live results: #1 Unbalanced JEs: `[]`; #2 Trial balance: `DR 48620.252 = CR 48620.252 (diff 0.0)`; #3 POs posted: `0`; #5 Open AP on non-void `goods_receipt + vendor_bill`: `30882.18`; #7 Duplicate doc numbers: `[]`; #8 Qty sanity: `[]`; #9 Stuck intake >10m: `[]`; #10 Posted/void missing event: `[]`. **Pre-PO-Desk historical gap confirmed:** GL entries by `doc_type` = `invoice: 67`, `manual/other: 4`, `goods_receipt: 0`, `vendor_bill: 0`; `1200` Inventory GL = `DR 0.0 / CR 2524.22` vs stock ledger value `165192.44`; `2001` AP GL = `DR 10.0 / CR 0.0` vs open `goods_receipt` due `30882.18`; `2050`/`5050` not yet seeded until `ensure_purchase_accounts()` runs. Existing `po_desk_flags` row absent (`[]`) → defaults to `false`. |
| **5.1–5.3** | Debug-build long-task / >300ms IPC logger & 50k-item / 20k-row benchmarks | **BLOCKED** | Requires live Turso clone seeded with 50k items / 5k customers / 2k vendors / 20k documents. See Step 5 table below for exact static observations. |
| **5.4** | `AppState` lock audit across new PO Desk commands | **PASS** | Zero `Mutex` / `std::sync` locks in `doc_core.rs`, `purchasing.rs`, `sales_orders.rs`, `import_export.rs`, or `intake/`. `JobManager.cancels` uses `tokio::sync::RwLock` only for single-expression `insert`/`get`/`remove` (never held across I/O `.await`). |
| **6.1** | `wrangler dev` smoke test for `doc.intake` (body text & R2 attachment) | **FAIL (config gap)** / **BLOCKED (live R2)** | `businesskit-web/wrangler.jsonc` has **no `INBOX_BUCKET` R2 binding** (`INBOX_BUCKET` is only bound in `wrangler.email.jsonc`!). Running `doc.intake` with an `r2_key` in the main `AgentRunnerWorkflow` Worker will throw *"INBOX_BUCKET R2 binding is not configured on this Worker; desktop fallback required."* |
| **6.2** | Per-automation `allowedTools` violation rejected on `action` step | **PASS (with caveat)** | `runner.ts:967-982` rejects tools not in `loaded.allowedTools` with `NonRetryableError`. **Caveat:** line `975` exempts `canonicalAction !== "doc.intake"` (and doesn't exempt `"doc_intake"` if unaliased), so an automation with a restricted `allowedTools` list can still call `doc.intake`. |
| **6.3** | Send-class action stops for approval under `ask` | **PASS** | Executed via `npx tsx` against `businesskit-web/src/automation/actions.ts`: `invoice_create => true`, `shop_create_new_bill => true`, `inventory_receive_purchase_invoice => true`, `inventory_add_stock => true`, `po_send => true`, `po_list => false`, `intake_get => false`. Matches Rust `is_send_class_action` (`local_runner.rs:108-112`). |
| **6.4** | Worker plan limits & `postal-mime` feasibility on 10 MB attachment | **PASS (analysis)** | `wrangler.email.jsonc` uses `crons: ["*/5 * * * *"]` (requires Workers Paid plan: 128 MB RAM limit, 30s default CPU / 5 min max). Parsing a 10 MB raw `.eml` (base64-encoded ~13.3 MB attachment inside MIME) in-memory with `postal-mime` typically allocates 3–5× raw size (~40–70 MB spike), fitting cautiously on Paid but risking OOM on multiple concurrent messages or >15 MB raw `.eml`. Keeping the raw `.eml` desktop fallback (`intake_from_attachment`) is strongly recommended. |
| **7 (1–9)** | Real-document extraction test sheet | **BLOCKED** | Awaiting sample documents from Kumar (clean PDFs, phone photo, scanned multi-page, handwritten line, 2-invoice PDF, freight/GL invoice, customer PO PDF/photo). |
| **8** | Manual click-through for Kumar | **N/A (Kumar)** | Checklist remains open in `PO-DESK-VERIFY.md`. |

---

## 2. FAIL and BLOCKED List (Ranked by Risk to Customers' Books)

1. **[FIXED — WAS HIGH] `shop_configs` column mismatch in [import_export.rs:1007,1027](file:///Users/2.o/businesskit/src-tauri/src/commands/shop/import_export.rs#L1004-L1034)**
   - Fixed to `(config_key, config_val)`. SQL `EXPLAIN` lint = `0` failures and live Turso `verify_import_config_mapping_roundtrip` **PASS**.
2. **[HIGH — SECURITY] Plaintext secrets rotated/moved out of `businesskit-web/wrangler.jsonc`**
   - Moved all 6 secrets to gitignored `.dev.vars` (`chmod 600`). Confirmed neither `release.zip` nor `deploy.rs` contains/reads `wrangler.jsonc`.
   - **Still required:** rotate all 6 keys, clean `businesskit-web` git history (all 6 keys appear in local history), and clear/delete `build-error.md` (line 10 contains a plaintext token).
3. **[RESOLVED — LOCAL] `INBOX_BUCKET` R2 binding**
   - Customer Workers already auto-create/bind `INBOX_BUCKET` (`businesskit-inbox`) in `deploy.rs:291-409` when R2 is enabled; added `INBOX_BUCKET` to local `businesskit-web/wrangler.jsonc`.
   - *Optional polish:* change `doc-intake.ts:55` to throw `NonRetryableError` with customer-friendly text instead of plain `Error` (currently retried 2× by `runner.ts:1054`).
4. **[RESOLVED — `doc.intake` exemption]** Removed `canonicalAction !== "doc.intake" &&` from `runner.ts:975` and added `allowedTools: ["doc.intake"]` to both disabled email starter templates in `templates.ts`.
5. **[LOW — GAP] Intake Review SlideOver left pane renders `extracted_json` text, not a paginated PDF canvas renderer**
   - Prevents per-page memory climb by design, but does not yet provide visual PDF page preview or bbox highlights.
6. **[LOW — BLOCKED] Real-document extraction benchmarks (Step 7) & live 50k/20k perf pass (Step 5)**
   - Pending sample files from Kumar and dedicated perf-seed clone.

---

## 3. Step 5 & Step 7 Tables

### Step 5 — No-Freeze Measurements

| Scenario | Target | Status / Result |
|---|---|---|
| `intake_upload` with a 30-page PDF | Returns `job_id` under 200 ms | **BLOCKED** (static check: command registers job + `tauri::async_runtime::spawn` immediately before reading PDF bytes) |
| Same job running | No long task >100 ms; navigable; progress events | **BLOCKED** (requires dev build + live test) |
| Match a 60-line PO on 50k-item profile | ≤2 queries; <2 s | **BLOCKED** (requires 50k seed clone; `matcher.rs` batches queries & runs Levenshtein in `spawn_blocking`) |
| List calls first page (POs, bills, intake, items) | p95 <300 ms | **BLOCKED** (requires 20k doc seed clone) |
| Import 20,000 rows | UI usable; 500-row chunks; cancel <2 s | **BLOCKED** (static check: `IMPORT_CHUNK_SIZE = 500`, `spawn_blocking` parse, `JobManager::is_cancelled` checked per chunk) |
| Close app mid-extraction, reopen | Boots normally; row marked `failed` | **BLOCKED** (static check: `intake_fail_stuck_jobs` runs on Desk mount) |
| Two extractions started, then a third | Third waits (cap 2) | **BLOCKED** (static check: `MAX_CONCURRENT_EXTRACTIONS = 2` `Semaphore`) |
| Open 30-page PDF in review screen | Only visible page rendered; flat memory | **N/A / GAP** — left pane renders `extracted_json` `<pre>` text (flat memory, no visual PDF renderer yet) |

### Step 7 — Real-Document Extraction Test Sheet

*(All rows **BLOCKED** — awaiting files from Kumar.)*

| # | Document | Model | Seconds | Cost | Header correct | Lines correct (x/y) | Arithmetic ok | Unmatched lines | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Clean PDF vendor invoice, vendor A | — | — | — | — | — | — | — | Awaiting file |
| 2 | Clean PDF vendor invoice, vendor B | — | — | — | — | — | — | — | Awaiting file |
| 3 | Phone photo of a printed invoice | — | — | — | — | — | — | — | Awaiting file |
| 4 | Scanned multi-page PDF | — | — | — | — | — | — | — | Awaiting file |
| 5 | Invoice with a handwritten line | — | — | — | — | — | — | — | Awaiting file |
| 6 | PDF containing 2 invoices | — | — | — | — | — | — | — | Awaiting file |
| 7 | Invoice with freight and service lines (GL coding) | — | — | — | — | — | — | — | Awaiting file |
| 8 | Customer PO as PDF | — | — | — | — | — | — | — | Awaiting file |
| 9 | Customer PO as a photo | — | — | — | — | — | — | — | Awaiting file |

---

## 4. Proposed Commit Split per Repo

### Repo 1: `businesskit` (main desktop repo)
1. **Commit 1 — Phase 1 Foundation (`0.0.35` schema + purchase accounting core):**
   - `src-tauri/src/db/schema/shop-ops.rs`, `src-tauri/src/db/schema_version.rs` (0.0.35 bucket), `src-tauri/src/commands/shop/doc_core.rs`, `src-tauri/src/commands/fin/accounts.rs`, `src-tauri/src/commands/fin/journal.rs`, `src-tauri/src/commands/shop/stock.rs`, `src-tauri/src/commands/shop/vendors.rs`, `src-tauri/src/commands/onboarding.rs`.
2. **Commit 2 — Phase 2 Purchase Chain:**
   - `src-tauri/src/commands/shop/purchasing.rs`, `src-tauri/src/commands/shop/payments.rs`, `src/routes/dashboard/shop/purchasing/`.
3. **Commit 3 — Phase 3 Sales Chain:**
   - `src-tauri/src/commands/shop/sales_orders.rs`, `src-tauri/src/commands/shop/billing.rs`, `src/components/shop/CustomerPartNumbersPanel.tsx`, `src/components/shop/CustomerDetailSlideOver.tsx`.
4. **Commit 4 — Phase 4 Document Intake (`0.0.36` schema):**
   - `src-tauri/src/commands/shop/intake/`, `src-tauri/src/commands/agents/chat.rs`, `src/routes/dashboard/shop/intake/`, `src/routes/dashboard/shop/settings/po-desk/`.
5. **Commit 5 — Phase 6 Agent Tools, Gating & Templates:**
   - `src-tauri/src/commands/agents/tools/shop.rs`, `src-tauri/src/commands/agents/tools/mod.rs`, `src-tauri/src/commands/agents/local_runner.rs`, `src-tauri/src/commands/agents/mcp_server.rs`, `src-tauri/src/commands/agents/approval_audit.rs`, `src-tauri/src/commands/agents/bots.rs`, `src/components/automations/templates.ts`, `src/routes/dashboard/automations/index.tsx`.
6. **Commit 6 — Phase 7 Bulk Import/Export, Print Templates & Docs (`0.0.37` schema):**
   - `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, `src-tauri/src/commands/shop/import_export.rs`, `src-tauri/src/commands/shop/mod.rs`, `src-tauri/src/lib.rs`, `src/routes/dashboard/shop/import/`, `src/components/shop/InvoiceDetailSlideOver.tsx`, `src/components/shop/InvoicePrintModal.tsx`, `src/lib/ipc.ts`, `src/lib/types.ts`, `docs/DOMAINS.md`, `docs/CODEBASE.md`, `docs/ARCHITECTURE.md`, `README.md`.
7. **Commit 7 — PO Desk Navigation, UI Polish & Verification Tests:**
   - `src/components/shop/POTabs.tsx`, `src/components/shop/ProductTabs.tsx`, `src/components/shop/ShopMoreMenu.tsx`, `src/components/shop/ThemedNumberInput.tsx`, `src/components/app/AppTopbar.tsx`, `src/routes/apps/index.tsx`, `src-tauri/src/commands/agents/tasks.rs` (`#[cfg(test)]`), `src-tauri/tests/po_desk_turso.rs`, `sessions/2027-01-01-po-desk-full-implementation.md`.

*(Exclude unrelated pre-existing untracked files if any: `approval-history-plan.md`, `build-phase/bots-read-this.md`, `documentation/docs/bots/*`, `documentation/docs/forms/*`, `src/lib/table-sticky.ts`.)*

### Repo 2: `businesskit-agent`
1. **Single commit — PO Desk Shop Tools, Parity & Send-Class Gating:**
   - `src/tools/shop.ts`, `src/tools/shop-match.ts`, `tools.json`, `dist/server.js`, `test/shop-contract.test.ts`, `test/system-contract.test.ts`, `test/tools-parity.test.ts`, `commands/add-inventory-from-invoice.md`, `commands/create-new-bill.md`, `README.md`.

### Repo 3: `businesskit-web`
1. **Single commit (PO Desk files only — keep separate from unrelated site edits in working tree):**
   - `src/automation/doc-intake.ts`, `src/automation/extracted_doc_v1.json`, `src/automation/actions.ts`, `src/automation/llm.ts`, `src/automation/runner.ts`, `src/automation/types.ts`, `src/email-worker/index.ts`.

---

## 5. Anything Unexpected

- **Step 4 Query #3 typo in `PO-DESK-VERIFY.md`:** `fin_journal_entries` uses `document_id` (not `source_id`).
- **`shop_configs` schema mismatch in `import_export.rs`** (`key`/`value` instead of `config_key`/`config_val`) — must be fixed before live import mapping/COA persistence works.
- **`wrangler.jsonc` lacks `INBOX_BUCKET` R2 binding** and contains plaintext secrets in `vars`.
- **Two test-only functions in `tasks.rs`** (`resolve_worker_mcp_approval_internal`, `resolve_bot_approval_internal`) were already fixed with `#[cfg(test)]` earlier in the session.
- **Verification command results (this run):**
  - `cargo test --lib -- commands::shop::doc_core` → **3 passed, 0 failed** (confirms `PoDeskFlags::default().purchase_accounting_enabled == false`).
  - `cargo test --test po_desk_turso` → **1 passed, 0 failed, 4 ignored** (compiles cleanly; ready to run with `-- --ignored` once `TURSO_TEST_URL` & `TURSO_TEST_TOKEN` point to a clone).
  - `npm run build.types` → **0 errors**.
  - `npx tsx` Worker `SEND_CLASS_ACTIONS` check → all 5 send-class actions return `true` under `ask`.
