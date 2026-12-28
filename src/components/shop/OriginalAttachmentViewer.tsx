// src/components/shop/OriginalAttachmentViewer.tsx
//
// WHAT: Shared viewer for attached original/raw bill images and PDFs inside
//       InvoicePrintModal and PurchaseInvoiceView, with 90° rotation support.

import { component$, useSignal, useStylesScoped$, $, type PropFunction, type Signal } from "@builder.io/qwik";
import {
  LuDownload,
  LuFileText,
  LuImage,
  LuLoader2,
  LuRotateCw,
} from "@qwikest/icons/lucide";
import { convertFileSrc } from "@tauri-apps/api/core";
import type { MediaItem } from "~/components/media/MediaPickerModal";
import {
  downloadAttachmentFile,
  getPdfEmbedUrl,
  isAndroidDevice,
  openExternalUrl,
  type DownloadAttachmentResult,
} from "~/lib/media-actions";

export interface OriginalAttachmentViewerProps {
  mediaId?: string | null;
  attachedMedia: MediaItem | null;
  loadingMedia: boolean;
  title: string;
  emptyMessage: string;
  downloadFileName?: string;
  rotation: Signal<0 | 90 | 180 | 270>;
  imgDims: Signal<{ w: number; h: number } | null>;
  onNotify$?: PropFunction<(payload: string | DownloadAttachmentResult) => void>;
}

