// src/components/agents/AgentTabs.tsx
// Unified navigation tabs for AI Agents & Agent Analytics.
// Displayed in AppTopbar on desktop and tablet breakpoints.

import { component$, useStyles$, useVisibleTask$, $ } from "@builder.io/qwik";
import { Link, useLocation } from "@builder.io/qwik-city";
import { LuBot, LuMessageSquare, LuBarChart3, LuTerminal, LuLayers, LuBell, LuZap } from "@qwikest/icons/lucide";
import { MobileDock } from "~/components/MobileDock";
import {
  getAgentAnalytics,
  listChatSessions,
  listAgentCommands,
  listAgentTools,
  listBots,
  listBotSessions,
  getChatHistory,
} from "~/lib/ipc";
import { useAppContext } from "~/lib/app-context";
import {
  getCachedAgentAnalytics,
  setCachedAgentAnalytics,
  getCachedSessionsList,
  setCachedSessionsList,
  getCachedCommandsList,
  setCachedCommandsList,
  getCachedToolsList,
  setCachedToolsList,
  getCachedBotsList,
  setCachedBotsList,
  getCachedActiveBotId,
  setCachedActiveBotId,
  getCachedBotSessions,
  setCachedBotSessions,
  getCachedBotActiveSession,
  setCachedBotActiveSession,
  getCachedSessionMessages,
  setCachedSessionMessages,
  mapBotHistoryMessages,
} from "~/lib/agent-config";
import { normalizeCatalogTools } from "./AgentToolsPicker";

const TAB_STYLES = `
  .tabs-container {
    display: flex;
  }
  .tabs-desktop {
    display: flex;
    gap: 0.25rem;
    background: var(--surface-3);
    padding: 2px;
    border-radius: 0.5rem;
    height: 32px;
    box-sizing: border-box;
    align-items: center;
  }
  @media (max-width: 768px) {
    .tabs-desktop {
      display: none !important;
    }
  }
`;

const TAB_ITEMS = [
  { id: "agents", label: "Agents", href: "/dashboard/agents/" },
  { id: "bots", label: "Bots", href: "/dashboard/agents/bots/" },
  { id: "automations", label: "Automations", href: "/dashboard/automations/" },
  { id: "artifacts", label: "Artifacts", href: "/dashboard/artifacts/" },
  { id: "commands", label: "Commands", href: "/dashboard/agents/commands/" },
  { id: "analytics", label: "Analytics", href: "/dashboard/agents/analytics/" },
  { id: "notifications", label: "Approvals", href: "/dashboard/agents/notifications/" },
] as const;

