---
title: "Sign-Out Behavior"
subtitle: "Session Cleanup and Credential Purging Explained"
seo_title: "Settings: Security and Session Cleanup Upon Signing Out"
slug: what-happens-when-you-sign-out
description: "Signing out of BusinessKit clears memory, purges encrypted tokens from disk, and resets connections while keeping database records safe. See what happens."
app: settings-account
collection: "Storage & System"
type: concept
order: 6
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/commands/auth.rs
  - src-tauri/src/commands/organization.rs
related:
  - settings-account/how-data-is-stored
  - settings-account/how-database-setup-updates-work
  - settings-account/switch-profiles-organizations
  - get-started/sign-in-sign-out
faq:
  - q: "Does signing out delete any of my business transactions or invoices?"
  - a: "No. Your business records remain securely saved in your remote profile database. Signing out only purges local session tokens and cached credentials from your device."
  - q: "Can someone open my profile after I sign out without entering credentials?"
  - a: "No. Signing out deletes all encrypted profile tokens from local storage, requiring a fresh login and organization access check before opening any workspace."
  - q: "What happens to active background processes or terminal sessions when signing out?"
  - a: "BusinessKit drops active database connection pools, terminates local pseudo-terminal sessions, and resets application memory immediately."
---

**Signing out of BusinessKit purges all session tokens, disconnects database pools, and wipes local cache files without altering your remote business data.** Your invoices, inventory, customer lists, and bookkeeping entries remain safe in cloud storage. To reopen your workspaces on that device, you must authenticate again with your user credentials.

## Step-by-Step Cleanup Sequence

When you click **Sign Out** in the desktop or mobile interface, the Rust backend executes an immediate multi-step sanitization sequence:

```
[User Clicks Sign Out]
          │
          ▼
┌────────────────────────────────────────────────────────┐
│ 1. Purge Local Disk Fallbacks                          │
│    - Remove workos_session.dat                         │
│    - Delete userdb_*.dat files                         │
│    - Delete profile_id.txt, org_id.txt, user_id.txt    │
│    - Delete cached license_cache.json                  │
└─────────────────────────┬──────────────────────────────┘
                          │
                          ▼
┌────────────────────────────────────────────────────────┐
│ 2. Reset In-Memory RAM State                           │
│    - Close active UserDB connection pool               │
│    - Clear ready_profiles hashmap                      │
│    - Reset active_profile_id & auth_session to None    │
│    - Reset license state to inactive                   │
└─────────────────────────┬──────────────────────────────┘
                          │
                          ▼
┌────────────────────────────────────────────────────────┐
│ 3. Return to Clean Sign-In Screen                      │
└────────────────────────────────────────────────────────┘
```

## What Gets Cleared

The following items are completely purged from your device:

| Storage Location | Resource Cleared | Why It Is Cleared |
| --- | --- | --- |
| **Local Disk** | `workos_session.dat` | Prevents unauthorized session resumption on shared hardware |
| **Local Disk** | `userdb_{profile_id}.dat` | Removes encrypted profile database connection tokens from disk |
| **Local Disk** | `license_cache.json` | Clears offline license grace validation records |
| **RAM** | `state.user_db` | Drops active HTTP database connection handles |
| **RAM** | `state.ready_profiles` | Flushes pre-authenticated profile handles from memory |
| **RAM** | `state.active_profile_id` | Ensures no subsequent command can target a profile without re-authenticating |

## What Stays Intact

Signing out does not alter or erase your operational business records:

- **Central Database**: Your user record, organizations, team role assignments, and subscription plans stay safely registered.
- **Profile Databases**: All invoices, payments, inventory batches, journal entries, CRM contacts, and social posts remain untouched in your dedicated databases.
- **Team Access**: Other team members currently logged in can continue creating orders and recording transactions without interruption.

Review [How Your Data Is Stored](/docs/settings-account/how-data-is-stored) for an architectural breakdown of central versus profile data isolation.

## Signing Back In

When you sign in again:

1. You authenticate via your email credentials or single sign-on provider.
2. BusinessKit retrieves your organization memberships and profile registries from the central database.
3. The app verifies your permissions before reconnecting to your profile database. See [Who Can Open a Profile](/docs/settings-account/who-can-open-profile).

## Related Documentation

- [Sign In and Sign Out](/docs/get-started/sign-in-sign-out): Desktop and mobile authentication procedures.
- [How Your Data Is Stored](/docs/settings-account/how-data-is-stored): Architecture of profile databases and central databases.
- [Who Can Open a Profile](/docs/settings-account/who-can-open-profile): Ownership and membership rules required to open a profile.
- [Switch Profiles and Organizations](/docs/settings-account/switch-profiles-organizations): Moving between authorized business workspaces.

```html
<p class="lead">Examine session token invalidation, local encryption lock behavior, and cached asset cleanup when logging out of a shared workstation.</p>
```
