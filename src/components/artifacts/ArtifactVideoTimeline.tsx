// src/components/artifacts/ArtifactVideoTimeline.tsx
//
// Phase 3 Video Timeline (desktop editor bottom strip):
// - Play/pause & scrubber bar
// - Track lanes ordered by `data-track-index`
// - Drag clips to adjust `data-start`, trim right edge for `data-duration`, reorder tracks (`setTiming`)
// - Add text / image / video / audio clip buttons (`addElement`)

import { component$, useSignal, $, type PropFunction, useStylesScoped$ } from "@builder.io/qwik";
import {
  LuPlay,
  LuPause,
  LuPlus,
  LuMinus,
  LuArrowUp,
  LuArrowDown,
  LuType,
  LuImage,
  LuVideo,
  LuMusic,
  LuEye,
  LuEyeOff,
  LuMaximize2,
  LuMinimize2,
} from "@qwikest/icons/lucide";

export interface TimelineClip {
  hfId: string;
  label: string;
  tag: string;
  start: number;
  duration: number;
  trackIndex: number;
  hidden?: boolean;
}

export interface ArtifactVideoTimelineProps {
  clips: TimelineClip[];
  totalDuration: number;
  currentTime: number;
  playing: boolean;
  selectedHfId: string | null;
  onTogglePlay$: PropFunction<() => void>;
  onSeek$: PropFunction<(t: number) => void>;
  onSelectClip$: PropFunction<(hfId: string | null) => void>;
  onSetTiming$: PropFunction<(hfId: string, start: number, duration: number, trackIndex: number) => void>;
  onMoveTrack$: PropFunction<(fromTrack: number, toTrack: number) => void>;
  onToggleTrackHidden$: PropFunction<(trackIndex: number, hidden: boolean) => void>;
  onAddClip$: PropFunction<(kind: "text" | "image" | "video" | "audio") => void>;
  zoom?: number;
  onZoomChange$?: PropFunction<(zoom: number) => void>;
  expanded?: boolean;
  canExpand?: boolean;
  onToggleExpand$?: PropFunction<() => void>;
}

