// src/components/artifacts/ArtifactCaptionPanel.tsx
//
// Dedicated social post Caption editor & pre-flight "Ready to post?" checklist
// for Carousel artifacts, styled with BusinessKit design tokens on --surface-2.

import { component$, useSignal, $, type PropFunction, useStylesScoped$ } from "@builder.io/qwik";
import {
  LuSparkles,
  LuCopy,
  LuCheck,
  LuArrowUp,
  LuCheckCircle2,
  LuAlertCircle,
  LuInfo,
  LuBadgeCheck,
  LuBold,
  LuItalic,
  LuList,
  LuListOrdered,
  LuArrowRight,
  LuCornerDownLeft,
  LuSmile,
  LuHash,
  LuChevronDown,
} from "@qwikest/icons/lucide";
import { getArtifactPlatformIconSvg } from "~/lib/artifacts/social-icons";

const SOCIAL_PLATFORMS = [
  { id: "linkedin", label: "LinkedIn", maxChars: 3000, slideMax: 300 },
  { id: "instagram", label: "Instagram", maxChars: 2200, slideMax: 20 },
  { id: "x", label: "X / Twitter", maxChars: 280, slideMax: 4 },
  { id: "threads", label: "Threads", maxChars: 500, slideMax: 20 },
  { id: "facebook", label: "Facebook", maxChars: 63206, slideMax: 10 },
  { id: "tiktok", label: "TikTok", maxChars: 2200, slideMax: 35 },
] as const;

export interface ArtifactCaptionPanelProps {
  caption: string;
  platform?: string;
  slidesCount: number;
  aspectRatio: string;
  firstSlideWords: number;
  hasPlaceholderSignature: boolean;
  signatureName?: string;
  onUpdateCaption$: PropFunction<(caption: string) => void>;
  onUpdatePlatform$?: PropFunction<(platform: string) => void>;
  onRequestAi$: PropFunction<(instruction: string) => void>;
  onJumpToSignature$?: PropFunction<() => void>;
}

