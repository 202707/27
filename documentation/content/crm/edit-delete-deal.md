---
title: "Manage Deals"
subtitle: "Advance Pipeline Stages and Update Contract Terms"
order: 7
app: "crm"
category: "Deals"
slug: "edit-delete-deal"
seo_title: "CRM: Updating Deal Stages, Win/Loss Reasons, and Values"
description: "Update sales deal values, advance pipeline stages, log win-loss reasons, or delete obsolete opportunities in BusinessKit CRM to maintain pipeline accuracy."
keywords:
  - "edit sales deal"
  - "advance deal stage"
  - "close won deal crm"
  - "lost deal reason crm"
faq:
  - q: "What happens when you move a deal to Closed Won?"
    a: "Moving a deal to Closed Won marks probability as 100%, records the closed timestamp, and enables generating official invoices from the deal."
  - q: "Can you record why an opportunity was marked Closed Lost?"
    a: "Yes, marking a deal as Closed Lost prompts you to select or type a lost reason such as Budget Constraints, Timing, or Competitor Chosen."
  - q: "Does deleting a deal remove the associated customer contact?"
    a: "No, deleting a deal removes the specific sales opportunity without affecting the linked contact record or other historical deals."
status: publish
collection: "Deals"
updated: 2026-11-21
---

As sales negotiations progress, deal values shift, deadlines adjust, and opportunities transition from initial evaluation to signed contracts. In BusinessKit, you can **edit opportunity values, advance pipeline stages, document win-loss reasons, or remove obsolete opportunities**, keeping your revenue pipeline realistic.

Deals are initially opened through [create a deal](/docs/crm/create-deal).

## When to Edit a Deal

Update deal parameters throughout the sales cycle:
- **Scope Revisions**: When a client adds licenses or removes consulting days, update the **Deal Value**.
- **Stage Progression**: Advance the deal from `proposal_sent` to `negotiation` or `closed_won`.
- **Target Close Dates**: Adjust the **Expected Close Date** if procurement timelines shift into subsequent quarters.
- **Probability Adjustments**: Increase win probability percentages as verbal confirmations are received.

Contacts linked to deals can be inspected under [browse the leads table](/docs/crm/browse-leads-table).

## Editing a Deal Step-by-Step

1. Open **CRM** > **Deals**.
2. Locate the deal card in your visual pipeline board or switch to the **Deals Table** view.
3. Click on the deal title to launch the deal details slide-over.
4. Click **Edit Deal**.
5. Update contract figures, close dates, or stage dropdowns.
6. If the deal has closed:
   - **Closed Won**: Set the stage to `Closed Won`. Probability shifts to `100%`.
   - **Closed Lost**: Set the stage to `Closed Lost`. Enter the specific **Lost Reason** in the notes field.
7. Click **Save Changes**.

```text
[Edit Deal: Multi-Store POS Implementation]
  ├── Current Stage: Negotiation -> Closed Won (100% Probability)
  ├── Final Value: $19,200.00 USD (Includes 2 extra terminal licenses)
  ├── Closed Date: Oct 23, 2026
  └── Outcome Notes: Contract signed; onboarding begins next Monday
```

BusinessKit invokes `update_deal`, updating `crm_deals` in your database.

## Deleting an Obsolete Deal

If an opportunity was created in error, represents duplicate data, or was abandoned before qualification:

1. Open the deal details slide-over.
2. Scroll to the bottom and click **Delete Deal**.
3. Confirm the deletion prompt.
4. The deal card is removed from your pipeline.

Deleting a deal does not delete the customer profile, which remains available under [edit and delete a contact](/docs/crm/edit-delete-contact).

To review a complete walkthrough from initial prospect entry to signed deal, read [add a lead and open a deal](/docs/crm/add-lead-open-deal).

## Content / CMS HTML Export

```html
<p>As sales negotiations progress, deal values shift, deadlines adjust, and opportunities transition from initial evaluation to signed contracts. In BusinessKit, you can <strong>edit opportunity values, advance pipeline stages, document win-loss reasons, or remove obsolete opportunities</strong>, keeping your revenue pipeline realistic.</p>

<p>Deals are initially opened through <a href="/docs/crm/create-deal">create a deal</a>.</p>

<h2>When to Edit a Deal</h2>

<p>Update deal parameters throughout the sales cycle:</p>

<ul>
  <li><strong>Scope Revisions</strong>: When a client adds licenses or removes consulting days, update the <strong>Deal Value</strong>.</li>
  <li><strong>Stage Progression</strong>: Advance the deal from <code>proposal_sent</code> to <code>negotiation</code> or <code>closed_won</code>.</li>
  <li><strong>Target Close Dates</strong>: Adjust the <strong>Expected Close Date</strong> if procurement timelines shift into subsequent quarters.</li>
  <li><strong>Probability Adjustments</strong>: Increase win probability percentages as verbal confirmations are received.</li>
</ul>

<p>Contacts linked to deals can be inspected under <a href="/docs/crm/browse-leads-table">browse the leads table</a>.</p>

<h2>Editing a Deal Step-by-Step</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open CRM &gt; Deals</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>CRM</strong> &gt; <strong>Deals</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Locate the deal card in your</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the deal card in your visual pipeline board or switch to the <strong>Deals Table</strong> view.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Click on the deal title</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click on the deal title to launch the deal details slide-over.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Click Edit Deal</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Edit Deal</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Update contract figures</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Update contract figures, close dates, or stage dropdowns.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. If the deal has closed</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If the deal has closed:</p>
      <ul>
        <li><strong>Closed Won</strong>: Set the stage to <code>Closed Won</code>. Probability shifts to <code>100%</code>.</li>
        <li><strong>Closed Lost</strong>: Set the stage to <code>Closed Lost</code>. Enter the specific <strong>Lost Reason</strong> in the notes field.</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Click Save Changes</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Changes</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Edit Deal: Multi-Store POS Implementation]
  ├── Current Stage: Negotiation -&gt; Closed Won (100% Probability)
  ├── Final Value: $19,200.00 USD (Includes 2 extra terminal licenses)
  ├── Closed Date: Oct 23, 2026
  └── Outcome Notes: Contract signed; onboarding begins next Monday</code></pre>

<p>BusinessKit invokes <code>update_deal</code>, updating <code>crm_deals</code> in your database.</p>

<h2>Deleting an Obsolete Deal</h2>

<p>If an opportunity was created in error, represents duplicate data, or was abandoned before qualification:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the deal details slide-over</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the deal details slide-over.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Scroll to the bottom and click</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Scroll to the bottom and click <strong>Delete Deal</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Confirm the deletion prompt</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Confirm the deletion prompt.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. The deal card is removed</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The deal card is removed from your pipeline.</p>
    </div>
  </div>
</div>

<p>Deleting a deal does not delete the customer profile, which remains available under <a href="/docs/crm/edit-delete-contact">edit and delete a contact</a>.</p>

<p>To review a complete walkthrough from initial prospect entry to signed deal, read <a href="/docs/crm/add-lead-open-deal">add a lead and open a deal</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens when you move a deal to Closed Won?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Moving a deal to Closed Won marks probability as 100%, records the closed timestamp, and enables generating official invoices from the deal.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you record why an opportunity was marked Closed Lost?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, marking a deal as Closed Lost prompts you to select or type a lost reason such as Budget Constraints, Timing, or Competitor Chosen.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does deleting a deal remove the associated customer contact?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No, deleting a deal removes the specific sales opportunity without affecting the linked contact record or other historical deals.</p>
    </div>
  </div>
</div>
```
