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

```html
<p class="lead">Advance deals through pipeline stages, record win/loss rationale, and adjust contract scope negotiations.</p>
```
