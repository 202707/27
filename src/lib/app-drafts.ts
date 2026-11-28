// src/lib/app-drafts.ts
//
// Unsaved draft store & DOM/scroll state preservation across desktop app tab switches.
//
// WHAT: Prevents data loss when switching tabs in Qwik City (where route components
//       unmount on navigation). Provides:
//       1. Structured draft store (Pages Visual Builder, Forms Builder) backed by
//          in-memory Map + sessionStorage.
//       2. Generic dirty-input & scroll position capture/restore for standard routes.
//       3. Open-modal unsaved-edit detection so in-flight modals aren't silently lost.

const memoryDrafts = new Map<string, unknown>();

const STORAGE_PREFIX = "bk-app-draft:";

export function setAppDraft<T>(key: string, value: T): void {
  memoryDrafts.set(key, value);
  if (typeof sessionStorage !== "undefined") {
    try {
      sessionStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(value));
    } catch {
      // ignore storage quota errors
    }
  }
}

export function getAppDraft<T>(key: string): T | null {
  if (memoryDrafts.has(key)) {
    return memoryDrafts.get(key) as T;
  }
  if (typeof sessionStorage !== "undefined") {
    try {
      const raw = sessionStorage.getItem(`${STORAGE_PREFIX}${key}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as T;
      memoryDrafts.set(key, parsed);
      return parsed;
    } catch {
      return null;
    }
  }
  return null;
}

export function clearAppDraft(key: string): void {
  memoryDrafts.delete(key);
  if (typeof sessionStorage !== "undefined") {
    try {
      sessionStorage.removeItem(`${STORAGE_PREFIX}${key}`);
    } catch {
      // ignore
    }
  }
}

export interface DomFieldSnapshot {
  key: string;
  tag: string;
  type: string;
  value?: string;
  checked?: boolean;
  html?: string;
}

export interface RouteDomDraft {
  scrollTop: number;
  fields: DomFieldSnapshot[];
  savedAt: number;
}

function getElementKey(el: Element, index: number): string {
  const id = el.getAttribute("id");
  if (id) return `id:${id}`;
  const name = el.getAttribute("name");
  if (name) return `name:${name}:${el.getAttribute("type") || ""}`;
  const aria = el.getAttribute("aria-label");
  if (aria) return `aria:${aria}`;
  const placeholder = el.getAttribute("placeholder");
  if (placeholder) return `ph:${placeholder}:${el.tagName}`;
  return `idx:${el.tagName}:${index}`;
}

export function captureRouteDomDraft(profileId: string | null, fullPath: string): void {
  if (typeof document === "undefined" || !profileId || !fullPath) return;
  const content = document.querySelector(".app-content") as HTMLElement | null;
  if (!content) return;

  const scrollTop = content.scrollTop || 0;
  const edited = Array.from(content.querySelectorAll('[data-bk-user-edited="1"]'));
  const fields: DomFieldSnapshot[] = [];

  edited.forEach((el, idx) => {
    // Skip routes/containers that use dedicated structured draft stores
    if (el.closest('[data-bk-structured-editor="true"]')) return;

    const tag = el.tagName.toLowerCase();
    const type = (el.getAttribute("type") || "").toLowerCase();
    if (type === "password" || type === "file" || type === "search") return;

    const key = getElementKey(el, idx);
    if (tag === "input") {
      const inp = el as HTMLInputElement;
      if (type === "checkbox" || type === "radio") {
        fields.push({ key, tag, type, checked: inp.checked });
      } else {
        fields.push({ key, tag, type, value: inp.value });
      }
    } else if (tag === "textarea" || tag === "select") {
      fields.push({ key, tag, type, value: (el as HTMLTextAreaElement | HTMLSelectElement).value });
    } else if (el.getAttribute("contenteditable") === "true") {
      fields.push({ key, tag, type: "contenteditable", html: (el as HTMLElement).innerHTML });
    }
  });

  const draftKey = `dom:${profileId}:${fullPath}`;
  if (fields.length === 0 && scrollTop <= 0) {
    clearAppDraft(draftKey);
    return;
  }

  setAppDraft<RouteDomDraft>(draftKey, {
    scrollTop,
    fields,
    savedAt: Date.now(),
  });
}

export function restoreRouteDomDraft(profileId: string | null, fullPath: string): void {
  if (typeof document === "undefined" || !profileId || !fullPath) return;
  const draftKey = `dom:${profileId}:${fullPath}`;
  const draft = getAppDraft<RouteDomDraft>(draftKey);
  if (!draft) return;

  const content = document.querySelector(".app-content") as HTMLElement | null;
  if (!content) return;

  if (draft.scrollTop > 0) {
    content.scrollTop = draft.scrollTop;
  }

  if (draft.fields.length > 0) {
    const candidates = Array.from(
      content.querySelectorAll('input, textarea, select, [contenteditable="true"]')
    ).filter((el) => !el.closest('[data-bk-structured-editor="true"]'));

    const byKey = new Map<string, Element>();
    candidates.forEach((el, idx) => {
      byKey.set(getElementKey(el, idx), el);
    });

    for (const field of draft.fields) {
      const el = byKey.get(field.key);
      if (!el) continue;

      if (field.tag === "input") {
        const inp = el as HTMLInputElement;
        if (field.type === "checkbox" || field.type === "radio") {
          if (typeof field.checked === "boolean" && inp.checked !== field.checked) {
            inp.checked = field.checked;
            inp.setAttribute("data-bk-user-edited", "1");
            inp.dispatchEvent(new Event("change", { bubbles: true }));
          }
        } else if (typeof field.value === "string" && inp.value !== field.value) {
          inp.value = field.value;
          inp.setAttribute("data-bk-user-edited", "1");
          inp.dispatchEvent(new Event("input", { bubbles: true }));
          inp.dispatchEvent(new Event("change", { bubbles: true }));
        }
      } else if (field.tag === "textarea" || field.tag === "select") {
        const target = el as HTMLTextAreaElement | HTMLSelectElement;
        if (typeof field.value === "string" && target.value !== field.value) {
          target.value = field.value;
          target.setAttribute("data-bk-user-edited", "1");
          target.dispatchEvent(new Event("input", { bubbles: true }));
          target.dispatchEvent(new Event("change", { bubbles: true }));
        }
      } else if (field.type === "contenteditable" && typeof field.html === "string") {
        const ce = el as HTMLElement;
        if (ce.innerHTML !== field.html) {
          ce.innerHTML = field.html;
          ce.setAttribute("data-bk-user-edited", "1");
          ce.dispatchEvent(new Event("input", { bubbles: true }));
        }
      }
    }
  }
}

/**
 * Detect whether an open modal or slide-over currently has unsaved user edits
 * that would be lost if the route unmounted on tab switch.
 */
export function hasUnsavedOpenModal(): boolean {
  if (typeof document === "undefined") return false;
  const openOverlays = document.querySelectorAll(
    '.article-modal-backdrop, [data-modal-overlay="true"], .slideover-panel[data-open="true"], [role="dialog"]'
  );
  for (const overlay of Array.from(openOverlays)) {
    const el = overlay as HTMLElement;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
      continue;
    }
    if (el.querySelector('[data-bk-user-edited="1"]')) {
      return true;
    }
  }
  return false;
}
