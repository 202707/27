// src/components/agents/BotEditorSlideOver.tsx
//
// Create / Edit SlideOver for app-only Bots (`is_bot = 1`), including `@slug`,
// optional avatar `imageUrl`, CMS App picker (`cms_id`/`cms_slug`), tool picker,
// approval policy, and Memory editor (<= 4,000 chars + Forget everything).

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
import { LuSave, LuTrash2, LuEraser, LuWrench, LuBrain } from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import { AgentToolsPicker, type ToolCatalogItem } from "./AgentToolsPicker";
import { BotAvatar } from "./BotAvatar";
import { clearBotMemory, deleteBot, listCms } from "~/lib/ipc";
import { getCachedCmsList, setCachedCmsList, AGENT_MODEL_OPTIONS, AGENT_PROVIDER_OPTIONS } from "~/lib/agent-config";
import type { BotRow, CmsRow } from "~/lib/types";

const STYLES = `
  .bes-form {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  .bes-hero {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    padding: 0.75rem;
    border-radius: 10px;
    border: 1px solid var(--border);
    background: var(--surface-1);
  }
  .bes-row-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.75rem;
  }
  .bes-group {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }
  .bes-label-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }
  .bes-label {
    font-size: 0.8rem;
    font-weight: 500;
    color: var(--text-secondary);
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }
  .bes-input, .bes-select, .bes-textarea {
    width: 100%;
    box-sizing: border-box;
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 0.5rem 0.7rem;
    color: var(--text-primary);
    font-size: 0.85rem;
    font-family: inherit;
  }
  .bes-textarea {
    min-height: 82px;
    resize: vertical;
    line-height: 1.45;
  }
  .bes-hint {
    font-size: 0.74rem;
    color: var(--text-secondary);
  }
  .bes-toggle-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.6rem 0.75rem;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: var(--surface-1);
    font-size: 0.82rem;
    color: var(--text-primary);
  }
  .bes-tabs {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 0.35rem;
    padding: 0.25rem;
    border-radius: 8px;
    background: var(--surface-1);
    border: 1px solid var(--border);
  }
  .bes-tab {
    height: 2rem;
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.8rem;
    font-weight: 500;
    cursor: pointer;
  }
  .bes-tab-active {
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
  }
  .bes-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6rem;
    padding: 0.75rem 1.5rem 1rem;
  }
  .bes-footer-right {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    margin-left: auto;
  }
  .bes-btn {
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
  .bes-btn-primary {
    background: var(--button-primary-bg);
    border-color: var(--button-primary-bg);
    color: var(--button-primary-text);
  }
  .bes-btn-danger {
    color: #EF4444;
    border-color: rgba(239, 68, 68, 0.35);
    background: rgba(239, 68, 68, 0.08);
  }
  .bes-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  .bes-err {
    font-size: 0.8rem;
    color: #EF4444;
  }
  @media (max-width: 640px) {
    .bes-row-2 {
      grid-template-columns: 1fr;
    }
    .bes-footer {
      padding: 0.65rem 1rem 0.85rem;
    }
    .bes-cancel-btn {
      display: none;
    }
  }
`;

export interface BotEditorSavePayload {
  id?: string;
  name: string;
  slug: string;
  description: string;
  role: string;
  domain: string;
  provider: string;
  model: string;
  systemPrompt: string;
  allowedTools: string[];
  approvalMode: "ask" | "always_ask" | "auto";
  cmsId: string | null;
  cmsSlug: string | null;
  imageUrl: string | null;
  memory: string;
  isActive: boolean;
}

export interface BotEditorSlideOverProps {
  open: Signal<boolean>;
  initial: BotRow | null;
  toolsCatalog?: ToolCatalogItem[];
  saving: Signal<boolean>;
  saveError?: Signal<string | null>;
  onSave$: PropFunction<(payload: BotEditorSavePayload) => void>;
  onDeleted$?: PropFunction<(id: string) => void>;
  onMemoryCleared$?: PropFunction<(updated: BotRow) => void>;
}

