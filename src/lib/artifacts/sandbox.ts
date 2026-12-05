// src/lib/artifacts/sandbox.ts
//
// Security & composition helpers for rendering model-generated artifact HTML inside
// a strictly sandboxed iframe (`sandbox="allow-scripts"`, NEVER `allow-same-origin`).
// Enforces first-tag CSP meta with per-render random nonces and fixed postMessage ops.

import type { ArtifactType } from "~/lib/types";

export const ALLOWED_BRIDGE_OPS = new Set([
  "ready",
  "select",
  "setText",
  "setStyle",
  "setTiming",
  "addElement",
  "removeElement",
  "setComment",
  "slideChange",
  "moveSection",
  "moveSectionTo",
  "togglePlay",
  "undo",
  "redo",
  "scrollState",
  "isolationReport",
] as const);

export type BridgeOp =
  | "ready"
  | "select"
  | "setText"
  | "setStyle"
  | "setTiming"
  | "addElement"
  | "removeElement"
  | "setComment"
  | "slideChange"
  | "moveSection"
  | "moveSectionTo"
  | "togglePlay"
  | "undo"
  | "redo"
  | "scrollState"
  | "isolationReport";

export interface BridgeMessage {
  channel: "bk-artifact-bridge";
  op: BridgeOp;
  payload?: Record<string, any>;
}

export function generatePreviewNonce(): string {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 10)}`;
}

/**
 * Exact CSP policy required by Section 6:
 * First tag in every preview <head>.
 * Only scripts bearing `nonce="{nonce}"` execute; connect-src is 'none'.
 */
export function buildSandboxCspMeta(nonce: string): string {
  return `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: data: blob:; media-src https: blob:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; connect-src 'none'; script-src 'nonce-${nonce}'">`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Strips any existing CSP meta tags from untrusted HTML so our strict CSP meta
 * is always the authoritative first tag in <head>.
 */
