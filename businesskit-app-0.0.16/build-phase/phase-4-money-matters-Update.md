# Phase 4 — Money Matters

> Goal: correct tax on every invoice, and real accounting books
> that balance. This is where the app becomes trustworthy for money.

---

## What We're Building

Every invoice built in Phases 1-3 had zero tax on it — just item
price. This phase makes tax real, and adds the accounting layer
underneath every transaction so a shop owner (or their accountant)
can trust the numbers. A shop owner should now be able to:

1. Set up their tax type once (India GST, UK VAT, US Sales Tax, or none)
2. See correct tax automatically added to every invoice
3. Accept payment by card/UPI/bank — not just cash
4. See a Profit & Loss report
5. Match their bank statement against what the app recorded
6. Log expenses that aren't tied to buying stock (rent, electricity)
7. (India only) Track GST returns, generate e-invoices, log TDS

---

## Tables Used in This Phase

| Table | What it's for here |
|---|---|
| `fin_tax_configs` | One-time setup: what tax system this business uses. `currency` here is the **regime/reporting currency** — fixed by country, not a choice (India GST files in INR by law) |
| `fin_tax_rates` | The actual %, e.g. GST 18%, VAT 20% |
| `fin_hsn_sac_codes` | India-only: product codes required on GST invoices |
| `fin_gst_returns` | India-only: track what's filed and due |
| `fin_einvoice_log` | India-only: e-invoice records for big B2B invoices |
| `fin_eway_bill_log` | India-only: required when moving goods worth ₹50K+ |
| `fin_tds_tcs_entries` | India-only: tax deducted/collected on certain payments |
| `fin_currency_rates` | Daily conversion rates — used whenever a business bills in more than one currency |
| `fin_accounts` | The list of money "buckets" — Cash, Bank, Sales, Rent Expense |
| `fin_journal_entries` | Every money event, recorded properly — always posted in `fin_tax_configs.currency` |
| `fin_journal_lines` | The actual debit/credit lines inside each entry |
| `fin_bank_accounts` | The business's real bank accounts |
| `fin_bank_transactions` | Imported bank statement rows, for matching |
| `fin_expenses` | Direct costs like rent, petrol, not tied to buying stock |
| `settings` | Core platform table. Two columns matter in this phase: `currency` (store's default billing currency — can differ from the tax regime currency) and `supported_currencies` (JSON list powering the currency picker) |
| `shop_items` | `tax_inclusive` flag lives here — decides whether an item's price already includes tax (Amazon-style) or tax gets added on top |

---

## The Most Important Idea in This Phase

**Every rupee that moves gets written down twice — once where it
came from, once where it went.**

This is called double-entry bookkeeping and it's how every serious
accounting system works, from a corner shop's notebook to a
multinational's balance sheet. Sell something for ₹118 (₹100 + ₹18
tax)? You write: "Customer now owes me ₹118" AND "I earned ₹100 in
sales and ₹18 in tax I have to hand to the government." Two sides,
always equal. If they're ever not equal, something's wrong — and
now you'd know instantly instead of finding out months later.

The app does this automatically in the background every time an
invoice is confirmed. The shop owner never manually does
debit/credit — they just see clean reports.

---

## The Second Most Important Idea — Two Currencies, Not One

**The currency you file tax in and the currency you bill in aren't
always the same — and this phase has to respect that.**

`fin_tax_configs.currency` is the reporting currency — fixed by the
tax regime chosen in Step 1. An India GST business reports in INR,
always. It's not a preference the shop owner picks; it's a consequence
of choosing GST.

`settings.currency` is a separate, freely-editable choice — the
currency the app defaults to on the billing screen and storefront.
An India-based exporter might file GST in INR but bill international
clients in USD by default every day. Both are true at once.

No matter which currency an invoice was actually billed in, the
journal entry behind it always posts in `fin_tax_configs.currency`.
The P&L, balance sheet, and GST return should never need to know or
care what currency the customer saw on their invoice.

---

## Order of Work

