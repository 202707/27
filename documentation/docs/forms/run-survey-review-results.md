---
title: "Survey Results"
subtitle: "Build a rating or NPS survey and summarize results"
seo_title: "Forms: Run a Survey and Review Results in BusinessKit"
slug: run-survey-review-results
description: "Create a customer feedback survey with Star Rating, NPS Scale, and Single Select fields, inspect full replies, and compute choice or NPS summaries."
app: forms
collection: "Recipes"
type: how-to
order: 15
created: 2026-12-30
updated: 2026-12-30
status: published
verified_from:
  - src/routes/dashboard/forms/[id]/edit/index.tsx
  - src/routes/dashboard/forms/[id]/analytics/index.tsx
  - src-tauri/src/commands/agents/tools/forms.rs
related:
  - forms-build/add-edit-reorder-questions
  - forms-responses/read-form-analytics
  - forms-responses/view-submissions
---

Run a structured customer feedback or NPS survey using conversational layouts and analyze per-question distributions cleanly.

## Step 1: Build Your Survey

1. Create a form in `/dashboard/forms/` and choose **Conversational** or **Card** layout inside **Form settings**.
2. Add an **NPS Scale** (`0–10`), a **Star Rating** (`1–5`), a **Single Select** question, and an open **Long Text** feedback prompt, then save and publish.

## Step 2: Review Funnels & Open Answers

1. Open **Analytics** to monitor starts vs. completion rate, average duration, and device/location segments.
2. Open **Submissions** and click any response row to read long-text feedback in full inside **Submission Details**.
3. Run `/form-analytics` (`form_get_summary`) in Agents to compute NPS promoter/passive/detractor scores and option distributions automatically.

## Content / CMS HTML Export

```html
<p>Run a structured customer feedback or NPS survey using conversational layouts and analyze per-question distributions cleanly.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 1: Assemble Rating &amp; NPS Fields</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Create a form, select <strong>Conversational</strong> or <strong>Card</strong> layout, add <strong>NPS Scale</strong>, <strong>Star Rating</strong>, <strong>Single Select</strong>, and <strong>Long Text</strong> questions, and publish.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 2: Summarize Responses &amp; Funnels</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Check completion funnels in <a href="/docs/forms-responses/read-form-analytics">Form Analytics</a>, inspect written feedback in <a href="/docs/forms-responses/view-submissions">View Submissions</a>, or run <code>/form-analytics</code> in Agents for automated NPS and choice breakdowns.</p>
    </div>
  </div>
</div>
```