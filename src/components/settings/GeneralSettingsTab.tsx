// src/components/settings/GeneralSettingsTab.tsx
//
// General business/site settings tab panel (site title, tagline, branding, locale, currencies).

import { component$, useSignal, useTask$, useVisibleTask$, useStylesScoped$ } from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { LuCheckCircle2, LuAlertCircle, LuSave } from "@qwikest/icons/lucide";
import { detectDesktopEnvironment } from "~/lib/app-tabs";
import { TimezoneSelect } from "~/components/TimezoneSelect";
import { CountrySelect } from "~/components/common/Country";
import { CountryCurrencySelect, SupportedCurrenciesPicker } from "~/components/common/CountryCurrency";
import { FORM_CONTROLS_CSS } from "./settings-styles";

interface GeneralSettingsTabProps {
  settings: any | null;
}

export const GeneralSettingsTab = component$<GeneralSettingsTabProps>((props) => {
  useStylesScoped$(FORM_CONTROLS_CSS);

  const siteTitle = useSignal("");
  const tagline = useSignal("");
  const siteDesc = useSignal("");
  const timezone = useSignal("UTC");
  const location = useSignal("");
  const country = useSignal("");
  const currency = useSignal("");
  const supportedCurrencies = useSignal<string[]>(["USD"]);
  const industry = useSignal("");
  const logoUrl = useSignal("");
  const favicon = useSignal("");
  const language = useSignal("en");
  const isSaving = useSignal(false);
  const saveMessage = useSignal<{ type: "success" | "error"; text: string } | null>(null);
  const keepRunningInBg = useSignal(false);
  const isDesktopApp = useSignal(false);
  const savingBgPref = useSignal(false);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    const { isDesktop } = detectDesktopEnvironment();
    isDesktopApp.value = isDesktop;
    if (!isDesktop) return;
    try {
      const enabled = await invoke<boolean>("get_keep_running_in_background");
      keepRunningInBg.value = Boolean(enabled);
    } catch {
      // ignore on non-Tauri web preview
    }
  });

  useTask$(({ track }) => {
    const s = track(() => props.settings);
    if (!s) return;

    siteTitle.value = s.site_title || "";
    tagline.value = s.tagline || "";
    siteDesc.value = s.site_description || "";
    timezone.value = s.timezone || "UTC";
    location.value = s.location || "";
    country.value = s.country || "";
    currency.value = s.currency || "";
    industry.value = s.industry || "";
    logoUrl.value = s.logo_url || "";
    favicon.value = s.favicon || "";
    language.value = s.language || "en";

    if (s.supported_currencies) {
      try {
        const parsed = JSON.parse(s.supported_currencies);
        if (Array.isArray(parsed) && parsed.length > 0) {
          supportedCurrencies.value = parsed;
          return;
        }
      } catch {
        // fall through to single currency fallback
      }
    }

    supportedCurrencies.value = s.currency && typeof s.currency === "string" && s.currency.trim()
      ? [s.currency.trim()]
      : ["USD"];
  });

  return (
    <div class="tab-panel">
      <div class="field-group">
        <form
          preventdefault:submit
          onSubmit$={async () => {
            isSaving.value = true;
            try {
              await invoke("update_settings", {
                data: {
                  site_title: siteTitle.value,
                  tagline: tagline.value,
                  site_description: siteDesc.value,
                  timezone: timezone.value,
                  location: location.value,
                  country: country.value,
                  currency: currency.value,
                  supported_currencies: JSON.stringify(supportedCurrencies.value),
                  industry: industry.value,
                  logo_url: logoUrl.value,
                  favicon: favicon.value,
                  language: language.value,
                },
              });
              saveMessage.value = { type: "success", text: "Settings saved successfully" };
              setTimeout(() => { saveMessage.value = null; }, 3000);
            } catch (e: any) {
              saveMessage.value = { type: "error", text: String(e) };
            } finally {
              isSaving.value = false;
            }
          }}
        >
          {saveMessage.value && (
            <div class={`action-message ${saveMessage.value.type}`} style="margin-bottom:1rem;">
              {saveMessage.value.type === "success"
                ? <LuCheckCircle2 class="w-4 h-4 flex-shrink-0" />
                : <LuAlertCircle class="w-4 h-4 flex-shrink-0" />}
              <span>{saveMessage.value.text}</span>
            </div>
          )}

          <div class="field-group" style="margin-bottom:1rem;">
            <label class="field-label">Site Title</label>
            <input
              class="text-input"
              value={siteTitle.value}
              onInput$={(e) => { siteTitle.value = (e.target as HTMLInputElement).value; }}
              placeholder="My Awesome Business"
            />
          </div>

          <div class="field-group" style="margin-bottom:1rem;">
            <label class="field-label">Tagline</label>
            <input
              class="text-input"
              value={tagline.value}
              onInput$={(e) => { tagline.value = (e.target as HTMLInputElement).value; }}
              placeholder="We do awesome things"
            />
          </div>

          <div class="field-group" style="margin-bottom:1rem;">
            <label class="field-label">Logo URL</label>
            <input
              class="text-input"
              value={logoUrl.value}
              onInput$={(e) => { logoUrl.value = (e.target as HTMLInputElement).value; }}
              placeholder="https://example.com/logo.png"
            />
          </div>

          <div class="field-group" style="margin-bottom:1rem;">
            <label class="field-label">Favicon URL</label>
            <input
              class="text-input"
              value={favicon.value}
              onInput$={(e) => { favicon.value = (e.target as HTMLInputElement).value; }}
              placeholder="https://example.com/favicon.ico"
            />
          </div>

          <div class="form-grid-2">
            <div class="field-group">
              <label class="field-label">Country</label>
              <CountrySelect
                class="text-input select-input"
                value={country.value}
                onChange$={(val: string) => { country.value = val; }}
                style={{
                  width: "100%",
                  height: "36px",
                  backgroundColor: "var(--field-fill)",
                  border: "1px solid var(--border)",
                  borderRadius: "0.375rem",
                  color: "var(--text-primary)",
                }}
              />
            </div>
            <div class="field-group">
              <label class="field-label">Location</label>
              <input
                class="text-input"
                value={location.value}
                onInput$={(e) => { location.value = (e.target as HTMLInputElement).value; }}
                placeholder="City, State"
              />
            </div>
          </div>

          <div class="form-grid-2">
            <div class="field-group">
              <label class="field-label">Timezone</label>
              <TimezoneSelect
                class="text-input select-input"
                value={timezone.value}
                onTimezoneChange$={(v) => { timezone.value = v; }}
              />
            </div>
            <div class="field-group">
              <label class="field-label">Industry</label>
              <select
                class="text-input select-input"
                value={industry.value}
                onChange$={(e) => { industry.value = (e.target as HTMLSelectElement).value; }}
              >
                <option value="">Select Industry</option>
                <option value="ecommerce">E-commerce</option>
                <option value="saas">SaaS / Software</option>
                <option value="agency">Agency / Consulting</option>
                <option value="retail">Retail</option>
                <option value="healthcare">Healthcare</option>
                <option value="medicines">Medicines / Pharmacy</option>
                <option value="education">Education</option>
                <option value="finance">Finance / Fintech</option>
                <option value="real_estate">Real Estate</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div class="form-grid-2">
            <div class="field-group">
              <label class="field-label">Currency</label>
              <div class="currency-dropdown-wrapper">
                <CountryCurrencySelect
                  class="text-input select-input"
                  value={currency.value}
                  onChange$={(val: string) => { currency.value = val; }}
                  style={{
                    width: "100%",
                    height: "36px",
                    backgroundColor: "var(--field-fill)",
                    border: "1px solid var(--border)",
                    borderRadius: "0.375rem",
                    color: "var(--text-primary)",
                  }}
                />
              </div>
            </div>
            <div class="field-group">
              <label class="field-label">Language</label>
              <div class="currency-dropdown-wrapper">
                <select
                  class="text-input select-input"
                  value={language.value}
                  onChange$={(e) => { language.value = (e.target as HTMLSelectElement).value; }}
                >
                  <option value="en">English</option>
                  <option value="es">Spanish</option>
                  <option value="fr">French</option>
                  <option value="hi">Hindi</option>
                </select>
              </div>
            </div>
          </div>

          <div class="field-group" style="margin-bottom:1.25rem;">
            <label class="field-label">Accepted Currencies</label>
            <SupportedCurrenciesPicker
              selectedCodes={supportedCurrencies.value}
              onChange$={(codes: string[]) => { supportedCurrencies.value = codes; }}
            />
          </div>

          <div class="form-footer">
            <button
              type="submit"
              class="button-primary"
              disabled={isSaving.value}
              style={{
                backgroundColor: "var(--button-primary-bg, #14161A)",
                color: "var(--button-primary-text, #FFFFFF)",
              }}
            >
              <LuSave style="width:1rem;height:1rem;color:var(--button-primary-text, #FFFFFF);" />
              <span style="color:var(--button-primary-text, #FFFFFF);">
                {isSaving.value ? "Saving..." : "Save Settings"}
              </span>
            </button>
          </div>
        </form>

        {isDesktopApp.value && (
          <div
            style={{
              marginTop: "1.5rem",
              paddingTop: "1.25rem",
              borderTop: "1px solid var(--border)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "1rem",
            }}
          >
            <div>
              <div class="field-label" style={{ marginBottom: "0.2rem" }}>
                Keep running in background
              </div>
              <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)", lineHeight: 1.4 }}>
                Hide the app in the menu bar / system tray when closing the last window so local automations keep running. Use Quit from the tray or menu bar to exit.
              </div>
            </div>
            <input
              type="checkbox"
              aria-label="Keep running in background"
              checked={keepRunningInBg.value}
              disabled={savingBgPref.value}
              style={{ width: "1.1rem", height: "1.1rem", cursor: "pointer", flexShrink: 0 }}
              onChange$={async (_, el) => {
                const next = el.checked;
                savingBgPref.value = true;
                try {
                  await invoke("set_keep_running_in_background", { enabled: next });
                  keepRunningInBg.value = next;
                } catch (e: any) {
                  el.checked = !next;
                  saveMessage.value = { type: "error", text: String(e) };
                } finally {
                  savingBgPref.value = false;
                }
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
});