### Step 1 — Tax regime setup screen (one-time)
On first use of this phase: "What tax system does your business
use?" — GST (India) / VAT (UK/EU/Gulf) / Sales Tax (US) / None.
Saves one row to `fin_tax_configs`, including its `currency` —
this is the reporting currency, fixed by the regime chosen, not a
free pick.

### Step 2 — Currency setup (separate from Step 1)
A different question: "What currency do you bill in by default?"
Saves to `settings.currency`. Also: "Which other currencies do you
accept?" — adds entries to `settings.supported_currencies` (JSON
list) and creates matching rows in `fin_currency_rates` for
conversion. This can be a completely different currency than the
one chosen in Step 1 — the app doesn't force them to match.

### Step 3 — Tax rates
Add the actual rates for the chosen system. India: GST 5%/12%/18%/28%
presets. Elsewhere: whatever rates the business needs. Each product
from Phase 1 can now be tagged with a tax rate.

### Step 4 — Real tax on invoices
The Phase 1 billing screen now calculates tax automatically per
line item and shows the breakdown (e.g. CGST 9% + SGST 9%) before
charging. The old "tax = 0" placeholder from Phase 1 is now replaced
for good.

This is also where `shop_items.tax_inclusive` gets checked per line:
if off, tax is added on top of the price; if on, the item's price is
treated as the final price and tax is worked backward out of it
(Amazon/Flipkart-style). Both directions must land on the same
`taxable_amt + tax_amount = line_total` result.

### Step 5 — Chart of accounts (auto-created)
When tax setup finishes, auto-create a starter set of accounts:
Cash, Bank, Sales Revenue, Purchase Expense, Tax Payable, Rent
Expense. The shop owner can rename or add more later, but they're
not starting from a blank page.

### Step 6 — Auto-posting journal entries
Every time an invoice (Phase 1), a purchase (Phase 2), or a payment
happens, the system writes the matching journal entry behind the
scenes. No screen for the shop owner to fill in manually — this
just runs quietly.

If the invoice was billed in a currency other than
`fin_tax_configs.currency`, the posting step converts every line
using that document's own snapshotted exchange rate before writing
debit/credit lines — never a fresh lookup at posting time.

### Step 7 — Card/UPI/bank payments
The Phase 1 "Cash only" payment step now offers Card, UPI, Bank
Transfer, Cheque. Each still writes to `shop_document_payments`,
just with a different `payment_mode`.

### Step 8 — Bank accounts + reconciliation
Add the business's real bank account(s). Import a bank statement
(CSV) — each row lands in `fin_bank_transactions`. Match each row
against a journal entry to confirm the books and the bank agree.

### Step 9 — Direct expenses
Simple form: category (Rent/Travel/Utilities/Other), amount, paid
by, optional receipt photo. This is for money spent that never went
through a vendor purchase — like handing cash to the electrician.

### Step 10 — Reports
Three screens built from the journal entries, no new data entry
needed:
- Profit & Loss (Sales - Expenses = Profit)
- Balance Sheet (what you own vs what you owe)
- Trial Balance (a technical check that debits = credits everywhere)

All three always render in `fin_tax_configs.currency` — regardless
of what currency individual invoices were billed in.

### Step 11 — India compliance (only shown if regime = GST)
- GST Returns screen: shows what needs to be filed each month, totals pulled from invoices automatically
- E-invoice: generate the government-required IRN + QR code for big invoices
- E-way bill: generate when shipping goods worth ₹50K+
- TDS/TCS: log tax deducted from vendor payments or collected from big customer sales

---

## Routes Used in This Phase

### Dashboard
```
/dashboard/shop/accounts                chart of accounts tree
/dashboard/shop/accounts/journal        journal entries list
/dashboard/shop/accounts/bank           bank accounts + reconciliation
/dashboard/shop/accounts/expenses       direct expenses log
/dashboard/shop/accounts/reports        P&L, balance sheet, trial balance

/dashboard/shop/tax                     compliance overview
/dashboard/shop/tax/gst                 GST returns (India only)
/dashboard/shop/tax/einvoice            e-invoice log (India only)
/dashboard/shop/tax/eway                e-way bill log (India only)
/dashboard/shop/tax/tds                 TDS/TCS entries (India only)
/dashboard/shop/tax/settings            tax regime setup — the very first
                                         screen used in this phase

/dashboard/shop/settings/payment-modes  cash, card, UPI, bank, wallet
/dashboard/shop/settings/currency       default billing currency +
                                         supported currencies list —
                                         separate screen from tax regime
```

