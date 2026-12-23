// src/components/agents/CommandSelector.tsx
// Reusable Command Selector popover used by ChatCompose and CliCompose.
// Features:
// - Frozen / Sticky, compact, horizontally scrollable category header tabs
// - Segmented Content hub toggle (Blog, Newsletter, Docs, Guides & custom CMS hubs) inside Content tab
// - Filtered commands list merging built-in & user-created custom commands
// - Immediate insertion into composer via onSelectCommand$

import {
  component$,
  $,
  useSignal,
  useVisibleTask$,
  useStyles$,
  type Signal,
  type PropFunction,
} from "@builder.io/qwik";
import {
  LuPackage,
  LuPenTool,
  LuLaptop,
  LuCpu,
  LuUsers,
  LuLayers,
  LuFileText,
  LuSparkles,
  LuUserCheck,
  LuArrowRight,
  LuShare2,
  LuMail,
  LuZap,
  LuBot,
  LuClipboardList,
} from "@qwikest/icons/lucide";
import { useAppContext } from "~/lib/app-context";
import { listAgentCommands, listCms } from "~/lib/ipc";
import {
  getCachedCommandsList,
  setCachedCommandsList,
  getCachedCmsList,
  setCachedCmsList,
} from "~/lib/agent-config";
import type { AgentCommand, CmsRow } from "~/lib/types";
import {
  PRIMARY_CONTENT_SLUGS,
  SLASH_CATEGORIES,
  SLASH_COMMANDS,
  commandMatchesCmsToggle,
  getCommandInputText,
  getContentCmsHubs,
  getContentStarterPresentation,
  inferCommandCmsSlugSmart,
  isDomainAvailable,
  type SlashCommandItem,
} from "./agent-commands";
import { ContentCmsToggle } from "./ContentCmsToggle";

const STYLES = `
  .bk-cmd-selector-popover {
    position: absolute;
    left: 0;
    bottom: calc(100% + 8px);
    width: 340px;
    max-width: calc(100vw - 2rem);
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.22);
    z-index: 100;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  .bk-cmd-selector-header {
    position: sticky;
    top: 0;
    z-index: 10;
    background: var(--surface-3);
    padding: 4px 6px;
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    gap: 4px;
    overflow-x: auto;
    overflow-y: hidden;
    white-space: nowrap;
    scrollbar-width: none;
    -ms-overflow-style: none;
    flex-shrink: 0;
  }

  .bk-cmd-selector-header::-webkit-scrollbar {
    display: none;
  }

  .bk-cmd-cms-subheader {
    padding: 6px 6px 2px;
    background: var(--surface-2);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .bk-cmd-cms-subheader .bk-cms-tab-item.active {
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08) !important;
    border: none !important;
    outline: none !important;
  }

  .bk-cmd-tab-btn {
    flex-shrink: 0;
    white-space: nowrap;
    padding: 0 0.55rem;
    height: 26px;
    border-radius: 0.375rem;
    font-size: 0.75rem;
    font-weight: 500;
    border: none;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    transition: all 0.15s ease;
    text-transform: capitalize;
  }

  .bk-cmd-tab-btn.active {
    background: var(--surface-2);
    color: var(--text-primary);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
    font-weight: 600;
  }

  .bk-cmd-tab-btn.inactive {
    background: transparent;
    color: var(--text-secondary);
  }

  .bk-cmd-tab-btn.inactive:hover {
    color: var(--text-primary);
    background: rgba(255, 255, 255, 0.04);
  }

  .bk-cmd-list {
    overflow-y: auto;
    max-height: 240px;
    padding: 0.375rem;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .bk-cmd-item-btn {
    width: 100%;
    text-align: left;
    padding: 0.45rem 0.55rem;
    border-radius: 0.375rem;
    border: 1px solid transparent;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.625rem;
    transition: all 0.15s ease;
    background: transparent;
    color: var(--text-secondary);
    box-sizing: border-box;
  }

  .bk-cmd-item-btn:hover {
    background: var(--surface-3);
    color: var(--text-primary);
  }
`;

export interface CommandSelectorProps {
  isOpen: Signal<boolean>;
  slashTab: Signal<string>;
  onSelectCommand$: PropFunction<(cmdSlash: string, cmdId: string) => void>;
  /** Optional custom styling override for popover wrapper */
  style?: string;
}

