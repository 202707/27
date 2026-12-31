// src/components/inbox/ThreadList.tsx
//
// WHAT: Single-line horizontal thread list panel with Gmail category tabs on top:
//         Primary | Promotions | Social | Updates | Forums | All
//       Supports pointer-based drag-and-drop (reliable in macOS Tauri WKWebView + Qwik)
//       onto top category tabs AND left sidebar folders/states.
//       Each row is 1 horizontal flex row (nothing stacked):
//         Left:   [Avatar + Name]
//         Middle: [Chip] [Subject] | [Starting email body / snippet]
//         Right:  [Relative time]
//
// HOW:  Pure Qwik — useSignal for active category, useComputed$ for filtered list.
//       useStylesScoped$ for all styles. Mobile-first responsive adjustments.

import {
  component$,
  useSignal,
  useComputed$,
  useStylesScoped$,
  type PropFunction,
} from "@builder.io/qwik";
import { LuArchive, LuTrash2, LuX } from "@qwikest/icons/lucide";
import type { InboxThread } from "../../lib/types";

export type CategoryTabKey = "primary" | "promotions" | "social" | "updates" | "forums" | "all";

export interface DropTarget {
  kind: "category" | "folder" | "state";
  value: string;
}

export interface MoveCategoryPrompt {
  threadId: string;
  senderEmail: string;
  targetKind: "category" | "folder";
  targetValue: string;
  targetLabel: string;
}

export interface ThreadListProps {
  threads: InboxThread[];
  selectedId: string | null;
  loading: boolean;
  showCategories?: boolean;
  draggingThreadId?: string | null;
  dropTarget?: DropTarget | null;
  activeContact?: { name: string; email: string } | null;
  movePrompt?: MoveCategoryPrompt | null;
  onClearContact$?: PropFunction<() => void>;
  onSelect$: PropFunction<(threadId: string) => void>;
  onStartDrag$?: PropFunction<(payload: { threadId: string; label: string; x: number; y: number }) => void>;
  onSaveSenderRule$?: PropFunction<(prompt: MoveCategoryPrompt) => void>;
  onDismissMovePrompt$?: PropFunction<() => void>;
  onArchive$?: PropFunction<(threadId: string) => void>;
  onDelete$?: PropFunction<(threadId: string) => void>;
}

const CATEGORY_TABS: { key: CategoryTabKey; label: string }[] = [
  { key: "primary",    label: "Primary" },
  { key: "promotions", label: "Promotions" },
  { key: "social",     label: "Social" },
  { key: "updates",    label: "Updates" },
  { key: "forums",     label: "Forums" },
  { key: "all",        label: "All" },
];

function parseLabels(labelsJson?: string): string[] {
  if (!labelsJson) return [];
  try {
    const arr = JSON.parse(labelsJson);
    return Array.isArray(arr) ? arr.map((x) => String(x).toUpperCase()) : [];
  } catch {
    return [];
  }
}

export function matchesInboxCategory(th: InboxThread, tab: CategoryTabKey): boolean {
  if (tab === "all") return true;
  const labels = parseLabels(th.labels_json);
  const explicitCat = (th.category || "").toLowerCase();

  // Explicit category or label takes precedence so drag-drop moves immediately
  if (explicitCat === "primary" || labels.includes("CATEGORY_PERSONAL")) {
    return tab === "primary";
  }
  if (explicitCat === "promotions" || labels.includes("CATEGORY_PROMOTIONS")) {
    return tab === "promotions";
  }
  if (explicitCat === "social" || labels.includes("CATEGORY_SOCIAL")) {
    return tab === "social";
  }
  if (explicitCat === "updates" || labels.includes("CATEGORY_UPDATES")) {
    return tab === "updates";
  }
  if (explicitCat === "forums" || labels.includes("CATEGORY_FORUMS")) {
    return tab === "forums";
  }

  const isPromo = explicitCat === "marketing" || explicitCat === "newsletter";
  const isUpdates =
    explicitCat === "notification" ||
    explicitCat === "payment" ||
    explicitCat === "vendor_invoice" ||
    explicitCat === "calendar";

  if (tab === "promotions") return isPromo;
  if (tab === "updates") return isUpdates;
  if (tab === "social" || tab === "forums") return false;
  return !isPromo && !isUpdates;
}

