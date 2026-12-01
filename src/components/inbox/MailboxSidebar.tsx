// src/components/inbox/MailboxSidebar.tsx
//
// WHAT: Left sidebar listing all mailboxes grouped by purpose.
//       "Mailboxes" = purpose=general; "Agent mailboxes" = purpose=agent.
//       Each row shows address, kind badge, and an unread indicator dot.
//       A search input at the top filters by address substring.
//
// HOW:  Pure Qwik component — no routeLoader$, no server$, no fetch().
//       useSignal() for search query. useComputed$() for filtered + grouped lists.
//       CSS over JS for hover states; useStylesScoped$ for all scoped styles.
//       Mobile: collapses to a horizontal scrollable row of mailbox chips.
//
// RULES: SSG-safe, PropFunction callbacks, design-system tokens, 2rem padding.

import {
  component$,
  useSignal,
  useComputed$,
  useStylesScoped$,
  type PropFunction,
} from "@builder.io/qwik";
import type { InboxMailbox } from "../../lib/types";

export interface MailboxSidebarProps {
  mailboxes: InboxMailbox[];
  selectedId: string | null;
  onSelect$: PropFunction<(id: string) => void>;
}

const KIND_LABELS: Record<string, string> = {
  gmail: "Gmail",
  outlook: "Outlook",
  hosted: "Hosted",
  smtp: "SMTP",
  imap: "IMAP",
};

const STYLES = `
  .sidebar {
    width: 240px;
    min-width: 200px;
    background: var(--surface-1);
    border-right: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    padding: 1rem 0;
    overflow-y: auto;
    flex-shrink: 0;
  }

  .search-wrap {
    padding: 0 1rem 0.75rem;
  }

  .search-input {
    width: 100%;
    box-sizing: border-box;
    padding: 0.4rem 0.6rem;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--field-fill);
    color: var(--text-primary);
    font-size: 0.8rem;
    outline: none;
  }

  .search-input:focus {
    border-color: var(--accent);
  }

  .group-label {
    font-size: 0.65rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--text-secondary);
    padding: 0.75rem 1rem 0.3rem;
  }

  .mailbox-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.45rem 1rem;
    cursor: pointer;
    border-left: 3px solid transparent;
    transition: background 0.15s;
  }

  .mailbox-row:hover {
    background: var(--surface-2, rgba(0,0,0,0.04));
  }

  .mailbox-row[data-selected="true"] {
    border-left-color: var(--accent);
    background: var(--surface-2, rgba(0,0,0,0.06));
  }

  .unread-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--accent);
    flex-shrink: 0;
  }

  .unread-dot-placeholder {
    width: 7px;
    height: 7px;
    flex-shrink: 0;
  }

  .address {
    font-size: 0.78rem;
    color: var(--text-primary);
    flex: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .kind-badge {
    font-size: 0.6rem;
    padding: 0.1rem 0.35rem;
    border-radius: 4px;
    background: var(--surface-2, rgba(0,0,0,0.07));
    color: var(--text-secondary);
    white-space: nowrap;
    text-transform: capitalize;
  }

  .empty-group {
    padding: 0.3rem 1rem;
    font-size: 0.75rem;
    color: var(--text-secondary);
  }

  /* Mobile: collapse to horizontal chips */
  @media (max-width: 768px) {
    .sidebar {
      width: 100%;
      min-width: unset;
      flex-direction: row;
      flex-wrap: nowrap;
      overflow-x: auto;
      overflow-y: hidden;
      border-right: none;
      border-bottom: 1px solid var(--border);
      padding: 0.5rem 0.5rem;
      gap: 0.4rem;
      align-items: center;
    }

    .search-wrap,
    .group-label,
    .empty-group {
      display: none;
    }

    .mailbox-row {
      flex-direction: column;
      align-items: center;
      gap: 0.2rem;
      padding: 0.35rem 0.6rem;
      border-left: none;
      border-bottom: 2px solid transparent;
      border-radius: 8px;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .mailbox-row[data-selected="true"] {
      border-left-color: transparent;
      border-bottom-color: var(--accent);
      background: var(--surface-2, rgba(0,0,0,0.06));
    }

    .address {
      font-size: 0.7rem;
      max-width: 100px;
    }

    .unread-dot {
      position: relative;
    }
  }
`;

export const MailboxSidebar = component$<MailboxSidebarProps>((props) => {
  useStylesScoped$(STYLES);
  const search = useSignal("");

  const filtered = useComputed$(() => {
    const q = search.value.toLowerCase().trim();
    return q
      ? props.mailboxes.filter((m) =>
          m.address.toLowerCase().includes(q)
        )
      : props.mailboxes;
  });

  const general = useComputed$(() =>
    filtered.value.filter((m) => (m.purpose ?? "general") === "general")
  );

  const agent = useComputed$(() =>
    filtered.value.filter((m) => m.purpose === "agent")
  );

  return (
    <aside class="sidebar">
      <div class="search-wrap">
        <input
          class="search-input"
          type="text"
          placeholder="Search mailboxes…"
          value={search.value}
          onInput$={(e) => {
            search.value = (e.currentTarget as HTMLInputElement).value;
          }}
        />
      </div>

      {/* General mailboxes */}
      <div class="group-label">Mailboxes</div>
      {general.value.length === 0 ? (
        <div class="empty-group">No mailboxes</div>
      ) : (
        general.value.map((mb) => (
          <div
            key={mb.id}
            class="mailbox-row"
            data-selected={mb.id === props.selectedId ? "true" : "false"}
            onClick$={() => props.onSelect$(mb.id)}
          >
            <span class={mb.is_active ? "unread-dot" : "unread-dot-placeholder"} />
            <span class="address" title={mb.address}>
              {mb.address}
            </span>
            <span class="kind-badge">
              {KIND_LABELS[mb.kind] ?? mb.kind}
            </span>
          </div>
        ))
      )}

      {/* Agent mailboxes */}
      <div class="group-label">Agent Mailboxes</div>
      {agent.value.length === 0 ? (
        <div class="empty-group">No agent mailboxes</div>
      ) : (
        agent.value.map((mb) => (
          <div
            key={mb.id}
            class="mailbox-row"
            data-selected={mb.id === props.selectedId ? "true" : "false"}
            onClick$={() => props.onSelect$(mb.id)}
          >
            <span class={mb.is_active ? "unread-dot" : "unread-dot-placeholder"} />
            <span class="address" title={mb.address}>
              {mb.address}
            </span>
            <span class="kind-badge">
              {KIND_LABELS[mb.kind] ?? mb.kind}
            </span>
          </div>
        ))
      )}
    </aside>
  );
});
