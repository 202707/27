# Global Tax Parity Check — What UK/EU VAT and US Sales Tax Need

> GST currently gets 5 dedicated tables. VAT and Sales Tax get zero.
> This checks whether that gap needs new tables or just a rename.

---

## The Honest Comparison

| Compliance need | GST has | VAT needs | Sales Tax needs |
|---|---|---|---|
| Rate storage | `fin_tax_rates` ✅ | Same table works ✅ | Same table works ✅ |
| Return filing tracker | `fin_gst_returns` ✅ | Nothing yet ❌ | Nothing yet ❌ |
| Digital invoice compliance | `fin_einvoice_log` ✅ | Growing need (Italy, Poland, Saudi) ⚠️ | Not required |
| Goods movement doc | `fin_eway_bill_log` ✅ | Not required (EU has Intrastat, lower priority) | Not required |
| Withholding tax | `fin_tds_tcs_entries` ✅ | Not applicable | Not applicable |
| **Tax-exempt sales tracking** | Not needed (GST rarely exempts B2B) | **Needed** — reverse charge mechanism | **Needed** — resale certificates |
| **Where you owe tax at all** | Not needed (GST applies nationally once registered) | Mostly not needed (VAT is national) | **Needed** — US taxes only in states where you have "nexus" |

Two real gaps, one fixable by renaming, one is genuinely new.

---

## Fix 1 — Generalize `fin_gst_returns`, don't triplicate it

Right now `fin_gst_returns` is hardcoded to India's structure: `total_cgst`,
`total_sgst`, `total_igst`, `total_cess`. Building `fin_vat_returns` and
`fin_sales_tax_returns` as separate tables next to it would mean 3 tables
doing the same job with different column names — exactly the kind of
table bloat we avoided everywhere else with the `doc_type` pattern.

**Better fix: rename + generalize the one table.**

```
fin_gst_returns  →  fin_tax_returns

Old columns (GST-specific):
  total_cgst, total_sgst, total_igst, total_cess

New columns (regime-agnostic):
  regime           TEXT   -- 'GST' | 'VAT' | 'SALES_TAX'
  tax_breakdown    TEXT   -- JSON: {"cgst":X,"sgst":X} or {"vat":X} or {"state":X,"county":X}
  credit_claimed   REAL   -- renamed from itc_claimed — same concept:
                              GST calls it Input Tax Credit, VAT calls it
                              Input VAT, both mean "tax you paid on
                              purchases, offset against what you owe"
```

Same table now serves GSTR-1/3B filings, UK VAT returns, and US state
sales tax filings — one screen, one report, `regime` field decides what
labels and fields the UI shows. Net change: **0 new tables, 1 rename +
column generalization.**

---

## Fix 2 — Two genuinely new tables needed

These don't have a GST equivalent to generalize from — they're new
concepts.

### `fin_tax_exemptions`
Covers two different real-world cases with one table:
- **US resale certificates**: a B2B buyer shows a certificate proving
  they'll resell the goods, so you don't charge them sales tax
- **EU reverse charge**: a B2B sale to another EU country shifts the
  VAT obligation to the buyer, so you invoice at 0% VAT with a note

Columns (concept only): party_id, exemption_type (resale_certificate /
reverse_charge / diplomatic / nonprofit), certificate_number,
valid_from, valid_until, document_media_id (photo/PDF of the actual
certificate — needed if ever audited).

### `fin_tax_nexus`
US-specific, no equivalent anywhere else. Unlike GST/VAT which apply
nationwide once you're registered, US sales tax is owed *only* in
states where you've crossed a threshold — an "economic nexus." A
small business might legitimately owe sales tax in 3 states and owe
nothing in the other 47, and this changes as revenue grows.

Columns (concept only): state_code, nexus_type (economic / physical),
threshold_amount, current_ytd_sales, registered (yes/no), registered_at.
This is what tells the billing engine "do I even need to charge tax
on this US sale, and if so, using which state's rate."

---

## What This Means for the Existing Schema

| Table | Action |
|---|---|
| `fin_gst_returns` | Rename to `fin_tax_returns`, generalize columns |
| `fin_tax_exemptions` | New — 1 table |
| `fin_tax_nexus` | New — 1 table |
| `fin_einvoice_log` | Keep as-is for now — technically useful beyond India (Italy, Poland, Saudi Arabia have similar mandates) but not urgent to generalize until a real user needs it |
| `fin_eway_bill_log`, `fin_tds_tcs_entries`, `fin_hsn_sac_codes` | Stay India-specific — no real global equivalent worth building speculatively |

**Net result: +2 tables, 1 rename.** `fin_` domain goes from 8 tables
to 10. Still small, still one flat pattern, still not over-built —
just no longer silently assuming every business is Indian.

---

## What This Does NOT Require

- No per-country tax table explosion (one `fin_tax_rates` + `fin_tax_configs`
  still covers every country's rate structure via the `components` JSON)
- No separate schema per region — same 10 `fin_` tables work for India,
  UK, EU, US, Gulf, anywhere else, the same way `shop_documents` handles
  every document type with one table
- No new tables for EU-specific reporting (OSS/IOSS, Intrastat, EC Sales
  List) — these are genuinely low priority until you have EU users
  actually asking for them; flagging here so it's not forgotten, not
  building it speculatively
