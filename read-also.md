I updated PO-DESK-spec.md. All 7 phases stay in, and I dropped the "validate with real users first" gate.

I read "can't hang the app in the middle" two ways and covered both.

The app must never freeze. Your README shows the causes (reactivity loops, too many invoke() calls at once), and there are new ones here: PDF base64 passed through IPC (the current upload path in AgentChatSidebar.tsx does this), fuzzy matching over the whole catalog, per-line queries over Turso, and big imports. The spec now has 8 hard rules:

Long work (extraction, import, email parsing) is a background job. The command returns a job id in under 200 ms and progress comes as events, with cancel.
Locks aren't held across network calls.
Files go by path or in chunks, not as base64 over IPC.
CPU-heavy work runs off the main executor.
Database work is batched, with at most about 3 round trips to post a document.
The UI paginates lists and renders PDFs page by page.
Nothing extra runs at app boot.
The cloud Worker has size caps and falls back to the desktop parser if it hits its limits.

Verification has new tests for these, including a 30-page PDF upload, an import of 20,000 rows, closing the app mid-extraction, and a 50,000-item profile.

The app is never left half-built.

Each phase ships on its own, behind a per-profile feature flag.
New migrations only add columns and tables.
No agent can create drafts until the review screen exists.
After each phase, POS billing, quick receive stock and sales-order conversion must still work.

GL coding is in.

Expense lines: vendor bills get a separate set of expense lines for freight, utilities and services.
Suggestions: GL accounts come from learned rules, then from the vendor's history, then from the model (restricted to your existing accounts), and a person confirms.
Learning: after 3 identical confirmations, a learned rule can be accepted without review.
Safeguards: unknown accounts block auto-posting, and the agent can never create accounts.

One decision changed: purchase accounting is opt-in on existing profiles. Turning it on silently could leave their books half-posted, so owners switch it on with an explicit action. New profiles have it on by default. Tell me if you'd rather it be automatic.

The file is ready for Claude Code. Phase 0 is verify-only and now has 14 checks.

_________

Yes, fix all three, but the plaintext secrets come first.

**1. Plaintext secrets in `wrangler.jsonc` `vars` (do first).**

- Rotate them even if the repo has no remote, because you don't know where the file has been copied.
- Move them to `wrangler secret put`, or to `.dev.vars` (gitignored) for local development.
- Check that this file is not inside `release.zip` or uploaded by `deploy.rs` to customers' Workers. If it is, those values would ship to every customer deployment. Tell Claude Code to confirm this explicitly and report back.

**2. `shop_configs (key, value)` vs `(config_key, config_val)` in `import_export.rs`.**

- This is a real bug: saved column mappings and the COA mapping would silently never persist. The build couldn't catch it because it's inside a SQL string.
- Fix it, and add a test that saves a mapping and reads it back.
- Ask Claude Code to search the other new Rust modules for raw SQL that touches `shop_configs` or other tables, using the real column names from the DDL.

**3. `INBOX_BUCKET` binding and the `doc.intake` exemption.**

- **Binding:** customer Workers are configured by `deploy.rs`, not by your local `wrangler.jsonc`. Have Claude Code check and fix the binding in `deploy.rs`, otherwise the fix won't reach real deployments. Also confirm the bucket name resolves in the customer's own Cloudflare account.
- **Exemption:** remove the `allowedTools` exemption for `doc.intake` in `runner.ts`, and add `doc.intake` to the two starter templates' allowed tools. Those templates are currently disabled, so nothing breaks.

**The live Turso tests are blocked on you.**

- **Setup:** run `turso auth login`, create a clone of your own development profile database (not a customer's), and create a token for it.
- **Env vars:** set `TURSO_TEST_URL` and `TURSO_TEST_TOKEN`, using the same URL format as your app's `TURSO_DATABASE_URL`.
- **After that:** ask Claude Code to run Steps 2 to 5 of `PO-DESK-VERIFY.md` and update the report.

Tell Claude Code to fix items 1 to 3 (without committing), then you do the Turso setup and it runs the live checks.

The report's one correction to my file: Step 4 query 3 should join on `je.document_id`, not `je.source_id`. Claude Code already caught this, and the file said to adjust column names, so no change to it is needed.

____

These are good fixes. Two things remain before the Turso run.

**Do these yourself first:**

1. **Rotate the 6 keys:** `TURSO_AUTH_TOKEN`, `CF_API_TOKEN`, `WORKOS_API_KEY`, `GOOGLE_MAPS_API_KEY`, `SES_ACCESS_KEY` and `SES_SECRET_KEY`. Claude Code confirmed they didn't ship to customers, but treat them as exposed anyway.
2. **Check git history in `businesskit-web`.** It has no remote yet, but if `wrangler.jsonc` was ever committed with those values, they are in history. Ask Claude Code to run `git log -S` on a short prefix of each key. If any turn up, clean the history (for example with `git filter-repo`) before you add a remote and push.

**Set up the live Turso test.** These commands are from memory, so check them against the current CLI docs:

```bash
turso auth login
turso db create po-verify-clone --from-db <your-dev-profile-db>
turso db show po-verify-clone --url
turso db tokens create po-verify-clone
export TURSO_TEST_URL="<url from above>"
export TURSO_TEST_TOKEN="<token from above>"
```

Clone your own development profile's database, not a customer's. Then tell Claude Code to run Steps 2 to 5 of `PO-DESK-VERIFY.md`, including `cargo test --test po_desk_turso -- --ignored --nocapture`, and update the report.

**One thing to ask Claude Code to confirm:** customer Workers fall back to no `INBOX_BUCKET` when R2 isn't enabled. Check that `doc.intake` then returns a clear error such as "enable R2 in Connections to read email attachments", instead of failing with a generic crash. That is what your customers would see.

After the live checks come back, the remaining work is the 9-document extraction test (Step 7), `postal-mime`, and the manual click-through.
