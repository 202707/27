// src/components/settings/SocialLinksTab.tsx
//
// Social Links settings tab panel for public profile links.

import { component$, useSignal, useStylesScoped$, type PropFunction } from "@builder.io/qwik";
import { LuSave } from "@qwikest/icons/lucide";
import { updateProfile } from "~/lib/ipc";
import { SOCIAL_LINK_DEFINITIONS, SOCIAL_ICON_MAP, type ProfileFormStore } from "./profile-form";
import { FORM_CONTROLS_CSS } from "./settings-styles";

interface SocialLinksTabProps {
  form: ProfileFormStore;
  onSaved$: PropFunction<() => Promise<void> | void>;
}

const SOCIAL_STYLES = `
${FORM_CONTROLS_CSS}

.social-grid {
  display: grid;
  gap: 1.1rem;
}

@media (min-width: 720px) {
  .social-grid.two {
    grid-template-columns: repeat(1, minmax(0, 1fr));
  }
}
`;

export const SocialLinksTab = component$<SocialLinksTabProps>(({ form, onSaved$ }) => {
  useStylesScoped$(SOCIAL_STYLES);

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
            const arr = Object.entries(form.socialLinks)
              .filter(([, v]) => v.trim())
              .map(([platform, url]) => ({
                platform: platform.charAt(0).toUpperCase() + platform.slice(1),
                url: url.trim(),
              }));
            await updateProfile({ social_links: JSON.stringify(arr) });
            await onSaved$();
            message.value = { type: "success", text: "Social links saved" };
            setTimeout(() => { message.value = null; }, 3500);
          } catch (e: any) {
            message.value = { type: "error", text: e.message || String(e) };
          } finally {
            isSaving.value = false;
          }
        }}
      >
        <div class="social-grid two">
          {SOCIAL_LINK_DEFINITIONS.map((def) => {
            const Icon = SOCIAL_ICON_MAP[def.key];
            const defKey = def.key;
            return (
              <div key={defKey} class="field-group">
                <label class="field-label" for={`social-${defKey}`}>
                  <Icon class="icon-compact" /> {def.label}
                </label>
                <input
                  id={`social-${defKey}`}
                  class="text-input"
                  type={def.type === "text" ? "text" : def.type}
                  value={form.socialLinks[defKey] ?? ""}
                  placeholder={def.placeholder}
                  onInput$={(e) => {
                    form.socialLinks = {
                      ...form.socialLinks,
                      [defKey]: (e.target as HTMLInputElement).value,
                    };
                  }}
                />
              </div>
            );
          })}
        </div>
        <div class="form-footer">
          <button type="submit" class="button-primary" disabled={isSaving.value}>
            <LuSave class="w-4 h-4" /> Save social links
          </button>
        </div>
      </form>
    </div>
  );
});
