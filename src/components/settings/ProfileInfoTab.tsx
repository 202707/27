// src/components/settings/ProfileInfoTab.tsx
//
// Profile Info settings tab panel (avatar, handle/slug, display name, home page selector, bio, about).

import { component$, useSignal, useVisibleTask$, useComputed$, useStylesScoped$, $, type PropFunction } from "@builder.io/qwik";
import {
  LuUpload, LuUser, LuSave, LuSearch, LuChevronDown,
  LuShoppingBag, LuFolder, LuFileText, LuLink, LuCheck,
} from "@qwikest/icons/lucide";
import { updateProfile } from "~/lib/ipc";
import { useAppContext } from "~/lib/app-context";
import { isReservedSlug } from "~/lib/reserved-slugs";
import { MediaPickerModal, type MediaItem } from "~/components/media/MediaPickerModal";
import { MediaModal } from "~/components/media/MediaModal";
import type { ProfileRow } from "~/lib/types";
import type { ProfileFormStore, HomePageOption } from "./profile-form";
import { FORM_CONTROLS_CSS } from "./settings-styles";

interface ProfileInfoTabProps {
  form: ProfileFormStore;
  onProfileSaved$: PropFunction<(updated: ProfileRow | null) => Promise<void> | void>;
}

const PROFILE_INFO_STYLES = `
${FORM_CONTROLS_CSS}

.avatar-field {
  display: flex;
  align-items: center;
  gap: 1.25rem;
}

.avatar-preview {
  width: 5.25rem;
  height: 5.25rem;
  border-radius: 50%;
  overflow: hidden;
  background: var(--muted);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
}

.avatar-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-controls {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.avatar-row {
  display: flex;
  gap: 0.65rem;
}

.avatar-row .text-input {
  flex: 1;
}

@media (max-width: 640px) {
  .avatar-field {
    flex-direction: column;
    align-items: flex-start;
  }
  .avatar-preview {
    width: 4.75rem;
    height: 4.75rem;
  }
  .avatar-row {
    width: 100%;
    flex-direction: column;
  }
}
`;