const STYLES = `
  .tl-wrap {
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    background: var(--surface-2);
    display: flex;
    flex-direction: column;
    height: 190px;
    flex-shrink: 0;
    user-select: none;
    min-width: 0;
    overflow: hidden;
  }
  .tl-bar {
    height: 36px;
    padding: 0 0.75rem;
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6rem;
    font-size: 0.75rem;
    flex-shrink: 0;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .tl-bar > div {
    flex-shrink: 0;
  }
  .tl-bar::-webkit-scrollbar {
    display: none;
  }
  .tl-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    height: 24px;
    padding: 0 0.5rem;
    border-radius: 0.35rem;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-primary);
    font-size: 0.7rem;
    font-weight: 600;
    cursor: pointer;
    flex-shrink: 0;
  }
  .tl-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
  .tl-btn.is-active {
    background: rgba(99, 102, 241, 0.16);
    border-color: #6366f1;
    color: #818cf8;
  }
  .tl-zoom-group {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding-left: 0.25rem;
    border-left: 1px solid var(--border);
  }
  .tl-zoom-btn {
    padding: 0 0.35rem;
    min-width: 24px;
    justify-content: center;
  }
  .tl-scroll {
    flex: 1;
    min-height: 0;
    overflow: auto;
    -webkit-overflow-scrolling: touch;
  }
  .tl-inner {
    display: flex;
    flex-direction: column;
    min-width: 260px;
    box-sizing: border-box;
  }
  .tl-ruler-row {
    position: sticky;
    top: 0;
    z-index: 8;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    height: 20px;
    padding: 0 0.75rem 0 0;
    border-bottom: 1px solid var(--border);
    background: var(--surface-2);
    flex-shrink: 0;
  }
  .tl-ruler-spacer {
    position: sticky;
    left: 0;
    z-index: 9;
    width: 110px;
    padding-left: 0.75rem;
    box-sizing: border-box;
    flex-shrink: 0;
    height: 100%;
    display: flex;
    align-items: center;
    background: var(--surface-2);
    font-size: 0.64rem;
    color: var(--text-secondary);
  }
  .tl-ruler-track {
    flex: 1;
    min-width: 0;
    height: 100%;
    position: relative;
    cursor: pointer;
    touch-action: none;
  }
  .tl-ruler-tick {
    position: absolute;
    top: 3px;
    font-size: 0.6rem;
    font-family: monospace;
    color: var(--text-secondary);
    transform: translateX(-50%);
    pointer-events: none;
  }
  .tl-playhead-cap {
    position: absolute;
    top: 2px;
    bottom: 0;
    width: 2px;
    background: #ef4444;
    transform: translateX(-1px);
    pointer-events: none;
    z-index: 6;
  }
  .tl-playhead-cap::before {
    content: "";
    position: absolute;
    top: -1px;
    left: -4px;
    width: 10px;
    height: 7px;
    background: #ef4444;
    clip-path: polygon(0 0, 100% 0, 50% 100%);
  }
  .tl-lanes {
    padding: 0.45rem 0.75rem 0.45rem 0;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }
  .tl-track {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    height: 32px;
  }
  .tl-track-meta {
    position: sticky;
    left: 0;
    z-index: 6;
    width: 110px;
    padding-left: 0.75rem;
    box-sizing: border-box;
    height: 100%;
    background: var(--surface-2);
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.68rem;
    color: var(--text-secondary);
  }
  .tl-eye-btn {
    background: transparent;
    border: none;
    color: var(--text-secondary);
    cursor: pointer;
    padding: 1px;
    display: inline-flex;
    align-items: center;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.14s ease, color 0.14s ease;
  }
  .tl-track:hover .tl-eye-btn,
  .tl-eye-btn.is-hidden {
    opacity: 1;
    pointer-events: auto;
  }
  .tl-eye-btn.is-hidden {
    color: #f59e0b;
  }
  .tl-track.is-track-hidden .tl-clip {
    opacity: 0.36;
    border-style: dashed;
  }
  .tl-lane-bg {
    flex: 1;
    height: 28px;
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: 0.35rem;
    position: relative;
    overflow: hidden;
    touch-action: none;
  }
  .tl-clip {
    position: absolute;
    top: 2px;
    bottom: 2px;
    border-radius: 0.28rem;
    background: rgba(99, 102, 241, 0.22);
    border: 1px solid rgba(99, 102, 241, 0.7);
    color: var(--text-primary);
    font-size: 0.68rem;
    font-weight: 600;
    display: flex;
    align-items: center;
    padding: 0 0.45rem;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    cursor: grab;
    box-sizing: border-box;
    touch-action: none;
  }
  .tl-clip.is-selected {
    background: rgba(99, 102, 241, 0.4);
    border-color: #818cf8;
  }
  .tl-clip.is-dragging {
    opacity: 0.85;
    box-shadow: 0 0 0 2px #a5b4fc;
    z-index: 6;
    cursor: grabbing;
  }
  .tl-trim {
    position: absolute;
    right: 0;
    top: 0;
    bottom: 0;
    width: 7px;
    background: rgba(129, 140, 248, 0.65);
    cursor: ew-resize;
  }
  .tl-playhead {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2px;
    background: #ef4444;
    pointer-events: none;
    z-index: 5;
  }
  @media (max-width: 768px) {
    .tl-wrap {
      display: flex;
      height: 152px;
      border: 1px solid var(--border);
      border-radius: 0.6rem;
    }
    .tl-bar {
      padding: 0 0.5rem;
      gap: 0.45rem;
      overflow-x: auto;
      flex-wrap: nowrap;
      scrollbar-width: none;
    }
    .tl-bar > div {
      flex-shrink: 0;
    }
    .tl-bar input[type="range"] {
      width: 92px !important;
    }
    .tl-clip-label,
    .tl-track-label,
    .tl-desktop-only {
      display: none;
    }
    .tl-bar .tl-btn {
      padding: 0 0.38rem;
    }
    .tl-ruler-row,
    .tl-lanes {
      padding-right: 0.5rem;
    }
    .tl-ruler-spacer,
    .tl-track-meta {
      position: static;
      width: 54px;
      padding-left: 0.45rem;
      font-size: 0.62rem;
    }
    .tl-eye-btn {
      opacity: 0.85;
      pointer-events: auto;
    }
  }
`;

