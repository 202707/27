// src/components/artifacts/ArtifactDesignPanel.tsx
//
// Right-panel Design & Carousel inspector for the Artifacts editor:
// - Carousel Look (Theme preset switcher), Signature ("On every slide"), & Caption editor when `artifactType === 'carousel'`
// - Text editing, font size, color, fill background, alignment for any selected element
// - Image swap from Media (`list_media` IPC)
// - CSS theme custom properties
// - Comment mode + pin list + "Improve All Comments with AI" trigger

import { component$, useSignal, useVisibleTask$, $, type PropFunction, useStylesScoped$ } from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import {
  LuAlignLeft,
  LuAlignCenter,
  LuAlignRight,
  LuAlignJustify,
  LuImage,
  LuTrash2,
  LuMessageSquarePlus,
  LuSparkles,
  LuPlus,
  LuPalette,
  LuUser,
  LuBold,
  LuItalic,
  LuUnderline,
  LuLink2,
  LuRotateCcw,
  LuArrowUp,
  LuType,
  LuBoxSelect,
  LuMinus,
  LuVideo,
  LuMusic,
} from "@qwikest/icons/lucide";
import {
  CAROUSEL_THEMES,
  type ArtifactCommentEntry,
  type CssVarEntry,
} from "~/lib/artifacts/sdk-client";
import type { ArtifactMetadata, ArtifactType } from "~/lib/types";

export interface SelectedElementState {
  hfId: string;
  tag: string;
  elementId?: string;
  className?: string;
  sectionTitle?: string;
  roleType?: "section" | "heading" | "button" | "image" | "text" | "box";
  isTextEditable?: boolean;
  parentHfId?: string;
  text: string;
  comment: string;
  src: string;
  alt?: string;
  href: string;
  timing?: {
    start: number;
    duration: number;
    trackIndex: number;
  };
  styles: {
    fontSize: string;
    color: string;
    backgroundColor: string;
    textAlign: string;
    fontWeight: string;
    fontStyle?: string;
    textDecoration?: string;
    lineHeight?: string;
    letterSpacing?: string;
    width?: string;
    height?: string;
    padding?: string;
    paddingTop?: string;
    paddingRight?: string;
    paddingBottom?: string;
    paddingLeft?: string;
    margin?: string;
    marginTop?: string;
    marginRight?: string;
    marginBottom?: string;
    marginLeft?: string;
    position?: string;
    left?: string;
    top?: string;
    borderRadius?: string;
    borderColor?: string;
    borderWidth?: string;
    opacity?: string;
  };
}

export interface ArtifactDesignPanelProps {
  artifactType: ArtifactType;
  designMode?: "design" | "caption";
  metadata: ArtifactMetadata;
  selected: SelectedElementState | null;
  cssVars: CssVarEntry[];
  comments: ArtifactCommentEntry[];
  commentMode: boolean;
  onSetText$: PropFunction<(hfId: string, text: string) => void>;
  onSetStyle$: PropFunction<(hfId: string, styles: Record<string, string | null>) => void>;
  onSetAttr$: PropFunction<(hfId: string, name: string, value: string | null) => void>;
  onSetTiming$?: PropFunction<(hfId: string, start: number, duration: number, trackIndex: number) => void>;
  onRemoveElement$: PropFunction<(hfId: string) => void>;
  onAddElement$: PropFunction<(kind: "text" | "image" | "video" | "audio") => void>;
  onOpenMediaPicker$?: PropFunction<(targetHfId: string, kind: "image" | "video" | "audio") => void>;
  onSetCssVar$: PropFunction<(name: string, value: string) => void>;
  onApplyCarouselTheme$?: PropFunction<(themeId: string) => void>;
  onUpdateSignature$?: PropFunction<(name: string, handle: string) => void>;
  onUpdateCaption$?: PropFunction<(caption: string) => void>;
  onToggleCommentMode$: PropFunction<() => void>;
  onApplyComments$: PropFunction<() => void>;
  onSelectHfId$: PropFunction<(hfId: string) => void>;
  onSelectParent$?: PropFunction<() => void>;
}

const STYLES = `
  .dp-wrap {
    flex: 1;
    overflow-y: auto;
    padding: 0.75rem;
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
    font-size: 0.78rem;
    background: var(--surface-2);
  }
  .dp-section {
    border: 1px solid var(--border);
    border-radius: 0.55rem;
    padding: 0.65rem;
    background: var(--surface-2);
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    min-width: 0;
  }
  .dp-label {
    font-size: 0.68rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-secondary);
  }
  .dp-input, .dp-textarea {
    width: 100%;
    min-width: 0;
    padding: 0.35rem 0.5rem;
    border-radius: 0.4rem;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-primary);
    font-size: 0.78rem;
    font-family: inherit;
    box-sizing: border-box;
    outline: none;
  }
  .dp-row {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    min-width: 0;
  }
  .dp-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    height: 1.85rem;
    padding: 0 0.55rem;
    border-radius: 0.4rem;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-primary);
    font-size: 0.72rem;
    font-weight: 600;
    cursor: pointer;
  }
  .dp-btn.is-active {
    background: var(--button-primary-bg, #6366f1);
    border-color: var(--button-primary-bg, #6366f1);
    color: var(--button-primary-text, #fff);
  }
  .dp-theme-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.4rem;
  }
  .dp-theme-card {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.45rem 0.55rem;
    border-radius: 0.45rem;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-primary);
    font-size: 0.72rem;
    font-weight: 600;
    cursor: pointer;
    text-align: left;
  }
  .dp-theme-card.is-active {
    border-color: var(--accent, #6366f1);
    background: rgba(99, 102, 241, 0.12);
  }
  .dp-media-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.35rem;
    max-height: 160px;
    overflow-y: auto;
  }
  .dp-media-thumb {
    width: 100%;
    aspect-ratio: 1;
    object-fit: cover;
    border-radius: 0.35rem;
    border: 1px solid var(--border);
    cursor: pointer;
  }
  .dp-media-thumb:hover {
    border-color: var(--accent, #6366f1);
  }
`;

