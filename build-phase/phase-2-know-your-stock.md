# Phase 2 — Know Your Stock

> Goal: know how much of each item you have, where it is, and get
> warned before you run out. Every sale from Phase 1 now moves stock.

---

## What We're Building

By the end of Phase 1, selling a product didn't change anything else
in the database. This phase fixes that. A shop owner should now be
able to:

1. See how many units of each product are left
2. Sell a product → stock goes down automatically
3. Receive a delivery from a vendor → stock goes up
4. Fix a mistake (count was wrong, item damaged) with an adjustment
5. Get warned when something is running low
6. Move stock from one location to another (main shop → back store)
7. Scan a barcode to find a product instantly
8. Sell items that come in sizes/colors (variants)
9. Track expiry dates for things like medicine or food

---

## Tables Used in This Phase

| Table | What it's for here |
|---|---|
| `shop_warehouses` | Named stock locations (Main Shop, Back Store) |
| `shop_stock_ledger` | The record of every single stock movement — never edited, only added to |
| `shop_stock_adjustments` | Fixing stock when a physical count doesn't match |
| `shop_reorder_rules` | "Warn me when this drops below X" |
| `shop_stock_transfers` | Moving stock between your own locations |
| `shop_item_variants` | Size/color versions of a product |
| `shop_item_batches` | Batch number + expiry date tracking |
| `shop_barcodes` | Extra barcodes per item for scanning |

Plus one important change to Phase 1 tables:
`shop_documents` with `doc_type = 'invoice'` now automatically writes
a row into `shop_stock_ledger` for every item sold.

---

## The Most Important Idea in This Phase

**`shop_stock_ledger` never gets edited. Only new rows are added.**

Think of it like a diary. You never rip out a page and rewrite it —
you just write a new entry. If you sold 2 shirts today, that's one
new line. If you received 50 shirts from a vendor, that's another
new line. Current stock = add up all the "received" lines and
subtract all the "sold" lines.

This means you can always answer "what did we have on stock last
Tuesday?" — because nothing was ever erased.

---

## Order of Work

### Step 1 — Warehouses
Before anything else, the shop needs at least one place to keep
stock. Auto-create a default warehouse called "Main Store" when the
app first connects — same pattern as Phase 1's default category/unit.

### Step 2 — Turn on stock tracking per item
Add `track_inventory` toggle when creating/editing a product
(Phase 1's Add Product screen gets one new checkbox: "Track stock
for this item"). Off by default for services later, on by default
for physical goods.

### Step 3 — Connect selling to the stock ledger
This is the core wiring of this phase. When an invoice from
Phase 1's billing screen is confirmed:
- For each line item where `track_inventory = 1`
- Write one row to `shop_stock_ledger` (`movement_type = 'sale'`,
  `qty_out` = quantity sold)
- Stock now automatically goes down — no manual step needed

### Step 4 — Receiving goods (Purchase → Stock In)
New simple screen: pick a vendor (just a name for now, full vendor
records come in Phase 3), pick items, enter quantity received.
Writes a `shop_documents` row (`doc_type = 'goods_receipt'`) +
matching `shop_stock_ledger` rows (`movement_type = 'purchase'`,
`qty_in` = quantity received).

### Step 5 — Stock position screen
A simple table: Item | Warehouse | Current Stock.
Current stock is calculated live by adding up the ledger — not
stored anywhere separately, so it's always correct.

### Step 6 — Adjustments
Small form: pick item, pick warehouse, type in the correction
(+ or −), pick a reason (damage/theft/count mismatch/other).
Writes to `shop_stock_adjustments` AND a matching
`shop_stock_ledger` row so the ledger stays the single source of
truth.

### Step 7 — Reorder alerts
Set a minimum quantity per item. When stock (calculated from the
ledger) drops below that number, show a "Low Stock" badge on the
product list and a dedicated alerts screen.

### Step 8 — Transfers between warehouses
Only relevant once a shop has more than one warehouse — pick
source, destination, item, quantity. Writes two ledger rows
(`transfer_out` from source, `transfer_in` to destination).

### Step 9 — Variants (size/color)
Extend the Add Product screen: toggle "This item has variants."
If on, add rows like "Red / Small", "Red / Large" — each becomes
its own row in `shop_item_variants` with its own stock count.

### Step 10 — Batches and expiry
For items like medicine or food: toggle "Track batches" on the
item. Every time stock is received, ask for a batch number and
expiry date instead of just a quantity. Show a "expiring soon"
warning on the stock position screen.

### Step 11 — Barcodes
Add a barcode field on the item form (or scan one with a connected
scanner). On the POS billing screen from Phase 1, typing/scanning a
barcode now finds and adds the item instantly instead of tapping
through the product list.

---

## Routes Used in This Phase

### Dashboard
```
/dashboard/shop/products/inventory      stock position: item, warehouse, qty
/dashboard/shop/products/purchase       receive goods from a vendor (simple form)
/dashboard/shop/products/reorder        low stock alerts list
/dashboard/shop/settings/warehouses     warehouse list + slideout (add/edit)
```

The Phase 1 top bar on `/dashboard/shop/products` now becomes real:
**Products | Orders | Inventory | Analytics** — Inventory tab
activates in this phase. Orders and Analytics tabs stay placeholder
until later phases.

### Tauri Desktop
```
/pos                    same screen from Phase 1, now supports:
                           - barcode scan to add item
                           - shows live stock count next to each item
/pos/inventory           quick stock count and adjustment screen
```

### Not Used Yet
```
/dashboard/shop/products/vendors        → Phase 3 (full vendor records)
/dashboard/shop/products/analytics      → Phase 4 (needs accounts wired up)
```

---

## Commands to Build (`src-tauri/src/commands/`)

| Command file | What it does |
|---|---|
| `shop_warehouses_commands.rs` | create_warehouse, list_warehouses, update_warehouse |
| `shop_stock_commands.rs` | get_stock_position (item + warehouse), receive_stock, adjust_stock, transfer_stock |
| `shop_reorder_commands.rs` | set_reorder_rule, get_low_stock_items |
| `shop_variants_commands.rs` | create_variant, list_variants_for_item |
| `shop_batches_commands.rs` | create_batch, list_batches_for_item, get_expiring_soon |
| `shop_barcodes_commands.rs` | attach_barcode, find_item_by_barcode |

Also update `shop_billing_commands.rs` from Phase 1: `create_invoice`
now internally calls into `shop_stock_commands.rs` to write the
matching stock ledger rows. One function, two effects — that's the
only change made to Phase 1 code in this phase.

---

## What "Done" Looks Like

A person can:
1. Add a product and turn on stock tracking
2. Receive 50 units from a vendor
3. See stock position show 50
4. Sell 3 units through the POS billing screen from Phase 1
5. See stock position show 47 — automatically, no manual entry
6. Set a reorder rule at 10 units, see the alert appear once stock drops there
7. Do a physical count, find only 45 on the shelf, adjust it down by 2
8. See stock position show 45 and the ledger shows why (adjustment reason)
9. Scan a barcode at the POS screen and have it add the item instantly

If all 9 steps work without errors, Phase 2 is complete.

---

## What We Are Deliberately Skipping in Phase 2

| Skipped | Comes in |
|---|---|
| Full vendor records (just a name for now) | Phase 3 |
| Purchase orders with proper documents | Phase 3 |
| Tax on purchases | Phase 4 |
| Bin/rack level location inside a warehouse | Not planned (see gap list) |
| Consignment stock ownership | Later — flagged in gap list, not urgent |
| Multi-stage manufacturing stock (BOM) | Phase 5 |
