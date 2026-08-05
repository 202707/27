# Instruction for Claude Code — Multi-Currency Support

## What already exists (no schema changes needed)

| Table | Column | Purpose |
| --- | --- | --- |
| `fin_tax_configs` | `currency` | Compliance/reporting currency — tied to tax regime. India GST files in INR by law; this is fixed by country, not a preference |
| `settings` | `currency` | Store/profile default currency — what the app prefills everywhere (billing screen, storefront). This can differ from `fin_tax_configs.currency` — e.g. an India business that files GST in INR but bills international clients in USD by default |
| `settings` | `supported_currencies` *(add this)* | JSON array of every currency this store accepts — e.g. `["INR","USD","GBP"]`. Powers the currency picker dropdown on billing + checkout. Grows whenever a new `fin_currency_rates` pair is added |
| `shop_items` | `currency` | Currency the item's price is set in (usually = store default, can differ for exporters) |
| `shop_documents` | `currency`, `exchange_rate` | Currency + rate used for THIS specific invoice/PO |
| `shop_orders` | `currency` | Currency the online order was placed/paid in |
| `fin_currency_rates` | `from_currency`, `to_currency`, `rate`, `rate_date` | Daily reference rates, used for the actual conversion math |

One addition needed: `settings.supported_currencies TEXT NOT NULL DEFAULT '[]'`
— everything else above already exists.

---

## The model, explained simply

**Two different currencies can coexist for one business — don't confuse them:**

- `fin_tax_configs.currency` = what you file taxes/GST in. Fixed by
  country/regime, not really a choice.
- `settings.currency` = what you bill in by default day-to-day. Can be
  different — e.g. INR for tax filing, USD as the default billing
  currency for an export-heavy business.

**`settings.supported_currencies` is the accepted list.** Whatever
currencies appear here show up in the billing/checkout dropdown. This
list grows whenever a new rate pair is added to `fin_currency_rates` —
adding INR→GBP as a rate also appends "GBP" to this array so the UI
has a fast list to render without scanning the rates table every time.

**Items can be priced in a different currency than the store default.**
A Patna pharmacy prices everything in INR (store default = INR,
item.currency = INR — the normal case). An exporter selling
internationally might price a specific product in USD.

**Every transaction snapshots its own rate — never look it up later.**
When a `shop_documents` or `shop_orders` row is created:

1. Look up today's rate from `fin_currency_rates` (or the item's
   fixed price if same currency, rate = 1)
2. Copy that rate into `shop_documents.exchange_rate` at the moment
   of creation
3. Never recalculate it afterward, even if `fin_currency_rates`
   changes tomorrow

This is the same immutability rule already used for `unit_price` and
`unit_cost` on `shop_document_lines` — a snapshot in time, not a live
lookup. An invoice from March must always show March's rate, forever,
even if you check it in December.

**Accounting always converts to `fin_tax_configs.currency`.** Not
`settings.currency` — the tax/reporting currency specifically. If a
business bills by default in USD but files GST in India, every journal
entry still posts in INR using the invoice's snapshotted exchange rate.

---

## Where this needs to be wired

### Billing (Tauri, `shop_documents`)

When creating an invoice for an item priced in a currency different
from `settings.currency` (store default):

```
exchange_rate = today's rate (from fin_currency_rates or manual entry)
amount_in_document_currency = as normal
amount_in_reporting_currency = amount_in_document_currency * exchange_rate
```

The invoice itself shows the document currency (what the customer
sees/pays). The accounting layer always converts to `fin_tax_configs.currency`
(the reporting currency, not the store default) before posting.

### Storefront (Qwik, `shop_orders`)

Same idea — if a storefront supports showing prices in multiple
currencies for browsing convenience, that's a *display-only*
conversion using `fin_currency_rates`, limited to whatever's in
`settings.supported_currencies`. The instant checkout begins, one
currency is locked in and snapshotted onto `shop_orders.currency`

- whatever rate was used, exactly like billing.

### Accounting (`fin_journal_entries` / `fin_journal_lines`)

**Journal entries are always posted in `fin_tax_configs.currency`.
No exceptions.** If an invoice was raised in USD (even if USD is the
store's own `settings.currency` default), convert every line to the
tax/reporting currency (using the snapshotted `exchange_rate` from
that specific document) before writing debit/credit lines. This is
what keeps P&L, balance sheet, and GST returns correct — they should
never need to know or care what currency the customer actually saw.

---

## One shared conversion function, used everywhere

Same principle as the tax_inclusive instruction — don't let billing
and storefront each write their own currency math. One function:

```
convert(amount, from_currency, to_currency, rate_date)
  → looks up fin_currency_rates for that date
  → returns converted amount
```

Called from both the Tauri billing path and the Qwik storefront path.
If they diverge, you get the same class of bug as tax_inclusive —
same item, different currency math, depending on which door the sale
came through.

---

## Test case for Claude Code to verify before marking this done

1. Set `fin_tax_configs.currency` = INR (tax filing), but
   `settings.currency` = USD (store's default billing currency) —
   confirm these are allowed to differ without breaking anything
2. Set `settings.supported_currencies` = `["USD","INR","GBP"]`
3. Create an item priced in USD (e.g. $10)
4. Bill it through `/pos` — confirm the invoice shows $10, and the
   journal entry posts the correct INR-converted amount (reporting
   currency, not store default) using that day's rate
5. Sell the same item through the public storefront — confirm the
   same conversion logic produces the same INR-equivalent in the
   journal entry
6. Change `fin_currency_rates` for today to a different rate, then
   re-open yesterday's invoice — confirm it STILL shows yesterday's
   rate, unchanged (this proves the snapshot rule is working, not a
   live lookup)

If step 6 fails — if old invoices silently change value when rates
update — that's the bug to catch before shipping this.

Updated throughout. Final model, in one line each:
fin_tax_configs.currency = what you file taxes in (fixed by regime, not a choice)
settings.currency = store's default billing currency (your "USD by default" case)
settings.supported_currencies (new) = JSON list powering the currency picker, grows as fin_currency_rates pairs get added
Accounting always converts to fin_tax_configs.currency specifically — never the store default
Every "base currency" reference is now replaced with the correct one of these three, across the model explanation, the wiring section, and the test case (which now explicitly tests INR-for-tax + USD-for-billing running side by side without conflict).

Every "base currency" reference is now replaced with the correct one of these three, across the model explanation, the wiring section, and the test case (which now explicitly tests INR-for-tax + USD-for-billing running side by side without conflict).
