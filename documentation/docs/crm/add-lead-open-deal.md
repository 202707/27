---
title: "Lead to Deal"
subtitle: "Capture Inbound Leads and Launch Sales Opportunities"
order: 8
app: "crm"
category: "Recipes"
slug: "add-lead-open-deal"
seo_title: "CRM: Adding a New Lead and Opening a Pipeline Deal"
description: "Follow this practical step-by-step recipe to capture inbound sales leads, qualify buyer intent, and open tracked sales deals in BusinessKit CRM pipelines."
keywords:
  - "add lead open deal recipe"
  - "lead to deal workflow"
  - "sales qualification crm"
  - "crm pipeline onboarding"
faq:
  - q: "What is the recommended timeframe to open a deal after capturing a lead?"
    a: "Open a deal as soon as an introductory conversation reveals a specific project scope, estimated budget, or target purchase timeframe."
  - q: "Can you assign a deal to a contact without an email address?"
    a: "Yes, BusinessKit only requires a contact's first name to link a deal, though capturing email and phone coordinates is recommended."
  - q: "How do you know if an opened deal appears in your pipeline dashboard?"
    a: "Newly opened deals immediately generate visual cards in the corresponding column of the Deals Kanban pipeline view."
status: publish
collection: "Recipes"
updated: 2026-11-21
---

Turning inbound website inquiries or trade show introductions into paying clients requires disciplined qualification. This recipe guides sales representatives through the **practical workflow of capturing contact information, qualifying buying intent, and creating an active deal card in the sales pipeline** using BusinessKit CRM.

Individual contact fields are described under [add a contact](/docs/crm/add-contact).

## Step 1: Capture the Lead Details

1. Open **CRM** > **Contacts** from the left navigation bar.
2. Click **+ Add Contact** in the upper toolbar.
3. Input the prospect's primary details:
   - **Name**: Marcus Vance
   - **Email**: `mvance@vanguardlogistics.com`
   - **Phone**: `+1 555-0819`
   - **Company**: Vanguard Logistics
   - **Job Title**: Operations Director
4. Under **Outreach & Qualification**, assign an initial **Lead Score** based on company size and urgency (e.g. `75` for mid-market decision-makers).
5. In the **Notes** field, document the initial inquiry source (such as `Trade show referral; interested in fleet inventory tracking`).
6. Click **Save Contact**.

```text
Step 1: Lead Profile Created
  Contact: Marcus Vance
  Company: Vanguard Logistics
  Initial Lead Score: 75 (Warm Lead)
  Status: Lead / Uncontacted
```

Verify that the contact appears in your master directory under [browse the leads table](/docs/crm/browse-leads-table).

## Step 2: Open an Associated Deal

1. Within the saved contact drawer, scroll to the **Deals** section and click **+ Add Deal** (or navigate to **CRM** > **Deals**).
2. The contact field pre-populates with `Marcus Vance (Vanguard Logistics)`.
3. Enter a clear **Deal Title** reflecting the requested solution (such as `Fleet Inventory & Warehouse Scanning System`).
4. Enter the estimated commercial contract **Value** (for example, `$12,000.00`).
5. Select the **Currency** (`USD`).
6. Set the initial **Pipeline Stage** to `Discovery` (or `Qualified`).
7. Estimate the **Win Probability %** (e.g. `50%` for active discovery).
8. Select an **Expected Close Date** matching the prospect's target rollout schedule.
9. Click **Save Deal** via [create a deal](/docs/crm/create-deal).

```text
Step 2: Deal Registered
  Deal Title: Fleet Inventory & Warehouse Scanning System
  Linked Contact: Marcus Vance
  Estimated Value: $12,000.00 USD
  Initial Stage: Discovery (50% Probability)
  Target Close: Dec 15, 2026
```

## Step 3: Track and Advance the Opportunity

1. Open the **Deals Pipeline** view to locate the newly created opportunity card in the `Discovery` column.
2. After conducting your introductory discovery call, drag the card into `Proposal Sent`.
3. As terms are agreed upon, advance the card to `Negotiation` and finally `Closed Won` following the guidelines in [edit and delete a deal](/docs/crm/edit-delete-deal).

## Content / CMS HTML Export

