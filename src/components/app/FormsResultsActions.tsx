// src/components/app/FormsResultsActions.tsx
//
// WHAT:  Right-slot for Summary and Analytics tabs.
//        Share + View + Settings — no Save/Publish.

import { component$, useSignal, useVisibleTask$, $ } from "@builder.io/qwik";
import { useLocation } from "@builder.io/qwik-city";
import { LuCheck, LuCopy, LuExternalLink, LuSettings } from "@qwikest/icons/lucide";
import { useAppContext } from "~/lib/app-context";
import { getFallbackPublicSiteBase, resolveActiveFormId, resolveFormPublicUrl } from "~/lib/public-site-url";
import { FormModal } from "~/components/FormModal";

const iconBtn = (extra = "") =>
  `padding:0.375rem;background:var(--surface-3);border:1px solid var(--border);border-radius:0.375rem;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background 0.15s;${extra}`;

export const FormsResultsActions = component$(() => {
  const loc        = useLocation();
  const appState   = useAppContext();
  const modalOpen  = useSignal(false);
  const linkCopied = useSignal(false);

  const seg      = loc.url.pathname.replace(/^\/dashboard\/forms\/?/, "").split("/").filter(Boolean);
  const formId   = resolveActiveFormId(seg[0] ?? "");
  const profSlug = appState.profiles.value.find((p) => p.id === appState.activeProfileId.value)?.slug ?? "";
  const formUrl  = useSignal<string>(
    `${getFallbackPublicSiteBase(profSlug)}/form/${encodeURIComponent(formId)}`,
  );

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const activeSlug = track(() => {
      const p = appState.profiles.value.find((item) => item.id === appState.activeProfileId.value);
      return p?.slug ?? "";
    });
    const currentPath = track(() => loc.url.pathname + loc.url.search);
    void currentPath;
    const segs = loc.url.pathname.replace(/^\/dashboard\/forms\/?/, "").split("/").filter(Boolean);
    formUrl.value = await resolveFormPublicUrl(segs[0] ?? "", activeSlug);
  });

  const doCopy = $(async () => {
    try {
      const segs = loc.url.pathname.replace(/^\/dashboard\/forms\/?/, "").split("/").filter(Boolean);
      const activeSlug = appState.profiles.value.find((p) => p.id === appState.activeProfileId.value)?.slug ?? "";
      const freshUrl = await resolveFormPublicUrl(segs[0] ?? "", activeSlug);
      formUrl.value = freshUrl;
      await navigator.clipboard.writeText(freshUrl);
      linkCopied.value = true;
      setTimeout(() => { linkCopied.value = false; }, 1800);
    } catch { /* ignore */ }
  });

  return (
    <>
      <FormModal open={modalOpen} formId={formId} />
      <div style="display:flex;align-items:center;gap:0.375rem;">
        <button type="button" title={linkCopied.value ? "Copied!" : "Copy link"} onClick$={doCopy}
          style={iconBtn(linkCopied.value ? "border-color:var(--success);" : "")}>
          {linkCopied.value ? (
            <LuCheck style="width:1rem;height:1rem;color:var(--success);" />
          ) : (
            <LuCopy style="width:1rem;height:1rem;color:var(--text-secondary);" />
          )}
        </button>
        <a href={formUrl.value} target="_blank" title="View form" style={iconBtn("text-decoration:none;")}>
          <LuExternalLink style="width:1rem;height:1rem;color:var(--text-secondary);" />
        </a>
        <button type="button" title="Form settings" onClick$={() => { modalOpen.value = true; }} style={iconBtn()}>
          <LuSettings style="width:1rem;height:1rem;color:var(--text-secondary);" />
        </button>
      </div>
    </>
  );
});
