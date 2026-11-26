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

```html
<p class="lead">Practical walkthrough for qualifying an inbound inquiry, logging contact records, and opening an active pipeline deal.</p>
<h2>Sales Initiation Sequence</h2>
<div class="steps">
  <div class="step-item">
    <div class="step-num">1</div>
    <div class="step-body">
      <strong>Create Contact Record</strong>
      <p>Log prospect's name, email, and company details.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">2</div>
    <div class="step-body">
      <strong>Open Deal</strong>
      <p>Attach the deal to the contact with estimated contract value.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">3</div>
    <div class="step-body">
      <strong>Schedule Follow-Up</strong>
      <p>Set a reminder date for product demonstration or proposal submission.</p>
    </div>
  </div>
</div>
```
