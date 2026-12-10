---
title: "Profile Roles"
subtitle: "Understand Profile Ownership and Member Access Rules"
order: 3
app: "settings-account"
category: "Profiles & Organizations"
slug: "who-can-open-profile"
seo_title: "Settings: Profile Permissions and Team Member Roles"
description: "Understand profile ownership rules, organization membership privileges, and security access controls that determine who can open a profile in BusinessKit."
keywords:
  - "who can open profile"
  - "profile access control"
  - "organization member permissions"
  - "multi user profile security"
faq:
  - q: "Who is granted automatic access to open a business profile?"
    a: "The user who created the profile and all verified members of the parent organization that owns the profile can access the workspace."
  - q: "What happens if a user attempts to switch to an unauthorized profile?"
    a: "BusinessKit's security guard blocks the database connection, purges cached session identifiers, and displays an Access Denied security alert."
  - q: "Can an external invited member access all profiles in an organization?"
    a: "Organization owners can grant organization-wide membership or restrict invitations to specific individual business profiles."
status: publish
collection: "Profile & Team"
updated: 2026-11-21
---

Protecting sensitive financial ledgers, customer credit balances, and operational inventory requires strict access control boundaries. In BusinessKit, access security **verifies user identity and organization ownership against the Central database before establishing any local database session**, preventing unauthorized profile access.

Profiles are organized under parent companies in [organizations, plans and profile allocation](/docs/settings-account/organizations-plans-profile-allocation).

## Access Evaluation Rules

Whenever a user launches BusinessKit or executes [switch profiles and organizations](/docs/settings-account/switch-profiles-organizations), the native backend enforces a three-tier access validation check:

```text
[User Request: Open Profile]
  │
  ├── 1. Check Profile Creator: Is user_id == profile.user_id?
  │      └── YES ──> ACCESS GRANTED
  │
  ├── 2. Check Org Ownership: Is user the owner of parent organization?
  │      └── YES ──> ACCESS GRANTED
  │
  ├── 3. Check Team Invitations: Does an accepted invitation exist for this profile?
  │      └── YES ──> ACCESS GRANTED
  │
  └── ALL CHECKS FAILED ──> ACCESS DENIED (Purge cached profile ID from disk)
```

| Access Level | Who Has It | Capabilities |
| :--- | :--- | :--- |
| **Organization Owner** | Creator of parent company account | Unrestricted access across all organization profiles, billing plans, and licenses |
| **Profile Creator** | Staff member who initialized the profile | Full administrative control over the specific business profile workspace |
| **Invited Team Member** | Staff added via verified invitation | Access to assigned profile modules according to role permissions |
| **Unauthenticated / External** | Anyone outside the organization | Blocked completely; zero database query privileges |

Database isolation mechanisms are detailed under [how your data is stored](/docs/settings-account/how-data-is-stored).

## Access Verification Flow

1. **Authentication Verification**: The app confirms an active WorkOS session or verified offline credential cache.
2. **Organization Resolution**: BusinessKit determines the user's primary organization and any secondary organizations where membership was granted.
3. **Database Guard Check**: The Rust runtime checks `users.id` against `profiles.user_id` and verified team memberships.
4. **Session Key Validation**: If authorized, BusinessKit retrieves the profile's dedicated database URL and authentication token from the OS encrypted keychain.

If access checks fail due to revoked credentials or altered organization roles, BusinessKit triggers an automatic session purge described in [what happens when you sign out](/docs/settings-account/what-happens-when-you-sign-out).

## Content / CMS HTML Export

```html
<p>Protecting sensitive financial ledgers, customer credit balances, and operational inventory requires strict access control boundaries. In BusinessKit, access security <strong>verifies user identity and organization ownership against the Central database before establishing any local database session</strong>, preventing unauthorized profile access.</p>

<p>Profiles are organized under parent companies in <a href="/docs/settings-account/organizations-plans-profile-allocation">organizations, plans and profile allocation</a>.</p>

<h2>Access Evaluation Rules</h2>

<p>Whenever a user launches BusinessKit or executes <a href="/docs/settings-account/switch-profiles-organizations">switch profiles and organizations</a>, the native backend enforces a three-tier access validation check:</p>

<pre><code class="language-plaintext">[User Request: Open Profile]
  │
  ├── 1. Check Profile Creator: Is user_id == profile.user_id?
  │      └── YES ──&gt; ACCESS GRANTED
  │
  ├── 2. Check Org Ownership: Is user the owner of parent organization?
  │      └── YES ──&gt; ACCESS GRANTED
  │
  ├── 3. Check Team Invitations: Does an accepted invitation exist for this profile?
  │      └── YES ──&gt; ACCESS GRANTED
  │
  └── ALL CHECKS FAILED ──&gt; ACCESS DENIED (Purge cached profile ID from disk)</code></pre>

<table>
  <thead>
    <tr>
      <th>Access Level</th>
      <th>Who Has It</th>
      <th>Capabilities</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Organization Owner</strong></td>
      <td>Creator of parent company account</td>
      <td>Unrestricted access across all organization profiles, billing plans, and licenses</td>
    </tr>
    <tr>
      <td><strong>Profile Creator</strong></td>
      <td>Staff member who initialized the profile</td>
      <td>Full administrative control over the specific business profile workspace</td>
    </tr>
    <tr>
      <td><strong>Invited Team Member</strong></td>
      <td>Staff added via verified invitation</td>
      <td>Access to assigned profile modules according to role permissions</td>
    </tr>
    <tr>
      <td><strong>Unauthenticated / External</strong></td>
      <td>Anyone outside the organization</td>
      <td>Blocked completely; zero database query privileges</td>
    </tr>
  </tbody>
</table>

<p>Database isolation mechanisms are detailed under <a href="/docs/settings-account/how-data-is-stored">how your data is stored</a>.</p>

<h2>Access Verification Flow</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Authentication Verification</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Authentication Verification</strong>: The app confirms an active WorkOS session or verified offline credential cache.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Organization Resolution</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Organization Resolution</strong>: BusinessKit determines the user's primary organization and any secondary organizations where membership was granted.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Database Guard Check</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Database Guard Check</strong>: The Rust runtime checks <code>users.id</code> against <code>profiles.user_id</code> and verified team memberships.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Session Key Validation</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Session Key Validation</strong>: If authorized, BusinessKit retrieves the profile's dedicated database URL and authentication token from the OS encrypted keychain.</p>
    </div>
  </div>
</div>

<p>If access checks fail due to revoked credentials or altered organization roles, BusinessKit triggers an automatic session purge described in <a href="/docs/settings-account/what-happens-when-you-sign-out">what happens when you sign out</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Who is granted automatic access to open a business profile?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The user who created the profile and all verified members of the parent organization that owns the profile can access the workspace.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens if a user attempts to switch to an unauthorized profile?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit's security guard blocks the database connection, purges cached session identifiers, and displays an Access Denied security alert.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can an external invited member access all profiles in an organization?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Organization owners can grant organization-wide membership or restrict invitations to specific individual business profiles.</p>
    </div>
  </div>
</div>
```
