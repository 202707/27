// src/components/agents/OpenInAppMenu.tsx
// Single flat dropdown menu to open the active agent workspace folder
// in Finder, Antigravity, Cursor, Terminal, or copy its path.

import {
  component$,
  useSignal,
  useVisibleTask$,
  $,
  type Signal,
  type PropFunction,
} from "@builder.io/qwik";
import {
  LuCopy,
  LuCheck,
} from "@qwikest/icons/lucide";
import { openPathInApp, getAgentWorkspacePath } from "~/lib/ipc";

// ── Real High-Res App Base64 Icons (macOS native & official brand assets) ──────

export const FINDER_ICON_B64 =
  "data:image/png;base64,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";

export const ANTIGRAVITY_ICON_B64 =
  "data:image/png;base64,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";

export const CursorIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 49 56"
    width="16"
    height="16"
    role="img"
    aria-label="Cursor"
    data-product-mark=""
    aria-hidden="true"
    style="width:16px;height:16px;flex-shrink:0;display:block;"
  >
    <path
      fill="currentColor"
      d="M48.0226 13.2547L25.6601 0.311786C24.942 -0.103929 24.0559 -0.103929 23.3378 0.311786L0.976347 13.2547C0.372691 13.6041 0 14.2503 0 14.9502V41.0498C0 41.7496 0.372691 42.3958 0.976347 42.7453L23.3389 55.6882C24.057 56.1039 24.943 56.1039 25.6611 55.6882L48.0237 42.7453C48.6273 42.3958 49 41.7496 49 41.0498V14.9502C49 14.2503 48.6273 13.6041 48.0237 13.2547H48.0226ZM46.6179 15.9964L25.0302 53.4802C24.8842 53.7328 24.4989 53.6296 24.4989 53.337V28.793C24.4989 28.3026 24.2375 27.849 23.8134 27.6027L2.61094 15.3312C2.35898 15.1849 2.46186 14.7987 2.75372 14.7987H45.9292C46.5423 14.7987 46.9255 15.4649 46.619 15.9974L46.6179 15.9964Z"
    />
  </svg>
);

export const TERMINAL_ICON_B64 =
  "data:image/png;base64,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";

// ── OpenInAppMenu Component ───────────────────────────────────────────────────

export interface OpenInAppMenuProps {
  path: string;
  isOpen: Signal<boolean>;
  onClose$: PropFunction<() => void>;
  placement?: "top" | "submenu-left" | "submenu-right";
  style?: string;
  class?: string;
}

