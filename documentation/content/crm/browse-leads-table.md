---
title: "Leads Table"
subtitle: "Filter Sort and Search Prospects and Customers"
order: 5
app: "crm"
category: "Contacts"
slug: "browse-leads-table"
seo_title: "CRM: Filtering, Sorting, and Managing the Leads Table"
description: "Browse, search, sort, and filter sales leads in BusinessKit CRM by status, outreach stage, lead score, and tags to focus on high-priority prospect accounts."
keywords:
  - "browse leads table"
  - "filter crm contacts"
  - "sales lead directory"
  - "prospect search businesskit"
faq:
  - q: "What filters can be applied to the Leads Table?"
    a: "You can filter contacts by Status (Lead, Customer, Inactive), Outreach Status (Contacted, Replied, Meeting Scheduled), and custom Tags."
  - q: "How does the search bar match contacts in BusinessKit CRM?"
    a: "The search bar matches across contact first names, last names, email addresses, phone numbers, and company names in real time."
  - q: "Can you sort contacts by Lead Score to prioritize morning sales calls?"
    a: "Yes, clicking the Lead Score column header sorts the table descending, surfacing the highest-intent opportunities at the top."
status: publish
collection: "Contacts"
updated: 2026-11-21
---

The Leads Table serves as the master directory for all prospects, existing clients, and corporate partners in your organization. In BusinessKit, the table interface **combines real-time search, multi-field filtering, and column sorting**, enabling sales representatives to isolate hot opportunities and organize outreach calls.

New entries are added to this table via [add a contact](/docs/crm/add-contact).

## Table Columns and Visual Indicators

The Leads Table displays key qualification metrics across responsive rows:

| Column | Information Displayed | Sorting / Filtering Support |
| :--- | :--- | :--- |
| **Contact Name** | Full name with avatar icon and job title | Searchable by name |
| **Company** | Associated organization or employer | Searchable and filterable |
| **Email & Phone** | Direct communication details with click-to-dial | Quick copy and lookup |
| **Status** | Relationship stage (`lead`, `customer`, `partner`) | Dropdown filter |
| **Outreach Status** | Current sales touchpoint stage | Dropdown filter |
| **Lead Score** | Numerical rating (0–100) with color badge | Click to sort ascending/descending |
| **Next Action** | Scheduled follow-up task and due date | Highlights overdue actions |

To modify information displayed on any lead row, see [edit and delete a contact](/docs/crm/edit-delete-contact).

## Searching and Filtering Leads

1. Navigate to **CRM** > **Contacts** from the dashboard sidebar.
2. In the upper search bar, type a keyword to search across names, emails, and company names.
3. Use the **Status** filter pill to display only active prospective leads:

```text
CRM > Contacts > Leads Table Toolbar
  ├── [Search Bar: "Apex"] ────────────────────────── Filtered to 3 matches
  ├── [Status Filter: "Lead"] ────────────────────── Hides existing customers
  ├── [Outreach Filter: "Meeting Scheduled"] ─────── Isolates warm opportunities
  └── [Sort: Lead Score (High to Low)] ───────────── Highest priority first
```

## Lead Score Color Badges

BusinessKit categorizes lead scores into visual tiers:
- **Hot Leads (Score 80–100, Green)**: High buying intent, confirmed budget, and immediate decision timeline.
- **Warm Leads (Score 50–79, Blue)**: Qualified prospect actively evaluating features or reviewing a proposal.
- **Cold Leads (Score 0–49, Gray)**: Early-stage inquiries requiring educational nurturing.

Clicking any row opens the contact drawer, allowing you to review recent activity history or execute [create a deal](/docs/crm/create-deal).

To review a full lead qualification walkthrough, see [add a lead and open a deal](/docs/crm/add-lead-open-deal).

## Content / CMS HTML Export

