// src/components/shop/OriginalAttachmentViewer.tsx
//
// WHAT: Shared viewer for attached original/raw bill images and PDFs inside
//       InvoicePrintModal and PurchaseInvoiceView, with 90° rotation support.

import { component$, $, type Signal } from "@builder.io/qwik";
import {
  LuDownload,
  LuExternalLink,
  LuImage,
  LuLoader2,
  LuRotateCw,
} from "@qwikest/icons/lucide";
import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import type { MediaItem } from "~/components/media/MediaPickerModal";

export interface OriginalAttachmentViewerProps {
  mediaId?: string | null;
  attachedMedia: MediaItem | null;
  loadingMedia: boolean;
  title: string;
  emptyMessage: string;
  downloadFileName?: string;
  rotation: Signal<0 | 90 | 180 | 270>;
  imgDims: Signal<{ w: number; h: number } | null>;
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
  ({ mediaId, attachedMedia, loadingMedia, title, emptyMessage, downloadFileName, rotation, imgDims }) => {
    const { mId, rawUrl, displayUrl, isPdf } = resolveAttachmentDisplay(mediaId, attachedMedia);
    const rot = rotation.value;
    const isQuarterTurn = rot === 90 || rot === 270;
    const rotatedAspect =
      imgDims.value && imgDims.value.w > 0 && imgDims.value.h > 0
        ? `${imgDims.value.h} / ${imgDims.value.w}`
        : "4 / 3";

    return (
      <div
        class="print-canvas is-original"
        style={{
          width: "100%",
          maxWidth: "780px",
          margin: "0 auto",
          background: "var(--surface-2)",
          borderRadius: "0.5rem",
          border: "1px solid var(--border)",
          boxShadow: "var(--shadow-lg, 0 10px 25px rgba(0,0,0,0.2))",
          padding: "18px 22px",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          gap: "0.75rem",
        }}
      >
        <div
          class="original-meta-bar"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0.5rem 0.875rem",
            gap: "0.875rem",
            flexWrap: "wrap",
            boxSizing: "border-box",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}>
            <div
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
            <div>
              <div style={{ fontSize: "0.9375rem", fontWeight: "700", color: "var(--text-primary)" }}>
                {title}
              </div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.1rem" }}>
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
            <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
              {!isPdf && (
                <button
                  type="button"
                  onClick$={() => { rotation.value = ((rotation.value + 90) % 360) as 0 | 90 | 180 | 270; }}
                  title="Rotate 90°"
                  aria-label="Rotate image 90 degrees"
                  style={{
                    padding: "0.45rem 0.6rem",
                    background: "var(--surface-3)",
                    border: "1px solid var(--border)",
                    borderRadius: "0.375rem",
                    color: "var(--text-primary)",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <LuRotateCw style={{ width: "0.875rem", height: "0.875rem" }} />
                </button>
              )}
              <button
                type="button"
                onClick$={$(async () => {
                  if (!rawUrl) return;
                  try {
                    await invoke("shop_open_url", { url: rawUrl });
                  } catch {
                    if (typeof window !== "undefined") window.open(displayUrl || rawUrl, "_blank");
                  }
                })}
                style={{
                  padding: "0.45rem 0.875rem",
                  background: "var(--surface-3)",
                  border: "1px solid var(--border)",
                  borderRadius: "0.375rem",
                  color: "var(--text-primary)",
                  fontSize: "0.75rem",
                  fontWeight: "600",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.35rem",
                }}
              >
                <LuExternalLink style={{ width: "0.8125rem", height: "0.8125rem" }} />
                Open Full
              </button>
              {downloadFileName && (
                <button
                  type="button"
                  onClick$={$(() => {
                    if (!displayUrl) return;
                    const a = document.createElement("a");
                    a.href = displayUrl;
                    a.download = attachedMedia?.filename || downloadFileName;
                    a.target = "_blank";
                    document.body.appendChild(a);
                    a.click();
                    setTimeout(() => { document.body.removeChild(a); }, 500);
                  })}
                  style={{
                    padding: "0.45rem 1rem",
                    background: "var(--button-primary-bg, #2563eb)",
                    border: "none",
                    borderRadius: "0.375rem",
                    color: "var(--button-primary-text, #ffffff)",
                    fontSize: "0.75rem",
                    fontWeight: "600",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.35rem",
                  }}
                >
                  <LuDownload style={{ width: "0.8125rem", height: "0.8125rem" }} />
                  Download
                </button>
              )}
            </div>
          )}
        </div>

        {loadingMedia ? (
          <div style={{ padding: "4rem 1rem", textAlign: "center", color: "var(--text-secondary)" }}>
            <LuLoader2 style={{ width: "2rem", height: "2rem", animation: "spin 1s linear infinite", margin: "0 auto 0.75rem" }} />
            <div style={{ fontSize: "0.875rem" }}>Loading original invoice document…</div>
          </div>
        ) : mId && displayUrl ? (
          isPdf ? (
            <div style={{ width: "100%" }}>
              <iframe
                src={displayUrl}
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
                background: "var(--surface-1)",
                borderRadius: "0.375rem",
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
