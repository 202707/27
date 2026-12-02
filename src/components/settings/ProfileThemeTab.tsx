// src/components/settings/ProfileThemeTab.tsx
//
// Profile Theme settings tab panel (colors, pattern, typography, background image).

import { component$, useSignal, useStylesScoped$ } from "@builder.io/qwik";
import { LuRotateCcw, LuSave } from "@qwikest/icons/lucide";
import { PROFILE_THEME_DEFAULT, PROFILE_THEME_PATTERNS, PROFILE_THEME_FONTS } from "~/lib/profile-theme";
import type { ProfileFormStore } from "./profile-form";
import { FORM_CONTROLS_CSS } from "./settings-styles";

interface ProfileThemeTabProps {
  form: ProfileFormStore;
}

export const ProfileThemeTab = component$<ProfileThemeTabProps>(({ form }) => {
  useStylesScoped$(FORM_CONTROLS_CSS);

  const isSaving = useSignal(false);
  const message = useSignal<{ type: "success" | "error"; text: string } | null>(null);

  return (
    <div class="tab-panel">
      {message.value && <div class={`action-message ${message.value.type}`}>{message.value.text}</div>}
      <form
        preventdefault:submit
        class="form-fields"
        onSubmit$={async () => {
          isSaving.value = true;
          try {
            message.value = { type: "success", text: "Theme preview updated" };
            setTimeout(() => { message.value = null; }, 3500);
          } finally {
            isSaving.value = false;
          }
        }}
      >
        <div class="field-inline two">
          <div class="field-group">
            <label class="field-label">Background Color</label>
            <input
              class="text-input"
              value={form.themeForm.backgroundColor}
              onInput$={(e) => { form.themeForm.backgroundColor = (e.target as HTMLInputElement).value; }}
            />
          </div>
          <div class="field-group">
            <label class="field-label">Card Color</label>
            <input
              class="text-input"
              value={form.themeForm.cardColor}
              onInput$={(e) => { form.themeForm.cardColor = (e.target as HTMLInputElement).value; }}
            />
          </div>
        </div>
        <div class="field-inline two">
          <div class="field-group">
            <label class="field-label">Border Color</label>
            <input
              class="text-input"
              value={form.themeForm.borderColor}
              onInput$={(e) => { form.themeForm.borderColor = (e.target as HTMLInputElement).value; }}
            />
          </div>
          <div class="field-group">
            <label class="field-label">Text Color</label>
            <input
              class="text-input"
              value={form.themeForm.textColor}
              onInput$={(e) => { form.themeForm.textColor = (e.target as HTMLInputElement).value; }}
            />
          </div>
        </div>
        <div class="field-inline two">
          <div class="field-group">
            <label class="field-label">Inactive Text</label>
            <input
              class="text-input"
              value={form.themeForm.inactiveTextColor}
              onInput$={(e) => { form.themeForm.inactiveTextColor = (e.target as HTMLInputElement).value; }}
            />
          </div>
          <div class="field-group">
            <label class="field-label">Button Color</label>
            <input
              class="text-input"
              value={form.themeForm.buttonColor}
              onInput$={(e) => { form.themeForm.buttonColor = (e.target as HTMLInputElement).value; }}
            />
          </div>
        </div>
        <div class="field-group">
          <label class="field-label">Background Pattern</label>
          <select
            class="select-input"
            value={form.themeForm.backgroundPattern}
            onChange$={(e) => { form.themeForm.backgroundPattern = (e.target as HTMLSelectElement).value; }}
          >
            {PROFILE_THEME_PATTERNS.map((opt) => (
              <option key={opt.id} value={opt.id}>{opt.label}</option>
            ))}
          </select>
        </div>

        <div class="field-inline two">
          <div class="field-group">
            <label class="field-label">Heading Font</label>
            <select
              class="select-input"
              value={form.themeForm.headingFont}
              onChange$={(e) => { form.themeForm.headingFont = (e.target as HTMLSelectElement).value; }}
            >
              {PROFILE_THEME_FONTS.map((font) => (
                <option key={font} value={font}>{font}</option>
              ))}
            </select>
          </div>
          <div class="field-group">
            <label class="field-label">Body Font</label>
            <select
              class="select-input"
              value={form.themeForm.bodyFont}
              onChange$={(e) => { form.themeForm.bodyFont = (e.target as HTMLSelectElement).value; }}
            >
              {PROFILE_THEME_FONTS.map((font) => (
                <option key={font} value={font}>{font}</option>
              ))}
            </select>
          </div>
        </div>

        <div class="field-group">
          <label class="field-label">Background Image URL</label>
          <input
            class="text-input"
            value={form.themeForm.backgroundImageUrl}
            placeholder="https://cdn.example.com/background.avif"
            onInput$={(e) => { form.themeForm.backgroundImageUrl = (e.target as HTMLInputElement).value; }}
          />
          <p class="form-hint">Only HTTPS .avif images up to 200KB are supported.</p>
        </div>

        <div class="form-footer">
          <button
            type="button"
            class="button-outlined"
            onClick$={() => { Object.assign(form.themeForm, PROFILE_THEME_DEFAULT); }}
          >
            <LuRotateCcw class="w-4 h-4" /> Reset to default
          </button>
          <button type="submit" class="button-primary" disabled={isSaving.value}>
            <LuSave class="w-4 h-4" /> Save theme
          </button>
        </div>
      </form>
    </div>
  );
});