export function resolveAttachmentDisplay(mediaId?: string | null, attachedMedia?: MediaItem | null) {
  const mId = mediaId || "";
  const rawUrl =
    attachedMedia?.url ||
    attachedMedia?.local_url ||
    (mId.startsWith("http") || mId.startsWith("/") || mId.startsWith("data:") || mId.startsWith("file://") ? mId : "");
  const displayUrl = rawUrl.startsWith("file://")
    ? convertFileSrc(rawUrl.replace(/^file:\/\//, ""))
    : rawUrl;
  const isPdf =
    rawUrl.toLowerCase().endsWith(".pdf") ||
    rawUrl.toLowerCase().includes(".pdf?") ||
    attachedMedia?.mime_type === "application/pdf" ||
    Boolean(attachedMedia?.mime_type?.includes("pdf")) ||
    attachedMedia?.file_type === "document" ||
    attachedMedia?.file_type === "pdf" ||
    rawUrl.startsWith("data:application/pdf");

  return { mId, rawUrl, displayUrl, isPdf };
}

export const OriginalAttachmentViewer = component$<OriginalAttachmentViewerProps>(
  ({ mediaId, attachedMedia, loadingMedia, title, emptyMessage, downloadFileName, rotation, imgDims, onNotify$ }) => {
    useStylesScoped$(`
      .oav-action-btn {
        height: 2rem;
        padding: 0 0.75rem;
        background: var(--field-fill);
        border: 1px solid var(--border);
        border-radius: 0.375rem;
        color: var(--text-primary);
        font-size: 0.75rem;
        font-weight: 600;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.35rem;
        transition: border-color 0.15s ease, background 0.15s ease;
      }
      .oav-action-btn:hover:not(:disabled) {
        border-color: var(--accent);
      }
      .oav-rotate-btn {
        width: 2rem;
        padding: 0;
      }
      @media (max-width: 640px) {
        .original-meta-bar {
          flex-wrap: nowrap !important;
          align-items: flex-start !important;
          justify-content: space-between !important;
          gap: 0.625rem !important;
          padding: 0.25rem !important;
        }
        .oav-actions {
          flex-direction: row !important;
          align-items: center !important;
          flex-wrap: nowrap !important;
          gap: 0.375rem !important;
          flex-shrink: 0 !important;
        }
        .oav-left-icon {
          display: none !important;
        }
        .oav-btn-label {
          display: none !important;
        }
        .oav-action-btn {
          width: 2rem !important;
          height: 2rem !important;
          padding: 0 !important;
          justify-content: center !important;
        }
        .oav-pdf-frame {
          min-height: 460px !important;
          height: 62vh !important;
        }
      }
    `);

    const isDownloading = useSignal(false);
    const localNotice = useSignal<string | null>(null);
    const { mId, rawUrl, displayUrl, isPdf } = resolveAttachmentDisplay(mediaId, attachedMedia);
    const rot = rotation.value;
    const isQuarterTurn = rot === 90 || rot === 270;
    const rotatedAspect =
      imgDims.value && imgDims.value.w > 0 && imgDims.value.h > 0
        ? `${imgDims.value.h} / ${imgDims.value.w}`
        : "4 / 3";
    const isAndroid = isAndroidDevice();
    const isRemoteHttp = rawUrl.startsWith("http://") || rawUrl.startsWith("https://");
    const pdfSrc = getPdfEmbedUrl(rawUrl, displayUrl);
    const resolvedDownloadName = attachedMedia?.filename || downloadFileName || `Attachment_${mId || "file"}`;

    const notify = $(async (payload: string | DownloadAttachmentResult) => {
      if (onNotify$) {
        await onNotify$(payload);
      } else {
        const msg = typeof payload === "string" ? payload : payload.message;
        localNotice.value = msg;
        setTimeout(() => {
          if (localNotice.value === msg) localNotice.value = null;
        }, 4000);
      }
    });

    const handleDownload = $(async () => {
      if ((!rawUrl && !displayUrl) || isDownloading.value) return;
      isDownloading.value = true;
      try {
        const res = await downloadAttachmentFile({
          rawUrl,
          displayUrl,
          fileName: resolvedDownloadName,
        });
        await notify(res);
      } catch (err: any) {
        await notify(`Failed to download: ${err?.message || String(err)}`);
      } finally {
        isDownloading.value = false;
      }
    });

    return (
      <div
        class="print-canvas is-original"
        style={{
          width: "100%",
          maxWidth: "780px",
          margin: "0 auto",
          background: "transparent",
          borderRadius: "0",
          border: "none",
          boxShadow: "none",
          padding: "0.5rem",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          gap: "0.5rem",
        }}
      >
        <div
          class="original-meta-bar"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0.375rem 0.5rem",
            gap: "0.75rem",
            flexWrap: "wrap",
            boxSizing: "border-box",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.625rem", flex: "1 1 0", minWidth: 0 }}>
            <div
              class="oav-left-icon"
              style={{
                width: "2.25rem",
                height: "2.25rem",
                borderRadius: "0.375rem",
                background: "rgba(59, 130, 246, 0.12)",
                border: "1px solid rgba(59, 130, 246, 0.25)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#3b82f6",
                flexShrink: 0,
              }}
            >
              <LuImage style={{ width: "1.25rem", height: "1.25rem" }} />
            </div>
            <div style={{ flex: "1 1 0", minWidth: 0, overflowWrap: "anywhere" }}>
              <div style={{ fontSize: "0.9375rem", fontWeight: "700", color: "var(--text-primary)" }}>
                {title}
              </div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.1rem", lineHeight: "1.4" }}>
                {mId ? (
                  <>
                    Attachment ID: <span style={{ fontFamily: "monospace", color: "var(--text-primary)", fontWeight: "600" }}>{mId}</span>
                    {attachedMedia?.filename && ` · ${attachedMedia.filename}`}
                    {attachedMedia?.size_bytes ? ` (${(attachedMedia.size_bytes / 1024).toFixed(1)} KB)` : ""}
                  </>
                ) : (
                  "No original document attached."
                )}
              </div>
            </div>
          </div>

          {mId && displayUrl && (
            <div class="oav-actions" style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap", flexShrink: 0 }}>
              {!isPdf && (
                <button
                  type="button"
                  class="oav-action-btn oav-rotate-btn"
                  onClick$={() => { rotation.value = ((rotation.value + 90) % 360) as 0 | 90 | 180 | 270; }}
                  title="Rotate 90°"
                  aria-label="Rotate image 90 degrees"
                >
                  <LuRotateCw style={{ width: "0.95rem", height: "0.95rem" }} />
                </button>
              )}
              {downloadFileName && (
                <button
                  type="button"
                  class="oav-action-btn"
                  title="Download"
                  aria-label="Download attachment"
                  disabled={isDownloading.value}
                  onClick$={handleDownload}
                  style={{
                    cursor: isDownloading.value ? "wait" : "pointer",
                  }}
                >
                  {isDownloading.value ? (
                    <LuLoader2 style={{ width: "0.95rem", height: "0.95rem", animation: "spin 1s linear infinite" }} />
                  ) : (
                    <LuDownload style={{ width: "0.95rem", height: "0.95rem" }} />
                  )}
                  <span class="oav-btn-label">{isDownloading.value ? "Saving…" : "Download"}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {localNotice.value && (
          <div
            style={{
              padding: "0.45rem 0.75rem",
              borderRadius: "0.375rem",
              background: "rgba(16, 185, 129, 0.12)",
              border: "1px solid rgba(16, 185, 129, 0.3)",
              color: "#10b981",
              fontSize: "0.75rem",
              fontWeight: "600",
            }}
          >
            {localNotice.value}
          </div>
        )}

        {loadingMedia ? (
          <div style={{ padding: "4rem 1rem", textAlign: "center", color: "var(--text-secondary)" }}>
            <LuLoader2 style={{ width: "2rem", height: "2rem", animation: "spin 1s linear infinite", margin: "0 auto 0.75rem" }} />
            <div style={{ fontSize: "0.875rem" }}>Loading original invoice document…</div>
          </div>
        ) : mId && displayUrl ? (
          isPdf ? (
            <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {isAndroid && isRemoteHttp && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "0.5rem",
                    flexWrap: "wrap",
                    padding: "0.45rem 0.65rem",
                    borderRadius: "0.375rem",
                    background: "var(--surface-1)",
                    border: "1px solid var(--border)",
                    fontSize: "0.72rem",
                    color: "var(--text-secondary)",
                  }}
                >
                  <span>Android PDF Viewer</span>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                    <button
                      type="button"
                      onClick$={() => openExternalUrl(rawUrl, displayUrl)}
                      style={{
                        padding: "0.25rem 0.55rem",
                        background: "var(--surface-3)",
                        border: "1px solid var(--border)",
                        borderRadius: "0.3rem",
                        color: "var(--text-primary)",
                        fontSize: "0.72rem",
                        fontWeight: "600",
                        cursor: "pointer",
                      }}
                    >
                      Open in Browser
                    </button>
                    <button
                      type="button"
                      disabled={isDownloading.value}
                      onClick$={handleDownload}
                      style={{
                        padding: "0.25rem 0.55rem",
                        background: "var(--button-primary-bg, #2563eb)",
                        border: "none",
                        borderRadius: "0.3rem",
                        color: "var(--button-primary-text, #ffffff)",
                        fontSize: "0.72rem",
                        fontWeight: "600",
                        cursor: "pointer",
                      }}
                    >
                      {isDownloading.value ? "Saving…" : "Download PDF"}
                    </button>
                  </div>
                </div>
              )}

              {isAndroid && !isRemoteHttp ? (
                <div
                  style={{
                    padding: "2.5rem 1.25rem",
                    textAlign: "center",
                    background: "var(--surface-1)",
                    borderRadius: "0.5rem",
                    border: "1px dashed var(--border)",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "0.75rem",
                  }}
                >
                  <LuFileText style={{ width: "2.5rem", height: "2.5rem", color: "#3b82f6" }} />
                  <div style={{ fontSize: "0.9375rem", fontWeight: "700", color: "var(--text-primary)" }}>
                    {resolvedDownloadName}
                  </div>
                  <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", maxWidth: "360px", lineHeight: "1.45" }}>
                    Android cannot preview local PDF files inside the app window. Download or open it with your device PDF viewer.
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap", justifyContent: "center" }}>
                    <button
                      type="button"
                      disabled={isDownloading.value}
                      onClick$={handleDownload}
                      style={{
                        padding: "0.5rem 1rem",
                        background: "var(--button-primary-bg, #2563eb)",
                        border: "none",
                        borderRadius: "0.375rem",
                        color: "var(--button-primary-text, #ffffff)",
                        fontSize: "0.8rem",
                        fontWeight: "600",
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.35rem",
                      }}
                    >
                      <LuDownload style={{ width: "0.875rem", height: "0.875rem" }} />
                      {isDownloading.value ? "Saving…" : "Download PDF"}
                    </button>
                  </div>
                </div>
              ) : (
                <iframe
                  class="oav-pdf-frame"
                  src={pdfSrc}
                  style={{
                    width: "100%",
                    minHeight: "800px",
                    height: "900px",
                    borderRadius: "0.375rem",
                    border: "1px solid var(--border)",
                    background: "#ffffff",
                  }}
                  title="Original Invoice PDF"
                />
              )}
            </div>
          ) : isQuarterTurn ? (
            <div
              style={{
                width: "100%",
                aspectRatio: rotatedAspect,
                maxHeight: "75vh",
                position: "relative",
                overflow: "hidden",
                containerType: "size",
                background: "transparent",
              }}
            >
              <img
                src={displayUrl}
                alt={attachedMedia?.filename || "Original Invoice Attachment"}
                width={800}
                height={600}
                onLoad$={(_, el) => {
                  if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                    imgDims.value = { w: el.naturalWidth, h: el.naturalHeight };
                  }
                }}
                style={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  width: "100cqh",
                  height: "100cqw",
                  objectFit: "contain",
                  transform: `translate(-50%, -50%) rotate(${rot}deg)`,
                  transition: "transform 0.2s ease",
                  display: "block",
                }}
              />
            </div>
          ) : (
            <div
              style={{
                width: "100%",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                overflow: "hidden",
              }}
            >
              <img
                src={displayUrl}
                alt={attachedMedia?.filename || "Original Invoice Attachment"}
                width={800}
                height={600}
                onLoad$={(_, el) => {
                  if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                    imgDims.value = { w: el.naturalWidth, h: el.naturalHeight };
                  }
                }}
                style={{
                  width: "100%",
                  maxWidth: "100%",
                  height: "auto",
                  display: "block",
                  borderRadius: "0.25rem",
                  transform: rot ? `rotate(${rot}deg)` : undefined,
                  transition: "transform 0.2s ease",
                }}
              />
            </div>
          )
        ) : (
          <div
            style={{
              padding: "4rem 2rem",
              textAlign: "center",
              background: "var(--surface-1)",
              borderRadius: "0.5rem",
              border: "1px dashed var(--border)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "0.75rem",
            }}
          >
            <div
              style={{
                width: "3.5rem",
                height: "3.5rem",
                borderRadius: "50%",
                background: "var(--surface-3)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--text-secondary)",
              }}
            >
              <LuImage style={{ width: "1.75rem", height: "1.75rem" }} />
            </div>
            <div style={{ fontSize: "1rem", fontWeight: "700", color: "var(--text-primary)" }}>
              {mId ? "Attachment Preview Unavailable" : "No Original Document Attached"}
            </div>
            <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", maxWidth: "420px", lineHeight: "1.5" }}>
              {mId ? `Attachment (${mId}) is linked, but no preview URL was found.` : emptyMessage}
            </div>
          </div>
        )}
      </div>
    );
  },
);
