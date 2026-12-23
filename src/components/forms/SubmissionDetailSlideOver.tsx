// src/components/forms/SubmissionDetailSlideOver.tsx
//
// WHAT:  SlideOver drawer for viewing a single form submission field-by-field.
//        Renders every question in full (no truncation), clickable URLs/emails,
//        copy-to-clipboard, extra unmapped keys, and metadata (status, device, geo, UTM).
//
// HOW:   Controlled via `open` signal + `submission` object + `questions` array.
//        Uses shared SlideOver shell and CSS variables from design-system/styles.
//
// FLOW:
//   submissions row click → parent sets selectedIndex & detailOpen.value = true
//   Prev/Next buttons step through filtered submissions without closing drawer.

import { component$, useSignal, $, type Signal, type PropFunction } from "@builder.io/qwik";
import {
  LuCheck,
  LuChevronLeft,
  LuChevronRight,
  LuCopy,
  LuExternalLink,
  LuGlobe,
  LuMonitor,
  LuClock,
} from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import type { QuestionRow, SubmissionRow } from "~/lib/types";

export type ParsedSubmission = SubmissionRow & {
  parsedAnswers: Record<string, unknown>;
};

export interface SubmissionDetailSlideOverProps {
  open: Signal<boolean>;
  submission: ParsedSubmission | null;
  submissionNumber?: number | null;
  questions: QuestionRow[];
  hasPrev?: boolean;
  hasNext?: boolean;
  onPrev$?: PropFunction<() => void>;
  onNext$?: PropFunction<() => void>;
}

function statusStyle(status: string): string {
  if (status === "submitted") return "background:#dcfce7;color:#166534;";
  if (status === "partial") return "background:#fef3c7;color:#92400e;";
  return "background:#f3f4f6;color:#6b7280;";
}

