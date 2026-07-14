import { component$, Slot, useSignal, $ } from "@builder.io/qwik";
import type { PropFunction } from "@builder.io/qwik";
import { designSystem } from "~/lib/design-system";
import { LuArrowUp, LuArrowDown, LuTrash2, LuPencil, LuPaintbrush } from "@qwikest/icons/lucide";

const { borderRadius, shadows, transitions } = designSystem;

interface SectionWrapperProps {
  id: string;
  name: string;
  index: number;
  editable?: boolean;
  isFirst?: boolean;
  isLast?: boolean;
  onEdit$?: PropFunction<() => void>;
  onMoveUp$?: PropFunction<() => void>;
  onMoveDown$?: PropFunction<() => void>;
  onDelete$?: PropFunction<() => void>;
  onBgColor$?: PropFunction<(e: MouseEvent, el: HTMLElement) => void>;
}

export const SectionWrapper = component$<SectionWrapperProps>(({ 
  id, name, index, editable = false, isFirst = false, isLast = false, onEdit$, onMoveUp$, onMoveDown$, onDelete$, onBgColor$
}) => {
  const isHovered = useSignal(false);

  if (!editable) {
    return (
      <div id={id} style="position: relative; width: 100%;">
        <Slot />
      </div>
    );
  }

  const iconBtnStyle = {
    background: "var(--surface-1)",
    color: "var(--text-secondary)",
    border: "1px solid var(--border)",
    borderRadius: borderRadius.sm,
    padding: "4px 8px",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: shadows.sm,
    transition: transitions.fast,
  };

  return (
    <div
      id={id}
      data-section-index={index}
      style={{
        position: "relative",
        width: "100%",
        transition: transitions.fast,
        outline: isHovered.value ? "2px dashed var(--accent)" : "2px dashed transparent",
        outlineOffset: "4px",
        borderRadius: borderRadius.md,
      }}
      onMouseEnter$={$(() => (isHovered.value = true))}
      onMouseLeave$={$(() => (isHovered.value = false))}
    >
      {isHovered.value && (
        <div
          style={{
            position: "absolute",
            top: "8px",
            right: "8px",
            zIndex: 50,
            display: "flex",
            gap: "8px",
            alignItems: "center"
          }}
        >
          <span style={{
            background: "var(--surface-1)",
            color: "var(--text-secondary)",
            padding: "4px 8px",
            borderRadius: borderRadius.sm,
            fontSize: "12px",
            border: "1px solid var(--border)",
            boxShadow: shadows.sm,
            fontWeight: 500,
            textTransform: "uppercase",
            letterSpacing: "0.5px"
          }}>
            {name}
          </span>
          <div style={{
            display: "flex",
            alignItems: "stretch",
            background: "var(--surface-2)",
            border: "1px solid var(--border)",
            borderRadius: "0.25rem",
            boxShadow: shadows.sm,
            overflow: "hidden",
            height: "28px"
          }}>
            {onMoveUp$ && !isFirst && (
              <button
                type="button"
                onClick$={onMoveUp$}
                style={{ ...iconBtnStyle, border: "none", borderRadius: 0, boxShadow: "none", background: "transparent", height: "100%" }}
                title="Move Up"
              >
                <LuArrowUp width={14} height={14} />
              </button>
            )}
            {onMoveDown$ && !isLast && (
              <>
                {onMoveUp$ && !isFirst && <div style={{ width: "1px", background: "var(--border)" }} />}
                <button
                  type="button"
                  onClick$={onMoveDown$}
                  style={{ ...iconBtnStyle, border: "none", borderRadius: 0, boxShadow: "none", background: "transparent", height: "100%" }}
                  title="Move Down"
                >
                  <LuArrowDown width={14} height={14} />
                </button>
              </>
            )}
            {((onMoveUp$ && !isFirst) || (onMoveDown$ && !isLast)) && (
              <div style={{ width: "1px", background: "var(--border)" }} />
            )}
            {onBgColor$ && (
              <>
                <button
                  type="button"
                  onClick$={onBgColor$}
                  style={{ ...iconBtnStyle, border: "none", borderRadius: 0, boxShadow: "none", background: "transparent", height: "100%", color: "var(--text-primary)" }}
                  title="Edit Background Color"
                >
                  <LuPaintbrush width={14} height={14} />
                </button>
                <div style={{ width: "1px", background: "var(--border)" }} />
              </>
            )}
            <button
              type="button"
              onClick$={onEdit$}
              style={{ ...iconBtnStyle, border: "none", borderRadius: 0, boxShadow: "none", background: "transparent", height: "100%", color: "var(--text-primary)" }}
              title="Edit Section Details"
            >
              <LuPencil width={14} height={14} />
            </button>
            {onDelete$ && (
              <>
                <div style={{ width: "1px", background: "var(--border)" }} />
                <button
                  type="button"
                  onClick$={onDelete$}
                  style={{ ...iconBtnStyle, color: "var(--error)", border: "none", borderRadius: 0, boxShadow: "none", background: "transparent", height: "100%" }}
                  title="Delete Section"
                >
                  <LuTrash2 width={14} height={14} />
                </button>
              </>
            )}
          </div>
        </div>
      )}
      <Slot />
    </div>
  );
});