const STYLES = `
  .cap-wrap {
    flex: 1;
    height: 100%;
    width: 100%;
    min-height: 0;
    overflow-y: auto;
    padding: 0.75rem;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    background: var(--surface-2);
    font-size: 0.78rem;
  }
  .cap-card {
    width: 100%;
    flex: 1;
    min-height: 240px;
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    background: var(--surface-1);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .cap-top-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.55rem 0.75rem 0.45rem;
    position: relative;
  }
  .cap-platform-wrap {
    position: relative;
  }
  .cap-platform-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.22rem 0.55rem;
    border-radius: 0.45rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.73rem;
    font-weight: 600;
    cursor: pointer;
  }
  .cap-platform-pill:hover {
    background: var(--surface-3);
  }
  .cap-platform-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 15px;
    height: 15px;
    padding: 0 2px;
    border-radius: 3px;
    border: 1px solid currentColor;
    font-size: 0.56rem;
    font-weight: 800;
    line-height: 1;
  }
  .cap-platform-menu {
    position: absolute;
    left: 0;
    top: calc(100% + 4px);
    min-width: 170px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.55rem;
    padding: 0.25rem;
    display: flex;
    flex-direction: column;
    gap: 2px;
    box-shadow: 0 10px 26px rgba(0, 0, 0, 0.28);
    z-index: 30;
  }
  .cap-platform-opt {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.45rem;
    border: none;
    background: transparent;
    color: var(--text-primary);
    padding: 0.36rem 0.5rem;
    border-radius: 0.38rem;
    font-size: 0.74rem;
    font-weight: 500;
    cursor: pointer;
    text-align: left;
  }
  .cap-platform-opt:hover, .cap-platform-opt.is-active {
    background: var(--surface-3);
  }
  .cap-counter {
    font-size: 0.72rem;
    color: var(--text-secondary);
    font-variant-numeric: tabular-nums;
  }
  .cap-toolbar {
    display: flex;
    align-items: center;
    flex-wrap: nowrap;
    gap: 1px;
    padding: 0.28rem 0.45rem;
    border-top: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
    position: relative;
  }
  .cap-tool-btn {
    height: 1.55rem;
    width: 1.45rem;
    min-width: 1.45rem;
    padding: 0;
    border-radius: 0.32rem;
    border: none;
    background: transparent;
    color: var(--text-secondary);
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.2rem;
    font-size: 0.71rem;
    font-weight: 600;
    flex-shrink: 0;
  }
  .cap-tool-btn:hover {
    background: var(--surface-3);
    color: var(--text-primary);
  }
  .cap-rewrite-btn {
    width: auto;
    margin-left: auto;
    padding: 0 0.38rem;
    color: var(--text-primary);
    white-space: nowrap;
    flex-shrink: 0;
  }
  .cap-tool-sep {
    width: 1px;
    height: 0.9rem;
    background: var(--border);
    margin: 0 2px;
    flex-shrink: 0;
  }
  .cap-editor-box {
    position: relative;
    padding: 0.7rem 0.8rem;
    flex: 1;
    min-height: 120px;
    display: flex;
    flex-direction: column;
  }
  .cap-textarea {
    width: 100%;
    flex: 1;
    min-height: 110px;
    border: none;
    background: transparent;
    color: var(--text-primary);
    font-size: 0.8125rem;
    line-height: 1.5;
    font-family: inherit;
    resize: none;
    outline: none;
  }
  .cap-textarea::placeholder {
    color: var(--text-muted, var(--text-secondary));
  }
  .cap-empty-cta {
    position: absolute;
    left: 0.8rem;
    right: 0.8rem;
    top: 3rem;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.45rem;
    pointer-events: none;
  }
  .cap-write-btn {
    pointer-events: auto;
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.45rem 0.85rem;
    border-radius: 0.5rem;
    border: none;
    background: var(--button-primary-bg, #ffffff);
    color: var(--button-primary-text, #111111);
    font-size: 0.78rem;
    font-weight: 600;
    cursor: pointer;
  }
  .cap-ai-pill {
    margin: 0 0.65rem 0.6rem;
    padding: 0.22rem 0.28rem 0.22rem 0.75rem;
    border-radius: 0.75rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    display: flex;
    align-items: center;
    gap: 0.4rem;
    flex-shrink: 0;
  }
  .cap-ai-input {
    flex: 1;
    min-width: 0;
    border: none;
    background: transparent;
    color: var(--text-primary);
    font-size: 0.76rem;
    outline: none;
  }
  .cap-ai-send {
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 0.55rem;
    border: none;
    background: var(--button-primary-bg, #ffffff);
    color: var(--button-primary-text, #111111);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
  }
  .cap-ai-send:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .cap-footer-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.5rem 0.75rem;
    border-top: 1px solid var(--border);
    background: var(--surface-1);
    flex-shrink: 0;
  }
  .cap-copy-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.3rem 0.6rem;
    border-radius: 0.45rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.73rem;
    font-weight: 600;
    cursor: pointer;
    flex-shrink: 0;
  }
  .cap-check-card {
    width: 100%;
    flex-shrink: 0;
    margin-top: auto;
    box-sizing: border-box;
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    background: var(--surface-1);
    padding: 0.75rem 0.85rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .cap-check-title {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.82rem;
    font-weight: 700;
    color: var(--text-primary);
  }
  .cap-check-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.5rem;
    font-size: 0.75rem;
    line-height: 1.38;
    color: var(--text-primary);
  }
  .cap-check-left {
    display: flex;
    align-items: flex-start;
    gap: 0.45rem;
    min-width: 0;
  }
  .cap-action-chip {
    flex-shrink: 0;
    padding: 0.2rem 0.5rem;
    border-radius: 0.45rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.69rem;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }
  .cap-action-chip:hover {
    background: var(--surface-3);
  }
  .cap-rewrite-menu {
    position: absolute;
    top: 100%;
    right: 0.4rem;
    z-index: 30;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    padding: 0.25rem;
    display: flex;
    flex-direction: column;
    min-width: 155px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
  }
  .cap-rewrite-item {
    border: none;
    background: transparent;
    color: var(--text-primary);
    text-align: left;
    padding: 0.35rem 0.55rem;
    border-radius: 0.35rem;
    font-size: 0.73rem;
    cursor: pointer;
  }
  .cap-rewrite-item:hover {
    background: var(--surface-3);
  }
`;

