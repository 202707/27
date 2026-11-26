---
title: "Customer Credit"
subtitle: "Track customer credit limits and ledgers"
seo_title: "Shop: Managing Customer Accounts and Credit Ledgers"
slug: customers-credit-balances
description: "Manage customer profiles, configure credit limits, track outstanding balances, and view store credit transaction ledgers in the BusinessKit Shop workspace."
app: shop
collection: Customers & Vendors
type: how-to
order: 14
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/customers.rs
  - src/components/shop/CustomerDetailSlideOver.tsx
  - src/routes/dashboard/shop/customers/
related:
  - shop/what-is-shop
  - shop/loyalty-points-wallets
  - shop/sell-on-credit-collect-payment-later
  - shop/price-lists-customer-pricing
faq:
  - q: "What happens if an invoice exceeds a customer's credit limit?"
    a: "BusinessKit alerts the cashier that the customer's credit limit is exceeded and prompts for manager approval or upfront partial payment."
  - q: "Can store credit be used as a payment mode during checkout?"
    a: "Yes. Customers with positive store credit balances can redeem their credit balance directly to pay for invoices at checkout."
---

Maintain a complete customer directory, establish credit limits, track receivables, and manage store credit balances for your clients.

## Requirements

- An active profile with the **Shop** app installed
- Access to the Customers management directory

## Add a Customer

Register customers to keep contact details, tax numbers, and billing history attached to transactions.

1. Navigate to **Shop** > **Customers** (`/dashboard/shop/customers`).
2. Select **Add Customer**.
3. In the slideout panel, provide the primary contact information:
   - **Full Name** or **Company Name**
   - **Phone Number** and **Email Address**
   - **Billing Address** and **Shipping Address**
4. For B2B commercial accounts, enter their **GSTIN** or tax identification number.
5. In the **Credit Limit** field, define the maximum allowable unpaid balance (for example, `₹50,000` or `$2,000`). Leave at zero for strictly cash-and-carry clients.
6. Select **Save Customer**.

## Review Credit and Outstanding Balances

Track receivables and payment histories directly from each customer's profile.

1. Open **Shop** > **Customers**.
2. Select any customer row to open their **Customer Details** slideout.
3. Review the financial metrics card:
   - **Outstanding Due**: Total unpaid balance across past invoices
   - **Credit Limit Remaining**: Difference between approved limit and current debt
   - **Store Credit**: Available prepayments or refund balances
4. Inspect the **Ledger Entries** tab to see chronologically timestamped invoices, settlements, and credit adjustments.

## Adjust Store Credit

You can manually credit or debit a customer's store credit wallet for deposits, advance payments, or courtesy concessions.

1. On the customer details slideout, select **Adjust Credit**.
2. Choose **Credit (Add)** or **Debit (Deduct)**.
3. Enter the adjustment amount and note the reason (such as *Advance deposit for bulk order*).
4. Select **Save Adjustment**.
5. The store credit ledger appends an audit row and recalculates the balance.

## Check It Worked

Select the customer during checkout in **New Bill**. The billing modal shows their available store credit and remaining credit limit.

## Next

- [Loyalty Points and Wallets](/docs/shop/loyalty-points-wallets): Reward customer repeat purchases.
- [Sell on Credit and Collect Payment Later](/docs/shop/sell-on-credit-collect-payment-later): Issue invoices on credit terms.

```html
<p class="lead">Maintain customer directories, configure credit limits, track outstanding balances, and log khata payments over time.</p>
<h2>Customer Ledger Highlights</h2>
<ul>
  <li><strong>Credit Limit Safeguards:</strong> Prevent checkout if an order exceeds the customer's approved credit line.</li>
  <li><strong>Transaction History:</strong> Complete audit trail of past invoices, returns, and payment receipts.</li>
  <li><strong>Statement Generation:</strong> Export customer account statements for monthly reconciliation.</li>
</ul>
```
