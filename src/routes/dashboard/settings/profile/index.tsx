/* eslint-disable @typescript-eslint/no-unused-vars, no-empty */
// src/routes/settings/profile/index.tsx
import { component$, useSignal, useVisibleTask$, useStylesScoped$, useStore, useComputed$, $ } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import {
  LuFacebook, LuGithub, LuInstagram, LuLink, LuLinkedin,
  LuMail, LuMapPin, LuPhone, LuSave,
  LuTwitter, LuUpload, LuUser, LuVideo, LuYoutube,
  LuRotateCcw
} from "@qwikest/icons/lucide";

import AppSidebar from "~/components/app/AppSidebar";
import AppTopbar from "~/components/app/AppTopbar";

import { getProfile, updateProfile } from "~/lib/ipc";
import { useAppContext } from "~/lib/app-context";
import type { ProfileRow } from "~/lib/types";
import {
  PROFILE_THEME_DEFAULT, PROFILE_THEME_PATTERNS, PROFILE_THEME_FONTS,
  normalizeProfileTheme, resolvePatternStyle, resolveButtonTextColor,
  type ProfileThemeSettings
} from "~/lib/profile-theme";

import styles from "./profile.css?inline";

const SOCIAL_LINK_DEFINITIONS = [
  { key: "website", label: "Website", icon: LuLink, placeholder: "https://yourwebsite.com", type: "url" },
  { key: "email", label: "Email", icon: LuMail, placeholder: "you@email.com", type: "email" },
  { key: "phone", label: "Phone", icon: LuPhone, placeholder: "+1 (555) 123-4567", type: "tel" },
  { key: "location", label: "Location", icon: LuMapPin, placeholder: "City, Country", type: "text" },
  { key: "instagram", label: "Instagram", icon: LuInstagram, placeholder: "https://instagram.com/username", type: "url" },
  { key: "twitter", label: "X", icon: LuTwitter, placeholder: "https://x.com/username", type: "url" },
  { key: "tiktok", label: "TikTok", icon: LuVideo, placeholder: "https://tiktok.com/@username", type: "url" },
  { key: "github", label: "GitHub", icon: LuGithub, placeholder: "https://github.com/username", type: "url" },
  { key: "linkedin", label: "LinkedIn", icon: LuLinkedin, placeholder: "https://linkedin.com/in/username", type: "url" },
  { key: "youtube", label: "YouTube", icon: LuYoutube, placeholder: "https://youtube.com/@username", type: "url" },
  { key: "facebook", label: "Facebook", icon: LuFacebook, placeholder: "https://facebook.com/username", type: "url" },
];
const SOCIAL_ICON_MAP: Record<string, any> = SOCIAL_LINK_DEFINITIONS.reduce((acc, d) => ({ ...acc, [d.key]: d.icon }), {});

