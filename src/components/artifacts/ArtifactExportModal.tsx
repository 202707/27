// src/components/artifacts/ArtifactExportModal.tsx
//
// Export & Desktop Video Studio Modal:
// - Report / Slides / Carousel: PDF export (best for LinkedIn), HTML download, and Social shortcut
// - Video (desktop only): Node/FFmpeg/HyperFrames setup check, Render MP4 (with @hf-progress),
//   Open in HyperFrames Studio, Pull Studio Changes.

import { component$, useSignal, useVisibleTask$, $, type PropFunction } from "@builder.io/qwik";
import { type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import {
  LuX,
  LuDownload,
  LuVideo,
  LuExternalLink,
  LuRefreshCw,
  LuCheckCircle2,
  LuAlertTriangle,
  LuFileText,
  LuShare2,
} from "@qwikest/icons/lucide";
import {
  checkHyperframesSetup,
  renderArtifactVideo,
  openArtifactInStudio,
  pullArtifactFromStudio,
} from "~/lib/ipc";
import { CAROUSEL_ASPECT_RATIOS, parseArtifactMetadata } from "~/lib/artifacts/sdk-client";
import type { ArtifactRecord, HyperframesSetupStatus } from "~/lib/types";

export interface ArtifactExportModalProps {
  artifact: ArtifactRecord;
  onUpdated$: PropFunction<(next: ArtifactRecord) => void>;
  onOpenSocialPost$?: PropFunction<() => void>;
  onClose$: PropFunction<() => void>;
}

export const ArtifactExportModal = component$<ArtifactExportModalProps>((props) => {
  const setup = useSignal<HyperframesSetupStatus | null>(null);
  const rendering = useSignal(false);
  const renderMsg = useSignal<string | null>(null);
  const studioInfo = useSignal<string | null>(null);
  const pdfBusy = useSignal(false);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ cleanup }) => {
    if (props.artifact.type === "video") {
      setup.value = await checkHyperframesSetup();
    }
    const unlisten: UnlistenFn = await getCurrentWebviewWindow().listen<any>("artifact:render-progress", (ev) => {
      const p = ev.payload;
      if (!p || p.id !== props.artifact.id) return;
      if (p.status === "completed") {
        renderMsg.value = p.r2Uploaded ? "Rendered & uploaded to R2!" : "Rendered MP4 locally!";
      } else if (p.data?.progress !== undefined) {
        renderMsg.value = `Rendering ${Math.round(Number(p.data.progress) * 100)}%…`;
      } else if (p.message) {
        renderMsg.value = String(p.message);
      }
    });
    cleanup(() => unlisten());
  });

  const handleDownloadHtml = $(() => {
    const blob = new Blob([props.artifact.html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${props.artifact.slug || props.artifact.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "artifact"}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  const handleExportPdf = $(async () => {
    pdfBusy.value = true;
    renderMsg.value = "Generating PDF…";
    try {
      const html2pdfMod: any = await import("html2pdf.js");
      const html2pdf = html2pdfMod.default || html2pdfMod;

      let widthPx = 920;
      let jsPdfOpts: any = { unit: "mm", format: "a4", orientation: "portrait" };
      if (props.artifact.type === "slides") {
        widthPx = 1920;
        jsPdfOpts = { unit: "px", format: [1920, 1080], orientation: "landscape" };
      } else if (props.artifact.type === "carousel") {
        const meta = parseArtifactMetadata(props.artifact.metadata);
        const spec = CAROUSEL_ASPECT_RATIOS.find((r) => r.id === meta.aspectRatio) || CAROUSEL_ASPECT_RATIOS[0];
        widthPx = spec.width;
        jsPdfOpts = {
          unit: "px",
          format: [spec.width, spec.height],
          orientation: spec.width > spec.height ? "landscape" : "portrait",
        };
      }

      const container = document.createElement("div");
      container.style.position = "fixed";
      container.style.left = "-99999px";
      container.style.top = "0";
      container.style.width = `${widthPx}px`;
      container.innerHTML = props.artifact.html
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/<aside\b[^>]*class=["'][^"']*notes[^"']*["'][^>]*>[\s\S]*?<\/aside>/gi, "");
      document.body.appendChild(container);
      await html2pdf()
        .set({
          margin: props.artifact.type === "report" ? 10 : 0,
          filename: `${props.artifact.slug || "artifact"}.pdf`,
          image: { type: "jpeg", quality: 0.96 },
          html2canvas: { scale: 1.5, useCORS: true },
          jsPDF: jsPdfOpts,
        })
        .from(container)
        .save();
      document.body.removeChild(container);
      renderMsg.value = "PDF downloaded.";
    } catch (e: any) {
      renderMsg.value = `PDF export error: ${e?.message || String(e)}`;
    } finally {
      pdfBusy.value = false;
    }
  });

  const handleRenderMp4 = $(async () => {
    rendering.value = true;
    renderMsg.value = "Running npx hyperframes@0.10.10 render…";
    try {
      const res = await renderArtifactVideo(props.artifact.id);
      await props.onUpdated$(res.artifact);
      renderMsg.value = res.r2Uploaded
        ? `Rendered & uploaded: ${res.artifact.export_url}`
        : `Saved local MP4: ${res.localPath}${res.warning ? ` (${res.warning})` : ""}`;
    } catch (e: any) {
      renderMsg.value = e?.message || String(e);
    } finally {
      rendering.value = false;
    }
  });

  const handleOpenStudio = $(async () => {
    try {
      const info = await openArtifactInStudio(props.artifact.id);
      studioInfo.value = `Studio running at ${info.url} (${info.htmlPath})`;
    } catch (e: any) {
      studioInfo.value = e?.message || String(e);
    }
  });

  const handlePullStudio = $(async () => {
    try {
      const res = await pullArtifactFromStudio(props.artifact.id, props.artifact.rev);
      await props.onUpdated$(res.artifact);
      studioInfo.value = res.conflict
        ? `Conflict — reloaded latest rev ${res.artifact.rev}`
        : `Pulled Studio edits (rev ${res.artifact.rev})`;
    } catch (e: any) {
      studioInfo.value = e?.message || String(e);
    }
  });

  return (
    <div
      style="position:fixed;inset:0;background:rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;z-index:2000;padding:1rem;"
      onClick$={(e) => {
        if (e.target === e.currentTarget) props.onClose$();
      }}
    >
      <div style="width:100%;max-width:480px;background:var(--surface-2);border:1px solid var(--border);border-radius:0.9rem;padding:1.15rem;display:flex;flex-direction:column;gap:0.85rem;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span style="font-weight:700;font-size:0.95rem;color:var(--text-primary);display:inline-flex;align-items:center;gap:0.45rem;">
            <LuDownload style="width:16px;height:16px;color:var(--accent,#6366f1);" />
            Export &amp; Studio
          </span>
          <button
            type="button"
            style="background:transparent;border:none;color:var(--text-secondary);cursor:pointer;padding:4px;"
            onClick$={props.onClose$}
          >
            <LuX style="width:16px;height:16px;" />
          </button>
        </div>

        <div style="display:flex;flex-direction:column;gap:0.45rem;">
          {props.artifact.type !== "video" && (
            <button
              type="button"
              disabled={pdfBusy.value}
              style="width:100%;padding:0.65rem 0.85rem;border-radius:0.55rem;border:none;background:var(--button-primary-bg,#6366f1);color:var(--button-primary-text,#fff);font-size:0.8rem;font-weight:600;cursor:pointer;display:flex;align-items:center;justify-content:space-between;"
              onClick$={handleExportPdf}
            >
              <span style="display:inline-flex;align-items:center;gap:0.45rem;">
                <LuFileText style="width:15px;height:15px;" /> Download PDF
              </span>
              <span style="font-size:0.72rem;opacity:0.85;">
                {props.artifact.type === "carousel" ? "Best for LinkedIn" : "Print-ready"}
              </span>
            </button>
          )}

          <button
            type="button"
            style="width:100%;padding:0.6rem 0.85rem;border-radius:0.55rem;border:1px solid var(--border);background:var(--surface-1);color:var(--text-primary);font-size:0.8rem;font-weight:600;cursor:pointer;display:flex;align-items:center;justify-content:space-between;"
            onClick$={handleDownloadHtml}
          >
            <span style="display:inline-flex;align-items:center;gap:0.45rem;">
              <LuDownload style="width:15px;height:15px;" /> Download HTML
            </span>
            <span style="font-size:0.72rem;color:var(--text-secondary);">Self-contained file</span>
          </button>

          {props.artifact.type === "carousel" && props.onOpenSocialPost$ && (
            <button
              type="button"
              style="width:100%;padding:0.6rem 0.85rem;border-radius:0.55rem;border:1px solid var(--border);background:var(--surface-1);color:var(--text-primary);font-size:0.8rem;font-weight:600;cursor:pointer;display:flex;align-items:center;justify-content:space-between;"
              onClick$={async () => {
                await props.onClose$();
                await props.onOpenSocialPost$?.();
              }}
            >
              <span style="display:inline-flex;align-items:center;gap:0.45rem;">
                <LuShare2 style="width:15px;height:15px;color:var(--accent,#6366f1);" /> Post to LinkedIn / Social…
              </span>
              <span style="font-size:0.72rem;color:var(--text-secondary);">Now or schedule</span>
            </button>
          )}
        </div>

        {props.artifact.type === "video" && (
          <div style="border-top:1px solid var(--border);padding-top:0.75rem;display:flex;flex-direction:column;gap:0.6rem;">
            <div style="font-size:0.76rem;font-weight:700;color:var(--text-primary);">
              Desktop Video Render &amp; HyperFrames Studio
            </div>

            {setup.value && (
              <div style="font-size:0.72rem;padding:0.5rem 0.65rem;border-radius:0.5rem;background:var(--surface-1);border:1px solid var(--border);display:flex;flex-direction:column;gap:0.25rem;">
                <div style="display:flex;align-items:center;gap:0.35rem;">
                  {setup.value.nodeOk && setup.value.ffmpegOk ? (
                    <LuCheckCircle2 style="width:13px;height:13px;color:#10b981;" />
                  ) : (
                    <LuAlertTriangle style="width:13px;height:13px;color:#f59e0b;" />
                  )}
                  <span>
                    Node {setup.value.nodeVersion || "missing"} (22.19+) · FFmpeg{" "}
                    {setup.value.ffmpegOk ? "OK" : "missing"} · HyperFrames{" "}
                    {setup.value.hyperframesVersion || "npx on demand"}
                  </span>
                </div>
                {!setup.value.hyperframesOk && (
                  <div style="color:var(--text-secondary);">
                    First render runs <code>npx hyperframes browser ensure</code> / CLI automatically.
                  </div>
                )}
              </div>
            )}

            <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
              <button
                type="button"
                disabled={rendering.value || setup.value?.supported === false}
                style="height:2.1rem;padding:0 0.85rem;border-radius:0.5rem;border:none;background:var(--button-primary-bg,#6366f1);color:var(--button-primary-text,#fff);font-size:0.78rem;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:0.35rem;"
                onClick$={handleRenderMp4}
              >
                <LuVideo style="width:14px;height:14px;" />
                {rendering.value ? "Rendering MP4…" : "Render MP4"}
              </button>
              <button
                type="button"
                disabled={setup.value?.supported === false}
                style="height:2.1rem;padding:0 0.8rem;border-radius:0.5rem;border:1px solid var(--border);background:var(--surface-1);color:var(--text-primary);font-size:0.78rem;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:0.35rem;"
                onClick$={handleOpenStudio}
              >
                <LuExternalLink style="width:13px;height:13px;" /> Open in Studio
              </button>
              <button
                type="button"
                disabled={setup.value?.supported === false}
                style="height:2.1rem;padding:0 0.8rem;border-radius:0.5rem;border:1px solid var(--border);background:var(--surface-1);color:var(--text-primary);font-size:0.78rem;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:0.35rem;"
                onClick$={handlePullStudio}
              >
                <LuRefreshCw style="width:13px;height:13px;" /> Pull Changes
              </button>
            </div>

            {props.artifact.export_url && (
              <div style="font-size:0.72rem;color:#10b981;word-break:break-all;">
                Export URL: {props.artifact.export_url}
              </div>
            )}
            {studioInfo.value && (
              <div style="font-size:0.72rem;color:var(--text-secondary);word-break:break-all;">
                {studioInfo.value}
              </div>
            )}
          </div>
        )}

        {renderMsg.value && (
          <div style="font-size:0.75rem;color:var(--text-primary);padding:0.45rem 0.6rem;border-radius:0.45rem;background:var(--surface-1);border:1px solid var(--border);word-break:break-word;">
            {renderMsg.value}
          </div>
        )}

        <div style="border-top:1px solid var(--border);padding-top:0.65rem;font-size:0.68rem;color:var(--text-secondary);line-height:1.4;">
          Powered by HyperFrames SDK/Player (Apache-2.0 License) and open-slide presentation conventions (MIT License).
        </div>
      </div>
    </div>
  );
});
