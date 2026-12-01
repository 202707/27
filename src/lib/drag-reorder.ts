// src/lib/drag-reorder.ts
//
// Shared pointer-based table row drag-and-drop reorder helper & styles.
//
// WHAT: Provides smooth pointer-event drag reordering with a floating ghost preview,
//       live drop insertion indicator classes, and cursor/selection locking.
// HOW:  Pure UI helper (no DB or IPC calls). Used by CollectionsTable and ProductTable.

import type { Signal } from "@builder.io/qwik";

export interface PointerDragState {
  draggedId: Signal<string | null>;
  dragOverId: Signal<string | null>;
  dragPos: Signal<{ x: number; y: number } | null>;
}

/**
 * Starts a pointer-based row drag operation on `[data-reorder-id]` rows.
 * Calls `onCommit(fromId, toId)` when released over a different row.
 */
export function beginRowPointerDrag(
  e: PointerEvent,
  rowId: string,
  state: PointerDragState,
  onCommit: (fromId: string, toId: string) => void
): void {
  if (e.pointerType === "mouse" && e.button !== 0) return;
  if (typeof window === "undefined" || typeof document === "undefined") return;

  state.draggedId.value = rowId;
  state.dragOverId.value = rowId;
  state.dragPos.value = { x: e.clientX, y: e.clientY };

  const prevCursor = document.body.style.cursor;
  const prevUserSelect = document.body.style.userSelect;
  document.body.style.cursor = "grabbing";
  document.body.style.userSelect = "none";

  const onPointerMove = (ev: PointerEvent) => {
    state.dragPos.value = { x: ev.clientX, y: ev.clientY };
    const el = document.elementFromPoint(ev.clientX, ev.clientY);
    const row = el?.closest?.("[data-reorder-id]") as HTMLElement | null;
    const hoveredId = row?.getAttribute("data-reorder-id");
    if (hoveredId) {
      state.dragOverId.value = hoveredId;
    }
  };

  const cleanup = (commit: boolean) => {
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerCancel);
    document.body.style.cursor = prevCursor;
    document.body.style.userSelect = prevUserSelect;

    const from = state.draggedId.value;
    const to = state.dragOverId.value;
    state.draggedId.value = null;
    state.dragOverId.value = null;
    state.dragPos.value = null;

    if (commit && from && to && from !== to) {
      onCommit(from, to);
    }
  };

  const onPointerUp = () => cleanup(true);
  const onPointerCancel = () => cleanup(false);

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerCancel);
}

/** Computes drop-target CSS modifier class (`"" | " is-drop-before" | " is-drop-after"`). */
export function getRowDropClass(
  rowId: string,
  allRowIds: string[],
  draggedId: string | null,
  dragOverId: string | null
): string {
  if (!draggedId || dragOverId !== rowId || draggedId === rowId) return "";
  const draggedIdx = allRowIds.indexOf(draggedId);
  const targetIdx = allRowIds.indexOf(rowId);
  if (draggedIdx < 0 || targetIdx < 0) return "";
  return draggedIdx > targetIdx ? " is-drop-before" : " is-drop-after";
}

/** Shared CSS rules for `.drag-handle`, `.is-dragging`, `.is-drop-before`, `.is-drop-after`. */
export const DRAG_REORDER_STYLES = `
  .product-table-row.is-dragging {
    opacity: 0.35;
    background: var(--surface-3);
  }
  .product-table-row.is-drop-before td {
    border-top: 2px solid var(--accent) !important;
    background: color-mix(in srgb, var(--accent) 8%, transparent);
  }
  .product-table-row.is-drop-after td {
    border-bottom: 2px solid var(--accent) !important;
    background: color-mix(in srgb, var(--accent) 8%, transparent);
  }
  .drag-handle {
    cursor: grab;
    color: var(--text-secondary);
    padding: 0.375rem;
    border-radius: 0.375rem;
    display: inline-flex;
    align-items: center;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    transition: background-color 0.15s ease, color 0.15s ease;
  }
  .drag-handle:hover:not(.is-disabled) {
    color: var(--text-primary);
    background: var(--surface-3);
  }
  .drag-handle:active {
    cursor: grabbing;
  }
  .drag-handle.is-disabled {
    cursor: default;
    opacity: 0.35;
  }
`;
