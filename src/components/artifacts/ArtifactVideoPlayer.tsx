// src/components/artifacts/ArtifactVideoPlayer.tsx
//
// Phase 3 Video Preview using `@hyperframes/player@0.10.10` with `sandbox-origin="opaque"`.
// Embeds the HyperFrames runtime and `bridge.js` with a per-render CSP nonce matching
// Section 6 (`default-src 'none'; ... connect-src 'none'; script-src 'nonce-{random}'`).

import {
  component$,
  useSignal,
  useVisibleTask$,
  useComputed$,
  untrack,
  type PropFunction,
  noSerialize,
  type NoSerialize,
} from "@builder.io/qwik";
import { buildSandboxedSrcdoc, generatePreviewNonce, parseValidBridgeMessage } from "~/lib/artifacts/sandbox";
import { buildBridgeScript } from "~/lib/artifacts/bridge";
import type { SelectedElementState } from "./ArtifactDesignPanel";

export interface ArtifactVideoPlayerProps {
  html: string;
  css?: string | null;
  js?: string | null;
  title: string;
  selectedHfId: string | null;
  commentMode: boolean;
  seekTime?: number | null;
  seekNonce?: number;
  playing?: boolean;
  onTimeUpdate$?: PropFunction<(t: number, duration: number) => void>;
  onPlayingChange$?: PropFunction<(playing: boolean) => void>;
  onTogglePlay$?: PropFunction<() => void>;
  onBridgeRemoveElement$?: PropFunction<(hfId: string) => void>;
  onSelectElement$?: PropFunction<(sel: SelectedElementState | null) => void>;
  onBridgeText$?: PropFunction<(hfId: string, value: string) => void>;
  onBridgeStyle$?: PropFunction<(hfId: string, styles: Record<string, string | null>) => void>;
  onBridgeComment$?: PropFunction<(hfId: string, comment: string | null) => void>;
  onBridgeUndo$?: PropFunction<() => void>;
  onBridgeRedo$?: PropFunction<() => void>;
}

