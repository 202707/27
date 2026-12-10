// src/routes/dashboard/agents/tools/index.tsx
//
// Tools Catalog Page for AI Agents.
// Displays all available agent tools, schema parameters, domain tags, and token footprints.

import {
  component$,
  useSignal,
  useComputed$,
  useVisibleTask$,
  useStyles$,
  $,
} from "@builder.io/qwik";
import { Link, type DocumentHead } from "@builder.io/qwik-city";
import { LuSearch, LuRefreshCw, LuTerminal, LuWrench } from "@qwikest/icons/lucide";
import {
  AgentToolsPicker,
  DEFAULT_CATALOG_TOOLS,
  DomainSelector,
  normalizeCatalogTools,
  type ToolCatalogItem,
} from "~/components/agents";
import { listAgentTools } from "~/lib/ipc";
import {
  getCachedToolsList,
  setCachedToolsList,
} from "~/lib/agent-config";

const TOOLS_PAGE_STYLES = `
  .bk-tools-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    margin-bottom: 1rem;
    flex-wrap: nowrap;
  }
  .bk-tools-toolbar-left {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    min-width: 0;
    flex-wrap: nowrap;
  }
  .bk-mode-toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.125rem;
    padding: 0.2rem;
    height: 2.125rem;
    box-sizing: border-box;
    background: var(--surface-3);
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    flex-shrink: 0;
  }
  .bk-mode-toggle-item {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    height: 100%;
    padding: 0 0.55rem;
    border-radius: 0.275rem;
    font-size: 0.75rem;
    font-weight: 500;
    text-decoration: none;
    color: var(--text-secondary);
    white-space: nowrap;
    transition: background 0.15s, color 0.15s;
  }
  .bk-mode-toggle-item.active {
    background: var(--surface-1);
    color: var(--text-primary);
    font-weight: 600;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
  }
  .bk-tools-toolbar-right {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-shrink: 0;
    flex-wrap: nowrap;
  }
  .bk-tools-search-box {
    position: relative;
    width: 200px;
    min-width: 150px;
  }
  @media (max-width: 768px) {
    .bk-tools-toolbar {
      flex-direction: column;
      align-items: stretch !important;
      gap: 0.625rem !important;
    }
    .bk-tools-toolbar-left {
      justify-content: space-between;
    }
    .bk-tools-toolbar-right {
      width: 100%;
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .bk-tools-search-box {
      flex: 1 1 140px !important;
      width: auto !important;
      min-width: 0 !important;
      max-width: none !important;
    }
  }
`;

const CANONICAL_DOMAIN_ORDER = ["shop", "crm", "inbox", "social", "agents", "automation", "content", "pages", "domains", "artifacts", "system"];

