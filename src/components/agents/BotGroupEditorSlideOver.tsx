// src/components/agents/BotGroupEditorSlideOver.tsx
//
// Create / Edit SlideOver for multi-bot Group Chats (`bot_groups`).
// Lets users group 1–6 bots into a shared channel with an optional Lead bot,
// `@mention` vs lead routing mode (`mentions_or_lead` | `mentions_only`), and
// max auto-turns (`1..8`) per user prompt.

import {
  $,
  component$,
  useSignal,
  useStore,
  useStyles$,
  useVisibleTask$,
  type PropFunction,
  type Signal,
} from "@builder.io/qwik";
import { LuCheck, LuSave, LuTrash2, LuUsers } from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import { BotAvatar } from "./BotAvatar";
import { deleteBotGroup } from "~/lib/ipc";
import type { BotGroupRow, BotRow } from "~/lib/types";

const STYLES = `
  .bges-form {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  .bges-group {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }
  .bges-row-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.75rem;
  }
  .bges-label-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }
  .bges-label {
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--text-primary);
  }
  .bges-hint {
    font-size: 0.74rem;
    color: var(--text-muted);
    line-height: 1.4;
  }
  .bges-input,
  .bges-select,
  .bges-textarea {
    width: 100%;
    box-sizing: border-box;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-primary);
    font-size: 0.85rem;
    padding: 0.55rem 0.72rem;
    outline: none;
  }
  .bges-input:focus,
  .bges-select:focus,
  .bges-textarea:focus {
    border-color: var(--button-primary-bg);
  }
  .bges-textarea {
    min-height: 70px;
    resize: vertical;
  }
  .bges-member-list {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    max-height: 250px;
    overflow-y: auto;
    padding: 0.25rem;
    border-radius: 10px;
    border: 1px solid var(--border);
    background: var(--surface-1);
  }
  .bges-member-item {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    width: 100%;
    text-align: left;
    padding: 0.45rem 0.6rem;
    border-radius: 8px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--text-primary);
    cursor: pointer;
    transition: background 0.12s, border-color 0.12s;
  }
  .bges-member-item:hover {
    background: var(--surface-2);
  }
  .bges-member-item-selected {
    background: rgba(59, 130, 246, 0.1);
    border-color: rgba(59, 130, 246, 0.35);
  }
  .bges-check {
    width: 1.05rem;
    height: 1.05rem;
    border-radius: 5px;
    border: 1px solid var(--border);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    background: var(--surface-2);
  }
  .bges-check-on {
    background: var(--button-primary-bg);
    border-color: var(--button-primary-bg);
    color: var(--button-primary-text);
  }
  .bges-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6rem;
    padding: 0.85rem 1.5rem;
    border-top: 1px solid var(--border);
  }
  .bges-footer-right {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    margin-left: auto;
  }
  .bges-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    height: 2rem;
    box-sizing: border-box;
    padding: 0 0.85rem;
    border-radius: 7px;
    border: 1px solid var(--border);
    background: var(--surface-3);
    color: var(--text-primary);
    font-size: 0.83rem;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
  }
  .bges-btn-primary {
    background: var(--button-primary-bg);
    border-color: var(--button-primary-bg);
    color: var(--button-primary-text);
  }
  .bges-btn-danger {
    color: #EF4444;
    border-color: rgba(239, 68, 68, 0.35);
    background: rgba(239, 68, 68, 0.08);
  }
  .bges-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  .bges-err {
    font-size: 0.8rem;
    color: #EF4444;
    padding: 0.55rem 0.75rem;
    border-radius: 7px;
    border: 1px solid rgba(239, 68, 68, 0.4);
    background: rgba(239, 68, 68, 0.09);
  }
  @media (max-width: 640px) {
    .bges-row-2 {
      grid-template-columns: 1fr;
    }
    .bges-footer {
      padding: 0.75rem 1rem;
    }
    .bges-cancel-btn {
      display: none;
    }
  }
`;

export interface BotGroupEditorSavePayload {
  id?: string;
  name: string;
  description: string | null;
  memberIds: string[];
  leadAgentId: string | null;
  routingMode: "mentions_or_lead" | "mentions_only";
  maxAutoTurns: number;
}

export interface BotGroupEditorSlideOverProps {
  open: Signal<boolean>;
  initial: BotGroupRow | null;
  availableBots: BotRow[];
  saving: Signal<boolean>;
  saveError?: Signal<string | null>;
  onSave$: PropFunction<(payload: BotGroupEditorSavePayload) => void>;
  onDeleted$?: PropFunction<(id: string) => void>;
}

const MAX_GROUP_MEMBERS = 6;