export const ProfileInfoTab = component$<ProfileInfoTabProps>(({ form, onProfileSaved$ }) => {
  useStylesScoped$(PROFILE_INFO_STYLES);

  const ctx = useAppContext();
  const avatarPickerOpen = useSignal(false);
  const avatarUploadOpen = useSignal(false);
  const homePageSearch = useSignal("");
  const isDropdownOpen = useSignal(false);
  const isSaving = useSignal(false);
  const message = useSignal<{ type: "success" | "error"; text: string } | null>(null);

  const availablePages = useSignal<HomePageOption[]>([]);
  const availableProducts = useSignal<HomePageOption[]>([]);
  const availableShopItems = useSignal<HomePageOption[]>([]);

  const loadDropdownData = $(async () => {
    try {
      const { invoke } = await import("@tauri-apps/api/core");

      try {
        const pages: any = await invoke("get_pages_by_profile");
        if (Array.isArray(pages)) {
          availablePages.value = pages.map((pg) => ({
            slug: `/${pg.slug}`,
            name: pg.title || pg.slug,
            type: "Page",
            path: `/${pg.slug}`,
          }));
        }
      } catch { /* ignore */ }

      try {
        const prods: any = await invoke("get_products", {});
        if (Array.isArray(prods)) {
          availableProducts.value = prods.map((prod) => ({
            slug: `/d/${prod.slug}`,
            name: prod.title || prod.slug,
            type: "Product",
            path: `/d/${prod.slug}`,
          }));
        }
      } catch { /* ignore */ }

      try {
        const items: any = await invoke("shop_list_items", {});
        if (Array.isArray(items)) {
          availableShopItems.value = items.map((it) => ({
            slug: `/p/${it.slug}`,
            name: it.name || it.slug,
            type: "Shop Item",
            path: `/p/${it.slug}`,
          }));
        }
      } catch { /* ignore */ }
    } catch { /* ignore */ }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    await loadDropdownData();
  });

  const filteredHomeOptions = useComputed$(() => {
    const q = homePageSearch.value.trim().toLowerCase();
    const filterList = (list: HomePageOption[]) => {
      if (!q) return list.slice(0, 5);
      return list
        .filter((item) => item.name.toLowerCase().includes(q) || item.slug.toLowerCase().includes(q) || item.path.toLowerCase().includes(q))
        .slice(0, 5);
    };
    return {
      categories: filterList(form.availableCategories),
      pages: filterList(availablePages.value),
      products: filterList(availableProducts.value),
      shopItems: filterList(availableShopItems.value),
    };
  });

  const selectedItemDisplay = useComputed$(() => {
    const val = form.homePage.trim().toLowerCase();
    if (!val) return "Default (All Links)";

    for (const list of [form.availableCategories, availablePages.value, availableProducts.value, availableShopItems.value]) {
      const match = list.find((c) => c.slug.toLowerCase() === val || c.path.toLowerCase() === val);
      if (match) return `${match.name} (${match.path})`;
    }
    return val;
  });

  return (
    <div class="tab-panel">
      {message.value && <div class={`action-message ${message.value.type}`}>{message.value.text}</div>}
      <form
        preventdefault:submit
        class="form-fields"
        onSubmit$={async () => {
          isSaving.value = true;
          try {
            const cleanSlug = form.slug.trim().toLowerCase();
            if (!cleanSlug) {
              message.value = { type: "error", text: "Profile handle (username) cannot be empty" };
              isSaving.value = false;
              return;
            }
            if (isReservedSlug(cleanSlug)) {
              message.value = { type: "error", text: `'${cleanSlug}' is a reserved system handle and cannot be used` };
              isSaving.value = false;
              return;
            }

            const updated = await updateProfile({
              slug: cleanSlug,
              title: form.title,
              bio: form.bio || null,
              avatar_url: form.avatarUrl || null,
              about: form.about || null,
              home_page: form.homePage || null,
            });

            if (updated) {
              form.slug = updated.slug || cleanSlug;
              form.title = updated.title || form.title;
            }

            try {
              const { invoke: tauriInvoke } = await import("@tauri-apps/api/core");
              const updatedProjects = await tauriInvoke<any[]>("get_projects");
              if (Array.isArray(updatedProjects)) {
                ctx.profiles.value = updatedProjects;
              }
            } catch (e) {
              console.warn("Failed to refresh ctx.profiles", e);
            }

            await onProfileSaved$(updated ?? null);
            message.value = { type: "success", text: "Profile details saved" };
            setTimeout(() => { message.value = null; }, 3500);
          } catch (e: any) {
            message.value = { type: "error", text: String(e) };
          } finally {
            isSaving.value = false;
          }
        }}
      >
        <div class="field-group">
          <label class="field-label">Profile Picture</label>
          <div class="avatar-field">
            <div class="avatar-preview">
              {form.avatarPreview
                ? <img src={form.avatarPreview} alt="Profile" width="32" height="32" />
                : <LuUser class="w-8 h-8" />}
            </div>
            <div class="avatar-controls">
              <div class="avatar-row" style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                <input
                  class="text-input"
                  placeholder="https://"
                  value={form.avatarUrl}
                  onInput$={(e) => {
                    form.avatarUrl = (e.target as HTMLInputElement).value;
                    form.avatarPreview = form.avatarUrl;
                  }}
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  class="button-outlined"
                  title="Browse Media Library"
                  onClick$={() => { avatarPickerOpen.value = true; }}
                  style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", padding: 0, cursor: "pointer", flexShrink: 0, borderRadius: "0.375rem" }}
                >
                  <LuFolder class="w-4 h-4" />
                </button>
                <button
                  type="button"
                  class="button-primary"
                  title="Upload New Media"
                  onClick$={() => { avatarUploadOpen.value = true; }}
                  style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", padding: 0, cursor: "pointer", flexShrink: 0, borderRadius: "0.375rem" }}
                >
                  <LuUpload class="w-4 h-4" />
                </button>
              </div>
              <p class="form-hint">Paste an image URL or choose/upload from Media Library.</p>
            </div>
          </div>
        </div>

        <div class="field-group">
          <label class="field-label" for="profile-slug">Profile Handle / Username *</label>
          <div style="position:relative;display:flex;align-items:center;">
            <span style="position:absolute;left:0.75rem;color:var(--text-secondary);font-weight:500;font-size:0.875rem;pointer-events:none;z-index:2;">@</span>
            <input
              id="profile-slug"
              class="text-input"
              style="padding-left:2.2rem;"
              value={form.slug}
              onInput$={(e) => {
                form.slug = (e.target as HTMLInputElement).value.toLowerCase().replace(/[^a-z0-9_-]/g, "");
              }}
              placeholder="username"
            />
          </div>
          <p class="form-hint">Your unique public profile handle (e.g. username.businesskit.io or businesskit.io/username).</p>
        </div>

        <div class="field-group">
          <label class="field-label" for="profile-title">Display Name *</label>
          <input
            id="profile-title"
            class="text-input"
            value={form.title}
            onInput$={(e) => { form.title = (e.target as HTMLInputElement).value; }}
            placeholder="Your name"
          />
        </div>

        {/* Home Page (Default View) selector with 4-table dropdown */}
        <div class="field-group" style="position:relative;">
          <label class="field-label" for="home_page">Home Page (Default View)</label>
          <div style="position:relative;display:flex;align-items:center;">
            <input
              id="home_page"
              class="text-input"
              style="cursor:pointer;padding-right:2.5rem;"
              value={selectedItemDisplay.value}
              placeholder="Default (All Links)"
              readOnly
              onClick$={async () => {
                isDropdownOpen.value = !isDropdownOpen.value;
                if (isDropdownOpen.value) await loadDropdownData();
              }}
            />
            <button
              type="button"
              onClick$={async () => {
                isDropdownOpen.value = !isDropdownOpen.value;
                if (isDropdownOpen.value) await loadDropdownData();
              }}
              style="position:absolute;right:0.75rem;background:none;border:none;color:var(--text-secondary);cursor:pointer;display:flex;align-items:center;"
            >
              <LuChevronDown class="w-4 h-4" />
            </button>
          </div>
          <p class="form-hint">Select the category, custom page, digital product, or shop item that loads as the default home view.</p>

          {isDropdownOpen.value && (
            <div style="position:absolute;top:100%;left:0;right:0;z-index:50;margin-top:0.35rem;background:var(--surface-2);border:1px solid var(--border);border-radius:0.5rem;box-shadow:0 12px 30px rgba(0,0,0,0.35);max-height:22rem;overflow-y:auto;padding:0.5rem;display:flex;flex-direction:column;gap:0.65rem;">
              <div style="position:sticky;top:0;background:var(--surface-2);padding-bottom:0.35rem;border-bottom:1px solid var(--border);display:flex;gap:0.35rem;align-items:center;z-index:2;">
                <LuSearch class="w-4 h-4" style="color:var(--text-secondary);margin-left:0.5rem;flex-shrink:0;" />
                <input
                  class="text-input"
                  style="border:none;background:transparent;padding:0.4rem;font-size:0.875rem;outline:none;flex:1;"
                  placeholder="Search across 4 tables..."
                  value={homePageSearch.value}
                  onInput$={(e) => { homePageSearch.value = (e.target as HTMLInputElement).value; }}
                  autoFocus
                />
                {form.homePage && (
                  <button
                    type="button"
                    onClick$={() => {
                      form.homePage = "";
                      isDropdownOpen.value = false;
                    }}
                    style="padding:0.25rem 0.5rem;border:none;background:var(--surface-3);color:var(--text-secondary);border-radius:0.25rem;font-size:0.75rem;cursor:pointer;"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div>
                <div style="font-size:0.75rem;font-weight:600;color:var(--text-secondary);padding:0.25rem 0.5rem;text-transform:uppercase;letter-spacing:0.05em;display:flex;align-items:center;gap:0.35rem;">
                  <LuLink class="w-3.5 h-3.5" /> Links & Categories (/c/[slug])
                </div>
                {filteredHomeOptions.value.categories.length > 0 ? (
                  filteredHomeOptions.value.categories.map((cat) => {
                    const val = form.homePage.trim().toLowerCase();
                    const isSelected = val === cat.slug.toLowerCase() || val === cat.path.toLowerCase() || (cat.slug === "all" && !val);
                    return (
                      <div
                        key={cat.slug}
                        onClick$={() => { form.homePage = cat.slug; isDropdownOpen.value = false; }}
                        style={`display:flex;align-items:center;justify-content:space-between;padding:0.45rem 0.6rem;border-radius:0.375rem;cursor:pointer;background:${isSelected ? "rgba(99,102,241,0.22)" : "transparent"};border:${isSelected ? "1px solid #818cf8" : "1px solid transparent"};color:var(--text-primary);font-size:0.875rem;`}
                      >
                        <div style="display:flex;align-items:center;gap:0.5rem;">
                          <span style={`font-weight:${isSelected ? "600" : "500"};`}>{cat.name}</span>
                          <span style="font-size:0.75rem;color:var(--text-secondary);">{cat.path}</span>
                          {isSelected && <LuCheck class="w-4 h-4" style="color:#818cf8;" />}
                        </div>
                        <span style={`font-size:0.7rem;padding:0.15rem 0.45rem;border-radius:0.25rem;background:${isSelected ? "#4f46e5" : "var(--surface-3)"};color:${isSelected ? "#ffffff" : "var(--text-secondary)"};font-weight:${isSelected ? "700" : "500"};`}>
                          Links
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <div style="font-size:0.75rem;color:var(--text-secondary);padding:0.3rem 0.5rem;font-style:italic;">No matching links or categories</div>
                )}
              </div>

              <div>
                <div style="font-size:0.75rem;font-weight:600;color:var(--text-secondary);padding:0.25rem 0.5rem;text-transform:uppercase;letter-spacing:0.05em;display:flex;align-items:center;gap:0.35rem;">
                  <LuFileText class="w-3.5 h-3.5" /> Custom Pages (/[slug])
                </div>
                {filteredHomeOptions.value.pages.length > 0 ? (
                  filteredHomeOptions.value.pages.map((pg) => {
                    const val = form.homePage.trim().toLowerCase();
                    const isSelected = val === pg.slug.toLowerCase() || val === pg.path.toLowerCase();
                    return (
                      <div
                        key={pg.slug}
                        onClick$={() => { form.homePage = pg.slug; isDropdownOpen.value = false; }}
                        style={`display:flex;align-items:center;justify-content:space-between;padding:0.45rem 0.6rem;border-radius:0.375rem;cursor:pointer;background:${isSelected ? "rgba(59,130,246,0.22)" : "transparent"};border:${isSelected ? "1px solid #60a5fa" : "1px solid transparent"};color:var(--text-primary);font-size:0.875rem;`}
                      >
                        <div style="display:flex;align-items:center;gap:0.5rem;">
                          <span style={`font-weight:${isSelected ? "600" : "500"};`}>{pg.name}</span>
                          <span style="font-size:0.75rem;color:var(--text-secondary);">{pg.path}</span>
                          {isSelected && <LuCheck class="w-4 h-4" style="color:#60a5fa;" />}
                        </div>
                        <span style={`font-size:0.7rem;padding:0.15rem 0.45rem;border-radius:0.25rem;background:${isSelected ? "#2563eb" : "rgba(59,130,246,0.15)"};color:${isSelected ? "#ffffff" : "#60a5fa"};font-weight:${isSelected ? "700" : "500"};`}>
                          Page
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <div style="font-size:0.75rem;color:var(--text-secondary);padding:0.3rem 0.5rem;font-style:italic;">No custom pages found</div>
                )}
              </div>

              <div>
                <div style="font-size:0.75rem;font-weight:600;color:var(--text-secondary);padding:0.25rem 0.5rem;text-transform:uppercase;letter-spacing:0.05em;display:flex;align-items:center;gap:0.35rem;">
                  <LuFolder class="w-3.5 h-3.5" /> Digital Products (/d/[slug])
                </div>
                {filteredHomeOptions.value.products.length > 0 ? (
                  filteredHomeOptions.value.products.map((prod) => {
                    const val = form.homePage.trim().toLowerCase();
                    const isSelected = val === prod.slug.toLowerCase() || val === prod.path.toLowerCase();
                    return (
                      <div
                        key={prod.slug}
                        onClick$={() => { form.homePage = prod.slug; isDropdownOpen.value = false; }}
                        style={`display:flex;align-items:center;justify-content:space-between;padding:0.45rem 0.6rem;border-radius:0.375rem;cursor:pointer;background:${isSelected ? "rgba(168,85,247,0.22)" : "transparent"};border:${isSelected ? "1px solid #c084fc" : "1px solid transparent"};color:var(--text-primary);font-size:0.875rem;`}
                      >
                        <div style="display:flex;align-items:center;gap:0.5rem;">
                          <span style={`font-weight:${isSelected ? "600" : "500"};`}>{prod.name}</span>
                          <span style="font-size:0.75rem;color:var(--text-secondary);">{prod.path}</span>
                          {isSelected && <LuCheck class="w-4 h-4" style="color:#c084fc;" />}
                        </div>
                        <span style={`font-size:0.7rem;padding:0.15rem 0.45rem;border-radius:0.25rem;background:${isSelected ? "#9333ea" : "rgba(168,85,247,0.15)"};color:${isSelected ? "#ffffff" : "#c084fc"};font-weight:${isSelected ? "700" : "500"};`}>
                          Digital
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <div style="font-size:0.75rem;color:var(--text-secondary);padding:0.3rem 0.5rem;font-style:italic;">No digital products found</div>
                )}
              </div>

              <div>
                <div style="font-size:0.75rem;font-weight:600;color:var(--text-secondary);padding:0.25rem 0.5rem;text-transform:uppercase;letter-spacing:0.05em;display:flex;align-items:center;gap:0.35rem;">
                  <LuShoppingBag class="w-3.5 h-3.5" /> Shop Items (/p/[slug])
                </div>
                {filteredHomeOptions.value.shopItems.map((item) => {
                  const val = form.homePage.trim().toLowerCase();
                  const isSelected = val === item.slug.toLowerCase() || val === item.path.toLowerCase();
                  return (
                    <div
                      key={item.slug}
                      onClick$={() => { form.homePage = item.slug; isDropdownOpen.value = false; }}
                      style={`display:flex;align-items:center;justify-content:space-between;padding:0.45rem 0.6rem;border-radius:0.375rem;cursor:pointer;background:${isSelected ? "rgba(34,197,94,0.22)" : "transparent"};border:${isSelected ? "1px solid #4ade80" : "1px solid transparent"};color:var(--text-primary);font-size:0.875rem;`}
                    >
                      <div style="display:flex;align-items:center;gap:0.5rem;">
                        <span style={`font-weight:${isSelected ? "600" : "500"};`}>{item.name}</span>
                        <span style="font-size:0.75rem;color:var(--text-secondary);">{item.path}</span>
                        {isSelected && <LuCheck class="w-4 h-4" style="color:#4ade80;" />}
                      </div>
                      <span style={`font-size:0.7rem;padding:0.15rem 0.45rem;border-radius:0.25rem;background:${isSelected ? "#16a34a" : "rgba(34,197,94,0.15)"};color:${isSelected ? "#ffffff" : "#4ade80"};font-weight:${isSelected ? "700" : "500"};`}>
                        Shop Item
                      </span>
                    </div>
                  );
                })}
                {filteredHomeOptions.value.shopItems.length === 0 && (
                  <div style="font-size:0.75rem;color:var(--text-secondary);padding:0.3rem 0.5rem;font-style:italic;">No shop items found</div>
                )}
              </div>
            </div>
          )}
        </div>

        <div class="field-group">
          <label class="field-label" for="profile-bio">Bio</label>
          <textarea
            id="profile-bio"
            class="text-area"
            rows={3}
            value={form.bio}
            onInput$={(e) => { form.bio = (e.target as HTMLTextAreaElement).value; }}
            placeholder="A short description that appears under your name."
          />
          <p class="form-hint">Up to 150 characters.</p>
        </div>

        <div class="field-group">
          <label class="field-label" for="profile-about">About</label>
          <textarea
            id="profile-about"
            class="text-area"
            rows={5}
            value={form.about}
            onInput$={(e) => { form.about = (e.target as HTMLTextAreaElement).value; }}
            placeholder="Tell visitors more about yourself..."
          />
          <p class="form-hint">This longer description lives on your public about section.</p>
        </div>

        <div class="form-footer">
          <button type="submit" class="button-primary" disabled={isSaving.value}>
            <LuSave class="w-4 h-4" /> Save profile
          </button>
        </div>
      </form>

      <MediaPickerModal
        open={avatarPickerOpen}
        filterType="image"
        onSelected$={$((media: MediaItem) => {
          const selectedUrl = media.url || media.local_url || "";
          if (selectedUrl) {
            form.avatarUrl = selectedUrl;
            form.avatarPreview = selectedUrl;
          }
        })}
      />

      <MediaModal
        open={avatarUploadOpen}
        onUploaded$={$((media: MediaItem) => {
          const uploadedUrl = media.url || media.local_url || "";
          if (uploadedUrl) {
            form.avatarUrl = uploadedUrl;
            form.avatarPreview = uploadedUrl;
          }
        })}
      />
    </div>
  );
});
