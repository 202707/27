// src/lib/media-actions.ts
//
// Shared cross-platform helpers for opening external attachment URLs (Desktop,
// Android Chrome, iOS Safari), rendering Android-compatible PDF embeds, and
// downloading attachments directly without opening them in a browser tab.

import { invoke } from "@tauri-apps/api/core";

export interface DownloadFileResult {
  file_path: string | null;
  file_name: string;
  directory: string | null;
  base64_data: string | null;
  mime_type: string;
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/**
 * Yields across two animation frames so Qwik flushes loading state (e.g. PDF
 * spinner) and the browser paints it on screen before synchronous canvas work.
 */
export function nextPaintFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    } else {
      setTimeout(resolve, 16);
    }
  });
}

export function isAndroidDevice(): boolean {
  return typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent || "");
}

export function isIOSDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/**
 * Android WebView does not include a native PDF plugin, so pointing an iframe
 * directly at a `.pdf` URL renders a blank white box. Route remote HTTPS PDFs
 * through Google Docs Viewer on Android while preserving direct URLs elsewhere.
 */
export function getPdfEmbedUrl(rawUrl: string, displayUrl: string): string {
  const target = rawUrl || displayUrl;
  if (!target) return "";
  if (isAndroidDevice() && (target.startsWith("https://") || target.startsWith("http://"))) {
    return `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(target)}`;
  }
  return displayUrl || target;
}

/**
 * Opens a URL in the OS browser or registered app (WhatsApp, Chrome, Safari)
 * rather than inside the app WebView. Returns true if a native or browser
 * handoff succeeded.
 */
export async function openExternalUrl(rawUrl: string, fallbackDisplayUrl?: string): Promise<boolean> {
  const target = rawUrl || fallbackDisplayUrl || "";
  if (!target) return false;

  if (isTauriRuntime()) {
    try {
      await invoke("shop_open_url", { url: target });
      return true;
    } catch {
      try {
        const { openUrl } = await import("@tauri-apps/plugin-opener");
        await openUrl(target);
        return true;
      } catch {
        try {
          const { open } = await import("@tauri-apps/plugin-shell");
          await open(target);
          return true;
        } catch (err) {
          console.error("[openExternalUrl] All native openers failed:", err);
        }
      }
    }
    return false;
  }

  if (typeof window !== "undefined") {
    const win = window.open(fallbackDisplayUrl || target, "_blank", "noopener,noreferrer");
    return Boolean(win);
  }
  return false;
}

/**
 * Normalizes a customer/vendor phone number for WhatsApp URLs.
 * Strips non-digits and prepends country code 91 for 10-digit or leading-zero 11-digit Indian numbers.
 */
export function normalizeWhatsAppPhone(phone?: string | null): string {
  let digits = (phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 11 && digits.startsWith("0")) {
    digits = "91" + digits.slice(1);
  } else if (digits.length === 10) {
    digits = "91" + digits;
  }
  return digits;
}

/**
 * Builds the WhatsApp send URL (api.whatsapp.com on mobile, web.whatsapp.com on desktop).
 */
export function buildWhatsAppSendUrl(text: string, phone?: string | null): string {
  const cleanPhone = normalizeWhatsAppPhone(phone);
  const isMobile =
    typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const baseUrl = isMobile ? "https://api.whatsapp.com/send" : "https://web.whatsapp.com/send";
  const encodedText = encodeURIComponent(text);
  return cleanPhone ? `${baseUrl}?phone=${cleanPhone}&text=${encodedText}` : `${baseUrl}?text=${encodedText}`;
}

/**
 * Builds a cross-platform `sms:` URI with recipient pre-selected when phone exists
 * or empty recipient so the user can pick/search a contact in the SMS app.
 */
export function buildSmsSendUrl(text: string, phone?: string | null): string {
  const cleanPhone = normalizeWhatsAppPhone(phone);
  const recipient = cleanPhone ? `+${cleanPhone}` : "";
  const separator = isIOSDevice() ? "&" : "?";
  const encodedBody = encodeURIComponent(text);
  return recipient ? `sms:${recipient}${separator}body=${encodedBody}` : `sms:${separator}body=${encodedBody}`;
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || "application/octet-stream" });
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = fileName;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(objectUrl);
  }, 1000);
}

