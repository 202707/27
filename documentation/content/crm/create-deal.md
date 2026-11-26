---
title: "Create a Deal"
subtitle: "Open Sales Opportunities and Assign Deal Values"
order: 6
app: "crm"
category: "Deals"
slug: "create-deal"
seo_title: "CRM: Opening Deals, Estimating Value, and Expected Close"
description: "Create sales deals and opportunities in BusinessKit CRM, assign contract values, select pipeline stages, and project expected close dates for prospects."
keywords:
  - "create sales deal"
  - "crm deal pipeline"
  - "sales opportunity tracking"
  - "deal contract value"
faq:
  - q: "Can a single contact have multiple active deals?"
    a: "Yes, you can associate multiple distinct deals with a single contact profile to manage separate project scopes or contract renewals."
  - q: "How are deal values formatted in BusinessKit CRM?"
    a: "Deal values are entered in major currency units and stored internally in cents in crm_deals to eliminate floating-point rounding errors."
  - q: "What standard pipeline stages are available when creating a deal?"
    a: "Standard stages include Lead, Qualified, Discovery, Proposal Sent, Negotiation, Closed Won, and Closed Lost."
status: publish
collection: "Deals"
updated: 2026-11-21
---

Opening a deal attaches a specific commercial sales opportunity to an identified customer or organization. In BusinessKit, creating a deal **records projected revenue values, target close dates, win probabilities, and pipeline stages**, allowing your sales management team to forecast incoming cash flow.

Deals attach to contacts created via [add a contact](/docs/crm/add-contact) or filtered in [browse the leads table](/docs/crm/browse-leads-table).

## Deal Entity Attributes

Each deal stored in `crm_deals` tracks financial and scheduling milestones:

| Attribute | Purpose | Example |
| :--- | :--- | :--- |
| **Contact ID** | Linked prospect or client record | Samantha Reed (Apex Corp) |
| **Deal Title** | Descriptive opportunity label | Q4 Retail POS Hardware & License |
| **Deal Value** | Estimated contract worth | $18,500.00 |
| **Currency** | Currency denomination | `USD`, `EUR`, `GBP`, `INR` |
| **Pipeline Stage** | Current status in your sales cycle | `proposal_sent`, `negotiation` |
| **Probability %** | Confidence percentage of closing | `75%` |
| **Expected Close At** | Target signing date | `2026-11-15` |
| **Notes** | Deliverables, discount terms, or competitors | "Evaluating against competitor; needs multi-store SLA" |

## Creating a Deal Step-by-Step

1. Open **CRM** > **Deals** from the left navigation bar.
2. Click **+ Add Deal** in the upper toolbar to display the opportunity drawer.
3. Select the associated **Contact** from your directory search dropdown.
4. Enter a clear **Deal Title** reflecting the project or product scope.
5. Enter the projected **Deal Value** and select the transaction currency.
6. Choose the initial **Pipeline Stage** (such as `Discovery` or `Proposal Sent`).
7. Enter a **Win Probability %** (such as `50%` for initial quotes, `80%` for approved budgets).
8. Select the **Expected Close Date** from the calendar picker.
9. Enter any deal-specific scope notes or customer requirements.
10. Click **Save Deal**.

```text
[Create Deal Drawer]
  ├── Contact: Samantha Reed (Apex Corp)
  ├── Title: Multi-Store POS Implementation (10 Stores)
  ├── Value: $18,500.00 USD
  ├── Stage: Proposal Sent
  ├── Probability: 75%
  ├── Close Date: Nov 15, 2026
  └── Notes: Proposal delivered via email; review call scheduled for Tuesday
```

BusinessKit invokes `create_deal`, writing the record to your profile database and placing the opportunity card into your visual pipeline board.

To modify deal parameters or advance stages, see [edit and delete a deal](/docs/crm/edit-delete-deal).

For an end-to-end tutorial covering lead capture and deal creation, follow [add a lead and open a deal](/docs/crm/add-lead-open-deal).

```html
<p class="lead">Open new commercial sales opportunities, assign estimated deal currency values, and set target closing dates.</p>
<h2>Deal Parameters</h2>
<ul>
  <li><strong>Deal Name:</strong> Short description of the contract scope.</li>
  <li><strong>Monetary Value:</strong> Expected revenue upon successful contract execution.</li>
  <li><strong>Pipeline Stage:</strong> Initial stage (e.g. Discovery or Demo Completed).</li>
</ul>
```
