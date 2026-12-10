// src/routes/dashboard/settings/themes/index.tsx
//
// WHAT:  Workspace Themes settings route (/dashboard/settings/themes).
// HOW:   Lets the user switch Light/Dark appearance mode and choose from
//        8 multi-color themes inspired by iconic brands (Stripe, Shopify,
//        Anthropic, Coinbase, Airbnb, Slack, Tesla, Amazon) with live previews.
//        Changes apply immediately via [data-theme] and [data-color-theme]
//        on <html> and persist to localStorage across reloads and windows.

import { component$, useStylesScoped$, $ } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import { LuPalette, LuSun, LuMoon, LuCheck, LuRotateCcw } from "@qwikest/icons/lucide";
import { useAppContext } from "~/lib/app-context";
import {
  APP_BRAND_THEMES,
  COLOR_THEME_STORAGE_KEY,
  MODE_THEME_STORAGE_KEY,
  applyAppColorTheme,
  applyAppThemeMode,
  type AppColorThemeId,
  type AppThemeMode,
} from "~/lib/app-themes";
import { triggerHaptic } from "~/lib/haptics";

const THEMES_STYLES = `
  .themes-wrap {
    container-type: inline-size;
    width: 100%;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    box-sizing: border-box;
  }

  .themes-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
  }

  .themes-header-info {
    flex: 1;
    min-width: 240px;
  }

  .themes-title-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.25rem;
  }

  .themes-icon-box {
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 0.375rem;
    background: var(--accent-soft);
    border: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--accent);
    flex-shrink: 0;
  }

  .themes-title {
    font-size: 1.125rem;
    font-weight: 600;
    color: var(--text-primary);
    margin: 0;
  }

  .themes-subtitle {
    font-size: 0.8125rem;
    color: var(--text-secondary);
    margin: 0;
  }

  .themes-reset-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.45rem;
    height: 2.25rem;
    padding: 0 0.9rem;
    border-radius: 0.5rem;
    font-size: 0.8125rem;
    font-weight: 500;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    cursor: pointer;
    transition: background-color 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
    flex-shrink: 0;
  }

  .themes-reset-btn:hover:not(:disabled) {
    background: var(--surface-3);
    border-color: var(--accent);
  }

  .themes-reset-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .mode-bar {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 1rem 1.25rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
    box-sizing: border-box;
  }

  .mode-info-title {
    font-size: 0.875rem;
    font-weight: 600;
    color: var(--text-primary);
    margin: 0 0 0.15rem 0;
  }

  .mode-info-desc {
    font-size: 0.75rem;
    color: var(--text-secondary);
    margin: 0;
  }

  .mode-segmented {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.25rem;
    background: var(--surface-3);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
  }

  .mode-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.4rem 0.85rem;
    border: none;
    border-radius: 0.375rem;
    font-size: 0.8125rem;
    font-weight: 500;
    cursor: pointer;
    background: transparent;
    color: var(--text-secondary);
    transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
  }

  .mode-btn:hover {
    color: var(--text-primary);
  }

  .mode-btn.active {
    background: var(--surface-2);
    color: var(--text-primary);
    font-weight: 600;
    box-shadow: var(--shadow-sm);
  }

  .themes-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 1rem;
    width: 100%;
    box-sizing: border-box;
  }

  .theme-card {
    display: flex;
    flex-direction: column;
    text-align: left;
    background: var(--surface-2);
    border: 1.5px solid var(--border);
    border-radius: 0.75rem;
    padding: 0.875rem;
    gap: 0.875rem;
    cursor: pointer;
    transition: border-color 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
    box-sizing: border-box;
    min-width: 0;
    font-family: inherit;
  }

  .theme-card:hover {
    border-color: var(--border-strong);
    transform: translateY(-2px);
    box-shadow: var(--shadow-sm);
  }

  .theme-card.active {
    border-color: var(--accent);
    box-shadow: 0 0 0 2px var(--accent-soft);
  }

  /* Mini Workspace Preview inside each theme card */
  .mini-preview {
    width: 100%;
    height: 112px;
    border-radius: 0.5rem;
    overflow: hidden;
    display: flex;
    box-sizing: border-box;
  }

  .mini-sidebar {
    width: 28px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 8px 4px;
    gap: 6px;
  }

  .mini-sidebar-dot {
    width: 12px;
    height: 12px;
    border-radius: 4px;
  }

  .mini-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    padding: 8px;
    gap: 6px;
    min-width: 0;
  }

  .mini-topbar {
    height: 14px;
    border-radius: 4px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 6px;
  }

  .mini-content-card {
    flex: 1;
    border-radius: 6px;
    padding: 8px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  .mini-lines {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .mini-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  .mini-pill-btn {
    height: 14px;
    padding: 0 8px;
    border-radius: 4px;
    display: inline-flex;
    align-items: center;
    font-size: 8px;
    font-weight: 700;
    color: #FFFFFF;
  }

  .mini-pill-tag {
    height: 12px;
    padding: 0 6px;
    border-radius: 999px;
    font-size: 7.5px;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
  }

  .theme-meta {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .theme-meta-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .theme-name-group {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    min-width: 0;
  }

  .theme-name {
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .theme-brand-pill {
    font-size: 0.6875rem;
    font-weight: 600;
    padding: 0.1rem 0.45rem;
    border-radius: 999px;
    background: var(--surface-3);
    border: 1px solid var(--border);
    color: var(--text-secondary);
    flex-shrink: 0;
  }

  .theme-active-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    font-size: 0.6875rem;
    font-weight: 600;
    padding: 0.15rem 0.5rem;
    border-radius: 999px;
    background: var(--accent);
    color: #FFFFFF;
    flex-shrink: 0;
  }

  .theme-tagline {
    font-size: 0.75rem;
    color: var(--text-secondary);
    line-height: 1.4;
    margin: 0;
  }

  .swatch-row {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding-top: 0.25rem;
  }

  .swatch-dot {
    width: 1rem;
    height: 1rem;
    border-radius: 999px;
    border: 1px solid rgba(128, 128, 128, 0.35);
    flex-shrink: 0;
  }

  .swatch-codes {
    font-size: 0.6875rem;
    color: var(--text-muted);
    font-family: var(--font-mono);
    margin-left: auto;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .active-tokens-bar {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 1rem 1.25rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
    box-sizing: border-box;
  }

  .token-chips {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    flex-wrap: wrap;
  }

  .token-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.3rem 0.6rem;
    border-radius: 0.45rem;
    background: var(--surface-3);
    border: 1px solid var(--border);
    font-size: 0.75rem;
    color: var(--text-primary);
  }

  .token-chip-swatch {
    width: 0.75rem;
    height: 0.75rem;
    border-radius: 0.2rem;
    border: 1px solid rgba(128, 128, 128, 0.35);
  }

  @container (max-width: 1080px) {
    .themes-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  @container (max-width: 820px) {
    .themes-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @container (max-width: 540px) {
    .themes-grid {
      grid-template-columns: 1fr;
    }
    .themes-reset-btn {
      width: 100%;
    }
  }

  @media (max-width: 1120px) {
    .themes-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  @media (max-width: 900px) {
    .themes-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 600px) {
    .themes-grid {
      grid-template-columns: 1fr;
    }
    .themes-reset-btn {
      width: 100%;
    }
  }
`;

