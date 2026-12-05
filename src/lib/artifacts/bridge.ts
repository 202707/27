// src/lib/artifacts/bridge.ts
//
// In-iframe editing bridge injected with a per-render CSP nonce into the sandboxed
// canvas iframe (`sandbox="allow-scripts"`, no `allow-same-origin`).
// Handles hit-testing, hover/selection outlines, drag, corner resize, inline text edit,
// comment pins (`data-comment`), 1920x1080 single-slide scaling, and horizontal carousel filmstrip mode.

import type { ArtifactType } from "~/lib/types";

export function buildBridgeScript(opts: {
  artifactType: ArtifactType;
  activeSlideIndex: number;
  zoom?: number;
  slideWidth?: number;
  slideHeight?: number;
  canvasBg?: string;
  commentMode: boolean;
  selectedHfId: string | null;
}): string {
  const initJson = JSON.stringify({
    artifactType: opts.artifactType,
    activeSlideIndex: opts.activeSlideIndex,
    zoom: typeof opts.zoom === "number" ? opts.zoom : 0.44,
    slideWidth: opts.slideWidth || (opts.artifactType === "slides" ? 1920 : 1080),
    slideHeight: opts.slideHeight || (opts.artifactType === "slides" ? 1080 : 1350),
    canvasBg: opts.canvasBg || "#2C2C2C",
    commentMode: opts.commentMode,
    selectedHfId: opts.selectedHfId,
  });

  return `(function(){
  var STATE = ${initJson};
  var selectedEl = null;
  var hoveredEl = null;
  var editingEl = null;
  var editingStartText = null;
  var suppressClick = false;
  var hostRestoredScroll = false;
  var activeSlidesScale = 1;

  var uiRoot = document.createElement('div');
  uiRoot.setAttribute('data-bk-bridge-ui', '1');
  uiRoot.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483640;';
  document.body.appendChild(uiRoot);

  var commentBadgesLayer = document.createElement('div');
  commentBadgesLayer.setAttribute('data-bk-bridge-ui', '1');
  commentBadgesLayer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483635;';
  uiRoot.appendChild(commentBadgesLayer);

  var hoverBox = document.createElement('div');
  hoverBox.style.cssText = 'position:fixed;border:1px dashed rgba(99,102,241,0.75);pointer-events:none;display:none;box-sizing:border-box;';
  uiRoot.appendChild(hoverBox);

  var selBox = document.createElement('div');
  selBox.style.cssText = 'position:fixed;border:2px solid #6366f1;pointer-events:none;display:none;box-sizing:border-box;';
  uiRoot.appendChild(selBox);

  var dragHandle = document.createElement('button');
  dragHandle.type = 'button';
  dragHandle.textContent = 'Move';
  dragHandle.style.cssText = 'position:absolute;top:-22px;left:0;height:20px;padding:0 7px;background:#6366f1;color:#fff;border:none;border-radius:4px 4px 0 0;font:600 11px/20px system-ui,sans-serif;cursor:grab;pointer-events:auto;';
  selBox.appendChild(dragHandle);

  var sectionBox = document.createElement('div');
  sectionBox.style.cssText = 'position:fixed;border:1px dashed rgba(99,102,241,0.45);pointer-events:none;display:none;box-sizing:border-box;';
  uiRoot.appendChild(sectionBox);

  var sectionCtrlBar = document.createElement('div');
  sectionCtrlBar.setAttribute('data-bk-bridge-ui', '1');
  sectionCtrlBar.style.cssText = 'position:fixed;display:none;pointer-events:auto;align-items:center;gap:2px;background:#18181b;color:#f4f4f5;border:1px solid #3f3f46;border-radius:6px;padding:2px;box-shadow:0 4px 14px rgba(0,0,0,0.35);z-index:2147483645;';
  sectionCtrlBar.innerHTML =
    '<button type="button" id="bk-sec-up" title="Move section up" style="display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border:none;border-radius:4px;background:transparent;color:#f4f4f5;cursor:pointer;padding:0;">' +
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg></button>' +
    '<button type="button" id="bk-sec-down" title="Move section down" style="display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border:none;border-radius:4px;background:transparent;color:#f4f4f5;cursor:pointer;padding:0;">' +
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="m19 12-7 7-7-7"/></svg></button>';
  uiRoot.appendChild(sectionCtrlBar);
  var activeReportSec = null;

  var resizeHandle = document.createElement('div');
  resizeHandle.style.cssText = 'position:absolute;right:-5px;bottom:-5px;width:10px;height:10px;background:#fff;border:2px solid #6366f1;border-radius:2px;cursor:nwse-resize;pointer-events:auto;';
  selBox.appendChild(resizeHandle);

  var commentPopover = document.createElement('div');
  commentPopover.style.cssText = 'position:fixed;display:none;pointer-events:auto;background:#111827;color:#f9fafb;border:1px solid #374151;border-radius:8px;padding:8px;width:240px;box-shadow:0 12px 28px rgba(0,0,0,0.45);font-family:system-ui,sans-serif;z-index:2147483647;';
  commentPopover.innerHTML = '<div style="font-size:11px;font-weight:600;margin-bottom:4px;color:#fbbf24;">Note / Comment for AI</div>' +
    '<textarea id="bk-cmt-input" rows="2" placeholder="What should AI change here?" style="width:100%;box-sizing:border-box;background:#1f2937;color:#fff;border:1px solid #4b5563;border-radius:6px;padding:5px;font-size:12px;resize:vertical;"></textarea>' +
    '<div style="display:flex;gap:6px;justify-content:flex-end;margin-top:6px;">' +
    '<button type="button" id="bk-cmt-clear" style="background:transparent;border:1px solid #4b5563;color:#d1d5db;border-radius:5px;padding:3px 8px;font-size:11px;cursor:pointer;">Clear</button>' +
    '<button type="button" id="bk-cmt-save" style="background:#f59e0b;border:none;color:#111827;font-weight:700;border-radius:5px;padding:3px 9px;font-size:11px;cursor:pointer;">Save</button>' +
    '</div>';
  uiRoot.appendChild(commentPopover);

  function post(op, payload) {
    parent.postMessage({ channel: 'bk-artifact-bridge', op: op, payload: payload || {} }, '*');
  }

  function isDarkBg(bg) {
    var m = String(bg || '').match(/^#([0-9a-f]{6})$/i);
    if (!m) return String(bg || '').toLowerCase() !== '#ffffff';
    var r = parseInt(m[1].slice(0, 2), 16);
    var g = parseInt(m[1].slice(2, 4), 16);
    var b = parseInt(m[1].slice(4, 6), 16);
    return (r * 0.299 + g * 0.587 + b * 0.114) < 128;
  }

  function ensureScrollbarCss() {
    if (document.getElementById('bk-scrollbar-css')) return;
    var sbStyle = document.createElement('style');
    sbStyle.id = 'bk-scrollbar-css';
    sbStyle.textContent =
      'html, body { scrollbar-width: thin; scrollbar-color: rgba(128,128,128,0.48) transparent; } ' +
      'html::-webkit-scrollbar, body::-webkit-scrollbar { height: 6px; width: 6px; } ' +
      'html::-webkit-scrollbar-track, body::-webkit-scrollbar-track { background: transparent; } ' +
      'html::-webkit-scrollbar-thumb, body::-webkit-scrollbar-thumb { background: rgba(128,128,128,0.48); border-radius: 999px; } ' +
      'html::-webkit-scrollbar-thumb:hover, body::-webkit-scrollbar-thumb:hover { background: rgba(128,128,128,0.75); }';
    (document.head || document.documentElement).appendChild(sbStyle);
  }

  function ensureReportCanvasCss() {
    if (!document.getElementById('bk-report-canvas-css')) {
      var shells = document.querySelectorAll('body > main, body > article, .report-shell');
      for (var shi = 0; shi < shells.length; shi++) {
        var sh = shells[shi];
        var shCs = window.getComputedStyle(sh);
        var padX = shCs.paddingLeft || '40px';
        var padR = shCs.paddingRight || padX;
        var padT = shCs.paddingTop || '32px';
        var padB = shCs.paddingBottom || padT;
        if (parseFloat(padX) > 0 || parseFloat(padT) > 0) {
          var directSecs = sh.children || [];
          for (var dsi = 0; dsi < directSecs.length; dsi++) {
            var dsec = directSecs[dsi];
            if (String(dsec.tagName || '').toUpperCase() !== 'SECTION') continue;
            var dsCs = window.getComputedStyle(dsec);
            dsec.style.boxSizing = 'border-box';
            if ((parseFloat(dsCs.paddingLeft) || 0) === 0 && parseFloat(padX) > 0) dsec.style.paddingLeft = padX;
            if ((parseFloat(dsCs.paddingRight) || 0) === 0 && parseFloat(padR) > 0) dsec.style.paddingRight = padR;
            if ((parseFloat(dsCs.paddingTop) || 0) === 0 && parseFloat(padT) > 0) dsec.style.paddingTop = Math.min(48, Math.round(parseFloat(padT))) + 'px';
            if ((parseFloat(dsCs.paddingBottom) || 0) === 0 && parseFloat(padB) > 0) dsec.style.paddingBottom = Math.min(48, Math.round(parseFloat(padB))) + 'px';
          }
        }
      }
      var rStyle = document.createElement('style');
      rStyle.id = 'bk-report-canvas-css';
      rStyle.textContent =
        'html { margin: 0 !important; padding: 0 !important; width: 100% !important; height: auto !important; min-height: 100% !important; border-radius: 0 !important; overflow-x: hidden !important; overflow-y: auto !important; } ' +
        'body { margin: 0 !important; padding: 0 0 76px 0 !important; width: 100% !important; height: auto !important; min-height: 100% !important; border-radius: 0 !important; overflow: visible !important; box-sizing: border-box !important; } ' +
        'body > main, body > article, .report-shell { width: 100% !important; max-width: none !important; margin: 0 !important; padding: 0 !important; border: none !important; border-radius: 0 !important; box-shadow: none !important; height: auto !important; min-height: 100% !important; overflow: visible !important; box-sizing: border-box !important; } ' +
        'body > main > section, body > article > section, .report-shell > section, body > section, section.report-section { width: 100% !important; max-width: none !important; border-radius: 0 !important; margin-left: 0 !important; margin-right: 0 !important; box-sizing: border-box !important; } ' +
        'body > section, body > section.report-section { margin-top: 0 !important; margin-bottom: 0 !important; }';
      (document.head || document.documentElement).appendChild(rStyle);
    }
    var zRep = Math.max(0.4, Math.min(1.5, Number(STATE.zoom || 1)));
    var zStyle = document.getElementById('bk-report-zoom-css');
    if (Math.abs(zRep - 1) < 0.01) {
      if (zStyle) zStyle.remove();
    } else {
      if (!zStyle) {
        zStyle = document.createElement('style');
        zStyle.id = 'bk-report-zoom-css';
        (document.head || document.documentElement).appendChild(zStyle);
      }
      zStyle.textContent = 'body > :not([data-bk-bridge-ui]) { zoom: ' + zRep + '; }';
    }
  }

  function layoutSlidesOrCarousel() {
    var slides = Array.prototype.slice.call(document.querySelectorAll('section.slide'));
    var themeBg = STATE.canvasBg || '#2C2C2C';
    var dark = isDarkBg(themeBg);

    if (STATE.artifactType === 'report') {
      ensureScrollbarCss();
      ensureReportCanvasCss();
      return;
    }

    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';

    if (!slides.length) return;

    if (STATE.artifactType === 'slides') {
      var slideW = Number(STATE.slideWidth || 1920);
      var slideH = Number(STATE.slideHeight || 1080);
      document.documentElement.style.height = 'auto';
      document.documentElement.style.minHeight = '100%';
      document.documentElement.style.overflowX = 'hidden';
      document.documentElement.style.overflowY = 'auto';
      document.body.style.margin = '0';
      document.body.style.padding = '12px 16px 76px';
      document.body.style.minHeight = '100%';
      document.body.style.height = 'auto';
      document.body.style.width = '100%';
      document.body.style.boxSizing = 'border-box';
      document.body.style.overflowX = 'hidden';
      document.body.style.overflowY = 'visible';

      ensureScrollbarCss();

      var stack = document.querySelector('[data-bk-slides-stack]');
      if (!stack) {
        stack = document.createElement('div');
        stack.setAttribute('data-bk-slides-stack', '1');
        stack.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:2px;width:100%;margin:0 auto;';
        document.body.appendChild(stack);
      } else {
        stack.style.gap = '2px';
      }

      var active = Math.max(0, Math.min(slides.length - 1, STATE.activeSlideIndex || 0));
      var vw = window.innerWidth || document.documentElement.clientWidth || 960;
      var fitScale = Math.min(1, Math.max(0.2, (vw - 36) / slideW));
      var zMul = Math.max(0.35, Math.min(1.6, Number(STATE.zoom || 1)));
      var scale = Math.max(0.15, Math.min(1.6, fitScale * zMul));
      if (!isFinite(scale) || scale <= 0) scale = 0.45;
      activeSlidesScale = scale;

      slides.forEach(function(s, i){
        var notes = s.querySelector('aside.notes');
        if (notes) notes.style.display = 'none';

        var slot = s.closest && s.closest('[data-bk-slide-slot]');
        if (!slot) {
          slot = document.createElement('div');
          slot.setAttribute('data-bk-slide-slot', '1');
          slot.style.cssText = 'flex:0 0 auto;display:flex;flex-direction:column;position:relative;';
          var stage = document.createElement('div');
          stage.setAttribute('data-bk-slide-stage', '1');
          stage.style.cssText = 'position:relative;overflow:hidden;border-radius:0;box-shadow:none;background:transparent;';
          stack.appendChild(slot);
          slot.appendChild(stage);
          stage.appendChild(s);
        }

        var stg = s.parentElement;
        if (stg) {
          stg.style.width = Math.round(slideW * scale) + 'px';
          stg.style.height = Math.round(slideH * scale) + 'px';
          stg.style.borderRadius = '0';
          stg.style.boxShadow = 'none';
          stg.style.outline = i === active ? '2px solid #6366f1' : 'none';
          stg.style.outlineOffset = '-2px';
        }
        s.style.width = slideW + 'px';
        s.style.height = slideH + 'px';
        s.style.minWidth = slideW + 'px';
        s.style.minHeight = slideH + 'px';
        s.style.maxWidth = 'none';
        s.style.flexShrink = '0';
        s.style.boxSizing = 'border-box';
        s.style.borderRadius = '0';
        s.style.boxShadow = 'none';
        s.style.display = 'flex';
        s.style.position = 'absolute';
        s.style.left = '0';
        s.style.top = '0';
        s.style.margin = '0';
        s.style.transformOrigin = 'top left';
        s.style.transform = 'scale(' + scale + ')';
      });
      return;
    }

    if (STATE.artifactType === 'carousel') {
      document.documentElement.style.height = '100%';
      document.body.style.margin = '0';
      document.body.style.padding = '12px 16px 68px';
      document.body.style.minHeight = '100%';
      document.body.style.width = '100%';
      document.body.style.boxSizing = 'border-box';
      document.body.style.overflowX = 'auto';
      document.body.style.overflowY = 'auto';
      document.body.style.display = 'flex';
      document.body.style.alignItems = 'center';

      ensureScrollbarCss();

      var track = document.querySelector('[data-bk-carousel-track]');
      if (!track) {
        track = document.createElement('div');
        track.setAttribute('data-bk-carousel-track', '1');
        track.style.cssText = 'display:flex;align-items:center;gap:2px;margin:auto;flex-shrink:0;';
        document.body.appendChild(track);
      }

      var z = Math.max(0.2, Math.min(1.1, Number(STATE.zoom || 0.35)));
      var activeIdx = Math.max(0, Math.min(slides.length - 1, STATE.activeSlideIndex || 0));
      var rectW = Number(STATE.slideWidth || 1080);
      var rectH = Number(STATE.slideHeight || 1350);

      slides.forEach(function(s, i){
        var notes = s.querySelector('aside.notes');
        if (notes) notes.style.display = 'none';

        var slot = s.closest && s.closest('[data-bk-carousel-slot]');
        if (!slot) {
          slot = document.createElement('div');
          slot.setAttribute('data-bk-carousel-slot', '1');
          slot.style.cssText = 'flex:0 0 auto;display:flex;flex-direction:column;gap:6px;position:relative;';
          var header = document.createElement('div');
          header.setAttribute('data-bk-slot-header', String(i));
          header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;font:600 11px/1.2 Inter,system-ui,sans-serif;color:' + (dark ? '#a1a1aa' : '#52525b') + ';padding:0 2px;';
          var titleText = s.getAttribute('data-section-title') || ('Slide ' + (i + 1));
          header.textContent = (i + 1) + '  ' + titleText;
          var stage = document.createElement('div');
          stage.setAttribute('data-bk-carousel-stage', '1');
          stage.style.cssText = 'position:relative;overflow:hidden;border-radius:0;box-shadow:none;background:transparent;';
          track.appendChild(slot);
          slot.appendChild(header);
          slot.appendChild(stage);
          stage.appendChild(s);
        }

        var stg = s.parentElement;
        if (stg) {
          stg.style.width = Math.round(rectW * z) + 'px';
          stg.style.height = Math.round(rectH * z) + 'px';
          stg.style.borderRadius = '0';
          stg.style.boxShadow = 'none';
          stg.style.outline = i === activeIdx ? '2px solid #6366f1' : 'none';
          stg.style.outlineOffset = '-2px';
        }
        s.style.width = rectW + 'px';
        s.style.height = rectH + 'px';
        s.style.minWidth = rectW + 'px';
        s.style.minHeight = rectH + 'px';
        s.style.maxWidth = 'none';
        s.style.flexShrink = '0';
        s.style.boxSizing = 'border-box';
        s.style.borderRadius = '0';
        s.style.boxShadow = 'none';
        s.style.display = 'flex';
        s.style.position = 'absolute';
        s.style.left = '0';
        s.style.top = '0';
        s.style.margin = '0';
        s.style.transformOrigin = 'top left';
        s.style.transform = 'scale(' + z + ')';
      });
    }
  }

  function renderCommentBadges() {
    commentBadgesLayer.innerHTML = '';
    var commented = document.querySelectorAll('[data-comment]');
    commented.forEach(function(el){
      var txt = (el.getAttribute('data-comment') || '').trim();
      if (!txt) return;
      var r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      var badge = document.createElement('div');
      badge.textContent = txt.length > 26 ? txt.slice(0, 26) + '...' : txt;
      badge.style.cssText = 'position:fixed;left:' + Math.max(4, r.right - 120) + 'px;top:' + Math.max(4, r.top + 6) + 'px;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:#f59e0b;color:#111827;font:700 10px/16px system-ui,sans-serif;padding:2px 6px;border-radius:999px;box-shadow:0 2px 6px rgba(0,0,0,0.28);pointer-events:none;';
      commentBadgesLayer.appendChild(badge);
    });
  }

  function findTargetEl(node) {
    var cur = node;
    var svgParts = { path: 1, circle: 1, rect: 1, line: 1, polyline: 1, polygon: 1, ellipse: 1, g: 1, use: 1 };
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (cur.getAttribute && cur.getAttribute('data-bk-bridge-ui')) return null;
      if (cur.getAttribute && cur.getAttribute('data-bk-slot-header') !== null) return null;
      if (cur.hasAttribute && cur.hasAttribute('data-composition-id')) return null;
      var tname = String(cur.tagName || '').toLowerCase();
      if (!svgParts[tname] && cur.getAttribute && cur.getAttribute('data-hf-id')) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  function boxPosition(box, el) {
    if (!el || !el.getBoundingClientRect) { box.style.display = 'none'; return; }
    var r = el.getBoundingClientRect();
    if (r.width <= 0 && r.height <= 0) { box.style.display = 'none'; return; }
    box.style.display = 'block';
    box.style.left = r.left + 'px';
    box.style.top = r.top + 'px';
    box.style.width = r.width + 'px';
    box.style.height = r.height + 'px';
  }

  function getSectionContainerFor(el) {
    if (!el || (STATE.artifactType !== 'report' && STATE.artifactType !== 'slides')) return null;
    var sec = String(el.tagName || '').toUpperCase() === 'SECTION' ? el : (el.closest ? el.closest('section') : null);
    if (!sec) return null;
    if (String(sec.tagName || '').toUpperCase() !== 'SECTION') return null;
    return sec;
  }

  function getSiblingSections(sec) {
    if (!sec) return [];
    if (STATE.artifactType === 'slides' || STATE.artifactType === 'carousel') {
      return Array.prototype.slice.call(document.querySelectorAll('section.slide'));
    }
    var parentEl = sec.parentElement;
    var out = [];
    if (parentEl && parentEl.children) {
      for (var si = 0; si < parentEl.children.length; si++) {
        var ch = parentEl.children[si];
        if (String(ch.tagName || '').toUpperCase() === 'SECTION') out.push(ch);
      }
    }
    return out;
  }

  function getSectionDisplayTitle(sec, sibs) {
    var explicit = (sec.getAttribute('data-section-title') || '').trim();
    if (explicit) return explicit;
    var h = sec.querySelector && sec.querySelector('h1, h2, h3');
    var hTxt = h && h.textContent ? h.textContent.trim() : '';
    if (hTxt) return hTxt.length > 28 ? hTxt.slice(0, 28) + '...' : hTxt;
    var idx = sibs ? sibs.indexOf(sec) : -1;
    var prefix = STATE.artifactType === 'report' ? 'Section ' : 'Slide ';
    return prefix + (idx >= 0 ? idx + 1 : 1);
  }

  function refreshBoxes() {
    boxPosition(selBox, selectedEl);
    if (selectedEl) {
      var selRect = selectedEl.getBoundingClientRect ? selectedEl.getBoundingClientRect() : null;
      var selTag = String(selectedEl.tagName || '').toUpperCase();
      if (selTag === 'SECTION') {
        dragHandle.textContent = getSectionDisplayTitle(selectedEl, getSiblingSections(selectedEl));
      } else {
        dragHandle.textContent = 'Move';
      }
      if (selRect && selRect.top < 26) {
        dragHandle.style.top = '6px';
        dragHandle.style.left = '6px';
        dragHandle.style.borderRadius = '4px';
      } else {
        dragHandle.style.top = '-22px';
        dragHandle.style.left = '0';
        dragHandle.style.borderRadius = '4px 4px 0 0';
      }
    }
    if (hoveredEl && hoveredEl !== selectedEl) boxPosition(hoverBox, hoveredEl);
    else hoverBox.style.display = 'none';
    renderCommentBadges();

    var sec = getSectionContainerFor(selectedEl);
    activeReportSec = sec;
    if (sec && sec.getBoundingClientRect) {
      var sr = sec.getBoundingClientRect();
      if (sr.width > 0 && sr.height > 0) {
        if (sec !== selectedEl) boxPosition(sectionBox, sec);
        else sectionBox.style.display = 'none';
        var sibSections = getSiblingSections(sec);
        var sIdx = sibSections.indexOf(sec);
        var upBtn = document.getElementById('bk-sec-up');
        var downBtn = document.getElementById('bk-sec-down');
        if (upBtn) {
          var canUp = sIdx > 0;
          upBtn.disabled = !canUp;
          upBtn.style.opacity = canUp ? '1' : '0.3';
          upBtn.style.cursor = canUp ? 'pointer' : 'not-allowed';
        }
        if (downBtn) {
          var canDown = sIdx !== -1 && sIdx < sibSections.length - 1;
          downBtn.disabled = !canDown;
          downBtn.style.opacity = canDown ? '1' : '0.3';
          downBtn.style.cursor = canDown ? 'pointer' : 'not-allowed';
        }
        var topPos = Math.max(8, Math.min((window.innerHeight || 600) - 36, sr.top + 8));
        var leftPos = Math.max(8, Math.min((window.innerWidth || 800) - 62, sr.right - 62));
        sectionCtrlBar.style.top = topPos + 'px';
        sectionCtrlBar.style.left = leftPos + 'px';
        sectionCtrlBar.style.display = 'inline-flex';
      } else {
        sectionBox.style.display = 'none';
        sectionCtrlBar.style.display = 'none';
      }
    } else {
      sectionBox.style.display = 'none';
      sectionCtrlBar.style.display = 'none';
    }
  }

  var secUpBtn = document.getElementById('bk-sec-up');
  var secDownBtn = document.getElementById('bk-sec-down');
  if (secUpBtn) {
    secUpBtn.addEventListener('click', function(e){
      e.preventDefault();
      e.stopPropagation();
      if (!activeReportSec || secUpBtn.disabled) return;
      var hfId = activeReportSec.getAttribute('data-hf-id');
      if (!hfId) return;
      emitScrollState();
      post('moveSection', { hfId: hfId, direction: 'up' });
    });
  }
  if (secDownBtn) {
    secDownBtn.addEventListener('click', function(e){
      e.preventDefault();
      e.stopPropagation();
      if (!activeReportSec || secDownBtn.disabled) return;
      var hfId = activeReportSec.getAttribute('data-hf-id');
      if (!hfId) return;
      emitScrollState();
      post('moveSection', { hfId: hfId, direction: 'down' });
    });
  }

  var NL = String.fromCharCode(10);
  function extractElementText(el, fromContentEditable) {
    if (!el) return '';
    var target = el;
    if (!fromContentEditable && el.children && el.children.length === 1) {
      var lone = el.firstElementChild;
      var ltag = lone ? String(lone.tagName || '').toUpperCase() : '';
      if (lone && ltag !== 'BR' && ltag !== 'IMG' && ltag !== 'HR' && ltag !== 'SCRIPT' && ltag !== 'STYLE' && ltag !== 'SVG') {
        target = lone;
      }
    }
    var out = '';
    function walk(node, isRoot) {
      if (node.nodeType === 3) {
        out += node.nodeValue || '';
        return;
      }
      if (node.nodeType !== 1) return;
      var tag = String(node.tagName || '').toUpperCase();
      if (tag === 'ASIDE' && node.classList && node.classList.contains('notes')) return;
      if (tag === 'BR') {
        if (fromContentEditable && !isRoot && node.parentNode && node.parentNode.childNodes.length === 1) return;
        out += NL;
        return;
      }
      var isBlock = tag === 'DIV' || tag === 'P' || tag === 'LI' || tag === 'BLOCKQUOTE' || tag === 'H1' || tag === 'H2' || tag === 'H3' || tag === 'H4' || tag === 'H5' || tag === 'H6';
      if (!isRoot && isBlock && out.length > 0 && out[out.length - 1] !== NL) {
        out += NL;
      }
      var ch = node.childNodes || [];
      for (var i = 0; i < ch.length; i++) {
        walk(ch[i], false);
      }
    }
    walk(target, true);
    return out;
  }

  function classifyElement(el) {
    var tag = String(el.tagName || '').toLowerCase();
    if (tag === 'section') return 'section';
    if (tag === 'img' || tag === 'picture') return 'image';
    if (tag === 'a' || tag === 'button') return 'button';
    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4' || tag === 'h5' || tag === 'h6') return 'heading';
    if (tag === 'p' || tag === 'span' || tag === 'li' || tag === 'td' || tag === 'th' || tag === 'blockquote' || tag === 'strong' || tag === 'em' || tag === 'label') return 'text';
    var ch = el.children || [];
    for (var i = 0; i < ch.length; i++) {
      var ct = String(ch[i].tagName || '').toUpperCase();
      if (ct !== 'BR' && ct !== 'ASIDE') return 'box';
    }
    return 'text';
  }

  function isElementTextLeaf(el) {
    var tag = String(el.tagName || '').toLowerCase();
    if (tag === 'img' || tag === 'video' || tag === 'audio' || tag === 'svg' || tag === 'hr' || tag === 'table') return false;
    var ch = el.children || [];
    var nonMeta = [];
    for (var i = 0; i < ch.length; i++) {
      var c = ch[i];
      var ct = String(c.tagName || '').toUpperCase();
      if (ct === 'BR') continue;
      if (ct === 'ASIDE' && c.classList && c.classList.contains('notes')) continue;
      nonMeta.push(c);
    }
    if (nonMeta.length === 0) return true;
    if (nonMeta.length === 1 && (!nonMeta[0].children || nonMeta[0].children.length === 0)) return true;
    return false;
  }

  function emitSelect(el) {
    if (!el) {
      post('select', { hfId: '' });
      return;
    }
    var cs = window.getComputedStyle(el);
    var parentTarget = findTargetEl(el.parentElement);
    var rawCls = typeof el.className === 'string' ? el.className.trim() : '';
    post('select', {
      hfId: el.getAttribute('data-hf-id'),
      tag: (el.tagName || '').toLowerCase(),
      elementId: el.id || '',
      className: rawCls,
      sectionTitle: el.getAttribute('data-section-title') || '',
      roleType: classifyElement(el),
      isTextEditable: isElementTextLeaf(el),
      parentHfId: parentTarget ? (parentTarget.getAttribute('data-hf-id') || '') : '',
      text: extractElementText(el, false),
      comment: el.getAttribute('data-comment') || '',
      src: el.getAttribute('src') || '',
      alt: el.getAttribute('alt') || '',
      href: el.getAttribute('href') || '',
      styles: {
        fontSize: el.style.fontSize || cs.fontSize || '',
        color: el.style.color || cs.color || '',
        backgroundColor: el.style.backgroundColor || cs.backgroundColor || '',
        textAlign: el.style.textAlign || cs.textAlign || '',
        fontWeight: el.style.fontWeight || cs.fontWeight || '',
        fontStyle: el.style.fontStyle || cs.fontStyle || '',
        textDecoration: el.style.textDecorationLine || el.style.textDecoration || cs.textDecorationLine || '',
        lineHeight: el.style.lineHeight || cs.lineHeight || '',
        letterSpacing: el.style.letterSpacing || cs.letterSpacing || '',
        width: el.style.width || '',
        height: el.style.height || '',
        padding: el.style.padding || cs.padding || '',
        paddingTop: el.style.paddingTop || cs.paddingTop || '',
        paddingRight: el.style.paddingRight || cs.paddingRight || '',
        paddingBottom: el.style.paddingBottom || cs.paddingBottom || '',
        paddingLeft: el.style.paddingLeft || cs.paddingLeft || '',
        margin: el.style.margin || cs.margin || '',
        marginTop: el.style.marginTop || cs.marginTop || '',
        marginRight: el.style.marginRight || cs.marginRight || '',
        marginBottom: el.style.marginBottom || cs.marginBottom || '',
        marginLeft: el.style.marginLeft || cs.marginLeft || '',
        position: el.style.position || cs.position || '',
        left: el.style.left || (cs.position !== 'static' && cs.left !== 'auto' ? cs.left : ''),
        top: el.style.top || (cs.position !== 'static' && cs.top !== 'auto' ? cs.top : ''),
        borderRadius: el.style.borderRadius || cs.borderRadius || '',
        borderColor: el.style.borderColor || cs.borderColor || '',
        borderWidth: el.style.borderWidth || cs.borderWidth || '',
        opacity: el.style.opacity || cs.opacity || '1',
      },
    });
  }

  function maybeNotifySlideChange(el) {
    if (STATE.artifactType === 'report') {
      var sec = el && el.closest ? el.closest('section') : null;
      if (!sec) return;
      var sections = Array.prototype.slice.call(document.querySelectorAll('section'));
      var sIdx = sections.indexOf(sec);
      if (sIdx !== -1 && sIdx !== STATE.activeSlideIndex) {
        STATE.activeSlideIndex = sIdx;
        post('slideChange', { index: sIdx });
      }
      return;
    }
    if (STATE.artifactType !== 'carousel' && STATE.artifactType !== 'slides') return;
    var slide = el && el.closest ? el.closest('section.slide') : null;
    if (!slide) return;
    var slides = Array.prototype.slice.call(document.querySelectorAll('section.slide'));
    var idx = slides.indexOf(slide);
    if (idx !== -1 && idx !== STATE.activeSlideIndex) {
      STATE.activeSlideIndex = idx;
      layoutSlidesOrCarousel();
      refreshBoxes();
      post('slideChange', { index: idx });
    }
  }

  function openCommentPopover(el) {
    var r = el.getBoundingClientRect();
    var left = Math.max(8, Math.min(window.innerWidth - 252, r.left));
    var top = Math.max(8, Math.min(window.innerHeight - 130, r.bottom + 8));
    commentPopover.style.left = left + 'px';
    commentPopover.style.top = top + 'px';
    commentPopover.style.display = 'block';
    var ta = document.getElementById('bk-cmt-input');
    if (ta) {
      ta.value = el.getAttribute('data-comment') || '';
      setTimeout(function(){ ta.focus(); }, 10);
    }
  }

  document.addEventListener('mousemove', function(e){
    var t = findTargetEl(e.target);
    if (t !== hoveredEl) {
      hoveredEl = t;
      refreshBoxes();
    }
  }, true);

  function onBridgeClickFocus() {
    try {
      if (document.body && document.body.getAttribute('tabindex') === null) {
        document.body.setAttribute('tabindex', '-1');
        document.body.style.outline = 'none';
      }
      if (!editingEl && document.activeElement !== document.body && (!document.activeElement || document.activeElement.tagName !== 'TEXTAREA')) {
        window.focus();
        if (document.body && document.body.focus) document.body.focus({ preventScroll: true });
      }
    } catch (_) {}
  }

  document.addEventListener('click', function(e){
    if (suppressClick) {
      suppressClick = false;
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (e.target && e.target.closest && e.target.closest('[data-bk-bridge-ui]')) return;
    if (editingEl && (e.target === editingEl || (editingEl.contains && editingEl.contains(e.target)))) return;
    onBridgeClickFocus();
    var t = findTargetEl(e.target);
    if (!t) {
      selectedEl = null;
      commentPopover.style.display = 'none';
      refreshBoxes();
      emitSelect(null);
      return;
    }
    if (t.tagName === 'A' || (t.closest && t.closest('a'))) {
      e.preventDefault();
    }
    selectedEl = t;
    maybeNotifySlideChange(t);
    refreshBoxes();
    emitSelect(t);
    if (STATE.commentMode) {
      openCommentPopover(t);
    } else {
      commentPopover.style.display = 'none';
    }
  }, true);

  document.addEventListener('dblclick', function(e){
    if (STATE.commentMode) return;
    var t = findTargetEl(e.target);
    if (!t) return;
    var tag = (t.tagName || '').toLowerCase();
    if (tag === 'img' || tag === 'video' || tag === 'audio' || tag === 'svg') return;
    e.preventDefault();
    editingEl = t;
    editingStartText = extractElementText(t, false);
    t.setAttribute('contenteditable', 'true');
    t.style.outline = '2px solid #22c55e';
    t.focus();
    function commit() {
      t.removeAttribute('contenteditable');
      t.style.outline = '';
      var prevStart = editingStartText;
      editingEl = null;
      editingStartText = null;
      t.removeEventListener('blur', commit);
      t.removeEventListener('keydown', onKey);
      var nextVal = extractElementText(t, true);
      if (nextVal !== prevStart) {
        emitScrollState();
        post('setText', { hfId: t.getAttribute('data-hf-id'), value: nextVal });
      }
      refreshBoxes();
      onBridgeClickFocus();
    }
    function onKey(ke) {
      if (ke.key === 'Escape') { ke.preventDefault(); t.blur(); }
      else if (ke.key === 'Enter' && !ke.shiftKey && tag !== 'p' && tag !== 'div') { ke.preventDefault(); t.blur(); }
    }
    t.addEventListener('blur', commit);
    t.addEventListener('keydown', onKey);
  }, true);

  function startFreeElementDrag(el, startX, startY, requireThreshold) {
    if (!el || String(el.tagName || '').toUpperCase() === 'SECTION') return;
    var cs = window.getComputedStyle(el);
    var origPos = cs.position || 'static';
    var nextPos = origPos === 'static' ? 'relative' : origPos;
    var boxRect = el.getBoundingClientRect();
    var divisor = (el.offsetWidth > 0 && boxRect.width > 0)
      ? (boxRect.width / el.offsetWidth)
      : (STATE.artifactType === 'carousel'
          ? Math.max(0.2, Number(STATE.zoom || 0.44))
          : (STATE.artifactType === 'slides' ? Math.max(0.2, activeSlidesScale) : 1));
    if (!isFinite(divisor) || divisor <= 0) divisor = 1;

    var origLeft = origPos === 'static'
      ? (parseFloat(el.style.left || '0') || 0)
      : (el.style.left && !el.style.left.endsWith('%')
          ? (parseFloat(el.style.left) || 0)
          : (cs.left !== 'auto' ? (parseFloat(cs.left) || el.offsetLeft || 0) : (el.offsetLeft || 0)));
    var origTop = origPos === 'static'
      ? (parseFloat(el.style.top || '0') || 0)
      : (el.style.top && !el.style.top.endsWith('%')
          ? (parseFloat(el.style.top) || 0)
          : (cs.top !== 'auto' ? (parseFloat(cs.top) || el.offsetTop || 0) : (el.offsetTop || 0)));

    var lockWidth = null;
    var clearRight = false;
    var clearBottom = false;
    var clearTransform = false;
    if (origPos === 'absolute' || origPos === 'fixed') {
      if (cs.right && cs.right !== 'auto' && !el.style.width) {
        lockWidth = Math.round(parseFloat(cs.width) || el.offsetWidth || 200) + 'px';
        clearRight = true;
      } else if (el.style.right) {
        clearRight = true;
      }
      if (cs.bottom && cs.bottom !== 'auto') clearBottom = true;
      if (cs.transform && cs.transform !== 'none') clearTransform = true;
    }

    var moved = false;
    function onMove(me) {
      var dx = me.clientX - startX;
      var dy = me.clientY - startY;
      if (!moved) {
        var thresh = requireThreshold ? 4 : 1;
        if (Math.abs(dx) <= thresh && Math.abs(dy) <= thresh) return;
        moved = true;
        if (origPos === 'static') el.style.position = 'relative';
        if (lockWidth) el.style.width = lockWidth;
        if (clearRight) el.style.right = 'auto';
        if (clearBottom) el.style.bottom = 'auto';
        if (clearTransform) el.style.transform = 'none';
      }
      el.style.left = Math.round(origLeft + dx / divisor) + 'px';
      el.style.top = Math.round(origTop + dy / divisor) + 'px';
      refreshBoxes();
    }
    function onUp() {
      window.removeEventListener('mousemove', onMove, true);
      window.removeEventListener('mouseup', onUp, true);
      if (moved) {
        suppressClick = true;
        setTimeout(function(){ suppressClick = false; }, 40);
        emitScrollState();
        var nextStyles = {
          position: el.style.position || nextPos,
          left: el.style.left,
          top: el.style.top,
        };
        if (lockWidth) nextStyles.width = lockWidth;
        if (clearRight) nextStyles.right = 'auto';
        if (clearBottom) nextStyles.bottom = 'auto';
        if (clearTransform) nextStyles.transform = 'none';
        selectedEl = el;
        refreshBoxes();
        post('setStyle', {
          hfId: el.getAttribute('data-hf-id'),
          styles: nextStyles,
        });
        emitSelect(el);
      }
    }
    window.addEventListener('mousemove', onMove, true);
    window.addEventListener('mouseup', onUp, true);
  }

  document.addEventListener('mousedown', function(e){
    if (e.button !== 0 || STATE.commentMode || editingEl) return;
    if (e.target && e.target.closest && e.target.closest('[data-bk-bridge-ui]')) return;
    var t = findTargetEl(e.target);
    if (!t || String(t.tagName || '').toUpperCase() === 'SECTION') return;
    if (t.hasAttribute && t.hasAttribute('data-composition-id')) return;
    startFreeElementDrag(t, e.clientX, e.clientY, true);
  }, true);

  dragHandle.addEventListener('mousedown', function(e){
    if (!selectedEl) return;
    e.preventDefault();
    e.stopPropagation();
    var el = selectedEl;
    if (String(el.tagName || '').toUpperCase() === 'SECTION') {
      var dragNode = (STATE.artifactType === 'slides' || STATE.artifactType === 'carousel')
        ? (el.closest ? (el.closest('[data-bk-slide-slot],[data-bk-carousel-slot]') || el) : el)
        : el;
      var container = dragNode.parentElement;
      if (!container) return;
      var sibSecs = getSiblingSections(el);
      var origSecIdx = sibSecs.indexOf(el);
      var origOpacity = dragNode.style.opacity;
      dragNode.style.opacity = '0.72';
      var isHoriz = STATE.artifactType === 'carousel';
      var startX = e.clientX;
      var startY = e.clientY;
      var dragged = false;
      function onSecMove(me) {
        if (Math.abs(me.clientX - startX) > 3 || Math.abs(me.clientY - startY) > 3) dragged = true;
        var curSibs = getSiblingSections(el);
        for (var i = 0; i < curSibs.length; i++) {
          var candSec = curSibs[i];
          if (candSec === el) continue;
          var candNode = (STATE.artifactType === 'slides' || STATE.artifactType === 'carousel')
            ? (candSec.closest ? (candSec.closest('[data-bk-slide-slot],[data-bk-carousel-slot]') || candSec) : candSec)
            : candSec;
          if (!candNode || candNode.parentElement !== container) continue;
          var r = candNode.getBoundingClientRect();
          var myIdx = curSibs.indexOf(el);
          if (isHoriz) {
            var midX = r.left + r.width / 2;
            if (myIdx < i && me.clientX > midX) {
              container.insertBefore(dragNode, candNode.nextSibling);
              refreshBoxes();
              break;
            } else if (myIdx > i && me.clientX < midX) {
              container.insertBefore(dragNode, candNode);
              refreshBoxes();
              break;
            }
          } else {
            var midY = r.top + r.height / 2;
            if (myIdx < i && me.clientY > midY) {
              container.insertBefore(dragNode, candNode.nextSibling);
              refreshBoxes();
              break;
            } else if (myIdx > i && me.clientY < midY) {
              container.insertBefore(dragNode, candNode);
              refreshBoxes();
              break;
            }
          }
        }
      }
      function onSecUp() {
        window.removeEventListener('mousemove', onSecMove, true);
        window.removeEventListener('mouseup', onSecUp, true);
        dragNode.style.opacity = origOpacity || '';
        var finalSibs = getSiblingSections(el);
        var newSecIdx = finalSibs.indexOf(el);
        if (dragged) {
          suppressClick = true;
          setTimeout(function(){ suppressClick = false; }, 0);
        }
        if (origSecIdx !== -1 && newSecIdx !== -1 && newSecIdx !== origSecIdx) {
          emitScrollState();
          var hfId = el.getAttribute('data-hf-id');
          if (hfId) {
            post('moveSectionTo', { hfId: hfId, targetIndex: newSecIdx });
          }
        }
        refreshBoxes();
      }
      window.addEventListener('mousemove', onSecMove, true);
      window.addEventListener('mouseup', onSecUp, true);
      return;
    }

    startFreeElementDrag(el, e.clientX, e.clientY, false);
  }, true);

  resizeHandle.addEventListener('mousedown', function(e){
    if (!selectedEl) return;
    e.preventDefault();
    e.stopPropagation();
    var el = selectedEl;
    var rect = el.getBoundingClientRect();
    var cs = window.getComputedStyle(el);
    var isContentBox = cs.boxSizing !== 'border-box';
    var padBorderX = isContentBox
      ? (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0) + (parseFloat(cs.borderLeftWidth) || 0) + (parseFloat(cs.borderRightWidth) || 0)
      : 0;
    var padBorderY = isContentBox
      ? (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0) + (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0)
      : 0;
    var divisor = STATE.artifactType === 'carousel'
      ? Math.max(0.2, Number(STATE.zoom || 0.44))
      : (STATE.artifactType === 'slides' ? Math.max(0.2, activeSlidesScale) : 1);
    var startX = e.clientX;
    var startY = e.clientY;
    var moved = false;
    function onMove(me) {
      var dx = me.clientX - startX;
      var dy = me.clientY - startY;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) moved = true;
      var w = Math.max(16, Math.round((rect.width + dx) / divisor - padBorderX));
      var h = Math.max(16, Math.round((rect.height + dy) / divisor - padBorderY));
      el.style.width = w + 'px';
      el.style.height = h + 'px';
      refreshBoxes();
    }
    function onUp() {
      window.removeEventListener('mousemove', onMove, true);
      window.removeEventListener('mouseup', onUp, true);
      if (moved) {
        suppressClick = true;
        setTimeout(function(){ suppressClick = false; }, 0);
        emitScrollState();
        post('setStyle', {
          hfId: el.getAttribute('data-hf-id'),
          styles: { width: el.style.width, height: el.style.height },
        });
      }
    }
    window.addEventListener('mousemove', onMove, true);
    window.addEventListener('mouseup', onUp, true);
  }, true);

  var cmtSave = document.getElementById('bk-cmt-save');
  var cmtClear = document.getElementById('bk-cmt-clear');
  if (cmtSave) {
    cmtSave.addEventListener('click', function(){
      if (!selectedEl) return;
      var ta = document.getElementById('bk-cmt-input');
      var val = ta ? ta.value.trim() : '';
      if (val) selectedEl.setAttribute('data-comment', val);
      else selectedEl.removeAttribute('data-comment');
      commentPopover.style.display = 'none';
      refreshBoxes();
      post('setComment', { hfId: selectedEl.getAttribute('data-hf-id'), comment: val || null });
    });
  }
  if (cmtClear) {
    cmtClear.addEventListener('click', function(){
      if (!selectedEl) return;
      selectedEl.removeAttribute('data-comment');
      commentPopover.style.display = 'none';
      refreshBoxes();
      post('setComment', { hfId: selectedEl.getAttribute('data-hf-id'), comment: null });
    });
  }

  function scrollToActiveIndex(smooth) {
    var behavior = smooth ? 'smooth' : 'auto';
    if (STATE.artifactType === 'carousel') {
      var slides = document.querySelectorAll('section.slide');
      var target = slides[STATE.activeSlideIndex];
      if (target && target.parentElement && target.parentElement.parentElement) {
        target.parentElement.parentElement.scrollIntoView({ inline: 'center', block: 'nearest', behavior: behavior });
      }
    } else if (STATE.artifactType === 'slides') {
      var vSlides = document.querySelectorAll('section.slide');
      var vTarget = vSlides[STATE.activeSlideIndex];
      var vSlot = vTarget && vTarget.closest ? vTarget.closest('[data-bk-slide-slot]') : vTarget;
      if (vSlot) {
        vSlot.scrollIntoView({ block: 'center', inline: 'nearest', behavior: behavior });
      }
    } else if (STATE.artifactType === 'report') {
      var rSections = document.querySelectorAll('section');
      var rTarget = rSections[STATE.activeSlideIndex];
      if (rTarget) {
        rTarget.scrollIntoView({ block: 'start', inline: 'nearest', behavior: behavior });
      }
    }
  }

  function getScrollCoords() {
    var sx = window.pageXOffset || document.documentElement.scrollLeft || document.body.scrollLeft || 0;
    var sy = window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0;
    return { x: sx, y: sy };
  }

  function emitScrollState() {
    var sc = getScrollCoords();
    post('scrollState', sc);
  }

  var scrollTimer = null;
  function onAnyScroll() {
    refreshBoxes();
    if (scrollTimer) clearTimeout(scrollTimer);
    scrollTimer = setTimeout(emitScrollState, 60);
  }

  var lastBridgeUndoTs = 0;
  function handleBridgeUndoKey(e) {
    if (STATE.artifactType === 'video' && (e.code === 'Space' || e.key === ' ') && !e.metaKey && !e.ctrlKey && !e.altKey) {
      var aeSp = document.activeElement;
      if (!editingEl && !(aeSp && (aeSp.id === 'bk-cmt-input' || aeSp.tagName === 'TEXTAREA' || aeSp.tagName === 'INPUT' || aeSp.tagName === 'SELECT'))) {
        var nowSp = Date.now();
        if (nowSp - lastBridgeUndoTs < 25) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        lastBridgeUndoTs = nowSp;
        e.preventDefault();
        e.stopPropagation();
        post('togglePlay', {});
        return;
      }
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && !e.metaKey && !e.ctrlKey && !e.altKey) {
      var aeDel = document.activeElement;
      if (!editingEl && selectedEl && !(aeDel && (aeDel.id === 'bk-cmt-input' || aeDel.tagName === 'TEXTAREA' || aeDel.tagName === 'INPUT' || aeDel.tagName === 'SELECT'))) {
        var delTag = String(selectedEl.tagName || '').toUpperCase();
        if (delTag !== 'SECTION' && !(selectedEl.hasAttribute && selectedEl.hasAttribute('data-composition-id'))) {
          var delHfId = selectedEl.getAttribute('data-hf-id');
          if (delHfId) {
            e.preventDefault();
            e.stopPropagation();
            selectedEl = null;
            refreshBoxes();
            post('removeElement', { hfId: delHfId });
            return;
          }
        }
      }
    }
    if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
    var k = String(e.key || '').toLowerCase();
    var code = String(e.code || '');
    var isZ = k === 'z' || code === 'KeyZ' || e.keyCode === 90;
    var isY = k === 'y' || code === 'KeyY' || e.keyCode === 89;
    if (!isZ && !isY) return;
    var now = Date.now();
    if (now - lastBridgeUndoTs < 25) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    var isRedo = (isY && e.ctrlKey && !e.metaKey) || (isZ && e.shiftKey);
    if (editingEl) {
      var curTxt = extractElementText(editingEl, true);
      if (!isRedo && editingStartText !== null && curTxt === editingStartText) {
        e.preventDefault();
        e.stopPropagation();
        lastBridgeUndoTs = now;
        editingEl.removeAttribute('contenteditable');
        editingEl.style.outline = '';
        editingEl = null;
        editingStartText = null;
        refreshBoxes();
        emitScrollState();
        post('undo', {});
      }
      return;
    }
    var ae = document.activeElement;
    if (ae && (ae.id === 'bk-cmt-input' || ae.tagName === 'TEXTAREA' || ae.tagName === 'INPUT')) return;
    e.preventDefault();
    e.stopPropagation();
    lastBridgeUndoTs = now;
    emitScrollState();
    post(isRedo ? 'redo' : 'undo', {});
  }
  document.addEventListener('keydown', handleBridgeUndoKey, true);
  window.addEventListener('keydown', handleBridgeUndoKey, true);

  window.addEventListener('message', function(e){
    var d = e.data;
    if (!d || d.channel !== 'bk-artifact-host') return;
    if (d.op === 'restoreScroll') {
      var rx = Number(d.x || 0);
      var ry = Number(d.y || 0);
      if (rx > 0 || ry > 0) {
        hostRestoredScroll = true;
        window.scrollTo(rx, ry);
        if (document.body) { document.body.scrollLeft = rx; document.body.scrollTop = ry; }
        if (document.documentElement) { document.documentElement.scrollLeft = rx; document.documentElement.scrollTop = ry; }
        refreshBoxes();
      }
      return;
    }
    if (d.op === 'setSlide') {
      var nextIdx = d.index || 0;
      var changedFromHost = nextIdx !== STATE.activeSlideIndex;
      STATE.activeSlideIndex = nextIdx;
      layoutSlidesOrCarousel();
      if (changedFromHost) {
        scrollToActiveIndex(true);
      }
      refreshBoxes();
    } else if (d.op === 'setZoom') {
      STATE.zoom = Number(d.zoom || 0.44);
      layoutSlidesOrCarousel();
      refreshBoxes();
    } else if (d.op === 'setCommentMode') {
      STATE.commentMode = !!d.enabled;
      if (!STATE.commentMode) commentPopover.style.display = 'none';
    } else if (d.op === 'selectHfId') {
      var targetHf = String(d.hfId || '').replace(/"/g, '');
      if (!targetHf) {
        selectedEl = null;
        hoveredEl = null;
        commentPopover.style.display = 'none';
        refreshBoxes();
        return;
      }
      var found = document.querySelector('[data-hf-id="' + targetHf + '"]');
      if (found) {
        selectedEl = found;
        if (STATE.artifactType !== 'video') {
          found.scrollIntoView({ block: STATE.artifactType === 'report' ? 'start' : 'center', inline: 'center', behavior: 'smooth' });
        }
        refreshBoxes();
        emitSelect(found);
      }
    } else if (d.op === 'selectParent') {
      if (selectedEl) {
        var par = findTargetEl(selectedEl.parentElement);
        if (par) {
          selectedEl = par;
          refreshBoxes();
          emitSelect(par);
        }
      }
    } else if (d.op === 'hostUndoKey') {
      var redoReq = !!d.redo;
      if (editingEl) {
        var curTxtNow = extractElementText(editingEl, true);
        if (!redoReq && editingStartText !== null && curTxtNow === editingStartText) {
          editingEl.removeAttribute('contenteditable');
          editingEl.style.outline = '';
          editingEl = null;
          editingStartText = null;
          refreshBoxes();
          emitScrollState();
          post('undo', {});
        } else {
          try { document.execCommand(redoReq ? 'redo' : 'undo'); } catch (ex) {}
        }
      } else {
        post(redoReq ? 'redo' : 'undo', {});
      }
    }
  });

  window.addEventListener('wheel', function(e){
    if (STATE.artifactType !== 'carousel') return;
    var targets = [document.body, document.documentElement, document.scrollingElement];
    var xEl = null;
    for (var i = 0; i < targets.length; i++) {
      var t = targets[i];
      if (t && t.scrollWidth > t.clientWidth + 2) { xEl = t; break; }
    }
    if (!xEl) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      var yEl = document.body.scrollHeight > document.body.clientHeight + 2 ? document.body : document.documentElement;
      var canRealY = yEl && yEl.scrollHeight > yEl.clientHeight + 24;
      var atYEdge = !yEl || (e.deltaY < 0 ? yEl.scrollTop <= 1 : (yEl.scrollTop + yEl.clientHeight >= yEl.scrollHeight - 2));
      if (e.shiftKey || !canRealY || atYEdge) {
        xEl.scrollLeft += e.deltaY;
        e.preventDefault();
      }
    }
  }, { passive: false });

  window.addEventListener('resize', function(){
    layoutSlidesOrCarousel();
    refreshBoxes();
  });
  window.addEventListener('load', function(){
    layoutSlidesOrCarousel();
    refreshBoxes();
  });
  window.addEventListener('scroll', onAnyScroll, true);
  if (typeof ResizeObserver !== 'undefined') {
    try {
      new ResizeObserver(function(){
        layoutSlidesOrCarousel();
        refreshBoxes();
      }).observe(document.documentElement);
    } catch (_) {}
  }

  layoutSlidesOrCarousel();
  requestAnimationFrame(function(){
    layoutSlidesOrCarousel();
    refreshBoxes();
  });
  setTimeout(function(){
    layoutSlidesOrCarousel();
    if (!hostRestoredScroll && STATE.activeSlideIndex > 0) {
      scrollToActiveIndex(false);
    }
    refreshBoxes();
  }, 50);
  if (STATE.selectedHfId) {
    var initSel = document.querySelector('[data-hf-id="' + String(STATE.selectedHfId).replace(/"/g, '') + '"]');
    if (initSel) {
      selectedEl = initSel;
      emitSelect(initSel);
    } else {
      emitSelect(null);
    }
  }
  refreshBoxes();
  post('ready', {});
})();`;
}
