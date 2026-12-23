# PO-AUDIT.md: audit for PO / purchasing / AP automation

Instruction file for Claude Code. **Audit only. Do not edit any existing file.** The only file you create is the report (see Output).

## Goal

Decide how to build a PO / purchasing / AP automation "desk" natively inside BusinessKit Shop:

1. **Sales side:** customer PO arrives (email, PDF, image) -> agent reads it -> draft sales order -> person approves.
2. **Purchase side:** vendor invoice (upload or email, PDF/image) -> matched to PO and goods receipt -> person approves -> posted.
3. **Familiar to people leaving Sage, Epicor, NetSuite:** same document chain, statuses, matching and audit trail they already know.

Already true per Kumar: agents read purchase invoices uploaded as image/PDF. Find that code and describe it exactly.

## Scope (decided)

- **BusinessKit-native first.** Customers onboard onto BusinessKit Shop as their system of record. Connectors to other platforms (Sage, Epicor, NetSuite, etc.) are out of scope here and will be a separate file. Do not audit them.
- **Both sides:** sales (customer PO -> sales order) and purchase (vendor invoice -> PO / receipt match).
- **Approvals are the business's choice.** The manufacturer or distributor decides what needs approval (none, all, above an amount, by role). Nothing is hard-coded.

## Reference model (what big ERPs share, compare against this)

- Sales chain: Quote -> Sales Order -> Delivery / Shipment -> Invoice -> Payment.
- Purchase chain: (Requisition) -> RFQ -> Purchase Order -> Goods Receipt -> Vendor Invoice -> 2-way or 3-way match -> Payment.
- PO statuses: draft, pending approval, open, partially received, received, closed, cancelled.
- Approval routing by amount and role; approver is not the creator.
- Match tolerances (price %, qty %) before an invoice is blocked.
- Backorders, partial receipts, over-receipt tolerance.
- Vendor part numbers, customer part numbers, UoM / pack conversion.
- Document numbering sequences per type.
- Void or reverse, never delete. Full audit trail (who, what, when, before/after).
- Import of open POs, open SOs, open AP/AR, items, vendors, customers. Export of everything.

## Rules

- Read-only. No code edits, no DB writes, no network calls.
- Every answer needs evidence: `path:line` or symbol name, or real command output.
- Status per item: **FOUND / PARTIAL / MISSING / UNSURE**. Say UNSURE rather than guess.
- For DB tables, read the DDL in `src-tauri/src/db/schema/*.rs`. If a dev DB is reachable, also print `PRAGMA table_info`. If not, say so.
- Do not touch `businesskit-web/`. You may read it.
- Keep each answer to 3 lines of notes max.

## Audit items

### A. Documents and data model
1. Every `doc_type` value in `shop_documents` and its allowed statuses. Is there any of: purchase order, RFQ, vendor quote, requisition, delivery note, vendor bill, purchase invoice, credit/debit note?
2. Columns that link documents (source/parent doc id, customer PO reference, vendor invoice number, requested delivery date, ship-to).
3. Numbering: how document numbers are generated, per type, per profile. Gaps or collisions possible?
4. `shop_document_lines`: price, tax, discount, pack size, conversion factor, received qty, billed qty. Is there a column that supports "qty ordered vs received vs billed"?
5. `shop_vendors`, `shop_vendor_items` (vendor part no., lead time, last cost), `shop_customers` (customer-specific item codes?).
6. Money and timestamp units used in these tables.
7. Grep for `purchase_order`, `po_`, `rfq`, `requisition`, `three_way`, `vendor_bill`, `bill_match`, `tolerance` across `src-tauri`, `src`, `businesskit-agent`, `businesskit-web`. List every hit.

### B. Purchase flow today
1. How a goods receipt is created (`shop_receive_stock`, `shop_update_receive_stock`, tool `inventory_receive_purchase_invoice`). Is a "purchase invoice" a document or only a stock receipt?
2. What posts to the ledger on receipt: stock ledger, journal entry, AP liability, input tax credit (`fin_get_vendor_itc_summary` reads from where?).
3. Vendor payments and AP aging: exists or not?
4. Duplicate vendor invoice detection (same vendor + invoice number)?

