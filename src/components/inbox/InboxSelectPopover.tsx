// src/components/inbox/InboxSelectPopover.tsx
//
// WHAT: Reusable stroke-only custom popover dropdown matching DomainSelector
//       from /dashboard/agents/tools/index.tsx.
//       Height: 2rem, surface-2 card popover, icon/dot support, active checkmark.
//
// HOW:  Pure Qwik SSG. Uses ref + pointerdown/Escape window listeners inside
//       useVisibleTask$ to auto-dismiss cleanly. CSS-only hover states.
//
// RULES: No routeLoader$, no server$. Design tokens throughout.

import {
  component$,
  useSignal,
  useVisibleTask$,
  useStylesScoped$,
  type PropFunction,
  $,
} from "@builder.io/qwik";
import {
  LuChevronDown,
  LuCheck,
  LuInbox,
  LuSend,
  LuFileText,
  LuAlertOctagon,
  LuTrash2,
  LuMail,
  LuMailbox,
  LuGlobe,
  LuBot,
  LuSparkles,
  LuShieldAlert,
  LuSlidersHorizontal,
  LuCheckCircle2,
  LuClock,
  LuPause,
  LuServer,
  LuCornerUpRight,
} from "@qwikest/icons/lucide";

import cfLogoRaw from "~/assets/cloudflare.svg?raw";

const wrapBrandSvg = (svg: string) =>
  svg.replace("<svg ", '<svg style="width:100%;height:100%;display:block;" ');

