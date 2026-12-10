// src/components/inbox/EmailRichEditor.tsx
//
// WHAT: Shared Gmail-style rich email composer body + formatting toolbar + bottom action bar.
//       Used by both ComposeModal and ThreadSlideOver inline reply.
//
// HOW:  Pure Qwik + contentEditable with document.execCommand formatting actions
//       matching the Gmail composer layout:
//       - Spacious scrollable rich editor surface
//       - Floating formatting pill bar (toggleable via Aa button):
//         Font family, Text size, Bold, Italic, Underline, Strikethrough,
//         Text color, Align, Numbered list, Bulleted list, Quote, Clear formatting
//       - Inline link popover (no window.prompt)
//       - Bottom bar: Primary Send (+ optional Save Draft) | Aa toggle | Link | Expand | Discard

import {
  component$,
  useSignal,
  useTask$,
  useStylesScoped$,
  type PropFunction,
  $,
} from "@builder.io/qwik";
import {
  LuBold,
  LuItalic,
  LuUnderline,
  LuStrikethrough,
  LuList,
  LuListOrdered,
  LuAlignLeft,
  LuAlignCenter,
  LuAlignRight,
  LuQuote,
  LuLink,
  LuRemoveFormatting,
  LuTrash2,
  LuMaximize2,
  LuSend,
  LuChevronDown,
  LuType,
  LuPaperclip,
  LuClock,
  LuX,
  LuFile,
} from "@qwikest/icons/lucide";
import { MediaPickerModal, type MediaItem } from "~/components/media/MediaPickerModal";

export interface DraftAttachment {
  id?: string;
  filename: string;
  url: string;
  content_type?: string;
  size_bytes?: number;
}

export interface EmailRichEditorProps {
  placeholder?: string;
  initialHtml?: string;
  initialAttachments?: DraftAttachment[];
  sendLabel?: string;
  compact?: boolean;
  busy?: boolean;
  minHeight?: string;
  maxHeight?: string;
  showExpand?: boolean;
  onSubmit$: PropFunction<(payload: {
    html: string;
    text: string;
    mode: "send" | "draft" | "schedule";
    sendAfter?: number;
    attachments?: DraftAttachment[];
  }) => boolean | void | Promise<boolean | void>>;
  onDiscard$?: PropFunction<() => void>;
  onExpand$?: PropFunction<(payload: { html: string; text: string }) => void>;
}

