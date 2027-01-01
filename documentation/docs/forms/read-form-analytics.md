---
title: "Form Analytics"
subtitle: "Measure views, starts, completion rates, and funnels"
seo_title: "Forms: Read Form Analytics, Funnels, and Agent Summaries"
slug: read-form-analytics
description: "Track views, starts, submissions, completion rate, average duration, device/country/UTM breakdowns, and per-question metrics in Form Analytics."
app: forms
collection: "Responses"
type: how-to
order: 13
created: 2026-12-30
updated: 2026-12-30
status: published
verified_from:
  - src/routes/dashboard/forms/[id]/analytics/index.tsx
  - src-tauri/src/commands/forms.rs
  - src-tauri/src/commands/agents/tools/forms.rs
related:
  - forms-responses/view-submissions
  - forms-recipes/run-survey-review-results
  - forms-get-started/what-is-forms
faq:
  - q: "Which metrics are tracked automatically on published forms?"
    a: "Form Analytics tracks Views, Starts, Submissions, Completion Rate, and Average Time to Complete, plus daily bars and device, country, and UTM breakdowns."
---

Monitor visitor engagement and funnel drop-off from your form's **Analytics** tab (`/dashboard/forms/default/analytics/`) or query a deeper breakdown with `/form-analytics`.

## Core Funnel Metrics

- **Views**: Total page opens (`form_analytics.views`).
- **Starts**: Visitors who began interacting with fields.
- **Submissions**: Completed entries (`submitted` count).
- **Completion Rate**: Percentage of starts/views resulting in a completed submission.
- **Avg. Completion Time**: Median or average elapsed `duration_ms`.

## Visual Breakdowns & Agent Summaries

- Review interactive response bars and segment tables across **Device**, **Country**, **UTM Source**, and **Referrer**.
- Run `/form-analytics` (`form_get_summary`) in Agents or Bots to compute choice distributions, numeric min/avg/max, NPS score breakdowns, and 7-day vs. 30-day trends.

## Next

- [View Submissions](/docs/forms-responses/view-submissions): Read individual entries in detail.
- [Survey Results](/docs/forms-recipes/run-survey-review-results): Collect and evaluate customer survey feedback.

## Content / CMS HTML Export

```html
<p>Monitor visitor engagement and funnel drop-off from your form's <strong>Analytics</strong> tab (<code>/dashboard/forms/default/analytics/</code>) or query a deeper breakdown with <code>/form-analytics</code>.</p>

<h2>Funnel &amp; Engagement Metrics</h2>
<ul>
  <li><strong>Views &amp; Starts:</strong> Track top-of-funnel opens and first-field interactions.</li>
  <li><strong>Submissions &amp; Completion Rate:</strong> Measure total completed responses against starts.</li>
  <li><strong>Average Duration &amp; Segments:</strong> Review completion speed alongside <strong>Device</strong>, <strong>Country</strong>, <strong>UTM Source</strong>, and <strong>Referrer</strong> breakdowns.</li>
</ul>

<p>For choice counts, numeric averages, and NPS breakdowns, run <code>/form-analytics</code> (<code>form_get_summary</code>) in Agents, or read individual rows in <a href="/docs/forms-responses/view-submissions">View Submissions</a>.</p>
```