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
import { LuSave, LuTrash2, LuEraser, LuWrench, LuBrain, LuClock, LuImage, LuX } from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import { MediaPickerModal, type MediaItem } from "~/components/media/MediaPickerModal";
import { AgentToolsPicker, type ToolCatalogItem } from "./AgentToolsPicker";
import { BotAvatar } from "./BotAvatar";
import { CRON_PRESETS } from "~/components/automations/templates";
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
    background: var(--field-fill, var(--surface-1));
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 0.5rem 0.7rem;
    color: var(--text-primary);
    font-size: 0.85rem;
    font-family: inherit;
  }
  .bes-input, .bes-select {
    height: 38px;
    line-height: 1.25;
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
  .bes-switch-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.75rem 1rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--surface-3);
  }
  .bes-switch-title {
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--text-primary);
  }
  .bes-switch-sub {
    font-size: 0.75rem;
    color: var(--text-secondary);
    margin-top: 2px;
  }
  .bes-switch {
    width: 2.75rem;
    height: 1.5rem;
    border-radius: 9999px;
    border: none;
    cursor: pointer;
    background: var(--border);
    position: relative;
    transition: background 200ms ease;
    flex-shrink: 0;
  }
  .bes-switch[aria-checked="true"] {
    background: var(--accent);
  }
  .bes-switch:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .bes-switch-thumb {
    position: absolute;
    top: 0.1875rem;
    left: 0.1875rem;
    width: 1.125rem;
    height: 1.125rem;
    background: #ffffff;
    border-radius: 9999px;
    transition: left 200ms ease;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
  }
  .bes-switch[aria-checked="true"] .bes-switch-thumb {
    left: 1.3125rem;
    background: var(--button-primary-text, #ffffff);
  }
  .bes-tabs {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.25rem;
    border-radius: 8px;
    background: transparent;
    border: 1px solid var(--border);
    overflow-x: auto;
    scrollbar-width: none;
  }
  .bes-tabs::-webkit-scrollbar {
    display: none;
  }
  .bes-tab {
    flex: 1 1 auto;
    min-width: 0;
    height: 2rem;
    padding: 0 0.55rem;
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.79rem;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
  }
  .bes-tab-desktop-only {
    display: inline;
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
    padding: 0.85rem 1.5rem;
    border-top: 1px solid var(--border);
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
    .bes-tabs {
      gap: 0.15rem;
      padding: 0.2rem;
    }
    .bes-tab {
      flex: 1 1 auto;
      padding: 0 0.3rem;
      gap: 0.22rem;
      font-size: 0.72rem;
    }
    .bes-tab-desktop-only {
      display: none;
    }
    .bes-row-2 {
      grid-template-columns: 1fr;
    }
    .bes-footer {
      padding: 0.75rem 1rem;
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
  triggerType: "manual" | "cron";
  scheduleCron: string | null;
  scheduleTz: string | null;
  userPrompt: string | null;
  isPublished: boolean;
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

  const activeTab = useSignal<"general" | "routine" | "tools" | "memory">("general");
  const errorMsg = useSignal<string | null>(null);
  const confirmDelete = useSignal(false);
  const busySub = useSignal(false);
  const mediaPickerOpen = useSignal(false);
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
    triggerType: "manual" as "manual" | "cron",
    scheduleCron: "0 9 * * *",
    scheduleTz: "",
    userPrompt: "",
    isPublished: false,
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
      state.triggerType =
        initial.trigger_type === "cron" || initial.trigger_type === "schedule"
          ? "cron"
          : "manual";
      state.scheduleCron = initial.schedule_cron || "0 9 * * *";
      state.scheduleTz = initial.schedule_tz || "";
      state.userPrompt = initial.user_prompt || "";
      state.isPublished = Number(initial.is_published) === 1;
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
      state.triggerType = "manual";
      state.scheduleCron = "0 9 * * *";
      state.scheduleTz = "";
      state.userPrompt = "";
      state.isPublished = false;
      selectedTools.value = [];
    }
  });

  const hostedProviders = AGENT_PROVIDER_OPTIONS.filter((p) => !p.id.startsWith("cli_"));
  const modelsForProvider =
    AGENT_MODEL_OPTIONS[state.provider] || AGENT_MODEL_OPTIONS.openrouter || [];
  const isCliProvider =
    state.provider.startsWith("cli:") || state.provider.startsWith("cli_");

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
    const cronClean = state.scheduleCron.trim();
    if (state.triggerType === "cron" && cronClean.split(/\s+/).length !== 5) {
      errorMsg.value = "Routine cron expression must have 5 fields (e.g. '0 9 * * *').";
      activeTab.value = "routine";
      return;
    }
    const matchedHub = cmsHubs.value.find(
      (h) => h.slug === state.cmsSlug || h.id === state.cmsSlug,
    );
    const cliMode = state.provider.startsWith("cli:") || state.provider.startsWith("cli_");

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
      triggerType: state.triggerType,
      scheduleCron: cronClean || null,
      scheduleTz: state.scheduleTz.trim() || null,
      userPrompt: state.userPrompt.trim() || null,
      isPublished: state.triggerType === "cron" && state.isActive && !cliMode ? state.isPublished : false,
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
    <>
    <SlideOver
      open={props.open}
      title={state.id ? `Edit ${state.name || "Bot"}` : "New Bot"}
      subtitle="Teammate with custom tools, instructions, persistent memory & optional routines"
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
            Profile<span class="bes-tab-desktop-only"> &amp; Role</span>
          </button>
          <button
            type="button"
            class={`bes-tab ${activeTab.value === "routine" ? "bes-tab-active" : ""}`}
            onClick$={() => {
              activeTab.value = "routine";
            }}
          >
            <LuClock style="width:0.8rem;height:0.8rem;flex-shrink:0;" />{" "}
            <span>
              Routine
              {state.triggerType === "cron" && (
                <span class="bes-tab-desktop-only"> (Scheduled)</span>
              )}
            </span>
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
              <button
                type="button"
                onClick$={() => {
                  mediaPickerOpen.value = true;
                }}
                title="Choose image from Media Library"
                style="padding:0;border:none;background:transparent;cursor:pointer;display:inline-flex;flex-shrink:0;border-radius:16px;"
              >
                <BotAvatar
                  botId={state.id || state.slug || state.name || "new-bot"}
                  name={state.name || "New Bot"}
                  imageUrl={state.imageUrl || null}
                  size={52}
                  rounded={16}
                />
              </button>
              <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:0.3rem;">
                <label class="bes-label">Avatar Image (optional)</label>
                <div style="display:flex;align-items:center;gap:0.45rem;">
                  <button
                    type="button"
                    class="bes-btn"
                    style="height:38px;flex-shrink:0;"
                    onClick$={() => {
                      mediaPickerOpen.value = true;
                    }}
                  >
                    <LuImage style="width:0.85rem;height:0.85rem;" />
                    {state.imageUrl ? "Change Image" : "Select Image"}
                  </button>
                  <input
                    class="bes-input"
                    value={state.imageUrl}
                    placeholder="Or paste https://... (blank for SVG avatar)"
                    onInput$={(_, el) => {
                      state.imageUrl = el.value;
                    }}
                  />
                  {state.imageUrl && (
                    <button
                      type="button"
                      class="bes-btn"
                      style="height:38px;width:38px;padding:0;flex-shrink:0;"
                      title="Remove image"
                      onClick$={() => {
                        state.imageUrl = "";
                      }}
                    >
                      <LuX style="width:0.85rem;height:0.85rem;" />
                    </button>
                  )}
                </div>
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

            <div class="bes-switch-card">
              <div>
                <div class="bes-switch-title">Active in Bots Roster</div>
                <div class="bes-switch-sub">
                  Show this bot in your active roster &amp; allow scheduled runs
                </div>
              </div>
              <button
                type="button"
                class="bes-switch"
                role="switch"
                aria-checked={state.isActive}
                onClick$={() => {
                  state.isActive = !state.isActive;
                  if (!state.isActive) {
                    state.isPublished = false;
                  }
                }}
              >
                <span class="bes-switch-thumb" />
              </button>
            </div>

            <div class="bes-switch-card">
              <div>
                <div class="bes-switch-title">Publish to Cloud Workflows</div>
                <div class="bes-switch-sub">
                  {isCliProvider
                    ? "Unavailable for CLI providers — runs locally while app is open"
                    : state.isPublished
                      ? `Runs 24/7 on Cloudflare Cron (${state.scheduleCron || "0 9 * * *"})`
                      : "Keep off to run only in this app (private Bot Memory stays local)"}
                </div>
              </div>
              <button
                type="button"
                class="bes-switch"
                role="switch"
                aria-checked={state.isPublished && !isCliProvider}
                disabled={isCliProvider || !state.isActive}
                onClick$={() => {
                  const next = !state.isPublished;
                  state.isPublished = next;
                  if (next) {
                    state.triggerType = "cron";
                    if (!state.scheduleCron.trim()) {
                      state.scheduleCron = "0 9 * * *";
                    }
                  }
                }}
              >
                <span class="bes-switch-thumb" />
              </button>
            </div>
          </>
        ) : activeTab.value === "routine" ? (
          <div class="bes-group" style="gap:0.85rem;">
            <div class="bes-row-2">
              <div class="bes-group">
                <label class="bes-label">Routine Schedule Mode</label>
                <select
                  class="bes-select"
                  value={state.triggerType}
                  onChange$={(_, el) => {
                    state.triggerType = el.value === "cron" ? "cron" : "manual";
                    if (state.triggerType !== "cron") {
                      state.isPublished = false;
                    }
                  }}
                >
                  <option value="manual">Manual only (chat on demand)</option>
                  <option value="cron">Scheduled Routine (Cron)</option>
                </select>
              </div>

              <div class="bes-group">
                <label class="bes-label">Timezone (optional)</label>
                <input
                  class="bes-input"
                  value={state.scheduleTz}
                  disabled={state.triggerType !== "cron"}
                  placeholder="Profile default (e.g. America/New_York, UTC)"
                  onInput$={(_, el) => {
                    state.scheduleTz = el.value;
                  }}
                />
              </div>
            </div>

            {state.triggerType === "cron" ? (
              <>
                <div class="bes-row-2">
                  <div class="bes-group">
                    <label class="bes-label">Preset</label>
                    <select
                      class="bes-select"
                      value={
                        CRON_PRESETS.some((p) => p.cron === state.scheduleCron)
                          ? state.scheduleCron
                          : ""
                      }
                      onChange$={(_, el) => {
                        if (el.value) state.scheduleCron = el.value;
                      }}
                    >
                      <option value="">Custom cron</option>
                      {CRON_PRESETS.map((p) => (
                        <option key={p.cron} value={p.cron}>
                          {`${p.label} (${p.cron})`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div class="bes-group">
                    <label class="bes-label">Cron Expression (5-field)</label>
                    <input
                      class="bes-input"
                      value={state.scheduleCron}
                      placeholder="0 9 * * *"
                      onInput$={(_, el) => {
                        state.scheduleCron = el.value;
                      }}
                    />
                  </div>
                </div>

                <div class="bes-group">
                  <label class="bes-label">Routine Prompt (sent each scheduled run)</label>
                  <textarea
                    class="bes-textarea"
                    value={state.userPrompt}
                    placeholder="e.g. Check low stock items and unread priority threads, draft any needed follow-ups, and post a brief summary."
                    onInput$={(_, el) => {
                      state.userPrompt = el.value;
                    }}
                  />
                </div>

                <div class="bes-switch-card">
                  <div>
                    <div class="bes-switch-title">Publish to Cloud Workflows</div>
                    <div class="bes-switch-sub">
                      Run this schedule 24/7 on Cloudflare even when the desktop app is closed
                    </div>
                  </div>
                  <button
                    type="button"
                    class="bes-switch"
                    role="switch"
                    aria-checked={state.isPublished && !isCliProvider}
                    disabled={isCliProvider || !state.isActive}
                    onClick$={() => {
                      state.isPublished = !state.isPublished;
                    }}
                  >
                    <span class="bes-switch-thumb" />
                  </button>
                </div>

                <span class="bes-hint">
                  {isCliProvider
                    ? "CLI bots run locally in background only while the desktop app is open."
                    : !state.isActive
                      ? "Bot is paused — turn on Active in Bots Roster before activating its schedule."
                      : state.isPublished
                        ? "Collision-proof Cloud mode: your deployed Cloudflare Worker runs this cron 24/7, while the local desktop ticker skips it. Note: private Bot Memory stays app-only and is not sent to Cloud Workers."
                        : "Local App-Background mode: runs automatically every minute when due while BusinessKit is open, using this bot's full instructions and private memory."}
                </span>
              </>
            ) : (
              <span class="bes-hint">
                Switch to &ldquo;Scheduled Routine (Cron)&rdquo; to run this bot automatically either in the desktop app background or on Cloudflare Workflows.
              </span>
            )}
          </div>
        ) : activeTab.value === "tools" ? (
          <div class="bes-group">
            <div class="bes-hint">
              Select the tools this bot may use. Leaving all unchecked allows tools in its selected domain ({state.domain}). `bot_memory_update` is always included.
            </div>
            <AgentToolsPicker
              tools={props.toolsCatalog}
              selectedTools={selectedTools}
              domainContext={state.domain}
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
    <MediaPickerModal
      open={mediaPickerOpen}
      filterType="image"
      zIndex={120}
      onSelected$={$((media: MediaItem) => {
        const selectedUrl = media.url || media.local_url || "";
        if (selectedUrl) {
          state.imageUrl = selectedUrl;
        }
      })}
    />
    </>
  );
});
