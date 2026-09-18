# Schema Changelog

> Only schema changes. Newest first.

---

Good question — and one correction to your assumption. Let me separate "what's a product-level default" from "what's a per-transaction event."
Product modal — 3 of these fields already exist in the schema, they're just not wired into the UI form yet:
HSN — shop_items.hsn_sac_code already exists. This is a UI gap, not schema gap.
MfgBy — shop_items.brand_id already exists. Same thing — just needs a dropdown on the form.
MRP — needs the default_mrp column I proposed. Once added, yes, show it on the product modal — it's a per-product default that rarely changes.
Batch No and Exp should NOT be on the product modal. One product ("Nasoclear Nasal Drop") gets dozens of different batch numbers and expiry dates over its life as new stock arrives. These belong on the Receive Stock screen (Phase 2) — when goods come in, you enter the batch number + expiry for that specific delivery, not on the product's permanent record.
Free qty — also should NOT go on shop_items, and here's why: free quantity isn't a property of the product, it's a term of a specific deal. This month a vendor might give you 10 free per 200 bought; next month the scheme changes or disappears entirely. It's tied to one transaction, not the product forever. You're right that it flows through shop_document_lines during purchase — but it also applies on the sales side (pharma retailers commonly pass the same free-goods scheme down to their own customers). So free_qty lives only on shop_document_lines, usable on any doc_type.
One thing that follows from this: free units still need to physically enter your stock. So free_qty also has to add into shop_stock_ledger.qty_in alongside the paid qty — otherwise your stock count comes up short by exactly the free units received.
Applying all the column additions now:

Identified missing product modal fields and free_qty integration requirements

Identified missing product modal fields and free_qty integration requirements
Now shop_document_lines — add free_qty and mrp.

Viewed 2 files, ran a command, edited a file

Viewed 2 files, ran a command, edited a file
Now dl_no on shop_vendors and shop_customers.

Edited 2 files, ran a command, viewed a file

Edited 2 files, ran a command, viewed a file
All 5 columns applied. Quick verify and present.

Ran a command, read a file

Ran a command, read a file
All 5 columns are in place. Summary of what maps where:
Product modal (Phase 1) should show — HSN (hsn_sac_code), Manufacturer (brand_id dropdown), and now MRP (default_mrp). All three are product-level defaults that rarely change per item.
Receive Stock screen (Phase 2) should ask for — Batch No and Expiry, because those belong to that specific delivery, not the product forever.
Purchase/sale document line (shop_document_lines) now carries — free_qty (scheme units, not billed but physically received) and mrp (snapshot of the ceiling price at that moment).
Party records now carry — dl_no on both shop_customers and shop_vendors, since pharma trade legally requires it on both sides of the invoice.
One follow-up worth flagging for whenever Phase 2 gets built: when free_qty is populated on a goods_receipt document, the stock-writing logic needs qty_in = qty + free_qty in shop_stock_ledger — otherwise the free units received never show up in your actual stock count. Small logic note, not a schema change, but worth remembering when Phase 2's receive_stock command gets written for real.

Shop
RS

Shop ops
RS
lol create new file for what changes
only schema

Devised schema-focused changelog documenting newly added columns

Devised schema-focused changelog documenting newly added columns

Devised schema-focused changelog documenting newly added columns.


Write schema-only changelog file


Presented file

Done
Done. Three versions logged — the initial 62-table schema, the fin_ rename (14 tables + 4 bug fixes), and today's 5-column pharma gap fix. Table count stays at 62 throughout since nothing added was a new table.

Schema changelog
Document · MD

## v1.1 — Real invoice gap fixes (pharma distribution)

Triggered by checking a real GST invoice (MAA JAGDAMBA PHARMA) against
the schema. 5 columns added, 0 new tables.

| File | Table | Column added | Why |
|---|---|---|---|
| `shop.rs` | `shop_items` | `default_mrp REAL NOT NULL DEFAULT 0` | Product-level MRP ceiling — prefills onto document lines at sale time |
| `shop-ops.rs` | `shop_document_lines` | `free_qty REAL NOT NULL DEFAULT 0` | Free scheme units (pharma/FMCG "buy 200 get 10 free") — not billed, still physical stock |
| `shop-ops.rs` | `shop_document_lines` | `mrp REAL NOT NULL DEFAULT 0` | MRP snapshot at time of this specific line |
| `shop-ops.rs` | `shop_customers` | `dl_no TEXT` | Drug License Number — legally required on pharma invoices |
| `shop-ops.rs` | `shop_vendors` | `dl_no TEXT` | Drug License Number — same, for the supplier side |

--------

Table count unchanged: still 62 tables, 5 files.

Also fixed in this pass:

- `mod.rs` module naming bug (`shop_ops` vs file `shop-ops.rs` — needed `#[path]` attribute)
- Stale table count comments (33 → 35 in `shop-ops.rs`, 60 → 62 total in `mod.rs`)
- Duplicate jewellery/automobile lines in `mod.rs` breakdown comment
- Stray `idx_shop_tds_tcs_profile` index name → `idx_fin_tds_tcs_profile`

---

## v0 — Initial schema

62 tables across 5 files: `shop.rs` (8), `shop-ops.rs` (35), `tax.rs` (8),
`accounts.rs` (6), `payroll.rs` (5). Covers retail, restaurant, hotel,
salon/clinic, service providers, events, rentals, distribution,
jewellery, automobile, and payroll — universal across business type via
`item_type` and `doc_type` fields rather than per-business tables.