function normalizeCssSpacing(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return trimmed
    .split(/\s+/)
    .map((part) => (/^-?\d+(?:\.\d+)?$/.test(part) ? `${part}px` : part))
    .join(" ");
}

function readBoxSides(
  styles: SelectedElementState["styles"],
  prefix: "padding" | "margin",
): { top: string; right: string; bottom: string; left: string } {
  const shorthand = (styles[prefix] || "").trim();
  const parts = shorthand ? shorthand.split(/\s+/) : [];
  const t = parts[0] || "";
  const r = parts[1] ?? t;
  const b = parts[2] ?? t;
  const l = parts[3] ?? r;
  return {
    top: (styles[`${prefix}Top`] || t || "").trim(),
    right: (styles[`${prefix}Right`] || r || "").trim(),
    bottom: (styles[`${prefix}Bottom`] || b || "").trim(),
    left: (styles[`${prefix}Left`] || l || "").trim(),
  };
}

function rgbToHex(color: string): string {
  const c = (color || "").trim();
  if (c.startsWith("#") && (c.length === 7 || c.length === 4)) {
    if (c.length === 4) {
      return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`;
    }
    return c;
  }
  const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (m) {
    const hex = [m[1], m[2], m[3]]
      .map((n) => Math.max(0, Math.min(255, parseInt(n, 10))).toString(16).padStart(2, "0"))
      .join("");
    return `#${hex}`;
  }
  return "#000000";
}

function getSwatchBg(color?: string): string {
  const c = (color || "").trim();
  if (!c || c === "transparent" || c === "rgba(0, 0, 0, 0)") {
    return "repeating-linear-gradient(45deg, #cbd5e1 0, #cbd5e1 4px, #ffffff 4px, #ffffff 8px)";
  }
  return c;
}

function isBoldWeight(w?: string): boolean {
  const v = (w || "").trim().toLowerCase();
  if (v === "bold" || v === "bolder") return true;
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n >= 600;
}

function parsePxNum(val?: string, fallback = 16): number {
  const n = parseFloat(val || "");
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

function isColorLikeCssValue(val: string, varName = ""): boolean {
  const v = (val || "").trim().toLowerCase();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v)) return true;
  if (/^(rgba?|hsla?|oklch|lab)\(/i.test(v)) return true;
  if (v.includes("gradient(")) return true;
  return /(color|bg|accent|text|muted|surface|border|fill|stroke|ink)/.test(varName.toLowerCase());
}

function extractColorForPicker(val: string): string {
  const v = (val || "").trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v) || /^rgba?\(/i.test(v)) {
    return rgbToHex(v);
  }
  const hexMatch = v.match(/#([0-9a-f]{6}|[0-9a-f]{3})/i);
  if (hexMatch) return rgbToHex(hexMatch[0]);
  const rgbMatch = v.match(/rgba?\(\d+,\s*\d+,\s*\d+[^)]*\)/i);
  if (rgbMatch) return rgbToHex(rgbMatch[0]);
  return "#6366f1";
}

function formatRoleLabel(sel: SelectedElementState): string {
  if (sel.sectionTitle) return sel.sectionTitle;
  const role = sel.roleType;
  if (role === "section") return "Section";
  if (role === "heading") return `Heading (${sel.tag.toUpperCase()})`;
  if (role === "button") return sel.tag === "a" ? "Link / CTA" : "Button";
  if (role === "image") return "Image";
  if (role === "box") return "Container";
  return "Text";
}