### C. Sales order flow today
1. How a sales order is created: `shop_documents` vs `shop_orders` (storefront). Which one do `shop_list_sales_orders` and `shop_convert_sales_order_to_invoice` use?
2. Stock reservation or allocation on a sales order, or only on invoice?
3. Backorder and partial shipment support.
4. Credit limit check against `shop_customers` credit balance.
5. `shop_ingest_aggregator_order`: how it works. Is it a usable pattern for "ingest external order"?

### D. Agent reading of PDF / image (most important)
1. Find the exact code path that reads an uploaded purchase invoice image/PDF. Report: entry point, which model/provider, prompt, output schema, validation, where the original file is stored, what happens to the result.
2. Does it return per-field confidence or source location? Does it handle multi-page and multi-invoice PDFs?
3. Does it end in a draft that a person reviews, or does it write directly?
4. Where does it run: Rust desktop only, or also the Cloudflare Worker? (If desktop only, automations cannot use it when the app is closed. State this clearly.)
5. Limits: file size, page count, cost per document, timeout.
6. Can it be called with a file from `inbox_attachments` (R2) rather than an upload?

### E. Matching
1. How items are matched today: barcode, SKU, name, vendor item. Any fuzzy matching?
2. Customer and vendor lookup from an email sender, name, tax id.
3. Price: `shop_resolve_item_price` and price lists. How would a customer PO price be compared with the system price?

### F. Automation engine
1. Can a `flow_steps` step call Shop tools? Where is the per-automation tool allowlist enforced?
2. Which Shop tools are in the Worker `/mcp` set, and which are desktop only?
3. Is any Shop write already treated as `SEND_CLASS_ACTIONS` (approval gated)? Where is that list?
4. How an inbound email with attachments reaches a flow: what data the first step gets, and can an `ai` step receive the attachment bytes or only text?
5. Worker limits that matter for PDF work: CPU, memory, subrequests, step-result size (1 MiB).

### G. Approval and audit
1. What `agent_tasks` can store today: can it hold a proposed document payload (JSON) plus a pointer to the original attachment?
2. Existing approval UI: what a card shows. Could it show original vs prepared side by side? List the component to extend.
3. Audit trail: any table or column recording who changed a document and when? Before/after values?
4. Void/reverse vs delete for shop documents. Is deleting a posted invoice blocked? (`shop_delete_invoice` exists, check its guards.)
5. Roles in `rbac.rs`: can approver and creator be forced different? Approval thresholds by amount?
6. Is there a per-profile settings store (e.g. `shop_configs` via `shop_get_config` / `shop_set_config`) that could hold approval rules (mode, amount threshold, role)? Show how settings are read and which UI edits them.

### H. Posting and integrity
1. When an invoice is finalised: stock effect, journal posting (`fin_post_document`), tax. Which doc types post?
2. What happens on cancel or return (credit note)?
3. "Stock available" semantics used by `inventory_get_levels`: on hand vs reserved vs incoming.

### I. Onboarding onto BusinessKit (import only)

Import INTO BusinessKit (CSV / Excel). No connectors to other platforms.
1. Existing importers: items, customers, vendors, opening stock, opening balances, open SOs/POs, open AP/AR. List each with file and input format.
2. Existing exporters: CSV/Excel/PDF for each document type; print templates (`InvoicePrintModal`); PO email to vendor.
3. Any chart-of-accounts mapping or tax-code mapping helper useful for migrating from Sage/Epicor/NetSuite/Tally/QuickBooks.

### J. Tool parity cost
1. List current Shop tools with their registry entries.
2. For one existing write tool (e.g. `invoice_create`), list every file touched across Rust, `tools.json`, `businesskit-agent`, Worker `/mcp`, prompts, tests. That is the cost per new tool.

### K. Frontend
1. Routes and components for goods receipts, sales orders, vendors. Where would a Purchase Orders screen live?
2. SlideOver vs Modal pattern used for documents, and which existing component is closest to a document editor with lines.

## Output

Write `claude/PO-AUDIT-REPORT.md` containing:

1. **Table:** item id (A1...), status, evidence, notes.
2. **Reuse list:** existing code the build should reuse, with paths.
3. **Blockers:** top 5 things that would stop the build, ranked.
4. **Open questions:** anything you could not determine.
5. **Real output** for every table printed from DDL or PRAGMA.

Do not propose a design. A plan will be written from this report.
