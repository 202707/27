---
title: "Add a Contact"
subtitle: "Create New Sales Leads and Client Records"
order: 3
app: "crm"
category: "Contacts"
slug: "add-contact"
seo_title: "CRM: Adding Leads, Customers, and Company Contacts"
description: "Create new sales leads and customer contacts in BusinessKit CRM with phone numbers, emails, social links, lead scores, and custom tags for sales outreach."
keywords:
  - "add crm contact"
  - "create sales lead"
  - "new prospect entry"
  - "customer contact profile"
faq:
  - q: "What contact fields are required when adding a new lead?"
    a: "Only the First Name field is strictly required; all other details like email, phone, company, and social links can be added during subsequent conversations."
  - q: "Can you tag contacts for targeted campaign segmentation?"
    a: "Yes, you can add custom tags like wholesale, enterprise, vip, or cold-lead to organize and filter your contact database."
  - q: "Can you log social media handles like LinkedIn or Twitter on a contact?"
    a: "Yes, BusinessKit includes fields for platform names, profile URLs, and platform usernames to support omnichannel social outreach."
status: publish
collection: "Contacts"
updated: 2026-11-21
---

Creating contact records allows sales reps and account managers to maintain organized communication histories with prospective buyers. In BusinessKit, adding a contact **captures verified contact coordinates, company affiliations, lead scores, and outreach notes in a centralized profile**, keeping your sales team aligned.

Access the contact creation panel after navigating via [open the CRM](/docs/crm/open-crm).

## Contact Profile Fields

Contact records stored in `crm_contacts` capture comprehensive prospect details:

| Field | Purpose | Example |
| :--- | :--- | :--- |
| **First & Last Name** | Legal name of the contact | Samantha Reed |
| **Email & Phone** | Direct communication channels | `sreed@apexcorp.com` / `+1 555-0192` |
| **Company & Job Title** | Organization and decision-making role | Apex Corp / VP of Procurement |
| **Platform & Social URL** | Professional social profile | LinkedIn (`linkedin.com/in/sreed`) |
| **Lead Score** | Prioritization rating (0 to 100) | `85` (High-intent buyer) |
| **Tags** | Flexible categorical labels | `Enterprise`, `SaaS`, `Decision-Maker` |
| **Notes** | Initial discovery context or pain points | "Looking to replace legacy POS by Q4" |

## Adding a Contact Step-by-Step

1. Open **CRM** > **Contacts** from the left navigation bar.
2. Click **+ Add Contact** in the upper toolbar to display the contact drawer.
3. Enter the prospect's **First Name** (required) and optional **Last Name**.
4. Input their direct business **Email** and primary **Phone Number**.
5. Enter their **Company** name and executive **Job Title**.
6. In the **Social & Web** section, enter their website URL and select their primary social platform (such as `LinkedIn`, `Twitter`, or `Instagram`).
7. Enter relevant categorization **Tags** separated by commas.
8. In the **Notes** field, document any specific pain points or project timelines discussed.
9. Click **Save Contact**.

```text
[Add Contact Modal]
  ├── Name: Samantha Reed
  ├── Role: VP of Procurement @ Apex Corp
  ├── Coordinates: sreed@apexcorp.com | +1 555-0192
  ├── Platform: LinkedIn (in/samanthareed)
  ├── Tags: ["Enterprise", "B2B", "High-Priority"]
  └── Notes: Evaluating multi-store retail solutions
```

BusinessKit invokes `create_contact`, saving the record to your local profile database and displaying the new prospect in your contacts directory.

To update information as deals progress, see [edit and delete a contact](/docs/crm/edit-delete-contact).

To associate a prospective sale with this contact, proceed to [create a deal](/docs/crm/create-deal).

For a complete prospect-to-opportunity workflow, follow [add a lead and open a deal](/docs/crm/add-lead-open-deal).

```html
<p class="lead">Capture contact records including full name, company designation, email, phone numbers, and social handles.</p>
<h2>Contact Profile Fields</h2>
<table>
  <thead>
    <tr>
      <th>Field</th>
      <th>Usage</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Primary Name</strong></td>
      <td>Full legal or business name</td>
    </tr>
    <tr>
      <td><strong>Company / Org</strong></td>
      <td>Linked organization entity</td>
    </tr>
    <tr>
      <td><strong>Contact Stage</strong></td>
      <td>Lead, Prospect, Customer, Partner</td>
    </tr>
  </tbody>
</table>
```
