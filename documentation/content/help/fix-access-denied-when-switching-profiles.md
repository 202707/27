---
title: "Fix Access Denied"
subtitle: "Resolving Profile Permission and Membership Errors"
seo_title: "Help: Fixing Access Denied When Switching Profiles"
slug: fix-access-denied-when-switching-profiles
description: "Resolve Access Denied errors when switching profiles in BusinessKit. Learn how to verify team invitations, organization ownership, and cached role tokens."
app: help
collection: "Troubleshooting"
type: recipe
order: 2
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/commands/organization.rs
  - src-tauri/src/rbac.rs
related:
  - settings-account/who-can-open-profile
  - settings-account/switch-profiles-organizations
  - help/fix-sign-in-problems
  - help/glossary-profile-organization-central-db-database
faq:
  - q: "Why do I see Access Denied when switching to a profile created by a teammate?"
  - a: "You must be added as an accepted team member in the organization that owns that profile. Pending invitations or mismatched email addresses cause access rejection."
  - q: "Does an organization owner ever get Access Denied on their own profiles?"
  - a: "No. Organization owners possess automatic bypass permissions for every profile under their organization. If an owner sees this error, cached tokens require a refresh."
  - q: "How do I clear a stale profile permission error without restarting?"
  - a: "Switch to another profile you own, or sign out and sign back in to force BusinessKit to query the central database for updated team permissions."
---

**An Access Denied error occurs when your active user account lacks verified ownership or accepted team membership for the selected profile.** BusinessKit evaluates user authorization at the central database level before loading any profile database credentials into memory. Verifying invitation acceptance or refreshing cached tokens resolves the block.

## How Access Checks Work

Before opening any profile, BusinessKit runs `verify_profile_access` against the central database:

1. **Direct Profile Ownership**: If `profile.user_id` matches your authenticated user ID, access is granted.
2. **Organization Ownership**: If `organization.owner_user_id` matches your user ID, access is granted across all organizational profiles.
3. **Accepted Team Membership**: If you are an invited collaborator, your record in the `team_members` table must carry `status = 'accepted'` for that organization or profile.

If none of these conditions are met, the app stops execution with:

```text
Access denied: You do not have permission to access profile '{profile_id}'.
```

## Step 1: Confirm Your Invitation Status

If you were invited to a teammate's profile or organization:

1. Have the organization owner open **Settings & Account** > **Profiles & Organizations**.
2. Verify that your exact email address was invited.
3. Check whether the invitation status shows **Accepted** or **Pending**.
4. If still pending, accept the invitation link sent to your email, or have the owner reinvite your account.

Review [Who Can Open a Profile](/docs/settings-account/who-can-open-profile) for membership models.

## Step 2: Refresh Stale In-Memory Permissions

If your role was recently added or updated while the app was running:

1. Click on the profile dropdown in the top navigation bar.
2. Switch to your default personal profile.
3. Navigate back to the target profile to force a fresh permission query against the central database.
4. If the error persists, click **Sign Out** from the user avatar menu, then sign back in. Signing out clears all cached credentials. See [What Happens When You Sign Out](/docs/settings-account/what-happens-when-you-sign-out).

## Step 3: Verify Profile Allocation to Your Organization

If your organization owns multiple profiles under a tiered plan:

1. Have an organization administrator open [Organizations, Plans and Profile Allocation](/docs/settings-account/organizations-plans-profile-allocation).
2. Confirm that the target profile is actively assigned to an organization seat.
3. Unallocated or unassigned profiles cannot be accessed by team members until linked to an active organization plan.

## Related Documentation

- [Who Can Open a Profile](/docs/settings-account/who-can-open-profile): Ownership criteria, team membership, and permission boundaries.
- [Switch Profiles and Organizations](/docs/settings-account/switch-profiles-organizations): How to transition between authorized workspaces.
- [Organizations, Plans and Profile Allocation](/docs/settings-account/organizations-plans-profile-allocation): Managing profile seats under plans.
- [Fix Sign-In Problems](/docs/help/fix-sign-in-problems): Troubleshooting session tokens and credentials.

```html
<p class="lead">Resolve permissions errors when moving between venture workspaces by verifying organization role membership and refreshing cached session credentials.</p>
```
