---
title: "Create First Profile"
subtitle: "Set up your business workspace"
seo_title: "Get Started: How to Create Your First Business Profile in BusinessKit"
slug: create-first-profile
description: "Set up your initial business profile during onboarding, specify your project name and unique slug, and prepare your workspace for database connection."
app: get-started
collection: Your Account
type: how-to
order: 5
created: 2026-10-23
updated: 2026-11-20
status: published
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
  - q: "Can I rename the slug after creation?"
    a: "You can change the profile display title anytime in Settings. Slugs are permanent identifiers tied to public URLs and published links to prevent breaking bookmarks."
---

Create your first business profile to establish a workspace for your products, contacts, invoices, and accounting records.

> **Note:** Every profile corresponds to a discrete business venture. Your organization plan determines the number of active profiles you can host, and each profile maintains its own completely isolated Turso Cloud database.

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

## Content / CMS HTML Export

```html
<p>Create your first business profile to establish a workspace for your products, contacts, invoices, and accounting records with a dedicated, isolated database.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Profile Identity &amp; Plan Limits:</strong> Every profile corresponds to a discrete business venture. Your organization plan determines the number of active profiles you can host, and each profile maintains its own completely isolated Turso Cloud database.</p>
  </div>
</div>

<h2>Creating Your First Business Profile</h2>
<p>Follow the guided onboarding sequence to register your business workspace:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 1: Open the Onboarding Wizard</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Upon initial sign-in, BusinessKit automatically navigates to the <code>/onboarding</code> screen displaying the <strong>Create your first profile</strong> card.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 2: Enter Project Name</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Type your business or venture title (e.g., <em>BusinessKit India</em> or <em>Apex Retail</em>) into the <strong>Project Name</strong> input field.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 3: Review &amp; Customize Slug</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit automatically derives a URL-safe slug from your name using lowercase letters, numbers, and hyphens (e.g. <code>businesskit-india</code>). Customize the slug if desired; each slug must be unique within your organization.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 4: Save &amp; Advance to Database Setup</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Continue</strong>. BusinessKit registers the profile row in Central DB and immediately advances to step 2: connecting your Turso database credentials.</p>
    </div>
  </div>
</div>

<h2>Profile Configuration Checklist</h2>
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Organization owner permissions or valid team invite accepted</p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Human-readable display name entered in Project Name</p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Unique alphanumeric slug confirmed without collision</p></div></li>
  <li data-type="taskItem" data-checked="false"><label><input type="checkbox" /></label><div><p>Connect dedicated Turso Cloud database credentials</p></div></li>
</ul>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="true">
    <div data-type="accordion-title" class="tech-accordion__summary">What is the difference between a project name and a slug?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The project name is the human-readable display title shown in the app header and switcher (e.g. <em>Downtown Cafe</em>). The slug is the lowercase identifier used in links and API records (e.g. <code>downtown-cafe</code>).</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I create more profiles later?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Once inside the dashboard, open the profile switcher in the sidebar to add additional profiles, subject to your organization plan limits.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I rename the slug after creation?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>You can change the profile display title anytime in Settings. Slugs are permanent identifiers tied to public URLs and published links to prevent breaking bookmarks.</p>
    </div>
  </div>
</div>
```
