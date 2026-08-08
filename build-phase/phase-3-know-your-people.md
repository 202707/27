# Phase 3 — Know Your People

> Goal: real customer and vendor records instead of typing a name
> every time. Know who owes you money and who you owe.

---

## What We're Building

By the end of Phase 2, a purchase from a vendor was just a name typed
into a box — nothing saved, nothing remembered. This phase fixes that.
A shop owner should now be able to:

1. Save a customer once, pick them from a list every time after
2. See a customer's full order history and how much they owe you
3. Save a vendor once, pick them from a list for every purchase
4. See which vendor supplies which item at what price
5. Give different prices to different customers (retail vs wholesale)
6. Track a customer's loyalty points

---

## Tables Used in This Phase

| Table | What it's for here |
|---|---|
| `shop_customers` | The buying side of a person — GSTIN, credit limit, loyalty points |
| `shop_vendors` | The supplying side of a person — payment terms, lead time |
| `shop_vendor_items` | Which vendor sells which item, at what price |
| `shop_price_lists` | Named price tiers — Retail, Wholesale, Staff Discount |

Plus one existing table we now connect to for the first time:
`crm_contacts` — the actual person record. `shop_customers` and
`shop_vendors` both link to it through `contact_id`.

---

## The Most Important Idea in This Phase

**The person lives in one place. Customer and vendor are just roles
that person plays.**

`crm_contacts` holds the human being — name, phone, email. A person
becomes a `shop_customer` when they buy from you, and a `shop_vendor`
when they supply to you. The same person (say, a shopkeeper who also
sells you empty crates) can be both — without duplicating their name
and phone number in two places.

---

## Order of Work

### Step 1 — Add Customer screen
Simple form: Name, Phone, Email (optional), GSTIN (optional).
Saves into `crm_contacts` first, then a linked row in
`shop_customers` with `contact_id` pointing back to it.

### Step 2 — Pick a customer during billing
The Phase 1 billing screen gets a new field at the top: "Customer"
(optional — can stay blank for a walk-in with no name recorded).
Search or pick from saved customers. Once picked, their name shows
on the invoice.

### Step 3 — Customer detail view (slideout)
Tap a customer in the list → slideout shows:
- Total orders placed
- Total amount spent
- Amount currently owed (credit_used vs credit_limit)
- Loyalty points earned

These numbers are calculated by looking at their past invoices —
same "add it up from history" idea as the stock ledger in Phase 2.

### Step 4 — Add Vendor screen
Same pattern as Step 1, but for `shop_vendors`. Name, Phone,
Payment Terms (immediate/net7/net15/net30), GSTIN.

### Step 5 — Pick a vendor during "receive stock" (from Phase 2)
The Phase 2 "receive goods" screen's plain text vendor name box
becomes a real dropdown of saved vendors.

### Step 6 — Vendor detail view (slideout)
Tap a vendor → slideout shows: items they supply, last purchase
price per item, how much you currently owe them.

### Step 7 — Which vendor supplies which item
On a product's detail slideout (from Phase 1), add a small section:
"Suppliers" — list of vendors who supply this item, their price,
and a star to mark the preferred one. This is `shop_vendor_items`.

### Step 8 — Price lists
Create named price tiers (e.g. "Wholesale — 10% off"). When billing,
if a customer has a price list assigned, prices adjust automatically
instead of manual discounting every time.

### Step 9 — Loyalty points (simple version)
Every ₹100 spent = 1 point (configurable later). Shown on the
customer detail view. No redemption logic yet — just tracking, so
the shop owner can decide manually for now.

---

## Routes Used in This Phase

### Dashboard
```
/dashboard/shop/customers               customer list + slideout (profile, orders, loyalty)
/dashboard/shop/vendors                 vendor list + slideout (items supplied, purchase history)
/dashboard/shop/settings/price-lists    price list management
```

These are two of the 5 "shared across all business types" routes —
they don't change per business type, so this phase builds them once
and every future phase (restaurant, hotel, salon) reuses them as-is.

### Tauri Desktop
```
/pos                    same billing screen, now with a
                           "pick customer" step before charging
```

### Not Used Yet
```
/dashboard/shop/products/vendors        this was a placeholder tab from
                                         Phase 2 — now just links to the
                                         real /dashboard/shop/vendors page
                                         built in this phase
```

---

## Commands to Build (`src-tauri/src/commands/`)

| Command file | What it does |
|---|---|
| `shop_customers_commands.rs` | create_customer, list_customers, get_customer_detail, update_customer |
| `shop_vendors_commands.rs` | create_vendor, list_vendors, get_vendor_detail, update_vendor |
| `shop_vendor_items_commands.rs` | link_vendor_to_item, list_vendors_for_item, set_preferred_vendor |
| `shop_price_lists_commands.rs` | create_price_list, list_price_lists, assign_price_list_to_customer |

Also small updates to existing Phase 1/2 commands:
`shop_billing_commands.rs` → `create_invoice` now accepts an optional
`customer_id`. `shop_stock_commands.rs` → `receive_stock` now
accepts a `vendor_id` instead of a plain text name.

---

## What "Done" Looks Like

A person can:
1. Add a customer with name and phone
2. Bill that customer through POS — their name shows on the invoice
3. Open their profile slideout and see correct total spent
4. Add a vendor
5. Receive stock from that vendor — it's recorded properly this time
6. See on the vendor's slideout what was bought and at what price
7. Create a "Wholesale" price list and assign it to one customer
8. That customer's bill automatically applies the wholesale price

If all 8 steps work without errors, Phase 3 is complete.

---

## What We Are Deliberately Skipping in Phase 3

| Skipped | Comes in |
|---|---|
| Real tax-compliant purchase orders (formal PO documents) | Phase 4 (needs tax first) |
| Credit limit enforcement (blocking a sale if over limit) | Later — flagged for a future pass |
| Loyalty point redemption | Later — flagged for a future pass |
| Salesman assigned to a customer (routes) | Phase 7 |
| Customer accounts on the public storefront | Phase 6 |