export const OpenInAppMenu = component$<OpenInAppMenuProps>((props) => {
  const isCopied = useSignal(false);
  const errorMessage = useSignal<string | null>(null);

  const resolvePath = $(async (): Promise<string> => {
    if (props.path) return props.path;
    try {
      const p = await getAgentWorkspacePath();
      if (p) return p;
    } catch {
      // ignore
    }
    return "";
  });

  const handleOpen = $(async (appName?: string) => {
    const targetPath = await resolvePath();
    if (!targetPath) return;
    try {
      await openPathInApp(targetPath, appName);
      props.onClose$();
    } catch (err: unknown) {
      const msg = typeof err === "string" ? err : err instanceof Error ? err.message : String(err);
      errorMessage.value = msg;
      setTimeout(() => {
        errorMessage.value = null;
      }, 3500);
    }
  });

  const handleCopyPath = $(async () => {
    const targetPath = await resolvePath();
    if (!targetPath) return;
    try {
      await navigator.clipboard.writeText(targetPath);
      isCopied.value = true;
      setTimeout(() => {
        isCopied.value = false;
        props.onClose$();
      }, 600);
    } catch {
      // ignore
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    if (typeof window === "undefined") return;

    // Pointerdown outside click dismiss
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest("[data-open-in-menu]") && !target.closest("[data-open-in-trigger]")) {
        props.onClose$();
      }
    };

    // Keyboard shortcuts: ⌘O -> Finder, ⌘⇧C -> Copy path, Escape -> close
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        props.onClose$();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "o" && !e.shiftKey) {
        e.preventDefault();
        handleOpen("Finder");
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "c") {
        e.preventDefault();
        handleCopyPath();
      }
    };

    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);

    cleanup(() => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    });
  });

  if (!props.isOpen.value) return null;

  const placementStyle =
    props.placement === "submenu-left"
      ? "position:absolute;right:calc(100% + 4px);bottom:-4px;"
      : props.placement === "submenu-right"
        ? "position:absolute;left:calc(100% + 4px);top:0;"
        : "position:absolute;left:0;bottom:calc(100% + 6px);";

  return (
    <div
      data-open-in-menu="true"
      data-agent-popover="true"
      class={props.class}
      style={`${placementStyle}width:190px;background:var(--surface-2);border:1px solid var(--border);border-radius:0.5rem;box-shadow:0 12px 32px rgba(0,0,0,0.35);z-index:130;padding:0.3125rem;display:flex;flex-direction:column;gap:2px;font-family:inherit;${props.style || ""}`}
    >
      {/* Optional temporary error banner */}
      {errorMessage.value && (
        <div style="padding:0.375rem 0.5rem;margin-bottom:2px;background:rgba(239,68,68,0.15);border:1px solid rgba(239,68,68,0.3);border-radius:0.375rem;font-size:0.6875rem;color:#f87171;line-height:1.3;">
          {errorMessage.value}
        </div>
      )}

      {/* 1. Finder */}
      <button
        type="button"
        onClick$={$(() => handleOpen("Finder"))}
        style="height:28px;padding:0 0.5rem;display:flex;align-items:center;justify-content:space-between;border-radius:0.375rem;border:none;background:transparent;color:var(--text-primary);font-size:0.75rem;font-weight:500;cursor:pointer;user-select:none;transition:background 0.12s ease;"
        onMouseOver$={(e, el) => { el.style.background = "var(--surface-3)"; }}
        onMouseOut$={(e, el) => { el.style.background = "transparent"; }}
      >
        <div style="display:flex;align-items:center;gap:0.5rem;">
          <img
            src={FINDER_ICON_B64}
            alt="Finder"
            width={16}
            height={16}
            style="width:16px;height:16px;border-radius:3px;flex-shrink:0;object-fit:contain;display:block;"
          />
          <span>Finder</span>
        </div>
        <span style="font-size:0.6875rem;color:var(--text-tertiary);letter-spacing:0.04em;font-family:monospace;">
          ⌘O
        </span>
      </button>

      {/* 2. Antigravity */}
      <button
        type="button"
        onClick$={$(() => handleOpen("Antigravity"))}
        style="height:28px;padding:0 0.5rem;display:flex;align-items:center;gap:0.5rem;border-radius:0.375rem;border:none;background:transparent;color:var(--text-primary);font-size:0.75rem;font-weight:500;cursor:pointer;user-select:none;transition:background 0.12s ease;"
        onMouseOver$={(e, el) => { el.style.background = "var(--surface-3)"; }}
        onMouseOut$={(e, el) => { el.style.background = "transparent"; }}
      >
        <img
          src={ANTIGRAVITY_ICON_B64}
          alt="Antigravity"
          width={16}
          height={16}
          style="width:16px;height:16px;border-radius:3px;flex-shrink:0;object-fit:contain;display:block;"
        />
        <span>Antigravity</span>
      </button>

      {/* 3. Cursor */}
      <button
        type="button"
        onClick$={$(() => handleOpen("Cursor"))}
        style="height:28px;padding:0 0.5rem;display:flex;align-items:center;gap:0.5rem;border-radius:0.375rem;border:none;background:transparent;color:var(--text-primary);font-size:0.75rem;font-weight:500;cursor:pointer;user-select:none;transition:background 0.12s ease;"
        onMouseOver$={(e, el) => { el.style.background = "var(--surface-3)"; }}
        onMouseOut$={(e, el) => { el.style.background = "transparent"; }}
      >
        <CursorIcon />
        <span>Cursor</span>
      </button>

      {/* 4. Terminal */}
      <button
        type="button"
        onClick$={$(() => handleOpen("Terminal"))}
        style="height:28px;padding:0 0.5rem;display:flex;align-items:center;gap:0.5rem;border-radius:0.375rem;border:none;background:transparent;color:var(--text-primary);font-size:0.75rem;font-weight:500;cursor:pointer;user-select:none;transition:background 0.12s ease;"
        onMouseOver$={(e, el) => { el.style.background = "var(--surface-3)"; }}
        onMouseOut$={(e, el) => { el.style.background = "transparent"; }}
      >
        <img
          src={TERMINAL_ICON_B64}
          alt="Terminal"
          width={16}
          height={16}
          style="width:16px;height:16px;border-radius:3px;flex-shrink:0;object-fit:contain;display:block;"
        />
        <span>Terminal</span>
      </button>

      {/* Divider */}
      <div style="height:1px;background:var(--border);margin:3px -0.3125rem;" />

      {/* 5. Copy path */}
      <button
        type="button"
        onClick$={handleCopyPath}
        style="height:28px;padding:0 0.5rem;display:flex;align-items:center;justify-content:space-between;border-radius:0.375rem;border:none;background:transparent;color:var(--text-primary);font-size:0.75rem;font-weight:500;cursor:pointer;user-select:none;transition:background 0.12s ease;"
        onMouseOver$={(e, el) => { el.style.background = "var(--surface-3)"; }}
        onMouseOut$={(e, el) => { el.style.background = "transparent"; }}
      >
        <div style="display:flex;align-items:center;gap:0.5rem;">
          {isCopied.value ? (
            <LuCheck style="width:0.875rem;height:0.875rem;color:var(--success,#10b981);" />
          ) : (
            <LuCopy style="width:0.875rem;height:0.875rem;color:var(--text-secondary);" />
          )}
          <span style={isCopied.value ? "color:var(--success,#10b981);font-weight:600;" : ""}>
            {isCopied.value ? "Copied path!" : "Copy path"}
          </span>
        </div>
        <span style="font-size:0.6875rem;color:var(--text-tertiary);letter-spacing:0.04em;font-family:monospace;">
          ⌘⇧C
        </span>
      </button>
    </div>
  );
});