function toLocalSlug(s: string): string {
  return s
    .trim()
    .replace(/^@+/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export const BotEditorSlideOver = component$<BotEditorSlideOverProps>((props) => {
  useStyles$(STYLES);

  const activeTab = useSignal<"general" | "tools" | "memory">("general");
  const errorMsg = useSignal<string | null>(null);
  const confirmDelete = useSignal(false);
  const busySub = useSignal(false);
  const cmsHubs = useSignal<CmsRow[]>(getCachedCmsList() || []);
  const selectedTools = useSignal<string[]>([]);

  const state = useStore({
    id: "" as string,
    name: "",
    slug: "",
    slugEdited: false,
    role: "",
    description: "",
    domain: "all",
    provider: "openrouter",
    model: "google/gemini-2.5-flash",
    systemPrompt: "",
    approvalMode: "ask" as "ask" | "always_ask" | "auto",
    cmsSlug: "",
    imageUrl: "",
    memory: "",
    isActive: true,
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const isOpen = track(() => props.open.value);
    const initial = track(() => props.initial);
    if (!isOpen) return;

    activeTab.value = "general";
    errorMsg.value = null;
    if (props.saveError) props.saveError.value = null;
    confirmDelete.value = false;

    if (cmsHubs.value.length === 0) {
      try {
        const list = await listCms();
        cmsHubs.value = list || [];
        if (list?.length) setCachedCmsList(list);
      } catch {
        /* ignore */
      }
    }

    if (initial) {
      state.id = initial.id;
      state.name = initial.name || "";
      state.slug = initial.slug || toLocalSlug(initial.name || "");
      state.slugEdited = true;
      state.role = initial.role || "";
      state.description = initial.description || "";
      state.domain = initial.domain || "all";
      state.provider = initial.provider || "openrouter";
      state.model = initial.model || "google/gemini-2.5-flash";
      state.systemPrompt = initial.system_prompt || "";
      state.approvalMode =
        initial.approval_mode === "auto" || initial.approval_mode === "always_ask"
          ? initial.approval_mode
          : "ask";
      state.cmsSlug = initial.cms_slug || "";
      state.imageUrl = initial.image_url || "";
      state.memory = initial.memory || "";
      state.isActive = Number(initial.is_active) === 1 || initial.is_active === true;
      try {
        const parsed = initial.allowed_tools ? JSON.parse(initial.allowed_tools) : [];
        selectedTools.value = Array.isArray(parsed) ? parsed : [];
      } catch {
        selectedTools.value = [];
      }
    } else {
      state.id = "";
      state.name = "";
      state.slug = "";
      state.slugEdited = false;
      state.role = "";
      state.description = "";
      state.domain = "all";
      state.provider = "openrouter";
      state.model = "google/gemini-2.5-flash";
      state.systemPrompt = "";
      state.approvalMode = "ask";
      state.cmsSlug = "";
      state.imageUrl = "";
      state.memory = "";
      state.isActive = true;
      selectedTools.value = [];
    }
  });

  const hostedProviders = AGENT_PROVIDER_OPTIONS.filter((p) => !p.id.startsWith("cli_"));
  const modelsForProvider =
    AGENT_MODEL_OPTIONS[state.provider] || AGENT_MODEL_OPTIONS.openrouter || [];

  const handleSubmit$ = $(async () => {
    errorMsg.value = null;
    if (props.saveError) props.saveError.value = null;
    if (!state.name.trim()) {
      errorMsg.value = "Bot name is required.";
      activeTab.value = "general";
      return;
    }
    if (state.memory.length > 4000) {
      errorMsg.value = "Memory exceeds 4,000 characters — condense it first.";
      activeTab.value = "memory";
      return;
    }
    const matchedHub = cmsHubs.value.find(
      (h) => h.slug === state.cmsSlug || h.id === state.cmsSlug,
    );

    await props.onSave$({
      id: state.id || undefined,
      name: state.name.trim(),
      slug: toLocalSlug(state.slug || state.name),
      description: state.description.trim(),
      role: state.role.trim(),
      domain: state.domain || "all",
      provider: state.provider || "openrouter",
      model: state.model || "google/gemini-2.5-flash",
      systemPrompt: state.systemPrompt,
      allowedTools: [...selectedTools.value],
      approvalMode: state.approvalMode,
      cmsId: matchedHub?.id || null,
      cmsSlug: state.cmsSlug.trim() || null,
      imageUrl: state.imageUrl.trim() || null,
      memory: state.memory,
      isActive: state.isActive,
    });
  });

  const handleForgetAll$ = $(async () => {
    if (!state.id) {
      state.memory = "";
      return;
    }
    busySub.value = true;
    errorMsg.value = null;
    try {
      const updated = await clearBotMemory(state.id);
      state.memory = "";
      if (props.onMemoryCleared$) await props.onMemoryCleared$(updated);
    } catch (err: any) {
      errorMsg.value = err?.message || String(err);
    } finally {
      busySub.value = false;
    }
  });

  const handleDeleteBot$ = $(async () => {
    if (!state.id) return;
    if (!confirmDelete.value) {
      confirmDelete.value = true;
      return;
    }
    busySub.value = true;
    try {
      await deleteBot(state.id);
      props.open.value = false;
      if (props.onDeleted$) await props.onDeleted$(state.id);
    } catch (err: any) {
      errorMsg.value = err?.message || String(err);
    } finally {
      busySub.value = false;
    }
  });

  return (
    <SlideOver
      open={props.open}
      title={state.id ? `Edit ${state.name || "Bot"}` : "New Bot"}
      subtitle="App-only teammate with its own tools, instructions & persistent memory"
      width="600px"
    >
      <div class="bes-form">
        <div class="bes-tabs">
          <button
            type="button"
            class={`bes-tab ${activeTab.value === "general" ? "bes-tab-active" : ""}`}
            onClick$={() => {
              activeTab.value = "general";
            }}
          >
            Profile & Role
          </button>
          <button
            type="button"
            class={`bes-tab ${activeTab.value === "tools" ? "bes-tab-active" : ""}`}
            onClick$={() => {
              activeTab.value = "tools";
            }}
          >
            <LuWrench style="width:0.8rem;height:0.8rem;" /> Tools ({selectedTools.value.length})
          </button>
          <button
            type="button"
            class={`bes-tab ${activeTab.value === "memory" ? "bes-tab-active" : ""}`}
            onClick$={() => {
              activeTab.value = "memory";
            }}
          >
            <LuBrain style="width:0.8rem;height:0.8rem;" /> Memory ({state.memory.length})
          </button>
        </div>

        {activeTab.value === "general" ? (
          <>
            <div class="bes-hero">
              <BotAvatar
                botId={state.id || state.slug || state.name || "new-bot"}
                name={state.name || "New Bot"}
                imageUrl={state.imageUrl || null}
                size={52}
                rounded={16}
              />
              <div style="flex:1;display:flex;flex-direction:column;gap:0.3rem;">
                <label class="bes-label">Avatar Image URL (optional)</label>
                <input
                  class="bes-input"
                  value={state.imageUrl}
                  placeholder="https://... (leave blank for deterministic SVG avatar)"
                  onInput$={(_, el) => {
                    state.imageUrl = el.value;
                  }}
                />
              </div>
            </div>

            <div class="bes-row-2">
              <div class="bes-group">
                <label class="bes-label">Name</label>
                <input
                  class="bes-input"
                  value={state.name}
                  placeholder="e.g. Stock Manager"
                  onInput$={(_, el) => {
                    state.name = el.value;
                    if (!state.slugEdited) {
                      state.slug = toLocalSlug(el.value);
                    }
                  }}
                />
              </div>
              <div class="bes-group">
                <label class="bes-label">Handle (@slug)</label>
                <input
                  class="bes-input"
                  value={state.slug}
                  placeholder="stock-manager"
                  onInput$={(_, el) => {
                    state.slugEdited = true;
                    state.slug = toLocalSlug(el.value);
                  }}
                />
              </div>
            </div>

            <div class="bes-row-2">
              <div class="bes-group">
                <label class="bes-label">One-line Role</label>
                <input
                  class="bes-input"
                  value={state.role}
                  placeholder="Inventory & receiving specialist"
                  onInput$={(_, el) => {
                    state.role = el.value;
                  }}
                />
              </div>
              <div class="bes-group">
                <label class="bes-label">Domain</label>
                <select
                  class="bes-select"
                  value={state.domain}
                  onChange$={(_, el) => {
                    state.domain = el.value;
                  }}
                >
                  <option value="all">All Domains</option>
                  <option value="inbox">Inbox</option>
                  <option value="crm">CRM</option>
                  <option value="shop">Shop & Inventory</option>
                  <option value="content">Content</option>
                  <option value="pages">Pages</option>
                  <option value="social">Social</option>
                  <option value="domains">Domains</option>
                </select>
              </div>
            </div>

            <div class="bes-row-2">
              <div class="bes-group">
                <label class="bes-label">App Tag (optional CMS / hub grouping)</label>
                <select
                  class="bes-select"
                  value={state.cmsSlug}
                  onChange$={(_, el) => {
                    state.cmsSlug = el.value;
                  }}
                >
                  <option value="">None</option>
                  <option value="shop">Shop</option>
                  <option value="crm">CRM</option>
                  <option value="inbox">Inbox</option>
                  <option value="social">Social</option>
                  <option value="blog">Blog</option>
                  <option value="docs">Docs</option>
                  <option value="guides">Guides</option>
                  {cmsHubs.value
                    .filter(
                      (h) =>
                        !["shop", "crm", "inbox", "social", "blog", "docs", "guides"].includes(
                          h.slug,
                        ),
                    )
                    .map((hub) => (
                      <option key={hub.id} value={hub.slug}>
                        {hub.title || hub.slug}
                      </option>
                    ))}
                </select>
              </div>

              <div class="bes-group">
                <label class="bes-label">Approval Mode</label>
                <select
                  class="bes-select"
                  value={state.approvalMode}
                  onChange$={(_, el) => {
                    state.approvalMode = el.value as "ask" | "always_ask" | "auto";
                  }}
                >
                  <option value="ask">Ask before sending / publishing (Recommended)</option>
                  <option value="always_ask">Always ask on every write</option>
                  <option value="auto">Auto-run all permitted tools</option>
                </select>
              </div>
            </div>

            <div class="bes-row-2">
              <div class="bes-group">
                <label class="bes-label">Provider</label>
                <select
                  class="bes-select"
                  value={state.provider}
                  onChange$={(_, el) => {
                    state.provider = el.value;
                    const first = (AGENT_MODEL_OPTIONS[el.value] || [])[0];
                    if (first) state.model = first.id;
                  }}
                >
                  {hostedProviders.map((prov) => (
                    <option key={prov.id} value={prov.id}>
                      {prov.name}
                    </option>
                  ))}
                </select>
              </div>
              <div class="bes-group">
                <label class="bes-label">Model</label>
                <select
                  class="bes-select"
                  value={state.model}
                  onChange$={(_, el) => {
                    state.model = el.value;
                  }}
                >
                  {modelsForProvider.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div class="bes-group">
              <label class="bes-label">Instructions (System Prompt)</label>
              <textarea
                class="bes-textarea"
                value={state.systemPrompt}
                placeholder="Tell this bot how to behave, what to prioritize, and when to confirm before acting..."
                onInput$={(_, el) => {
                  state.systemPrompt = el.value;
                }}
              />
            </div>

            <div class="bes-group">
              <label class="bes-label">Short Description</label>
              <input
                class="bes-input"
                value={state.description}
                placeholder="Shown on starter cards & tooltips"
                onInput$={(_, el) => {
                  state.description = el.value;
                }}
              />
            </div>

            <label class="bes-toggle-row">
              <span>Show in active Bots roster (uncheck to pause/hide without deleting chats)</span>
              <input
                type="checkbox"
                checked={state.isActive}
                onChange$={(_, el) => {
                  state.isActive = el.checked;
                }}
              />
            </label>
          </>
        ) : activeTab.value === "tools" ? (
          <div class="bes-group">
            <div class="bes-hint">
              Select the tools this bot may use. Leaving all unchecked allows tools in its selected domain ({state.domain}). `bot_memory_update` is always included.
            </div>
            <AgentToolsPicker
              tools={props.toolsCatalog}
              selectedTools={selectedTools}
              mode="picker"
            />
          </div>
        ) : (
          <div class="bes-group">
            <div class="bes-label-row">
              <label class="bes-label">
                Saved Bot Memory ({state.memory.length} / 4,000 chars)
              </label>
              <button
                type="button"
                class="bes-btn bes-btn-danger"
                disabled={busySub.value || !state.memory}
                onClick$={handleForgetAll$}
              >
                <LuEraser style="width:0.8rem;height:0.8rem;" /> Forget Everything
              </button>
            </div>
            <textarea
              class="bes-textarea"
              style="min-height:220px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:0.78rem;"
              value={state.memory}
              placeholder="Markdown memory maintained by this bot (preferences, recurring context, decisions — never secrets or live stock counts)..."
              onInput$={(_, el) => {
                state.memory = el.value;
              }}
            />
            <span class="bes-hint">
              One bot&apos;s memory is never shared with other bots or sent to Cloud Workers.
            </span>
          </div>
        )}

        {(errorMsg.value || props.saveError?.value) && (
          <div class="bes-err" style="padding:0.55rem 0.75rem;border-radius:7px;border:1px solid rgba(239,68,68,0.4);background:rgba(239,68,68,0.09);">
            {errorMsg.value || props.saveError?.value}
          </div>
        )}
      </div>

      <div q:slot="footer" class="bes-footer">
        {state.id ? (
          <button
            type="button"
            class="bes-btn bes-btn-danger"
            disabled={busySub.value || props.saving.value}
            onClick$={handleDeleteBot$}
          >
            <LuTrash2 style="width:0.82rem;height:0.82rem;" />
            {confirmDelete.value ? "Confirm Archive" : "Archive"}
          </button>
        ) : (
          <div />
        )}
        <div class="bes-footer-right">
          <button
            type="button"
            class="bes-btn bes-cancel-btn"
            disabled={props.saving.value}
            onClick$={() => {
              props.open.value = false;
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            class="bes-btn bes-btn-primary"
            disabled={props.saving.value}
            onClick$={handleSubmit$}
          >
            <LuSave style="width:0.85rem;height:0.85rem;" />
            {props.saving.value ? "Saving..." : state.id ? "Save Bot" : "Create Bot"}
          </button>
        </div>
      </div>
    </SlideOver>
  );
});