Accounts and Tax are two of the 5 shared routes — identical for
every business type. A restaurant, a salon, and a pharmacy all use
this exact same screen. The only thing that changes what they see
is the one choice made in Step 1 (`fin_tax_configs.regime`).

### Tauri Desktop
```
/pos                    payment step now shows Card/UPI/Bank
                           options, not just Cash
```

### Not Used Yet
```
/dashboard/shop/products/analytics      → this phase provides the accounts
                                         data needed, but the analytics
                                         dashboard itself is wired up as
                                         later phases add more business
                                         types to report on
```

---

## Commands to Build (`src-tauri/src/commands/`)

| Command file | What it does |
|---|---|
| `fin_tax_configs_commands.rs` | set_tax_regime, get_tax_config |
| `fin_tax_rates_commands.rs` | create_tax_rate, list_tax_rates, assign_rate_to_item |
| `fin_currency_commands.rs` | set_default_currency, add_supported_currency, set_currency_rate, convert (the one shared conversion function used by both billing and storefront) |
| `fin_accounts_commands.rs` | seed_default_accounts, create_account, list_accounts |
| `fin_journal_commands.rs` | post_journal_entry (called internally by billing/stock commands, not user-facing — converts to fin_tax_configs.currency if needed), get_journal_entries |
| `fin_bank_commands.rs` | create_bank_account, import_bank_statement, match_transaction |
| `fin_expenses_commands.rs` | create_expense, list_expenses |
| `fin_reports_commands.rs` | get_profit_and_loss, get_balance_sheet, get_trial_balance |
| `fin_gst_commands.rs` | get_gst_return_summary, mark_return_filed |
| `fin_einvoice_commands.rs` | generate_einvoice, get_einvoice_status |
| `fin_eway_commands.rs` | generate_eway_bill |
| `fin_tds_commands.rs` | log_tds_entry, log_tcs_entry |

Also updates to Phase 1/2/3 commands: `create_invoice` and
`receive_stock` now call `post_journal_entry` internally after
saving, `create_invoice` now calculates real tax instead of 0 (and
checks `shop_items.tax_inclusive` per line), and both now pass
currency + exchange_rate through to the document they create.

`settings.currency` and `settings.supported_currencies` reuse the
existing core platform settings commands — no new command file
needed for those two columns specifically.

---

## What "Done" Looks Like

A person can:
1. Choose GST as their tax system and set the default rate to 18%
2. Set `settings.currency` to USD even though the tax regime is GST/INR — confirm both work independently without conflict
3. Bill a customer for ₹1,000 and see the invoice correctly show
   ₹1,180 with CGST ₹90 + SGST ₹90 broken out
4. Set an item's `tax_inclusive = 1` at price ₹118, sell it, and see
   the invoice show taxable value ₹100 + tax ₹18 = ₹118 — with the
   customer never charged more than the ₹118 shown
5. Accept payment via UPI instead of cash
6. Log a ₹5,000 rent expense paid in cash
7. Open the P&L report and see revenue, expenses, and profit
   calculated correctly — always in `fin_tax_configs.currency`,
   even if some invoices were billed in USD
8. Import a bank statement and match at least one transaction
9. See a GST return summary showing the correct tax collected this month
10. Generate an e-invoice for a large B2B sale and see the QR code appear

If all 10 steps work without errors, Phase 4 is complete.

---

## What We Are Deliberately Skipping in Phase 4

| Skipped | Comes in |
|---|---|
| Actually filing the GST return with the government (we track it, we don't submit it for them yet) | Later — flagged for a future integration |
| Storefront currency picker UI (letting a browsing customer switch display currency) | Phase 6 — the underlying conversion logic and `settings.supported_currencies` list are built here, Phase 6 just adds the dropdown |
| Payroll-related tax (TDS on salary) | Phase 7 |
| Landed cost on imports (freight + customs added to item cost) | Later — flagged in gap list |
