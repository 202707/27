// src/components/agents/ContentCmsToggle.tsx
// Segmented CMS hub toggle matching StoreTabs.tsx design (`tabs-desktop`).
// Shows All, Blog, Newsletter, Docs, Guides, plus any user-created custom CMS hubs
// (and any secondary hub targeted by an existing command).

import { component$, $, useStyles$, type PropFunction } from "@builder.io/qwik";
import {
  LuLayers,
  LuPenTool,
  LuMail,
  LuBookOpen,
  LuCompass,
  LuFileText,
} from "@qwikest/icons/lucide";
import type { ContentCmsHub } from "./agent-commands";

const TOGGLE_STYLES = `
  .bk-cms-tabs-bar {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    padding: 2px;
    border-radius: 0.5rem;
    height: 32px;
    box-sizing: border-box;
    max-width: 100%;
    overflow-x: auto;
    overflow-y: hidden;
    scrollbar-width: none;
    -ms-overflow-style: none;
  }
  .bk-cms-tabs-bar::-webkit-scrollbar {
    display: none;
  }
  .bk-cms-tabs-bar.is-compact {
    height: 26px;
    border-radius: 0.375rem;
    gap: 0.125rem;
  }
  .bk-cms-tab-item {
    height: 100%;
    padding: 0 0.75rem;
    border-radius: 0.375rem;
    font-size: 0.8125rem;
    font-weight: 500;
    border: none;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    white-space: nowrap;
    flex-shrink: 0;
    box-sizing: border-box;
    transition: background 0.15s, color 0.15s, box-shadow 0.15s;
  }
  .bk-cms-tabs-bar.is-compact .bk-cms-tab-item {
    padding: 0 0.5rem;
    border-radius: 0.25rem;
    font-size: 0.6875rem;
    gap: 0.25rem;
  }
  .bk-cms-tab-item.active {
    background: var(--surface-3);
    color: var(--text-primary);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
  }
  .bk-cms-tab-item.inactive {
    background: transparent;
    color: var(--text-secondary);
  }
  .bk-cms-tab-item.inactive:hover {
    color: var(--text-primary);
  }
`;

export interface ContentCmsToggleProps {
  hubs: ContentCmsHub[];
  activeSlug: string;
  onSelect$: PropFunction<(slug: string) => void>;
  counts?: Record<string, number>;
  compact?: boolean;
}

const getHubIcon = (slug: string) => {
  switch (slug) {
    case "all":
      return LuLayers;
    case "blog":
      return LuPenTool;
    case "n":
      return LuMail;
    case "docs":
      return LuBookOpen;
    case "guides":
      return LuCompass;
    default:
      return LuFileText;
  }
};

export const ContentCmsToggle = component$<ContentCmsToggleProps>(({
  hubs,
  activeSlug,
  onSelect$,
  counts,
  compact = false,
}) => {
  useStyles$(TOGGLE_STYLES);

  const tabs: { slug: string; title: string }[] = [
    { slug: "all", title: "All" },
    ...hubs.map((h) => ({ slug: h.slug, title: h.title })),
  ];

  const iconSizeStyle = compact
    ? "width: 0.75rem; height: 0.75rem; flex-shrink: 0;"
    : "width: 0.875rem; height: 0.875rem; flex-shrink: 0;";

  return (
    <div class={`bk-cms-tabs-bar ${compact ? "is-compact" : ""}`} role="tablist" aria-label="Content hub filter">
      {tabs.map((tab) => {
        const isActive = activeSlug === tab.slug;
        const Icon = getHubIcon(tab.slug);
        const count = counts ? counts[tab.slug] : undefined;
        return (
          <button
            key={tab.slug}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick$={$(() => onSelect$(tab.slug))}
            class={`bk-cms-tab-item ${isActive ? "active" : "inactive"}`}
            title={tab.slug === "all" ? "Show all Blog, Newsletter, Docs, Guides & custom hub commands" : `Filter commands for ${tab.title}`}
          >
            <Icon style={iconSizeStyle} />
            <span>{tab.title}</span>
            {typeof count === "number" && (
              <span style="opacity: 0.65; font-size: 0.75em;">({count})</span>
            )}
          </button>
        );
      })}
    </div>
  );
});