export default component$(() => {
  useStyles$(TOOLS_PAGE_STYLES);

  const cached = getCachedToolsList();
  const hasCached = Array.isArray(cached) && cached.length > 0;
  const tools = useSignal<ToolCatalogItem[]>(
    hasCached ? normalizeCatalogTools(cached) : DEFAULT_CATALOG_TOOLS
  );
  const loading = useSignal(!hasCached);
  const refreshing = useSignal(false);
  const selectedDomain = useSignal<string>("all");
  const domainDropdownOpen = useSignal(false);
  const searchQuery = useSignal("");

  const fetchTools = $(async () => {
    try {
      const liveTools = await listAgentTools();
      if (liveTools && Array.isArray(liveTools) && liveTools.length > 0) {
        const mapped = normalizeCatalogTools(liveTools);
        tools.value = mapped;
        setCachedToolsList(mapped);
      }
    } catch (err) {
      console.error("[tools] Failed to load agent tools from backend:", err);
    } finally {
      loading.value = false;
      refreshing.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    fetchTools();

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-agent-popover]") || target?.closest("[data-agent-trigger]")) {
        return;
      }
      domainDropdownOpen.value = false;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        domainDropdownOpen.value = false;
      }
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    cleanup(() => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    });
  });

  const availableDomains = useComputed$(() => {
    const present = new Set<string>();
    for (const t of tools.value) {
      if (t.domain) present.add(t.domain.toLowerCase());
    }
    const ordered = CANONICAL_DOMAIN_ORDER.filter((d) => present.has(d));
    const extras = Array.from(present).filter((d) => !CANONICAL_DOMAIN_ORDER.includes(d));
    return ["all", ...ordered, ...extras];
  });

  const filteredCount = useComputed$(() => {
    const dFilter = selectedDomain.value.toLowerCase().trim();
    const q = searchQuery.value.toLowerCase().trim();
    return tools.value.filter((t) => {
      if (dFilter && dFilter !== "all" && t.domain.toLowerCase() !== dFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.label.toLowerCase().includes(q) ||
        t.domain.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    }).length;
  });

  return (
    <div
      style={{
        width: "100%",
        maxWidth: "100%",
        minWidth: 0,
        boxSizing: "border-box",
      }}
    >
      {/* Top Filter & Search Toolbar */}
      <div class="bk-tools-toolbar">
        <div class="bk-tools-toolbar-left">
          <DomainSelector
            selectedDomain={selectedDomain}
            isOpen={domainDropdownOpen}
            align="left"
            allowedDomains={availableDomains.value}
            buttonStyle="height:2.125rem;padding:0 0.75rem;border-radius:0.375rem;background:var(--surface-2);border:1px solid var(--border);color:var(--text-primary);display:inline-flex;align-items:center;gap:0.4rem;font-size:0.8125rem;font-weight:500;cursor:pointer;transition:border-color 0.15s ease;"
            onSelect$={$((domainId: string) => {
              selectedDomain.value = domainId;
              domainDropdownOpen.value = false;
            })}
          />
          <span
            style={{
              fontSize: "0.75rem",
              color: "var(--text-secondary)",
              whiteSpace: "nowrap",
            }}
          >
            {filteredCount.value === tools.value.length
              ? `${tools.value.length} tools`
              : `${filteredCount.value} of ${tools.value.length} tools`}
          </span>
        </div>

        <div class="bk-tools-toolbar-right">
          <div class="bk-mode-toggle" role="tablist" aria-label="Commands and Tools view toggle">
            <Link href="/dashboard/agents/commands/" class="bk-mode-toggle-item">
              <LuTerminal style={{ width: "0.8rem", height: "0.8rem" }} />
              <span>Commands</span>
            </Link>
            <Link href="/dashboard/agents/tools/" class="bk-mode-toggle-item active">
              <LuWrench style={{ width: "0.8rem", height: "0.8rem" }} />
              <span>Tools</span>
            </Link>
          </div>

          <div class="bk-tools-search-box">
            <LuSearch
              style={{
                position: "absolute",
                left: "0.75rem",
                top: "50%",
                transform: "translateY(-50%)",
                width: "0.875rem",
                height: "0.875rem",
                color: "var(--text-secondary)",
                pointerEvents: "none",
              }}
            />
            <input
              type="text"
              placeholder="Search tools by name, domain, description…"
              value={searchQuery.value}
              onInput$={(e) => {
                searchQuery.value = (e.target as HTMLInputElement).value;
              }}
              style={{
                width: "100%",
                height: "2.125rem",
                padding: "0 0.75rem 0 2rem",
                background: "var(--surface-2)",
                border: "1px solid var(--border)",
                borderRadius: "0.375rem",
                color: "var(--text-primary)",
                fontSize: "0.8125rem",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
          </div>

          <button
            type="button"
            disabled={refreshing.value}
            onClick$={$(async () => {
              refreshing.value = true;
              await fetchTools();
            })}
            title="Reload tools catalog"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "2.125rem",
              height: "2.125rem",
              borderRadius: "0.375rem",
              background: "var(--surface-2)",
              border: "1px solid var(--border)",
              color: "var(--text-secondary)",
              cursor: "pointer",
              padding: 0,
              flexShrink: 0,
            }}
          >
            <LuRefreshCw
              style={`width: 0.875rem; height: 0.875rem; ${refreshing.value ? "animation: spin 1s linear infinite;" : ""}`}
            />
          </button>
        </div>
      </div>

      {loading.value ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              style={{
                height: "4rem",
                background: "var(--surface-2)",
                borderRadius: "0.5rem",
                animation: "pulse 2s infinite",
                animationDelay: `${(i - 1) * 150}ms`,
              }}
            />
          ))}
        </div>
      ) : (
        <AgentToolsPicker
          tools={tools.value}
          domainFilter={selectedDomain.value}
          searchQuery={searchQuery}
          hideSearch={true}
          mode="viewer"
        />
      )}
    </div>
  );
});

export const head: DocumentHead = {
  title: "Agent Tools & Capabilities — BusinessKit",
  meta: [
    {
      name: "description",
      content: "Explore all available AI agent tools, function schemas, and token weights.",
    },
  ],
};
