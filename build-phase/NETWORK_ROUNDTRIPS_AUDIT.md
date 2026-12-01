# Network Roundtrips & N+1 Audit (Turso Cloud HTTP Pipeline)

> **Context**: BusinessKit uses 100% remote Turso Cloud over HTTP (`TursoConn`), NOT embedded SQLite.  
> Each `conn.execute` or `stmt.query` is an HTTP roundtrip over the internet (~100–250ms). Running queries in loops (`for` / `while`) multiplies latency (e.g. 20 iterations = 3–5 seconds freeze).  
> All 12 items identified across the codebase have now been systematically resolved using scalable, O(1) query patterns.

---

## 🏆 Resolved Bottlenecks

### 1. `fin_get_vendor_itc_summary` — GST ITC Summary
- **Location**: `src-tauri/src/commands/fin/gst.rs`
- **Resolution**: Replaced the inner per-vendor `lstmt.query(vendor_id, from, to)` loop with a single pre-fetched SQL query grouping by `(vendor_id, account_code)` joined with vendor bills. Results are mapped into `HashMap<String, (f64, f64, f64)>` in memory.
- **Impact**: Reduced latency from ~5–7 seconds (30 roundtrips) to a single HTTP roundtrip (~150ms).

### 2. `shop_cancel_aggregator_order` & Restaurant Settlements
- **Location**: `src-tauri/src/commands/shop/restaurant.rs`
- **Resolution**: Replaced per-item stock balance queries (`ORDER BY created_at DESC, rowid DESC LIMIT 1`) with a single batch window function query (`ROW_NUMBER() OVER (PARTITION BY item_id ORDER BY created_at DESC, rowid DESC) WHERE rn = 1`). Converted per-item ledger inserts into multi-row batch insert with running balance tracking in memory. Order placement line inserts also converted to multi-row inserts.
- **Impact**: Replaced 20+ roundtrips per cancelled/placed order with 2 atomic batch requests.

### 3. `zernio_list_inbox_conversations` — Social Inbox
- **Location**: `src-tauri/src/commands/social.rs`
- **Resolution**: Pre-queried all external account connections across connections for the active profile into `HashMap<String, Vec<String>>`. Removed all database queries from inside the connection loop.
- **Impact**: Zero database queries inside the conversation loop.

### 4. `post_journal_entry` — Double-Entry Ledger Line Posting
- **Location**: `src-tauri/src/commands/fin/journal.rs`
- **Resolution**: Replaced sequential `for` loop executing `INSERT INTO fin_journal_lines` per line with a single parameterized multi-row `INSERT INTO fin_journal_lines VALUES (...), (...)`.
- **Impact**: Reduced line posting latency from 6+ sequential roundtrips (~1.2s) to 1 roundtrip (~120ms).

### 5. `shop_receive_stock` — Stock Receiving
- **Location**: `src-tauri/src/commands/shop/stock.rs`
- **Resolution**: 
  - Pre-fetched starting stock balances for all items in `data.lines` using a single `WHERE warehouse_id = ? AND item_id IN (...) GROUP BY item_id` query into a `HashMap<String, f64>`.
  - Calculated running balances in memory.
  - Multi-row inserted all `shop_stock_ledger` entries in 1 execute.
  - Multi-row inserted all `shop_item_batches` entries in 1 execute.
  - Multi-row inserted all `shop_document_lines` in 1 execute.
  - Bundled all variant stock updates and master `shop_items` updates (price, cost, mrp, pack_size, conversion_factor, schemes) into a single HTTP pipeline request.
- **Impact**: A 10-line goods receipt dropped from ~122 sequential roundtrips (~25s freeze) to just 5 atomic operations (~0.8s).

### 6. `update_form_questions` — Forms Builder
- **Location**: `src-tauri/src/commands/forms.rs`
- **Resolution**: Replaced the sequential `for` loop executing `INSERT INTO questions` with a single multi-row parameterized `INSERT INTO questions VALUES (...), (...)`.
- **Impact**: Form builder saving is now instant (1 DELETE + 1 batch INSERT + 1 UPDATE).

### 7. `sliders_create` & `sliders_update` — Media Sliders
- **Location**: `src-tauri/src/commands/sliders.rs`
- **Resolution**: Converted per-slide item sequential `INSERT INTO slider_items` loops into single multi-row batch inserts in both `sliders_create` and `sliders_update`.
- **Impact**: Slider creation/syncing now completes in 1 insert roundtrip.

### 8. `create_agent_command` & `update_agent_command` — Agent Command Tags
- **Location**: `src-tauri/src/commands/agents/commands.rs`
- **Resolution**: Audited and confirmed: `super::tools::registry_for_domain` loop runs entirely in-memory against a static Rust slice. Zero network calls exist in the loop.

### 9. `fin_seed_tax_rates` — GST Tax Rate Seeding
- **Location**: `src-tauri/src/commands/fin/tax.rs`
- **Resolution**: Replaced 5 sequential `INSERT` roundtrips with a single Turso HTTP pipeline request (`conn.send_pipeline_request`), matching `seed_default_accounts_batch`.
- **Impact**: 5 roundtrips -> 1 roundtrip.

### 10. `fin_seed_currency_rates` — Currency Exchange Rates
- **Location**: `src-tauri/src/commands/fin/currency.rs`
- **Resolution**: Replaced the 24 sequential currency rate `INSERT` calls with a single multi-row `INSERT INTO fin_currency_rates VALUES (...), (...) ON CONFLICT(id) DO UPDATE SET ...` query.
- **Impact**: Reduced 24 network roundtrips (~5 seconds) to 1 roundtrip (~150ms).

### 11. `create_community` — Community Spaces & Badges Presets
- **Location**: `src-tauri/src/commands/community.rs`
- **Resolution**: Converted category preset loop (7 executes) and badge preset loop (7 executes) into 2 multi-row batch insert statements.
- **Impact**: Reduced 14 sequential roundtrips to 2 requests.

### 12. `ensure_builtin_commands` — Agent Commands Seeding
- **Location**: `src-tauri/src/commands/agents/commands.rs`
- **Resolution**: Replaced 13 sequential `conn.execute` statements with a single atomic Turso pipeline request (`send_pipeline_request`).
- **Impact**: Reduced 13 roundtrips (~2.5s) to 1 pipeline request (~150ms).

---

## 🏛️ Reference Patterns & Best Practices

1. **Batch Fetching with `WHERE ... IN (...)` + `HashMap`**:
   Pre-query all related foreign keys in a single query with dynamic placeholders (`vec!["?"; ids.len()].join(", ")`), then map into memory for O(1) lookups during aggregation.
2. **Window Function for Latest Records**:
   Use `ROW_NUMBER() OVER (PARTITION BY item_id ORDER BY created_at DESC, rowid DESC) AS rn` with `WHERE rn = 1` instead of querying `LIMIT 1` inside an item loop.
3. **Multi-Row Parameterized `INSERT`**:
   Construct `INSERT INTO table (cols...) VALUES (?, ?), (?, ?)...` dynamically with `placeholders.join(", ")` and `params.extend(...)`. This allows dozens of records to be inserted in a single roundtrip.
4. **Turso HTTP Pipeline (`send_pipeline_request`)**:
   For mixed statements or `ON CONFLICT` presets (accounts, tax rates, agent commands), bundle `requests: [ { type: "execute", stmt: ... }, ... ]` into a single HTTP POST request.