function resolveTrackAtY(clientY: number, fallback: number): number {
  const rows = document.querySelectorAll<HTMLElement>("[data-track-lane]");
  let maxTrack = fallback;
  let lastBottom = -Infinity;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i].getBoundingClientRect();
    const parsed = parseInt(rows[i].dataset.trackLane || "", 10);
    if (Number.isFinite(parsed)) {
      if (parsed > maxTrack) maxTrack = parsed;
      if (r.bottom > lastBottom) lastBottom = r.bottom;
    }
    if (clientY >= r.top && clientY <= r.bottom && Number.isFinite(parsed)) {
      return parsed;
    }
  }
  if (rows.length > 0 && clientY > lastBottom + 4) {
    return maxTrack + 1;
  }
  return fallback;
}

export const ArtifactVideoTimeline = component$<ArtifactVideoTimelineProps>((props) => {
  useStylesScoped$(STYLES);
  const draggingId = useSignal<string | null>(null);
  const timelineZoom = useSignal(1);
  const effectiveZoom = typeof props.zoom === "number" ? props.zoom : timelineZoom.value;
  const setTimelineZoom = $((next: number) => {
    const clamped = Math.min(4, Math.max(0.5, Math.round(next * 100) / 100));
    timelineZoom.value = clamped;
    props.onZoomChange$?.(clamped);
  });
  const dragPreview = useSignal<{
    hfId: string;
    start: number;
    duration: number;
    trackIndex: number;
  } | null>(null);

  const dur = Math.max(2, props.totalDuration || 2);
  const trackNums = Array.from(
    new Set(
      props.clips
        .map((c) => c.trackIndex)
        .concat(dragPreview.value ? [dragPreview.value.trackIndex] : [])
        .concat([0, 1]),
    ),
  ).sort((a, b) => a - b);

  const handleClipDrag = $(
    (
      startX: number,
      laneWidth: number,
      clip: TimelineClip,
      mode: "move" | "trim",
    ) => {
      props.onSelectClip$(clip.hfId);
      const safeWidth = Math.max(120, laneWidth);
      const origStart = clip.start;
      const origDur = clip.duration;
      const origTrack = clip.trackIndex;
      draggingId.value = clip.hfId;
      dragPreview.value = { hfId: clip.hfId, start: origStart, duration: origDur, trackIndex: origTrack };

      const computeNext = (clientX: number, clientY: number) => {
        const dxSec = ((clientX - startX) / safeWidth) * dur;
        if (mode === "move") {
          const nextStart = Math.max(0, Math.round((origStart + dxSec) * 10) / 10);
          const nextTrack = resolveTrackAtY(clientY, origTrack);
          return { start: nextStart, duration: origDur, trackIndex: nextTrack };
        }
        const nextDur = Math.max(0.2, Math.round((origDur + dxSec) * 10) / 10);
        return { start: origStart, duration: nextDur, trackIndex: origTrack };
      };

      const onMove = (me: MouseEvent) => {
        const next = computeNext(me.clientX, me.clientY);
        dragPreview.value = { hfId: clip.hfId, ...next };
      };
      const onTouchMove = (te: TouchEvent) => {
        const pt = te.touches[0];
        if (!pt) return;
        const next = computeNext(pt.clientX, pt.clientY);
        dragPreview.value = { hfId: clip.hfId, ...next };
      };

      const finish = (endX: number, endY: number) => {
        window.removeEventListener("mousemove", onMove, true);
        window.removeEventListener("mouseup", onUp, true);
        window.removeEventListener("touchmove", onTouchMove, true);
        window.removeEventListener("touchend", onTouchEnd, true);
        window.removeEventListener("touchcancel", onTouchEnd, true);
        const next = computeNext(endX, endY);
        draggingId.value = null;
        dragPreview.value = null;
        if (
          next.start !== origStart ||
          next.duration !== origDur ||
          next.trackIndex !== origTrack
        ) {
          props.onSetTiming$(clip.hfId, next.start, next.duration, next.trackIndex);
        }
      };

      const onUp = (ue: MouseEvent) => finish(ue.clientX, ue.clientY);
      const onTouchEnd = (te: TouchEvent) => {
        const pt = te.changedTouches[0];
        finish(pt ? pt.clientX : startX, pt ? pt.clientY : 0);
      };
      window.addEventListener("mousemove", onMove, true);
      window.addEventListener("mouseup", onUp, true);
      window.addEventListener("touchmove", onTouchMove, { capture: true, passive: true });
      window.addEventListener("touchend", onTouchEnd, true);
      window.addEventListener("touchcancel", onTouchEnd, true);
    },
  );

  const handleRulerOrLaneScrub = $((startX: number, rectLeft: number, rectWidth: number) => {
    const safeW = Math.max(1, rectWidth);
    const seekAt = (clientX: number) => {
      const frac = Math.max(0, Math.min(1, (clientX - rectLeft) / safeW));
      props.onSeek$(Math.round(frac * dur * 20) / 20);
    };
    seekAt(startX);
    const onMove = (me: MouseEvent) => {
      seekAt(me.clientX);
    };
    const onTouchMove = (te: TouchEvent) => {
      const pt = te.touches[0];
      if (pt) seekAt(pt.clientX);
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove, true);
      window.removeEventListener("mouseup", onUp, true);
      window.removeEventListener("touchmove", onTouchMove, true);
      window.removeEventListener("touchend", onUp, true);
      window.removeEventListener("touchcancel", onUp, true);
    };
    window.addEventListener("mousemove", onMove, true);
    window.addEventListener("mouseup", onUp, true);
    window.addEventListener("touchmove", onTouchMove, { capture: true, passive: true });
    window.addEventListener("touchend", onUp, true);
    window.addEventListener("touchcancel", onUp, true);
  });

  const rulerStep = dur <= 5 ? 1 : dur <= 12 ? 2 : 5;
  const rulerTicks: number[] = [];
  for (let t = 0; t <= dur + 0.001; t += rulerStep) {
    rulerTicks.push(Math.round(t * 10) / 10);
  }
  const playheadPct = Math.max(0, Math.min(100, (props.currentTime / dur) * 100));

  return (
    <div class="tl-wrap">
      <div class="tl-bar">
        <div style="display:flex;align-items:center;gap:0.5rem;">
          <button type="button" class="tl-btn" onClick$={props.onTogglePlay$}>
            {props.playing ? <LuPause style="width:12px;height:12px;" /> : <LuPlay style="width:12px;height:12px;" />}
            {props.playing ? "Pause" : "Play"}
          </button>
          <input
            type="range"
            min={0}
            max={dur}
            step={0.05}
            value={props.currentTime}
            onInput$={(e) => {
              props.onSeek$(parseFloat((e.target as HTMLInputElement).value) || 0);
            }}
            style="width:160px;"
          />
          <span style="font-family:monospace;font-size:0.7rem;color:var(--text-secondary);">
            {props.currentTime.toFixed(2)}s / {dur.toFixed(2)}s
          </span>
        </div>

        <div style="display:flex;align-items:center;gap:0.35rem;">
          <button
            type="button"
            class="tl-btn"
            title="Add Text clip"
            onClick$={() => props.onAddClip$("text")}
          >
            <LuType style="width:11px;height:11px;" />
            <span class="tl-clip-label">Text</span>
          </button>
          <button
            type="button"
            class="tl-btn"
            title="Add Image clip"
            onClick$={() => props.onAddClip$("image")}
          >
            <LuImage style="width:11px;height:11px;" />
            <span class="tl-clip-label">Image</span>
          </button>
          <button
            type="button"
            class="tl-btn"
            title="Add Video clip"
            onClick$={() => props.onAddClip$("video")}
          >
            <LuVideo style="width:11px;height:11px;" />
            <span class="tl-clip-label">Video</span>
          </button>
          <button
            type="button"
            class="tl-btn"
            title="Add Audio clip"
            onClick$={() => props.onAddClip$("audio")}
          >
            <LuMusic style="width:11px;height:11px;" />
            <span class="tl-clip-label">Audio</span>
          </button>
          <div class="tl-zoom-group">
            <button
              type="button"
              class="tl-btn tl-zoom-btn"
              disabled={effectiveZoom <= 0.5}
              title="Decrease timeline track length"
              onClick$={() => setTimelineZoom(effectiveZoom - 0.25)}
            >
              <LuMinus style="width:11px;height:11px;" />
            </button>
            <button
              type="button"
              class="tl-btn tl-zoom-btn"
              title="Reset timeline track length (100%)"
              onClick$={() => setTimelineZoom(1)}
            >
              <svg
                width="12"
                height="12"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M8 2.5v11" />
                <path d="M1.5 8h4M3.5 5.8 5.5 8l-2 2.2" />
                <path d="M14.5 8h-4M12.5 5.8 10.5 8l2 2.2" />
              </svg>
            </button>
            <button
              type="button"
              class="tl-btn tl-zoom-btn"
              disabled={effectiveZoom >= 4}
              title="Increase timeline track length"
              onClick$={() => setTimelineZoom(effectiveZoom + 0.25)}
            >
              <LuPlus style="width:11px;height:11px;" />
            </button>
            {props.canExpand && props.onToggleExpand$ && (
              <button
                type="button"
                class={`tl-btn tl-zoom-btn tl-desktop-only ${props.expanded ? "is-active" : ""}`}
                title={
                  props.expanded
                    ? "Keep right sidebar full height"
                    : "Expand track timeline full width"
                }
                onClick$={props.onToggleExpand$}
              >
                {props.expanded ? (
                  <LuMinimize2 style="width:11px;height:11px;" />
                ) : (
                  <LuMaximize2 style="width:11px;height:11px;" />
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      <div class="tl-scroll">
        <div class="tl-inner" style={`width:${Math.round(effectiveZoom * 100)}%;`}>
          <div class="tl-ruler-row">
            <div class="tl-ruler-spacer">Time</div>
            <div
              class="tl-ruler-track"
              preventdefault:mousedown
              onMouseDown$={(e, el) => {
                const rect = el.getBoundingClientRect();
                handleRulerOrLaneScrub(e.clientX, rect.left, rect.width);
              }}
              onTouchStart$={(e, el) => {
                const pt = e.touches[0];
                if (!pt) return;
                const rect = el.getBoundingClientRect();
                handleRulerOrLaneScrub(pt.clientX, rect.left, rect.width);
              }}
            >
              {rulerTicks.map((t) => (
                <span
                  key={t}
                  class="tl-ruler-tick"
                  style={`left:${Math.min(98, Math.max(2, (t / dur) * 100))}%;`}
                >
                  {t}s
                </span>
              ))}
              <div class="tl-playhead-cap" style={`left:${playheadPct}%;`} />
            </div>
          </div>

          <div class="tl-lanes">
        {trackNums.map((tIdx, lanePos) => {
          const prev = dragPreview.value;
          const trackClips = props.clips
            .map((c) =>
              prev && prev.hfId === c.hfId
                ? { ...c, start: prev.start, duration: prev.duration, trackIndex: prev.trackIndex }
                : c,
            )
            .filter((c) => c.trackIndex === tIdx);
          const upTrack = lanePos > 0 ? trackNums[lanePos - 1] : null;
          const downTrack = lanePos < trackNums.length - 1 ? trackNums[lanePos + 1] : null;
          const isTrackHidden =
            trackClips.length > 0 && trackClips.every((c) => Boolean(c.hidden));
          return (
            <div
              key={tIdx}
              class={`tl-track ${isTrackHidden ? "is-track-hidden" : ""}`}
              data-track-lane={tIdx}
            >
              <div class="tl-track-meta" title={`Track ${tIdx}`}>
                <span class="tl-track-label">Track {tIdx}</span>
                <span style="display:inline-flex;gap:2px;align-items:center;">
                  {trackClips.length > 0 && (
                    <>
                      <button
                        type="button"
                        class={`tl-eye-btn ${isTrackHidden ? "is-hidden" : ""}`}
                        title={isTrackHidden ? "Show track" : "Hide track"}
                        onClick$={() => props.onToggleTrackHidden$(tIdx, !isTrackHidden)}
                      >
                        {isTrackHidden ? (
                          <LuEyeOff style="width:11px;height:11px;" />
                        ) : (
                          <LuEye style="width:11px;height:11px;" />
                        )}
                      </button>
                      <button
                        type="button"
                        title="Move entire track up"
                        disabled={upTrack === null}
                        style={`background:transparent;border:none;color:var(--text-secondary);cursor:${upTrack === null ? "not-allowed" : "pointer"};opacity:${upTrack === null ? 0.35 : 1};padding:1px;`}
                        onClick$={() => {
                          if (upTrack !== null) props.onMoveTrack$(tIdx, upTrack);
                        }}
                      >
                        <LuArrowUp style="width:11px;height:11px;" />
                      </button>
                      <button
                        type="button"
                        title="Move entire track down"
                        disabled={downTrack === null}
                        style={`background:transparent;border:none;color:var(--text-secondary);cursor:${downTrack === null ? "not-allowed" : "pointer"};opacity:${downTrack === null ? 0.35 : 1};padding:1px;`}
                        onClick$={() => {
                          if (downTrack !== null) props.onMoveTrack$(tIdx, downTrack);
                        }}
                      >
                        <LuArrowDown style="width:11px;height:11px;" />
                      </button>
                    </>
                  )}
                </span>
              </div>
              <div
                class="tl-lane-bg"
                onMouseDown$={(e, el) => {
                  const hitClip = (e.target as HTMLElement | null)?.closest(".tl-clip");
                  if (hitClip) return;
                  props.onSelectClip$(null);
                  const rect = el.getBoundingClientRect();
                  handleRulerOrLaneScrub(e.clientX, rect.left, rect.width);
                }}
                onTouchStart$={(e, el) => {
                  const hitClip = (e.target as HTMLElement | null)?.closest(".tl-clip");
                  const pt = e.touches[0];
                  if (hitClip || !pt) return;
                  props.onSelectClip$(null);
                  const rect = el.getBoundingClientRect();
                  handleRulerOrLaneScrub(pt.clientX, rect.left, rect.width);
                }}
              >
                <div
                  class="tl-playhead"
                  style={`left:${playheadPct}%;`}
                />
                {trackClips.map((c) => {
                  const leftPct = Math.min(98, (c.start / dur) * 100);
                  const widthPct = Math.max(4, Math.min(100 - leftPct, (c.duration / dur) * 100));
                  return (
                    <div
                      key={c.hfId}
                      class={`tl-clip ${props.selectedHfId === c.hfId ? "is-selected" : ""} ${draggingId.value === c.hfId ? "is-dragging" : ""}`}
                      style={`left:${leftPct}%;width:${widthPct}%;`}
                      title={`${c.label} (${c.start}s - ${(c.start + c.duration).toFixed(1)}s)`}
                      preventdefault:mousedown
                      onClick$={(e) => e.stopPropagation()}
                      onMouseDown$={(e, el) => {
                        e.stopPropagation();
                        const lane = el.closest(".tl-lane-bg") as HTMLElement | null;
                        if (!lane) return;
                        handleClipDrag(e.clientX, lane.getBoundingClientRect().width, c, "move");
                      }}
                      onTouchStart$={(e, el) => {
                        e.stopPropagation();
                        const pt = e.touches[0];
                        const lane = el.closest(".tl-lane-bg") as HTMLElement | null;
                        if (!lane || !pt) return;
                        handleClipDrag(pt.clientX, lane.getBoundingClientRect().width, c, "move");
                      }}
                    >
                      <span>{c.label}</span>
                      <div
                        class="tl-trim"
                        title="Drag to trim duration"
                        preventdefault:mousedown
                        onClick$={(e) => e.stopPropagation()}
                        onMouseDown$={(e, el) => {
                          e.stopPropagation();
                          const lane = el.closest(".tl-lane-bg") as HTMLElement | null;
                          if (!lane) return;
                          handleClipDrag(e.clientX, lane.getBoundingClientRect().width, c, "trim");
                        }}
                        onTouchStart$={(e, el) => {
                          e.stopPropagation();
                          const pt = e.touches[0];
                          const lane = el.closest(".tl-lane-bg") as HTMLElement | null;
                          if (!lane || !pt) return;
                          handleClipDrag(pt.clientX, lane.getBoundingClientRect().width, c, "trim");
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
          </div>
        </div>
      </div>
    </div>
  );
});
