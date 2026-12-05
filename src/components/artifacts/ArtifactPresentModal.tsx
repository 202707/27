// src/components/artifacts/ArtifactPresentModal.tsx
//
// Fullscreen Present mode for slides (1920x1080 scaling + keyboard navigation + speaker notes),
// carousels (card-by-card swipe navigation respecting aspect ratio), and reports.
// Always uses `sandbox="allow-scripts"` (never `allow-same-origin`) with strict CSP meta.

import { component$, useSignal, useComputed$, useVisibleTask$, type PropFunction } from "@builder.io/qwik";
import { LuX, LuChevronLeft, LuChevronRight, LuStickyNote } from "@qwikest/icons/lucide";
import { buildSandboxedSrcdoc, generatePreviewNonce } from "~/lib/artifacts/sandbox";
import { CAROUSEL_ASPECT_RATIOS, parseArtifactMetadata } from "~/lib/artifacts/sdk-client";
import type { ArtifactRecord } from "~/lib/types";

export interface ArtifactPresentModalProps {
  artifact: ArtifactRecord;
  initialSlideIndex: number;
  notesList: string[];
  onClose$: PropFunction<() => void>;
}

export const ArtifactPresentModal = component$<ArtifactPresentModalProps>((props) => {
  const slideIdx = useSignal(props.initialSlideIndex);
  const showNotes = useSignal(false);
  const iframeRef = useSignal<HTMLIFrameElement>();

  const isDeck = props.artifact.type === "slides" || props.artifact.type === "carousel";
  const totalSlides = Math.max(1, props.notesList.length);

  const presentSrcdoc = useComputed$(() => {
    const nonce = generatePreviewNonce();
    let slideW = 1920;
    let slideH = 1080;
    if (props.artifact.type === "carousel") {
      const meta = parseArtifactMetadata(props.artifact.metadata);
      const spec = CAROUSEL_ASPECT_RATIOS.find((r) => r.id === meta.aspectRatio) || CAROUSEL_ASPECT_RATIOS[0];
      slideW = spec.width;
      slideH = spec.height;
    }

    const slidesCss = isDeck
      ? `<style>
html, body { margin:0; padding:0; width:100%; height:100%; overflow:hidden; background:#09090b; }
section.slide { width:${slideW}px; height:${slideH}px; position:fixed; left:50%; top:50%; transform-origin:center center; display:none; border-radius:${props.artifact.type === "carousel" ? "18px" : "0"}; overflow:hidden; box-shadow:0 28px 80px rgba(0,0,0,0.65); }
section.slide.bk-present-active { display:flex; }
aside.notes { display:none !important; }
</style>`
      : "";
    const slidesJs = isDeck
      ? `(function(){
  var slides = Array.prototype.slice.call(document.querySelectorAll('section.slide'));
  var idx = ${slideIdx.value};
  function render(){
    var s = Math.min((window.innerWidth - 36) / ${slideW}, (window.innerHeight - 36) / ${slideH});
    slides.forEach(function(el, i){
      el.classList.toggle('bk-present-active', i === idx);
      el.style.transform = 'translate(-50%, -50%) scale(' + s + ')';
    });
  }
  window.addEventListener('resize', render);
  window.addEventListener('message', function(e){
    if (e.data && e.data.op === 'goSlide') {
      idx = Math.max(0, Math.min(slides.length - 1, e.data.index || 0));
      render();
    }
  });
  render();
})();`
      : "";

    return buildSandboxedSrcdoc({
      html: props.artifact.html,
      css: props.artifact.css,
      js: props.artifact.js,
      title: props.artifact.name,
      nonce,
      artifactType: props.artifact.type,
      mode: "present",
      extraHeadHtml: slidesCss,
      bridgeScript: slidesJs,
    });
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track, cleanup }) => {
    const idx = track(() => slideIdx.value);
    iframeRef.value?.contentWindow?.postMessage({ op: "goSlide", index: idx }, "*");

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        props.onClose$();
      } else if (isDeck) {
        if (e.key === "ArrowRight" || e.key === " ") {
          e.preventDefault();
          slideIdx.value = Math.min(totalSlides - 1, slideIdx.value + 1);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          slideIdx.value = Math.max(0, slideIdx.value - 1);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    cleanup(() => window.removeEventListener("keydown", onKey));
  });

  return (
    <div style="position:fixed;inset:0;background:#09090b;z-index:2500;display:flex;flex-direction:column;">
      <div style="height:44px;padding:0 14px;display:flex;align-items:center;justify-content:space-between;background:#111827;border-bottom:1px solid #1f2937;color:#f9fafb;font-size:13px;">
        <span style="font-weight:600;">{props.artifact.name}</span>
        <div style="display:flex;align-items:center;gap:8px;">
          {isDeck && (
            <>
              <button
                type="button"
                style="background:#1f2937;border:1px solid #374151;color:#fff;border-radius:6px;padding:4px 8px;cursor:pointer;display:inline-flex;align-items:center;"
                onClick$={() => {
                  slideIdx.value = Math.max(0, slideIdx.value - 1);
                }}
              >
                <LuChevronLeft style="width:14px;height:14px;" />
              </button>
              <span style="font-variant-numeric:tabular-nums;">
                {slideIdx.value + 1} / {totalSlides}
              </span>
              <button
                type="button"
                style="background:#1f2937;border:1px solid #374151;color:#fff;border-radius:6px;padding:4px 8px;cursor:pointer;display:inline-flex;align-items:center;"
                onClick$={() => {
                  slideIdx.value = Math.min(totalSlides - 1, slideIdx.value + 1);
                }}
              >
                <LuChevronRight style="width:14px;height:14px;" />
              </button>
              <button
                type="button"
                style={`background:${showNotes.value ? "#6366f1" : "#1f2937"};border:1px solid #374151;color:#fff;border-radius:6px;padding:4px 9px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;font-size:12px;`}
                onClick$={() => {
                  showNotes.value = !showNotes.value;
                }}
              >
                <LuStickyNote style="width:13px;height:13px;" /> Notes
              </button>
            </>
          )}
          <button
            type="button"
            style="background:#1f2937;border:1px solid #374151;color:#fff;border-radius:6px;padding:4px 8px;cursor:pointer;display:inline-flex;align-items:center;"
            onClick$={props.onClose$}
          >
            <LuX style="width:14px;height:14px;" />
          </button>
        </div>
      </div>

      <div style="flex:1;min-height:0;display:flex;">
        <iframe
          ref={iframeRef}
          sandbox="allow-scripts"
          srcdoc={presentSrcdoc.value}
          style="flex:1;width:100%;height:100%;border:none;background:#09090b;"
          title={`Present: ${props.artifact.name}`}
        />
        {showNotes.value && isDeck && (
          <div style="width:280px;background:#111827;border-left:1px solid #1f2937;padding:14px;color:#e5e7eb;font-size:13px;line-height:1.5;overflow-y:auto;">
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#9ca3af;margin-bottom:8px;">
              Speaker Notes — Slide {slideIdx.value + 1}
            </div>
            <div style="white-space:pre-wrap;">
              {props.notesList[slideIdx.value] || "No speaker notes for this slide."}
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