function formatFullDate(iso?: string | null): string {
  if (!iso) return "–";
  try {
    return new Date(iso).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function formatDuration(ms?: number | null): string {
  if (ms === null || ms === undefined || ms <= 0) return "";
  if (ms < 1000) return `${ms}ms`;
  const secs = Math.round(ms / 1000);
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}

function formatAnswerText(val: unknown): string {
  if (val === undefined || val === null || val === "") return "";
  if (Array.isArray(val)) return val.join(", ");
  if (typeof val === "object") return JSON.stringify(val, null, 2);
  return String(val);
}

function isHttpUrl(text: string): boolean {
  return /^https?:\/\/\S+$/i.test(text.trim());
}

function isEmailAddress(text: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());
}

export const SubmissionDetailSlideOver = component$<SubmissionDetailSlideOverProps>(
  ({
    open,
    submission,
    submissionNumber,
    questions,
    hasPrev = false,
    hasNext = false,
    onPrev$,
    onNext$,
  }) => {
    const copiedField = useSignal<string | null>(null);

    const copyText = $(async (key: string, text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        copiedField.value = key;
        setTimeout(() => {
          if (copiedField.value === key) copiedField.value = null;
        }, 1800);
      } catch {
        /* ignore */
      }
    });

    const title = submissionNumber ? `Submission #${submissionNumber}` : "Submission Details";
    const subtitle = submission
      ? formatFullDate(submission.submitted_at || submission.created_at)
      : undefined;

    const knownIds = new Set(questions.map((q) => q.id));
    const extraEntries = submission
      ? Object.entries(submission.parsedAnswers).filter(
          ([k, v]) => !knownIds.has(k) && formatAnswerText(v) !== "",
        )
      : [];

    const geoParts = submission
      ? [submission.city, submission.country].filter(Boolean)
      : [];
    const deviceParts = submission
      ? [submission.device, submission.os, submission.browser].filter(Boolean)
      : [];
    const duration = submission ? formatDuration(submission.duration_ms) : "";

    return (
      <SlideOver open={open} title={title} subtitle={subtitle} width="520px">
        {!submission ? (
          <div style="padding:2rem 0;text-align:center;color:var(--text-secondary);font-size:0.875rem;">
            Select a submission row to inspect its details.
          </div>
        ) : (
          <div style="display:flex;flex-direction:column;gap:1.5rem;">
            {/* Status + Prev/Next controls */}
            <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;">
              <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                <span
                  style={`padding:0.25rem 0.625rem;border-radius:999px;font-size:0.75rem;font-weight:600;text-transform:capitalize;${statusStyle(submission.status)}`}
                >
                  {submission.status}
                </span>
                <span style="font-size:0.75rem;font-weight:600;color:var(--text-secondary);padding:0.25rem 0.5rem;background:var(--field-fill);border:1px solid var(--border);border-radius:999px;">
                  Responses ({questions.length})
                </span>
                {duration && (
                  <span style="display:inline-flex;align-items:center;gap:0.3rem;font-size:0.75rem;color:var(--text-secondary);padding:0.25rem 0.5rem;background:var(--field-fill);border:1px solid var(--border);border-radius:0.375rem;">
                    <LuClock style="width:0.75rem;height:0.75rem;" />
                    {duration}
                  </span>
                )}
              </div>

              {(onPrev$ || onNext$) && (
                <div style="display:flex;align-items:center;gap:0.25rem;">
                  <button
                    type="button"
                    disabled={!hasPrev}
                    onClick$={onPrev$}
                    title="Previous submission"
                    style={`padding:0.375rem 0.5rem;background:var(--surface-3);border:1px solid var(--border);border-radius:0.375rem;cursor:${hasPrev ? "pointer" : "default"};display:inline-flex;align-items:center;color:var(--text-primary);opacity:${hasPrev ? 1 : 0.4};`}
                  >
                    <LuChevronLeft style="width:1rem;height:1rem;" />
                  </button>
                  <button
                    type="button"
                    disabled={!hasNext}
                    onClick$={onNext$}
                    title="Next submission"
                    style={`padding:0.375rem 0.5rem;background:var(--surface-3);border:1px solid var(--border);border-radius:0.375rem;cursor:${hasNext ? "pointer" : "default"};display:inline-flex;align-items:center;color:var(--text-primary);opacity:${hasNext ? 1 : 0.4};`}
                  >
                    <LuChevronRight style="width:1rem;height:1rem;" />
                  </button>
                </div>
              )}
            </div>

            {/* Field-by-field Responses */}
            <div>
              {questions.length === 0 && extraEntries.length === 0 ? (
                <div style="padding:1.5rem;background:var(--field-fill);border:1px solid var(--border);border-radius:0.5rem;text-align:center;color:var(--text-secondary);font-size:0.875rem;">
                  No fields recorded for this submission.
                </div>
              ) : (
                <div style="display:flex;flex-direction:column;gap:0.875rem;">
                  {questions.map((q) => {
                    const raw = submission.parsedAnswers[q.id];
                    const text = formatAnswerText(raw);
                    const hasVal = text !== "";
                    const isUrl = hasVal && isHttpUrl(text);
                    const isEmail = hasVal && !isUrl && isEmailAddress(text);

                    return (
                      <div
                        key={q.id}
                        style="padding:0.875rem 1rem;background:var(--field-fill);border:1px solid var(--border);border-radius:0.5rem;"
                      >
                        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:0.5rem;margin-bottom:0.4rem;">
                          <div style="font-size:0.75rem;font-weight:600;color:var(--text-secondary);line-height:1.35;">
                            {q.title || q.label || q.id}
                            {q.required && (
                              <span style="color:var(--error);margin-left:0.2rem;">*</span>
                            )}
                          </div>

                          <div style="display:flex;align-items:center;gap:0.375rem;flex-shrink:0;">
                            <span style="font-size:0.6875rem;color:var(--text-secondary);background:var(--surface-2);border:1px solid var(--border);border-radius:0.25rem;padding:0.1rem 0.4rem;">
                              {q.question_type}
                            </span>
                            {hasVal && (
                              <button
                                type="button"
                                title="Copy value"
                                onClick$={() => copyText(q.id, text)}
                                style="padding:0.25rem;background:var(--surface-2);border:1px solid var(--border);border-radius:0.25rem;cursor:pointer;display:inline-flex;align-items:center;color:var(--text-secondary);"
                              >
                                {copiedField.value === q.id ? (
                                  <LuCheck style="width:0.75rem;height:0.75rem;color:var(--success);" />
                                ) : (
                                  <LuCopy style="width:0.75rem;height:0.75rem;" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>

                        {!hasVal ? (
                          <div style="font-size:0.875rem;color:var(--text-secondary);font-style:italic;">
                            No response
                          </div>
                        ) : isUrl ? (
                          <a
                            href={text.trim()}
                            target="_blank"
                            rel="noopener noreferrer"
                            style="display:inline-flex;align-items:center;gap:0.35rem;font-size:0.9rem;font-weight:500;color:var(--accent);text-decoration:underline;word-break:break-all;line-height:1.5;"
                          >
                            <span>{text}</span>
                            <LuExternalLink style="width:0.8rem;height:0.8rem;flex-shrink:0;" />
                          </a>
                        ) : isEmail ? (
                          <a
                            href={`mailto:${text.trim()}`}
                            style="font-size:0.9rem;font-weight:500;color:var(--accent);text-decoration:underline;word-break:break-all;line-height:1.5;"
                          >
                            {text}
                          </a>
                        ) : (
                          <div style="font-size:0.9rem;font-weight:500;color:var(--text-primary);line-height:1.55;white-space:pre-wrap;word-break:break-word;">
                            {text}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Extra unmapped fields (if any) */}
            {extraEntries.length > 0 && (
              <div>
                <div style="display:flex;flex-direction:column;gap:0.75rem;">
                  {extraEntries.map(([key, val]) => {
                    const text = formatAnswerText(val);
                    return (
                      <div
                        key={key}
                        style="padding:0.75rem 1rem;background:var(--field-fill);border:1px solid var(--border);border-radius:0.5rem;"
                      >
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;margin-bottom:0.25rem;">
                          <span style="font-size:0.75rem;font-weight:600;color:var(--text-secondary);text-transform:capitalize;">
                            {key.replace(/_/g, " ")}
                          </span>
                          <button
                            type="button"
                            title="Copy value"
                            onClick$={() => copyText(`extra:${key}`, text)}
                            style="padding:0.2rem;background:var(--surface-2);border:1px solid var(--border);border-radius:0.25rem;cursor:pointer;display:inline-flex;align-items:center;color:var(--text-secondary);"
                          >
                            {copiedField.value === `extra:${key}` ? (
                              <LuCheck style="width:0.75rem;height:0.75rem;color:var(--success);" />
                            ) : (
                              <LuCopy style="width:0.75rem;height:0.75rem;" />
                            )}
                          </button>
                        </div>
                        <div style="font-size:0.9rem;font-weight:500;color:var(--text-primary);white-space:pre-wrap;word-break:break-word;line-height:1.5;">
                          {text}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Metadata rows */}
            <div>
              <div style="display:flex;flex-direction:column;gap:0.5rem;font-size:0.8125rem;color:var(--text-secondary);">
                <div style="display:flex;justify-content:space-between;gap:1rem;">
                  <span>Submitted</span>
                  <span style="color:var(--text-primary);text-align:right;">
                    {formatFullDate(submission.submitted_at || submission.created_at)}
                  </span>
                </div>
                {deviceParts.length > 0 && (
                  <div style="display:flex;justify-content:space-between;gap:1rem;align-items:center;">
                    <span style="display:inline-flex;align-items:center;gap:0.35rem;">
                      <LuMonitor style="width:0.85rem;height:0.85rem;" /> Device
                    </span>
                    <span style="color:var(--text-primary);text-align:right;">
                      {deviceParts.join(" · ")}
                    </span>
                  </div>
                )}
                {geoParts.length > 0 && (
                  <div style="display:flex;justify-content:space-between;gap:1rem;align-items:center;">
                    <span style="display:inline-flex;align-items:center;gap:0.35rem;">
                      <LuGlobe style="width:0.85rem;height:0.85rem;" /> Location
                    </span>
                    <span style="color:var(--text-primary);text-align:right;">
                      {geoParts.join(", ")}
                    </span>
                  </div>
                )}
                {submission.referrer && (
                  <div style="display:flex;justify-content:space-between;gap:1rem;">
                    <span>Referrer</span>
                    <span style="color:var(--text-primary);text-align:right;word-break:break-all;max-width:68%;">
                      {submission.referrer}
                    </span>
                  </div>
                )}
                {(submission.utm_source || submission.utm_medium || submission.utm_campaign) && (
                  <div style="display:flex;justify-content:space-between;gap:1rem;">
                    <span>UTM</span>
                    <span style="color:var(--text-primary);text-align:right;">
                      {[submission.utm_source, submission.utm_medium, submission.utm_campaign]
                        .filter(Boolean)
                        .join(" / ")}
                    </span>
                  </div>
                )}
                <div style="display:flex;justify-content:space-between;gap:1rem;">
                  <span>Submission ID</span>
                  <span style="color:var(--text-secondary);font-family:monospace;font-size:0.75rem;text-align:right;word-break:break-all;">
                    {submission.id}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </SlideOver>
    );
  },
);