export const ArtifactCaptionPanel = component$<ArtifactCaptionPanelProps>((props) => {
  useStylesScoped$(STYLES);

  const aiDraft = useSignal("");
  const copied = useSignal(false);
  const rewriteOpen = useSignal(false);
  const platformMenuOpen = useSignal(false);
  const textareaRef = useSignal<HTMLTextAreaElement>();

  const normalizedKey = (props.platform || "linkedin").toLowerCase();
  const activePlatform =
    SOCIAL_PLATFORMS.find((p) => p.id === normalizedKey || p.label.toLowerCase() === normalizedKey) ||
    SOCIAL_PLATFORMS[0];

  const captionVal = props.caption || "";
  const charCount = captionVal.length;
  const maxChars = activePlatform.maxChars;
  const platformName = activePlatform.label;

  const appendSnippet = $((snippet: string) => {
    const el = textareaRef.value;
    const base = props.caption || "";
    if (!el) {
      props.onUpdateCaption$(base + snippet);
      return;
    }
    const start = el.selectionStart ?? base.length;
    const end = el.selectionEnd ?? base.length;
    const selected = base.slice(start, end);
    let next = base;
    if (snippet === "**" || snippet === "*") {
      next = base.slice(0, start) + `${snippet}${selected || "text"}${snippet}` + base.slice(end);
    } else {
      next = base.slice(0, start) + snippet + base.slice(end);
    }
    props.onUpdateCaption$(next);
  });

  const hasCaption = captionVal.trim().length > 0;
  const endsWithQuestion = /\?\s*($|#|\n)/.test(captionVal.trim()) || captionVal.trim().endsWith("?");
  const slidesOk = props.slidesCount >= 2 && props.slidesCount <= activePlatform.slideMax;
  const hookOk = props.firstSlideWords <= 12;
  const sigBad =
    props.hasPlaceholderSignature ||
    !props.signatureName ||
    /your name/i.test(props.signatureName);

  return (
    <div class="cap-wrap">
      <div class="cap-card">
        <div class="cap-top-row">
          <div class="cap-platform-wrap">
            <button
              type="button"
              class="cap-platform-pill"
              onClick$={() => {
                platformMenuOpen.value = !platformMenuOpen.value;
                rewriteOpen.value = false;
              }}
            >
              <span
                dangerouslySetInnerHTML={getArtifactPlatformIconSvg(activePlatform.id)}
                style="width:14px;height:14px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;"
              />
              <span>{platformName}</span>
              <LuChevronDown style="width:12px;height:12px;opacity:0.7;" />
            </button>

            {platformMenuOpen.value && (
              <div class="cap-platform-menu">
                {SOCIAL_PLATFORMS.map((plat) => (
                  <button
                    key={plat.id}
                    type="button"
                    class={`cap-platform-opt ${plat.id === activePlatform.id ? "is-active" : ""}`}
                    onClick$={() => {
                      platformMenuOpen.value = false;
                      props.onUpdatePlatform$?.(plat.id);
                    }}
                  >
                    <span style="display:inline-flex;align-items:center;gap:0.45rem;">
                      <span
                        dangerouslySetInnerHTML={getArtifactPlatformIconSvg(plat.id)}
                        style="width:14px;height:14px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;"
                      />
                      <span>{plat.label}</span>
                    </span>
                    {plat.id === activePlatform.id && <LuCheck style="width:12px;height:12px;" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <span class="cap-counter" style={charCount > maxChars ? "color:#ef4444;" : ""}>
            {charCount.toLocaleString()} / {maxChars.toLocaleString()}
          </span>
        </div>

        <div class="cap-toolbar">
          <button type="button" class="cap-tool-btn" title="Bold" onClick$={() => appendSnippet("**")}>
            <LuBold style="width:12px;height:12px;" />
          </button>
          <button type="button" class="cap-tool-btn" title="Italic" onClick$={() => appendSnippet("*")}>
            <LuItalic style="width:12px;height:12px;" />
          </button>
          <button type="button" class="cap-tool-btn" title="Bullet point" onClick$={() => appendSnippet("\n• ")}>
            <LuList style="width:12px;height:12px;" />
          </button>
          <button type="button" class="cap-tool-btn" title="Numbered item" onClick$={() => appendSnippet("\n1. ")}>
            <LuListOrdered style="width:12px;height:12px;" />
          </button>
          <button type="button" class="cap-tool-btn" title="Arrow" onClick$={() => appendSnippet(" → ")}>
            <LuArrowRight style="width:12px;height:12px;" />
          </button>
          <button type="button" class="cap-tool-btn" title="Line break" onClick$={() => appendSnippet("\n\n")}>
            <LuCornerDownLeft style="width:12px;height:12px;" />
          </button>
          <button type="button" class="cap-tool-btn" title="Insert emoji" onClick$={() => appendSnippet(" 💡")}>
            <LuSmile style="width:12px;height:12px;" />
          </button>
          <button type="button" class="cap-tool-btn" title="Insert hashtag" onClick$={() => appendSnippet(" #")}>
            <LuHash style="width:12px;height:12px;" />
          </button>

          <span class="cap-tool-sep" />

          <button
            type="button"
            class="cap-tool-btn cap-rewrite-btn"
            onClick$={() => {
              rewriteOpen.value = !rewriteOpen.value;
              platformMenuOpen.value = false;
            }}
          >
            <LuSparkles style="width:12px;height:12px;color:var(--accent,#a855f7);" />
            <span>Rewrite</span>
            <LuChevronDown style="width:10px;height:10px;opacity:0.7;" />
          </button>

          {rewriteOpen.value && (
            <div class="cap-rewrite-menu">
              <button
                type="button"
                class="cap-rewrite-item"
                onClick$={() => {
                  rewriteOpen.value = false;
                  props.onRequestAi$(
                    `Write a punchy, high-engagement ${platformName} post caption based on the carousel slides, ending with a thoughtful question and 3 relevant hashtags. Save it into metadata.caption using artifact_edit (preserving other metadata keys).`,
                  );
                }}
              >
                Punchy {platformName} hook
              </button>
              <button
                type="button"
                class="cap-rewrite-item"
                onClick$={() => {
                  rewriteOpen.value = false;
                  props.onRequestAi$(
                    `Rewrite this ${platformName} carousel caption into a short, crisp 4-line post summarizing the core insight from the slides (under ${maxChars} chars) and save it to metadata.caption via artifact_edit.`,
                  );
                }}
              >
                Shorten & tighten
              </button>
              <button
                type="button"
                class="cap-rewrite-item"
                onClick$={() => {
                  rewriteOpen.value = false;
                  props.onRequestAi$(
                    `Rewrite the ${platformName} caption in a storytelling voice that builds curiosity before the swipe, and save it to metadata.caption via artifact_edit.`,
                  );
                }}
              >
                Storytelling tone
              </button>
            </div>
          )}
        </div>

        <div class="cap-editor-box">
          <textarea
            ref={textareaRef}
            class="cap-textarea"
            value={captionVal}
            placeholder="Start typing, or let your writer draft it from your slides."
            onInput$={(e) => {
              props.onUpdateCaption$((e.target as HTMLTextAreaElement).value);
            }}
          />

          {!hasCaption && (
            <div class="cap-empty-cta">
              <button
                type="button"
                class="cap-write-btn"
                onClick$={() =>
                  props.onRequestAi$(
                    `Draft an engaging ${platformName} caption based on all slides of this carousel. Hook readers in the first 2 lines, summarize the key takeaway cleanly, end with a discussion question, include 3 concise hashtags, and save it to metadata.caption via artifact_edit (preserving existing metadata fields).`,
                  )
                }
              >
                <LuSparkles style="width:14px;height:14px;" />
                Write it for me
              </button>
              <span style="font-size:0.72rem;color:var(--text-secondary);">
                from your slides, in your writer's voice — or start typing
              </span>
            </div>
          )}
        </div>

        <div class="cap-ai-pill">
          <input
            type="text"
            class="cap-ai-input"
            value={aiDraft.value}
            placeholder="Ask AI to change the caption..."
            onInput$={(e) => {
              aiDraft.value = (e.target as HTMLInputElement).value;
            }}
            onKeyDown$={(e) => {
              if (e.key === "Enter" && aiDraft.value.trim()) {
                const txt = aiDraft.value.trim();
                aiDraft.value = "";
                props.onRequestAi$(
                  `Update the ${platformName} carousel caption and save it into metadata.caption via artifact_edit according to this request: "${txt}". Current caption:\n${captionVal || "(empty)"}`,
                );
              }
            }}
          />
          <button
            type="button"
            class="cap-ai-send"
            disabled={!aiDraft.value.trim()}
            title="Send caption instruction to AI"
            onClick$={() => {
              const txt = aiDraft.value.trim();
              if (!txt) return;
              aiDraft.value = "";
              props.onRequestAi$(
                `Update the ${platformName} carousel caption and save it into metadata.caption via artifact_edit according to this request: "${txt}". Current caption:\n${captionVal || "(empty)"}`,
              );
            }}
          >
            <LuArrowUp style="width:13px;height:13px;stroke-width:2.5;" />
          </button>
        </div>

        <div class="cap-footer-row">
          <span style="font-size:0.69rem;color:var(--text-secondary);display:inline-flex;align-items:center;gap:0.4rem;min-width:0;">
            <span style="width:16px;height:16px;border-radius:4px;background:var(--surface-3);border:1px solid var(--border);display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">
              <LuSparkles style="width:10px;height:10px;" />
            </span>
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
              Your ghostwriter writes it to match your slides
            </span>
          </span>
          <button
            type="button"
            class="cap-copy-btn"
            onClick$={async () => {
              try {
                await navigator.clipboard.writeText(captionVal);
                copied.value = true;
                setTimeout(() => {
                  copied.value = false;
                }, 1600);
              } catch {
                // ignore clipboard rejection
              }
            }}
          >
            {copied.value ? (
              <>
                <LuCheck style="width:12px;height:12px;color:#10b981;" /> Copied
              </>
            ) : (
              <>
                <LuCopy style="width:12px;height:12px;" /> Copy
              </>
            )}
          </button>
        </div>
      </div>

      <div class="cap-check-card">
        <div class="cap-check-title">
          <LuBadgeCheck style="width:16px;height:16px;color:#10b981;" />
          <span>Ready to post?</span>
        </div>

        <div class="cap-check-row">
          <div class="cap-check-left">
            {slidesOk ? (
              <LuCheckCircle2 style="width:15px;height:15px;color:#10b981;flex-shrink:0;margin-top:2px;" />
            ) : (
              <LuAlertCircle style="width:15px;height:15px;color:#f59e0b;flex-shrink:0;margin-top:2px;" />
            )}
            <span>
              {props.slidesCount} {props.slidesCount === 1 ? "slide" : "slides"} — {platformName} allows up to{" "}
              {activePlatform.slideMax}
            </span>
          </div>
        </div>

        <div class="cap-check-row">
          <div class="cap-check-left">
            <LuCheckCircle2 style="width:15px;height:15px;color:#10b981;flex-shrink:0;margin-top:2px;" />
            <span>{props.aspectRatio || "4:5"} fills the most of the feed</span>
          </div>
        </div>

        <div class="cap-check-row">
          <div class="cap-check-left">
            {hookOk ? (
              <LuCheckCircle2 style="width:15px;height:15px;color:#10b981;flex-shrink:0;margin-top:2px;" />
            ) : (
              <LuAlertCircle style="width:15px;height:15px;color:#f59e0b;flex-shrink:0;margin-top:2px;" />
            )}
            <span>
              First slide: {props.firstSlideWords} words. Hooks of 12 words or fewer stop more people.
            </span>
          </div>
          {!hookOk && (
            <button
              type="button"
              class="cap-action-chip"
              onClick$={() =>
                props.onRequestAi$(
                  "Shorten the Slide 1 cover hook so it is 12 words or fewer while keeping the promise sharp and compelling.",
                )
              }
            >
              Shorten it
            </button>
          )}
        </div>

        <div class="cap-check-row">
          <div class="cap-check-left">
            <LuCheckCircle2 style="width:15px;height:15px;color:#10b981;flex-shrink:0;margin-top:2px;" />
            <span>Text is readable on a phone</span>
          </div>
        </div>

        <div class="cap-check-row">
          <div class="cap-check-left">
            {hasCaption ? (
              <LuCheckCircle2 style="width:15px;height:15px;color:#10b981;flex-shrink:0;margin-top:2px;" />
            ) : (
              <LuAlertCircle style="width:15px;height:15px;color:#f59e0b;flex-shrink:0;margin-top:2px;" />
            )}
            <span>
              {hasCaption ? "Caption ready for publishing" : "No caption yet: the post needs a few lines of text"}
            </span>
          </div>
        </div>

        <div class="cap-check-row">
          <div class="cap-check-left">
            {endsWithQuestion ? (
              <LuCheckCircle2 style="width:15px;height:15px;color:#10b981;flex-shrink:0;margin-top:2px;" />
            ) : (
              <LuInfo style="width:15px;height:15px;color:var(--text-secondary);flex-shrink:0;margin-top:2px;" />
            )}
            <span>
              {endsWithQuestion ? "Ends with a discussion question" : "Tip: end with a question to get comments"}
            </span>
          </div>
          {!endsWithQuestion && (
            <button
              type="button"
              class="cap-action-chip"
              onClick$={() => {
                if (hasCaption) {
                  props.onUpdateCaption$(`${captionVal.trimEnd()}\n\nWhat's your take on this?`);
                } else {
                  props.onRequestAi$(
                    `Write a concise ${platformName} caption summarizing these slides and ending with an engaging question for comments.`,
                  );
                }
              }}
            >
              Add one
            </button>
          )}
        </div>

        <div class="cap-check-row">
          <div class="cap-check-left">
            {!sigBad ? (
              <LuCheckCircle2 style="width:15px;height:15px;color:#10b981;flex-shrink:0;margin-top:2px;" />
            ) : (
              <LuAlertCircle style="width:15px;height:15px;color:#f59e0b;flex-shrink:0;margin-top:2px;" />
            )}
            <span>
              {sigBad ? 'Your slides still say "Your name".' : `Signature set: ${props.signatureName}`}
            </span>
          </div>
          {sigBad && (
            <button
              type="button"
              class="cap-action-chip"
              onClick$={() => props.onJumpToSignature$?.()}
            >
              Add your name
            </button>
          )}
        </div>
      </div>
    </div>
  );
});
