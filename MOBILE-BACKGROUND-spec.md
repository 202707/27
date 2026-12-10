# Local automations + mobile background

Goal: users without a Cloudflare Worker can run automations locally, in the background where the OS allows it. Mobile background runs are best effort, never a promised schedule.

Already built (per last report): `local_runner.rs`, local fallback in `automations.rs`, multi-profile 60s ticker in `bots.rs`. Check it and fix it; do not rebuild it.

Do one phase at a time. Stop after each and report.

## Phase 1: make the local runner safe

First report, from the code:
- What `delay` does when the wait is longer than 30s.
- How a due slot is claimed, and whether a UNIQUE constraint or compare-and-set backs it.
- Whether `resolve_all_user_profile_dbs` checks `verify_profile_access` for each profile.
- Whether CRM, Inbox and Social background jobs and the Cloud Worker can double-run the same work.

Then fix:
- `delay` never shortens. Save state and resume at the due time.
- Two devices on one slot or one resume run it once.
- A run killed mid-way never re-sends. Stale `running` runs expire; unsent or uncertain sends go to approval.
- Triggers that cannot fire without a Worker (such as webhooks) are blocked from local activation, with a clear message.
- UI shows "Runs only while the app is open" on local automations.

## Phase 2: catch-up (all platforms)

- One tick after `setup_app` connects, and on foreground resume. First report why `lib.rs` skips the boot tick.
- Boot, resume and interval ticks never overlap, and never block the UI.
- Several missed slots of one routine run once.
- A send or post more than 2 hours late goes to approval.
- Desktop: report whether closing the window stops the ticker. Propose a fix, don't build it yet.

## Phase 3: Android WorkManager

- Unique periodic work, 15 min minimum, network required.
- One JNI entry point that works with the app process dead: data dir from Kotlin, own runtime, no `AppHandle`.
- Same claim and access checks as above. `sign_out()` cancels the work.
- Hard time budget; stop cleanly between jobs.
- No Foreground Service.
- Update the UI label for Android once this works.

## Phase 4: iOS (only after Phase 3 works on real phones)

- `BGAppRefreshTask`, same entry point and rules, with an expiration handler.
- No silent push, audio or location keepalive.

## Verification (each phase)

- `cargo check`, `tsc`, `cargo test`.
- Run against a real Turso test DB, not only SQLite, and print the rows.
- Phase 1: two concurrent runners on one slot, a long delay, an `ai` step, an event trigger, no-Worker activation, a kill mid-send.
- Phase 3: screen off, Doze, app swiped away, and a Xiaomi, Oppo or Vivo phone.