export const AgentTabs = component$(() => {
  useStyles$(TAB_STYLES);
  const loc = useLocation();
  const appCtx = useAppContext();
  const path = loc.url.pathname;

  const prewarmBots$ = $((pid: string) => {
    const warmRows = (botsList: any[]) => {
      if (!Array.isArray(botsList) || botsList.length === 0) return;
      if (!getCachedActiveBotId(pid)) {
        setCachedActiveBotId(pid, botsList[0].id);
      }
      for (const b of botsList.slice(0, 8)) {
        if (!getCachedBotSessions(b.id)) {
          listBotSessions(b.id)
            .then((sessList) => {
              const rows = sessList || [];
              setCachedBotSessions(b.id, rows);
              if (rows.length > 0 && !getCachedBotActiveSession(b.id)) {
                setCachedBotActiveSession(b.id, rows[0]);
              }
            })
            .catch(() => {});
        }
        const sid = b.last_session_id;
        if (sid && !getCachedSessionMessages(sid)) {
          getChatHistory(sid)
            .then((hist) => {
              setCachedSessionMessages(sid, mapBotHistoryMessages(hist));
            })
            .catch(() => {});
        }
      }
    };

    const cached = getCachedBotsList(pid);
    if (cached) {
      warmRows(cached);
      return;
    }
    listBots(false)
      .then((list) => {
        const rows = list || [];
        setCachedBotsList(pid, rows);
        warmRows(rows);
      })
      .catch(() => {});
  });

  // Pre-warm analytics, sessions, bots, commands & tools immediately as soon as AgentTabs mounts in topbar
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const pid = track(() => appCtx.activeProfileId.value) || "default";
    if (!getCachedAgentAnalytics()) {
      getAgentAnalytics().then((data) => {
        setCachedAgentAnalytics(data);
      }).catch(() => {});
    }
    if (!getCachedSessionsList()) {
      listChatSessions().then((list) => {
        setCachedSessionsList(list);
      }).catch(() => {});
    }
    if (!getCachedCommandsList()) {
      listAgentCommands().then((cmds) => {
        setCachedCommandsList(cmds);
      }).catch(() => {});
    }
    if (!getCachedToolsList()) {
      listAgentTools().then((tools) => {
        setCachedToolsList(normalizeCatalogTools(tools));
      }).catch(() => {});
    }
    void prewarmBots$(pid);
  });

  const prefetchData = $((href: string) => {
    const pid = appCtx.activeProfileId.value || "default";
    if (href === "/dashboard/agents/analytics/") {
      if (!getCachedAgentAnalytics()) {
        getAgentAnalytics().then((data) => {
          setCachedAgentAnalytics(data);
        }).catch(() => {});
      }
    } else if (href === "/dashboard/agents/") {
      if (!getCachedSessionsList()) {
        listChatSessions().then((list) => {
          setCachedSessionsList(list);
        }).catch(() => {});
      }
    } else if (href === "/dashboard/agents/bots/") {
      void prewarmBots$(pid);
    } else if (href === "/dashboard/agents/commands/") {
      if (!getCachedCommandsList()) {
        listAgentCommands().then((cmds) => {
          setCachedCommandsList(cmds);
        }).catch(() => {});
      }
      if (!getCachedToolsList()) {
        listAgentTools().then((tools) => {
          setCachedToolsList(normalizeCatalogTools(tools));
        }).catch(() => {});
      }
    }
  });

  const getIsActive = (href: string) => {
    if (href === "/dashboard/agents/") {
      return path === "/dashboard/agents/" || path === "/dashboard/agents";
    }
    const cleanHref = href.replace(/\/$/, "");
    const cleanPath = path.replace(/\/$/, "");
    if (cleanHref === "/dashboard/agents/commands" && cleanPath.startsWith("/dashboard/agents/tools")) {
      return true;
    }
    return cleanPath === cleanHref || (cleanPath.startsWith(cleanHref + "/") && cleanHref !== "/dashboard/agents");
  };

  const tabStyle = (isActive: boolean) =>
    `padding: 0 1rem; border-radius: 0.375rem; font-size: 0.8125rem; font-weight: 500; text-decoration: none; text-transform: capitalize; display: flex; align-items: center; height: 100%; box-sizing: border-box; transition: background 0.15s; ${
      isActive
        ? "background: var(--surface-2); color: var(--text-primary); box-shadow: 0 1px 3px rgba(0,0,0,0.1);"
        : "background: transparent; color: var(--text-secondary);"
    }`;

  return (
    <div class="tabs-container">
      {/* Desktop & Tablet Tabs Bar */}
      <div class="tabs-desktop">
        {TAB_ITEMS.map((t) => {
          const isActive = getIsActive(t.href);
          const href = t.href;
          return (
            <Link
              key={href}
              href={href}
              onMouseEnter$={() => prefetchData(href)}
              style={tabStyle(isActive)}
            >
              <span style="display: flex; align-items: center; gap: 0.5rem;">
                {t.id === "agents" ? (
                  <LuBot style="width: 1rem; height: 1rem;" />
                ) : t.id === "bots" ? (
                  <LuMessageSquare style="width: 1rem; height: 1rem;" />
                ) : t.id === "automations" ? (
                  <LuZap style="width: 1rem; height: 1rem;" />
                ) : t.id === "artifacts" ? (
                  <LuLayers style="width: 1rem; height: 1rem;" />
                ) : t.id === "notifications" ? (
                  <LuBell style="width: 1rem; height: 1rem;" />
                ) : t.id === "commands" ? (
                  <LuTerminal style="width: 1rem; height: 1rem;" />
                ) : (
                  <LuBarChart3 style="width: 1rem; height: 1rem;" />
                )}
                {t.label}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Mobile Floating macOS Dock Slider (Shown on Bots, Automations, Artifacts, Notifications, Commands, Tools, and Analytics pages) */}
      {(path.includes("/bots") || path.includes("/automations") || (path.includes("/artifacts") && !path.includes("/edit")) || path.includes("/notifications") || path.includes("/analytics") || path.includes("/commands") || path.includes("/tools")) && (
        <MobileDock>
          <div class="tabs-dock-slider">
            {TAB_ITEMS.map((t) => {
              const isActive = getIsActive(t.href);
              const href = t.href;
              return (
                <Link
                  key={href}
                  href={href}
                  class={`dock-tab-item ${isActive ? "active" : ""}`}
                >
                  {t.id === "agents" ? (
                    <LuBot style="width: 0.9375rem; height: 0.9375rem; flex-shrink: 0;" />
                  ) : t.id === "bots" ? (
                    <LuMessageSquare style="width: 0.9375rem; height: 0.9375rem; flex-shrink: 0;" />
                  ) : t.id === "automations" ? (
                    <LuZap style="width: 0.9375rem; height: 0.9375rem; flex-shrink: 0;" />
                  ) : t.id === "artifacts" ? (
                    <LuLayers style="width: 0.9375rem; height: 0.9375rem; flex-shrink: 0;" />
                  ) : t.id === "notifications" ? (
                    <LuBell style="width: 0.9375rem; height: 0.9375rem; flex-shrink: 0;" />
                  ) : t.id === "commands" ? (
                    <LuTerminal style="width: 0.9375rem; height: 0.9375rem; flex-shrink: 0;" />
                  ) : (
                    <LuBarChart3 style="width: 0.9375rem; height: 0.9375rem; flex-shrink: 0;" />
                  )}
                  <span>{t.label}</span>
                </Link>
              );
            })}
          </div>
        </MobileDock>
      )}
    </div>
  );
});