export const ArtifactVideoPlayer = component$<ArtifactVideoPlayerProps>((props) => {
  const hostRef = useSignal<HTMLDivElement>();
  const playerElRef = useSignal<NoSerialize<any>>(undefined);
  const runtimeScript = useSignal<string>("");
  const playerLoaded = useSignal(false);
  const lastSeekNonce = useSignal(0);

  // Lazy-load @hyperframes/player + runtime script only when video editor mounts
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    await import("@hyperframes/player");
    try {
      const rtMod = await import("@hyperframes/core/runtime-script");
      runtimeScript.value = rtMod.getHyperframeRuntimeScript();
    } catch {
      runtimeScript.value = "";
    }
    playerLoaded.value = true;
  });

  const nonceSrcdoc = useComputed$(() => {
    if (!playerLoaded.value) return "";
    const nonce = generatePreviewNonce();
    const bridge = buildBridgeScript({
      artifactType: "video",
      activeSlideIndex: 0,
      commentMode: untrack(() => props.commentMode),
      selectedHfId: untrack(() => props.selectedHfId),
    });
    const rt = runtimeScript.value;
    const rtBlock = rt
      ? `<script nonce="${nonce}">\n${rt}\n</script>`
      : "";
    return buildSandboxedSrcdoc({
      html: props.html,
      css: props.css,
      js: props.js,
      title: props.title,
      nonce,
      artifactType: "video",
      mode: "present",
      extraBodyHtml: rtBlock,
      bridgeScript: bridge,
    });
  });

  // Mount & update <hyperframes-player sandbox-origin="opaque">
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track, cleanup }) => {
    const ready = track(() => playerLoaded.value);
    const srcdoc = track(() => nonceSrcdoc.value);
    const container = hostRef.value;
    if (!ready || !container || !srcdoc) return;

    let player = playerElRef.value as any;
    if (!player) {
      player = document.createElement("hyperframes-player");
      player.setAttribute("sandbox-origin", "opaque");
      player.setAttribute("controls", "");
      player.disableClickToPlay = true;
      player.style.width = "100%";
      player.style.height = "100%";
      player.style.display = "block";
      container.innerHTML = "";
      container.appendChild(player);
      playerElRef.value = noSerialize(player);

      player.addEventListener("timeupdate", () => {
        props.onTimeUpdate$?.(player.currentTime || 0, player.duration || 0);
      });
      player.addEventListener("ready", () => {
        if (typeof props.seekTime === "number" && props.seekTime > 0) {
          try {
            player.seek(props.seekTime);
          } catch {
            // ignore
          }
        }
        props.onTimeUpdate$?.(player.currentTime || 0, player.duration || 0);
        if (props.playing && player.paused) {
          try {
            player.play();
          } catch {
            // ignore
          }
        }
      });
      player.addEventListener("play", () => {
        props.onPlayingChange$?.(true);
      });
      player.addEventListener("pause", () => {
        props.onPlayingChange$?.(false);
      });
      player.addEventListener("ended", () => {
        props.onPlayingChange$?.(false);
      });
    }
    player.setAttribute("srcdoc", srcdoc);

    const onMessage = (ev: MessageEvent) => {
      const iframeWin = player?.iframeElement?.contentWindow;
      const msg = parseValidBridgeMessage(ev, iframeWin);
      if (!msg) return;
      if (msg.op === "select" && msg.payload) {
        if (!msg.payload.hfId) {
          props.onSelectElement$?.(null);
          return;
        }
        props.onSelectElement$?.({
          hfId: String(msg.payload.hfId || ""),
          tag: String(msg.payload.tag || "div"),
          elementId: msg.payload.elementId ? String(msg.payload.elementId) : "",
          className: msg.payload.className ? String(msg.payload.className) : "",
          sectionTitle: msg.payload.sectionTitle ? String(msg.payload.sectionTitle) : "",
          roleType: msg.payload.roleType || undefined,
          isTextEditable: msg.payload.isTextEditable !== false,
          parentHfId: msg.payload.parentHfId ? String(msg.payload.parentHfId) : "",
          text: String(msg.payload.text || ""),
          comment: String(msg.payload.comment || ""),
          src: String(msg.payload.src || ""),
          alt: msg.payload.alt ? String(msg.payload.alt) : "",
          href: String(msg.payload.href || ""),
          styles: {
            fontSize: String(msg.payload.styles?.fontSize || ""),
            color: String(msg.payload.styles?.color || ""),
            backgroundColor: String(msg.payload.styles?.backgroundColor || ""),
            textAlign: String(msg.payload.styles?.textAlign || ""),
            fontWeight: String(msg.payload.styles?.fontWeight || ""),
            fontStyle: String(msg.payload.styles?.fontStyle || ""),
            textDecoration: String(msg.payload.styles?.textDecoration || ""),
            lineHeight: String(msg.payload.styles?.lineHeight || ""),
            letterSpacing: String(msg.payload.styles?.letterSpacing || ""),
            width: String(msg.payload.styles?.width || ""),
            height: String(msg.payload.styles?.height || ""),
            padding: String(msg.payload.styles?.padding || ""),
            paddingTop: String(msg.payload.styles?.paddingTop || ""),
            paddingRight: String(msg.payload.styles?.paddingRight || ""),
            paddingBottom: String(msg.payload.styles?.paddingBottom || ""),
            paddingLeft: String(msg.payload.styles?.paddingLeft || ""),
            margin: String(msg.payload.styles?.margin || ""),
            marginTop: String(msg.payload.styles?.marginTop || ""),
            marginRight: String(msg.payload.styles?.marginRight || ""),
            marginBottom: String(msg.payload.styles?.marginBottom || ""),
            marginLeft: String(msg.payload.styles?.marginLeft || ""),
            position: String(msg.payload.styles?.position || ""),
            left: String(msg.payload.styles?.left || ""),
            top: String(msg.payload.styles?.top || ""),
            borderRadius: String(msg.payload.styles?.borderRadius || ""),
            borderColor: String(msg.payload.styles?.borderColor || ""),
            borderWidth: String(msg.payload.styles?.borderWidth || ""),
            opacity: String(msg.payload.styles?.opacity || "1"),
          },
        });
      } else if (msg.op === "setText" && msg.payload) {
        props.onBridgeText$?.(String(msg.payload.hfId || ""), String(msg.payload.value || ""));
      } else if (msg.op === "setStyle" && msg.payload) {
        props.onBridgeStyle$?.(String(msg.payload.hfId || ""), msg.payload.styles || {});
      } else if (msg.op === "setComment" && msg.payload) {
        props.onBridgeComment$?.(
          String(msg.payload.hfId || ""),
          msg.payload.comment ? String(msg.payload.comment) : null,
        );
      } else if (msg.op === "undo") {
        props.onBridgeUndo$?.();
      } else if (msg.op === "redo") {
        props.onBridgeRedo$?.();
      } else if (msg.op === "togglePlay") {
        props.onTogglePlay$?.();
      } else if (msg.op === "removeElement" && msg.payload?.hfId) {
        props.onBridgeRemoveElement$?.(String(msg.payload.hfId));
      }
    };

    window.addEventListener("message", onMessage);
    cleanup(() => window.removeEventListener("message", onMessage));
  });

  // Sync external seek / play-pause requests from Timeline
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const sNonce = track(() => props.seekNonce || 0);
    const sTime = props.seekTime;
    const player = playerElRef.value as any;
    if (!player) return;
    if (sNonce > lastSeekNonce.value && typeof sTime === "number") {
      lastSeekNonce.value = sNonce;
      try {
        player.seek(sTime);
      } catch {
        // ignore if not ready yet
      }
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const wantPlay = track(() => props.playing);
    const player = playerElRef.value as any;
    if (!player || wantPlay === undefined) return;
    try {
      if (wantPlay && player.paused) player.play();
      else if (!wantPlay && !player.paused) player.pause();
    } catch {
      // ignore
    }
  });

  return (
    <div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#09090b;position:relative;">
      {!playerLoaded.value && (
        <div style="color:#9ca3af;font-size:0.8rem;">Loading HyperFrames Player…</div>
      )}
      <div ref={hostRef} style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;" />
    </div>
  );
});
