// src/components/inbox/ThreadList.tsx
//
// WHAT: Thread list panel — shows email threads for the selected mailbox.
//       Filter tabs: All | Unread | Needs Reply | Awaiting | Done | Snoozed.
//       Each row: unread dot, subject, state badge, replied_by chip, relative time.
//
// HOW:  Pure Qwik — useSignal for active tab, useComputed$ for filtered list.
//       CSS :hover / data-* attributes only — no JS event-based hover.
//       useStylesScoped$ for all styles. Mobile-first layout.
//
// RULES: No routeLoader$, no server$, no fetch(). PropFunction callbacks.

import {
  component$,
  useSignal,
  useComputed$,
  useStylesScoped$,
  type PropFunction,
} from "@builder.io/qwik";
import type { InboxThread } from "../../lib/types";

export interface ThreadListProps {
  threads: InboxThread[];
  selectedId: string | null;
  loading: boolean;
  onSelect$: PropFunction<(threadId: string) => void>;
}

type TabKey = "all" | "unread" | "needs_reply" | "awaiting" | "done" | "snoozed" | "held" | "scheduled";

const TABS: { key: TabKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
  { key: "needs_reply", label: "Needs Reply" },
  { key: "awaiting", label: "Awaiting" },
  { key: "done", label: "Done" },
  { key: "snoozed", label: "Snoozed" },
  { key: "held", label: "Held" },
  { key: "scheduled", label: "Scheduled" },
];

const STATE_COLORS: Record<string, string> = {
  needs_reply: "#EF4444",
  awaiting:    "#F59E0B",
  done:        "#10B981",
  snoozed:     "#6366F1",
  archived:    "#6B7280",
  spam:        "#9CA3AF",
};

function relativeTime(ts: number): string {
  const diff = Math.floor(Date.now() / 1000) - ts;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d`;
  return new Date(ts * 1000).toLocaleDateString();
}

const STYLES = `
  .thread-list {
    width: 360px;
    min-width: 280px;
    display: flex;
    flex-direction: column;
    border-right: 1px solid var(--border);
    background: var(--surface);
    overflow: hidden;
    flex-shrink: 0;
  }

  .tabs {
    display: flex;
    overflow-x: auto;
    border-bottom: 1px solid var(--border);
    background: var(--surface);
    padding: 0 0.5rem;
    gap: 0;
    scrollbar-width: none;
  }

  .tabs::-webkit-scrollbar { display: none; }

  .tab {
    padding: 0.6rem 0.75rem;
    font-size: 0.72rem;
    font-weight: 500;
    color: var(--text-secondary);
    cursor: pointer;
    border-bottom: 2px solid transparent;
    white-space: nowrap;
    background: none;
    border-top: none;
    border-left: none;
    border-right: none;
    outline: none;
    transition: color 0.15s;
  }

  .tab:hover { color: var(--text-primary); }

  .tab[data-active="true"] {
    color: var(--accent);
    border-bottom-color: var(--accent);
  }

  .list {
    flex: 1;
    overflow-y: auto;
  }

  .thread-row {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
    padding: 0.75rem 1rem;
    cursor: pointer;
    border-bottom: 1px solid var(--border);
    transition: background 0.12s;
  }

  .thread-row:hover { background: var(--surface-2, rgba(0,0,0,0.04)); }

  .thread-row[data-selected="true"] {
    background: var(--surface-2, rgba(0,0,0,0.07));
  }

  .dot-col { padding-top: 4px; flex-shrink: 0; }

  .unread-dot {
    width: 7px; height: 7px;
    border-radius: 50%;
    background: var(--accent);
  }

  .dot-placeholder { width: 7px; height: 7px; }

  .content { flex: 1; min-width: 0; }

  .subject {
    font-size: 0.82rem;
    font-weight: 500;
    color: var(--text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .thread-row[data-unread="true"] .subject { font-weight: 700; }

  .meta {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    margin-top: 0.25rem;
    flex-wrap: wrap;
  }

  .state-badge {
    font-size: 0.6rem;
    padding: 0.1rem 0.4rem;
    border-radius: 4px;
    color: #fff;
    font-weight: 600;
    white-space: nowrap;
    text-transform: capitalize;
  }

  .replied-chip {
    font-size: 0.6rem;
    padding: 0.1rem 0.35rem;
    border-radius: 4px;
    background: var(--surface-2, rgba(0,0,0,0.07));
    color: var(--text-secondary);
    white-space: nowrap;
  }

  .time {
    font-size: 0.65rem;
    color: var(--text-secondary);
    margin-left: auto;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .snippet {
    font-size: 0.72rem;
    color: var(--text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    margin-top: 0.1rem;
  }

  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 3rem 2rem;
    color: var(--text-secondary);
    font-size: 0.85rem;
    gap: 0.5rem;
  }

  .loading { opacity: 0.5; pointer-events: none; }

  @media (max-width: 768px) {
    .thread-list {
      width: 100%;
      min-width: unset;
      border-right: none;
    }
  }
`;

export const ThreadList = component$<ThreadListProps>((props) => {
  useStylesScoped$(STYLES);
  const tab = useSignal<TabKey>("all");

  const filtered = useComputed$(() => {
    const t = tab.value;
    if (t === "all") return props.threads;
    if (t === "unread") return props.threads.filter((th) => th.is_unread);
    if (t === "held") return props.threads.filter(
      (th) => th.latest_screen_status === "suspicious" || th.latest_screen_status === "blocked"
    );
    if (t === "scheduled") return props.threads.filter(
      (th) => th.latest_send_status === "scheduled"
    );
    return props.threads.filter((th) => th.state === t);
  });

  return (
    <div class={`thread-list${props.loading ? " loading" : ""}`}>
      {/* Filter tabs */}
      <div class="tabs">
        {TABS.map((tb) => (
          <button
            key={tb.key}
            class="tab"
            data-active={tab.value === tb.key ? "true" : "false"}
            onClick$={() => { tab.value = tb.key; }}
          >
            {tb.label}
          </button>
        ))}
      </div>

      <div class="list">
        {filtered.value.length === 0 ? (
          <div class="empty">
            <span>No threads</span>
          </div>
        ) : (
          filtered.value.map((th) => (
            <div
              key={th.id}
              class="thread-row"
              data-selected={th.id === props.selectedId ? "true" : "false"}
              data-unread={th.is_unread ? "true" : "false"}
              onClick$={() => props.onSelect$(th.id)}
            >
              <div class="dot-col">
                {th.is_unread
                  ? <div class="unread-dot" />
                  : <div class="dot-placeholder" />}
              </div>
              <div class="content">
                <div class="subject">{th.subject ?? "(no subject)"}</div>
                <div class="meta">
                  <span
                    class="state-badge"
                    style={{ background: STATE_COLORS[th.state] ?? "#6B7280" }}
                  >
                    {th.state.replace("_", " ")}
                  </span>
                  {th.replied_by && (
                    <span class="replied-chip">
                      {th.replied_by === "agent" ? "🤖 Agent" : `↩ ${th.replied_by}`}
                    </span>
                  )}
                  <span class="time">{relativeTime(th.last_message_at)}</span>
                </div>
                {th.agent_summary && (
                  <div class="snippet">{th.agent_summary}</div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
});

