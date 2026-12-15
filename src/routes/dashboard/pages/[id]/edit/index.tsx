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
import { LuLaptop, LuTablet, LuSmartphone } from "@qwikest/icons/lucide";
import { useAppContext } from "~/lib/app-context";
import { clearAppDraft, getAppDraft, setAppDraft } from "~/lib/app-drafts";
import { markSwrStale } from "~/lib/app-swr-cache";
import { designSystem } from "~/lib/design-system";
import { PageComponents } from "~/components/page/PageComponents";

const { spacing, borderRadius, typography } = designSystem;

export default component$(() => {
  useStylesScoped$(`
    .pages-container {
      padding: var(--page-padding);
    }

    .page-editor-workspace {
      width: 100%;
      min-height: calc(100vh - 4rem);
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 0 !important;
      transition: background 0.25s ease;
    }
    .page-editor-workspace.mode-desktop {
      background: transparent;
      padding: 0 !important;
    }
    .page-editor-workspace.mode-tablet,
    .page-editor-workspace.mode-mobile {
      background: var(--surface-2);
      padding: 0 !important;
    }

    .mobile-page-top-bar {
      display: none;
      width: 100%;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      margin-bottom: 0.75rem;
      box-sizing: border-box;
    }
    .mobile-page-top-title {
      font-size: 1.05rem;
      font-weight: 700;
      color: var(--text-primary);
      margin: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      flex: 1;
      min-width: 0;
    }
    .mobile-device-switcher {
      display: flex;
      align-items: center;
      background: var(--surface-3);
      border-radius: 6px;
      padding: 2px;
      gap: 2px;
      flex-shrink: 0;
    }
    .mobile-device-switcher .device-btn {
      padding: 5px 8px;
      border-radius: 4px;
      border: none;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.15s;
      background: transparent;
      color: var(--text-secondary);
    }
    .mobile-device-switcher .device-btn.active {
      background: var(--surface-2);
      color: var(--text-primary);
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
    }
    @media (max-width: 640px) {
      .mobile-page-top-bar {
        display: flex;
      }
    }
    .page-editor-frame {
      width: 100%;
      box-sizing: border-box;
      position: relative;
      background: var(--surface-1);
      transition: max-width 0.3s cubic-bezier(0.4, 0, 0.2, 1), border-radius 0.3s ease, box-shadow 0.3s ease, border 0.3s ease;
      container-type: inline-size;
    }
    .page-editor-frame.device-frame-desktop {
      max-width: 100%;
      border-radius: 0;
      border: none;
      box-shadow: none;
    }
    .page-editor-frame.device-frame-tablet {
      max-width: 768px;
      margin: 0 auto;
      border-radius: 20px;
      border: 8px solid var(--surface-3);
      box-shadow: 0 20px 50px -12px rgba(0, 0, 0, 0.25), 0 0 0 1px var(--border);
      overflow: hidden;
    }
    .page-editor-frame.device-frame-mobile {
      max-width: 390px;
      margin: 0 auto;
      border-radius: 38px;
      border: 8px solid var(--surface-3);
      box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.35), 0 0 0 1px var(--border);
      overflow: hidden;
    }
    .device-sim-bar {
      user-select: none;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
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

  const appState = useAppContext();
  const loc = useLocation();
  const loading = useSignal(true);
  const pageId = useSignal("");
  const titleValue = useSignal("");
  const slugValue = useSignal("");
  const excerptValue = useSignal("");
  const pagePublished = useSignal(false);
  const navActive = useSignal(false);
  const menuActive = useSignal(false);
  const footerActive = useSignal(false);
  const shareDomainBase = useSignal("");

  const saveStatus = useSignal<"idle" | "saving" | "saved">("idle");
  const errorMsg = useSignal("");
  const loadedReady = useSignal(false);
  const activeDraftKey = useSignal("");
  const baselineJson = useSignal("");

  // Notify Topbar of initial state and updates
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const status = track(() => saveStatus.value);
    const pub = track(() => pagePublished.value);
    const title = track(() => titleValue.value);
    
    if (typeof document !== "undefined") {
      document.dispatchEvent(new CustomEvent('page-status', { 
        detail: { 
          saveStatus: status, 
          pagePublished: !!pub,
          pageTitle: title || "Untitled Page"
        } 
      }));
    }
  });

  const visualPageContent = useSignal<SectionBlock[]>([]);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    track(() => loc.url.searchParams.get("id"));
    track(() => loc.params.id);

    // Primary: sessionStorage (set by navigation caller before nav()) — reliable across all build modes
    // Fallback: window.location.search, loc.url.searchParams, loc.params.id, then last opened page id
    let pid = "";
    if (typeof window !== "undefined") {
      const stored = window.sessionStorage.getItem("__bk_edit_page_id");
      const urlId =
        new URLSearchParams(window.location.search).get("id") ||
        loc.url.searchParams.get("id") ||
        (loc.params.id && !(["edit", "default", "new"].includes(loc.params.id)) ? loc.params.id : "") ||
        "";

      if (stored) {
        pid = stored;
        window.sessionStorage.removeItem("__bk_edit_page_id");
      } else if (urlId) {
        pid = urlId;
      } else if (loc.params.id !== "new") {
        pid = window.sessionStorage.getItem("__bk_last_edit_page_id") || "";
      }

      pid = pid.trim();
      if (pid && pid !== "new") {
        window.sessionStorage.setItem("__bk_last_edit_page_id", pid);
        const currentParams = new URLSearchParams(window.location.search);
        if (currentParams.get("id") !== pid) {
          currentParams.set("id", pid);
          const syncedPath = `${window.location.pathname}?${currentParams.toString()}`;
          window.history.replaceState(null, "", syncedPath);
          window.dispatchEvent(
            new CustomEvent("bk-sync-app-tab-path", {
              detail: { pathname: window.location.pathname, path: syncedPath },
            })
          );
        }
      }
    }

    loading.value = true;
    try {
      let page: any = null;

      if (pid && pid !== "new") {
        page = await invoke("get_page_by_id", { id: pid }).catch(() => null);
        if (!page) {
          page = await invoke("get_page_by_slug", { slug: pid }).catch(() => null);
        }
      }
      // No fallback: if no valid pid, editor stays empty

      if (page) {
        pageId.value = page.id || pid;
        titleValue.value = page.title || "";
        slugValue.value = page.slug || "";
        excerptValue.value = page.excerpt || "";
        pagePublished.value = !!page.published;
        navActive.value = !!page.nav_active;
        menuActive.value = !!page.menu_active;
        footerActive.value = !!page.footer_active;

        if (page.sections) {
          try {
            visualPageContent.value = typeof page.sections === "string"
              ? JSON.parse(page.sections)
              : (Array.isArray(page.sections) ? page.sections : []);
          } catch (e) {
            console.error("[PageEditor] failed to parse sections:", e);
            visualPageContent.value = [];
          }
        } else {
          visualPageContent.value = [];
        }
      } else {
        pageId.value = pid === "new" ? "" : pid;
        titleValue.value = "";
        slugValue.value = "";
        excerptValue.value = "";
        visualPageContent.value = [];
      }

      const dKey = `page:${appState.activeProfileId.value || "default"}:${pageId.value || pid || "new"}`;
      activeDraftKey.value = dKey;
      const baseSnap = JSON.stringify({
        title: titleValue.value,
        slug: slugValue.value,
        excerpt: excerptValue.value,
        published: pagePublished.value,
        navActive: navActive.value,
        menuActive: menuActive.value,
        footerActive: footerActive.value,
        sections: visualPageContent.value,
      });
      baselineJson.value = baseSnap;

      const savedDraft = getAppDraft<{
        title: string;
        slug: string;
        excerpt: string;
        published: boolean;
        navActive: boolean;
        menuActive: boolean;
        footerActive: boolean;
        sections: SectionBlock[];
      }>(dKey);

      if (savedDraft) {
        titleValue.value = savedDraft.title ?? titleValue.value;
        slugValue.value = savedDraft.slug ?? slugValue.value;
        excerptValue.value = savedDraft.excerpt ?? excerptValue.value;
        pagePublished.value = typeof savedDraft.published === "boolean" ? savedDraft.published : pagePublished.value;
        navActive.value = typeof savedDraft.navActive === "boolean" ? savedDraft.navActive : navActive.value;
        menuActive.value = typeof savedDraft.menuActive === "boolean" ? savedDraft.menuActive : menuActive.value;
        footerActive.value = typeof savedDraft.footerActive === "boolean" ? savedDraft.footerActive : footerActive.value;
        if (Array.isArray(savedDraft.sections)) {
          visualPageContent.value = savedDraft.sections;
        }
      }
      loadedReady.value = true;

      // Load custom components from Turso user_components
      try {
        const comps: any = await invoke("get_user_components").catch(() => []);
        if (Array.isArray(comps)) {
          const map: Record<string, CustomComponentData> = {};
          comps.forEach((c) => {
            if (c && c.id) {
              map[c.id] = {
                html: c.html || "",
                css: c.css || "",
                schema: c.schema || "",
              };
            }
          });
          customComponents.value = map;
          availableCustomComponents.value = comps.map((c) => ({
            id: c.id,
            name: c.name || "Custom Component",
            thumbnailUrl: null,
            collection: c.collection || null,
          }));
        }
      } catch (e) {
        console.error("[PageEditor] failed to load custom components:", e);
      }

      try {
        const dep: any = await invoke("get_deployment_status").catch(() => null);
        if (dep && dep.status && dep.status !== "not_deployed") {
          const cleanDom = dep.custom_domain
            ? String(dep.custom_domain).trim().replace(/^https?:\/\//, "").replace(/\/+$/, "")
            : "";
          if (cleanDom) {
            shareDomainBase.value = `https://${cleanDom}`;
          } else {
            const profSlug = (appState.activeProfile?.slug || "").trim().replace(/^@+/, "");
            if (profSlug) {
              shareDomainBase.value = `https://${profSlug}.businesskit.io`;
            } else if (dep.deploy_url) {
              shareDomainBase.value = String(dep.deploy_url).trim().replace(/\/+$/, "");
            }
          }
        } else {
          shareDomainBase.value = "";
        }
      } catch {
        shareDomainBase.value = "";
      }
    } catch (err: any) {
      console.error("Failed to load page details:", err);
    } finally {
      loading.value = false;
    }
  });

  const onSave = $(async (intent: "draft" | "publish") => {
    if (!appState.activeProfileId.value) return;
    saveStatus.value = "saving";
    errorMsg.value = "";

    try {
      // Flush any active or dirty inline contentEditable DOM edits synchronously before saving
      let latestSections = visualPageContent.value;
      if (typeof document !== "undefined") {
        const activeEl = document.activeElement as HTMLElement | null;
        const container = document.querySelector(".page-sections-container");
        if (container && Array.isArray(latestSections)) {
          const clonedSections = JSON.parse(JSON.stringify(latestSections)) as SectionBlock[];
          let touched = false;
          const sectionNodes = container.querySelectorAll("[data-section-index]");
          sectionNodes.forEach((secNode) => {
            const idx = parseInt(secNode.getAttribute("data-section-index") || "-1", 10);
            if (isNaN(idx) || idx < 0 || !clonedSections[idx]) return;
            const fields = secNode.querySelectorAll('[data-field][contenteditable="true"]');
            fields.forEach((el) => {
              const isFocused = el === activeEl || (activeEl ? el.contains(activeEl) : false);
              const isDirty = el.getAttribute("data-bk-inline-dirty") === "1";
              const elType = el.getAttribute("data-element-type");
              if ((!isFocused && !isDirty) || elType === "image" || elType === "link") return;
              const fieldName = el.getAttribute("data-field");
              if (!fieldName) return;

              const isHtmlField =
                fieldName === "htmlContent" ||
                fieldName === "richtext" ||
                fieldName.toLowerCase().includes("html") ||
                fieldName.toLowerCase().includes("richtext");
              const hasBr = !!(el.innerHTML && el.innerHTML.includes("<br"));
              let val = "";
              if (isHtmlField) {
                val = el.innerHTML || "";
              } else if (hasBr) {
                val = (el.innerHTML || "")
                  .replace(/<!--[\s\S]*?-->/g, "")
                  .replace(/<br\s*\/?[^>]*>/gi, "<br>")
                  .replace(/<\/?(?:div|p)[^>]*>/gi, "<br>")
                  .replace(/<(?!\/?br\b)[^>]*>/gi, "")
                  .replace(/(?:<br\s*\/?>\s*)+/gi, "<br>")
                  .replace(/^<br\s*\/?>|<br\s*\/?>$/gi, "")
                  .trim();
              } else {
                val = (el.textContent || "").replace(/<!--[\s\S]*?-->/g, "").trim();
              }

              if (!clonedSections[idx].data || typeof clonedSections[idx].data !== "object") {
                clonedSections[idx].data = {};
              }
              const parts = fieldName.split(".");
              let cur: any = clonedSections[idx].data;
              for (let i = 0; i < parts.length - 1; i++) {
                const p = parts[i];
                if (!cur[p]) cur[p] = isNaN(Number(parts[i + 1])) ? {} : [];
                cur = cur[p];
              }
              const lastKey = parts[parts.length - 1];
              if (cur[lastKey] !== val) {
                cur[lastKey] = val;
                touched = true;
              }
              el.removeAttribute("data-bk-inline-dirty");
            });
          });
          if (touched) {
            latestSections = clonedSections;
            visualPageContent.value = clonedSections;
          }
        }
        if (activeEl && activeEl.getAttribute("contenteditable") === "true" && typeof activeEl.blur === "function") {
          activeEl.blur();
        }
      }

      const data: any = {
        title: titleValue.value.trim() || "Untitled Page",
        slug: slugValue.value.trim().toLowerCase() || "page",
        excerpt: excerptValue.value.trim() || null,
        sections: JSON.stringify(latestSections),
        nav_active: navActive.value,
        menu_active: menuActive.value,
        footer_active: footerActive.value,
      };

      if (intent === "publish") {
        data.published = true;
      }

      if (pageId.value) {
        await invoke("update_page", { id: pageId.value, data });
      } else {
        data.profile_id = appState.activeProfileId.value;
        data.user_id = appState.userId?.value || "user_1";
        const newPage: any = await invoke("create_page", { data });
        if (newPage?.id) {
          if (activeDraftKey.value) clearAppDraft(activeDraftKey.value);
          pageId.value = newPage.id;
          activeDraftKey.value = `page:${appState.activeProfileId.value || "default"}:${newPage.id}`;
          if (typeof window !== "undefined") {
            window.sessionStorage.setItem("__bk_last_edit_page_id", newPage.id);
            const syncedPath = `${window.location.pathname}?id=${encodeURIComponent(newPage.id)}`;
            window.history.replaceState(null, "", syncedPath);
            window.dispatchEvent(
              new CustomEvent("bk-sync-app-tab-path", {
                detail: { pathname: window.location.pathname, path: syncedPath },
              })
            );
          }
        }
      }

      if (intent === "publish") pagePublished.value = true;
      baselineJson.value = JSON.stringify({
        title: titleValue.value,
        slug: slugValue.value,
        excerpt: excerptValue.value,
        published: pagePublished.value,
        navActive: navActive.value,
        menuActive: menuActive.value,
        footerActive: footerActive.value,
        sections: visualPageContent.value,
      });
      if (activeDraftKey.value) clearAppDraft(activeDraftKey.value);
      markSwrStale(["pages", "content"], appState.activeProfileId.value);
      saveStatus.value = "saved";
      setTimeout(() => { saveStatus.value = "idle"; }, 2000);
    } catch (e: any) {
      console.error(e);
      errorMsg.value = e.toString();
      saveStatus.value = "idle";
    }
  });

  const deviceMode = useSignal<"desktop" | "tablet" | "mobile">("desktop");
  const setDeviceMode = $((mode: "desktop" | "tablet" | "mobile") => {
    deviceMode.value = mode;
    if (typeof window !== "undefined") {
      localStorage.setItem("bk-pages-device-mode", mode);
      document.dispatchEvent(new CustomEvent('page-device-mode', { detail: mode }));
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("bk-pages-device-mode") as "desktop" | "tablet" | "mobile" | null;
      let initialMode: "desktop" | "tablet" | "mobile" = "desktop";
      if (saved && ["desktop", "tablet", "mobile"].includes(saved)) {
        initialMode = saved;
      } else if (window.innerWidth <= 640) {
        initialMode = "mobile";
      } else if (window.innerWidth <= 1024) {
        initialMode = "tablet";
      }
      deviceMode.value = initialMode;
    }
    const handler = (e: any) => {
      onSave(e.detail as "draft" | "publish");
    };
    const deviceHandler = (e: any) => {
      if (e.detail && ["desktop", "tablet", "mobile"].includes(e.detail)) {
        deviceMode.value = e.detail;
      }
    };
    document.addEventListener('do-page-save', handler);
    document.addEventListener('page-device-mode', deviceHandler);
    return () => {
      document.removeEventListener('do-page-save', handler);
      document.removeEventListener('page-device-mode', deviceHandler);
    };
  });

  // Auto-save unsaved edits to app-drafts across tab switches & unmount
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track, cleanup }) => {
    const ready = track(() => loadedReady.value);
    const title = track(() => titleValue.value);
    const slug = track(() => slugValue.value);
    const excerpt = track(() => excerptValue.value);
    const published = track(() => pagePublished.value);
    const navA = track(() => navActive.value);
    const menuA = track(() => menuActive.value);
    const footerA = track(() => footerActive.value);
    const sections = track(() => visualPageContent.value);
    const dKey = activeDraftKey.value;
    if (!ready || !dKey) return;

    const payload = {
      title,
      slug,
      excerpt,
      published,
      navActive: navA,
      menuActive: menuA,
      footerActive: footerA,
      sections,
    };
    const serialized = JSON.stringify(payload);
    if (serialized !== baselineJson.value) {
      setAppDraft(dKey, payload);
    } else {
      clearAppDraft(dKey);
    }

    cleanup(() => {
      if (!loadedReady.value || !activeDraftKey.value) return;
      const latest = {
        title: titleValue.value,
        slug: slugValue.value,
        excerpt: excerptValue.value,
        published: pagePublished.value,
        navActive: navActive.value,
        menuActive: menuActive.value,
        footerActive: footerActive.value,
        sections: visualPageContent.value,
      };
      if (JSON.stringify(latest) !== baselineJson.value) {
        setAppDraft(activeDraftKey.value, latest);
      }
    });
  });

  const customComponents = useSignal<Record<string, CustomComponentData>>({});
  const availableCustomComponents = useSignal<{ id: string; name: string; thumbnailUrl: string | null; collection: string | null }[]>([]);

  return (
    <div
      class={`page-editor-workspace mode-${deviceMode.value}`}
      data-device-mode={deviceMode.value}
      data-bk-structured-editor="true"
    >
      {/* Mobile Page-Top Header: Page Title + Device Switcher [Laptop] [Tablet] [Mobile] */}
      <div class="mobile-page-top-bar">
        <h1 class="mobile-page-top-title">
          {titleValue.value || "Untitled Page"}
        </h1>

        <div
          class="mobile-device-switcher"
          role="group"
          aria-label="Preview Device Mode"
        >
          <button
            type="button"
            onClick$={() => setDeviceMode("desktop")}
            title="Laptop / Desktop View (100%)"
            class={`device-btn ${deviceMode.value === "desktop" ? "active" : ""}`}
          >
            <LuLaptop style="width:14px;height:14px;" />
          </button>
          <button
            type="button"
            onClick$={() => setDeviceMode("tablet")}
            title="Tablet View (768px)"
            class={`device-btn ${deviceMode.value === "tablet" ? "active" : ""}`}
          >
            <LuTablet style="width:14px;height:14px;" />
          </button>
          <button
            type="button"
            onClick$={() => setDeviceMode("mobile")}
            title="Mobile View (390px)"
            class={`device-btn ${deviceMode.value === "mobile" ? "active" : ""}`}
          >
            <LuSmartphone style="width:14px;height:14px;" />
          </button>
        </div>
      </div>

      {loading.value ? (
        <div style={{ padding: spacing.lg, textAlign: "center", color: "var(--text-secondary)" }}>
          Loading page editor...
        </div>
      ) : (
        <>
          {errorMsg.value && (
            <div style={{ marginBottom: spacing.lg, width: "100%", maxWidth: deviceMode.value === "desktop" ? "100%" : (deviceMode.value === "tablet" ? "768px" : "390px") }}>
              <p style={{ color: "var(--error)", fontSize: typography.sizes.sm, margin: 0 }}>
                {errorMsg.value}
              </p>
            </div>
          )}

          <div
            class={`page-editor-frame device-frame-${deviceMode.value}`}
            data-device-mode={deviceMode.value}
          >
            {/* Tablet Mock Bezel Bar */}
            {deviceMode.value === "tablet" && (
              <div
                class="device-sim-bar"
                style={{
                  height: "30px",
                  background: "var(--surface-2)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "0.5rem",
                  fontSize: "0.6875rem",
                  fontWeight: 500,
                  color: "var(--text-secondary)",
                  borderBottom: "1px solid var(--border)",
                }}
              >
                <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "var(--text-secondary)", opacity: 0.6 }} />
                <span>Tablet Preview • 768px</span>
              </div>
            )}

            {/* Mobile Mock Notch Bar */}
            {deviceMode.value === "mobile" && (
              <div
                class="device-sim-bar"
                style={{
                  height: "36px",
                  background: "var(--surface-2)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "0 1.25rem",
                  fontSize: "0.6875rem",
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                  borderBottom: "1px solid var(--border)",
                }}
              >
                <span>9:41</span>
                {/* Dynamic Island notch */}
                <div
                  style={{
                    width: "80px",
                    height: "18px",
                    background: "var(--text-primary)",
                    borderRadius: "9px",
                    opacity: 0.9,
                  }}
                />
                <span style={{ fontSize: "0.625rem", opacity: 0.8 }}>5G</span>
              </div>
            )}

            <div
              style={{
                width: "100%",
                overflowX: "hidden",
                boxSizing: "border-box",
                padding: "0",
              }}
            >
              <PageComponents 
                visualPageContent={visualPageContent}
                customComponents={customComponents}
                availableCustomComponents={availableCustomComponents}
                pageShareBaseUrl={(() => {
                  if (!shareDomainBase.value) return "";
                  const pSlug = (slugValue.value || "").trim().replace(/^\/+/, "");
                  return pSlug && pSlug !== "home"
                    ? `${shareDomainBase.value}/${pSlug}`
                    : shareDomainBase.value;
                })()}
              />
            </div>

            {/* Mobile Mock Home Indicator Bar */}
            {deviceMode.value === "mobile" && (
              <div
                class="device-sim-bar"
                style={{
                  height: "22px",
                  background: "var(--surface-2)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderTop: "1px solid var(--border)",
                }}
              >
                <div
                  style={{
                    width: "120px",
                    height: "4px",
                    borderRadius: "2px",
                    background: "var(--text-secondary)",
                    opacity: 0.4,
                  }}
                />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
});

export const head: DocumentHead = {
  title: "Edit Page - BusinessKit",
};