export interface DownloadAttachmentResult {
  status: "saved" | "shared" | "cancelled";
  message: string;
  filePath?: string | null;
  fileName?: string;
  blobKey?: string | null;
}

const transientToastBlobs = new Map<string, Blob>();

export function storeToastBlob(blob: Blob): string {
  const key = `blob_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  transientToastBlobs.set(key, blob);
  return key;
}

export function deleteToastBlob(key?: string | null): void {
  if (key) transientToastBlobs.delete(key);
}

export function getRevealLabel(): string {
  if (typeof navigator === "undefined") return "Show in Folder";
  if (isIOSDevice()) return "Open / Save to Files";
  if (isAndroidDevice()) return "Open / Files";
  const plat = (navigator.platform || navigator.userAgent || "").toLowerCase();
  if (plat.includes("mac")) return "Show in Finder";
  return "Show in Folder";
}

/**
 * Reveals a downloaded file in macOS Finder / Windows Explorer / Linux File Manager,
 * opens Android's Downloads folder (falling back to native file viewer / Share Sheet),
 * or opens iOS Quick Look / "Save to Files" Share Sheet.
 */
export async function revealDownloadedFile(opts: {
  filePath?: string | null;
  fileName?: string | null;
  blobKey?: string | null;
}): Promise<boolean> {
  const { filePath, fileName, blobKey } = opts;
  const blob = blobKey ? transientToastBlobs.get(blobKey) : undefined;
  const finalName = fileName || "document.pdf";

  if (isTauriRuntime() && filePath && !isIOSDevice()) {
    try {
      await invoke("shop_reveal_file", { path: filePath });
      return true;
    } catch (err) {
      console.warn("[revealDownloadedFile] Native reveal fallback:", err);
    }
  }

  if (blob && typeof navigator !== "undefined" && typeof File !== "undefined") {
    const file = new File([blob], finalName, { type: blob.type || "application/pdf" });
    if (typeof navigator.share === "function") {
      const canShare =
        typeof navigator.canShare !== "function" || navigator.canShare({ files: [file] });
      if (canShare) {
        try {
          await navigator.share({
            files: [file],
            title: finalName,
          });
          return true;
        } catch (err: any) {
          if (err?.name === "AbortError") return false;
        }
      }
    }
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return true;
  }

  return false;
}

/**
 * Downloads an attachment directly to disk (Desktop & Android) or opens the
 * native OS share/save sheet on iOS / Android scoped-storage fallback.
 * Never opens cross-origin URLs in an external browser tab when saving.
 */
export async function downloadAttachmentFile(opts: {
  rawUrl: string;
  displayUrl?: string;
  fileName: string;
}): Promise<DownloadAttachmentResult> {
  const { rawUrl, displayUrl, fileName } = opts;
  const source = rawUrl || displayUrl || "";
  if (!source) {
    throw new Error("No attachment source available");
  }

  if (isTauriRuntime()) {
    const isDataUri = source.startsWith("data:");
    const res = await invoke<DownloadFileResult>("shop_download_file", {
      url: isDataUri ? null : source,
      base64Data: isDataUri ? source : null,
      fileName,
      saveToDisk: !isIOSDevice(),
    });

    if (res.file_path) {
      return {
        status: "saved",
        message: `✓ Saved "${res.file_name}"`,
        filePath: res.file_path,
        fileName: res.file_name,
      };
    }

    if (res.base64_data) {
      const blob = base64ToBlob(res.base64_data, res.mime_type);
      const blobKey = storeToastBlob(blob);
      const file = new File([blob], res.file_name, { type: res.mime_type });

      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        const canShareFiles =
          typeof navigator.canShare !== "function" || navigator.canShare({ files: [file] });
        if (canShareFiles) {
          try {
            await navigator.share({
              files: [file],
              title: res.file_name,
            });
            return {
              status: "shared",
              message: `✓ Ready to save "${res.file_name}"`,
              fileName: res.file_name,
              blobKey,
            };
          } catch (err: any) {
            if (err?.name === "AbortError") {
              return { status: "cancelled", message: "Download cancelled", fileName: res.file_name, blobKey };
            }
            // Fall through to blob download if share sheet rejects
          }
        }
      }

      triggerBlobDownload(blob, res.file_name);
      return {
        status: "saved",
        message: `✓ Downloaded "${res.file_name}"`,
        fileName: res.file_name,
        blobKey,
      };
    }
  }

  // Non-Tauri browser fallback: fetch as Blob so cross-origin URLs download instead of opening a tab
  const resp = await fetch(displayUrl || source);
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status}`);
  }
  const blob = await resp.blob();
  const blobKey = storeToastBlob(blob);
  triggerBlobDownload(blob, fileName);
  return {
    status: "saved",
    message: `✓ Downloaded "${fileName}"`,
    fileName,
    blobKey,
  };
}

