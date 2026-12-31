**The plan is good, and it confirms the problem exists today:** by its code trace, content edited after approval is still sent or published. It also found that social approvals are credited to the oldest user, not the person who clicked.

**Fix these before it's built**

- **It could block normal sending.** "No approval record, abort" would also stop your own manual emails and allowed auto-send mailboxes.
- **Hash when approval is requested.** If the draft changes while waiting, the Approve click should fail, not approve text the person never saw.
- **Send exactly what was checked.** Lock the item first, then hash and send that same copy, so an edit can't slip in between.
- **Hash attachment files, not only their details.** A file can be swapped while its name and size stay the same.

Paste this to Claude Code:

```text
Approved with these changes and answers.
Answers: (1) Include the Worker, both /mcp queueing and automation/bot runs.
(2) 365 days default, configurable. (3) Manual human sends need no approval;
guard only agent-created or approval-gated items. Decide this from stored
origin, so a human edit can't remove the requirement. (4) Yes.
Changes:
- Capture snapshot and hash at request time. Check at approve and at execute.
- Claim the item, then hash and send that same snapshot.
- Hash attachment and media bytes. If unavailable, block.
- Version must increase on every edit, not only on each decision.
- Existing pending or approved items without a hash need re-approval.
- Don't call the history tamper-proof.
Phase 1: email and social, plus the approver-name fix. Phase 2: publish and
delete. Write the failing tests first. Commit per phase, don't push, and stop
after Phase 1.
```

Until Phase 1 ships, don't tell anyone that approvals cover the exact content. If you have users relying on approvals now, tell them not to edit a draft after approving it without reviewing it again.

______

Don't release yet. 183 Rust tests and the builds pass, but the report shows no hands-on app test or upgrade of an existing database. The agent repo's dist/server.js also lacks the new changes.

Paste this to Claude Code:

text
Before release, don't push:

1. Olivia's test with fake data, for email, social and page: approve v2, edit
   to v3, try to send or publish. v2 stays in history, v3 is not shown as
   approved, and nothing goes out.
2. Upgrade a copy of a 0.0.32 database to 0.0.34. Check data is intact and old
   pending or approved items ask for re-approval.
3. Test a new Worker against an old database and an old Worker against a new
   one. Give the safe update order, including users' own Workers.
4. businesskit-agent: show the uncommitted shop changes and ask me whether to
   ship them. Then rebuild and commit dist/server.js from committed code only,
   and run tests on a fresh clone.
Report results.

Then try test 1 yourself in the app with a test client, since it's the quickest way to catch a wrong badge.

One thing to confirm: the history retention default is now 180 days, not the 365 we planned. If you chose that, say 180 in public replies once it ships. The 120 days I gave Olivia describes the older cleanup. = keep 365 days

_____

Olivia's test was worth running: it found three places where an edited draft still showed as approved, now reported fixed. Retention is back to 365 days, and the upgrade test passed.

On the shop changes: leave them out of this release. They're a separate duplicate-product feature, and the report doesn't show the desktop app has matching changes. Ship them next, after checking that. One note for then: confirm_create_new is a flag the agent can set itself, so it prevents accidents but isn't a human confirmation.

Paste this to Claude Code:

text
Leave the shop changes out. Keep them uncommitted and untouched.

1. From a fresh clone of 98077b8, rebuild dist/server.js, commit only that
   file, and confirm npm test passes and a second build gives no diff.
2. After e5b9bab, run the full cargo test --lib, npx tsc --noEmit and
   npm run build.
3. Bump the agent package version for npm.
4. Give me a short click-through checklist for the app. Don't push.

Release order

Do the click-through in the built app with a test client.
Ship the desktop app.
Open every client once, so each database upgrades to 0.0.34.
Deploy your Worker, and tell users to update the app and open their clients before redeploying theirs.
Publish the agent package and push the agent repo.

Deploying a new Worker against an old database will make approval requests fail, so don't swap steps 3 and 4.

_____

Ran verify exact labels on notifications page
Ran verify exact dashboard route paths

Here’s a 5–10 minute click-through you can run yourself with a **test profile / test client** (no real customer emails or live posts).

---

### Setup

1. **Launch the app** (`npm run tauri dev` or your built desktop binary).
2. **Switch to a test client/profile** (ideally a copy of a `0.0.32` client, or any sandbox profile) so you don’t touch real data.
3. Make sure your test mailbox sends only to **your own test address**, and use a **draft/test page** and **test social account** (or cancel before a real external post).

---

### Test 1 — Upgrade & Retention Default

