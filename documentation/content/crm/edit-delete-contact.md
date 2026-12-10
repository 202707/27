---
title: "Edit Contacts"
subtitle: "Update Prospect Details and Archive Stale Contacts"
order: 4
app: "crm"
category: "Contacts"
slug: "edit-delete-contact"
seo_title: "CRM: Updating Contact Details and Archiving Leads"
description: "Update contact details, manage lead scores and follow-up dates, or safely delete stale prospect profiles in BusinessKit CRM to keep contact lists clean."
keywords:
  - "edit crm contact"
  - "delete crm contact"
  - "archive sales leads"
  - "update contact profile"
faq:
  - q: "What happens when you delete a contact in BusinessKit CRM?"
    a: "BusinessKit soft-deletes the contact by setting archived = true, removing it from active directory views while preserving historical invoice and deal linkages."
  - q: "Can you change a contact's lead score or outreach status?"
    a: "Yes, you can update lead scores, outreach attempt counters, next follow-up dates, and next action notes at any time from the contact editor."
  - q: "Does editing a contact update active deals associated with that person?"
    a: "Yes, modifying a contact's name, email, or company updates the customer details displayed across all linked deals and proposal vouchers."
status: publish
collection: "Contacts"
updated: 2026-11-21
---

Maintaining an accurate CRM directory requires updating contact information as prospect roles evolve and removing defunct or duplicate leads. In BusinessKit, you can **edit contact coordinates, adjust qualification scores, schedule upcoming follow-up dates, or archive stale records**, ensuring sales representatives focus on active buyers.

Contacts are created initially via [add a contact](/docs/crm/add-contact).

## When to Update a Contact Profile

Update contact cards during ongoing sales cycles to keep team members aligned:
- **Role Progression**: When a contact earns a promotion or changes departments (e.g. from Manager to Procurement Director).
- **Outreach Progression**: Update the outreach status from `uncontacted` to `contacted`, `replied`, or `meeting_scheduled`.
- **Scheduled Follow-ups**: Enter a specific timestamp in **Next Follow-up At** to trigger calendar reminders.
- **Lead Score Adjustments**: Raise lead scores when prospects attend demos or request custom pricing quotes.

To locate contacts needing updates, use the search and filter tools in [browse the leads table](/docs/crm/browse-leads-table).

## Editing a Contact Profile

1. Open **CRM** > **Contacts**.
2. Locate the target contact in the directory table and click on their name.
3. In the contact details slide-over, click **Edit Contact**.
4. Update phone numbers, email addresses, or company details.
5. In the **Outreach & Pipeline** section, adjust the **Lead Score** (0–100) or update the **Next Action** field (such as `Send revised scope document`).
6. Append new categorization tags.
7. Click **Save Changes**.

```text
[Edit Contact: Samantha Reed]
  ├── Status: Contacted -> Meeting Scheduled
  ├── Next Action: Deliver customized enterprise pricing proposal
  ├── Next Follow-up: Oct 28, 2026 @ 10:00 AM
  └── Lead Score: Updated from 70 to 85 (High Intent)
```

BusinessKit invokes `update_contact`, committing updates to `crm_contacts` in your profile database.

## Archiving or Deleting a Contact

If a lead changes companies, proves unqualified, or requests removal:

1. Open the contact details slide-over.
2. Scroll to the bottom of the panel and click **Delete Contact** (or **Archive Contact**).
3. A confirmation modal prompts you to verify the deletion.
4. Click **Confirm Delete**.

BusinessKit flags the record as `archived = true`. The contact disappears from active leads tables and deal creation selectors, but historical records tied to [create a deal](/docs/crm/create-deal) and past billing vouchers remain intact for accounting integrity.

For a complete prospect management workflow, see [add a lead and open a deal](/docs/crm/add-lead-open-deal).

## Content / CMS HTML Export

```html
<p>Maintaining an accurate CRM directory requires updating contact information as prospect roles evolve and removing defunct or duplicate leads. In BusinessKit, you can <strong>edit contact coordinates, adjust qualification scores, schedule upcoming follow-up dates, or archive stale records</strong>, ensuring sales representatives focus on active buyers.</p>

<p>Contacts are created initially via <a href="/docs/crm/add-contact">add a contact</a>.</p>

<h2>When to Update a Contact Profile</h2>

<p>Update contact cards during ongoing sales cycles to keep team members aligned:</p>

<ul>
  <li><strong>Role Progression</strong>: When a contact earns a promotion or changes departments (e.g. from Manager to Procurement Director).</li>
  <li><strong>Outreach Progression</strong>: Update the outreach status from <code>uncontacted</code> to <code>contacted</code>, <code>replied</code>, or <code>meeting_scheduled</code>.</li>
  <li><strong>Scheduled Follow-ups</strong>: Enter a specific timestamp in <strong>Next Follow-up At</strong> to trigger calendar reminders.</li>
  <li><strong>Lead Score Adjustments</strong>: Raise lead scores when prospects attend demos or request custom pricing quotes.</li>
</ul>

<p>To locate contacts needing updates, use the search and filter tools in <a href="/docs/crm/browse-leads-table">browse the leads table</a>.</p>

<h2>Editing a Contact Profile</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open CRM &gt; Contacts</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>CRM</strong> &gt; <strong>Contacts</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Locate the target contact</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the target contact in the directory table and click on their name.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the contact details slide-over</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the contact details slide-over, click <strong>Edit Contact</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Update phone numbers</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Update phone numbers, email addresses, or company details.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. In the Outreach &amp; Pipeline section</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Outreach &amp; Pipeline</strong> section, adjust the <strong>Lead Score</strong> (0–100) or update the <strong>Next Action</strong> field (such as <code>Send revised scope document</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Append new categorization tags</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Append new categorization tags.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Click Save Changes</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Changes</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Edit Contact: Samantha Reed]
  ├── Status: Contacted -&gt; Meeting Scheduled
  ├── Next Action: Deliver customized enterprise pricing proposal
  ├── Next Follow-up: Oct 28, 2026 @ 10:00 AM
  └── Lead Score: Updated from 70 to 85 (High Intent)</code></pre>

<p>BusinessKit invokes <code>update_contact</code>, committing updates to <code>crm_contacts</code> in your profile database.</p>

<h2>Archiving or Deleting a Contact</h2>

<p>If a lead changes companies, proves unqualified, or requests removal:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the contact details slide-over</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the contact details slide-over.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Scroll to the bottom</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Scroll to the bottom of the panel and click <strong>Delete Contact</strong> (or <strong>Archive Contact</strong>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. A confirmation modal prompts you</div>
    <div data-type="step-content" class="tech-step__content">
      <p>A confirmation modal prompts you to verify the deletion.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Click Confirm Delete</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Confirm Delete</strong>.</p>
    </div>
  </div>
</div>

<p>BusinessKit flags the record as <code>archived = true</code>. The contact disappears from active leads tables and deal creation selectors, but historical records tied to <a href="/docs/crm/create-deal">create a deal</a> and past billing vouchers remain intact for accounting integrity.</p>

<p>For a complete prospect management workflow, see <a href="/docs/crm/add-lead-open-deal">add a lead and open a deal</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens when you delete a contact in BusinessKit CRM?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit soft-deletes the contact by setting archived = true, removing it from active directory views while preserving historical invoice and deal linkages.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you change a contact's lead score or outreach status?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can update lead scores, outreach attempt counters, next follow-up dates, and next action notes at any time from the contact editor.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does editing a contact update active deals associated with that person?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, modifying a contact's name, email, or company updates the customer details displayed across all linked deals and proposal vouchers.</p>
    </div>
  </div>
</div>
```
