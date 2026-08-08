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
| `shop_tax_configs` | One-time setup: what tax system this business uses |
| `shop_tax_rates` | The actual %, e.g. GST 18%, VAT 20% |
| `shop_hsn_sac_codes` | India-only: product codes required on GST invoices |
| `shop_gst_returns` | India-only: track what's filed and due |
| `shop_einvoice_log` | India-only: e-invoice records for big B2B invoices |
| `shop_eway_bill_log` | India-only: required when moving goods worth ₹50K+ |
| `shop_tds_tcs_entries` | India-only: tax deducted/collected on certain payments |
| `shop_currency_rates` | For businesses billing in more than one currency |
| `shop_accounts` | The list of money "buckets" — Cash, Bank, Sales, Rent Expense |
| `shop_journal_entries` | Every money event, recorded properly |
| `shop_journal_lines` | The actual debit/credit lines inside each entry |
| `shop_bank_accounts` | The business's real bank accounts |
| `shop_bank_transactions` | Imported bank statement rows, for matching |
| `shop_expenses` | Direct costs like rent, petrol, not tied to buying stock |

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

## Order of Work

### Step 1 — Tax setup screen (one-time)
On first use of this phase: "What tax system does your business
use?" — GST (India) / VAT (UK/EU/Gulf) / Sales Tax (US) / None.
Saves one row to `shop_tax_configs`. This single choice changes
what shows up everywhere else in this phase.

### Step 2 — Tax rates
Add the actual rates for the chosen system. India: GST 5%/12%/18%/28%
presets. Elsewhere: whatever rates the business needs. Each product
from Phase 1 can now be tagged with a tax rate.

### Step 3 — Real tax on invoices
The Phase 1 billing screen now calculates tax automatically per
line item and shows the breakdown (e.g. CGST 9% + SGST 9%) before
charging. The old "tax = 0" placeholder from Phase 1 is now replaced
for good.

### Step 4 — Chart of accounts (auto-created)
When tax setup finishes, auto-create a starter set of accounts:
Cash, Bank, Sales Revenue, Purchase Expense, Tax Payable, Rent
Expense. The shop owner can rename or add more later, but they're
not starting from a blank page.

### Step 5 — Auto-posting journal entries
Every time an invoice (Phase 1), a purchase (Phase 2), or a payment
happens, the system writes the matching journal entry behind the
scenes. No screen for the shop owner to fill in manually — this
just runs quietly.

### Step 6 — Card/UPI/bank payments
The Phase 1 "Cash only" payment step now offers Card, UPI, Bank
Transfer, Cheque. Each still writes to `shop_document_payments`,
just with a different `payment_mode`.

### Step 7 — Bank accounts + reconciliation
Add the business's real bank account(s). Import a bank statement
(CSV) — each row lands in `shop_bank_transactions`. Match each row
against a journal entry to confirm the books and the bank agree.

### Step 8 — Direct expenses
Simple form: category (Rent/Travel/Utilities/Other), amount, paid
by, optional receipt photo. This is for money spent that never went
through a vendor purchase — like handing cash to the electrician.

### Step 9 — Reports
Three screens built from the journal entries, no new data entry
needed:
- Profit & Loss (Sales - Expenses = Profit)
- Balance Sheet (what you own vs what you owe)
- Trial Balance (a technical check that debits = credits everywhere)

### Step 10 — India compliance (only shown if regime = GST)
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
```

Accounts and Tax are two of the 5 shared routes — identical for
every business type. A restaurant, a salon, and a pharmacy all use
this exact same screen. The only thing that changes what they see
is the one choice made in Step 1 (`shop_tax_configs.regime`).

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
| `shop_tax_configs_commands.rs` | set_tax_regime, get_tax_config |
| `shop_tax_rates_commands.rs` | create_tax_rate, list_tax_rates, assign_rate_to_item |
| `shop_accounts_commands.rs` | seed_default_accounts, create_account, list_accounts |
| `shop_journal_commands.rs` | post_journal_entry (called internally by billing/stock commands, not user-facing), get_journal_entries |
| `shop_bank_commands.rs` | create_bank_account, import_bank_statement, match_transaction |
| `shop_expenses_commands.rs` | create_expense, list_expenses |
| `shop_reports_commands.rs` | get_profit_and_loss, get_balance_sheet, get_trial_balance |
| `shop_gst_commands.rs` | get_gst_return_summary, mark_return_filed |
| `shop_einvoice_commands.rs` | generate_einvoice, get_einvoice_status |
| `shop_eway_commands.rs` | generate_eway_bill |
| `shop_tds_commands.rs` | log_tds_entry, log_tcs_entry |

Also updates to Phase 1/2/3 commands: `create_invoice` and
`receive_stock` now call `post_journal_entry` internally after
saving, and `create_invoice` now calculates real tax instead of 0.

---

## What "Done" Looks Like

A person can:
1. Choose GST as their tax system and set the default rate to 18%
2. Bill a customer for ₹1,000 and see the invoice correctly show
   ₹1,180 with CGST ₹90 + SGST ₹90 broken out
3. Accept that payment via UPI instead of cash
4. Log a ₹5,000 rent expense paid in cash
5. Open the P&L report and see revenue, expenses, and profit
   calculated correctly
6. Import a bank statement and match at least one transaction
7. See a GST return summary showing the correct tax collected this month
8. Generate an e-invoice for a large B2B sale and see the QR code appear

If all 8 steps work without errors, Phase 4 is complete.

---

## What We Are Deliberately Skipping in Phase 4

| Skipped | Comes in |
|---|---|
| Actually filing the GST return with the government (we track it, we don't submit it for them yet) | Later — flagged for a future integration |
| Multi-currency invoicing on the storefront | Phase 6 |
| Payroll-related tax (TDS on salary) | Phase 7 |
| Landed cost on imports (freight + customs added to item cost) | Later — flagged in gap list |
