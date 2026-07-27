// src/components/SlideOver.tsx
//
// WHAT:  Shared slide-in panel component used by forms, detail views, and modals.
//        Slides in from the right edge of the viewport over the main content.
//
// HOW:   Accepts an `open` signal — when true the panel translates into view and
//        a translucent backdrop appears. Clicking the backdrop or the × button
//        calls onClose$() to let the parent set open.value = false.
//        Content is provided via a <Slot /> so any form/body can be dropped in.
//
// FLOW:
//   Parent sets open.value = true → panel slides in from right
//   User submits / cancels → parent sets open.value = false → panel slides out
//
// RULES: No routeLoader$, no server$, no fetch() — pure UI component.

import { component$, Slot, type Signal, $ } from "@builder.io/qwik";
import { LuX } from "@qwikest/icons/lucide";

interface SlideOverProps {
  open: Signal<boolean>;
  title: string;
  subtitle?: string;
  width?: string; // default "480px"
  onClose$?: import("@builder.io/qwik").PropFunction<() => void>;
}

export const SlideOver = component$<SlideOverProps>(({ open, title, subtitle, width = "480px", onClose$ }) => {
  // Backdrop click: if parent provides onClose$, let parent decide whether to close.
  // Parent can inspect state and return early to block accidental close.
  // If no onClose$, close directly (default behavior).
  const handleBackdropClick$ = $(() => {
    if (onClose$) {
      onClose$();
    } else {
      open.value = false;
    }
  });

  // X button: always delegates to onClose$ if provided, else closes directly.
  // Note: NewBillModal's onClose$ blocks close when bill has items —
  // but X button in the header should always close. So X uses a separate path.
  const handleClose$ = $(() => {
    open.value = false;
    if (onClose$) onClose$();
  });

  return (
    <>
      {/* ── Backdrop ────────────────────────────────────────────────────── */}
      <div
        onClick$={handleBackdropClick$}
        style={{
          position: "fixed",
          inset: "0",
          background: "rgba(0,0,0,0.35)",
          zIndex: "400",
          opacity: open.value ? "1" : "0",
          pointerEvents: open.value ? "auto" : "none",
          transition: "opacity 250ms ease",
          backdropFilter: "blur(2px)",
        }}
      />

      {/* ── Panel ───────────────────────────────────────────────────────── */}
      <div
        style={{
          position: "fixed",
          top: "0",

          right: "0",
          bottom: "0",
          width: width,
          maxWidth: "min(75vw, 1280px)",
          background: "var(--surface-2)",
          borderLeft: "1px solid var(--border)",
          boxShadow: "-18px 0 38px rgba(14,14,24,0.18)",
          zIndex: "401",
          display: "flex",
          flexDirection: "column",
          transform: open.value ? "translateX(0)" : "translateX(100%)",
          transition: "transform 280ms cubic-bezier(0.32,0.72,0,1)",
        }}
      >
        {/* ── Header ──────────────────────────────────────────────────────── */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 1.5rem",
            height: "3.5rem",
            borderBottom: "1px solid var(--border)",
            flexShrink: "0",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Slot name="icon" />
            <div style={{ display: "flex", alignItems: "baseline" }}>
              <h2
                style={{
                  margin: "0",
                  fontSize: "1rem",
                  fontWeight: "600",
                  color: "var(--text-primary)",
                  lineHeight: "1",
                }}
              >
                {title}
              </h2>
              {subtitle && (
                <p
                  style={{
                    margin: "0 0 0 0.5rem",
                    fontSize: "0.8125rem",
                    color: "var(--text-secondary)",
                  }}
                >
                  {subtitle}
                </p>
              )}
            </div>
            <Slot name="header-tabs" />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
            <Slot name="header-actions" />
            <button
              onClick$={handleClose$}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "2rem",
                height: "2rem",
                border: "none",
                background: "transparent",
                color: "var(--text-secondary)",
                cursor: "pointer",
                borderRadius: "0.375rem",
                flexShrink: "0",
                transition: "background 150ms ease, color 150ms ease",
              }}
              onMouseOver$={(e) => {
                const el = e.currentTarget as HTMLElement;
                el.style.background = "var(--muted)";
                el.style.color = "var(--text-primary)";
              }}
              onMouseOut$={(e) => {
                const el = e.currentTarget as HTMLElement;
                el.style.background = "transparent";
                el.style.color = "var(--text-secondary)";
              }}
              aria-label="Close panel"
            >
              <LuX style="width:1rem;height:1rem;" />
            </button>
          </div>
        </div>

        {/* ── Body (scrollable) ───────────────────────────────────────────── */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: "1",
            overflowY: "auto",
            padding: "1.5rem",
            minHeight: 0,
          }}
        >
          <Slot />
        </div>

        {/* ── Footer (pinned below scroll area) ───────────────────────────── */}
        <div style={{ flexShrink: 0 }}>
          <Slot name="footer" />
        </div>
      </div>
    </>
  );
});
