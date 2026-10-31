---
title: "Create Your First Profile"
subtitle: "Set up your business workspace"
seo_title: "How to Create Your First Business Profile in BusinessKit"
slug: create-first-profile
description: "Set up your initial business profile during onboarding, specify your project name and unique slug, and prepare your workspace for database connection."
app: get-started
collection: Your Account
type: how-to
order: 5
created: 2026-10-23
updated: 2026-10-23
status: draft
verified_from:
  - src/routes/onboarding/index.tsx
  - src-tauri/src/commands/profile.rs
  - src/components/app/AppSidebar.tsx
related:
  - get-started/what-is-businesskit
  - get-started/sign-in-sign-out
  - get-started/set-up-database-first-time
  - settings-account/switch-profiles-organizations
faq:
  - q: "What is the difference between a project name and a slug?"
    a: "The project name is the human-readable display title, such as Downtown Cafe. The slug is the lowercase identifier used in links and records, such as downtown-cafe."
  - q: "Can I create more profiles later?"
    a: "Yes. Once inside the dashboard, open the profile switcher in the sidebar to add additional profiles, subject to your plan limits."
---

Create your first business profile to establish a workspace for your products, contacts, invoices, and accounting records.

## Requirements

- A completed sign-in session with your account
- No existing profiles associated with your organization, or intent to create a new profile

## Create a Profile

When you sign in for the first time without an active profile, BusinessKit directs you to the onboarding wizard.

1. On the onboarding screen, locate the **Create your first profile** card.
2. Enter your company or project name in the **Project Name** field.
3. Review the generated value in the **Username / Slug** field. BusinessKit automatically formats your project name into lowercase alphanumeric characters separated by hyphens.
4. If needed, customize the slug. Each slug within an organization must remain unique.
5. Select **Continue**.

If another profile already claimed the selected slug, the interface displays **Username Taken**. Choose another slug and select **Continue** again.

## Check It Worked

Upon saving your profile details, BusinessKit advances to step 2 of the setup flow: connecting your Turso database credentials. The created profile becomes the active profile in the application context.

## Next

- [Set Up Your Database for the First Time](/docs/get-started/set-up-database-first-time): Enter your Turso credentials and provision database tables.
- [Switch Profiles and Organizations](/docs/settings-account/switch-profiles-organizations): Learn how to navigate between multiple business profiles.
