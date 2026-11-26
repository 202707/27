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

```html
<p class="lead">Update phone numbers, change company designations, and archive stale contacts without breaking historical transaction linkages.</p>
```
