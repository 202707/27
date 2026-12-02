// src/components/settings/SettingsTabs.tsx
//
// Reusable underline tab bar for Settings and Profile pages.

import { component$, useStylesScoped$, type Signal } from "@builder.io/qwik";

export interface SettingsTabItem {
  id: string;
  label: string;
}

interface SettingsTabsProps {
  tabs: ReadonlyArray<SettingsTabItem>;
  activeTab: Signal<string>;
}

const STYLES = `
  .tab-list {
    display: flex;
    gap: 1.25rem;
    border-bottom: 1px solid var(--border);
    padding: 0;
    margin-bottom: 0.75rem;
    background: transparent;
    overflow-x: auto;
    white-space: nowrap;
    scrollbar-width: none;
    -ms-overflow-style: none;
    -webkit-overflow-scrolling: touch;
  }

  .tab-list::-webkit-scrollbar {
    display: none;
    width: 0;
    height: 0;
  }

  .tab-trigger {
    border: none;
    background: transparent;
    padding: 0.5rem 0;
    font-family: inherit;
    font-size: 0.8125rem;
    line-height: 1.5;
    font-weight: 500;
    color: var(--text-secondary);
    cursor: pointer;
    border-bottom: 2px solid transparent;
    border-radius: 0;
    transition: color 0.15s ease, border-color 0.15s ease;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .tab-trigger:hover {
    color: var(--text-primary);
  }

  .tab-trigger.active {
    color: var(--text-primary);
    border-bottom: 2px solid var(--accent, #3b82f6);
    font-weight: 600;
    background: transparent;
    box-shadow: none;
  }
`;

export const SettingsTabs = component$<SettingsTabsProps>(({ tabs, activeTab }) => {
  useStylesScoped$(STYLES);

  return (
    <div class="tab-list" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={activeTab.value === tab.id}
          class={`tab-trigger ${activeTab.value === tab.id ? "active" : ""}`}
          onClick$={() => {
            activeTab.value = tab.id;
          }}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
});