```html
<p>Turning inbound website inquiries or trade show introductions into paying clients requires disciplined qualification. This recipe guides sales representatives through the <strong>practical workflow of capturing contact information, qualifying buying intent, and creating an active deal card in the sales pipeline</strong> using BusinessKit CRM.</p>

<p>Individual contact fields are described under <a href="/docs/crm/add-contact">add a contact</a>.</p>

<h2>Step 1: Capture the Lead Details</h2>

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
      <p>Click <strong>+ Add Contact</strong> in the upper toolbar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Input the prospect's primary details</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Input the prospect's primary details:</p>
      <ul>
        <li><strong>Name</strong>: Marcus Vance</li>
        <li><strong>Email</strong>: <code>mvance@vanguardlogistics.com</code></li>
        <li><strong>Phone</strong>: <code>+1 555-0819</code></li>
        <li><strong>Company</strong>: Vanguard Logistics</li>
        <li><strong>Job Title</strong>: Operations Director</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Under Outreach &amp; Qualification</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Under <strong>Outreach &amp; Qualification</strong>, assign an initial <strong>Lead Score</strong> based on company size and urgency (e.g. <code>75</code> for mid-market decision-makers).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. In the Notes field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Notes</strong> field, document the initial inquiry source (such as <code>Trade show referral; interested in fleet inventory tracking</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Click Save Contact</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Contact</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Step 1: Lead Profile Created
  Contact: Marcus Vance
  Company: Vanguard Logistics
  Initial Lead Score: 75 (Warm Lead)
  Status: Lead / Uncontacted</code></pre>

<p>Verify that the contact appears in your master directory under <a href="/docs/crm/browse-leads-table">browse the leads table</a>.</p>

<h2>Step 2: Open an Associated Deal</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Within the saved contact drawer</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Within the saved contact drawer, scroll to the <strong>Deals</strong> section and click <strong>+ Add Deal</strong> (or navigate to <strong>CRM</strong> &gt; <strong>Deals</strong>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. The contact field pre-populates with Marcus</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The contact field pre-populates with <code>Marcus Vance (Vanguard Logistics)</code>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Enter a clear Deal Title reflecting</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter a clear <strong>Deal Title</strong> reflecting the requested solution (such as <code>Fleet Inventory &amp; Warehouse Scanning System</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Enter the estimated commercial contract Value</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the estimated commercial contract <strong>Value</strong> (for example, <code>$12,000.00</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Select the Currency</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the <strong>Currency</strong> (<code>USD</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Set the initial Pipeline Stage</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Set the initial <strong>Pipeline Stage</strong> to <code>Discovery</code> (or <code>Qualified</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Estimate the Win Probability %</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Estimate the <strong>Win Probability %</strong> (e.g. <code>50%</code> for active discovery).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. Select an Expected Close Date matching</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select an <strong>Expected Close Date</strong> matching the prospect's target rollout schedule.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">9. Click Save Deal via create</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Deal</strong> via <a href="/docs/crm/create-deal">create a deal</a>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Step 2: Deal Registered
  Deal Title: Fleet Inventory &amp; Warehouse Scanning System
  Linked Contact: Marcus Vance
  Estimated Value: $12,000.00 USD
  Initial Stage: Discovery (50% Probability)
  Target Close: Dec 15, 2026</code></pre>

<h2>Step 3: Track and Advance the Opportunity</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the Deals Pipeline view</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the <strong>Deals Pipeline</strong> view to locate the newly created opportunity card in the <code>Discovery</code> column.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. After conducting your introductory discovery call</div>
    <div data-type="step-content" class="tech-step__content">
      <p>After conducting your introductory discovery call, drag the card into <code>Proposal Sent</code>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. As terms are agreed upon</div>
    <div data-type="step-content" class="tech-step__content">
      <p>As terms are agreed upon, advance the card to <code>Negotiation</code> and finally <code>Closed Won</code> following the guidelines in <a href="/docs/crm/edit-delete-deal">edit and delete a deal</a>.</p>
    </div>
  </div>
</div>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is the recommended timeframe to open a deal after capturing a lead?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Open a deal as soon as an introductory conversation reveals a specific project scope, estimated budget, or target purchase timeframe.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you assign a deal to a contact without an email address?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, BusinessKit only requires a contact's first name to link a deal, though capturing email and phone coordinates is recommended.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How do you know if an opened deal appears in your pipeline dashboard?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Newly opened deals immediately generate visual cards in the corresponding column of the Deals Kanban pipeline view.</p>
    </div>
  </div>
</div>
```