const STYLES = `
  .editor-shell {
    display: flex;
    flex-direction: column;
    min-height: 0;
    flex: 1;
    gap: 0.5rem;
  }

  .editor-surface {
    flex: 1;
    overflow-y: auto;
    color: var(--text-primary);
    font-size: 0.875rem;
    line-height: 1.55;
    outline: none;
    word-break: break-word;
    cursor: text;
    font-family: inherit;
  }
  .editor-surface:empty::before {
    content: attr(data-placeholder);
    color: var(--text-secondary);
    pointer-events: none;
  }
  .editor-surface blockquote {
    border-left: 2px solid var(--border);
    margin: 0.4rem 0;
    padding-left: 0.75rem;
    color: var(--text-secondary);
  }
  .editor-surface a {
    color: var(--accent-hover, #0A7BC7);
    text-decoration: underline;
  }

  .format-pill {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.125rem;
    padding: 0.25rem 0.5rem;
    border-radius: 0.5rem;
    background: var(--field-fill);
    border: 1px solid var(--border);
    flex-shrink: 0;
  }

  .fmt-select {
    height: 1.625rem;
    padding: 0 0.35rem;
    border: 1px solid transparent;
    border-radius: 0.25rem;
    background: transparent;
    color: var(--text-primary);
    font-size: 0.75rem;
    font-weight: 500;
    cursor: pointer;
    outline: none;
  }
  .fmt-select:hover { background: var(--surface-1); }

  .fmt-sep {
    width: 1px;
    height: 1rem;
    background: var(--border);
    margin: 0 0.2rem;
    flex-shrink: 0;
  }

  .fmt-btn {
    height: 1.625rem;
    min-width: 1.625rem;
    padding: 0 0.3rem;
    border: none;
    border-radius: 0.25rem;
    background: transparent;
    color: var(--text-secondary);
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 0.75rem;
    font-weight: 600;
    transition: background 120ms ease, color 120ms ease;
  }
  .fmt-btn:hover {
    background: var(--surface-1);
    color: var(--text-primary);
  }
  .fmt-btn[data-active="true"] {
    background: var(--border);
    color: var(--text-primary);
  }

  .link-popover {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    padding: 0.375rem 0.5rem;
    border-radius: 0.375rem;
    background: var(--field-fill);
    border: 1px solid var(--border);
    flex-shrink: 0;
  }
  .link-input {
    flex: 1;
    height: 1.75rem;
    padding: 0 0.5rem;
    border-radius: 0.25rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.75rem;
    outline: none;
  }
  .link-input:focus { border-color: var(--accent); }
  .link-apply-btn {
    height: 1.75rem;
    padding: 0 0.625rem;
    border-radius: 0.25rem;
    border: none;
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    font-size: 0.75rem;
    font-weight: 600;
    cursor: pointer;
  }

  .bottom-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding-top: 0.25rem;
    flex-shrink: 0;
  }

  .bottom-left {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    flex-wrap: wrap;
  }

  .send-group {
    display: inline-flex;
    align-items: center;
    border-radius: 0.375rem;
    overflow: hidden;
    background: var(--button-primary-bg);
    position: relative;
  }
  .send-btn {
    height: 2rem;
    padding: 0 0.875rem;
    border: none;
    background: transparent;
    color: var(--button-primary-text);
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
  }
  .send-btn:hover:not(:disabled) { opacity: 0.9; }
  .send-btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .send-split {
    height: 2rem;
    width: 1.625rem;
    border: none;
    border-left: 1px solid rgba(128, 128, 128, 0.28);
    background: transparent;
    color: var(--button-primary-text);
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .send-split:hover:not(:disabled) { opacity: 0.85; }
  .send-btn:disabled,
  .send-split:disabled {
    opacity: 0.65;
    cursor: not-allowed;
  }

  .aa-btn {
    height: 2rem;
    padding: 0 0.55rem;
    border-radius: 0.375rem;
    border: 1px solid transparent;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background 120ms ease, color 120ms ease;
  }
  .aa-btn:hover { background: var(--field-fill); color: var(--text-primary); }
  .aa-btn[data-active="true"] {
    background: var(--border);
    color: var(--text-primary);
  }

  .icon-tool-btn {
    height: 2rem;
    width: 2rem;
    border-radius: 0.375rem;
    border: none;
    background: transparent;
    color: var(--text-secondary);
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background 120ms ease, color 120ms ease;
  }
  .icon-tool-btn:hover {
    background: var(--field-fill);
    color: var(--text-primary);
  }

  .draft-btn {
    height: 2rem;
    padding: 0 0.625rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--field-fill);
    color: var(--text-secondary);
    font-size: 0.75rem;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
  }
  .draft-btn:hover:not(:disabled) { color: var(--text-primary); border-color: var(--text-secondary); }

  .att-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
    flex-shrink: 0;
  }
  .att-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.2rem 0.5rem;
    border-radius: 0.375rem;
    background: var(--field-fill);
    border: 1px solid var(--border);
    color: var(--text-primary);
    font-size: 0.72rem;
    max-width: 220px;
  }
  .att-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .att-remove {
    background: none;
    border: none;
    color: var(--text-secondary);
    cursor: pointer;
    padding: 0;
    display: inline-flex;
    align-items: center;
  }
  .att-remove:hover { color: var(--error); }

  .schedule-popover {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.375rem;
    padding: 0.45rem 0.625rem;
    border-radius: 0.375rem;
    background: var(--field-fill);
    border: 1px solid var(--border);
    flex-shrink: 0;
  }
  .sched-preset {
    height: 1.75rem;
    padding: 0 0.5rem;
    border-radius: 0.25rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-secondary);
    font-size: 0.72rem;
    cursor: pointer;
  }
  .sched-preset:hover { color: var(--text-primary); border-color: var(--text-secondary); }
  .sched-input {
    height: 1.75rem;
    padding: 0 0.45rem;
    border-radius: 0.25rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.72rem;
    outline: none;
  }
  .sched-confirm {
    height: 1.75rem;
    padding: 0 0.625rem;
    border-radius: 0.25rem;
    border: none;
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    font-size: 0.72rem;
    font-weight: 600;
    cursor: pointer;
  }
`;