export const CommandSelector = component$<CommandSelectorProps>((props) => {
  useStyles$(STYLES);

  // All Qwik hooks MUST execute unconditionally before early returns
  const appCtx = useAppContext();
  const containerRef = useSignal<HTMLDivElement>();
  const liveCommands = useSignal<AgentCommand[]>(getCachedCommandsList() || []);
  const cmsList = useSignal<CmsRow[]>(getCachedCmsList() || []);
  const selectedContentCms = useSignal<string>("all");

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track, cleanup }) => {
    const opened = track(() => props.isOpen.value);
    if (!opened) return;

    const handlePointerDown = (ev: Event) => {
      const target = ev.target as Element | null;
      if (!target) return;
      if (containerRef.value && containerRef.value.contains(target)) return;
      if (target.closest('[data-agent-popover="true"]')) return;
      if (target.closest('[data-agent-trigger="true"]')) return;
      props.isOpen.value = false;
    };

    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        props.isOpen.value = false;
      }
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);
    cleanup(() => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
    });

    const cachedCmds = getCachedCommandsList();
    if (cachedCmds && cachedCmds.length > 0) {
      liveCommands.value = cachedCmds;
    } else {
      listAgentCommands()
        .then((rows) => {
          if (Array.isArray(rows)) {
            liveCommands.value = rows;
            setCachedCommandsList(rows);
          }
        })
        .catch(() => {});
    }

    const cachedCms = getCachedCmsList();
    if (cachedCms && cachedCms.length > 0) {
      cmsList.value = cachedCms;
    } else {
      listCms()
        .then((rows) => {
          if (Array.isArray(rows)) {
            cmsList.value = rows;
            setCachedCmsList(rows);
          }
        })
        .catch(() => {});
    }
  });

  if (!props.isOpen.value) return null;

  const installed = appCtx.installedApps.value;
  const availableCategories = SLASH_CATEGORIES
    .filter((c) => isDomainAvailable(c.id, installed))
    .sort((a, b) => {
      if (a.id === "system") return 1;
      if (b.id === "system") return -1;
      return 0;
    });

  // If current tab is not available, default to first available
  const activeTab = availableCategories.some((c) => c.id === props.slashTab.value)
    ? props.slashTab.value
    : availableCategories[0]?.id || "crm";

  // Merge live DB commands (including user custom commands) with fallback SLASH_COMMANDS
  const mergedCommands: SlashCommandItem[] = [];
  const seenSlash = new Set<string>();

  for (const lc of liveCommands.value) {
    const primaryCat =
      lc.cmsId || lc.cmsSlug
        ? "content"
        : (lc.domainTags[0] || "crm").toLowerCase();
    const key = lc.slash.toLowerCase();
    if (seenSlash.has(key)) continue;
    seenSlash.add(key);
    mergedCommands.push({
      id: lc.id,
      slash: lc.slash,
      name: lc.name,
      desc: lc.description || `Run ${lc.slash}`,
      category: primaryCat,
      requiredTools: lc.requiredTools,
      cmsId: lc.cmsId,
      cmsSlug: lc.cmsSlug,
      promptTemplate: lc.promptTemplate,
    });
  }

  for (const sc of SLASH_COMMANDS) {
    const key = sc.slash.toLowerCase();
    if (seenSlash.has(key)) continue;
    seenSlash.add(key);
    mergedCommands.push(sc);
  }

  const allContentHubs = getContentCmsHubs(cmsList.value);
  const contentCommandsAll = mergedCommands.filter((c) => c.category === "content");
  const targetedSlugs = new Set<string>();
  for (const c of contentCommandsAll) {
    const inferred = inferCommandCmsSlugSmart(c, allContentHubs);
    if (inferred) targetedSlugs.add(inferred);
  }
  const visibleContentHubs = allContentHubs.filter(
    (h) =>
      (PRIMARY_CONTENT_SLUGS as readonly string[]).includes(h.slug) ||
      h.isCustom ||
      targetedSlugs.has(h.slug)
  );

  const availableCommands = mergedCommands.filter((cmd) => {
    if (cmd.category !== activeTab || !isDomainAvailable(cmd.category, installed)) {
      return false;
    }
    if (activeTab === "content") {
      return commandMatchesCmsToggle(cmd, selectedContentCms.value, allContentHubs);
    }
    return true;
  });

  return (
    <div
      ref={containerRef}
      data-agent-popover="true"
      class="bk-cmd-selector-popover"
      style={props.style}
    >
      {/* Horizontally scrollable, compact, frozen/sticky category tabs header */}
      <div class="bk-cmd-selector-header">
        {availableCategories.map((c) => {
          const isActive = activeTab === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick$={$(() => (props.slashTab.value = c.id))}
              class={`bk-cmd-tab-btn ${isActive ? "active" : "inactive"}`}
              title={c.name}
            >
              {c.id === "shop" ? (
                <LuPackage style="width:0.75rem;height:0.75rem;flex-shrink:0;" />
              ) : c.id === "content" ? (
                <LuPenTool style="width:0.75rem;height:0.75rem;flex-shrink:0;" />
              ) : c.id === "pages" ? (
                <LuLaptop style="width:0.75rem;height:0.75rem;flex-shrink:0;" />
              ) : c.id === "forms" ? (
                <LuClipboardList style="width:0.75rem;height:0.75rem;flex-shrink:0;" />
              ) : c.id === "social" ? (
                <LuShare2 style="width:0.75rem;height:0.75rem;flex-shrink:0;" />
              ) : c.id === "inbox" ? (
                <LuMail style="width:0.75rem;height:0.75rem;flex-shrink:0;" />
              ) : c.id === "agents" ? (
                <LuBot style="width:0.75rem;height:0.75rem;flex-shrink:0;" />
              ) : c.id === "automation" ? (
                <LuZap style="width:0.75rem;height:0.75rem;flex-shrink:0;" />
              ) : c.id === "system" ? (
                <LuCpu style="width:0.75rem;height:0.75rem;flex-shrink:0;" />
              ) : (
                <LuUsers style="width:0.75rem;height:0.75rem;flex-shrink:0;" />
              )}
              <span>{c.name}</span>
            </button>
          );
        })}
      </div>

      {/* Sub-header toggle for Content hubs (All | Blog | Newsletter | Docs | Guides | Custom) */}
      {activeTab === "content" && (
        <div class="bk-cmd-cms-subheader">
          <ContentCmsToggle
            compact
            hubs={visibleContentHubs}
            activeSlug={selectedContentCms.value}
            onSelect$={$((slug: string) => {
              selectedContentCms.value = slug;
            })}
          />
        </div>
      )}

      {/* Commands List for Active Category */}
      <div class="bk-cmd-list">
        {availableCommands.length === 0 ? (
          <div style="padding: 1rem; text-align: center; font-size: 0.75rem; color: var(--text-tertiary);">
            No commands available
          </div>
        ) : (
          availableCommands.map((cmd) => {
            const presentation =
              activeTab === "content"
                ? getContentStarterPresentation(cmd, selectedContentCms.value, allContentHubs)
                : {
                    cmdText:
                      cmd.promptTemplate && cmd.promptTemplate.trim().length > 0
                        ? cmd.promptTemplate
                        : getCommandInputText(cmd.slash),
                    title: cmd.name,
                    desc: cmd.desc,
                  };

            return (
              <button
                key={cmd.id + presentation.cmdText}
                type="button"
                onClick$={$(() => {
                  props.isOpen.value = false;
                  props.onSelectCommand$(presentation.cmdText, cmd.id);
                })}
                class="bk-cmd-item-btn"
              >
                <div style="display:flex;align-items:center;gap:0.5rem;min-width:0;flex:1;">
                  <div style="display:flex;align-items:center;justify-content:center;color:var(--text-secondary);flex-shrink:0;">
                    {cmd.category === "shop" ? (
                      cmd.id.includes("invoice") ? (
                        <LuFileText style="width:0.875rem;height:0.875rem;" />
                      ) : cmd.id.includes("adjust") ? (
                        <LuLayers style="width:0.875rem;height:0.875rem;" />
                      ) : (
                        <LuPackage style="width:0.875rem;height:0.875rem;" />
                      )
                    ) : cmd.category === "content" ? (
                      cmd.id.includes("list") ? (
                        <LuFileText style="width:0.875rem;height:0.875rem;" />
                      ) : cmd.id.includes("post") || cmd.id.includes("write") || cmd.id.includes("update") ? (
                        <LuPenTool style="width:0.875rem;height:0.875rem;" />
                      ) : (
                        <LuSparkles style="width:0.875rem;height:0.875rem;" />
                      )
                    ) : cmd.category === "pages" ? (
                      <LuLaptop style="width:0.875rem;height:0.875rem;" />
                    ) : cmd.category === "social" ? (
                      <LuShare2 style="width:0.875rem;height:0.875rem;" />
                    ) : cmd.category === "inbox" ? (
                      <LuMail style="width:0.875rem;height:0.875rem;" />
                    ) : cmd.category === "automation" ? (
                      <LuZap style="width:0.875rem;height:0.875rem;" />
                    ) : cmd.category === "system" ? (
                      <LuCpu style="width:0.875rem;height:0.875rem;" />
                    ) : (
                      <LuUserCheck style="width:0.875rem;height:0.875rem;" />
                    )}
                  </div>

                  <div style="display:flex;flex-direction:column;min-width:0;flex:1;gap:1px;">
                    <span style="font-size:0.75rem;font-weight:500;color:var(--text-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                      {presentation.title}
                    </span>
                    <span style="font-size:0.6875rem;color:var(--text-secondary);opacity:0.8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                      {presentation.desc}
                    </span>
                  </div>
                </div>

                <LuArrowRight style="width:0.75rem;height:0.75rem;color:var(--text-secondary);opacity:0.4;flex-shrink:0;" />
              </button>
            );
          })
        )}
      </div>
    </div>
  );
});
