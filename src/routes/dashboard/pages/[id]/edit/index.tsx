/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
import { $, component$, useSignal, useStylesScoped$, useVisibleTask$ } from "@builder.io/qwik";
import { type DocumentHead, useLocation } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import AppSidebar from "~/components/app/AppSidebar";
import AppTopbar from "~/components/app/AppTopbar";
import { useAppContext } from "~/lib/app-context";
import { designSystem } from "~/lib/design-system";
// import { PageSections } from "~/components/public/PageSections";
// import type { SectionBlock } from "~/routes/[username]/profile-data";
// import { SectionPickerModal } from "~/components/SectionPickerModal";
// import { ComponentDefaultData } from "~/components/SectionSchemas";
// import type { CustomComponentData } from "~/routes/[username]/profile-data";

const { spacing, borderRadius, typography } = designSystem;

export default component$(() => {
  useStylesScoped$(`
    .pages-container {
      padding: ${spacing.lg};
    }
    @media (max-width: 640px) {
      .pages-container {
        padding-left: 1rem;
        padding-right: 1rem;
        padding-bottom: 1rem;
      }
    }
    
    .switch-track {
      width: 32px;
      height: 18px;
      border-radius: 9px;
      display: flex;
      align-items: center;
      justify-content: flex-start;
      padding: 2px;
      cursor: pointer;
      transition: background-color 0.2s;
      border: none;
    }
    .switch-thumb {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background-color: white;
      transition: transform 0.2s;
    }
    
    .header-actions-row {
      display: flex;
      gap: 1rem;
      align-items: center;
    }
    .header-divider {
      width: 1px;
      height: 12px;
      background: var(--border);
    }
    
    @media (max-width: 1024px) {
      .header-actions-row {
        flex-direction: column;
        align-items: flex-start;
        gap: 0.75rem;
      }
      .header-divider {
        display: none;
      }
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: ${spacing.xs};
      margin-bottom: ${spacing.md};
    }
    .form-group label {
      font-size: ${typography.sizes.sm};
      font-weight: ${typography.weights.medium};
      color: var(--text-primary);
    }
    .form-group input, .form-group textarea {
      padding: 0.75rem 1rem;
      border: 1px solid var(--border);
      border-radius: ${borderRadius.md};
      background: var(--surface-1);
      color: var(--text-primary);
      font-family: ${typography.fontFamily};
      font-size: ${typography.sizes.sm};
    }
    .form-group input:focus, .form-group textarea:focus {
      outline: none;
      border-color: var(--button-primary-bg);
    }

    .btn-save {
      padding: 0.5rem 1rem;
      border-radius: ${borderRadius.md};
      background: var(--surface-2);
      border: 1px solid var(--border);
      color: var(--text-primary);
      cursor: pointer;
      font-size: ${typography.sizes.sm};
      font-weight: ${typography.weights.medium};
    }
    .btn-save:hover { border-color: var(--text-secondary); }
    .btn-publish {
      padding: 0.5rem 1rem;
      border-radius: ${borderRadius.md};
      background: var(--button-primary-bg);
      border: none;
      color: var(--button-primary-text);
      cursor: pointer;
      font-size: ${typography.sizes.sm};
      font-weight: ${typography.weights.medium};
    }
    .btn-publish:hover { opacity: 0.9; }
  `);

  const getSwitchTrackStyle = (checked: boolean) => ({
    background: checked ? "var(--button-primary-bg)" : "var(--border)"
  });
  const getSwitchThumbStyle = (checked: boolean) => ({
    transform: checked ? "translateX(14px)" : "translateX(0)"
  });

  const appState = useAppContext();
  const loc = useLocation();
  const pageId = loc.params.id;

  const loading = useSignal(true);
  const titleValue = useSignal("");
  const slugValue = useSignal("");
  const excerptValue = useSignal("");
  const pagePublished = useSignal(false);
  const navActive = useSignal(false);
  const menuActive = useSignal(false);
  const footerActive = useSignal(false);

  const isPickerOpen = useSignal(false);
  const saveStatus = useSignal<"idle" | "saving" | "saved">("idle");
  const errorMsg = useSignal("");

  const visualPageContent = useSignal<SectionBlock[]>([]);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    track(() => appState.activeProfileId);
    if (!appState.activeProfileId) return;

    const fetchPage = async () => {
      try {
        const page: any = await invoke("get_page_by_id", { id: pageId });
        titleValue.value = page.title || "";
        slugValue.value = page.slug || "";
        excerptValue.value = page.excerpt || "";
        pagePublished.value = page.published;
        navActive.value = page.nav_active;
        menuActive.value = page.menu_active;
        footerActive.value = page.footer_active;

        if (page.sections) {
          try {
            visualPageContent.value = JSON.parse(page.sections);
          } catch {
            visualPageContent.value = [];
          }
        }
      } catch (err) {
        console.error("Failed to load page", err);
      } finally {
        loading.value = false;
      }
    };
    fetchPage();
  });

  const onSave = $(async (intent: "draft" | "publish") => {
    if (!appState.activeProfileId) return;
    saveStatus.value = "saving";
    errorMsg.value = "";

    try {
      const data: any = {
        title: titleValue.value.trim(),
        slug: slugValue.value.trim().toLowerCase(),
        excerpt: excerptValue.value.trim() || null,
        sections: JSON.stringify(visualPageContent.value),
        nav_active: navActive.value,
        menu_active: menuActive.value,
        footer_active: footerActive.value,
      };

      if (intent === "publish") {
        data.published = true;
      }

      await invoke("update_page", { id: pageId, data });
      if (intent === "publish") pagePublished.value = true;
      saveStatus.value = "saved";
      setTimeout(() => { saveStatus.value = "idle"; }, 2000);
    } catch (e: any) {
      console.error(e);
      errorMsg.value = e.toString();
      saveStatus.value = "idle";
    }
  });

  const customComponents = useSignal<Record<string, CustomComponentData>>({});
  const availableCustomComponents = useSignal<{ id: string; name: string; thumbnailUrl: string | null; collection: string | null }[]>([]);

  return (
    <div class="dashboard" style={{ background: "var(--surface-1)", minHeight: "100vh" }}>
      <AppSidebar />
      <div
        class="dashboard-container"
        style={{
          display: "flex",
          flexDirection: "column",
          gap: spacing.lg,
        }}
      >
        <AppTopbar
          title="Visual Editor"
          breadcrumb={["Pages", titleValue.value || "Untitled Page"]}
          previewUrl={`https://${appState.activeProfile?.slug}.businesskit.io/p/${slugValue.value}`}
        />
        
        {loading.value ? (
          <div style={{ padding: spacing.lg, textAlign: "center", color: "var(--text-secondary)" }}>
            Loading page editor...
          </div>
        ) : (
          <div class="pages-container">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: spacing.lg, flexWrap: "wrap", gap: spacing.md }}>
              <div>
                <h1 style={{ fontSize: typography.sizes.xl, fontWeight: typography.weights.bold, margin: `0 0 ${spacing.xs} 0`, color: "var(--text-primary)" }}>
                  Edit Page
                </h1>
                <p style={{ color: "var(--text-secondary)", fontSize: typography.sizes.sm, margin: 0 }}>
                  Customize settings and build your content blocks visually.
                </p>
                {errorMsg.value && (
                  <p style={{ color: "var(--error)", fontSize: typography.sizes.sm, marginTop: spacing.xs }}>
                    {errorMsg.value}
                  </p>
                )}
              </div>
              <div class="header-actions-row">
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                    {saveStatus.value === "saving" ? "Saving..." : saveStatus.value === "saved" ? "Saved!" : pagePublished.value ? "Published" : "Draft"}
                  </span>
                </div>
                <div class="header-divider" />
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button type="button" class="btn-save" onClick$={() => onSave("draft")} disabled={saveStatus.value === "saving"}>
                    Save Draft
                  </button>
                  <button type="button" class="btn-publish" onClick$={() => onSave("publish")} disabled={saveStatus.value === "saving"}>
                    Publish Page
                  </button>
                </div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: spacing.lg, marginBottom: spacing.xl }}>
              <div>
                <div class="form-group">
                  <label>Page Title</label>
                  <input type="text" bind:value={titleValue} placeholder="e.g. My Awesome Guide" required />
                </div>
                <div class="form-group">
                  <label>URL Slug</label>
                  <input type="text" bind:value={slugValue} placeholder="awesome-guide" required />
                </div>
              </div>
              <div>
                <div class="form-group">
                  <label>Excerpt / SEO Description</label>
                  <textarea bind:value={excerptValue} rows={3} placeholder="Brief description..." />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: spacing.sm, marginTop: spacing.sm }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ fontSize: typography.sizes.sm, color: "var(--text-primary)" }}>Show Top Navigation</span>
                    <button type="button" class="switch-track" style={getSwitchTrackStyle(navActive.value)} onClick$={() => navActive.value = !navActive.value}>
                      <div class="switch-thumb" style={getSwitchThumbStyle(navActive.value)} />
                    </button>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ fontSize: typography.sizes.sm, color: "var(--text-primary)" }}>Show Profile Menu</span>
                    <button type="button" class="switch-track" style={getSwitchTrackStyle(menuActive.value)} onClick$={() => menuActive.value = !menuActive.value}>
                      <div class="switch-thumb" style={getSwitchThumbStyle(menuActive.value)} />
                    </button>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ fontSize: typography.sizes.sm, color: "var(--text-primary)" }}>Show Footer</span>
                    <button type="button" class="switch-track" style={getSwitchTrackStyle(footerActive.value)} onClick$={() => footerActive.value = !footerActive.value}>
                      <div class="switch-thumb" style={getSwitchThumbStyle(footerActive.value)} />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ borderTop: "1px solid var(--border)", paddingTop: spacing.xl }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.md }}>
                <h2 style={{ fontSize: typography.sizes.md, fontWeight: typography.weights.bold, color: "var(--text-primary)", margin: 0 }}>
                  Visual Builder
                </h2>
                <button
                  type="button"
                  onClick$={() => (isPickerOpen.value = true)}
                  style={{
                    padding: "0.5rem 1rem",
                    background: "var(--button-primary-bg)",
                    color: "var(--button-primary-text)",
                    border: "none",
                    borderRadius: borderRadius.md,
                    fontSize: typography.sizes.sm,
                    cursor: "pointer",
                  }}
                >
                  + Add Section
                </button>
              </div>

              {visualPageContent.value.length === 0 ? (
                <div style={{ padding: "3rem", textAlign: "center", border: "1px dashed var(--border)", borderRadius: borderRadius.lg }}>
                  <p style={{ color: "var(--text-secondary)", margin: 0 }}>No sections added yet.</p>
                  <button
                    type="button"
                    onClick$={() => (isPickerOpen.value = true)}
                    style={{
                      marginTop: "1rem",
                      padding: "0.5rem 1rem",
                      background: "transparent",
                      color: "var(--button-primary-bg)",
                      border: "1px solid var(--button-primary-bg)",
                      borderRadius: borderRadius.md,
                      cursor: "pointer",
                    }}
                  >
                    Add your first section
                  </button>
                </div>
              ) : (
                <PageSections
                  sections={visualPageContent.value}
                  customComponents={customComponents.value}
                  onUpdate$={(newSections) => {
                    visualPageContent.value = [...newSections];
                  }}
                  isEditing={true}
                />
              )}
            </div>

            {isPickerOpen.value && (
              <SectionPickerModal
                availableCustomComponents={availableCustomComponents.value}
                onClose$={() => (isPickerOpen.value = false)}
                onSelect$={(type, componentId) => {
                  const defaultData = ComponentDefaultData[type as keyof typeof ComponentDefaultData] || {};
                  visualPageContent.value = [
                    ...visualPageContent.value,
                    {
                      id: crypto.randomUUID(),
                      type,
                      component_id: componentId,
                      data: structuredClone(defaultData),
                    },
                  ];
                  isPickerOpen.value = false;
                }}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
});

export const head: DocumentHead = {
  title: "Edit Page - BusinessKit",
};
