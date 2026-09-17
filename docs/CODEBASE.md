# Codebase Index & Complete Rust Command Reference

This document provides a comprehensive index of all Rust backend modules, database layers, and the exact `#[tauri::command]` functions exported across the codebase. Use this as an exact cheat sheet when writing IPC calls (`invoke()`) or backend handlers.

---

## 1. Core Architecture & Backend State

| File | Purpose & Key Structures / Functions |
|------|--------------------------------------|
| [`src-tauri/src/lib.rs`](file:///Users/2.o/businesskit/src-tauri/src/lib.rs) | Application entry point, `AppState` (`central_db`, `user_db`, `active_profile_id`, `organization`, `license`, `ready_profiles`, `schema_cache`, `auth_session`), and global `generate_handler!` registration. |
| [`src-tauri/src/db/turso.rs`](file:///Users/2.o/businesskit/src-tauri/src/db/turso.rs) | `TursoConn` HTTP client using `reqwest` + bundled Mozilla `webpki-roots`. Bypasses mobile CA sandbox limits. `conn.query()`, `conn.execute()`, `turso_params![]`. |
| [`src-tauri/src/db/central.rs`](file:///Users/2.o/businesskit/src-tauri/src/db/central.rs) | `CentralDb` client queries: `get_organization_by_owner`, `get_profiles_for_user`, `get_userdb_creds`, `stamp_provisioned_at`. |
| [`src-tauri/src/db/user.rs`](file:///Users/2.o/businesskit/src-tauri/src/db/user.rs) | `UserDb` active profile connection wrapper over `TursoConn`. |
| [`src-tauri/src/db/provision.rs`](file:///Users/2.o/businesskit/src-tauri/src/db/provision.rs) | UserDB DDL runner: `run_all()` calling domain `provision()` functions sequentially. |
| [`src-tauri/src/db/schema_version.rs`](file:///Users/2.o/businesskit/src-tauri/src/db/schema_version.rs) | Sequential migration runner executed on app startup. |
| [`src-tauri/src/vault.rs`](file:///Users/2.o/businesskit/src-tauri/src/vault.rs) | AES-256-GCM encryption & PBKDF2 (100k rounds) token decryption (`vault::encrypt`, `vault::decrypt`). |
| [`src-tauri/src/license/mod.rs`](file:///Users/2.o/businesskit/src-tauri/src/license/mod.rs) | Offline/online license verification, 24-hr recheck scheduler, cached user ID management. |
| [`src-tauri/src/rbac.rs`](file:///Users/2.o/businesskit/src-tauri/src/rbac.rs) | Role-based permission validation helpers (`admin`, `member`, `viewer`). |

---

## 2. Shop & Operations Commands (`src-tauri/src/commands/shop/`)

### `commands/shop/items.rs`
- `shop_create_item(state, data: CreateItemInput) -> Result<ShopItem, String>`
- `shop_list_items(state, category_id?, item_type?, limit?, offset?) -> Result<Vec<ShopItem>, String>`
- `shop_get_item(state, item_id: String) -> Result<ShopItem, String>`
- `shop_update_item(state, item_id: String, data: UpdateItemInput) -> Result<ShopItem, String>`
- `shop_delete_item(state, item_id: String) -> Result<(), String>`
- `shop_search_items_by_barcode(state, barcode: String) -> Result<Option<ShopItem>, String>`

### `commands/shop/billing.rs`
- `shop_create_document(state, data: CreateDocumentInput) -> Result<ShopDocument, String>` *(Auto-posts to double-entry journal if final invoice)*
- `shop_get_document(state, doc_id: String) -> Result<ShopDocumentDetail, String>`
- `shop_list_documents(state, doc_type?, status?, customer_id?, limit?, offset?) -> Result<Vec<ShopDocument>, String>`
- `shop_update_document_status(state, doc_id: String, status: String) -> Result<(), String>`
- `shop_cancel_document(state, doc_id: String, reason: String) -> Result<(), String>`
- `shop_get_next_document_number(state, doc_type: String) -> Result<String, String>`

### `commands/shop/stock.rs`
- `shop_get_stock_positions(state, warehouse_id?, item_id?) -> Result<Vec<StockPosition>, String>`
- `shop_adjust_stock(state, data: AdjustStockInput) -> Result<StockLedgerEntry, String>`
- `shop_transfer_stock(state, data: TransferStockInput) -> Result<(), String>`
- `shop_receive_stock(state, data: ReceiveStockInput) -> Result<StockLedgerEntry, String>`
- `shop_set_reorder_rule(state, data: ReorderRuleInput) -> Result<(), String>`
- `shop_list_reorder_rules(state, warehouse_id?) -> Result<Vec<ReorderRule>, String>`

### `commands/shop/payments.rs`
- `shop_record_payment(state, data: RecordPaymentInput) -> Result<DocumentPayment, String>`
- `shop_list_payments_for_document(state, doc_id: String) -> Result<Vec<DocumentPayment>, String>`
- `shop_get_payment(state, payment_id: String) -> Result<DocumentPayment, String>`

### `commands/shop/restaurant.rs`
- `shop_list_restaurant_tables(state, location_id?) -> Result<Vec<RestaurantTable>, String>`
- `shop_create_restaurant_table(state, data: CreateTableInput) -> Result<RestaurantTable, String>`
- `shop_update_table_status(state, table_id: String, status: String) -> Result<(), String>`
- `shop_delete_restaurant_table(state, table_id: String) -> Result<(), String>`
- `shop_check_table_availability(state, location_id: String, reservation_time: i64, covers: u32) -> Result<bool, String>`
- `shop_list_restaurant_reservations(state, date_str?) -> Result<Vec<TableReservation>, String>`
- `shop_create_table_reservation(state, data: CreateReservationInput) -> Result<TableReservation, String>`
- `shop_update_reservation_status(state, reservation_id: String, status: String) -> Result<(), String>`
- `shop_send_kot(state, data: SendKotInput) -> Result<KotHeader, String>`
- `shop_list_kots(state, status?, table_id?) -> Result<Vec<KotDetail>, String>`
- `shop_update_kot_status(state, kot_id: String, status: String) -> Result<(), String>`
- `shop_update_kot_line(state, line_id: String, status: String) -> Result<(), String>`
- `shop_delete_kot_line(state, line_id: String) -> Result<(), String>`
- `shop_list_recipes(state, item_id?) -> Result<Vec<RecipeHeader>, String>`
- `shop_save_recipe(state, data: SaveRecipeInput) -> Result<RecipeHeader, String>`
- `shop_delete_recipe(state, recipe_id: String) -> Result<(), String>`
- `shop_list_staff(state, role?) -> Result<Vec<ShopStaff>, String>`
- `shop_create_staff(state, data: CreateStaffInput) -> Result<ShopStaff, String>`
- `shop_update_staff(state, staff_id: String, data: UpdateStaffInput) -> Result<(), String>`
- `shop_delete_staff(state, staff_id: String) -> Result<(), String>`
- `shop_update_table_waiter(state, table_id: String, staff_id: Option<String>) -> Result<(), String>`

### `commands/shop/stays.rs`
- `shop_list_stay_rooms(state, location_id?) -> Result<Vec<StayRoom>, String>`
- `shop_create_stay_room(state, data: CreateRoomInput) -> Result<StayRoom, String>`
- `shop_update_stay_room(state, room_id: String, data: UpdateRoomInput) -> Result<(), String>`
- `shop_delete_stay_room(state, room_id: String) -> Result<(), String>`
- `shop_list_stay_reservations(state, status?, checkin_date?, checkout_date?) -> Result<Vec<StayReservation>, String>`
- `shop_create_stay_reservation(state, data: CreateStayReservationInput) -> Result<StayReservation, String>`
- `shop_check_in_guest(state, reservation_id: String, guest_ids: Vec<String>, room_id: String) -> Result<(), String>`
- `shop_check_out_guest(state, reservation_id: String) -> Result<(), String>`
- `shop_get_stay_folio(state, reservation_id: String) -> Result<StayFolio, String>`
- `shop_add_stay_folio_charge(state, data: AddFolioChargeInput) -> Result<FolioCharge, String>`
- `shop_settle_stay_folio(state, folio_id: String, payment_mode: String, amount: f64) -> Result<(), String>`

### `commands/shop/customers.rs` & `vendors.rs`
- `shop_create_customer(state, data: CreateCustomerInput) -> Result<Customer, String>`
- `shop_list_customers(state) -> Result<Vec<Customer>, String>`
- `shop_search_customers(state, query: String) -> Result<Vec<Customer>, String>`
- `shop_get_customer_detail(state, customer_id: String) -> Result<CustomerDetail, String>`
- `shop_update_customer(state, customer_id: String, data: UpdateCustomerInput) -> Result<(), String>`
- `shop_create_vendor(state, data: CreateVendorInput) -> Result<Vendor, String>`
- `shop_list_vendors(state) -> Result<Vec<Vendor>, String>`
- `shop_get_vendor_detail(state, vendor_id: String) -> Result<VendorDetail, String>`
- `shop_link_vendor_item(state, data: LinkVendorItemInput) -> Result<(), String>`

### `commands/shop/categories.rs`, `brands.rs`, `units.rs`, `collections.rs`, `price_lists.rs`
- `shop_list_categories(state) -> Result<Vec<ShopCategory>, String>`
- `shop_create_category(state, data: CreateCategoryInput) -> Result<ShopCategory, String>`
- `shop_list_brands(state) -> Result<Vec<ShopBrand>, String>`
- `shop_create_brand(state, data: CreateBrandInput) -> Result<ShopBrand, String>`
- `shop_list_units(state) -> Result<Vec<ShopUnit>, String>`
- `shop_create_unit(state, data: CreateUnitInput) -> Result<ShopUnit, String>`
- `shop_list_collections(state) -> Result<Vec<ShopCollection>, String>`
- `shop_create_collection(state, data: CreateCollectionInput) -> Result<ShopCollection, String>`
- `shop_list_price_lists(state) -> Result<Vec<ShopPriceList>, String>`
- `shop_create_price_list(state, data: CreatePriceListInput) -> Result<ShopPriceList, String>`

---

## 3. Finance, Bookkeeping & Tax Commands (`src-tauri/src/commands/fin/`)

### `commands/fin/accounts.rs` & `journal.rs`
- `fin_seed_default_accounts(state) -> Result<(), String>` *(Seeds 50+ standard Chart of Accounts)*
- `fin_list_accounts(state) -> Result<Vec<Account>, String>`
- `fin_create_account(state, data: CreateAccountInput) -> Result<Account, String>`
- `fin_post_document(state, doc_id: String) -> Result<JournalEntry, String>`
- `fin_get_journal_entry(state, entry_id: String) -> Result<JournalEntryDetail, String>`
- `fin_list_journal_entries(state, limit?, offset?) -> Result<Vec<JournalEntry>, String>`

### `commands/fin/bank.rs` & `expenses.rs`
- `fin_create_bank_account(state, data: CreateBankAccountInput) -> Result<BankAccount, String>`
- `fin_list_bank_accounts(state) -> Result<Vec<BankAccount>, String>`
- `fin_import_bank_statement(state, bank_account_id: String, csv_content: String) -> Result<u32, String>`
- `fin_list_bank_transactions(state, bank_account_id: String) -> Result<Vec<BankTransaction>, String>`
- `fin_match_transaction(state, transaction_id: String, journal_entry_id: String) -> Result<(), String>`
- `fin_unmatch_transaction(state, transaction_id: String) -> Result<(), String>`
- `fin_create_expense(state, data: CreateExpenseInput) -> Result<Expense, String>`
- `fin_list_expenses(state, limit?, offset?) -> Result<Vec<Expense>, String>`

### `commands/fin/tax.rs`, `gst.rs`, `einvoice.rs`, `eway.rs`, `tds.rs`
- `fin_get_tax_config(state) -> Result<TaxConfig, String>`
- `fin_set_tax_regime(state, data: SetTaxRegimeInput) -> Result<(), String>`
- `fin_list_tax_rates(state) -> Result<Vec<TaxRate>, String>`
- `fin_create_tax_rate(state, data: CreateTaxRateInput) -> Result<TaxRate, String>`
- `fin_assign_tax_rate_to_item(state, item_id: String, tax_rate_id: String) -> Result<(), String>`
- `fin_get_gst_return_summary(state, return_type: String, period: String) -> Result<GstReturnSummary, String>`
- `fin_mark_return_filed(state, return_type: String, period: String, arn: String) -> Result<(), String>`
- `fin_generate_einvoice(state, doc_id: String) -> Result<EInvoiceLog, String>`
- `fin_get_einvoice_status(state, doc_id: String) -> Result<EInvoiceStatus, String>`
- `fin_generate_eway_bill(state, data: GenerateEWayBillInput) -> Result<EWayBillLog, String>`
- `fin_list_eway_bills(state) -> Result<Vec<EWayBillLog>, String>`
- `fin_log_tds_entry(state, data: LogTdsInput) -> Result<(), String>`
- `fin_list_tds_entries(state, period?) -> Result<Vec<TdsEntry>, String>`

### `commands/fin/reports.rs` & `currency.rs`
- `fin_get_profit_and_loss(state, from_date: i64, to_date: i64) -> Result<ProfitAndLossReport, String>`
- `fin_get_balance_sheet(state, as_of_date: i64) -> Result<BalanceSheetReport, String>`
- `fin_get_trial_balance(state, as_of_date: i64) -> Result<TrialBalanceReport, String>`
- `fin_list_currency_rates(state) -> Result<Vec<CurrencyRate>, String>`
- `fin_set_currency_rate(state, currency: String, rate_to_base: f64) -> Result<(), String>`

---

## 4. Core Platform Commands (`src-tauri/src/commands/*.rs`)

| Module | Exported Tauri Commands |
|--------|-------------------------|
| [`auth.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/auth.rs) | `auth_status`, `sign_in` (loopback on port 4666 without blind kills), `sign_out` (clears in-memory state and purges cached `.dat` files), `get_auth_tokens`, `set_auth_tokens`, `get_current_user` |
| [`profile.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/profile.rs) | `get_projects`, `create_project`, `switch_project`, `get_profile`, `update_profile`, `get_provision_status`, `get_userdb_status`, `provision_user_db_now`, `provision_migrations_now` |
| [`organization.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/organization.rs) | `get_organization`, `get_user_organizations`, `switch_organization`, `create_new_organization`, `get_plan_allocations`, `assign_profile_plan`, `connect_user_db`, `switch_project` (enforces `verify_profile_access` at Step 0 before cache check) |
| [`analytics.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/analytics.rs) | `get_profile_analytics`, `get_category_analytics`, `get_link_analytics`, `get_single_category_analytics`, `get_single_link_analytics` |
| [`social.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/social.rs) | `list_social_accounts`, `connect_social_account`, `disconnect_social_account`, `create_social_post`, `list_social_posts`, `delete_social_post`, `publish_social_post_now` |
| [`crm.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/crm.rs) | `list_contacts`, `create_contact`, `update_contact`, `delete_contact`, `list_deals`, `create_deal`, `update_deal`, `delete_deal` |
| [`forms.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/forms.rs) | `list_forms`, `create_form`, `update_form`, `delete_form`, `toggle_form_published`, `list_form_questions`, `update_form_questions`, `list_submissions`, `get_form_analytics` |
| [`content.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/content.rs) | `list_cms`, `update_cms`, `list_content`, `get_content`, `create_content`, `update_content`, `delete_content`, `publish_content`, `unpublish_content`, `archive_content`, `list_categories`, `list_collections`, `create_collection` |
| [`jobs.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/jobs.rs) | `get_job_listings`, `create_job_listing`, `update_job_listing`, `delete_job_listing`, `get_job_applications`, `update_job_application_status`, `get_job_analytics`, `aggregate_job_analytics` |
| [`community.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/community.rs) | `list_communities`, `get_community`, `create_community`, `update_community`, `delete_community`, `publish_community`, `get_community_members`, `approve_member`, `ban_member`, `list_community_posts`, `create_post`, `delete_post`, `pin_post`, `get_community_leaderboard`, `list_community_events`, `get_community_analytics` |
| [`media.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/media.rs) | `upload_media`, `list_media`, `delete_media`, `process_image` |
| [`deploy.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/deploy.rs) | `connect_cloudflare`, `deploy_frontend`, `get_deployment_status`, `check_for_updates` |
| [`gsc.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/gsc.rs) | `list_gsc_sites`, `get_gsc_analytics`, `sync_gsc_data` |
| [`ads.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/ads.rs) | `list_ad_campaigns`, `get_ads_analytics`, `sync_ads_data` |

---

## 5. Major Feature Entry Points

| Feature | Frontend Route Entry Point | Backend Handler Module | Key UI Components |
|---------|────────────────────────────|────────────────────────|───────────────────|
| **Shop Products & Inventory** | [`src/routes/dashboard/shop/products/`](file:///Users/2.o/businesskit/src/routes/dashboard/shop/products/) | [`commands/shop/items.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/shop/items.rs), [`stock.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/shop/stock.rs) | [`AddProductModal.tsx`](file:///Users/2.o/businesskit/src/components/shop/AddProductModal.tsx), [`ShopProductTable.tsx`](file:///Users/2.o/businesskit/src/components/shop/ShopProductTable.tsx), [`ReceiveStockSlideOver.tsx`](file:///Users/2.o/businesskit/src/components/shop/ReceiveStockSlideOver.tsx) |
| **Billing & POS** | [`src/routes/dashboard/shop/products/billing/`](file:///Users/2.o/businesskit/src/routes/dashboard/shop/products/billing/) | [`commands/shop/billing.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/shop/billing.rs), [`payments.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/shop/payments.rs) | [`NewBillModal.tsx`](file:///Users/2.o/businesskit/src/components/shop/NewBillModal.tsx), [`BillingTable.tsx`](file:///Users/2.o/businesskit/src/components/shop/BillingTable.tsx), [`InvoicePrintModal.tsx`](file:///Users/2.o/businesskit/src/components/shop/InvoicePrintModal.tsx) |
| **Restaurant & Café** | [`src/routes/dashboard/shop/restaurant/`](file:///Users/2.o/businesskit/src/routes/dashboard/shop/restaurant/) | [`commands/shop/restaurant.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/shop/restaurant.rs) | [`TableLayoutGrid.tsx`](file:///Users/2.o/businesskit/src/components/shop/restaurant/TableLayoutGrid.tsx), [`KOTQueueCard.tsx`](file:///Users/2.o/businesskit/src/components/shop/restaurant/KOTQueueCard.tsx), [`RecipeBuilderSlideOver.tsx`](file:///Users/2.o/businesskit/src/components/shop/restaurant/RecipeBuilderSlideOver.tsx) |
| **Hotel & Stays** | [`src/routes/dashboard/shop/stays/`](file:///Users/2.o/businesskit/src/routes/dashboard/shop/stays/) | [`commands/shop/stays.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/shop/stays.rs) | [`RoomLayoutGrid.tsx`](file:///Users/2.o/businesskit/src/components/shop/stays/RoomLayoutGrid.tsx), [`RateCalendarModal.tsx`](file:///Users/2.o/businesskit/src/components/shop/stays/RateCalendarModal.tsx), [`FolioDetailSlideOver.tsx`](file:///Users/2.o/businesskit/src/components/shop/stays/FolioDetailSlideOver.tsx) |
| **Customers & Vendors** | [`src/routes/dashboard/shop/customers/`](file:///Users/2.o/businesskit/src/routes/dashboard/shop/customers/), [`vendors/`](file:///Users/2.o/businesskit/src/routes/dashboard/shop/vendors/) | [`commands/shop/customers.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/shop/customers.rs), [`vendors.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/shop/vendors.rs) | [`CustomerDetailSlideOver.tsx`](file:///Users/2.o/businesskit/src/components/shop/CustomerDetailSlideOver.tsx), [`VendorLookupSlideOver.tsx`](file:///Users/2.o/businesskit/src/components/shop/VendorLookupSlideOver.tsx) |
| **Accounts & Bookkeeping** | [`src/routes/dashboard/accounts/`](file:///Users/2.o/businesskit/src/routes/dashboard/accounts/) | [`commands/fin/accounts.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/fin/accounts.rs), [`journal.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/fin/journal.rs), [`bank.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/fin/bank.rs) | `AccountTree`, `JournalTable`, `BankReconciliation`, `ExpenseForm` |
| **Tax & Compliance** | [`src/routes/dashboard/tax/`](file:///Users/2.o/businesskit/src/routes/dashboard/tax/) | [`commands/fin/tax.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/fin/tax.rs), [`gst.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/fin/gst.rs), [`einvoice.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/fin/einvoice.rs), [`eway.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/fin/eway.rs) | `TaxRegimeConfig`, `GSTRSummaryCard`, `EInvoiceLogTable`, `EWayBillModal` |
| **Auth & OAuth** | [`src/routes/index.tsx`](file:///Users/2.o/businesskit/src/routes/index.tsx) | [`commands/auth.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/auth.rs) | `AuthModal`, `OAuthCallback` |
| **Profile Switch & Provision** | [`src/routes/dashboard/layout.tsx`](file:///Users/2.o/businesskit/src/routes/dashboard/layout.tsx) | [`commands/profile.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/profile.rs) | `ProfileSwitcher`, `ProvisionGate` |
| **Analytics Dashboard** | [`src/routes/dashboard/index.tsx`](file:///Users/2.o/businesskit/src/routes/dashboard/index.tsx) | [`commands/analytics.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/analytics.rs) | `AnalyticsCards`, `VisitorsGraph` |
| **Social Media Suite** | [`src/routes/dashboard/social/`](file:///Users/2.o/businesskit/src/routes/dashboard/social/) | [`commands/social.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/social.rs) | `PostComposer`, `SocialQueue` |
| **CRM & Leads** | [`src/routes/dashboard/crm/`](file:///Users/2.o/businesskit/src/routes/dashboard/crm/) | [`commands/crm.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/crm.rs) | `LeadsTable`, `ContactModal` |
| **Forms Builder** | [`src/routes/dashboard/forms/`](file:///Users/2.o/businesskit/src/routes/dashboard/forms/) | [`commands/forms.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/forms.rs) | `FormBuilder`, `SubmissionViewer` |

---

## 6. CRITICAL: What NOT to Touch & Why

1. **`businesskit-web/`**: Read-only reference web codebase used for UI/UX 1:1 parity matching. **Do not modify files here**.
2. **`src-tauri/src/db/turso.rs`**: Core HTTP client shim built specifically to bypass iOS/Android sandbox native TLS failures. Do not re-introduce native `libsql` C-bindings.
3. **`src-tauri/src/db/schema_version.rs`**: Sequential schema migration runner contract. Altering past version numbers breaks existing databases.
4. **`src/lib/ipc.ts` Command Signatures**: Frontend TS names and parameter keys must match Rust `#[tauri::command]` function signatures and `snake_case` JSON field expectations.
5. **Double-Entry Journal Invariants**: Never delete or update posted journal entries directly without posting a reversing or adjusting journal entry in `commands/fin/journal.rs`.


