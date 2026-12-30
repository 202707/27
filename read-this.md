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
