# Instruction for Claude Code — tax_inclusive must work in both billing and storefront

## The rule

`shop_items.tax_inclusive` decides how tax is calculated for that item.
This one flag must be honored identically in **two separate places**:

1. **Billing / POS** (Tauri app, internal staff use) → writes to `shop_document_lines`
2. **Storefront / online orders** (Qwik web, public checkout) → writes to `shop_order_lines`

Both paths sell the same item. If only one path reads the flag correctly,
a customer could see one price on the website and get charged a different
final amount on a walk-in bill for the identical product — that's the bug
to prevent.

## The one formula, used both places

```
tax_inclusive = 0 (price is BEFORE tax):
  taxable_amt = (unit_price * qty) - discount_amt
  tax_amount  = taxable_amt * (tax_rate_pct / 100)
  line_total  = taxable_amt + tax_amount

tax_inclusive = 1 (price is the FINAL price, tax already inside it):
  line_total  = (unit_price * qty) - discount_amt
  taxable_amt = line_total / (1 + tax_rate_pct / 100)
  tax_amount  = line_total - taxable_amt
```

Either way: `taxable_amt + tax_amount == line_total`. Always. This should
be a single shared function — not duplicated logic in the Tauri command
and the Qwik order service — so there is exactly one place this math
lives, called from both.

## Where this needs to be wired

- `shop-service.rs` (Tauri, Phase 1 billing) → `create_invoice` looks up
  `shop_items.tax_inclusive` per line before computing `shop_document_lines`
- `shop-order-service.ts` (Qwik/CF Worker, Phase 6 storefront) →
  `checkout_order` looks up the same `shop_items.tax_inclusive` per line
  before computing `shop_order_lines`
- Both should call one shared tax calculation helper, not reimplement it
  twice — put it in a place both the Rust and TypeScript sides can each
  have their own thin wrapper around, but the formula and rounding rules
  must match exactly

## Why this matters specifically for storefront

A public storefront customer sees one number on the product page
(`shop_items.price`). If `tax_inclusive = 1`, that displayed price is
final — no tax gets added at checkout, matching Amazon/Flipkart UX. If
`tax_inclusive = 0`, tax must be visibly added during checkout before
payment, and the storefront UI needs to show that breakdown so the
customer isn't surprised at the payment step.

## Test case for Claude Code to verify before marking this done

Same item, same tax_inclusive setting, sold two ways:

1. Through `/pos` (Tauri billing)
2. Through `/[username]/shop/checkout` (public storefront)

Both must produce identical `taxable_amt`, `tax_amount`, and `line_total`
for the same qty and discount. If they don't match, the shared tax
function isn't actually shared — fix that before moving on.

Exactly right — walk through it with real numbers:

**Item:** Nasoclear Nasal Drop, `price = 118`, `tax_inclusive = 1`, tax rate picked = 18%

**What happens at billing:**

```
line_total  = 118              (this is what the customer pays — untouched)
taxable_amt = 118 / 1.18 = 100 (backed out, not added)
tax_amount  = 118 - 100 = 18
```

**What the customer sees on screen / what gets charged:** ₹118. Nothing gets added on top when they hit "Charge" or "Pay Now."

**What prints on the invoice** — same as any GST invoice, tax still shown as a proper breakdown (this is a legal requirement even for inclusive pricing, exactly like Amazon's invoice PDF shows "Taxable value ₹100 + CGST ₹9 + SGST ₹9 = ₹118"):

```
Amount:      ₹100.00
CGST 9%:     ₹9.00
SGST 9%:     ₹9.00
─────────────────────
Total:       ₹118.00
```

The `tax_rate_pct` the user picks (18%) is used in the *division*, not addition. If `tax_inclusive` were `0` instead, the same 18% would be used to *multiply and add* — `100 × 1.18 = 118` — different direction, same rate, different starting number.

That's the whole behavior confirmed correct. One thing worth double-checking with Claude Code when it's implemented: rounding. `118 / 1.18` won't always land on a clean 2-decimal number — the formula needs a defined rounding rule (usually round `tax_amount` to 2 decimals, then set `taxable_amt = line_total - tax_amount` so the two always sum exactly, rather than rounding both independently and risking a 1-paisa mismatch).
