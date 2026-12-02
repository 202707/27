// src/routes/dashboard/settings/index.tsx
//
// Unified Settings page — hosts General, Plan & Billing, Workspace, and Profile tabs
// using modular tab components from src/components/settings/.

import { component$, useSignal, useStore, useTask$, useVisibleTask$, useStylesScoped$, useContext, $ } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import { useLocation } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";

import { SettingsContext } from "./layout";
import styles from "./settings.css?inline";
import { useAppContext } from "~/lib/app-context";
import { SettingsTabs, type SettingsTabItem } from "~/components/settings/SettingsTabs";
import { GeneralSettingsTab } from "~/components/settings/GeneralSettingsTab";
import { PlanBillingTab, type PlanAllocations } from "~/components/settings/PlanBillingTab";
import { WorkspaceSettingsTab } from "~/components/settings/WorkspaceSettingsTab";
import { ProfileInfoTab } from "~/components/settings/ProfileInfoTab";
import { SocialLinksTab } from "~/components/settings/SocialLinksTab";
import { ProfileThemeTab } from "~/components/settings/ProfileThemeTab";
import { ProfilePreviewCard } from "~/components/settings/ProfilePreviewCard";
import { createInitialProfileFormStore, hydrateProfileFormStore, type ProfileFormStore } from "~/components/settings/profile-form";
import type { ProfileRow } from "~/lib/types";

type SettingsTabId = "general" | "plan" | "workspace" | "profile" | "social" | "theme";

const SETTINGS_TABS: ReadonlyArray<SettingsTabItem> = [
  { id: "general", label: "General" },
  { id: "plan", label: "Plan & Billing" },
  { id: "workspace", label: "Workspace" },
  { id: "profile", label: "Profile Info" },
  { id: "social", label: "Social Links" },
  { id: "theme", label: "Profile Theme" },
];

const VALID_TABS = new Set<string>(SETTINGS_TABS.map((t) => t.id));

export default component$(() => {
  useStylesScoped$(styles);
  const ctx = useAppContext();

  const loc = useLocation();
  const rawTab = loc.url.searchParams.get("tab") || "general";
  const initialTab: SettingsTabId = VALID_TABS.has(rawTab) ? (rawTab as SettingsTabId) : "general";
  const activeTab = useSignal<string>(initialTab);

  const settingsCtx = useContext(SettingsContext);
  const loading = settingsCtx.loading;

  const org = useSignal<any>(null);
  const settings = useSignal<any>(null);
  const currentUserId = useSignal<string | null>(null);
  const userRole = useSignal<string>("owner");
  const planAllocations = useSignal<PlanAllocations | null>(null);
  const fetchError = useSignal<string | null>(null);

  const profileForm = useStore<ProfileFormStore>(createInitialProfileFormStore());

  useTask$(({ track }) => {
    track(() => settingsCtx.profile);
    if (settingsCtx.profile) {
      hydrateProfileFormStore(profileForm, settingsCtx.profile);
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    track(() => settingsCtx.profile);
    try {
      fetchError.value = null;
      const [fetchedSettings, fetchedAllocations, auth, myAccess]: [any, any, any, any] = await Promise.all([
        invoke("get_settings").catch(() => null),
        invoke("get_plan_allocations").catch(() => null),
        invoke("auth_status").catch(() => null),
        invoke("get_my_access").catch(() => null),
      ]);

      const [fetchedOrg, fetchedLicense, fetchedProfiles]: [any, any, any] = await Promise.all([
        invoke("get_organization").catch(() => null),
        invoke("get_license_status").catch(() => null),
        invoke("get_projects").catch(() => null),
      ]);

      org.value = fetchedOrg;
      settings.value = fetchedSettings;
      planAllocations.value = fetchedAllocations;
      if (fetchedLicense) {
        ctx.license.value = fetchedLicense;
      }
      if (Array.isArray(fetchedProfiles)) {
        ctx.profiles.value = fetchedProfiles;
      }
      if (myAccess?.role) {
        userRole.value = myAccess.role;
      }
      if (auth?.user?.id) {
        currentUserId.value = auth.user.id;
      } else if (auth?.user_id) {
        currentUserId.value = auth.user_id;
      }
    } catch (e: any) {
      console.error("Failed to load settings data", e);
      fetchError.value = e.message || String(e);
    }
  });

  const isOrgOwner = !currentUserId.value || !org.value?.owner_user_id || org.value.owner_user_id === currentUserId.value;
  const isOrgAdminOrOwner = isOrgOwner || ["owner", "admin", "manager"].includes(userRole.value.toLowerCase());
  const isProfileTab = activeTab.value === "profile" || activeTab.value === "social" || activeTab.value === "theme";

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
      ) : (
        <section class="profile-main">
          <div class="form-wrapper">
            <div class="form-card">
              <SettingsTabs tabs={SETTINGS_TABS} activeTab={activeTab} />

              {activeTab.value === "general" ? (
                <GeneralSettingsTab settings={settings.value} />
              ) : activeTab.value === "plan" ? (
                <PlanBillingTab
                  org={org.value}
                  planAllocations={planAllocations.value}
                  isOrgAdminOrOwner={isOrgAdminOrOwner}
                  onAllocationsUpdated$={$((allocations: PlanAllocations) => {
                    planAllocations.value = allocations;
                  })}
                />
              ) : activeTab.value === "workspace" ? (
                <WorkspaceSettingsTab orgName={org.value?.name || ""} />
              ) : activeTab.value === "profile" ? (
                <ProfileInfoTab form={profileForm} onProfileSaved$={handleProfileSaved} />
              ) : activeTab.value === "social" ? (
                <SocialLinksTab form={profileForm} onSaved$={handleSocialSaved} />
              ) : (
                <ProfileThemeTab form={profileForm} />
              )}
            </div>
          </div>

          {isProfileTab && (
            <ProfilePreviewCard form={profileForm} isThemeMode={activeTab.value === "theme"} />
          )}
        </section>
      )}
    </>
  );
});

export const head: DocumentHead = {
  title: "Settings | BusinessKit",
};
