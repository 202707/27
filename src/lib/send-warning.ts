// src/lib/send-warning.ts
//
// Translates internal delivery / late-approval status codes into plain user-facing warnings
// and strips internal lock tokens (such as `__dispatching:*`).

export function formatSendErrorWarning(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("__dispatching:")) {
    return null;
  }

  const lower = trimmed.toLowerCase();
  if (lower.startsWith("stale_dispatch_expired")) {
    return "This send was interrupted before we got confirmation. Check your Sent folder before trying again so you don't send twice.";
  }
  if (lower.startsWith("late_send_requires_approval") || lower.startsWith("late_send")) {
    return "This scheduled email was missed by more than 2 hours, so it needs your approval before sending.";
  }
  if (lower.startsWith("late_post_requires_approval") || lower.startsWith("late_post")) {
    return "This scheduled post was missed by more than 2 hours, so it needs your approval before publishing.";
  }
  return trimmed;
}

/** Formats `agent_tasks.output` (plain digest text or structured JSON) for notification cards. */
export function formatNotificationOutput(
  raw: string | null | undefined,
  title?: string | null,
): string | null {
  if (!raw || typeof raw !== "string") return null;
  let text = raw.trim();
  if (!text) return null;

  if (text.startsWith("{") || text.startsWith("[")) {
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) {
        return parsed.length > 0
          ? `${parsed.length} step${parsed.length === 1 ? "" : "s"} recorded`
          : null;
      }
      if (parsed && typeof parsed === "object") {
        if (typeof parsed.summary === "string" && parsed.summary.trim()) {
          text = parsed.summary.trim();
        } else if (typeof parsed.message === "string" && parsed.message.trim()) {
          text = parsed.message.trim();
        } else {
          const parts = Object.entries(parsed)
            .filter(([, v]) => v !== null && v !== undefined && typeof v !== "object")
            .map(([k, v]) => `${v} ${k.replace(/_/g, " ")}`);
          if (parts.length > 0) return parts.join(" · ");
        }
      }
    } catch {
      // Fall through and render as plain text
    }
  }

  const trimmedTitle = title?.trim();
  if (trimmedTitle && text.toLowerCase().startsWith(`${trimmedTitle.toLowerCase()}:`)) {
    text = text.slice(trimmedTitle.length + 1).trim();
  }
  return text || null;
}
