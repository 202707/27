# PO-DESK-VERIFY.md: verification pass for PO Desk (Phases 0 to 7)

Instruction file for Claude Code. Builds and unit tests already pass. This pass checks behaviour against a real Turso database, accounting integrity, freeze risk and extraction quality.

## Rules

- **Never run anything against a production profile database.** Work on a clone (for example `turso db create <clone-name> --from-db <source-db>`; check the current CLI docs). Every test also uses its own `profile_id` (`verify-<random>`) and deletes its rows at the end.
- Do not commit, push or deploy. At the end, propose a commit split per repo (which files belong to which phase) in the report.
- Every result needs evidence: real query output or test output. Mark each item **PASS / FAIL / BLOCKED** with a reason.
- Write the results to `claude/PO-DESK-VERIFY-REPORT.md`. Fix only what Step 1 lists; report everything else, do not silently fix it.

## Step 1: two fixes first

1. **Purchase accounting default.** `po_desk_flags.purchase_accounting_enabled` must be `true` only for newly created profiles, and `false` (or absent = false) for existing profiles until the owner turns it on in PO Desk Settings. Confirm that with the flag off, quick "Receive stock", vendor payments and existing invoices behave exactly as before this work (no new journal entries).
2. **Email starter templates.** `customer-po-email-to-so` and `vendor-invoice-email-to-bill` cannot read emailed PDFs until `postal-mime` is installed (email event has `attachments: []`). Mark both as unavailable in the template list with a one-line reason, or hide them. Do not remove the code.

## Step 2: prepare the clone

1. Create the clone. Point a dev build at it. Record the source DB name, clone name and the `SCHEMA_VERSION` found before migrating.
2. Run the app or the migration runner. Confirm `0.0.35`, `0.0.36`, `0.0.37` apply once and a second boot applies nothing.
3. Print `PRAGMA table_info` for `shop_documents`, `shop_document_lines`, and `PRAGMA index_list` for `shop_documents`. Print `SELECT name FROM sqlite_master` for all new tables and triggers.
4. Migration on a **fresh** profile and on a **provisioned** profile (cloned data). Both must end with the same columns and tables.

## Step 3: integration tests (env-gated)

Add Rust integration tests marked `#[ignore]`, enabled by `TURSO_TEST_URL` and `TURSO_TEST_TOKEN`. Each creates a test profile and cleans up.

| Test | Expected |
|---|---|
| 10 parallel `next_doc_number` calls, same type | 10 distinct numbers |
| Same vendor invoice number twice | Second rejected |
| PO -> approve -> receive 60 of 100 -> receive 40 | `qty_fulfilled` 60 then 100; PO `partial` then `received` |
| Receive 101 of 100, tolerance 0 | Blocked |
| Vendor bill at PO price | Match `pass`; posts |
| Vendor bill 3% over PO price, tolerance 0 | `exception`; cannot post without a logged exception |
| Vendor bill with a Freight expense line | Posts DR GL + ITC / CR AP; GR/IR clears to 0 |
| Pay the bill partly, then fully | `partial` then `paid`; AP reduces |
| Void a posted invoice | Reversing journal, reversing stock movement, status `void`, event row |
| Void a posted vendor bill | Same |
| SO 100 -> invoice 60 -> invoice 40 | `partial`, backorder 40, then `invoiced` |
| Credit limit `block`, customer over limit | Confirm refused |
| `shop_backfill_purchase_journals` run twice | Second run posts 0 |
| Import the same CSV twice | No duplicates (`source_ref`) |
| Import 1,200 rows with 5 bad rows | Chunks of 500; 5 errors reported; good rows committed only if the user chose skip |
| Policy `never`, clean match | Auto document, event actor `agent` |
| Policy `never`, one unmatched line | Goes to review |
| Policy `never`, wrong arithmetic | Goes to review |
| Expense line with unknown GL | Blocking warning |
| Same GL confirmed 3 times for a vendor+pattern | Fourth suggestion auto-accepted under policy |
| Agent tool tries to approve or post | No such tool exists |

## Step 4: accounting integrity queries

Run after the Step 3 flows, against the test profile. Adjust column names to the real DDL.

```sql
-- 1. Every journal entry balances (expect 0 rows)
SELECT entry_id, SUM(debit) d, SUM(credit) c
FROM fin_journal_lines WHERE profile_id = :p
GROUP BY entry_id HAVING ABS(SUM(debit) - SUM(credit)) > 0.005;

-- 2. Trial balance nets to zero (expect d = c)
SELECT SUM(debit) d, SUM(credit) c FROM fin_journal_lines WHERE profile_id = :p;

-- 3. Purchase orders never post (expect 0)
SELECT COUNT(*) FROM fin_journal_entries je
JOIN shop_documents d ON d.id = je.source_id
WHERE je.profile_id = :p AND d.doc_type = 'purchase_order';

-- 4. GR/IR clearing (2050) is 0 for fully received and fully billed POs
-- 5. AP (2001) balance = sum of amount_due on non-void goods_receipt + vendor_bill
SELECT SUM(amount_due) FROM shop_documents
WHERE profile_id = :p AND doc_type IN ('goods_receipt','vendor_bill') AND status <> 'void';

-- 6. Voided documents net to zero in journal and stock ledger
-- 7. No duplicate numbers (expect 0 rows)
SELECT doc_type, doc_number, COUNT(*) FROM shop_documents
WHERE profile_id = :p GROUP BY doc_type, doc_number HAVING COUNT(*) > 1;

-- 8. Quantity sanity (expect 0 rows)
SELECT id FROM shop_document_lines
WHERE profile_id = :p AND (qty_billed > qty + 0.0001 OR qty_fulfilled > qty + 0.0001);

-- 9. Stuck intake (expect 0 rows)
SELECT id FROM shop_intake
WHERE profile_id = :p AND status = 'extracting' AND created_at < strftime('%s','now') - 600;

-- 10. Every posted document has an audit event (expect 0 rows)
SELECT d.id FROM shop_documents d
LEFT JOIN shop_doc_events e ON e.document_id = d.id
WHERE d.profile_id = :p AND d.status IN ('posted','void') AND e.id IS NULL;
```

