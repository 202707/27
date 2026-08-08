# Phase 1 — Sell Things (Physical Goods Core)

> Goal: add a product, sell it, print a bill. The smallest complete loop.
> Everything else in the app builds on top of this.

---

## What We're Building

A shop owner should be able to:
1. Add a product (name + price)
2. Pick that product when a customer wants to buy
3. See the total with tax
4. Take payment (cash for now — no bank integration yet)
5. Get a printable/shareable invoice

That's it. No stock tracking yet (Phase 2). No customer records yet
(Phase 3). Just: product exists → product sells → bill is created.

---

## Tables Used in This Phase

Only 6 tables. Everything else stays empty for now.

| Table | What it's for here |
|---|---|
| `shop_categories` | So products aren't just a flat list — group them |
| `shop_units` | So "5 pieces" or "2 kg" makes sense |
| `shop_items` | The product itself — name, price |
| `shop_documents` | The invoice header |
| `shop_document_lines` | Each product on the invoice |
| `shop_document_payments` | How much cash was paid |

We're intentionally not touching `shop_tax_configs` / `shop_tax_rates`
yet — tax defaults to 0 in this phase. Real tax math is Phase 4.

---

## Routes Used in This Phase

Only the routes this phase actually needs. Everything else from the
full route map comes later, phase by phase.

### Dashboard (Qwik web + Tauri shares same UI code where possible)
```
/dashboard/shop/products              product list + slideout (add/edit item)
/dashboard/shop/billing                create new invoice (the billing screen)
/dashboard/shop/billing/documents      list of all invoices created so far
```

No top bar with Orders/Inventory/Analytics yet — those tabs get
wired in Phase 2 and later. For now `/dashboard/shop/products` is a
plain list + slideout, nothing more.

### Tauri Desktop
```
/pos                                   POS billing screen — the main
                                        screen a shop owner uses all day
```

This is the screen built in Step 4 + 5 above. Barcode scanning and
thermal printing hardware hooks come in Phase 2 — for Phase 1, tapping
a product card is enough.

### Not Used Yet (comes in later phases)
```
/dashboard/shop/products/inventory     → Phase 2
/dashboard/shop/products/vendors       → Phase 3
/dashboard/shop/customers              → Phase 3
/dashboard/shop/accounts               → Phase 4
/dashboard/shop/tax                    → Phase 4
/[username]/shop/products              → Phase 6 (public storefront)
```

---

## Order of Work

### Step 1 — Seed defaults on first app connect
When the app connects to a fresh Turso DB, auto-create:
- One default unit: "Piece" (pcs)
- One default category: "General"

So the user isn't stuck on an empty dropdown before adding anything.

### Step 2 — Add Product screen
Simple form: Name, Price, Category (dropdown), Unit (dropdown).
Saves into `shop_items` with `item_type = 'physical'`.

### Step 3 — Product List screen
Shows all products in a table/grid. Tap one to edit (slideout, not
a new page — matches the pattern we agreed on).

### Step 4 — Billing screen (the core of this phase)
- Search or tap products to add to a running bill
- Each tap adds a line: qty defaults to 1, price pulled from item
- Running total shown live
- "Charge" button → creates one row in `shop_documents`
  (`doc_type = 'invoice'`, `status = 'confirmed'`) and one row per
  product in `shop_document_lines`

### Step 5 — Take Payment
- Show total due
- Pick payment mode (cash only for this phase — card/UPI come with
  Phase 4 when accounts are wired up)
- Save one row in `shop_document_payments`
- Mark `shop_documents.status = 'paid'`

### Step 6 — Print / Share Invoice
- Generate a simple receipt view from the saved document
- Print via Tauri (thermal printer) or share as image/PDF

---

## Commands to Build (`src-tauri/src/commands/`)

Simple description of what each command does — no code yet.

| Command file | What it does |
|---|---|
| `shop_items_commands.rs` | create_item, list_items, update_item, delete_item |
| `shop_categories_commands.rs` | create_category, list_categories |
| `shop_units_commands.rs` | list_units (seeded once, rarely changed) |
| `shop_billing_commands.rs` | create_invoice (takes a list of items + qty, builds the document + lines), get_invoice, list_invoices |
| `shop_payments_commands.rs` | record_payment (against a document), get_payment_status |

Each command = one function the Tauri frontend calls directly.
No server round-trip — command talks straight to the local Turso
connection.

---

## What "Done" Looks Like

A person can:
1. Open the app for the first time
2. Add 3 products with prices
3. Go to Billing, tap all 3 products
4. See a correct running total
5. Tap Charge → pick Cash → confirm
6. See a printable invoice with all 3 items and the total
7. Close the app, reopen it → the invoice is still there

If all 7 steps work without errors, Phase 1 is complete.

---

## What We Are Deliberately Skipping in Phase 1

So nobody gets confused why something is "missing" — it's coming later:

| Skipped | Comes in |
|---|---|
| Stock/inventory tracking | Phase 2 |
| Customer names on invoice | Phase 3 |
| Real tax calculation (GST/VAT) | Phase 4 |
| Card/UPI/bank payments | Phase 4 |
| Product variants (size/color) | Phase 2 |
| Barcodes scanning | Phase 2 |
| Online storefront | Phase 6 |
| Agent chat control | Phase 8 |

Phase 1 proves the absolute core works. Every later phase adds one
layer on top without breaking this loop.