```html
<p>The Leads Table serves as the master directory for all prospects, existing clients, and corporate partners in your organization. In BusinessKit, the table interface <strong>combines real-time search, multi-field filtering, and column sorting</strong>, enabling sales representatives to isolate hot opportunities and organize outreach calls.</p>

<p>New entries are added to this table via <a href="/docs/crm/add-contact">add a contact</a>.</p>

<h2>Table Columns and Visual Indicators</h2>

<p>The Leads Table displays key qualification metrics across responsive rows:</p>

<table>
  <thead>
    <tr>
      <th>Column</th>
      <th>Information Displayed</th>
      <th>Sorting / Filtering Support</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Contact Name</strong></td>
      <td>Full name with avatar icon and job title</td>
      <td>Searchable by name</td>
    </tr>
    <tr>
      <td><strong>Company</strong></td>
      <td>Associated organization or employer</td>
      <td>Searchable and filterable</td>
    </tr>
    <tr>
      <td><strong>Email &amp; Phone</strong></td>
      <td>Direct communication details with click-to-dial</td>
      <td>Quick copy and lookup</td>
    </tr>
    <tr>
      <td><strong>Status</strong></td>
      <td>Relationship stage (<code>lead</code>, <code>customer</code>, <code>partner</code>)</td>
      <td>Dropdown filter</td>
    </tr>
    <tr>
      <td><strong>Outreach Status</strong></td>
      <td>Current sales touchpoint stage</td>
      <td>Dropdown filter</td>
    </tr>
    <tr>
      <td><strong>Lead Score</strong></td>
      <td>Numerical rating (0–100) with color badge</td>
      <td>Click to sort ascending/descending</td>
    </tr>
    <tr>
      <td><strong>Next Action</strong></td>
      <td>Scheduled follow-up task and due date</td>
      <td>Highlights overdue actions</td>
    </tr>
  </tbody>
</table>

<p>To modify information displayed on any lead row, see <a href="/docs/crm/edit-delete-contact">edit and delete a contact</a>.</p>

<h2>Searching and Filtering Leads</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to CRM &gt; Contacts</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>CRM</strong> &gt; <strong>Contacts</strong> from the dashboard sidebar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. In the upper search bar</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the upper search bar, type a keyword to search across names, emails, and company names.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Use the Status filter pill</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Use the <strong>Status</strong> filter pill to display only active prospective leads:</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">CRM &gt; Contacts &gt; Leads Table Toolbar
  ├── [Search Bar: &quot;Apex&quot;] ────────────────────────── Filtered to 3 matches
  ├── [Status Filter: &quot;Lead&quot;] ────────────────────── Hides existing customers
  ├── [Outreach Filter: &quot;Meeting Scheduled&quot;] ─────── Isolates warm opportunities
  └── [Sort: Lead Score (High to Low)] ───────────── Highest priority first</code></pre>

<h2>Lead Score Color Badges</h2>

<p>BusinessKit categorizes lead scores into visual tiers:</p>

<ul>
  <li><strong>Hot Leads (Score 80–100, Green)</strong>: High buying intent, confirmed budget, and immediate decision timeline.</li>
  <li><strong>Warm Leads (Score 50–79, Blue)</strong>: Qualified prospect actively evaluating features or reviewing a proposal.</li>
  <li><strong>Cold Leads (Score 0–49, Gray)</strong>: Early-stage inquiries requiring educational nurturing.</li>
</ul>

<p>Clicking any row opens the contact drawer, allowing you to review recent activity history or execute <a href="/docs/crm/create-deal">create a deal</a>.</p>

<p>To review a full lead qualification walkthrough, see <a href="/docs/crm/add-lead-open-deal">add a lead and open a deal</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What filters can be applied to the Leads Table?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>You can filter contacts by Status (Lead, Customer, Inactive), Outreach Status (Contacted, Replied, Meeting Scheduled), and custom Tags.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How does the search bar match contacts in BusinessKit CRM?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The search bar matches across contact first names, last names, email addresses, phone numbers, and company names in real time.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you sort contacts by Lead Score to prioritize morning sales calls?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, clicking the Lead Score column header sorts the table descending, surfacing the highest-intent opportunities at the top.</p>
    </div>
  </div>
</div>
```