For item 5, also compare Inventory (1200) with stock on hand valued at unit cost and explain any difference.

## Step 5: no-freeze measurements

1. Add a **debug-build-only** logger: (a) frontend `PerformanceObserver` for `longtask` over 100 ms, printed to the console; (b) Rust log for any IPC command over 300 ms (`eprintln!`, not `println!`). Gate both behind dev flags.
2. Seed the clone with a test profile: 50,000 items, 5,000 customers, 2,000 vendors, 20,000 documents.
3. Measure and report:

| Scenario | Target |
|---|---|
| `intake_upload` with a 30-page PDF | Returns `job_id` under 200 ms |
| Same job running | No long task over 100 ms; app navigable; progress events arrive |
| Match a 60-line PO on the 50k-item profile | At most 2 queries for the document; under 2 s total |
| List calls (POs, bills, intake, items) first page | p95 under 300 ms |
| Import 20,000 rows | UI usable throughout; chunks of 500; cancel works within 2 s |
| Close the app mid-extraction, reopen | Boots normally; row marked `failed` with retry |
| Two extractions started, then a third | Third waits; no more than 2 run |
| Open a 30-page PDF in the review screen | Only visible page rendered; memory does not climb per page |

4. Report any `AppState` lock held across an `.await` you find in the new commands (Phase 0 item 14 follow-up).

## Step 6: Worker checks

1. `npx wrangler dev` smoke test for `doc.intake` with a body-text PO and with an R2 attachment under 10 MB. Confirm a `shop_intake` row with `status = 'extracted'` and an `agent_tasks` row.
2. Confirm a per-automation `allowedTools` violation is rejected on an `action` step.
3. Confirm a send-class action stops for approval under `ask`.
4. Report the deployed Worker plan limits you can see, and whether `postal-mime` on a 10 MB attachment is likely to fit.

## Step 7: real-document extraction test sheet

Kumar supplies the files; Claude Code runs them through `intake_upload` and fills the table. Use each document on the default model and on one stronger model.

| # | Document | Model | Seconds | Cost | Header correct | Lines correct (x/y) | Arithmetic ok | Unmatched lines | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Clean PDF vendor invoice, vendor A | | | | | | | | |
| 2 | Clean PDF vendor invoice, vendor B | | | | | | | | |
| 3 | Phone photo of a printed invoice | | | | | | | | |
| 4 | Scanned multi-page PDF | | | | | | | | |
| 5 | Invoice with a handwritten line | | | | | | | | |
| 6 | PDF containing 2 invoices | | | | | | | | |
| 7 | Invoice with freight and service lines (GL coding) | | | | | | | | |
| 8 | Customer PO as PDF | | | | | | | | |
| 9 | Customer PO as a photo | | | | | | | | |

Targets (my defaults, Kumar to confirm): header fields 95% or better, line quantity and price 90% or better, cost under $0.05 per document on the default model, and zero documents where a wrong value passed all checks and reached auto-accept. For every miss, note which check caught it or failed to.

## Step 8: manual click-through for Kumar

Not for Claude Code. On the clone, a fresh profile and a provisioned profile:

- [ ] PO Desk Settings: flag off hides Purchasing and Desk; flag on shows them.
- [ ] PO -> submit -> approve -> send (opens mail) -> receive partly -> receive rest.
- [ ] Vendor bill -> match report -> post -> pay -> void.
- [ ] SO -> confirm (credit warning) -> partial invoice -> remaining invoice.
- [ ] Upload a PDF in Desk, correct one item match, approve, upload a similar PDF and check the mapping is remembered.
- [ ] Import items, customers, vendors with a dry run, then commit, then cancel a second import midway.
- [ ] Print a PO and a vendor bill.
- [ ] Regression: POS bill, quick receive stock, sales order convert.
- [ ] Toggle purchase accounting on for the existing profile and run the backfill in batches of 50.

## Report format

`claude/PO-DESK-VERIFY-REPORT.md`:

1. Table: step id, PASS/FAIL/BLOCKED, evidence.
2. FAIL and BLOCKED list, ranked by risk to customers' books.
3. Step 5 and Step 7 tables filled in.
4. Proposed commit split per repo.
5. Anything unexpected.