export const ArtifactDesignPanel = component$<ArtifactDesignPanelProps>((props) => {
  useStylesScoped$(STYLES);

  const mediaOpen = useSignal(false);
  const mediaList = useSignal<Array<{ id: string; url: string; name: string; file_type: string }>>([]);
  const loadingMedia = useSignal(false);
  const sigName = useSignal(props.metadata.signatureName || "BusinessKit Studio");
  const sigHandle = useSignal(props.metadata.signatureHandle || "@businesskit");

  const loadMedia = $(async () => {
    mediaOpen.value = !mediaOpen.value;
    if (!mediaOpen.value || mediaList.value.length > 0) return;
    loadingMedia.value = true;
    try {
      const rows = await Promise.race([
        invoke<any[]>("media_list", { fileType: "all" }),
        new Promise<any[]>((res) => setTimeout(() => res([]), 2500)),
      ]);
      mediaList.value = (rows || []).filter(
        (m) => m && typeof m.url === "string" && m.url.startsWith("http"),
      );
    } catch {
      mediaList.value = [];
    } finally {
      loadingMedia.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const m = track(() => props.metadata);
    if (m.signatureName) sigName.value = m.signatureName;
    if (m.signatureHandle) sigHandle.value = m.signatureHandle;
  });

  const sel = props.selected;

  return (
    <div class="dp-wrap">
      {props.artifactType === "carousel" && (
        <>
          <div class="dp-section">
            <div class="dp-row" style="justify-content:space-between;">
              <span class="dp-label" style="display:inline-flex;align-items:center;gap:0.3rem;">
                <LuPalette style="width:12px;height:12px;" /> Look / Theme
              </span>
              <span style="font-size:0.68rem;color:var(--text-secondary);">
                {CAROUSEL_THEMES.find((t) => t.id === props.metadata.theme)?.label || "Gradient Corporate"}
              </span>
            </div>
            <div class="dp-theme-grid">
              {CAROUSEL_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  class={`dp-theme-card ${props.metadata.theme === t.id ? "is-active" : ""}`}
                  onClick$={() => props.onApplyCarouselTheme$?.(t.id)}
                >
                  <span style={`width:16px;height:16px;border-radius:999px;background:${t.swatch};flex-shrink:0;border:1px solid rgba(255,255,255,0.2);`} />
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div class="dp-section">
            <div class="dp-label" style="display:inline-flex;align-items:center;gap:0.3rem;">
              <LuUser style="width:12px;height:12px;" /> Signature · On every slide
            </div>
            <input
              type="text"
              class="dp-input"
              placeholder="Author / Brand Name"
              value={sigName.value}
              onInput$={(e) => {
                sigName.value = (e.target as HTMLInputElement).value;
              }}
              onChange$={() => props.onUpdateSignature$?.(sigName.value, sigHandle.value)}
            />
            <input
              type="text"
              class="dp-input"
              placeholder="@handle or role"
              value={sigHandle.value}
              onInput$={(e) => {
                sigHandle.value = (e.target as HTMLInputElement).value;
              }}
              onChange$={() => props.onUpdateSignature$?.(sigName.value, sigHandle.value)}
            />
          </div>
        </>
      )}

      <div class="dp-section">
        <div class="dp-row" style="justify-content:space-between;flex-wrap:wrap;gap:0.35rem;">
          <span class="dp-label">Insert</span>
          <div class="dp-row" style="flex-wrap:wrap;">
            <button type="button" class="dp-btn" onClick$={() => props.onAddElement$("text")}>
              <LuPlus style="width:12px;height:12px;" /> Text
            </button>
            <button type="button" class="dp-btn" onClick$={() => props.onAddElement$("image")}>
              <LuImage style="width:12px;height:12px;" /> Image
            </button>
            {props.artifactType === "video" && (
              <>
                <button type="button" class="dp-btn" onClick$={() => props.onAddElement$("video")}>
                  <LuVideo style="width:12px;height:12px;" /> Video
                </button>
                <button type="button" class="dp-btn" onClick$={() => props.onAddElement$("audio")}>
                  <LuMusic style="width:12px;height:12px;" /> Audio
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {!sel ? (
        <div class="dp-section" style="color:var(--text-secondary);">
          Click any element on the canvas to edit its attributes, typography, colors, box spacing, links, or images.
        </div>
      ) : (
        <div key={sel.hfId} class="dp-section">
          <div class="dp-row" style="justify-content:space-between;align-items:flex-start;">
            <div style="display:flex;flex-direction:column;gap:2px;min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:0.35rem;flex-wrap:wrap;">
                <span style="font-size:0.78rem;font-weight:700;color:var(--text-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                  {formatRoleLabel(sel)}
                </span>
                <span style="font-family:monospace;font-size:0.65rem;padding:1px 5px;border-radius:4px;background:var(--surface-1);border:1px solid var(--border);color:var(--text-secondary);">
                  &lt;{sel.tag}&gt;
                </span>
              </div>
              <div style="display:flex;align-items:center;gap:0.3rem;flex-wrap:wrap;font-family:monospace;font-size:0.64rem;color:var(--text-secondary);">
                {sel.elementId && <span>#{sel.elementId}</span>}
                {sel.className && (
                  <span style="max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                    .{sel.className.split(/\s+/).slice(0, 2).join(".")}
                  </span>
                )}
                <span style="opacity:0.65;">{sel.hfId}</span>
              </div>
            </div>
            <div class="dp-row" style="gap:0.25rem;flex-shrink:0;">
              {sel.parentHfId && props.onSelectParent$ && (
                <button
                  type="button"
                  class="dp-btn"
                  style="height:1.65rem;padding:0 0.4rem;font-size:0.68rem;"
                  title="Select parent element"
                  onClick$={props.onSelectParent$}
                >
                  <LuArrowUp style="width:11px;height:11px;" /> Parent
                </button>
              )}
              <button
                type="button"
                class="dp-btn"
                style="height:1.65rem;width:1.65rem;padding:0;"
                title="Reset inline styles"
                onClick$={() =>
                  props.onSetStyle$(sel.hfId, {
                    color: null,
                    backgroundColor: null,
                    fontSize: null,
                    fontWeight: null,
                    fontStyle: null,
                    textDecoration: null,
                    textAlign: null,
                    lineHeight: null,
                    letterSpacing: null,
                    padding: null,
                    paddingTop: null,
                    paddingRight: null,
                    paddingBottom: null,
                    paddingLeft: null,
                    margin: null,
                    marginTop: null,
                    marginRight: null,
                    marginBottom: null,
                    marginLeft: null,
                    position: null,
                    left: null,
                    top: null,
                    right: null,
                    bottom: null,
                    borderRadius: null,
                    borderColor: null,
                    borderWidth: null,
                    opacity: null,
                    width: null,
                    height: null,
                  })
                }
              >
                <LuRotateCcw style="width:11px;height:11px;" />
              </button>
              <button
                type="button"
                class="dp-btn"
                style="height:1.65rem;width:1.65rem;padding:0;"
                title="Remove element"
                onClick$={() => props.onRemoveElement$(sel.hfId)}
              >
                <LuTrash2 style="width:11px;height:11px;color:#ef4444;" />
              </button>
            </div>
          </div>

          {sel.tag === "section" && (
            <div>
              <div class="dp-label" style="margin-bottom:4px;">Section Title (data-section-title)</div>
              <input
                type="text"
                class="dp-input"
                value={sel.sectionTitle || ""}
                placeholder="Section title..."
                onChange$={(e) => {
                  const v = (e.target as HTMLInputElement).value.trim();
                  props.onSetAttr$(sel.hfId, "data-section-title", v || null);
                }}
              />
            </div>
          )}

          {sel.isTextEditable !== false && sel.tag !== "img" && sel.tag !== "video" && (
            <div>
              <div class="dp-row" style="justify-content:space-between;margin-bottom:4px;">
                <span class="dp-label">Text</span>
                <span style="font-size:0.64rem;color:var(--text-secondary);">Line breaks supported</span>
              </div>
              <textarea
                rows={3}
                class="dp-textarea"
                value={sel.text}
                onChange$={(e) => {
                  props.onSetText$(sel.hfId, (e.target as HTMLTextAreaElement).value);
                }}
              />
            </div>
          )}

          {(sel.tag === "a" || sel.tag === "button" || Boolean(sel.href)) && (
            <div>
              <div class="dp-label" style="margin-bottom:4px;display:inline-flex;align-items:center;gap:0.25rem;">
                <LuLink2 style="width:11px;height:11px;" /> Link Target (href)
              </div>
              <input
                type="url"
                class="dp-input"
                value={sel.href}
                placeholder="https://... or #section"
                onChange$={(e) => {
                  const v = (e.target as HTMLInputElement).value.trim();
                  props.onSetAttr$(sel.hfId, "href", v || null);
                }}
              />
            </div>
          )}

          {sel.tag !== "img" && sel.tag !== "video" && (
            <>
              <div style="display:flex;flex-direction:column;gap:0.4rem;padding-top:0.2rem;border-top:1px solid var(--border);">
                <div class="dp-label">Typography</div>
                <div class="dp-row" style="gap:0.3rem;">
                  <button
                    type="button"
                    class={`dp-btn ${isBoldWeight(sel.styles.fontWeight) ? "is-active" : ""}`}
                    style="width:1.85rem;padding:0;"
                    title="Bold"
                    onClick$={() =>
                      props.onSetStyle$(sel.hfId, {
                        fontWeight: isBoldWeight(sel.styles.fontWeight) ? "normal" : "700",
                      })
                    }
                  >
                    <LuBold style="width:13px;height:13px;" />
                  </button>
                  <button
                    type="button"
                    class={`dp-btn ${sel.styles.fontStyle === "italic" ? "is-active" : ""}`}
                    style="width:1.85rem;padding:0;"
                    title="Italic"
                    onClick$={() =>
                      props.onSetStyle$(sel.hfId, {
                        fontStyle: sel.styles.fontStyle === "italic" ? "normal" : "italic",
                      })
                    }
                  >
                    <LuItalic style="width:13px;height:13px;" />
                  </button>
                  <button
                    type="button"
                    class={`dp-btn ${(sel.styles.textDecoration || "").includes("underline") ? "is-active" : ""}`}
                    style="width:1.85rem;padding:0;"
                    title="Underline"
                    onClick$={() =>
                      props.onSetStyle$(sel.hfId, {
                        textDecoration: (sel.styles.textDecoration || "").includes("underline")
                          ? "none"
                          : "underline",
                      })
                    }
                  >
                    <LuUnderline style="width:13px;height:13px;" />
                  </button>
                  <div style="width:1px;height:1.25rem;background:var(--border);margin:0 2px;" />
                  {(["left", "center", "right", "justify"] as const).map((al) => (
                    <button
                      key={al}
                      type="button"
                      class={`dp-btn ${sel.styles.textAlign === al ? "is-active" : ""}`}
                      style="flex:1;padding:0;"
                      title={`Align ${al}`}
                      onClick$={() => props.onSetStyle$(sel.hfId, { textAlign: al })}
                    >
                      {al === "left" && <LuAlignLeft style="width:12px;height:12px;" />}
                      {al === "center" && <LuAlignCenter style="width:12px;height:12px;" />}
                      {al === "right" && <LuAlignRight style="width:12px;height:12px;" />}
                      {al === "justify" && <LuAlignJustify style="width:12px;height:12px;" />}
                    </button>
                  ))}
                </div>

                <div class="dp-row">
                  <div style="flex:1;">
                    <div class="dp-label" style="margin-bottom:3px;">Size</div>
                    <div class="dp-row" style="gap:2px;background:var(--surface-1);border:1px solid var(--border);border-radius:0.4rem;padding:2px;">
                      <button
                        type="button"
                        class="dp-btn"
                        style="height:1.45rem;width:1.45rem;padding:0;border:none;background:transparent;"
                        title="Decrease font size"
                        onClick$={() => {
                          const cur = parsePxNum(sel.styles.fontSize, 16);
                          props.onSetStyle$(sel.hfId, { fontSize: `${Math.max(8, cur - 2)}px` });
                        }}
                      >
                        <LuMinus style="width:11px;height:11px;" />
                      </button>
                      <input
                        type="text"
                        value={sel.styles.fontSize}
                        placeholder="16px"
                        style="min-width:0;flex:1;border:none;background:transparent;color:var(--text-primary);font-size:0.74rem;text-align:center;outline:none;"
                        onChange$={(e) => {
                          const v = (e.target as HTMLInputElement).value.trim();
                          props.onSetStyle$(sel.hfId, {
                            fontSize: /^\d+(\.\d+)?$/.test(v) ? `${v}px` : v || null,
                          });
                        }}
                      />
                      <button
                        type="button"
                        class="dp-btn"
                        style="height:1.45rem;width:1.45rem;padding:0;border:none;background:transparent;"
                        title="Increase font size"
                        onClick$={() => {
                          const cur = parsePxNum(sel.styles.fontSize, 16);
                          props.onSetStyle$(sel.hfId, { fontSize: `${cur + 2}px` });
                        }}
                      >
                        <LuPlus style="width:11px;height:11px;" />
                      </button>
                    </div>
                  </div>
                  <div style="width:76px;">
                    <div class="dp-label" style="margin-bottom:3px;">Line Ht</div>
                    <input
                      type="text"
                      class="dp-input"
                      value={sel.styles.lineHeight || ""}
                      placeholder="1.4"
                      onChange$={(e) => {
                        const v = (e.target as HTMLInputElement).value.trim();
                        props.onSetStyle$(sel.hfId, { lineHeight: v || null });
                      }}
                    />
                  </div>
                  <div style="width:72px;">
                    <div class="dp-label" style="margin-bottom:3px;">Tracking</div>
                    <input
                      type="text"
                      class="dp-input"
                      value={sel.styles.letterSpacing || ""}
                      placeholder="0px"
                      onChange$={(e) => {
                        const v = (e.target as HTMLInputElement).value.trim();
                        props.onSetStyle$(sel.hfId, { letterSpacing: v || null });
                      }}
                    />
                  </div>
                </div>

                <div class="dp-row">
                  <div style="flex:1;">
                    <div class="dp-label" style="margin-bottom:3px;">Text Color</div>
                    <div class="dp-row" style="gap:0.35rem;background:var(--surface-1);border:1px solid var(--border);border-radius:0.4rem;padding:0.2rem 0.35rem;">
                      <LuType style="width:12px;height:12px;color:var(--text-secondary);flex-shrink:0;" />
                      <label
                        style={`width:18px;height:18px;border-radius:999px;border:1px solid var(--border);cursor:pointer;display:block;overflow:hidden;flex-shrink:0;background:${getSwatchBg(sel.styles.color)};`}
                      >
                        <input
                          type="color"
                          value={rgbToHex(sel.styles.color)}
                          onChange$={(e) => {
                            props.onSetStyle$(sel.hfId, { color: (e.target as HTMLInputElement).value });
                          }}
                          style="opacity:0;width:100%;height:100%;cursor:pointer;"
                        />
                      </label>
                      <input
                        type="text"
                        value={sel.styles.color}
                        placeholder="#000000"
                        style="min-width:0;flex:1;border:none;background:transparent;color:var(--text-primary);font-size:0.72rem;font-family:monospace;outline:none;"
                        onChange$={(e) => {
                          const v = (e.target as HTMLInputElement).value.trim();
                          props.onSetStyle$(sel.hfId, { color: v || null });
                        }}
                      />
                      <button
                        type="button"
                        title="Reset text color"
                        style="border:none;background:transparent;color:var(--text-secondary);cursor:pointer;padding:2px;display:inline-flex;"
                        onClick$={() => props.onSetStyle$(sel.hfId, { color: null })}
                      >
                        <LuRotateCcw style="width:11px;height:11px;" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          <div style="display:flex;flex-direction:column;gap:0.4rem;padding-top:0.25rem;border-top:1px solid var(--border);">
            <div class="dp-label">Box, Fill &amp; Spacing</div>
            <div class="dp-row">
              <div style="flex:1;">
                <div class="dp-label" style="margin-bottom:3px;">Background Fill</div>
                <div class="dp-row" style="gap:0.35rem;background:var(--surface-1);border:1px solid var(--border);border-radius:0.4rem;padding:0.2rem 0.35rem;">
                  <LuBoxSelect style="width:12px;height:12px;color:var(--text-secondary);flex-shrink:0;" />
                  <label
                    style={`width:18px;height:18px;border-radius:999px;border:1px solid var(--border);cursor:pointer;display:block;overflow:hidden;flex-shrink:0;background:${getSwatchBg(sel.styles.backgroundColor)};`}
                  >
                    <input
                      type="color"
                      value={rgbToHex(sel.styles.backgroundColor)}
                      onChange$={(e) => {
                        props.onSetStyle$(sel.hfId, {
                          backgroundColor: (e.target as HTMLInputElement).value,
                        });
                      }}
                      style="opacity:0;width:100%;height:100%;cursor:pointer;"
                    />
                  </label>
                  <input
                    type="text"
                    value={sel.styles.backgroundColor}
                    placeholder="transparent"
                    style="min-width:0;flex:1;border:none;background:transparent;color:var(--text-primary);font-size:0.72rem;font-family:monospace;outline:none;"
                    onChange$={(e) => {
                      const v = (e.target as HTMLInputElement).value.trim();
                      props.onSetStyle$(sel.hfId, { backgroundColor: v || null });
                    }}
                  />
                  <button
                    type="button"
                    title="Clear fill"
                    style="border:none;background:transparent;color:var(--text-secondary);cursor:pointer;padding:2px;display:inline-flex;"
                    onClick$={() => props.onSetStyle$(sel.hfId, { backgroundColor: "transparent" })}
                  >
                    <LuRotateCcw style="width:11px;height:11px;" />
                  </button>
                </div>
              </div>
            </div>

            {(() => {
              const pad = readBoxSides(sel.styles, "padding");
              const mar = readBoxSides(sel.styles, "margin");
              return (
                <>
                  <div>
                    <div class="dp-label" style="margin-bottom:3px;">Padding (T / R / B / L)</div>
                    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:0.28rem;">
                      {(
                        [
                          { key: "paddingTop", label: "Top", val: pad.top },
                          { key: "paddingRight", label: "Right", val: pad.right },
                          { key: "paddingBottom", label: "Bottom", val: pad.bottom },
                          { key: "paddingLeft", label: "Left", val: pad.left },
                        ] as const
                      ).map((side) => (
                        <div key={side.key}>
                          <input
                            type="text"
                            class="dp-input"
                            value={side.val}
                            placeholder="0px"
                            title={`Padding ${side.label}`}
                            style="padding:0 0.35rem;text-align:center;"
                            onChange$={(e) => {
                              const v = normalizeCssSpacing((e.target as HTMLInputElement).value);
                              props.onSetStyle$(sel.hfId, { [side.key]: v });
                            }}
                          />
                          <div style="font-size:0.58rem;color:var(--text-secondary);text-align:center;margin-top:1px;">
                            {side.label}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div class="dp-label" style="margin-bottom:3px;">Margin (T / R / B / L)</div>
                    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:0.28rem;">
                      {(
                        [
                          { key: "marginTop", label: "Top", val: mar.top },
                          { key: "marginRight", label: "Right", val: mar.right },
                          { key: "marginBottom", label: "Bottom", val: mar.bottom },
                          { key: "marginLeft", label: "Left", val: mar.left },
                        ] as const
                      ).map((side) => (
                        <div key={side.key}>
                          <input
                            type="text"
                            class="dp-input"
                            value={side.val}
                            placeholder="0px"
                            title={`Margin ${side.label}`}
                            style="padding:0 0.35rem;text-align:center;"
                            onChange$={(e) => {
                              const v = normalizeCssSpacing((e.target as HTMLInputElement).value);
                              props.onSetStyle$(sel.hfId, { [side.key]: v });
                            }}
                          />
                          <div style="font-size:0.58rem;color:var(--text-secondary);text-align:center;margin-top:1px;">
                            {side.label}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              );
            })()}

            <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0.28rem;">
              <div>
                <div class="dp-label" style="margin-bottom:3px;">Radius</div>
                <input
                  type="text"
                  class="dp-input"
                  value={sel.styles.borderRadius || ""}
                  placeholder="0px"
                  style="padding:0.32rem 0.35rem;text-align:center;"
                  onChange$={(e) => {
                    const v = normalizeCssSpacing((e.target as HTMLInputElement).value);
                    props.onSetStyle$(sel.hfId, { borderRadius: v });
                  }}
                />
              </div>
              <div>
                <div class="dp-label" style="margin-bottom:3px;">Width</div>
                <input
                  type="text"
                  class="dp-input"
                  value={sel.styles.width || ""}
                  placeholder="auto"
                  style="padding:0.32rem 0.35rem;text-align:center;"
                  onChange$={(e) => {
                    const v = normalizeCssSpacing((e.target as HTMLInputElement).value);
                    props.onSetStyle$(sel.hfId, { width: v });
                  }}
                />
              </div>
              <div>
                <div class="dp-label" style="margin-bottom:3px;">Height</div>
                <input
                  type="text"
                  class="dp-input"
                  value={sel.styles.height || ""}
                  placeholder="auto"
                  style="padding:0.32rem 0.35rem;text-align:center;"
                  onChange$={(e) => {
                    const v = normalizeCssSpacing((e.target as HTMLInputElement).value);
                    props.onSetStyle$(sel.hfId, { height: v });
                  }}
                />
              </div>
              <div>
                <div class="dp-label" style="margin-bottom:3px;">Opacity</div>
                <input
                  type="text"
                  class="dp-input"
                  value={sel.styles.opacity || "1"}
                  placeholder="1"
                  style="padding:0.32rem 0.35rem;text-align:center;"
                  onChange$={(e) => {
                    const v = (e.target as HTMLInputElement).value.trim();
                    props.onSetStyle$(sel.hfId, { opacity: v || null });
                  }}
                />
              </div>
            </div>

            <div style="display:grid;grid-template-columns:1.15fr minmax(0,1fr) minmax(0,1fr);gap:0.28rem;">
              <div>
                <div class="dp-label" style="margin-bottom:3px;">Position</div>
                <select
                  class="dp-input"
                  value={sel.styles.position || "static"}
                  style="padding:0.32rem 0.35rem;"
                  onChange$={(e) => {
                    const pos = (e.target as HTMLSelectElement).value;
                    props.onSetStyle$(
                      sel.hfId,
                      pos === "static"
                        ? { position: "static", left: null, top: null }
                        : { position: pos },
                    );
                  }}
                >
                  <option value="static">Flow</option>
                  <option value="relative">Offset</option>
                  <option value="absolute">Free</option>
                </select>
              </div>
              <div>
                <div class="dp-label" style="margin-bottom:3px;">X (left)</div>
                <input
                  type="text"
                  class="dp-input"
                  value={sel.styles.left || ""}
                  placeholder="0px"
                  style="padding:0.32rem 0.35rem;text-align:center;"
                  onChange$={(e) => {
                    const v = normalizeCssSpacing((e.target as HTMLInputElement).value);
                    const nextPos =
                      !sel.styles.position || sel.styles.position === "static"
                        ? "relative"
                        : sel.styles.position;
                    props.onSetStyle$(sel.hfId, { position: nextPos, left: v });
                  }}
                />
              </div>
              <div>
                <div class="dp-label" style="margin-bottom:3px;">Y (top)</div>
                <input
                  type="text"
                  class="dp-input"
                  value={sel.styles.top || ""}
                  placeholder="0px"
                  style="padding:0.32rem 0.35rem;text-align:center;"
                  onChange$={(e) => {
                    const v = normalizeCssSpacing((e.target as HTMLInputElement).value);
                    const nextPos =
                      !sel.styles.position || sel.styles.position === "static"
                        ? "relative"
                        : sel.styles.position;
                    props.onSetStyle$(sel.hfId, { position: nextPos, top: v });
                  }}
                />
              </div>
            </div>
          </div>

          {props.artifactType === "video" && props.onSetTiming$ && (
            <div style="display:flex;flex-direction:column;gap:0.35rem;padding-top:0.25rem;border-top:1px solid var(--border);">
              <span class="dp-label">Clip Timing</span>
              <div class="dp-row">
                <div style="flex:1;">
                  <div class="dp-label" style="margin-bottom:3px;">Start (s)</div>
                  <input
                    type="number"
                    step={0.1}
                    min={0}
                    class="dp-input"
                    value={sel.timing?.start ?? 0}
                    onChange$={(e) => {
                      const nextStart = Math.max(0, parseFloat((e.target as HTMLInputElement).value) || 0);
                      props.onSetTiming$?.(
                        sel.hfId,
                        Math.round(nextStart * 10) / 10,
                        sel.timing?.duration ?? 2,
                        sel.timing?.trackIndex ?? 0,
                      );
                    }}
                  />
                </div>
                <div style="flex:1;">
                  <div class="dp-label" style="margin-bottom:3px;">Duration (s)</div>
                  <input
                    type="number"
                    step={0.1}
                    min={0.2}
                    class="dp-input"
                    value={sel.timing?.duration ?? 2}
                    onChange$={(e) => {
                      const nextDur = Math.max(0.2, parseFloat((e.target as HTMLInputElement).value) || 0.2);
                      props.onSetTiming$?.(
                        sel.hfId,
                        sel.timing?.start ?? 0,
                        Math.round(nextDur * 10) / 10,
                        sel.timing?.trackIndex ?? 0,
                      );
                    }}
                  />
                </div>
                <div style="width:72px;">
                  <div class="dp-label" style="margin-bottom:3px;">Track</div>
                  <input
                    type="number"
                    step={1}
                    min={0}
                    class="dp-input"
                    value={sel.timing?.trackIndex ?? 0}
                    onChange$={(e) => {
                      const nextTrack = Math.max(0, parseInt((e.target as HTMLInputElement).value || "0", 10) || 0);
                      props.onSetTiming$?.(
                        sel.hfId,
                        sel.timing?.start ?? 0,
                        sel.timing?.duration ?? 2,
                        nextTrack,
                      );
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {(sel.tag === "img" || sel.tag === "video" || sel.tag === "audio") && (
            <div style="display:flex;flex-direction:column;gap:0.4rem;padding-top:0.25rem;border-top:1px solid var(--border);">
              <div class="dp-row" style="justify-content:space-between;">
                <span class="dp-label">
                  {sel.tag === "video" ? "Video Source" : sel.tag === "audio" ? "Audio Source" : "Image Source"}
                </span>
                <button
                  type="button"
                  class="dp-btn"
                  onClick$={() => {
                    if (props.onOpenMediaPicker$) {
                      props.onOpenMediaPicker$(
                        sel.hfId,
                        sel.tag === "video" ? "video" : sel.tag === "audio" ? "audio" : "image",
                      );
                    } else {
                      loadMedia();
                    }
                  }}
                >
                  <LuImage style="width:12px;height:12px;" /> Swap from Media
                </button>
              </div>
              <input
                type="url"
                class="dp-input"
                value={sel.src}
                placeholder="https://..."
                onChange$={(e) => {
                  const val = (e.target as HTMLInputElement).value.trim();
                  if (val && !val.startsWith("data:")) {
                    props.onSetAttr$(sel.hfId, "src", val);
                  }
                }}
              />
              {sel.tag === "img" && (
                <div>
                  <div class="dp-label" style="margin-bottom:3px;">Alt Text (alt)</div>
                  <input
                    type="text"
                    class="dp-input"
                    value={sel.alt || ""}
                    placeholder="Describe this image..."
                    onChange$={(e) => {
                      const val = (e.target as HTMLInputElement).value.trim();
                      props.onSetAttr$(sel.hfId, "alt", val || null);
                    }}
                  />
                </div>
              )}
              {mediaOpen.value && (
                <div style="margin-top:0.35rem;">
                  {loadingMedia.value ? (
                    <div style="color:var(--text-secondary);">Loading Media…</div>
                  ) : mediaList.value.length === 0 ? (
                    <div style="color:var(--text-secondary);">
                      No hosted Media URLs found. Upload assets in Media first.
                    </div>
                  ) : (
                    <div class="dp-media-grid">
                      {mediaList.value.map((m) => (
                        <img
                          key={m.id}
                          src={m.url}
                          alt={m.name}
                          title={m.name}
                          width={96}
                          height={96}
                          class="dp-media-thumb"
                          onClick$={() => {
                            props.onSetAttr$(sel.hfId, "src", m.url);
                            mediaOpen.value = false;
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {props.cssVars.length > 0 && (
        <div class="dp-section">
          <div class="dp-label">Theme Variables</div>
          {props.cssVars.slice(0, 16).map((v) => {
            const colorLike = isColorLikeCssValue(v.value, v.name);
            return (
              <div key={v.name} class="dp-row" style="justify-content:space-between;gap:0.4rem;">
                <span
                  title={v.name}
                  style="font-family:monospace;font-size:0.7rem;color:var(--text-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;"
                >
                  {v.name}
                </span>
                <div class="dp-row" style="gap:0.3rem;background:var(--surface-1);border:1px solid var(--border);border-radius:0.4rem;padding:0.18rem 0.32rem;width:132px;flex-shrink:0;">
                  {colorLike && (
                    <label
                      title={`Pick color for ${v.name}`}
                      style={`width:16px;height:16px;border-radius:999px;border:1px solid var(--border);cursor:pointer;display:block;overflow:hidden;flex-shrink:0;background:${v.value};`}
                    >
                      <input
                        type="color"
                        value={extractColorForPicker(v.value)}
                        onChange$={(e) => {
                          props.onSetCssVar$(v.name, (e.target as HTMLInputElement).value);
                        }}
                        style="opacity:0;width:100%;height:100%;cursor:pointer;"
                      />
                    </label>
                  )}
                  <input
                    type="text"
                    value={v.value}
                    style="min-width:0;flex:1;border:none;background:transparent;color:var(--text-primary);font-size:0.71rem;font-family:monospace;outline:none;"
                    onChange$={(e) => {
                      props.onSetCssVar$(v.name, (e.target as HTMLInputElement).value);
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div class="dp-section">
        <div class="dp-row" style="justify-content:space-between;">
          <span class="dp-label">All Comments ({props.comments.length})</span>
          <div class="dp-row">
            <button
              type="button"
              class={`dp-btn ${props.commentMode ? "is-active" : ""}`}
              onClick$={props.onToggleCommentMode$}
            >
              <LuMessageSquarePlus style="width:12px;height:12px;" />
              {props.commentMode ? "Pin On" : "Pin"}
            </button>
            {props.comments.length > 0 && (
              <button type="button" class="dp-btn is-active" onClick$={props.onApplyComments$}>
                <LuSparkles style="width:12px;height:12px;" /> Apply All
              </button>
            )}
          </div>
        </div>
        {props.comments.length === 0 ? (
          <div style="color:var(--text-secondary);font-size:0.72rem;">
            Add a comment on any slide/section in the left rail or toggle Pin mode on canvas.
          </div>
        ) : (
          props.comments.map((c) => (
            <button
              key={c.hfId}
              type="button"
              style="text-align:left;padding:0.4rem 0.5rem;border-radius:0.4rem;border:1px solid var(--border);background:var(--surface-1);cursor:pointer;display:flex;flex-direction:column;gap:2px;"
              onClick$={() => props.onSelectHfId$(c.hfId)}
            >
              <span style="font-size:0.68rem;font-family:monospace;color:#f59e0b;">
                #{c.hfId} ({c.tag})
              </span>
              <span style="font-size:0.75rem;color:var(--text-primary);">{c.comment}</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
});
