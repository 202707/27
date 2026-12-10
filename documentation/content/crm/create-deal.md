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

## Content / CMS HTML Export

```html
<p>Opening a deal attaches a specific commercial sales opportunity to an identified customer or organization. In BusinessKit, creating a deal <strong>records projected revenue values, target close dates, win probabilities, and pipeline stages</strong>, allowing your sales management team to forecast incoming cash flow.</p>

<p>Deals attach to contacts created via <a href="/docs/crm/add-contact">add a contact</a> or filtered in <a href="/docs/crm/browse-leads-table">browse the leads table</a>.</p>

<h2>Deal Entity Attributes</h2>

<p>Each deal stored in <code>crm_deals</code> tracks financial and scheduling milestones:</p>

<table>
  <thead>
    <tr>
      <th>Attribute</th>
      <th>Purpose</th>
      <th>Example</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Contact ID</strong></td>
      <td>Linked prospect or client record</td>
      <td>Samantha Reed (Apex Corp)</td>
    </tr>
    <tr>
      <td><strong>Deal Title</strong></td>
      <td>Descriptive opportunity label</td>
      <td>Q4 Retail POS Hardware &amp; License</td>
    </tr>
    <tr>
      <td><strong>Deal Value</strong></td>
      <td>Estimated contract worth</td>
      <td>$18,500.00</td>
    </tr>
    <tr>
      <td><strong>Currency</strong></td>
      <td>Currency denomination</td>
      <td><code>USD</code>, <code>EUR</code>, <code>GBP</code>, <code>INR</code></td>
    </tr>
    <tr>
      <td><strong>Pipeline Stage</strong></td>
      <td>Current status in your sales cycle</td>
      <td><code>proposal_sent</code>, <code>negotiation</code></td>
    </tr>
    <tr>
      <td><strong>Probability %</strong></td>
      <td>Confidence percentage of closing</td>
      <td><code>75%</code></td>
    </tr>
    <tr>
      <td><strong>Expected Close At</strong></td>
      <td>Target signing date</td>
      <td><code>2026-11-15</code></td>
    </tr>
    <tr>
      <td><strong>Notes</strong></td>
      <td>Deliverables, discount terms, or competitors</td>
      <td>"Evaluating against competitor; needs multi-store SLA"</td>
    </tr>
  </tbody>
</table>

<h2>Creating a Deal Step-by-Step</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open CRM &gt; Deals</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>CRM</strong> &gt; <strong>Deals</strong> from the left navigation bar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click + Add Deal</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Add Deal</strong> in the upper toolbar to display the opportunity drawer.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select the associated Contact from your</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the associated <strong>Contact</strong> from your directory search dropdown.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Enter a clear Deal Title reflecting</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter a clear <strong>Deal Title</strong> reflecting the project or product scope.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Enter the projected Deal Value</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the projected <strong>Deal Value</strong> and select the transaction currency.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Choose the initial Pipeline Stage</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose the initial <strong>Pipeline Stage</strong> (such as <code>Discovery</code> or <code>Proposal Sent</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Enter a Win Probability %</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter a <strong>Win Probability %</strong> (such as <code>50%</code> for initial quotes, <code>80%</code> for approved budgets).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. Select the Expected Close Date</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the <strong>Expected Close Date</strong> from the calendar picker.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">9. Enter any deal-specific scope notes</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter any deal-specific scope notes or customer requirements.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">10. Click Save Deal</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Deal</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Create Deal Drawer]
  ├── Contact: Samantha Reed (Apex Corp)
  ├── Title: Multi-Store POS Implementation (10 Stores)
  ├── Value: $18,500.00 USD
  ├── Stage: Proposal Sent
  ├── Probability: 75%
  ├── Close Date: Nov 15, 2026
  └── Notes: Proposal delivered via email; review call scheduled for Tuesday</code></pre>

<p>BusinessKit invokes <code>create_deal</code>, writing the record to your profile database and placing the opportunity card into your visual pipeline board.</p>

<p>To modify deal parameters or advance stages, see <a href="/docs/crm/edit-delete-deal">edit and delete a deal</a>.</p>

<p>For an end-to-end tutorial covering lead capture and deal creation, follow <a href="/docs/crm/add-lead-open-deal">add a lead and open a deal</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a single contact have multiple active deals?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can associate multiple distinct deals with a single contact profile to manage separate project scopes or contract renewals.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How are deal values formatted in BusinessKit CRM?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Deal values are entered in major currency units and stored internally in cents in crm_deals to eliminate floating-point rounding errors.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What standard pipeline stages are available when creating a deal?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Standard stages include Lead, Qualified, Discovery, Proposal Sent, Negotiation, Closed Won, and Closed Lost.</p>
    </div>
  </div>
</div>
```
