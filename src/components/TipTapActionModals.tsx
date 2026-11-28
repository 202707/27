import { component$, useSignal, useTask$, useVisibleTask$, useOnDocument, $, type Signal, type QRL } from "@builder.io/qwik";
import { LuX, LuLink, LuImage, LuVideo, LuFolderOpen, LuUpload, LuTrash2 } from "@qwikest/icons/lucide";
import { MediaPickerModal, type MediaItem } from "~/components/media/MediaPickerModal";
import { MediaModal } from "~/components/media/MediaModal";
import {
  applyEditorLink,
  insertMediaImage,
  insertMediaVideo,
} from "~/components/tiptap-docs-extensions";

export type TipTapActionModalType = "link" | "image" | "video" | null;

export interface TipTapActionModalsProps {
  modalType: Signal<TipTapActionModalType>;
  savedRange: Signal<{ from: number; to: number } | null>;
  initialLinkUrl?: Signal<string>;
  hadLinkActive?: Signal<boolean>;
  editorContainerRef?: Signal<HTMLDivElement | undefined>;
  useGlobalEditor?: boolean;
  zIndex?: number;
  onSync$?: QRL<() => void>;
}

export const TipTapActionModals = component$<TipTapActionModalsProps>(({
  modalType,
  savedRange,
  initialLinkUrl,
  hadLinkActive,
  editorContainerRef,
  useGlobalEditor = false,
  zIndex = 100020,
  onSync$,
}) => {
  const urlInput = useSignal("");
  const linkTextInput = useSignal("");
  const altInput = useSignal("");
  const errorMsg = useSignal("");
  const mediaPickerOpen = useSignal(false);
  const mediaUploadOpen = useSignal(false);
  const urlInputRef = useSignal<HTMLInputElement>();

  useTask$(({ track }) => {
    const mode = track(() => modalType.value);
    errorMsg.value = "";
    altInput.value = "";
    linkTextInput.value = "";
    if (mode === "link") {
      urlInput.value = initialLinkUrl?.value || "";
    } else if (mode === "image" || mode === "video") {
      urlInput.value = "";
    }
  });

  // Auto-focus URL input whenever dialog opens
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const mode = track(() => modalType.value);
    if (!mode || typeof window === "undefined") return;
    window.setTimeout(() => {
      urlInputRef.value?.focus();
      urlInputRef.value?.select();
    }, 25);
  });

  const getEditor = $(() => {
    if (useGlobalEditor) {
      return (window as any).__articleModalEditor__;
    }
    return (editorContainerRef?.value as any)?.__tiptap__ || (window as any).__articleModalEditor__;
  });

  const closeModal = $(() => {
    modalType.value = null;
    errorMsg.value = "";
  });

  useOnDocument(
    "keydown",
    $((e: KeyboardEvent) => {
      if (e.key === "Escape" && modalType.value && !mediaPickerOpen.value && !mediaUploadOpen.value) {
        e.stopPropagation();
        modalType.value = null;
        errorMsg.value = "";
      }
    })
  );

  const handleApplyLink = $(async () => {
    const editor = await getEditor();
    if (!editor) return;
    const raw = urlInput.value.trim();
    if (!raw) {
      errorMsg.value = "Please enter a URL.";
      return;
    }
    applyEditorLink(editor, raw, linkTextInput.value, savedRange.value);
    modalType.value = null;
    if (onSync$) await onSync$();
  });

  const handleRemoveLink = $(async () => {
    const editor = await getEditor();
    if (!editor) return;
    applyEditorLink(editor, "", undefined, savedRange.value);
    modalType.value = null;
    if (onSync$) await onSync$();
  });

  const handleInsertImageUrl = $(async () => {
    const editor = await getEditor();
    if (!editor) return;
    const raw = urlInput.value.trim();
    if (!raw) {
      errorMsg.value = "Please enter an image URL.";
      return;
    }
    insertMediaImage(editor, raw, altInput.value, savedRange.value);
    modalType.value = null;
    if (onSync$) await onSync$();
  });

  const handleInsertVideoUrl = $(async () => {
    const editor = await getEditor();
    if (!editor) return;
    const result = insertMediaVideo(editor, urlInput.value, savedRange.value);
    if (!result.ok) {
      errorMsg.value = result.error || "Please enter a valid video URL.";
      return;
    }
    modalType.value = null;
    if (onSync$) await onSync$();
  });

  const handleMediaSelected = $(async (media: MediaItem) => {
    const editor = await getEditor();
    const mediaUrl = media.url || media.local_url || "";
    if (!editor || !mediaUrl) return;

    const isVideo =
      modalType.value === "video" ||
      media.file_type === "video" ||
      /\.(mp4|webm|mov|m4v|ogg)(?:\?|$)/i.test(mediaUrl);

    if (isVideo) {
      insertMediaVideo(editor, mediaUrl, savedRange.value);
    } else {
      insertMediaImage(editor, mediaUrl, media.alt_text || media.filename || "", savedRange.value);
    }
    modalType.value = null;
    if (onSync$) await onSync$();
  });

  const range = savedRange.value;
  const needsLinkTextInput = Boolean(
    modalType.value === "link" &&
      !hadLinkActive?.value &&
      (!range || range.to === range.from)
  );

  const pickerFilter = modalType.value === "video" ? "video" : "image";

  return (
    <>
      {modalType.value !== null && (
        <div
          data-tiptap-modal="true"
          onClick$={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
          onKeyDown$={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              closeModal();
            }
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex,
            background: "rgba(0, 0, 0, 0.55)",
            backdropFilter: "blur(4px)",
            WebkitBackdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
            boxSizing: "border-box",
          }}
        >
          <div
            onClick$={(e) => e.stopPropagation()}
            style={{
              width: "min(440px, 100%)",
              maxHeight: "calc(100% - 1rem)",
              overflowY: "auto",
              background: "var(--surface-2)",
              border: "1px solid var(--border)",
              borderRadius: "0.75rem",
              boxShadow: "0 20px 40px rgba(0, 0, 0, 0.35)",
              display: "flex",
              flexDirection: "column",
              boxSizing: "border-box",
            }}
          >
            {/* Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0.875rem 1.125rem",
                borderBottom: "1px solid var(--border)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.9375rem", fontWeight: 600, color: "var(--text-primary)" }}>
                {modalType.value === "link" && <LuLink style={{ width: "16px", height: "16px", color: "var(--accent)" }} />}
                {modalType.value === "image" && <LuImage style={{ width: "16px", height: "16px", color: "var(--accent)" }} />}
                {modalType.value === "video" && <LuVideo style={{ width: "16px", height: "16px", color: "var(--accent)" }} />}
                <span>
                  {modalType.value === "link"
                    ? (hadLinkActive?.value ? "Edit Link" : "Insert Link")
                    : modalType.value === "image"
                    ? "Insert Image"
                    : "Insert Video"}
                </span>
              </div>
              <button
                type="button"
                onClick$={closeModal}
                aria-label="Close dialog"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "1.75rem",
                  height: "1.75rem",
                  borderRadius: "0.375rem",
                  background: "transparent",
                  border: "1px solid var(--border)",
                  color: "var(--text-secondary)",
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                <LuX style={{ width: "14px", height: "14px" }} />
              </button>
            </div>

            {/* Body */}
            <div style={{ padding: "1.125rem", display: "flex", flexDirection: "column", gap: "0.875rem" }}>
              {errorMsg.value && (
                <div
                  style={{
                    padding: "0.55rem 0.75rem",
                    borderRadius: "0.375rem",
                    background: "rgba(239, 68, 68, 0.1)",
                    border: "1px solid rgba(239, 68, 68, 0.28)",
                    color: "var(--error, #ef4444)",
                    fontSize: "0.8125rem",
                  }}
                >
                  {errorMsg.value}
                </div>
              )}

              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: "0.8125rem",
                    fontWeight: 500,
                    color: "var(--text-secondary)",
                    marginBottom: "0.375rem",
                  }}
                >
                  {modalType.value === "link"
                    ? "Destination URL"
                    : modalType.value === "image"
                    ? "Image URL"
                    : "YouTube, Vimeo, or Direct Video (.mp4) URL"}
                </label>
                <input
                  ref={urlInputRef}
                  type="text"
                  value={urlInput.value}
                  placeholder={
                    modalType.value === "link"
                      ? "https://example.com"
                      : modalType.value === "image"
                      ? "https://example.com/image.png"
                      : "https://youtube.com/watch?v=... or https://.../video.mp4"
                  }
                  onInput$={(e) => {
                    urlInput.value = (e.target as HTMLInputElement).value;
                    if (errorMsg.value) errorMsg.value = "";
                  }}
                  onKeyDown$={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (modalType.value === "link") handleApplyLink();
                      else if (modalType.value === "image") handleInsertImageUrl();
                      else if (modalType.value === "video") handleInsertVideoUrl();
                    }
                  }}
                  style={{
                    width: "100%",
                    height: "2.375rem",
                    padding: "0 0.75rem",
                    background: "var(--surface-1)",
                    border: "1px solid var(--border)",
                    borderRadius: "0.375rem",
                    color: "var(--text-primary)",
                    fontSize: "0.875rem",
                    outline: "none",
                    boxSizing: "border-box",
                  }}
                />
                {modalType.value === "video" && (
                  <div style={{ marginTop: "0.375rem", fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                    Supports YouTube (youtube.com, youtu.be), Vimeo, or any direct .mp4 / .webm link.
                  </div>
                )}
              </div>

              {needsLinkTextInput && (
                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: "0.8125rem",
                      fontWeight: 500,
                      color: "var(--text-secondary)",
                      marginBottom: "0.375rem",
                    }}
                  >
                    Link Text (optional)
                  </label>
                  <input
                    type="text"
                    value={linkTextInput.value}
                    placeholder="Display text (defaults to URL)"
                    onInput$={(e) => {
                      linkTextInput.value = (e.target as HTMLInputElement).value;
                    }}
                    onKeyDown$={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleApplyLink();
                      }
                    }}
                    style={{
                      width: "100%",
                      height: "2.375rem",
                      padding: "0 0.75rem",
                      background: "var(--surface-1)",
                      border: "1px solid var(--border)",
                      borderRadius: "0.375rem",
                      color: "var(--text-primary)",
                      fontSize: "0.875rem",
                      outline: "none",
                      boxSizing: "border-box",
                    }}
                  />
                </div>
              )}

              {modalType.value === "image" && (
                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: "0.8125rem",
                      fontWeight: 500,
                      color: "var(--text-secondary)",
                      marginBottom: "0.375rem",
                    }}
                  >
                    Alt Text (optional)
                  </label>
                  <input
                    type="text"
                    value={altInput.value}
                    placeholder="Describe this image"
                    onInput$={(e) => {
                      altInput.value = (e.target as HTMLInputElement).value;
                    }}
                    onKeyDown$={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleInsertImageUrl();
                      }
                    }}
                    style={{
                      width: "100%",
                      height: "2.375rem",
                      padding: "0 0.75rem",
                      background: "var(--surface-1)",
                      border: "1px solid var(--border)",
                      borderRadius: "0.375rem",
                      color: "var(--text-primary)",
                      fontSize: "0.875rem",
                      outline: "none",
                      boxSizing: "border-box",
                    }}
                  />
                </div>
              )}

              {/* URL Action Row for Link / Image / Video */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem", flexWrap: "wrap" }}>
                {modalType.value === "link" && hadLinkActive?.value ? (
                  <button
                    type="button"
                    onClick$={handleRemoveLink}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.35rem",
                      height: "2.125rem",
                      padding: "0 0.75rem",
                      background: "transparent",
                      border: "1px solid rgba(239, 68, 68, 0.35)",
                      borderRadius: "0.375rem",
                      color: "var(--error, #ef4444)",
                      fontSize: "0.8125rem",
                      fontWeight: 500,
                      cursor: "pointer",
                    }}
                  >
                    <LuTrash2 style={{ width: "13px", height: "13px" }} />
                    <span>Remove Link</span>
                  </button>
                ) : (
                  <div />
                )}

                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginLeft: "auto" }}>
                  <button
                    type="button"
                    onClick$={closeModal}
                    style={{
                      height: "2.125rem",
                      padding: "0 0.875rem",
                      background: "var(--surface-3)",
                      border: "1px solid var(--border)",
                      borderRadius: "0.375rem",
                      color: "var(--text-primary)",
                      fontSize: "0.8125rem",
                      fontWeight: 500,
                      cursor: "pointer",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick$={() => {
                      if (modalType.value === "link") handleApplyLink();
                      else if (modalType.value === "image") handleInsertImageUrl();
                      else if (modalType.value === "video") handleInsertVideoUrl();
                    }}
                    style={{
                      height: "2.125rem",
                      padding: "0 1rem",
                      background: "var(--button-primary-bg, var(--accent))",
                      color: "var(--button-primary-text, #14161A)",
                      border: "none",
                      borderRadius: "0.375rem",
                      fontSize: "0.8125rem",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {modalType.value === "link"
                      ? "Apply Link"
                      : modalType.value === "image"
                      ? "Insert Image"
                      : "Insert Video"}
                  </button>
                </div>
              </div>

              {/* Media Library / Upload section for Image & Video */}
              {(modalType.value === "image" || modalType.value === "video") && (
                <>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.75rem",
                      color: "var(--text-secondary)",
                      fontSize: "0.72rem",
                      fontWeight: 600,
                      letterSpacing: "0.04em",
                      textTransform: "uppercase",
                      marginTop: "0.125rem",
                    }}
                  >
                    <span style={{ flex: 1, height: "1px", background: "var(--border)" }} />
                    <span>Or Choose / Upload</span>
                    <span style={{ flex: 1, height: "1px", background: "var(--border)" }} />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.625rem" }}>
                    <button
                      type="button"
                      onClick$={() => {
                        mediaPickerOpen.value = true;
                      }}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "0.45rem",
                        height: "2.375rem",
                        padding: "0 0.75rem",
                        background: "var(--surface-3)",
                        border: "1px solid var(--border)",
                        borderRadius: "0.375rem",
                        color: "var(--text-primary)",
                        fontSize: "0.8125rem",
                        fontWeight: 500,
                        cursor: "pointer",
                      }}
                    >
                      <LuFolderOpen style={{ width: "15px", height: "15px" }} />
                      <span>Media Library</span>
                    </button>

                    <button
                      type="button"
                      onClick$={() => {
                        mediaUploadOpen.value = true;
                      }}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "0.45rem",
                        height: "2.375rem",
                        padding: "0 0.75rem",
                        background: "var(--surface-3)",
                        border: "1px solid var(--border)",
                        borderRadius: "0.375rem",
                        color: "var(--text-primary)",
                        fontSize: "0.8125rem",
                        fontWeight: 500,
                        cursor: "pointer",
                      }}
                    >
                      <LuUpload style={{ width: "15px", height: "15px" }} />
                      <span>Upload {modalType.value === "video" ? "Video" : "Image"}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Browse Media Library */}
      <MediaPickerModal
        key={pickerFilter}
        open={mediaPickerOpen}
        filterType={pickerFilter}
        zIndex={zIndex + 10}
        onSelected$={handleMediaSelected}
      />

      {/* Direct Upload to R2 / Webflow Assets */}
      <MediaModal
        open={mediaUploadOpen}
        zIndex={zIndex + 30}
        onUploaded$={handleMediaSelected}
      />
    </>
  );
});