export default component$(() => {
  useStylesScoped$(styles);

  const profileState = useSignal<ProfileRow | null>(null);
  const loading = useSignal(true);
  
  const activeTab = useSignal<"profile" | "social" | "theme">("profile");

  const slug = useSignal("");
  const title = useSignal("");
  const bioField = useSignal("");
  const about = useSignal("");
  const avatarUrl = useSignal("");
  const avatarPreview = useSignal("");
  const isPublic = useSignal(true);

  const socialLinks = useSignal<Record<string, string>>({});
  
  const themeForm = useStore<ProfileThemeSettings>({ ...PROFILE_THEME_DEFAULT });

  const isRunning = useSignal({ basics: false, social: false, theme: false });
  const loadError = useSignal<string | null>(null);
  const basicsMessage = useSignal<{ type: "success" | "error"; text: string } | null>(null);
  const socialMessage = useSignal<{ type: "success" | "error"; text: string } | null>(null);
  const themeMessage = useSignal<{ type: "success" | "error"; text: string } | null>(null);

  const ctx = useAppContext();

  // Track activeProfileId — only fetch once the layout boot sets it.
  // This fixes the race condition where getProfile() runs before
  // switchProject() is called in the layout boot sequence.
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const profileId = track(() => ctx.activeProfileId.value);
    if (!profileId) return; // not ready yet — wait for layout to set it

    // Reset error/data state on profile switch
    loadError.value = null;
    loading.value = true;

    const doFetch = async () => {
      const p = await getProfile();
      profileState.value = p;
      slug.value = p.slug || "";
      title.value = p.title || "";
      bioField.value = p.bio || "";
      about.value = p.about || "";
      avatarUrl.value = p.avatar_url || "";
      avatarPreview.value = p.avatar_url || "";

      const sLinks: Record<string, string> = {};
      if (p.social_links) {
        try {
          const arr = JSON.parse(p.social_links);
          if (Array.isArray(arr)) {
            arr.forEach(i => { if (i.platform && i.url) sLinks[String(i.platform).toLowerCase()] = i.url; });
          }
        } catch(e) {}
      }
      socialLinks.value = sLinks;

      if (p.profile_theme) {
        try {
          const th = JSON.parse(p.profile_theme);
          Object.assign(themeForm, normalizeProfileTheme(th));
        } catch(e) {}
      }
    };

    try {
      await doFetch();
    } catch(e: any) {
      const msg = String(e);
      // If Rust state is missing (active_profile_id or user_db), force-sync and retry once
      const needsSync = msg.includes("No active project") || msg.includes("Not connected to project database");
      if (needsSync && profileId) {
        console.warn("[profile] Rust state missing — force-switching:", profileId, "| error:", msg);
        try {
          const { switchProject } = await import("~/lib/ipc");
          await switchProject(profileId);
          // Give UserDB reconnect time to complete (Turso round-trip)
          await new Promise(r => setTimeout(r, 1500));
          await doFetch(); // retry after sync
          return;
        } catch (retryErr) {
          loadError.value = String(retryErr);
          console.error("[profile] retry failed:", retryErr);
        }
      } else {
        console.error("[profile] getProfile error:", msg);
        loadError.value = msg;
      }
    } finally {
      loading.value = false;
    }
  });

  const themePreview = useComputed$(() => {
    const previewTheme = normalizeProfileTheme({ ...PROFILE_THEME_DEFAULT, ...themeForm });
    const patternStyle = resolvePatternStyle(previewTheme.backgroundPattern, previewTheme);
    const backgroundImages: string[] = [];
    if (previewTheme.backgroundImageUrl) backgroundImages.push(`url(${previewTheme.backgroundImageUrl})`);
    if (patternStyle.backgroundImage) backgroundImages.push(patternStyle.backgroundImage);

    const containerStyle: Record<string, string> = {
      backgroundColor: previewTheme.backgroundColor,
      color: previewTheme.textColor,
      borderColor: previewTheme.borderColor,
      "--card-button-bg": previewTheme.cardButtonColor,
    };
    containerStyle.backgroundImage = backgroundImages.length > 0 ? backgroundImages.join(", ") : "none";
    if (patternStyle.backgroundSize) containerStyle.backgroundSize = patternStyle.backgroundSize;
    if (patternStyle.backgroundPosition) containerStyle.backgroundPosition = patternStyle.backgroundPosition;
    if (patternStyle.backgroundRepeat) containerStyle.backgroundRepeat = patternStyle.backgroundRepeat;

    return {
      container: containerStyle,
      card: { backgroundColor: previewTheme.cardColor, color: previewTheme.textColor, borderColor: previewTheme.borderColor },
      button: { backgroundColor: previewTheme.buttonColor, color: resolveButtonTextColor(previewTheme.buttonColor, previewTheme.textColor) },
      cardButton: { backgroundColor: previewTheme.cardButtonColor, color: resolveButtonTextColor(previewTheme.cardButtonColor, previewTheme.textColor), border: `1px solid ${previewTheme.borderColor}` },
      muted: { color: previewTheme.inactiveTextColor },
      theme: previewTheme,
    } as const;
  });

  const socialPreview = useComputed$(() =>
    SOCIAL_LINK_DEFINITIONS
      .map((d) => {
        const v = socialLinks.value[d.key];
        if (!v) return null;
        return { key: d.key, label: d.label, href: v, value: v };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
  );

  return (
    <>
      {loading.value ? (
          <div style="display:flex;align-items:center;justify-content:center;height:12rem;color:var(--text-secondary);">Loading...</div>
        ) : loadError.value ? (
          <div style="padding:2rem;color:#f87171;font-size:0.875rem;word-break:break-word;">Error: {loadError.value}</div>
        ) : (
          <section class="profile-main">
            <div class="form-wrapper">
              <div class="form-card">
                <div class="tab-list">
                  <button type="button" class={`tab-trigger ${activeTab.value === "profile" ? "active" : ""}`} onClick$={() => { activeTab.value = "profile"; }}>Profile Info</button>
                  <button type="button" class={`tab-trigger ${activeTab.value === "social" ? "active" : ""}`} onClick$={() => { activeTab.value = "social"; }}>Social Links</button>
                  <button type="button" class={`tab-trigger ${activeTab.value === "theme" ? "active" : ""}`} onClick$={() => { activeTab.value = "theme"; }}>Profile Theme</button>
                </div>

                {activeTab.value === "profile" ? (
                  <div class="tab-panel">
                    {basicsMessage.value && <div class={`action-message ${basicsMessage.value.type}`}>{basicsMessage.value.text}</div>}
                    <form preventdefault:submit class="form-fields" onSubmit$={async () => {
                      isRunning.value.basics = true;
                      try {
                        await updateProfile({
                          title: title.value,
                          bio: bioField.value || null,
                          avatar_url: avatarUrl.value || null,
                          about: about.value || null,
                        });
                        basicsMessage.value = { type: "success", text: "Profile details saved" };
                        setTimeout(() => { basicsMessage.value = null; }, 3500);
                      } catch (e: any) {
                        basicsMessage.value = { type: "error", text: String(e) };
                      } finally {
                        isRunning.value.basics = false;
                      }
                    }}>
                      <div class="field-group">
                        <label class="field-label">Profile Picture</label>
                        <div class="avatar-field">
                          <div class="avatar-preview">
                            {avatarPreview.value ? <img src={avatarPreview.value} alt="Profile"  width="32" height="32" /> : <LuUser class="w-8 h-8" />}
                          </div>
                          <div class="avatar-controls">
                            <div class="avatar-row">
                              <input class="text-input" placeholder="https://" value={avatarUrl.value} onInput$={(e) => { avatarUrl.value = (e.target as HTMLInputElement).value; avatarPreview.value = avatarUrl.value; }} />
                              <button type="button" class="button-outlined" disabled><LuUpload class="w-4 h-4" /> Upload</button>
                            </div>
                            <p class="form-hint">Paste an image URL (WebP or PNG recommended).</p>
                          </div>
                        </div>
                      </div>

                      <div class="field-group">
                        <label class="field-label" for="title">Display Name *</label>
                        <input id="title" class="text-input" value={title.value} onInput$={(e) => { title.value = (e.target as HTMLInputElement).value; }} placeholder="Your name" />
                      </div>

                      <div class="field-group">
                        <label class="field-label" for="bio">Bio</label>
                        <textarea id="bio" class="text-area" rows={3} value={bioField.value} onInput$={(e) => { bioField.value = (e.target as HTMLTextAreaElement).value; }} placeholder="A short description that appears under your name." />
                        <p class="form-hint">Up to 150 characters.</p>
                      </div>

                      <div class="field-group">
                        <label class="field-label" for="about">About</label>
                        <textarea id="about" class="text-area" rows={5} value={about.value} onInput$={(e) => { about.value = (e.target as HTMLTextAreaElement).value; }} placeholder="Tell visitors more about yourself..." />
                        <p class="form-hint">This longer description lives on your public about section.</p>
                      </div>

                      <div class="form-footer">
                        <button type="submit" class="button-primary" disabled={isRunning.value.basics}>
                          <LuSave class="w-4 h-4" /> Save profile
                        </button>
                      </div>
                    </form>
                  </div>
                ) : activeTab.value === "social" ? (
                  <div class="tab-panel">
                    {socialMessage.value && <div class={`action-message ${socialMessage.value.type}`}>{socialMessage.value.text}</div>}
                    <form preventdefault:submit class="form-fields" onSubmit$={async () => {
                      isRunning.value.social = true;
                      try {
                        const arr = Object.entries(socialLinks.value)
                          .filter(([, v]) => v.trim())
                          .map(([platform, url]) => ({ platform: platform.charAt(0).toUpperCase() + platform.slice(1), url: url.trim() }));
                        await updateProfile({ social_links: JSON.stringify(arr) });
                        socialMessage.value = { type: "success", text: "Social links saved" };
                        setTimeout(() => { socialMessage.value = null; }, 3500);
                      } catch (e: any) {
                        socialMessage.value = { type: "error", text: e.message };
                      } finally {
                        isRunning.value.social = false;
                      }
                    }}>
                      <div class="social-grid two">
                        {SOCIAL_LINK_DEFINITIONS.map((def) => {
                          const Icon = SOCIAL_ICON_MAP[def.key];
                          const defKey = def.key;
                          return (
                            <div key={defKey} class="field-group">
                              <label class="field-label" for={defKey}><Icon class="icon-compact" /> {def.label}</label>
                              <input id={defKey} class="text-input" type={def.type === "text" ? "text" : def.type} value={socialLinks.value[defKey] ?? ""} placeholder={def.placeholder} onInput$={(e) => { socialLinks.value = { ...socialLinks.value, [defKey]: (e.target as HTMLInputElement).value }; }} />
                            </div>
                          );
                        })}
                      </div>
                      <div class="form-footer">
                        <button type="submit" class="button-primary" disabled={isRunning.value.social}>
                          <LuSave class="w-4 h-4" /> Save social links
                        </button>
                      </div>
                    </form>
                  </div>
                ) : (
                  <div class="tab-panel">
                    {themeMessage.value && <div class={`action-message ${themeMessage.value.type}`}>{themeMessage.value.text}</div>}
                    <form preventdefault:submit class="form-fields" onSubmit$={async () => {
                      isRunning.value.theme = true;
                      try {
                        // Backend update for theme not yet exposed in UpdateProfileData, but local state works
                        themeMessage.value = { type: "success", text: "Theme preview updated" };
                        setTimeout(() => { themeMessage.value = null; }, 3500);
                      } finally {
                        isRunning.value.theme = false;
                      }
                    }}>
                      <div class="field-inline two">
                        <div class="field-group">
                          <label class="field-label">Background Color</label>
                          <input class="text-input" value={themeForm.backgroundColor} onInput$={(e) => { themeForm.backgroundColor = (e.target as HTMLInputElement).value; }} />
                        </div>
                        <div class="field-group">
                          <label class="field-label">Card Color</label>
                          <input class="text-input" value={themeForm.cardColor} onInput$={(e) => { themeForm.cardColor = (e.target as HTMLInputElement).value; }} />
                        </div>
                      </div>
                      <div class="field-inline two">
                        <div class="field-group">
                          <label class="field-label">Border Color</label>
                          <input class="text-input" value={themeForm.borderColor} onInput$={(e) => { themeForm.borderColor = (e.target as HTMLInputElement).value; }} />
                        </div>
                        <div class="field-group">
                          <label class="field-label">Text Color</label>
                          <input class="text-input" value={themeForm.textColor} onInput$={(e) => { themeForm.textColor = (e.target as HTMLInputElement).value; }} />
                        </div>
                      </div>
                      <div class="field-inline two">
                        <div class="field-group">
                          <label class="field-label">Inactive Text</label>
                          <input class="text-input" value={themeForm.inactiveTextColor} onInput$={(e) => { themeForm.inactiveTextColor = (e.target as HTMLInputElement).value; }} />
                        </div>
                        <div class="field-group">
                          <label class="field-label">Button Color</label>
                          <input class="text-input" value={themeForm.buttonColor} onInput$={(e) => { themeForm.buttonColor = (e.target as HTMLInputElement).value; }} />
                        </div>
                      </div>
                      <div class="field-group">
                        <label class="field-label">Background Pattern</label>
                        <select class="select-input" value={themeForm.backgroundPattern} onChange$={(e) => { themeForm.backgroundPattern = (e.target as HTMLSelectElement).value; }}>
                          {PROFILE_THEME_PATTERNS.map((opt) => (
                            <option key={opt.id} value={opt.id}>{opt.label}</option>
                          ))}
                        </select>
                      </div>
                      
                      <div class="field-inline two">
                        <div class="field-group">
                          <label class="field-label">Heading Font</label>
                          <select class="select-input" value={themeForm.headingFont} onChange$={(e) => { themeForm.headingFont = (e.target as HTMLSelectElement).value; }}>
                            {PROFILE_THEME_FONTS.map((font) => (
                              <option key={font} value={font}>{font}</option>
                            ))}
                          </select>
                        </div>
                        <div class="field-group">
                          <label class="field-label">Body Font</label>
                          <select class="select-input" value={themeForm.bodyFont} onChange$={(e) => { themeForm.bodyFont = (e.target as HTMLSelectElement).value; }}>
                            {PROFILE_THEME_FONTS.map((font) => (
                              <option key={font} value={font}>{font}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div class="field-group">
                        <label class="field-label">Background Image URL</label>
                        <input class="text-input" value={themeForm.backgroundImageUrl} placeholder="https://cdn.example.com/background.avif" onInput$={(e) => { themeForm.backgroundImageUrl = (e.target as HTMLInputElement).value; }} />
                        <p class="form-hint">Only HTTPS .avif images up to 200KB are supported.</p>
                      </div>
                      
                      <div class="form-footer">
                        <button type="button" class="button-outlined" onClick$={() => { Object.assign(themeForm, PROFILE_THEME_DEFAULT); }}>
                          <LuRotateCcw class="w-4 h-4" /> Reset to default
                        </button>
                        <button type="submit" class="button-primary" disabled={isRunning.value.theme}>
                          <LuSave class="w-4 h-4" /> Save theme
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            </div>

            <div style={`position:sticky; top:2.5rem; ${activeTab.value === "theme" ? Object.entries(themePreview.value.container).map(([k,v])=>`${k.replace(/([A-Z])/g,'-$1').toLowerCase()}:${v}`).join(';') : ''}`}>
              <div class="preview-card">
                <div class="preview-header">
                  <div class="preview-avatar">
                    {avatarPreview.value ? <img src={avatarPreview.value} alt="Profile"  width="32" height="32" /> : <LuUser class="w-8 h-8" />}
                  </div>
                  <h2 class="preview-username">@{slug.value || "your-username"}</h2>
                </div>
                {bioField.value && <p class="preview-bio" style="text-align: center;">{bioField.value}</p>}
                
                <div class="social-chips">
                  {socialPreview.value.map(item => (
                    <span key={item.key} class="social-chip">
                      {item.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}
    </>
  );
});

export const head: DocumentHead = { title: "Profile Settings | BusinessKit" };
