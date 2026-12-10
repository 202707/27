I'll read both Inbox Zero sites and compare them against this plan.

The feature list is solid. It matches what Inbox Zero's docs describe. The plan is not solid yet, because it copies Inbox Zero's features and drops the safety and correctness work from your earlier plan. I read 13 of about 20 doc pages. I skipped calendar integration, channels, booking links, deep clean and a few others.

Inbox Zero's docs say nothing about prompt injection, whether a rule can send on its own, or how Reply Zero detects threads. Matching them doesn't make the plan safe. Those parts have to be our own design.

**Fix before building**

1. **Merge the two plans.** This one skips the earlier plan's P0 work: the broken tools writing invalid states, the `screen_status` gate, a limited tool list for background runs, and contract tests. Do that first. Ask Claude Code which of it is already done.
2. **Build one rules engine, not two.** In Inbox Zero, Cold Email is just a rule with actions. This plan builds `inbox.cold_mode` settings in Phase 1 and the rules engine in Phase 2. Build the engine first, then make Cold Email and auto-archive presets on it.
3. **Give rule actions safety tiers.**
   - **Allowed:** label, archive, mark read, draft, notify, create a task.
   - **`send`:** only on `send_auto` agent mailboxes.
   - **`forward` and `webhook`:** fixed destinations only, with no AI-filled `{{ }}` text. Route webhooks through the Automation app.
   - **`delete`:** drop it. Every action skips held messages.
4. **Add a dry run.** Inbox Zero's Test and Test All run a rule against real mail without acting. The plan has History and Fix but no dry run. Preview first, then enable.
5. **Don't copy Cold Email's default "notify sender".** It auto-replies to forged senders and confirms your address is live. Also make "Not Cold" move the thread back to the inbox. Inbox Zero leaves it archived.
6. **Make unsubscribe safe.**
   - The one-click POST to an email-supplied URL needs https only, no private IPs, and a redirect limit.
   - Never run it for suspicious or blocked senders. Block them instead.
   - A `mailto:` unsubscribe counts as a send.
   - Archiving must propagate to Gmail/Outlook. Local-only archiving would leave the real inbox full.
   - `auto_archive` and `kept` have no home. `inbox_address_rules` only allows `allow` and `block`, so use `inbox_rules` rows.
7. **Voice and privacy.**
   - Feeding the last 5–8 sent emails into prompts can leak other clients' details into a draft. Build a cached style card instead.
   - `edited_draft_examples` has no storage. Use a capped JSON setting, not a new table.
   - Add Inbox Zero's sensitive-data setting (off, redact, block) before any LLM call.
   - Extract OTPs in Rust, never through the LLM.
8. **Schema.** `inbox_rule_executions` is justified as the per-message audit log. Keep it the only new table. Put conditions and learned patterns in JSON columns, not many columns. The plan writes settings to `crm_config`. Use `settings`, or check which one the code uses.
9. **Be honest about app-open limits.** Briefs, digests, nudges and scheduled send only run while the app is open. Briefs should catch up on open. Show them in-app only, not by email, since they carry CRM and invoice data.

Also add from Inbox Zero's docs:

- a draft confidence setting (all, standard, high);
- an "apply to threads" toggle;
- single-rule matching by default;
- needs-reply aging reminders, not only awaiting-side nudges;
- transparent link text in drafts.

**Reply to Claude Code**

```
1. Don't run all 5 phases. Order:
   0. Foundation from the first plan (fix tool CHECK violations, screen gate,
      limited tool list for background runs, contract tests). Report what's
      already done.
   1. Rules engine v2: static + AI conditions, multi-actions with safety
      tiers, dry-run Test, History, Fix, learned patterns.
   2. Presets on that engine: Cold Email blocker, auto-archive, and the
      Unsubscriber page.
   3. Reply Zero + voice/knowledge base.
   Stop there and use it before Phases 4-5 (digest, auto-file, analytics,
   briefs).
2. Yes, native first: BusinessKit Tasks, Media/R2, Bookings, Docs/Notes, CRM.
   External tools only through one generic `webhook` action routed via the
   Automation app. No Slack/Teams/Telegram/Todoist/Chrome tabs now, and no
   approvals through chat channels.
Also: no "notify sender" auto-reply, no permanent-delete action, and no
send/forward/webhook with AI-filled text.
```