export const BotGroupEditorSlideOver = component$<BotGroupEditorSlideOverProps>((props) => {
  useStyles$(STYLES);

  const errorMsg = useSignal<string | null>(null);
  const confirmDelete = useSignal(false);
  const busyDelete = useSignal(false);

  const state = useStore({
    id: "",
    name: "",
    description: "",
    memberIds: [] as string[],
    leadAgentId: "",
    routingMode: "mentions_or_lead" as "mentions_or_lead" | "mentions_only",
    maxAutoTurns: 6,
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const isOpen = track(() => props.open.value);
    const initial = track(() => props.initial);
    if (!isOpen) return;

    errorMsg.value = null;
    if (props.saveError) props.saveError.value = null;
    confirmDelete.value = false;

    if (initial) {
      state.id = initial.id;
      state.name = initial.name || "";
      state.description = initial.description || "";
      state.memberIds = Array.isArray(initial.member_ids)
        ? initial.member_ids.slice(0, MAX_GROUP_MEMBERS)
        : [];
      state.leadAgentId = initial.lead_agent_id || "";
      state.routingMode =
        initial.routing_mode === "mentions_only" ? "mentions_only" : "mentions_or_lead";
      state.maxAutoTurns = Math.min(8, Math.max(1, Number(initial.max_auto_turns || 6)));
    } else {
      state.id = "";
      state.name = "";
      state.description = "";
      state.memberIds = [];
      state.leadAgentId = "";
      state.routingMode = "mentions_or_lead";
      state.maxAutoTurns = 6;
    }
  });

  const handleToggleMember$ = $((botId: string) => {
    errorMsg.value = null;
    const exists = state.memberIds.includes(botId);
    if (exists) {
      state.memberIds = state.memberIds.filter((id) => id !== botId);
      if (state.leadAgentId === botId) {
        state.leadAgentId = "";
      }
    } else {
      if (state.memberIds.length >= MAX_GROUP_MEMBERS) {
        errorMsg.value = `A group can have at most ${MAX_GROUP_MEMBERS} bots.`;
        return;
      }
      state.memberIds = [...state.memberIds, botId];
    }
  });

  const handleSubmit$ = $(async () => {
    errorMsg.value = null;
    if (props.saveError) props.saveError.value = null;
    if (!state.name.trim()) {
      errorMsg.value = "Group name is required.";
      return;
    }
    if (state.memberIds.length === 0) {
      errorMsg.value = "Select at least 1 bot for this group.";
      return;
    }
    const maxTurns = Math.min(8, Math.max(1, Math.round(Number(state.maxAutoTurns) || 6)));
    const validLead =
      state.leadAgentId && state.memberIds.includes(state.leadAgentId)
        ? state.leadAgentId
        : null;

    await props.onSave$({
      id: state.id || undefined,
      name: state.name.trim(),
      description: state.description.trim() || null,
      memberIds: [...state.memberIds],
      leadAgentId: validLead,
      routingMode: state.routingMode,
      maxAutoTurns: maxTurns,
    });
  });

  const handleDeleteGroup$ = $(async () => {
    if (!state.id) return;
    if (!confirmDelete.value) {
      confirmDelete.value = true;
      return;
    }
    busyDelete.value = true;
    try {
      await deleteBotGroup(state.id);
      props.open.value = false;
      if (props.onDeleted$) await props.onDeleted$(state.id);
    } catch (err: any) {
      errorMsg.value = err?.message || String(err);
    } finally {
      busyDelete.value = false;
    }
  });

  const selectedBots = props.availableBots.filter((b) => state.memberIds.includes(b.id));

  return (
    <SlideOver
      open={props.open}
      title={state.id ? `Edit ${state.name || "Group"}` : "New Bot Group"}
      subtitle="Shared thread where bots see the full conversation and hand off via @mentions"
      width="560px"
    >
      <div class="bges-form">
        <div class="bges-group">
          <label class="bges-label">Group Name</label>
          <input
            type="text"
            class="bges-input"
            value={state.name}
            placeholder="e.g. Executive Room, Growth Team, Ops War Room..."
            onInput$={(_, el) => {
              state.name = el.value;
            }}
          />
        </div>

        <div class="bges-group">
          <label class="bges-label">Description (optional)</label>
          <textarea
            class="bges-textarea"
            value={state.description}
            placeholder="What this group handles together (shown as context header to member bots)..."
            onInput$={(_, el) => {
              state.description = el.value;
            }}
          />
        </div>

        <div class="bges-group">
          <div class="bges-label-row">
            <label class="bges-label">
              <LuUsers style="width:0.82rem;height:0.82rem;vertical-align:-2px;margin-right:0.25rem;" />
              Member Bots ({state.memberIds.length} / {MAX_GROUP_MEMBERS})
            </label>
            <span class="bges-hint">Mention via @slug inside chat</span>
          </div>
          <div class="bges-member-list">
            {props.availableBots.length === 0 ? (
              <div style="padding:1rem;text-align:center;" class="bges-hint">
                Create a bot first before creating a group.
              </div>
            ) : (
              props.availableBots.map((bot) => {
                const selected = state.memberIds.includes(bot.id);
                const isPaused = Number(bot.is_active) === 0;
                return (
                  <button
                    key={bot.id}
                    type="button"
                    class={`bges-member-item ${selected ? "bges-member-item-selected" : ""}`}
                    onClick$={() => handleToggleMember$(bot.id)}
                  >
                    <span class={`bges-check ${selected ? "bges-check-on" : ""}`}>
                      {selected && <LuCheck style="width:0.72rem;height:0.72rem;" />}
                    </span>
                    <BotAvatar
                      botId={bot.id}
                      name={bot.name}
                      imageUrl={bot.image_url}
                      size={28}
                    />
                    <div style="min-width:0;flex:1;">
                      <div style="font-size:0.82rem;font-weight:600;display:flex;align-items:center;gap:0.35rem;">
                        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                          {bot.name}
                        </span>
                        {bot.slug && (
                          <span style="font-size:0.72rem;font-weight:500;color:var(--text-muted);">
                            @{bot.slug}
                          </span>
                        )}
                        {isPaused && (
                          <span style="font-size:0.65rem;padding:0.08rem 0.35rem;border-radius:999px;background:rgba(245,158,11,0.14);color:#F59E0B;">
                            Paused
                          </span>
                        )}
                      </div>
                      <div style="font-size:0.72rem;color:var(--text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                        {bot.role || bot.domain || "general"}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div class="bges-row-2">
          <div class="bges-group">
            <label class="bges-label">Routing Mode</label>
            <select
              class="bges-select"
              value={state.routingMode}
              onChange$={(_, el) => {
                state.routingMode =
                  el.value === "mentions_only" ? "mentions_only" : "mentions_or_lead";
              }}
            >
              <option value="mentions_or_lead">@Mentions or Lead Bot</option>
              <option value="mentions_only">Only @Mentioned Bots</option>
            </select>
            <span class="bges-hint">
              {state.routingMode === "mentions_or_lead"
                ? "Unmentioned messages route to the Lead Bot (or first member)."
                : "Requires @slug to address bots; unmentioned prompts prompt you to @mention."}
            </span>
          </div>

          <div class="bges-group">
            <label class="bges-label">Max Auto-Turns per Prompt</label>
            <input
              type="number"
              class="bges-input"
              min={1}
              max={8}
              value={state.maxAutoTurns}
              onInput$={(_, el) => {
                state.maxAutoTurns = Math.min(8, Math.max(1, Number(el.value || 6)));
              }}
            />
            <span class="bges-hint">
              How many bot-to-bot @mention handoffs may chain per user message (1–8).
            </span>
          </div>
        </div>

        <div class="bges-group">
          <label class="bges-label">Lead Bot (optional)</label>
          <select
            class="bges-select"
            value={state.leadAgentId}
            onChange$={(_, el) => {
              state.leadAgentId = el.value;
            }}
          >
            <option value="">None (first active member responds if unmentioned)</option>
            {selectedBots.map((bot) => (
              <option key={bot.id} value={bot.id}>
                {`${bot.name}${bot.slug ? ` (@${bot.slug})` : ""}`}
              </option>
            ))}
          </select>
          <span class="bges-hint">
            Any member bot can act as coordinator or lead; nothing is hardcoded.
          </span>
        </div>

        {(errorMsg.value || props.saveError?.value) && (
          <div class="bges-err">{errorMsg.value || props.saveError?.value}</div>
        )}
      </div>

      <div q:slot="footer" class="bges-footer">
        {state.id ? (
          <button
            type="button"
            class="bges-btn bges-btn-danger"
            disabled={busyDelete.value || props.saving.value}
            onClick$={handleDeleteGroup$}
          >
            <LuTrash2 style="width:0.82rem;height:0.82rem;" />
            {confirmDelete.value ? "Confirm Archive" : "Archive"}
          </button>
        ) : (
          <div />
        )}
        <div class="bges-footer-right">
          <button
            type="button"
            class="bges-btn bges-cancel-btn"
            disabled={props.saving.value}
            onClick$={() => {
              props.open.value = false;
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            class="bges-btn bges-btn-primary"
            disabled={props.saving.value}
            onClick$={handleSubmit$}
          >
            <LuSave style="width:0.85rem;height:0.85rem;" />
            {props.saving.value ? "Saving..." : state.id ? "Save Group" : "Create Group"}
          </button>
        </div>
      </div>
    </SlideOver>
  );
});