function toLocalDateTimeInput(tsSec: number): string {
  const d = new Date(tsSec * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const EmailRichEditor = component$<EmailRichEditorProps>((props) => {
  useStylesScoped$(STYLES);
  const editorRef = useSignal<HTMLDivElement>();
  const showToolbar = useSignal(true);
  const showLinkBox = useSignal(false);
  const linkUrl = useSignal("https://");
  const showDraftChoice = useSignal(false);
  const showScheduleBox = useSignal(false);
  const scheduleValue = useSignal("");
  const showMediaPicker = useSignal(false);
  const attachments = useSignal<DraftAttachment[]>([]);
  const submitting = useSignal(false);
  const submittingMode = useSignal<"send" | "draft" | "schedule" | null>(null);

  // Sync initialHtml & initialAttachments cleanly when opening / editing a draft
  useTask$(({ track }) => {
    const init = track(() => props.initialHtml);
    const initAtts = track(() => props.initialAttachments);
    if (initAtts !== undefined) {
      attachments.value = [...initAtts];
    } else if (init === undefined) {
      attachments.value = [];
    }
    if (typeof window === "undefined") return;
    const el = editorRef.value;
    if (el) {
      const nextHtml = init ?? "";
      if (el.innerHTML !== nextHtml) {
        el.innerHTML = nextHtml;
      }
    }
  });

  const exec$ = $((cmd: string, value?: string) => {
    const el = editorRef.value;
    if (!el) return;
    el.focus();
    try {
      document.execCommand(cmd, false, value);
    } catch {
      // ignore unsupported commands
    }
  });

  const applyLink$ = $(() => {
    const url = linkUrl.value.trim();
    if (url && url !== "https://") {
      exec$("createLink", url);
    }
    showLinkBox.value = false;
    linkUrl.value = "https://";
  });

  const emitSubmit$ = $(async (mode: "send" | "draft" | "schedule", sendAfter?: number) => {
    if (submitting.value || props.busy) return;
    const el = editorRef.value;
    const html = el?.innerHTML?.trim() || "";
    const text = (el?.innerText || "").trim();
    if (mode !== "draft" && !text && !html && attachments.value.length === 0) return;
    submitting.value = true;
    submittingMode.value = mode;
    try {
      const ok = await props.onSubmit$({
        html,
        text,
        mode,
        sendAfter,
        attachments: attachments.value.length > 0 ? [...attachments.value] : undefined,
      });
      if (ok === false) return;
      if (el) el.innerHTML = "";
      attachments.value = [];
      showDraftChoice.value = false;
      showScheduleBox.value = false;
    } catch {
      // Preserve body & attachments on error so the user never loses typed text
    } finally {
      submitting.value = false;
      submittingMode.value = null;
    }
  });

  const handleDiscardClick$ = $(() => {
    if (editorRef.value) editorRef.value.innerHTML = "";
    attachments.value = [];
    showLinkBox.value = false;
    showDraftChoice.value = false;
    showScheduleBox.value = false;
    if (props.onDiscard$) props.onDiscard$();
  });

  const openScheduleBox$ = $(() => {
    const oneHourLater = Math.floor(Date.now() / 1000) + 3600;
    scheduleValue.value = toLocalDateTimeInput(oneHourLater);
    showDraftChoice.value = false;
    showScheduleBox.value = !showScheduleBox.value;
  });

  return (
    <div class="editor-shell">
      <div
        ref={editorRef}
        class="editor-surface selectable"
        contentEditable="true"
        data-placeholder={props.placeholder ?? "Write your message…"}
        style={{
          minHeight: props.minHeight ?? (props.compact ? "72px" : "180px"),
          maxHeight: props.maxHeight ?? "none",
        }}
      />

      {showLinkBox.value && (
        <div class="link-popover">
          <input
            type="url"
            class="link-input"
            placeholder="https://example.com"
            value={linkUrl.value}
            onInput$={(e) => { linkUrl.value = (e.target as HTMLInputElement).value; }}
            onKeyDown$={(e) => { if (e.key === "Enter") { e.preventDefault(); applyLink$(); } }}
          />
          <button type="button" class="link-apply-btn" onClick$={applyLink$}>
            Insert
          </button>
          <button
            type="button"
            class="fmt-btn"
            onClick$={() => { showLinkBox.value = false; }}
            title="Cancel"
          >
            ✕
          </button>
        </div>
      )}

      {attachments.value.length > 0 && (
        <div class="att-strip">
          {attachments.value.map((att, idx) => (
            <span key={`${att.url}-${idx}`} class="att-chip" title={att.filename}>
              <LuFile style="width:0.75rem;height:0.75rem;flex-shrink:0;" />
              <span class="att-name">{att.filename}</span>
              <button
                type="button"
                class="att-remove"
                title="Remove attachment"
                onClick$={() => {
                  attachments.value = attachments.value.filter((_, i) => i !== idx);
                }}
              >
                <LuX style="width:0.7rem;height:0.7rem;" />
              </button>
            </span>
          ))}
        </div>
      )}

      {showScheduleBox.value && (
        <div class="schedule-popover">
          <button
            type="button"
            class="sched-preset"
            onClick$={() => {
              const ts = Math.floor(Date.now() / 1000) + 3600;
              emitSubmit$("schedule", ts);
            }}
          >
            In 1 hour
          </button>
          <button
            type="button"
            class="sched-preset"
            onClick$={() => {
              const d = new Date();
              d.setDate(d.getDate() + 1);
              d.setHours(9, 0, 0, 0);
              emitSubmit$("schedule", Math.floor(d.getTime() / 1000));
            }}
          >
            Tomorrow 9 AM
          </button>
          <input
            type="datetime-local"
            class="sched-input"
            value={scheduleValue.value}
            onInput$={(e) => { scheduleValue.value = (e.target as HTMLInputElement).value; }}
          />
          <button
            type="button"
            class="sched-confirm"
            onClick$={() => {
              const parsed = Math.floor(new Date(scheduleValue.value).getTime() / 1000);
              if (Number.isFinite(parsed) && parsed > Math.floor(Date.now() / 1000) + 30) {
                emitSubmit$("schedule", parsed);
              }
            }}
          >
            Schedule
          </button>
          <button
            type="button"
            class="fmt-btn"
            title="Cancel"
            onClick$={() => { showScheduleBox.value = false; }}
          >
            ✕
          </button>
          <span style="flex-basis:100%;font-size:0.68rem;color:var(--text-tertiary);margin-top:0.15rem;">
            Scheduled sends are dispatched while the BusinessKit app is open.
          </span>
        </div>
      )}

      {showToolbar.value && (
        <div class="format-pill">
          <select
            class="fmt-select"
            aria-label="Font family"
            onChange$={(e) => exec$("fontName", (e.target as HTMLSelectElement).value)}
          >
            <option value="Inter, sans-serif">Sans Serif</option>
            <option value="Georgia, serif">Serif</option>
            <option value="monospace">Monospace</option>
          </select>

          <select
            class="fmt-select"
            aria-label="Font size"
            value="3"
            onChange$={(e) => exec$("fontSize", (e.target as HTMLSelectElement).value)}
          >
            <option value="2">Small</option>
            <option value="3" selected>Normal</option>
            <option value="4">Large</option>
            <option value="5">Huge</option>
          </select>

          <span class="fmt-sep" />

          <button type="button" class="fmt-btn" title="Bold" onClick$={() => exec$("bold")}>
            <LuBold style="width:0.85rem;height:0.85rem;" />
          </button>
          <button type="button" class="fmt-btn" title="Italic" onClick$={() => exec$("italic")}>
            <LuItalic style="width:0.85rem;height:0.85rem;" />
          </button>
          <button type="button" class="fmt-btn" title="Underline" onClick$={() => exec$("underline")}>
            <LuUnderline style="width:0.85rem;height:0.85rem;" />
          </button>
          <button type="button" class="fmt-btn" title="Strikethrough" onClick$={() => exec$("strikeThrough")}>
            <LuStrikethrough style="width:0.85rem;height:0.85rem;" />
          </button>

          <label class="fmt-btn" title="Text color" style="position:relative;overflow:hidden;">
            <LuType style="width:0.85rem;height:0.85rem;" />
            <input
              type="color"
              aria-label="Text color"
              style="position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%;"
              onInput$={(e) => exec$("foreColor", (e.target as HTMLInputElement).value)}
            />
          </label>

          <span class="fmt-sep" />

          <button type="button" class="fmt-btn" title="Align left" onClick$={() => exec$("justifyLeft")}>
            <LuAlignLeft style="width:0.85rem;height:0.85rem;" />
          </button>
          <button type="button" class="fmt-btn" title="Align center" onClick$={() => exec$("justifyCenter")}>
            <LuAlignCenter style="width:0.85rem;height:0.85rem;" />
          </button>
          <button type="button" class="fmt-btn" title="Align right" onClick$={() => exec$("justifyRight")}>
            <LuAlignRight style="width:0.85rem;height:0.85rem;" />
          </button>

          <span class="fmt-sep" />

          <button type="button" class="fmt-btn" title="Numbered list" onClick$={() => exec$("insertOrderedList")}>
            <LuListOrdered style="width:0.85rem;height:0.85rem;" />
          </button>
          <button type="button" class="fmt-btn" title="Bulleted list" onClick$={() => exec$("insertUnorderedList")}>
            <LuList style="width:0.85rem;height:0.85rem;" />
          </button>
          <button type="button" class="fmt-btn" title="Quote" onClick$={() => exec$("formatBlock", "blockquote")}>
            <LuQuote style="width:0.85rem;height:0.85rem;" />
          </button>

          <span class="fmt-sep" />

          <button
            type="button"
            class="fmt-btn"
            title="Clear formatting"
            onClick$={() => exec$("removeFormat")}
          >
            <LuRemoveFormatting style="width:0.85rem;height:0.85rem;" />
          </button>
        </div>
      )}

      <div class="bottom-bar">
        <div class="bottom-left">
          <div class="send-group">
            <button
              type="button"
              class="send-btn"
              disabled={props.busy || submitting.value}
              onClick$={() => emitSubmit$("send")}
            >
              <LuSend style="width:0.8rem;height:0.8rem;" />
              {submitting.value || props.busy
                ? submittingMode.value === "draft"
                  ? "Saving…"
                  : submittingMode.value === "schedule"
                    ? "Scheduling…"
                    : "Sending…"
                : (props.sendLabel ?? "Send")}
            </button>
            <button
              type="button"
              class="send-split"
              title="More send options"
              disabled={props.busy || submitting.value}
              onClick$={() => { showDraftChoice.value = !showDraftChoice.value; }}
            >
              <LuChevronDown style="width:0.75rem;height:0.75rem;" />
            </button>
          </div>

          {showDraftChoice.value && (
            <>
              <button
                type="button"
                class="draft-btn"
                disabled={props.busy || submitting.value}
                onClick$={openScheduleBox$}
              >
                <LuClock style="width:0.75rem;height:0.75rem;" />
                Schedule Send…
              </button>
              <button
                type="button"
                class="draft-btn"
                disabled={props.busy || submitting.value}
                onClick$={() => emitSubmit$("draft")}
              >
                {submitting.value && submittingMode.value === "draft" ? "Saving…" : "Save Draft Only"}
              </button>
            </>
          )}

          <button
            type="button"
            class="aa-btn"
            data-active={showToolbar.value ? "true" : "false"}
            title="Formatting options"
            onClick$={() => { showToolbar.value = !showToolbar.value; }}
          >
            Aa
          </button>

          <button
            type="button"
            class="icon-tool-btn"
            title="Attach file from Media"
            onClick$={() => { showMediaPicker.value = true; }}
          >
            <LuPaperclip style="width:0.9rem;height:0.9rem;" />
          </button>

          <button
            type="button"
            class="icon-tool-btn"
            title="Insert link"
            onClick$={() => { showLinkBox.value = !showLinkBox.value; }}
          >
            <LuLink style="width:0.9rem;height:0.9rem;" />
          </button>

          {props.showExpand && props.onExpand$ && (
            <button
              type="button"
              class="icon-tool-btn"
              title="Pop out full composer"
              onClick$={() => {
                const el = editorRef.value;
                props.onExpand$!({
                  html: el?.innerHTML || "",
                  text: el?.innerText || "",
                });
              }}
            >
              <LuMaximize2 style="width:0.85rem;height:0.85rem;" />
            </button>
          )}
        </div>

        <button
          type="button"
          class="icon-tool-btn"
          title="Discard draft"
          onClick$={handleDiscardClick$}
        >
          <LuTrash2 style="width:0.9rem;height:0.9rem;" />
        </button>
      </div>

      <MediaPickerModal
        open={showMediaPicker}
        filterType="all"
        zIndex={100050}
        onSelected$={(media: MediaItem) => {
          const itemUrl = media.url || media.local_url || "";
          if (!itemUrl) return;
          attachments.value = [
            ...attachments.value,
            {
              id: media.id,
              filename: media.filename || media.name || "attachment",
              url: itemUrl,
              content_type: media.mime_type || "application/octet-stream",
              size_bytes: media.size_bytes || 0,
            },
          ];
        }}
      />
    </div>
  );
});