function stripUntrustedCspMeta(html: string): string {
  return html.replace(
    /<meta\b[^>]*http-equiv\s*=\s*["']?content-security-policy["']?[^>]*>/gi,
    "",
  );
}

function insertBeforeClosingTag(doc: string, closingTag: "</head>" | "</body>", fragment: string): string {
  const idx = doc.toLowerCase().lastIndexOf(closingTag);
  if (idx !== -1) {
    return `${doc.slice(0, idx)}${fragment}${doc.slice(idx)}`;
  }
  return closingTag === "</head>" ? `${fragment}${doc}` : `${doc}\n${fragment}`;
}

/**
 * Wraps or normalizes an artifact document and inserts the strict CSP meta tag
 * as the VERY FIRST tag inside <head>, plus optional bridge script with `nonce`.
 */
export function buildSandboxedSrcdoc(opts: {
  html: string;
  css?: string | null;
  js?: string | null;
  title?: string;
  nonce: string;
  artifactType: ArtifactType;
  mode: "edit" | "present";
  bridgeScript?: string;
  extraHeadHtml?: string;
  extraBodyHtml?: string;
}): string {
  const cleaned = stripUntrustedCspMeta(opts.html || "");
  const cspMeta = buildSandboxCspMeta(opts.nonce);
  let doc = cleaned.trim();

  if (!/<html[\s>]/i.test(doc)) {
    const t = escapeHtml(opts.title || "Artifact");
    doc = `<!DOCTYPE html>\n<html lang="en">\n<head>\n${cspMeta}\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>${t}</title>\n</head>\n<body>\n${doc}\n</body>\n</html>`;
  } else if (/<head(\s[^>]*)?>/i.test(doc)) {
    doc = doc.replace(/<head(\s[^>]*)?>/i, (m) => `${m}\n${cspMeta}`);
  } else {
    doc = doc.replace(/<html(\s[^>]*)?>/i, (m) => `${m}\n<head>\n${cspMeta}\n</head>`);
  }

  if (opts.css && opts.css.trim()) {
    doc = insertBeforeClosingTag(doc, "</head>", `<style>\n${opts.css}\n</style>\n`);
  }

  if (opts.extraHeadHtml && opts.extraHeadHtml.trim()) {
    doc = insertBeforeClosingTag(doc, "</head>", `${opts.extraHeadHtml}\n`);
  }

  // Only in present mode (or when explicitly running js in non-edit) — in edit mode
  // artifact scripts do not receive the nonce, so they are blocked by CSP.
  if (opts.mode === "present" && opts.js && opts.js.trim()) {
    doc = insertBeforeClosingTag(
      doc,
      "</body>",
      `<script nonce="${opts.nonce}">\n${opts.js}\n</script>\n`,
    );
  }

  if (opts.extraBodyHtml && opts.extraBodyHtml.trim()) {
    doc = insertBeforeClosingTag(doc, "</body>", `${opts.extraBodyHtml}\n`);
  }

  if (opts.bridgeScript && opts.bridgeScript.trim()) {
    doc = insertBeforeClosingTag(
      doc,
      "</body>",
      `<script nonce="${opts.nonce}">\n${opts.bridgeScript}\n</script>\n`,
    );
  }

  return doc;
}

/**
 * Validates incoming postMessage events from the sandboxed iframe.
 * Rejects any message whose source is not the iframe's contentWindow or whose op is not allowlisted.
 */
export function parseValidBridgeMessage(
  event: MessageEvent,
  iframeWindow: Window | null | undefined,
): BridgeMessage | null {
  if (!iframeWindow || event.source !== iframeWindow) {
    return null;
  }
  const data = event.data;
  if (!data || typeof data !== "object" || data.channel !== "bk-artifact-bridge") {
    return null;
  }
  if (typeof data.op !== "string" || !ALLOWED_BRIDGE_OPS.has(data.op as BridgeOp)) {
    return null;
  }
  return {
    channel: "bk-artifact-bridge",
    op: data.op as BridgeOp,
    payload:
      data.payload && typeof data.payload === "object" && !Array.isArray(data.payload)
        ? data.payload
        : {},
  };
}

/**
 * Builds the Phase 1 Section 9 isolation verification HTML payload that tries:
 *  - parent.__TAURI_INTERNALS__
 *  - window.__TAURI_INTERNALS__
 *  - fetch('http://ipc.localhost/x')
 * All three must fail inside the sandboxed iframe.
 */
export function buildIsolationProbeSrcdoc(nonce: string): string {
  const probeScript = `
(async function() {
  var results = { parentTauriBlocked: false, windowTauriBlocked: false, ipcFetchBlocked: false, details: {} };
  try {
    var p = parent.__TAURI_INTERNALS__;
    results.parentTauriBlocked = (typeof p === 'undefined');
    results.details.parent = typeof p;
  } catch (e) {
    results.parentTauriBlocked = true;
    results.details.parent = String(e && e.message || e);
  }
  try {
    var w = window.__TAURI_INTERNALS__;
    results.windowTauriBlocked = (typeof w === 'undefined');
    results.details.window = typeof w;
  } catch (e) {
    results.windowTauriBlocked = true;
    results.details.window = String(e && e.message || e);
  }
  try {
    await fetch('http://ipc.localhost/x');
    results.ipcFetchBlocked = false;
    results.details.fetch = 'unexpectedly succeeded';
  } catch (e) {
    results.ipcFetchBlocked = true;
    results.details.fetch = String(e && e.message || e);
  }
  parent.postMessage({ channel: 'bk-artifact-bridge', op: 'isolationReport', payload: results }, '*');
})();
`;

  return buildSandboxedSrcdoc({
    title: "Isolation Probe",
    artifactType: "report",
    mode: "edit",
    nonce,
    html: `<!DOCTYPE html><html><head><title>Isolation Probe</title></head><body style="font-family:system-ui;padding:24px;background:#09090b;color:#f4f4f5;"><h2>Sandbox Isolation Probe</h2><p>Testing parent.__TAURI_INTERNALS__, window.__TAURI_INTERNALS__, and fetch('http://ipc.localhost/x')...</p></body></html>`,
    bridgeScript: probeScript,
  });
}