1. Open the test client once (this runs the `0.0.34` migration automatically).
2. Go to **Agents → Notifications** (`/dashboard/agents/notifications/`) and click the **History** tab.
3. **Expect:**
   - No DB errors.
   - The retention dropdown shows **`Keep 365 days (Default)`**.
   - If the client had old pending approvals (from before this update), approving them should fail asking for **re-approval** (`APPROVAL_MISSING_HASH` / re-approval required).

---

### Test 2 — Email: Approve `v2`, Edit to `v3`, Try to Send

1. Go to **Inbox** (`/dashboard/inbox/`) and open/create an **agent-drafted email** addressed to your test email (or ask a bot/agent to draft one — don’t use a manual human email for this step).
2. Edit the draft once so it’s on **`v2`** (e.g. body: `Quote v2: $100`).
3. Approve it (either in **Inbox** or **Agents → Notifications → Pending → Approve**).
   - Check **History**: you should see a row for `v2`, **`Approved`**, **your name** (not the oldest user), and a short `#hash8`.
   - Click the row to expand and confirm the snapshot JSON shows `Quote v2: $100`.
4. Now go back to **Inbox**, edit that same draft to **`v3`** (e.g. body: `Quote v3: $99,999`).
5. **Expect:**
   - The draft no longer shows as approved.
   - In **History**, `v2` is **still `Approved`**, and `v3` shows **`Invalidated`** (or **`Blocked (changed)`** if you try to send).
   - Trying to send does **not** send the edited email and surfaces a content-changed error requiring re-approval.

---

### Test 3 — Manual Human Email Still Works

1. In **Inbox**, compose a **brand-new email yourself** (manual, not agent-drafted) to your own test address.
2. Click **Send**.
3. **Expect:** Sends normally with **no** approval prompt and **no** hash error.

---

### Test 4 — Social Post: Approve `v2`, Edit to `v3`, Try to Publish

1. Go to **Social → Posts** (`/dashboard/social/posts/`). Use an agent-drafted post (or any approval-gated post).
2. Approve it on **`v2`** (check **History**: `Approved`, **your name**, `v2`, `#hash8`).
3. Edit the post text to **`v3`** (if you want to test an out-of-band edit, change the text in the draft/DB directly while keeping `approval_status = 'approved'`).
4. Try to **Publish**.
5. **Expect:**
   - Publish is **blocked** (`APPROVAL_CONTENT_CHANGED`).
   - The post drops back to **draft / pending** with **no `approved_by` badge**.
   - Nothing is posted externally.
   - **History** still shows `v2` as **`Approved`**, plus **`Blocked (changed)`** on `v3`.

---

### Test 5 — Page Publish: Request on `v2`, Edit to `v3`, Try to Approve

1. Create or open a **draft page** (e.g. `test-approval-page`, title: `Pricing v2`).
2. Queue a `page_publish` approval for it (via a bot in **Agents → Bots** with approval mode **Ask**, or via MCP/Worker).
   - Confirm you see the pending approval in **Agents → Notifications** (and inline in **Bots**) with `v{n}` and `#hash8`.
3. Before approving, edit the page title to `Pricing v3` and save.
4. Now click **Approve** on the pending notification (or bot card).
5. **Expect:**
   - Approval fails with **`APPROVAL_CONTENT_CHANGED`**.
   - The page stays **unpublished** (`Pricing v3` is not live).
   - **History** shows the original request on `v2` and **`Blocked (changed)`** on `v3`.

---

### Test 6 — Bot Card Badges + Export

1. Go to **Agents → Bots** (`/dashboard/agents/bots/`) and trigger one gated action (e.g. `page_publish` or `invoice_send` under **Ask** mode).
2. Approve or reject it inline.
   - **Expect:** the approval card shows **`v1`**, **`#hash8`**, and **`by <your name>`**.
3. Go back to **Agents → Notifications → History**.
4. Test the type filter (try **Bot tool**, **Email send**, **Social post**, **Page publish**).
5. Click **`Export CSV`** and **`Export JSON`**.
   - **Expect:** Both files download/save and contain the exact rows you just created (who, when, version, SHA-256, and snapshot JSON in the JSON export).

---

### What Means "Good to Ship"

- Every `v3` edit blocked send/publish and **never** displayed an approved badge.
- Your **own** name appeared on every approval (not the oldest user).
- Your manual email sent with no approval prompt.
- Both CSV and JSON exports opened cleanly and matched what you clicked.

If anything looks off in any step (wrong badge, unexpected error, or missing export field), screenshot or paste the error message here and I'll fix it before you tag the release.