function relativeTime(ts: number): string {
  if (!ts) return "";
  const diff = Math.floor(Date.now() / 1000) - ts;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d`;
  return new Date(ts * 1000).toLocaleDateString();
}

function getInitial(name?: string | null, email?: string | null): string {
  const src = (name || email || "?").trim();
  return src ? src.charAt(0).toUpperCase() : "?";
}

const STYLES = `
  .thread-list {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    overflow: hidden;
  }

  .tabs-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    border-bottom: 1px solid var(--border);
    background: var(--surface-2);
    padding: 0 0.75rem;
    flex-shrink: 0;
  }

  .tabs {
    display: flex;
    overflow-x: auto;
    gap: 0.25rem;
    scrollbar-width: none;
    flex: 1;
    min-width: 0;
  }
  .tabs::-webkit-scrollbar { display: none; }

  .tab {
    padding: 0.625rem 0.75rem;
    font-size: 0.78rem;
    font-weight: 500;
    color: var(--text-secondary);
    cursor: pointer;
    border-bottom: 2px solid transparent;
    border-radius: 0.375rem 0.375rem 0 0;
    white-space: nowrap;
    background: none;
    border-top: 1px solid transparent;
    border-left: 1px solid transparent;
    border-right: 1px solid transparent;
    outline: none;
    transition: color 0.15s, background 0.12s, border-color 0.12s;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }
  .tab:hover { color: var(--text-primary); }
  .tab[data-active="true"] {
    color: var(--text-primary);
    font-weight: 600;
    border-bottom-color: var(--text-primary);
  }
  .tab[data-drop-hover="true"] {
    background: var(--border);
    color: var(--text-primary);
    border-color: var(--text-primary);
  }

  .tab-count {
    font-size: 0.65rem;
    font-weight: 600;
    padding: 0.05rem 0.35rem;
    border-radius: 999px;
    background: var(--field-fill);
    color: var(--text-secondary);
  }

  .tabs-right {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    flex-shrink: 0;
  }

  .contact-filter-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.15rem 0.5rem;
    border-radius: 999px;
    background: var(--field-fill);
    border: 1px solid var(--border);
    color: var(--text-primary);
    font-size: 0.7rem;
    font-weight: 500;
    flex-shrink: 0;
    max-width: 14rem;
  }
  .contact-filter-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .contact-filter-clear {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: none;
    border: none;
    color: var(--text-secondary);
    cursor: pointer;
    padding: 0;
  }
  .contact-filter-clear:hover { color: var(--text-primary); }

  .move-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.5rem 1rem;
    background: var(--field-fill);
    border-bottom: 1px solid var(--border);
    font-size: 0.78rem;
    color: var(--text-primary);
    flex-shrink: 0;
    flex-wrap: wrap;
  }
  .move-banner-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .move-yes-btn {
    height: 1.625rem;
    padding: 0 0.625rem;
    border-radius: 0.375rem;
    border: none;
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    font-size: 0.72rem;
    font-weight: 600;
    cursor: pointer;
  }
  .move-dismiss-btn {
    background: none;
    border: none;
    color: var(--text-secondary);
    font-size: 0.72rem;
    cursor: pointer;
    padding: 0.15rem 0.35rem;
  }
  .move-dismiss-btn:hover { color: var(--text-primary); }

  .list {
    flex: 1;
    overflow-y: auto;
  }

  .thread-row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.625rem 1rem;
    cursor: pointer;
    border-bottom: 1px solid var(--border);
    transition: background 0.12s, opacity 0.12s;
    user-select: none;
    -webkit-user-select: none;
  }
  .thread-row:last-child { border-bottom: none; }
  .thread-row:hover { background: var(--field-fill); }
  .thread-row[data-selected="true"] {
    background: var(--surface-1);
  }
  .thread-row[data-dragging="true"] {
    opacity: 0.45;
  }

  .row-left {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 12.5rem;
    min-width: 9rem;
    flex-shrink: 0;
  }

  .avatar-col {
    position: relative;
    width: 1.75rem;
    height: 1.75rem;
    flex-shrink: 0;
  }

  .sender-avatar {
    width: 100%;
    height: 100%;
    border-radius: 999px;
    object-fit: cover;
    background: var(--field-fill);
    border: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--text-secondary);
  }

  .unread-dot {
    position: absolute;
    top: -1px;
    right: -1px;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--accent);
    border: 1px solid var(--surface-2);
  }

  .sender-name {
    font-size: 0.8125rem;
    font-weight: 500;
    color: var(--text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
  }
  .thread-row[data-unread="true"] .sender-name { font-weight: 700; }

  .row-chip {
    font-size: 0.625rem;
    font-weight: 600;
    padding: 0.1rem 0.375rem;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--field-fill);
    color: var(--text-secondary);
    white-space: nowrap;
    flex-shrink: 0;
    text-transform: capitalize;
  }
  .row-chip-crm {
    background: var(--success-soft);
    color: var(--success);
    border-color: rgba(16, 185, 129, 0.25);
  }

  .row-center {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    flex: 1;
    min-width: 0;
    overflow: hidden;
  }

  .subject {
    font-size: 0.8125rem;
    font-weight: 500;
    color: var(--text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    flex-shrink: 1;
    max-width: 55%;
  }
  .thread-row[data-unread="true"] .subject { font-weight: 700; }

  .sep {
    color: var(--border-strong, var(--text-secondary));
    font-size: 0.75rem;
    flex-shrink: 0;
  }

  .snippet {
    font-size: 0.8rem;
    color: var(--text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    flex: 1;
    min-width: 0;
  }

  .row-right {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.25rem;
    flex-shrink: 0;
    margin-left: auto;
    min-width: 3.25rem;
  }

  .row-actions {
    display: none;
    align-items: center;
    gap: 0.2rem;
  }

  .thread-row:hover .row-actions,
  .thread-row:focus-within .row-actions {
    display: inline-flex;
  }

  .thread-row:hover .time,
  .thread-row:focus-within .time {
    display: none;
  }

  .row-action-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.6rem;
    height: 1.6rem;
    border-radius: 0.3rem;
    border: 1px solid transparent;
    background: transparent;
    color: var(--text-secondary);
    cursor: pointer;
    padding: 0;
    transition: background 120ms ease, color 120ms ease, border-color 120ms ease;
  }
  .row-action-btn:hover {
    background: var(--surface-2);
    border-color: var(--border);
    color: var(--text-primary);
  }
  .row-action-btn-danger:hover {
    color: #ef4444;
    border-color: rgba(239, 68, 68, 0.35);
  }

  .time {
    font-size: 0.72rem;
    color: var(--text-secondary);
    white-space: nowrap;
    flex-shrink: 0;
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

  .loading { opacity: 0.6; pointer-events: none; }

  @media (max-width: 768px) {
    .row-left { width: auto; max-width: 45%; min-width: 0; }
    .snippet, .sep { display: none; }
    .subject { max-width: 100%; flex: 1; }
  }
`;

export const ThreadList = component$<ThreadListProps>((props) => {
  useStylesScoped$(STYLES);
  const categoryTab = useSignal<CategoryTabKey>("primary");

  const filtered = useComputed$(() => {
    const showCats = props.showCategories !== false;
    const cTab = showCats ? categoryTab.value : "all";
    return props.threads.filter((th) => matchesInboxCategory(th, cTab));
  });

  return (
    <div class={`thread-list${props.loading ? " loading" : ""}`}>
      {/* Gmail Category Tabs + Active Contact Pill */}
      <div class="tabs-bar">
        <div class="tabs">
          {props.showCategories !== false ? (
            CATEGORY_TABS.map((tb) => {
              const count = props.threads.filter((th) => matchesInboxCategory(th, tb.key)).length;
              const canDrop = tb.key !== "all";
              const isDropHover =
                canDrop &&
                props.dropTarget?.kind === "category" &&
                props.dropTarget.value === tb.key;
              return (
                <button
                  key={tb.key}
                  type="button"
                  class="tab"
                  data-drop-kind={canDrop ? "category" : undefined}
                  data-drop-value={canDrop ? tb.key : undefined}
                  data-active={categoryTab.value === tb.key ? "true" : "false"}
                  data-drop-hover={isDropHover ? "true" : "false"}
                  onClick$={() => { categoryTab.value = tb.key; }}
                >
                  <span>{tb.label}</span>
                  {count > 0 && tb.key !== "all" && (
                    <span class="tab-count">{count}</span>
                  )}
                </button>
              );
            })
          ) : (
            <span style="padding:0.625rem 0.25rem;font-size:0.78rem;font-weight:600;color:var(--text-primary);">
              {`${props.threads.length} conversation${props.threads.length === 1 ? "" : "s"}`}
            </span>
          )}
        </div>

        <div class="tabs-right">
          {props.activeContact && (
            <div class="contact-filter-pill" title={props.activeContact.email || props.activeContact.name}>
              <span class="contact-filter-name">{props.activeContact.name || props.activeContact.email}</span>
              {props.onClearContact$ && (
                <button
                  type="button"
                  class="contact-filter-clear"
                  title="Show all contacts"
                  onClick$={props.onClearContact$}
                >
                  <LuX style="width:0.75rem;height:0.75rem;" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Gmail-style "Always move emails from <sender>?" prompt after drag-drop */}
      {props.movePrompt && (
        <div class="move-banner">
          <span>
            {`Moved to ${props.movePrompt.targetLabel}. Always move future emails from ${props.movePrompt.senderEmail} to ${props.movePrompt.targetLabel}?`}
          </span>
          <div class="move-banner-actions">
            {props.onSaveSenderRule$ && (
              <button
                type="button"
                class="move-yes-btn"
                onClick$={() => props.onSaveSenderRule$!(props.movePrompt!)}
              >
                Yes, always
              </button>
            )}
            {props.onDismissMovePrompt$ && (
              <button
                type="button"
                class="move-dismiss-btn"
                onClick$={props.onDismissMovePrompt$}
              >
                Dismiss
              </button>
            )}
          </div>
        </div>
      )}

      <div class="list">
        {filtered.value.length === 0 ? (
          <div class="empty">
            <span>
              {props.activeContact
                ? `No emails with ${props.activeContact.name || props.activeContact.email}`
                : "No emails found"}
            </span>
          </div>
        ) : (
          filtered.value.map((th) => {
            const displayName =
              th.sender_name?.trim() ||
              th.crm_contact_name?.trim() ||
              th.sender_email?.trim() ||
              "Unknown";
            const previewText = (th.agent_summary || th.latest_snippet || "").trim();
            const isCrmLinked = Boolean(th.crm_contact_id || th.linked_entity_type === "contact");

            return (
              <div
                key={th.id}
                class="thread-row"
                data-selected={th.id === props.selectedId ? "true" : "false"}
                data-unread={th.is_unread ? "true" : "false"}
                data-dragging={props.draggingThreadId === th.id ? "true" : "false"}
                onPointerDown$={(e) => {
                  if (e.button !== 0 || !props.onStartDrag$) return;
                  props.onStartDrag$({
                    threadId: th.id,
                    label: th.subject?.trim() || displayName,
                    x: e.clientX,
                    y: e.clientY,
                  });
                }}
                onClick$={() => {
                  if (props.draggingThreadId === th.id) return;
                  props.onSelect$(th.id);
                }}
              >
                <div class="row-left">
                  <div class="avatar-col">
                    {th.sender_avatar_url ? (
                      <img
                        src={th.sender_avatar_url}
                        alt={displayName}
                        width={28}
                        height={28}
                        class="sender-avatar"
                      />
                    ) : (
                      <div class="sender-avatar">
                        {getInitial(displayName, th.sender_email)}
                      </div>
                    )}
                    {Boolean(th.is_unread) && <span class="unread-dot" />}
                  </div>

                  <span class="sender-name" title={th.sender_email || displayName}>
                    {displayName}
                  </span>
                </div>

                <div class="row-center">
                  {isCrmLinked ? (
                    <span class="row-chip row-chip-crm">CRM</span>
                  ) : th.state !== "none" ? (
                    <span class="row-chip">{th.state.replace("_", " ")}</span>
                  ) : null}
                  <span class="subject">{th.subject ?? "(no subject)"}</span>
                  {previewText && (
                    <>
                      <span class="sep">|</span>
                      <span class="snippet">{previewText}</span>
                    </>
                  )}
                </div>

                <div class="row-right">
                  {(props.onArchive$ || props.onDelete$) && (
                    <div
                      class="row-actions"
                      onPointerDown$={(e) => e.stopPropagation()}
                      onClick$={(e) => e.stopPropagation()}
                    >
                      {props.onArchive$ && (
                        <button
                          type="button"
                          class="row-action-btn"
                          title="Archive"
                          aria-label="Archive"
                          onClick$={() => props.onArchive$!(th.id)}
                        >
                          <LuArchive style="width:0.85rem;height:0.85rem;" />
                        </button>
                      )}
                      {props.onDelete$ && (
                        <button
                          type="button"
                          class="row-action-btn row-action-btn-danger"
                          title="Delete"
                          aria-label="Delete"
                          onClick$={() => props.onDelete$!(th.id)}
                        >
                          <LuTrash2 style="width:0.85rem;height:0.85rem;" />
                        </button>
                      )}
                    </div>
                  )}
                  <span class="time">{relativeTime(th.last_message_at)}</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
});