const CF_SVG = wrapBrandSvg(cfLogoRaw);
const GMAIL_SVG = wrapBrandSvg(
  `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M20 18h-2V9.25L12 13 6 9.25V18H4V6h1.2l6.8 4.25L18.8 6H20v12z" fill="#EA4335"/><path d="M4 6v12h2V9.25L4 6z" fill="#4285F4"/><path d="M20 6v12h-2V9.25L20 6z" fill="#34A853"/><path d="M6 9.25L12 13l6-3.75V6l-6 3.75L6 6v3.25z" fill="#FBBC05"/></svg>`
);
const OUTLOOK_SVG = wrapBrandSvg(
  `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="5" width="18" height="14" rx="2" fill="#0078D4"/><path d="M3 7l9 6 9-6" stroke="#fff" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
);

export type InboxOptionIcon =
  | "inbox"
  | "send"
  | "file"
  | "spam"
  | "trash"
  | "mail"
  | "mailbox"
  | "globe"
  | "bot"
  | "sparkles"
  | "shield"
  | "sliders"
  | "check"
  | "clock"
  | "pause"
  | "server"
  | "alias"
  | "gmail"
  | "outlook"
  | "cloudflare";

export interface InboxSelectOption {
  value: string;
  label: string;
  shortLabel?: string;
  icon?: InboxOptionIcon;
  dotColor?: string;
}

export interface InboxSelectPopoverProps {
  value: string;
  options: InboxSelectOption[];
  onChange$: PropFunction<(value: string) => void>;
  defaultIcon?: InboxOptionIcon;
  align?: "left" | "right";
  fullWidth?: boolean;
  ariaLabel?: string;
  maxWidth?: string;
}

const STYLES = `
  .isp-wrap {
    position: relative;
    display: inline-flex;
    min-width: 0;
  }
  .isp-wrap[data-full="true"] {
    width: 100%;
    display: flex;
  }

  .isp-trigger {
    height: 2rem;
    padding: 0 0.75rem;
    border-radius: 0.375rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    color: var(--text-primary);
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
    font-size: 0.8125rem;
    font-weight: 500;
    cursor: pointer;
    transition: border-color 0.15s ease, background 0.15s ease;
    box-sizing: border-box;
    min-width: 0;
    max-width: 100%;
  }
  .isp-wrap[data-full="true"] .isp-trigger {
    width: 100%;
  }
  .isp-trigger:hover,
  .isp-trigger[data-open="true"] {
    border-color: var(--text-secondary);
    background: var(--field-fill);
  }

  .isp-trigger-left {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-width: 0;
    overflow: hidden;
  }

  .isp-trigger-label {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .isp-chevron {
    width: 0.72rem;
    height: 0.72rem;
    color: var(--text-secondary);
    opacity: 0.7;
    flex-shrink: 0;
    transition: transform 0.15s ease;
  }
  .isp-trigger[data-open="true"] .isp-chevron {
    transform: rotate(180deg);
  }

  .isp-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .isp-popover {
    position: absolute;
    top: calc(100% + 6px);
    min-width: 190px;
    width: max-content;
    max-width: min(290px, 85vw);
    max-height: 280px;
    overflow-y: auto;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.22);
    z-index: 200;
    padding: 0.25rem;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .isp-popover[data-align="left"] { left: 0; }
  .isp-popover[data-align="right"] { right: 0; }

  .isp-option {
    width: 100%;
    text-align: left;
    padding: 0.375rem 0.5rem;
    border-radius: 0.375rem;
    font-size: 0.75rem;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    transition: background 0.15s ease, color 0.15s ease;
    background: transparent;
    color: var(--text-secondary);
    font-weight: 500;
  }
  .isp-option:hover {
    background: var(--field-fill);
    color: var(--text-primary);
  }
  .isp-option[data-selected="true"] {
    background: var(--surface-3);
    font-weight: 600;
    color: var(--text-primary);
  }

  .isp-option-left {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    min-width: 0;
    flex: 1;
  }

  .isp-option-label {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

const OptionIcon = component$<{ name?: InboxOptionIcon; dotColor?: string }>((props) => {
  if (props.dotColor) {
    return <span class="isp-dot" style={{ background: props.dotColor }} />;
  }
  if (props.name === "gmail") {
    return <span style="width:0.85rem;height:0.85rem;flex-shrink:0;display:inline-flex;" dangerouslySetInnerHTML={GMAIL_SVG} />;
  }
  if (props.name === "outlook") {
    return <span style="width:0.85rem;height:0.85rem;flex-shrink:0;display:inline-flex;" dangerouslySetInnerHTML={OUTLOOK_SVG} />;
  }
  if (props.name === "cloudflare") {
    return <span style="width:0.95rem;height:0.75rem;flex-shrink:0;display:inline-flex;" dangerouslySetInnerHTML={CF_SVG} />;
  }
  const style = "width:0.75rem;height:0.75rem;color:var(--text-secondary);flex-shrink:0;";
  switch (props.name) {
    case "inbox":    return <LuInbox style={style} stroke-width="1.5" />;
    case "send":     return <LuSend style={style} stroke-width="1.5" />;
    case "file":     return <LuFileText style={style} stroke-width="1.5" />;
    case "spam":     return <LuAlertOctagon style={style} stroke-width="1.5" />;
    case "trash":    return <LuTrash2 style={style} stroke-width="1.5" />;
    case "mail":     return <LuMail style={style} stroke-width="1.5" />;
    case "mailbox":  return <LuMailbox style={style} stroke-width="1.5" />;
    case "globe":    return <LuGlobe style={style} stroke-width="1.5" />;
    case "bot":      return <LuBot style={style} stroke-width="1.5" />;
    case "sparkles": return <LuSparkles style={style} stroke-width="1.5" />;
    case "shield":   return <LuShieldAlert style={style} stroke-width="1.5" />;
    case "sliders":  return <LuSlidersHorizontal style={style} stroke-width="1.5" />;
    case "check":    return <LuCheckCircle2 style={style} stroke-width="1.5" />;
    case "clock":    return <LuClock style={style} stroke-width="1.5" />;
    case "pause":    return <LuPause style={style} stroke-width="1.5" />;
    case "server":   return <LuServer style={style} stroke-width="1.5" />;
    case "alias":    return <LuCornerUpRight style={style} stroke-width="1.5" />;
    default:         return <LuMailbox style={style} stroke-width="1.5" />;
  }
});

export const InboxSelectPopover = component$<InboxSelectPopoverProps>((props) => {
  useStylesScoped$(STYLES);
  const isOpen = useSignal(false);
  const wrapRef = useSignal<Element>();

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    const onPointerDown = (e: Event) => {
      if (!isOpen.value) return;
      const target = e.target as Node | null;
      if (target && wrapRef.value?.contains(target)) return;
      isOpen.value = false;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") isOpen.value = false;
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    cleanup(() => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    });
  });

  const current =
    props.options.find((o) => o.value === props.value) ||
    props.options[0] ||
    { value: "", label: "Select", icon: props.defaultIcon };

  return (
    <div
      ref={wrapRef}
      class="isp-wrap"
      data-full={props.fullWidth ? "true" : "false"}
      style={props.maxWidth ? { maxWidth: props.maxWidth } : undefined}
    >
      <button
        type="button"
        class="isp-trigger"
        data-open={isOpen.value ? "true" : "false"}
        aria-label={props.ariaLabel}
        aria-expanded={isOpen.value}
        onClick$={$(() => {
          isOpen.value = !isOpen.value;
        })}
      >
        <span class="isp-trigger-left">
          <OptionIcon
            name={current.icon || props.defaultIcon}
            dotColor={current.dotColor}
          />
          <span class="isp-trigger-label">{current.shortLabel || current.label}</span>
        </span>
        <LuChevronDown class="isp-chevron" />
      </button>

      {isOpen.value && (
        <div class="isp-popover" data-align={props.align || "left"}>
          {props.options.map((opt) => {
            const selected = opt.value === props.value;
            return (
              <button
                key={opt.value}
                type="button"
                class="isp-option"
                data-selected={selected ? "true" : "false"}
                onClick$={$(async () => {
                  isOpen.value = false;
                  await props.onChange$(opt.value);
                })}
              >
                <span class="isp-option-left">
                  <OptionIcon
                    name={opt.icon || props.defaultIcon}
                    dotColor={opt.dotColor}
                  />
                  <span class="isp-option-label">{opt.label}</span>
                </span>
                {selected && (
                  <LuCheck style="width:0.75rem;height:0.75rem;color:var(--accent, #6366f1);flex-shrink:0;" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});