/**
 * Shared PDF save handler across PurchaseInvoiceView, InvoicePrintModal, and DemoBillGenerator.
 * Saves directly to Downloads on Desktop/Android, opens Share Sheet / Save to Files on iOS,
 * and returns a toast payload so users can tap "Show in Finder" / "Open / Files".
 */
export async function saveGeneratedPdf(opts: {
  fileName: string;
  pdfBase64: string;
  pdfBlob: Blob;
  title?: string;
}): Promise<{
  message: string;
  filePath?: string | null;
  fileName: string;
  blobKey: string;
}> {
  const { fileName, pdfBase64, pdfBlob, title } = opts;
  const blobKey = storeToastBlob(pdfBlob);

  // On iOS, sandboxed downloads aren't visible in the Files app; use native Share Sheet ("Save to Files" / Quick Look)
  if (isIOSDevice() && typeof navigator !== "undefined" && typeof File !== "undefined") {
    const file = new File([pdfBlob], fileName, { type: "application/pdf" });
    if (typeof navigator.share === "function") {
      const canShare =
        typeof navigator.canShare !== "function" || navigator.canShare({ files: [file] });
      if (canShare) {
        try {
          await navigator.share({
            files: [file],
            title: title || fileName,
          });
          return {
            message: `✓ Ready to save "${fileName}"`,
            fileName,
            blobKey,
          };
        } catch (err: any) {
          if (err?.name === "AbortError") {
            return { message: `Saved "${fileName}"`, fileName, blobKey };
          }
        }
      }
    }
  }

  // Desktop & Android Tauri native download (writes to ~/Downloads or /storage/emulated/0/Download)
  if (isTauriRuntime()) {
    try {
      const res = await invoke<{ file_path: string; file_name: string; directory?: string }>(
        "shop_download_pdf",
        { fileName, base64Data: pdfBase64 },
      );
      if (res?.file_path) {
        return {
          message: `✓ Saved "${res.file_name}" to Downloads`,
          filePath: res.file_path,
          fileName: res.file_name,
          blobKey,
        };
      }
    } catch (tauriErr) {
      console.warn("[saveGeneratedPdf] shop_download_pdf fallback:", tauriErr);
    }
  }

  // Android / mobile web share fallback
  if ((isAndroidDevice() || isIOSDevice()) && typeof navigator !== "undefined" && typeof File !== "undefined") {
    try {
      const file = new File([pdfBlob], fileName, { type: "application/pdf" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: title || fileName,
        });
        return {
          message: `✓ Ready to save "${fileName}"`,
          fileName,
          blobKey,
        };
      }
    } catch (shareErr) {
      console.warn("[saveGeneratedPdf] Mobile share fallback:", shareErr);
    }
  }

  // Standard web browser blob download
  triggerBlobDownload(pdfBlob, fileName);
  return {
    message: `✓ Downloaded "${fileName}"`,
    fileName,
    blobKey,
  };
}