export default component$(() => {
  useStylesScoped$(THEMES_STYLES);
  const ctx = useAppContext();

  const selectMode = $((mode: AppThemeMode) => {
    triggerHaptic("light");
    ctx.theme.value = mode;
    applyAppThemeMode(mode);
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(MODE_THEME_STORAGE_KEY, mode);
    }
  });

  const selectColorTheme = $((themeId: AppColorThemeId) => {
    triggerHaptic("selection");
    ctx.colorTheme.value = themeId;
    applyAppColorTheme(themeId);
    if (typeof localStorage !== "undefined") {
      if (themeId === "default") {
        localStorage.removeItem(COLOR_THEME_STORAGE_KEY);
      } else {
        localStorage.setItem(COLOR_THEME_STORAGE_KEY, themeId);
      }
    }
  });

  const activeMode = ctx.theme.value === "dark" ? "dark" : "light";
  const activeBrandTheme = APP_BRAND_THEMES.find((t) => t.id === ctx.colorTheme.value) ?? null;

  return (
    <div class="themes-wrap">
      {/* Header */}
      <div class="themes-header">
        <div class="themes-header-info">
          <div class="themes-title-row">
            <div class="themes-icon-box">
              <LuPalette style="width:0.875rem;height:0.875rem;" />
            </div>
            <h1 class="themes-title">Workspace Themes</h1>
          </div>
          <p class="themes-subtitle">
            Customize your dashboard with 8 multi-color themes inspired by iconic brands, each tuned for Light and Dark mode.
          </p>
        </div>

        <button
          type="button"
          class="themes-reset-btn"
          disabled={ctx.colorTheme.value === "default"}
          onClick$={() => selectColorTheme("default")}
        >
          <LuRotateCcw style="width:0.875rem;height:0.875rem;" />
          <span>Reset to Classic</span>
        </button>
      </div>

      {/* Light / Dark Appearance Mode Switcher */}
      <div class="mode-bar">
        <div>
          <h2 class="mode-info-title">Appearance Mode</h2>
          <p class="mode-info-desc">
            Switch between Light and Dark mode. Synced with the sidebar theme toggle across windows.
          </p>
        </div>

        <div class="mode-segmented" role="group" aria-label="Appearance mode">
          <button
            type="button"
            class={`mode-btn ${activeMode === "light" ? "active" : ""}`}
            onClick$={() => selectMode("light")}
          >
            <LuSun style="width:0.875rem;height:0.875rem;" />
            <span>Light</span>
          </button>
          <button
            type="button"
            class={`mode-btn ${activeMode === "dark" ? "active" : ""}`}
            onClick$={() => selectMode("dark")}
          >
            <LuMoon style="width:0.875rem;height:0.875rem;" />
            <span>Dark</span>
          </button>
        </div>
      </div>

      {/* 6 Big-Brand Multi-Color Theme Grid */}
      <div class="themes-grid">
        {APP_BRAND_THEMES.map((theme) => {
          const isSelected = ctx.colorTheme.value === theme.id;
          const preview = activeMode === "dark" ? theme.dark : theme.light;

          return (
            <button
              key={theme.id}
              type="button"
              class={`theme-card ${isSelected ? "active" : ""}`}
              onClick$={() => selectColorTheme(theme.id)}
              aria-pressed={isSelected}
            >
              {/* Live Mini Workspace Preview */}
              <div
                class="mini-preview"
                style={`background:${preview.surface1};border:1px solid ${preview.border};`}
              >
                <div
                  class="mini-sidebar"
                  style={`background:${preview.sidebarBg};border-right:1px solid ${preview.border};`}
                >
                  <div
                    class="mini-sidebar-dot"
                    style={`background:${preview.accent};`}
                  />
                  <div
                    class="mini-sidebar-dot"
                    style={`background:${preview.sidebarActiveBg};border:1px solid ${preview.accent};`}
                  />
                  <div
                    class="mini-sidebar-dot"
                    style={`background:${preview.surface3};`}
                  />
                  <div
                    class="mini-sidebar-dot"
                    style={`background:${preview.surface3};`}
                  />
                </div>

                <div class="mini-main">
                  <div
                    class="mini-topbar"
                    style={`background:${preview.surface2};border:1px solid ${preview.border};`}
                  >
                    <div style={`width:42px;height:5px;border-radius:3px;background:${preview.textPrimary};opacity:0.8;`} />
                    <div style="display:flex;gap:3px;">
                      <span style={`width:6px;height:6px;border-radius:50%;background:${preview.accent};`} />
                      <span style={`width:6px;height:6px;border-radius:50%;background:${preview.secondaryAccent};`} />
                    </div>
                  </div>

                  <div
                    class="mini-content-card"
                    style={`background:${preview.surface2};border:1px solid ${preview.border};`}
                  >
                    <div class="mini-lines">
                      <div style={`width:58%;height:6px;border-radius:3px;background:${preview.textPrimary};`} />
                      <div style={`width:82%;height:4px;border-radius:3px;background:${preview.textSecondary};opacity:0.55;`} />
                    </div>
                    <div class="mini-actions">
                      <span
                        class="mini-pill-tag"
                        style={`background:${preview.sidebarActiveBg};color:${preview.accent};`}
                      >
                        {theme.brandInspiredBy}
                      </span>
                      <span
                        class="mini-pill-btn"
                        style={`background:${preview.buttonBg ?? preview.accent};color:${preview.buttonText ?? "#FFFFFF"};`}
                      >
                        Action
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Theme Metadata & Multi-Color Swatches */}
              <div class="theme-meta">
                <div class="theme-meta-top">
                  <div class="theme-name-group">
                    <span class="theme-name">{theme.name}</span>
                    <span class="theme-brand-pill">{theme.brandInspiredBy}</span>
                  </div>
                  {isSelected && (
                    <span class="theme-active-badge">
                      <LuCheck style="width:0.7rem;height:0.7rem;" />
                      Active
                    </span>
                  )}
                </div>

                <p class="theme-tagline">{theme.tagline}</p>

                <div class="swatch-row">
                  {theme.swatches.map((hex) => (
                    <span
                      key={hex}
                      class="swatch-dot"
                      style={`background:${hex};`}
                      title={hex}
                    />
                  ))}
                  <span class="swatch-codes">{theme.swatches[0]} · {theme.swatches[1]}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Theme Token Summary */}
      <div class="active-tokens-bar">
        <div>
          <div style="font-size:0.8125rem;font-weight:600;color:var(--text-primary);">
            Active Palette: {activeBrandTheme ? `${activeBrandTheme.name} (${activeBrandTheme.brandInspiredBy})` : "BusinessKit Classic"} · {activeMode === "dark" ? "Dark" : "Light"}
          </div>
          <div style="font-size:0.75rem;color:var(--text-secondary);">
            Applied across surfaces, sidebar, topbar, buttons, badges, and focus rings.
          </div>
        </div>

        <div class="token-chips">
          <div class="token-chip">
            <span class="token-chip-swatch" style="background:var(--surface-1);" />
            <span>Canvas</span>
          </div>
          <div class="token-chip">
            <span class="token-chip-swatch" style="background:var(--surface-2);" />
            <span>Card</span>
          </div>
          <div class="token-chip">
            <span class="token-chip-swatch" style="background:var(--accent);" />
            <span>Accent</span>
          </div>
          <div class="token-chip">
            <span class="token-chip-swatch" style="background:var(--success);" />
            <span>Success</span>
          </div>
          <div class="token-chip">
            <span class="token-chip-swatch" style="background:var(--sidebar-active-bg);" />
            <span>Sidebar Active</span>
          </div>
        </div>
      </div>
    </div>
  );
});

export const head: DocumentHead = {
  title: "Themes | Settings — BusinessKit",
};
