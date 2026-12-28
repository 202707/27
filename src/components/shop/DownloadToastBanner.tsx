// src/components/shop/DownloadToastBanner.tsx
//
// Shared floating download/status toast with an extended 10-second duration
// for saved PDFs/files and a clickable "Show in Finder" / "Show in Folder" /
// "Open / Files" action chip across Desktop, Android, and iOS.

import { component$, $, type Signal } from "@builder.io/qwik";
import { LuCheck, LuFolderOpen, LuX } from "@qwikest/icons/lucide";
import { deleteToastBlob, getRevealLabel, revealDownloadedFile } from "~/lib/media-actions";

export interface DownloadToastPayload {
  id: number;
  message: string;
  filePath?: string | null;
  fileName?: string | null;
  blobKey?: string | null;
}

export function showDownloadToast(
  target: Signal<DownloadToastPayload | null>,
  opts: {
    message: string;
    filePath?: string | null;
    fileName?: string | null;
    blobKey?: string | null;
    durationMs?: number;
  },
) {
  const prev = target.value;
  if (prev?.blobKey && prev.blobKey !== opts.blobKey) {
    deleteToastBlob(prev.blobKey);
  }
  const id = Date.now() + Math.floor(Math.random() * 1000);
  target.value = {
    id,
    message: opts.message,
    filePath: opts.filePath ?? null,
    fileName: opts.fileName ?? null,
    blobKey: opts.blobKey ?? null,
  };
  const hasRevealTarget = Boolean(opts.filePath || opts.blobKey);
  const timeout = opts.durationMs ?? (hasRevealTarget ? 10000 : 3500);
  setTimeout(() => {
    if (target.value?.id === id) {
      deleteToastBlob(target.value.blobKey);
      target.value = null;
    }
  }, timeout);
}

export const DownloadToastBanner = component$<{
  toast: Signal<DownloadToastPayload | null>;
  inline?: boolean;
}>(({ toast, inline }) => {
  const current = toast.value;
  if (!current) return null;

  const canReveal = Boolean(current.filePath || current.blobKey);
  const revealLabel = getRevealLabel();
  const cleanMessage = current.message.replace(/^[✓✔]\s*/, "");

  const handleReveal = $(async () => {
    if (!toast.value) return;
    await revealDownloadedFile({
      filePath: toast.value.filePath,
      fileName: toast.value.fileName,
      blobKey: toast.value.blobKey,
    });
  });

  const handleDismiss = $(() => {
    if (toast.value?.blobKey) deleteToastBlob(toast.value.blobKey);
    toast.value = null;
  });

  return (
    <div
      role="status"
      style={
        inline
          ? {
              width: "100%",
              boxSizing: "border-box",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "0.45rem",
              background: "transparent",
              padding: 0,
            }
          : {
              position: "fixed",
              bottom: "max(1.25rem, env(safe-area-inset-bottom, 1.25rem))",
              left: "50%",
              transform: "translateX(-50%)",
              width: "min(28rem, calc(100vw - 1.5rem))",
              maxWidth: "calc(100vw - 1.5rem)",
              boxSizing: "border-box",
              zIndex: 100025,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "0.45rem",
              background: "transparent",
              padding: 0,
            }
      }
    >
      <div
        style={{
          width: "100%",
          boxSizing: "border-box",
          background: "transparent",
          color: "var(--success, #10b981)",
          padding: 0,
          borderRadius: 0,
          fontSize: "0.8125rem",
          fontWeight: "600",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "0.4rem",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.35rem",
            lineHeight: "1.35",
            textAlign: "center",
            minWidth: 0,
          }}
        >
          <LuCheck style={{ width: "0.95rem", height: "0.95rem", flexShrink: 0 }} />
          <span style={{ wordBreak: "break-word" }}>{cleanMessage}</span>
        </div>

        <button
          type="button"
          onClick$={handleDismiss}
          aria-label="Dismiss notification"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: "1.375rem",
            height: "1.375rem",
            padding: 0,
            borderRadius: "9999px",
            background: "transparent",
            border: "none",
            color: "var(--text-secondary)",
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          <LuX style={{ width: "0.9rem", height: "0.9rem" }} />
        </button>
      </div>

      {canReveal && (
        <button
          type="button"
          onClick$={handleReveal}
          style={{
            width: "fit-content",
            height: "2rem",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.375rem",
            padding: "0 0.875rem",
            borderRadius: "0.5rem",
            background: "var(--surface-2)",
            border: "1px solid var(--border)",
            color: "var(--text-primary)",
            boxShadow: "0 8px 20px rgba(0, 0, 0, 0.32)",
            fontSize: "0.78rem",
            fontWeight: "600",
            cursor: "pointer",
            whiteSpace: "nowrap",
          }}
        >
          <LuFolderOpen style={{ width: "0.875rem", height: "0.875rem", flexShrink: 0 }} />
          <span>{revealLabel}</span>
        </button>
      )}
    </div>
  );
});
