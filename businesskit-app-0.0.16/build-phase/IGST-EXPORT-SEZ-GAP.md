# IGST — Export and SEZ Zero-Rating Gap

Amends the CGST/SGST/IGST split logic in `journal.rs` from the Phase 4B build spec. That logic
only handles domestic state comparison. Two real cases are missing, and both matter given you're
actively selling to USA/Europe/UAE customers, not hypothetically.

## The four cases, correctly

| Buyer | Tax treatment | Rate |
| --- | --- | --- |
| Same state as business | CGST + SGST | Full rate, split 50/50 |
| Different state, same country (India) | IGST | Full rate |
| **Export (country ≠ India)** | **IGST, zero-rated** | **0%, with LUT reference on invoice** |
| **SEZ unit (physically in India, SEZ-registered)** | **IGST, zero-rated** | **0%, same as export** |

Export and SEZ aren't "charge IGST at the normal rate" — under GST law they're zero-rated supplies.
The business either charges 0% under a Letter of Undertaking (LUT — the common path) or charges
IGST and claims a refund later (rare, most businesses use LUT to avoid this). Treating an export
customer like a normal inter-state customer would overcharge them and misreport the return.

## What's actually per-customer vs per-transaction

- State-based CGST/SGST/IGST split: **per-transaction**, computed from customer state vs business
  state at billing time. No change needed, already correct.
- Whether a buyer is a normal customer, an SEZ unit, or an overseas buyer: **this is a property of
  the customer**, not something that changes sale to sale. A customer is either registered as an
  SEZ unit or they aren't.

## Two small additions needed

**1. `shop_customers.gst_supply_type`** — new column, not JSON (branched on every invoice, needs
to be a fast lookup):

```sql
ALTER TABLE shop_customers ADD COLUMN gst_supply_type TEXT NOT NULL DEFAULT 'regular';
-- values: regular | sez | export | overseas_consumer
```

Posting engine checks this before falling back to the state-comparison logic. `regular` → existing
CGST/SGST/IGST logic applies. `sez` or `export` → zero-rate, IGST components populated at 0%,
`tax_breakdown` still shows the IGST line (required for GSTR-1 reporting) just at zero value.

**2. `fin_tax_configs.lut_number` / `lut_valid_until`** — business-level, not per-customer, since
LUT is the exporting business's own filing, not the customer's:

```sql
ALTER TABLE fin_tax_configs ADD COLUMN lut_number TEXT;
ALTER TABLE fin_tax_configs ADD COLUMN lut_valid_until INTEGER;
```

When an invoice is zero-rated under export/SEZ and a valid LUT exists, the invoice should print the
LUT reference — required text on export invoices under GST law ("Supply meant for export under LUT
without payment of integrated tax"). If no LUT is on file, don't silently zero-rate — flag it, since
that's the case where IGST should actually be charged and refunded later, a meaningfully different
workflow.

## What doesn't need to change

Imports (India business receiving goods/services from abroad) also fall under IGST via reverse
charge, but that's a purchase-side concern (`fin_tds_tcs_entries`-adjacent, reverse charge liability)
— separate from sales-side invoicing and not blocking anything built so far. Flag for later, not now.

## Why this matters now, not later

Given the stated 5-market focus (India + USA/Europe/UAE/Canada), any Indian-registered profile
selling to a USA or European customer is doing exactly this — an export transaction — the moment
they issue their first international invoice. This isn't a deferred edge case, it's the first real
invoice a globally-selling Indian user will create.

# gst_supply_type Is Correctly India-Only — Here's the Equivalent for Other Regimes

## Why it shouldn't be reused for VAT/Sales Tax

`regular | sez | export | overseas_consumer` maps directly to India's GSTR-1 filing categories
(B2B, SEZ, Export, B2C) — these are India-specific reporting buckets, not a universal concept. Other
regimes have their own version of "don't charge tax to this buyer," but the *shape* is different:

- **EU VAT**: intra-EU B2B sale → reverse charge (buyer self-accounts for VAT, seller charges 0%).
  Export outside the EU → zero-rated. Different mechanism than India's SEZ/export split, but same
  underlying goal.
- **US Sales Tax**: resale certificate (B2B buyer will resell, no tax charged) and nexus (whether you
  owe tax in that state at all).

Both of these **already exist** in your schema, built during the earlier tax work — `fin_tax_exemptions`
(`exemption_type: resale_certificate | reverse_charge | diplomatic | nonprofit`) and `fin_tax_nexus`.
So there's no new table or column needed for VAT/Sales Tax equivalents — they were already designed
in, just via a different mechanism (a per-customer exemption record with a certificate attached,
rather than a fixed classification column) because exemptions are documented, expiring, auditable
events, not a permanent customer attribute the way SEZ registration is.

## The one thing to verify

The report says the zero-rating logic "inspects customer `gst_supply_type` and country" — that's
correct for `regime = 'GST'`. **Confirm the posting engine branches on `fin_tax_configs.regime`
first**, and for `regime IN ('VAT', 'SALES_TAX')`, checks `fin_tax_exemptions` for an active,
non-expired exemption on that customer instead of `gst_supply_type`.

If it currently only checks `gst_supply_type` regardless of regime, that's fine for India profiles
and silently does nothing wrong for non-India ones (since `gst_supply_type` defaults to `'regular'`
and would just fall through to normal tax) — but it also means a UK business selling to an EU B2B
customer with a valid reverse-charge exemption on file wouldn't get zero-rated correctly yet, even
though the exemption table has the data. Worth a direct answer: is this branch wired, or is
`fin_tax_exemptions` currently just storage with no consumer in the posting engine?

Two things to check before this closes — one is the same account-seeding risk as before, the other is a sharper catch: a possible string literal mismatch that cargo check would never catch.
Regime string match — verify this exactly. Your tax.rs schema comment defines valid regime values as GST | VAT | SALES_TAX | EXEMPT — note the underscore. The report says the branch checks regime == "SalesTax" (no underscore, camelCase). If the actual stored value is 'SALES_TAX' and the code compares against "SalesTax", that branch never fires — not a crash, not a compile error, just a silent no-op that falls through to whatever the default case is. This is exactly the kind of bug that passes cargo check clean and only surfaces when a real US Sales Tax profile's invoice doesn't zero-rate a resale certificate correctly. Worth a direct string comparison against what's actually written to the column, not an assumption.
Account 2100 — is it seeded? The original chart-of-accounts seed list was 2110/2120/2130/1310/1320/1330/5950 — 2100 wasn't in that list, and this is the exact same failure mode we caught with 2150 two rounds ago: an account referenced by the posting engine that may not exist in seed_default_accounts or have a fallback in resolve_account_id. Same question as before: seeded for existing profiles too, not just new ones?
One naming question, lower priority: reusing account 1310 for VAT Input Credit and Sales Tax input credit as well as GST's CGST Input Credit — if that account's display name in the chart of accounts is literally "CGST Input Credit," a UK or US business would see that label on their own P&L, which is wrong even though the number itself is correct. Worth checking the account name is regime-neutral ("Tax Input Credit") rather than GST-specific text now being shown to non-India profiles.
Confirm the regime string match first — that's the one that could be silently broken right now, not just fragile.
