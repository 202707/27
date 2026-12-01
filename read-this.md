Update SOCIAL-AGENT-spec.md with these changes. Edit the spec only, no code yet.

## A. Scheduling: use Zernio's server-side scheduler

- On approve with mode `schedule`: send the post to Zernio immediately with `scheduledFor` + `timezone` (the account's `default_timezone`). Store `external_post_id`, set `status='scheduled'`. Zernio publishes it even when the app is closed.
- On approve with mode `queue`: use Zernio's native queue slots (verify the `/v1/queue` endpoints and the `queueId` field). Mirror the slots in `social_queue` for the UI only.
- Remove the local "Due scheduled/queued post flush" job. The only exception is Composio Instagram (no server-side scheduling). Keep a local flush for that path only, and label it in the UI: "Publishes only while BusinessKit is open".
- Past-time guard: Zernio publishes immediately if `scheduledFor` is in the past. If an approved draft's proposed time has passed, ask the user "Publish now or pick a new time?" before calling Zernio. Never send a past time silently.
- Reddit: mark it unavailable (Zernio is currently blocked by Reddit). Remove it from repurpose targets and the platform picker. Keep it in the char-limit table.
- Update section 5, section 6 and P2 to match.

## B. One approval item per action (no double queue)

- A post draft (`social_posts.approval_status='pending'`) IS the approval item. A reply draft (`social_messages.agent_draft` + `approval_status='pending'`) IS the approval item.
- Delete `social_tool_propose_publish` and `social_tool_propose_reply_send`. Approve/reject happens on the draft row via `social_approve_post_draft` / `social_approve_reply_draft`.
- `agent_tasks` is used only for non-draft actions: `social_create_crm_lead`, and later `social_create_automation`.
- Replace the four `propose_*` tools with one `social_tool_propose_action(type, source_id, payload)`, types `crm_lead` | `automation`.
- Fix the badge count: pending post drafts + pending reply drafts + pending agent_tasks. No overlap.

## C. Character counting

- Never use `content.len()`, because it counts bytes (Hindi = 3 per char, emoji = 4).
- Count Unicode graphemes (`unicode-segmentation` crate in Rust, `Intl.Segmenter` in TS).
- X/Twitter: weighted count (every URL = 23, emoji = 2). Use twitter-text rules or an equivalent.
- Add a contract test with Hindi + emoji + URL samples in both Rust and TS.

## D. Correct table names (verified by me)

- Content lives in `cms` and `content`. Replace every `cms_content`, `cms_tables` and `posts` reference.
- `agent_kb` no longer exists. Remove every reference. Brand context = `brand_foundation` only.
- Repurpose sources: `content`, `shop_items` (shop), `products` (digital store), `social_posts`. `source_type` enum becomes `content | shop_item | product | post | brief`.
- `agent_tasks.agent_id` is an FK to `agents.id`. Do NOT insert `agent_id='social'` or `'social_triage'`. Check how CRM and Inbox insert agent_tasks rows (a seeded system agent row, or NULL) and copy that pattern exactly. Add this to section 12.
- Add to section 12: confirm `agent_tasks` has `task_type`, `source_id`, `idempotency_key`. If not, check how CRM/Inbox store them before proposing any column.

## E. Double-publish guard

- `publish_social_post_by_id` must claim the row first:
  `UPDATE social_posts SET status='publishing' WHERE id=?1 AND profile_id=?2 AND status IN ('draft','scheduled') AND external_post_id IS NULL`
  Proceed only if exactly 1 row changed, otherwise return "already publishing".
- Also send `idempotency_key` to Zernio if its API accepts one (verify).

## F. CRM linking

- Auto-link `crm_contact_id` only on an exact match of normalized phone, email or platform handle.
- A name match never auto-links. It becomes a `crm_lead` proposal via `social_tool_propose_action`, and only when exactly one contact matches.

## G. Instagram media

- Repurpose attaches media in this order: the content's featured image → the product image (`shop_items` / `products`) → none.
- If there's no media for Instagram (or Snapchat), skip that account and return the reason ("Instagram needs an image"). Never create a draft that will fail at publish.

## H. Scope cuts

- Competitors (all tools, `/competitors`, UI) → P3. There is no data source until scraping exists.
- Composio publishing beyond Instagram → later. P1 = Zernio only.
- `social_tool_manage_queue_slot` and automation proposals → P2.
- New P1 = SQL fixes + read tools + `create_post_draft` / `repurpose` / `save_reply_draft` + `/post`, `/repurpose`, `/social-inbox`, `/social` + Review Queue UI + inbox AI draft banner. Everything else moves to P2.

## I. Minor

- Reject post draft: always `approval_status='rejected', hidden=1` plus the 14-day cooldown. Never delete.
- Approved replies: keep `replied_by='agent'` for authorship, and store the approving user in `updated_by` (or the existing approver column). Check in code.
- Settings: check which key/value store Inbox uses for its agent settings and use the same one for `social.*` keys. Don't split agent settings across two stores.
- AI Strategy Brief: rank posts by saves + shares where the platform returns them. Fall back to engagement_rate only when those are missing.

After editing, list every section you changed in one short list.

also our main connection is composio, Zernio is 2nd but using both
