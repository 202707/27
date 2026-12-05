// src/components/artifacts/ArtifactShareModal.tsx
//
// Public Share modal for Publishing/Unpublishing an artifact to `https://{site}/a/{slug}`.
// Uses `is_published` (0/1), checks Cloudflare Worker connection, warns on reports,
// requires video `export_url`, and supports Republishing latest draft edits.

import { component$, useSignal, useVisibleTask$, $, type PropFunction } from "@builder.io/qwik";
import { useNavigate } from "@builder.io/qwik-city";
import { LuX, LuGlobe, LuAlertTriangle, LuCopy, LuCheck, LuExternalLink, LuRocket } from "@qwikest/icons/lucide";
import { getArtifactShareInfo, publishArtifact, unpublishArtifact } from "~/lib/ipc";
import type { ArtifactRecord, ArtifactShareInfo } from "~/lib/types";

export interface ArtifactShareModalProps {
  artifact: ArtifactRecord;
  onUpdated$: PropFunction<(next: ArtifactRecord) => void>;
  onClose$: PropFunction<() => void>;
}

export const ArtifactShareModal = component$<ArtifactShareModalProps>((props) => {
  const nav = useNavigate();
  const shareInfo = useSignal<ArtifactShareInfo | null>(null);
  const slugInput = useSignal(
    props.artifact.slug ||
      props.artifact.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") ||
      "artifact",
  );
  const busy = useSignal(false);
  const errorMsg = useSignal<string | null>(null);
  const copied = useSignal(false);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    try {
      shareInfo.value = await getArtifactShareInfo();
    } catch {
      shareInfo.value = {
        cloudflareConnected: false,
        workerDeployed: false,
        siteUrl: null,
        profileSlug: "",
      };
    }
  });

  const siteBase =
    shareInfo.value?.siteUrl?.replace(/\/+$/, "") ||
    (shareInfo.value?.profileSlug ? `https://${shareInfo.value.profileSlug}.businesskit.io` : "");
  const cleanSlug = slugInput.value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const permanentUrl = siteBase ? `${siteBase}/a/${props.artifact.id}` : `/a/${props.artifact.id}`;
  const slugAliasUrl = cleanSlug ? (siteBase ? `${siteBase}/a/${cleanSlug}` : `/a/${cleanSlug}`) : "";
  const isVideoMissingExport =
    props.artifact.type === "video" && !(props.artifact.export_url || "").trim();
  const isPublished = props.artifact.is_published === 1;

  const handlePublish = $(async () => {
    busy.value = true;
    errorMsg.value = null;
    try {
      const updated = await publishArtifact(props.artifact.id, slugInput.value.trim() || null);
      await props.onUpdated$(updated);
    } catch (e: any) {
      errorMsg.value = e?.message || String(e);
    } finally {
      busy.value = false;
    }
  });

  const handleUnpublish = $(async () => {
    busy.value = true;
    errorMsg.value = null;
    try {
      const updated = await unpublishArtifact(props.artifact.id);
      await props.onUpdated$(updated);
    } catch (e: any) {
      errorMsg.value = e?.message || String(e);
    } finally {
      busy.value = false;
    }
  });

  return (
    <div
      style="position:fixed;inset:0;background:rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;z-index:2000;padding:1rem;"
      onClick$={(e) => {
        if (e.target === e.currentTarget) props.onClose$();
      }}
    >
      <div style="width:100%;max-width:460px;background:var(--surface-2);border:1px solid var(--border);border-radius:0.9rem;padding:1.15rem;display:flex;flex-direction:column;gap:0.85rem;box-shadow:0 20px 50px rgba(0,0,0,0.4);">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <div style="display:flex;align-items:center;gap:0.45rem;font-weight:700;font-size:0.95rem;color:var(--text-primary);">
            <LuGlobe style="width:16px;height:16px;color:var(--accent,#6366f1);" />
            Share Artifact Publicly
          </div>
          <button
            type="button"
            style="background:transparent;border:none;color:var(--text-secondary);cursor:pointer;padding:4px;"
            onClick$={props.onClose$}
          >
            <LuX style="width:16px;height:16px;" />
          </button>
        </div>

        <div style="padding:0.65rem 0.75rem;border-radius:0.55rem;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.35);font-size:0.78rem;color:var(--text-primary);display:flex;gap:0.5rem;align-items:flex-start;">
          <LuAlertTriangle style="width:15px;height:15px;color:#f59e0b;flex-shrink:0;margin-top:2px;" />
          <div>
            <strong>Public link notice:</strong> Once published, this page is public to anyone with
            the link.
            {props.artifact.type === "report" && (
              <div style="margin-top:0.25rem;color:var(--text-secondary);">
                This report embeds a static snapshot of your business, customer, or finance metrics.
                Review all numbers before publishing.
              </div>
            )}
          </div>
        </div>

        {shareInfo.value && !shareInfo.value.cloudflareConnected && (
          <div style="padding:0.7rem;border-radius:0.55rem;background:var(--surface-1);border:1px solid var(--border);font-size:0.78rem;display:flex;flex-direction:column;gap:0.5rem;">
            <div style="color:var(--text-primary);font-weight:600;">
              Cloudflare site not connected yet
            </div>
            <div style="color:var(--text-secondary);">
              Connect Cloudflare and deploy your site Worker to serve <code>/a/{slugInput.value}</code>{" "}
              on your domain.
            </div>
            <button
              type="button"
              style="align-self:flex-start;display:inline-flex;align-items:center;gap:0.35rem;height:2rem;padding:0 0.75rem;border-radius:0.45rem;border:none;background:var(--button-primary-bg,#6366f1);color:var(--button-primary-text,#fff);font-size:0.75rem;font-weight:600;cursor:pointer;"
              onClick$={() => {
                props.onClose$();
                nav("/dashboard/deploy/");
              }}
            >
              <LuRocket style="width:13px;height:13px;" /> Connect &amp; Deploy Site
            </button>
          </div>
        )}

        <div>
          <label style="display:block;font-size:0.72rem;font-weight:600;color:var(--text-secondary);margin-bottom:0.3rem;">
            Public URL Slug
          </label>
          <div style="display:flex;align-items:center;border:1px solid var(--border);border-radius:0.5rem;background:var(--surface-1);overflow:hidden;">
            <span style="padding:0 0.55rem;font-size:0.76rem;color:var(--text-secondary);background:var(--surface-3);height:2.2rem;display:inline-flex;align-items:center;border-right:1px solid var(--border);">
              /a/
            </span>
            <input
              type="text"
              value={slugInput.value}
              onInput$={(e) => {
                slugInput.value = (e.target as HTMLInputElement).value;
              }}
              style="flex:1;height:2.2rem;padding:0 0.65rem;border:none;background:transparent;color:var(--text-primary);font-size:0.8125rem;outline:none;"
            />
          </div>
        </div>

        {isPublished && (
          <div style="display:flex;flex-direction:column;gap:0.45rem;">
            <div>
              <div style="font-size:0.7rem;font-weight:600;color:var(--text-secondary);margin-bottom:0.25rem;">
                Permanent Shareable Link (ID — never breaks on title/slug changes)
              </div>
              <div style="padding:0.55rem 0.7rem;border-radius:0.5rem;background:var(--surface-1);border:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:0.5rem;font-size:0.75rem;">
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text-primary);">
                  {permanentUrl}
                </span>
                <div style="display:inline-flex;gap:0.3rem;flex-shrink:0;">
                  <button
                    type="button"
                    style="height:1.7rem;padding:0 0.5rem;border-radius:0.35rem;border:1px solid var(--border);background:var(--surface-2);color:var(--text-primary);cursor:pointer;display:inline-flex;align-items:center;gap:0.25rem;font-size:0.7rem;"
                    onClick$={async () => {
                      await navigator.clipboard.writeText(permanentUrl);
                      copied.value = true;
                      setTimeout(() => {
                        copied.value = false;
                      }, 1500);
                    }}
                  >
                    {copied.value ? <LuCheck style="width:12px;height:12px;color:#10b981;" /> : <LuCopy style="width:12px;height:12px;" />}
                    {copied.value ? "Copied" : "Copy"}
                  </button>
                  {siteBase && (
                    <a
                      href={permanentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style="height:1.7rem;padding:0 0.5rem;border-radius:0.35rem;border:1px solid var(--border);background:var(--surface-2);color:var(--text-primary);display:inline-flex;align-items:center;text-decoration:none;"
                    >
                      <LuExternalLink style="width:12px;height:12px;" />
                    </a>
                  )}
                </div>
              </div>
            </div>

            {slugAliasUrl && (
              <div style="padding:0.45rem 0.7rem;border-radius:0.5rem;background:var(--surface-1);border:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:0.5rem;font-size:0.72rem;color:var(--text-secondary);">
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                  Slug alias: <span style="color:var(--text-primary);">{slugAliasUrl}</span>
                </span>
                {siteBase && (
                  <a
                    href={slugAliasUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style="height:1.55rem;padding:0 0.45rem;border-radius:0.35rem;border:1px solid var(--border);background:var(--surface-2);color:var(--text-primary);display:inline-flex;align-items:center;text-decoration:none;flex-shrink:0;"
                  >
                    <LuExternalLink style="width:11px;height:11px;" />
                  </a>
                )}
              </div>
            )}
          </div>
        )}

        {isVideoMissingExport && (
          <div style="font-size:0.76rem;color:#ef4444;">
            Render this video to MP4 first (Export &rarr; Render MP4) before publishing.
          </div>
        )}

        {errorMsg.value && (
          <div style="font-size:0.76rem;color:#ef4444;">{errorMsg.value}</div>
        )}

        <div style="display:flex;align-items:center;justify-content:flex-end;gap:0.5rem;">
          {isPublished && (
            <button
              type="button"
              disabled={busy.value}
              style="height:2.1rem;padding:0 0.8rem;border-radius:0.5rem;border:1px solid var(--border);background:var(--surface-1);color:#ef4444;font-size:0.78rem;font-weight:600;cursor:pointer;"
              onClick$={handleUnpublish}
            >
              Unpublish
            </button>
          )}
          <button
            type="button"
            disabled={busy.value || isVideoMissingExport}
            style="height:2.1rem;padding:0 0.95rem;border-radius:0.5rem;border:none;background:var(--button-primary-bg,#6366f1);color:var(--button-primary-text,#fff);font-size:0.78rem;font-weight:600;cursor:pointer;"
            onClick$={handlePublish}
          >
            {busy.value
              ? "Publishing…"
              : isPublished
                ? "Republish Latest"
                : "Publish Publicly"}
          </button>
        </div>
      </div>
    </div>
  );
});
