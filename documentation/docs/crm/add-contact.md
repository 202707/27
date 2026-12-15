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

## Content / CMS HTML Export

```html
<p>Creating contact records allows sales reps and account managers to maintain organized communication histories with prospective buyers. In BusinessKit, adding a contact <strong>captures verified contact coordinates, company affiliations, lead scores, and outreach notes in a centralized profile</strong>, keeping your sales team aligned.</p>

<p>Access the contact creation panel after navigating via <a href="/docs/crm/open-crm">open the CRM</a>.</p>

<h2>Contact Profile Fields</h2>

<p>Contact records stored in <code>crm_contacts</code> capture comprehensive prospect details:</p>

<table>
  <thead>
    <tr>
      <th>Field</th>
      <th>Purpose</th>
      <th>Example</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>First &amp; Last Name</strong></td>
      <td>Legal name of the contact</td>
      <td>Samantha Reed</td>
    </tr>
    <tr>
      <td><strong>Email &amp; Phone</strong></td>
      <td>Direct communication channels</td>
      <td><code>sreed@apexcorp.com</code> / <code>+1 555-0192</code></td>
    </tr>
    <tr>
      <td><strong>Company &amp; Job Title</strong></td>
      <td>Organization and decision-making role</td>
      <td>Apex Corp / VP of Procurement</td>
    </tr>
    <tr>
      <td><strong>Platform &amp; Social URL</strong></td>
      <td>Professional social profile</td>
      <td>LinkedIn (<code>linkedin.com/in/sreed</code>)</td>
    </tr>
    <tr>
      <td><strong>Lead Score</strong></td>
      <td>Prioritization rating (0 to 100)</td>
      <td><code>85</code> (High-intent buyer)</td>
    </tr>
    <tr>
      <td><strong>Tags</strong></td>
      <td>Flexible categorical labels</td>
      <td><code>Enterprise</code>, <code>SaaS</code>, <code>Decision-Maker</code></td>
    </tr>
    <tr>
      <td><strong>Notes</strong></td>
      <td>Initial discovery context or pain points</td>
      <td>"Looking to replace legacy POS by Q4"</td>
    </tr>
  </tbody>
</table>

<h2>Adding a Contact Step-by-Step</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open CRM &gt; Contacts</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>CRM</strong> &gt; <strong>Contacts</strong> from the left navigation bar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click + Add Contact</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Add Contact</strong> in the upper toolbar to display the contact drawer.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Enter the prospect's First Name</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the prospect's <strong>First Name</strong> (required) and optional <strong>Last Name</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Input their direct business Email</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Input their direct business <strong>Email</strong> and primary <strong>Phone Number</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Enter their Company name and executive</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter their <strong>Company</strong> name and executive <strong>Job Title</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. In the Social &amp; Web section</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Social &amp; Web</strong> section, enter their website URL and select their primary social platform (such as <code>LinkedIn</code>, <code>Twitter</code>, or <code>Instagram</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Enter relevant categorization Tags separated</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter relevant categorization <strong>Tags</strong> separated by commas.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. In the Notes field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Notes</strong> field, document any specific pain points or project timelines discussed.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">9. Click Save Contact</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Contact</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Add Contact Modal]
  ├── Name: Samantha Reed
  ├── Role: VP of Procurement @ Apex Corp
  ├── Coordinates: sreed@apexcorp.com | +1 555-0192
  ├── Platform: LinkedIn (in/samanthareed)
  ├── Tags: [&quot;Enterprise&quot;, &quot;B2B&quot;, &quot;High-Priority&quot;]
  └── Notes: Evaluating multi-store retail solutions</code></pre>

<p>BusinessKit invokes <code>create_contact</code>, saving the record to your local profile database and displaying the new prospect in your contacts directory.</p>

<p>To update information as deals progress, see <a href="/docs/crm/edit-delete-contact">edit and delete a contact</a>.</p>

<p>To associate a prospective sale with this contact, proceed to <a href="/docs/crm/create-deal">create a deal</a>.</p>

<p>For a complete prospect-to-opportunity workflow, follow <a href="/docs/crm/add-lead-open-deal">add a lead and open a deal</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What contact fields are required when adding a new lead?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Only the First Name field is strictly required; all other details like email, phone, company, and social links can be added during subsequent conversations.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you tag contacts for targeted campaign segmentation?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can add custom tags like wholesale, enterprise, vip, or cold-lead to organize and filter your contact database.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you log social media handles like LinkedIn or Twitter on a contact?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, BusinessKit includes fields for platform names, profile URLs, and platform usernames to support omnichannel social outreach.</p>
    </div>
  </div>
</div>
```