Sources: [Inbox Zero](https://www.getinboxzero.com/), [AI assistant](https://docs.getinboxzero.com/essentials/email-ai-personal-assistant.md), [settings](https://docs.getinboxzero.com/essentials/assistant-settings.md), [Cold Email Blocker](https://docs.getinboxzero.com/essentials/cold-email-blocker.md), [Reply Zero](https://docs.getinboxzero.com/essentials/reply-zero.md), [security](https://docs.getinboxzero.com/essentials/security-and-data.md), [bulk unsubscribe](https://docs.getinboxzero.com/essentials/bulk-email-unsubscriber.md), [auto-file attachments](https://docs.getinboxzero.com/essentials/auto-file-attachments.md)

________________

This covers most of what I flagged, and the test names match the risks. It's Claude Code's own report and I haven't seen the code. Passing tests also don't prove the real mailbox behavior, because the archive sync test uses a mock server.

**What looks right**

- The hold guard covers every mutating tool, and the background agent has a tool allowlist enforced in Rust.
- Archive now propagates to the provider, not only locally.
- The unsubscribe URL check blocks HTTP, private addresses and long redirect chains.
- Rule validation blocks `delete`, `notify_sender` and `{{ }}` in `send`/`forward`/`webhook`.
- Dry run, History and Fix are in.
- There's a contract test that runs every tool against the real schema.
- The voice feature uses a cached style card, not raw sent mail.

**Not mentioned in the report, so ask Claude Code to confirm each:**

1. Tool results returned to the model (`get_thread`, search) are wrapped as untrusted, and any closing delimiter inside an email is escaped.
2. A `send` rule action only works on a `send_auto` agent mailbox. The `webhook` action's URL goes through the same safe-URL check, or through the Automation app.
3. Unsubscribe never runs for suspicious or blocked senders, and a `mailto:` unsubscribe counts toward `daily_send_cap`.
4. "Not Cold" moves the thread back to the inbox, not only removes the label. The cold check also skips anyone you've emailed before, not only CRM contacts.
5. OTP extraction runs in Rust and never goes through the LLM. Where `inbox_record_draft_edit` stores its data, and whether it added a table.
6. Triage and auto-draft have a daily LLM call cap and respect `inbox.jobs_enabled`.
7. `inbox.sensitive_data_mode` lives in `crm_config`. Confirm that's where the rest of the inbox settings live, so there aren't two config places.

**Test on a real account before Phase 4**

- Archive a thread in the app and check that Gmail or Outlook shows it archived.
- Unsubscribe from one real newsletter.
- Run Test All on real mail and confirm nothing changed.
- Turn on one rule with a label action only.
- Use it for a week. Then decide on digest, auto-file, analytics and briefs.

`INBOX_SPEC.md` and `INBOX_SCHEMA.sql` are now out of date. The code added `conditions_json`, `learned_patterns_json` and `inbox_rule_executions`. If you want, I can update both files to match, so later work doesn't build on the old schema.

_______

Good. All seven points are confirmed in code, and the report says three gaps were patched: the prior-outbound check, the unsubscribe checks, and the missing approval handler. This is still Claude Code's own report, and I haven't seen the code.

Ask Claude Code to check these:

1. **`to_addrs` matching for the prior-outbound check.** `to_addrs` is JSON text. If the check uses `LIKE '%addr%'`, `bob@x.com` also matches `rbob@x.com`. It should match exactly, for example with `json_each`.
2. **Raw fields in `get_thread`.** `from_addr`, `to_addrs` and the linked CRM contact fields are not wrapped. `to_addrs` can carry display names, and CRM contacts captured from inbound mail may hold text the sender wrote. Strip display names from `to_addrs`, and wrap any contact field that came from an email.
3. **Approval-time checks.** The `inbox_rule_proposal` handler re-checks `send_auto`. Confirm it also re-checks `outbound_policy`, the address rules and `daily_send_cap` when the approval is resolved, not only when it was proposed.
4. **The LLM cap counter.** `check_and_increment_inbox_daily_llm_cap` should be a single atomic update. A separate read, then write, can undercount when two jobs overlap.
5. **"Not Cold" state.** It sets `state='needs_reply'`. Confirm it does that only when the latest message is inbound, so a thread you already replied to isn't wrongly marked.

Housekeeping:

- **Settings location.** Settings live in `crm_config`, not the `settings` table my spec says. `INBOX_SPEC.md` and the header comment in my `INBOX_SCHEMA.sql` are wrong on that. The old comment on `provider.rs:6126` is also stale.
- **Schema sync.** I can update the spec to match the code. I'd need the `INBOX_SCHEMA.sql` from your repo, since I only have my older copy.

The tests are green, but the Gmail archive test uses a mock server. Before Phase 4, still do the real-account run: archive in the app and check Gmail, unsubscribe from one real newsletter, run Test All on real mail, and turn on one label-only rule. Then use it for a week.

______

These patches match what I asked for. The cap boundary test (true, true, false) and the `rbob@x.com` versus `bob@x.com` test are the right checks. The approval-time re-check also covers `outbound_policy`, the address rules and `daily_send_cap`, which was my main worry.

One remaining issue is the `<email>` match, which still uses `LIKE`. In `LIKE`, `_` matches any single character, and `_` is common in addresses. A rule for `john_smith@x.com` would also match `johnXsmith@x.com`. Ask Claude Code to parse the bare address out of each `to_addrs` value and compare it exactly, or to escape `%` and `_`. It's low risk, but the fix is small.

I haven't seen the code. The tests use a mock server for the Gmail archive path, and no run against a real account is reported yet. That's the next step: archive a thread and check Gmail, unsubscribe from one real newsletter, run Test All on real mail, and turn on one label-only rule. Use it for a week, then decide whether Phase 4 (digest, auto-file, analytics) is worth building.

To bring the spec up to date, paste the repo's `INBOX_SCHEMA.sql`. I'll update `INBOX_SPEC.md` and my schema copy to match the code: `crm_config` for settings, the new rule columns, `inbox_rule_executions`, and the safety tiers.

__________

I'll make your repo's schema the reference copy and bring the spec up to date.

The wildcard fix is right. Matching the bare address inside `<...>` with `instr` and `substr`, then comparing for exact equality, removes the `_` and `%` problem. The `john_smith` versus `johnXsmith` regression test is the right one.

`INBOX_SCHEMA.sql` is now your repo's schema. The DDL is unchanged, and I only edited comments. `INBOX_SPEC.md` is synced to match.

**Schema file comments changed:**

- The settings list is longer, and the note says the code is the source of truth.
- A note marks `agentmail` as reserved and unused. I told you to remove it earlier, but the repo still has it in the CHECK lists. Removing it needs a table rebuild, so I'd leave it. No code creates that value.
- The `inbox_rules` comment said "rules never send". That's now wrong. It lists the real action tiers: `send` only on `send_auto` agent mailboxes through an approval task, `webhook` via the safe-URL check, and `delete` and `notify_sender` rejected.
- The `inbox_rule_executions` comment says it deliberately has no foreign keys.

**Spec changes:**

- The data model section now has seven tables, the staff-attribution columns, and settings in `crm_config`.
- A new "Implementation status" section covers Phases 0–3, with what's built and what isn't.
- The check list has the settings item marked resolved and two new items.

**Two small things for Claude Code:**

- **Rule execution log:** `inbox_rule_executions` has no index on `thread_id` or `rule_id`, and dry-run rows are never pruned. This only matters once History gets slow.
- **Real-account run:** it's still not done. Archive a thread and check Gmail, unsubscribe from one real newsletter, run Test All on real mail, and turn on one label-only rule.

______

Both items look right, and the pruning rule is sensible: dry-run rows go after 7 days or beyond the newest 200, and live rows are untouched. I've added the two new indexes and the pruning note to my copies of the schema and spec, and marked check item 19 as resolved. The DDL still loads in SQLite.

The remaining work is manual and only you can do it, because it needs your real Gmail or Outlook account in the desktop app:

Archive: archive one thread and check it left the Inbox in Gmail or Outlook.
Unsubscribe: run it on one real newsletter and check the confirmation. If it only shows a link, finish it by hand.
Test All: run it on real threads. Then confirm no labels, states or drafts changed and that dry-run rows appear in History.
One rule: turn on one label-only rule for a few days. Leave auto-archive and the Cold Email preset off until you've seen how it behaves on your mail.

If any step behaves differently from what the app showed, paste the details here. After a week of normal use, decide whether Phase 4 (digest, auto-file, analytics) is worth building. Until then, the inbox is feature-complete enough to judge.

_______

Phases 4 and 5 are reported as built, and the tests pass. I haven't seen the code, and the Worker change has no test in the report. I've added three check items to the spec. Here they are, biggest risk first:

1. **Worker scheduled sends (the one to check first).** The Email Worker now sends scheduled messages. Until now every send went through Rust, which checks `agent_access`, `outbound_policy`, block rules and `daily_send_cap`. If the Worker only checks that the send time has arrived, scheduled sends skip those gates. Ask Claude Code to confirm the Worker applies the same gates. If it doesn't, limit the Worker to waking snoozed threads and leave sending to the app. Existing users also need to redeploy the Worker before it takes effect.
2. **`auto_file` runs with no approval.** It copies attachments from outside senders into the user's R2. Ask for four things:
   - a per-file size cap and a daily cap;
   - R2 keys built from sanitized filenames, so a name like `../../x` can't escape its folder;
   - a rule for executable file types;
   - a note in the UI that attachments are not malware-scanned.
3. **Meeting briefs and digest prompts.** CRM activities can contain text captured from email. Confirm that CRM contact, deal and activity fields are wrapped as untrusted in those prompts and pass through the sensitive-data gate. The email text was wrapped, but the report doesn't say the CRM text was.
4. **Meeting briefs are on demand.** They're triggered from a thread, with no calendar or booking trigger before a meeting. That's fine for now, but it isn't what Inbox Zero does. Decide whether you need the automatic version.

**Smaller points:**

- The analytics queries read the whole thread and message tables over 90 days. Watch them on a mailbox with a lot of mail.
- The real-account run is still not done. You moved to Phases 4 and 5 without it, so the mock-server archive test remains the only evidence that archiving works in Gmail.

You can paste items 1–3 to Claude Code as-is.

______

This round fixed real problems, and removing the Worker's sending was the right call. I haven't seen the code, so this is based on the report.

**What the fixes show**

- **Send gates were missing on three paths.** Only the SMTP path checked any gates. `ses`, `cf_email` and `provider` sent with no `outbound_policy`, block-rule or cap checks. My earlier "confirmed" findings only covered the approval path, so the main send route had a hole. A shared `enforce_outbound_send_gates` now covers every path, and also runs before a scheduled message moves to `sending`.
- **The meeting brief's CRM data was silently empty.** It queried columns that don't exist, and the earlier tests passed anyway because nothing asserted non-empty results. Other queries in the inbox code may fail the same way.
- **Human-scheduled drafts were being stranded.** The Worker moved them to `sending`, but only agent messages were flushed. That's fixed by removing the Worker's send.

**Ask Claude Code to check**

1. A normal human send click isn't blocked by the autonomous-agent rule. Only agent-authored sends should need `send_auto` or an approved task.
2. The 50-per-day cap shows a clear error and is editable. It applies to human sends too, and 50 is easy to hit.
3. Attachments in R2 are never served publicly or inline. They should use signed or app-fetched downloads with `Content-Disposition: attachment` and `nosniff`. A stored HTML or SVG attachment can run script if served inline.
4. Search the inbox code for swallowed query errors (`unwrap_or_default`, ignored `Result`). The silent CRM bug is the kind this finds. Add tests that assert non-empty results.
5. The auto-file cap counts files, not bytes. 50 files of 10 MiB is 500 MB a day, and `.zip` files are still allowed. A byte cap would close that.
6. The UI says scheduled sends happen only while the app is open.

I've updated my reference spec with the resolved items and checks 23–24.

**The real-account test is still not done.** It matters most now. The bug that just got fixed was on the paths that send real mail. For each provider you use (SES, Cloudflare, SMTP, Gmail):

- Send one test email.
- Add an outbound block rule for a test address and confirm the send is refused.
- Set the cap to 1 and confirm the second send is refused.

Then run the archive and unsubscribe checks from before.

_______

Part of this is already how it works, and part I'd push back on.

**Already true:** you don't need R2 for most attachments. Gmail and Outlook attachments stay at the provider (`storage='provider'`) and are fetched on demand. R2 is only used for hosted-mailbox mail, because the raw `.eml` expires after 30 days, and for explicit Auto-File actions. The latest change also stops background sync from copying Promotions, Social and Forums attachments.

**Where I disagree:** attachments are not public. A Gmail attachment has no public URL, only an OAuth-protected id. What looks public are links inside the email body, such as Google Drive or Dropbox links, and those already work as normal links. The attachments themselves are usually invoices, contracts, IDs and quotes.

A public R2 URL means anyone who gets the link can open the file. It can be forwarded, logged by browsers or proxies, or leaked in a screenshot, and it never expires. Your own reasoning for rejecting Webflow Assets was that its files are public by URL. The same applies to a public R2 bucket. Serving HTML or SVG attachments from a public origin can also run script there, and if that origin is on your brand domain it shares cookies with your site.

If the goal is easy links, there's a middle path. Keep the bucket private and add a **Copy share link** action that creates a signed R2 URL. R2 downloads cost nothing, so this adds no cost. Set an expiry (for example 7 days, user-adjustable), and have the signed URL force a download. Anything the user deliberately publishes through the Media library can stay public, because that's an explicit choice.

Paste this to Claude Code:

```
Keep attachments private in R2 (as just built). Do not add a public bucket
URL. Provider attachments stay at Gmail/Outlook, fetched on demand.
Add a "Copy share link" action on an attachment that returns a signed R2 GET
URL (default 7 days, max 30, Content-Disposition: attachment). Show the expiry
in the UI. Anything published via the Media library may stay public.
```

**One more thing from the report:** the MCP server in that session exposed only 9 `inbox_tool_*` tools, while the app picker now shows 23. Probably the session was running an older build. After you rebuild, confirm `businesskit-agent` and the `--mcp` server list all 23, so both transports match.

The real-account test (archive, unsubscribe, Test All, one send per provider with a block rule and the cap) is still open, and only you can do it.
