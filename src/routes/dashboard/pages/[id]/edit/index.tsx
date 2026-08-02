/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
import { $, component$, useSignal, useStylesScoped$, useVisibleTask$ } from "@builder.io/qwik";
import { type DocumentHead, useLocation, type StaticGenerateHandler } from "@builder.io/qwik-city";

export const onStaticGenerate: StaticGenerateHandler = () => {
  return {
    params: [
      { id: "1" },
      { id: "2" },
      { id: "3" },
      { id: "new" },
      { id: "default" },
    ],
  };
};
import { invoke } from "@tauri-apps/api/core";
import { useAppContext } from "~/lib/app-context";
import { designSystem } from "~/lib/design-system";
import { PageComponents } from "~/components/PageComponents";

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
    transform: checked ? "translateX(14px)" : "translateX(0)",
    backgroundColor: checked ? "var(--surface-1)" : "var(--text-primary)"
  });

  const appState = useAppContext();
  const loc = useLocation();
  const loading = useSignal(true);
  const titleValue = useSignal("");
  const slugValue = useSignal("");
  const excerptValue = useSignal("");
  const pagePublished = useSignal(false);
  const navActive = useSignal(false);
  const menuActive = useSignal(false);
  const footerActive = useSignal(false);

  const saveStatus = useSignal<"idle" | "saving" | "saved">("idle");
  const errorMsg = useSignal("");

  // Notify Topbar of initial state and updates
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    track(() => saveStatus.value);
    track(() => pagePublished.value);
    track(() => titleValue.value);
    
    const notify = () => {
      if (typeof document !== "undefined") {
        document.dispatchEvent(new CustomEvent('page-status', { 
          detail: { 
            saveStatus: saveStatus.value, 
            pagePublished: !!pagePublished.value,
            pageTitle: titleValue.value || "Untitled Page"
          } 
        }));
      }
    };
    
    notify();
    setTimeout(notify, 100);
    setTimeout(notify, 500);
  });

  const visualPageContent = useSignal<SectionBlock[]>([]);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    track(() => appState.loading.value);
    track(() => appState.activeProfileId.value);
    track(() => loc.url.searchParams.get("id"));
    track(() => loc.params.id);

    if (appState.loading.value || !appState.activeProfileId.value) return;

    const sId = loc.url.searchParams.get("id");
    const pId = loc.params.id && !["edit", "default", "1", "2", "3", "new"].includes(loc.params.id) ? loc.params.id : "";
    const targetId = sId || pId;

    const fetchPage = async () => {
      loading.value = true;
      try {
        let page: any = targetId ? await invoke("get_page_by_id", { id: targetId }).catch(() => null) : null;
        
        // Fallback: if targetId was a placeholder or page not found, fetch first page from list_pages
        if (!page) {
          const pages: any = await invoke("list_pages", { profileId: appState.activeProfileId.value }).catch(() => []);
          if (Array.isArray(pages) && pages.length > 0) {
            page = pages[0];
          }
        }

        if (page) {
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

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(() => {
    const handler = (e: any) => {
      onSave(e.detail as "draft" | "publish");
    };
    document.addEventListener('do-page-save', handler);
    return () => document.removeEventListener('do-page-save', handler);
  });

  const customComponents = useSignal<Record<string, CustomComponentData>>({});
  const availableCustomComponents = useSignal<{ id: string; name: string; thumbnailUrl: string | null; collection: string | null }[]>([]);

  return (
    <>
        {loading.value ? (
          <div style={{ padding: spacing.lg, textAlign: "center", color: "var(--text-secondary)" }}>
            Loading page editor...
          </div>
        ) : (
          <>
            {errorMsg.value && (
              <div style={{ marginBottom: spacing.lg }}>
                <p style={{ color: "var(--error)", fontSize: typography.sizes.sm, margin: 0 }}>
                  {errorMsg.value}
                </p>
              </div>
            )}

            <div style={{ 
              background: "var(--surface-2)", 
              padding: spacing.xl, 
              borderRadius: borderRadius.lg, 
              border: "1px solid var(--border)",
              display: "grid", 
              gridTemplateColumns: "1fr 1fr", 
              gap: spacing.lg, 
              marginBottom: spacing.xl 
            }}>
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
                <div style={{ display: "flex", flexDirection: "row", flexWrap: "wrap", gap: spacing.lg, marginTop: spacing.md }}>
                  <div style={{ display: "flex", alignItems: "center", gap: spacing.sm }}>
                    <span style={{ fontSize: typography.sizes.sm, color: "var(--text-primary)" }}>Nav</span>
                    <button type="button" class="switch-track" style={getSwitchTrackStyle(navActive.value)} onClick$={() => navActive.value = !navActive.value}>
                      <div class="switch-thumb" style={getSwitchThumbStyle(navActive.value)} />
                    </button>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: spacing.sm }}>
                    <span style={{ fontSize: typography.sizes.sm, color: "var(--text-primary)" }}>Menu</span>
                    <button type="button" class="switch-track" style={getSwitchTrackStyle(menuActive.value)} onClick$={() => menuActive.value = !menuActive.value}>
                      <div class="switch-thumb" style={getSwitchThumbStyle(menuActive.value)} />
                    </button>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: spacing.sm }}>
                    <span style={{ fontSize: typography.sizes.sm, color: "var(--text-primary)" }}>Footer</span>
                    <button type="button" class="switch-track" style={getSwitchTrackStyle(footerActive.value)} onClick$={() => footerActive.value = !footerActive.value}>
                      <div class="switch-thumb" style={getSwitchThumbStyle(footerActive.value)} />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <PageComponents 
              visualPageContent={visualPageContent}
              customComponents={customComponents}
              availableCustomComponents={availableCustomComponents}
            />
          </>
        )}
    </>
  );
});

export const head: DocumentHead = {
  title: "Edit Page - BusinessKit",
};
