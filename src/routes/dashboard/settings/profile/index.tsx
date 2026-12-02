// src/routes/dashboard/settings/profile/index.tsx
//
// Profile Settings route — renders Profile Info, Social Links, and Profile Theme tabs
// using the shared components from src/components/settings/.

import { component$, useSignal, useTask$, useStylesScoped$, useStore, useContext, $ } from "@builder.io/qwik";
import { useLocation, type DocumentHead } from "@builder.io/qwik-city";

import styles from "./profile.css?inline";
import { SettingsContext } from "../layout";
import { SettingsTabs, type SettingsTabItem } from "~/components/settings/SettingsTabs";
import { ProfileInfoTab } from "~/components/settings/ProfileInfoTab";
import { SocialLinksTab } from "~/components/settings/SocialLinksTab";
import { ProfileThemeTab } from "~/components/settings/ProfileThemeTab";
import { ProfilePreviewCard } from "~/components/settings/ProfilePreviewCard";
import { createInitialProfileFormStore, hydrateProfileFormStore, type ProfileFormStore } from "~/components/settings/profile-form";
import type { ProfileRow } from "~/lib/types";

const PROFILE_TABS: ReadonlyArray<SettingsTabItem> = [
  { id: "profile", label: "Profile Info" },
  { id: "social", label: "Social Links" },
  { id: "theme", label: "Profile Theme" },
];

const VALID_TABS = new Set<string>(PROFILE_TABS.map((t) => t.id));

export default component$(() => {
  useStylesScoped$(styles);

  const loc = useLocation();
  const rawTab = loc.url.searchParams.get("tab") || "profile";
  const activeTab = useSignal<string>(VALID_TABS.has(rawTab) ? rawTab : "profile");

  const settingsCtx = useContext(SettingsContext);
  const loading = settingsCtx.loading;
  const loadError = useSignal<string | null>(null);

  const profileForm = useStore<ProfileFormStore>(createInitialProfileFormStore());

  useTask$(({ track }) => {
    track(() => settingsCtx.profile);
    const p = settingsCtx.profile;
    if (p) {
      hydrateProfileFormStore(profileForm, p);
    } else if (settingsCtx.error) {
      loadError.value = settingsCtx.error;
    }
  });

  const handleProfileSaved = $(async (updated: ProfileRow | null) => {
    if (updated) {
      settingsCtx.profile = updated;
    }
    await settingsCtx.refresh();
  });

  const handleSocialSaved = $(async () => {
    await settingsCtx.refresh();
  });

  return (
    <>
      {loading ? (
        <div style="display:flex;align-items:center;justify-content:center;height:12rem;color:var(--text-secondary);">Loading...</div>
      ) : loadError.value ? (
        <div style="padding:2rem;color:#f87171;font-size:0.875rem;word-break:break-word;">Error: {loadError.value}</div>
      ) : (
        <section class="profile-main">
          <div class="form-wrapper">
            <div class="form-card">
              <SettingsTabs tabs={PROFILE_TABS} activeTab={activeTab} />

              {activeTab.value === "profile" ? (
                <ProfileInfoTab form={profileForm} onProfileSaved$={handleProfileSaved} />
              ) : activeTab.value === "social" ? (
                <SocialLinksTab form={profileForm} onSaved$={handleSocialSaved} />
              ) : (
                <ProfileThemeTab form={profileForm} />
              )}
            </div>
          </div>

          <ProfilePreviewCard form={profileForm} isThemeMode={activeTab.value === "theme"} />
        </section>
      )}
    </>
  );
});

export const head: DocumentHead = { title: "Profile Settings | BusinessKit" };
