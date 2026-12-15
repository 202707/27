import { component$, $, useSignal, useStore, useTask$, useVisibleTask$, useStylesScoped$ } from "@builder.io/qwik";
import type { PropFunction } from "@builder.io/qwik";
import {
  LuLink2,
  LuType,
  LuBold,
  LuItalic,
  LuRotateCcw,
  LuX,
  LuScan,
  LuMousePointer2,
  LuBoxSelect,
  LuChevronDown,
  LuCheck,
  LuImage,
} from "@qwikest/icons/lucide";

export interface TooltipState {
  x: number;
  y: number;
  elementTop?: number;
  elementBottom?: number;
  fieldName: string;
  propertyType: 'image' | 'link' | 'box' | 'text' | 'button' | 'color';
  sectionIndex: number;
  currentValue: string;
  currentColor?: string;
  colorField?: string;
  defaultColor?: string;
  defaultBgColor?: string;
  weight?: string;
  style?: string;
  color?: string;
}

export interface SectionEditorTooltipProps {
  tooltip: TooltipState | null;
  onClose$: PropFunction<() => void>;
  onUpdate$: PropFunction<(field: string, value: string, sectionIndex: number, propertyType?: 'text' | 'color' | 'image' | 'link') => void>;
}

// ---------------------------------------------------------------------------
// Color utilities (pure helpers, safe across SSR & browser)
// ---------------------------------------------------------------------------

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

const hexToRgba = (hex: string): [number, number, number, number] | null => {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]+$/.test(clean)) return null;
  if (clean.length === 3 || clean.length === 4) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    const a = clean.length === 4 ? parseInt(clean[3] + clean[3], 16) / 255 : 1;
    return [r, g, b, a];
  }
  if (clean.length === 6 || clean.length === 8) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const a = clean.length === 8 ? parseInt(clean.slice(6, 8), 16) / 255 : 1;
    return [r, g, b, a];
  }
  return null;
};

const parseColorString = (input?: string): [number, number, number, number] => {
  if (!input) return [23, 21, 18, 1];
  const s = input.trim();
  if (s === 'transparent') return [0, 0, 0, 0];

  if (s.startsWith('#')) {
    const parsed = hexToRgba(s);
    if (parsed) return parsed;
  }

  const rgbMatch = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i);
  if (rgbMatch) {
    return [
      clamp(Math.round(Number(rgbMatch[1])), 0, 255),
      clamp(Math.round(Number(rgbMatch[2])), 0, 255),
      clamp(Math.round(Number(rgbMatch[3])), 0, 255),
      rgbMatch[4] !== undefined ? clamp(Number(rgbMatch[4]), 0, 1) : 1,
    ];
  }

  if (typeof document !== 'undefined' && s.startsWith('var(')) {
    const varMatch = s.match(/^var\(\s*(--[a-zA-Z0-9_-]+)/);
    if (varMatch) {
      const resolved = getComputedStyle(document.documentElement).getPropertyValue(varMatch[1]).trim();
      if (resolved && !resolved.startsWith('var(')) {
        return parseColorString(resolved);
      }
    }
  }

  return [23, 21, 18, 1];
};

const rgbToHsv = (r: number, g: number, b: number): [number, number, number] => {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return [h, s, max];
};

const hsvToRgb = (h: number, s: number, v: number): [number, number, number] => {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let rp = 0, gp = 0, bp = 0;
  if (h < 60) [rp, gp, bp] = [c, x, 0];
  else if (h < 120) [rp, gp, bp] = [x, c, 0];
  else if (h < 180) [rp, gp, bp] = [0, c, x];
  else if (h < 240) [rp, gp, bp] = [0, x, c];
  else if (h < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];

  return [
    Math.round((rp + m) * 255),
    Math.round((gp + m) * 255),
    Math.round((bp + m) * 255),
  ];
};

const rgbToHex = (r: number, g: number, b: number) => {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
};

const formatColorOutput = (r: number, g: number, b: number, a: number) => {
  const alpha = clamp(Math.round(a * 100) / 100, 0, 1);
  if (alpha >= 1) return rgbToHex(r, g, b);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const relativeLuminance = (r: number, g: number, b: number) => {
  const chan = [r, g, b].map((c) => {
    const srgb = c / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
};

const getContrastRatio = (fg: [number, number, number, number], bg: [number, number, number, number]) => {
  const a = clamp(fg[3], 0, 1);
  const blendedR = Math.round(fg[0] * a + bg[0] * (1 - a));
  const blendedG = Math.round(fg[1] * a + bg[1] * (1 - a));
  const blendedB = Math.round(fg[2] * a + bg[2] * (1 - a));
  const l1 = relativeLuminance(blendedR, blendedG, blendedB);
  const l2 = relativeLuminance(bg[0], bg[1], bg[2]);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
};

const getDisplayBackground = (c?: string, propertyType?: string, fallback?: string) => {
  if (!c || c === 'transparent') {
    if (fallback) return fallback;
    if (propertyType === 'color') return 'var(--surface-1)';
    if (propertyType === 'box') return 'var(--surface-2)';
    return 'transparent';
  }
  return c;
};

const formatPropertyLabel = (propertyType: TooltipState['propertyType'], fieldName: string) => {
  if (propertyType === 'image') return 'Image';
  if (propertyType === 'link') return 'Link';
  if (propertyType === 'button') return 'Button';
  if (propertyType === 'box') return 'Container';
  if (propertyType === 'color') return 'Color';
  const base = fieldName.split('.').pop() || 'Text';
  if (/heading|title/i.test(base)) return 'Heading';
  if (/sub|desc|body/i.test(base)) return 'Body';
  return 'Text';
};

const THEME_TOKENS = [
  { label: 'Default', value: '' },
  { label: 'Accent', value: 'var(--accent)' },
  { label: 'Text', value: 'var(--text-primary)' },
  { label: 'Muted', value: 'var(--text-secondary)' },
  { label: 'Surface 1', value: 'var(--surface-1)' },
  { label: 'Surface 2', value: 'var(--surface-2)' },
  { label: 'Surface 3', value: 'var(--surface-3)' },
  { label: 'Clear', value: 'transparent' },
];

const CURATED_SWATCHES = [
  '#171512',
  '#27272A',
  '#52525B',
  '#A1A1AA',
  '#F4F4F5',
  '#FFFFFF',
  '#3B82F6',
  '#6366F1',
  '#8B5CF6',
  '#EC4899',
  '#EF4444',
  '#F59E0B',
  '#10B981',
  '#14B8A6',
];

export const SectionEditorTooltip = component$<SectionEditorTooltipProps>((props) => {
  useStylesScoped$(`
    .bk-et-root {
      position: fixed;
      z-index: 1000;
      pointer-events: auto;
      font-family: inherit;
      user-select: none;
    }

    .bk-et-bar {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      background: var(--surface-1);
      border: 1px solid var(--border);
      border-radius: 0.5rem;
      padding: 4px;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.36), 0 1px 0 rgba(255, 255, 255, 0.04) inset;
      max-width: calc(100vw - 24px);
      box-sizing: border-box;
    }

    .bk-et-type-label {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 0 8px 0 6px;
      height: 28px;
      font-size: 12px;
      font-weight: 500;
      color: var(--text-secondary);
      white-space: nowrap;
      letter-spacing: -0.01em;
    }

    .bk-et-divider {
      width: 1px;
      height: 16px;
      background: var(--border);
      margin: 0 3px;
      flex-shrink: 0;
    }

    .bk-et-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      height: 28px;
      min-width: 28px;
      padding: 0 6px;
      border: 1px solid transparent;
      border-radius: 0.5rem;
      background: transparent;
      color: var(--text-primary);
      cursor: pointer;
      transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
    }

    .bk-et-btn:hover {
      background: var(--field-fill);
    }

    .bk-et-btn.is-active {
      background: color-mix(in srgb, var(--accent) 18%, var(--surface-3));
      color: var(--accent);
    }

    .bk-et-btn.is-muted {
      color: var(--text-secondary);
    }

    .bk-et-btn.is-muted:hover {
      color: var(--text-primary);
      background: var(--field-fill);
    }

    .bk-et-swatch-wrap {
      position: relative;
      width: 18px;
      height: 18px;
      border-radius: 0.375rem;
      overflow: hidden;
      border: 1px solid var(--border);
      flex-shrink: 0;
      background-image:
        linear-gradient(45deg, rgba(255,255,255,0.14) 25%, transparent 25%),
        linear-gradient(-45deg, rgba(255,255,255,0.14) 25%, transparent 25%),
        linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.14) 75%),
        linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.14) 75%);
      background-size: 8px 8px;
      background-position: 0 0, 0 4px, 4px -4px, -4px 0;
    }

    .bk-et-swatch-fill {
      position: absolute;
      inset: 0;
    }

    .bk-et-popover {
      position: absolute;
      left: 0;
      width: 248px;
      background: var(--surface-1);
      border: 1px solid var(--border);
      border-radius: 0.5rem;
      padding: 10px;
      box-shadow: 0 18px 44px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(255, 255, 255, 0.04) inset;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .bk-et-popover.is-below {
      top: calc(100% + 8px);
    }

    .bk-et-popover.is-above {
      bottom: calc(100% + 8px);
    }

    .bk-et-link-popover {
      width: 272px;
      padding: 8px;
      gap: 6px;
    }

    .bk-et-tab-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }

    .bk-et-tabs {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      padding: 2px;
      border-radius: 0.5rem;
      background: transparent;
    }

    .bk-et-tab {
      border: none;
      background: transparent;
      color: var(--text-secondary);
      font-size: 12px;
      font-weight: 500;
      padding: 4px 10px;
      border-radius: 0.5rem;
      cursor: pointer;
      transition: background 0.14s ease, color 0.14s ease;
    }

    .bk-et-tab:hover {
      color: var(--text-primary);
    }

    .bk-et-tab.is-active {
      background: var(--surface-3);
      color: var(--text-primary);
    }

    .bk-et-target-pills {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 4px;
      padding: 3px;
      border-radius: 0.5rem;
      background: var(--field-fill);
    }

    .bk-et-target-pill {
      border: none;
      background: transparent;
      color: var(--text-secondary);
      font-size: 11px;
      font-weight: 500;
      padding: 4px 8px;
      border-radius: 0.5rem;
      cursor: pointer;
      transition: background 0.14s ease, color 0.14s ease;
    }

    .bk-et-target-pill.is-active {
      background: var(--surface-3);
      color: var(--text-primary);
    }

    .bk-et-sv-box {
      position: relative;
      width: 100%;
      height: 142px;
      border-radius: 0.5rem;
      overflow: hidden;
      cursor: crosshair;
      touch-action: none;
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
    }

    .bk-et-sv-white {
      position: absolute;
      inset: 0;
      background: linear-gradient(to right, #ffffff, rgba(255, 255, 255, 0));
    }

    .bk-et-sv-black {
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, #000000, rgba(0, 0, 0, 0));
    }

    .bk-et-sv-thumb {
      position: absolute;
      width: 14px;
      height: 14px;
      border-radius: 999px;
      border: 2px solid #ffffff;
      box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.45), 0 2px 6px rgba(0, 0, 0, 0.45);
      transform: translate(-50%, -50%);
      pointer-events: none;
    }

    .bk-et-sliders {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .bk-et-track {
      position: relative;
      width: 100%;
      height: 12px;
      border-radius: 999px;
      cursor: pointer;
      touch-action: none;
    }

    .bk-et-hue-track {
      background: linear-gradient(
        to right,
        #ff0000 0%,
        #ffff00 17%,
        #00ff00 33%,
        #00ffff 50%,
        #0000ff 67%,
        #ff00ff 83%,
        #ff0000 100%
      );
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
    }

    .bk-et-alpha-track {
      overflow: hidden;
      background-image:
        linear-gradient(45deg, rgba(255,255,255,0.16) 25%, transparent 25%),
        linear-gradient(-45deg, rgba(255,255,255,0.16) 25%, transparent 25%),
        linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.16) 75%),
        linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.16) 75%);
      background-size: 8px 8px;
      background-position: 0 0, 0 4px, 4px -4px, -4px 0;
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
    }

    .bk-et-alpha-overlay {
      position: absolute;
      inset: 0;
      border-radius: 999px;
    }

    .bk-et-track-thumb {
      position: absolute;
      top: 50%;
      width: 14px;
      height: 14px;
      border-radius: 999px;
      border: 2px solid #ffffff;
      box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.45), 0 2px 4px rgba(0, 0, 0, 0.45);
      transform: translate(-50%, -50%);
      pointer-events: none;
    }

    .bk-et-hex-box {
      display: flex;
      align-items: center;
      height: 32px;
      background: var(--field-fill);
      border: 1px solid transparent;
      border-radius: 0.5rem;
      transition: border-color 0.15s ease;
    }

    .bk-et-hex-box:hover {
      border-color: var(--border);
    }

    .bk-et-hex-box:focus-within {
      border-color: var(--accent);
    }

    .bk-et-input {
      background: transparent;
      border: none;
      outline: none;
      font-size: 12px;
      color: color-mix(in srgb, var(--text-primary) 80%, transparent);
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      min-width: 0;
    }

    .bk-et-hex-input {
      flex: 1;
      padding: 0 10px;
    }

    .bk-et-alpha-wrap {
      display: flex;
      align-items: center;
      padding: 0 10px 0 8px;
      width: 58px;
      gap: 2px;
    }

    .bk-et-alpha-input {
      width: 100%;
      text-align: right;
    }

    .bk-et-alpha-pct {
      font-size: 12px;
      color: color-mix(in srgb, var(--text-primary) 55%, transparent);
    }

    .bk-et-contrast {
      display: flex;
      align-items: center;
      gap: 8px;
      padding-top: 2px;
    }

    .bk-et-contrast-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      border-radius: 0.375rem;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: -0.02em;
      border: 1px solid var(--border);
      flex-shrink: 0;
    }

    .bk-et-contrast-text {
      font-size: 12px;
      color: var(--text-secondary);
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex: 1;
    }

    .bk-et-token-list {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .bk-et-token-btn {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      padding: 6px 8px;
      border-radius: 0.5rem;
      border: 1px solid transparent;
      background: var(--field-fill);
      color: var(--text-primary);
      font-size: 12px;
      cursor: pointer;
      transition: border-color 0.14s ease, background 0.14s ease;
    }

    .bk-et-token-btn:hover {
      border-color: var(--border);
    }

    .bk-et-token-btn.is-selected {
      background: var(--surface-3);
      border-color: var(--border);
    }

    .bk-et-swatch-grid {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 6px;
    }

    .bk-et-preset-chip {
      width: 100%;
      aspect-ratio: 1;
      border-radius: 0.5rem;
      border: 1px solid rgba(255, 255, 255, 0.12);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 0.12s ease, border-color 0.12s ease;
    }

    .bk-et-preset-chip:hover {
      transform: scale(1.08);
      border-color: var(--text-primary);
    }

    .bk-et-link-field-row {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .bk-et-link-box {
      flex: 1;
      display: flex;
      align-items: center;
      height: 32px;
      background: var(--field-fill);
      border: 1px solid transparent;
      border-radius: 0.5rem;
      padding: 0 10px;
      transition: border-color 0.15s ease;
    }

    .bk-et-link-box:hover {
      border-color: var(--border);
    }

    .bk-et-link-box:focus-within {
      border-color: var(--accent);
    }

    .bk-et-link-input {
      width: 100%;
      font-family: inherit;
    }

    .bk-et-save-btn {
      height: 32px;
      padding: 0 12px;
      border: none;
      border-radius: 0.5rem;
      background: var(--accent);
      color: var(--button-primary-text, #ffffff);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition: opacity 0.15s ease;
    }

    .bk-et-save-btn:hover {
      opacity: 0.9;
    }
  `);

  const tooltipRef = useSignal<HTMLDivElement>();
  const svBoxRef = useSignal<HTMLDivElement>();
  const hueTrackRef = useSignal<HTMLDivElement>();
  const alphaTrackRef = useSignal<HTMLDivElement>();

  const inputValue = useSignal(props.tooltip?.currentValue || '');
  const colorValue = useSignal(props.tooltip?.currentColor || props.tooltip?.currentValue || props.tooltip?.defaultBgColor || '');
  const showLinkInput = useSignal(props.tooltip?.propertyType === 'image');
  const textWeight = useSignal(props.tooltip?.weight || '');
  const textStyle = useSignal(props.tooltip?.style || '');
  const textColor = useSignal(props.tooltip?.color || props.tooltip?.defaultColor || '');

  // Color popover state: null = closed, 'text' = editing textColor, 'fill' = editing colorValue
  const colorPopoverTarget = useSignal<'text' | 'fill' | null>(null);
  const colorTab = useSignal<'colors' | 'custom'>('custom');
  const popoverFlipUp = useSignal(false);
  const popoverOffsetX = useSignal(0);

  // Active HSVA + editable hex string state for smooth interactive picking
  const hsv = useStore({ h: 28, s: 0.21, v: 0.09, a: 1 });
  const hexInput = useSignal('#171512');
  const alphaInput = useSignal('100');
  const dragMode = useSignal<'sv' | 'hue' | 'alpha' | null>(null);
  const bgProbeRgb = useStore({ r: 23, g: 21, b: 18, a: 1 });

  // Sync signals whenever tooltip target changes
  useTask$(({ track }) => {
    track(() => props.tooltip?.fieldName);
    track(() => props.tooltip?.sectionIndex);
    track(() => props.tooltip?.propertyType);
    inputValue.value = props.tooltip?.currentValue || '';
    colorValue.value = props.tooltip?.currentColor || props.tooltip?.currentValue || props.tooltip?.defaultBgColor || '';
    showLinkInput.value = props.tooltip?.propertyType === 'image';
    textWeight.value = props.tooltip?.weight || 'normal';
    textStyle.value = props.tooltip?.style || 'normal';
    textColor.value = props.tooltip?.color || props.tooltip?.defaultColor || '';
    colorPopoverTarget.value = null;
  });

  // Viewport clamping & intelligent popover flip/horizontal alignment
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    track(() => props.tooltip?.x);
    track(() => props.tooltip?.y);
    track(() => props.tooltip?.fieldName);
    track(() => colorPopoverTarget.value);
    track(() => showLinkInput.value);

    if (!tooltipRef.value || !props.tooltip) return;

    const el = tooltipRef.value;
    const barEl = el.querySelector('.bk-et-bar') as HTMLElement | null;
    const tooltipWidth = barEl?.offsetWidth || el.offsetWidth || 280;
    const tooltipHeight = barEl?.offsetHeight || 38;
    const padding = 12;
    const winWidth = window.innerWidth;
    const winHeight = window.innerHeight;

    const targetCenterX = props.tooltip.x;
    let targetLeft = targetCenterX - tooltipWidth / 2;
    if (targetLeft < padding) targetLeft = padding;
    if (targetLeft + tooltipWidth > winWidth - padding) {
      targetLeft = Math.max(padding, winWidth - tooltipWidth - padding);
    }

    let targetTop = props.tooltip.y + 10;
    if (targetTop + tooltipHeight > winHeight - padding) {
      const elemTop = props.tooltip.elementTop ?? (props.tooltip.y - 40);
      targetTop = Math.max(padding, elemTop - tooltipHeight - 10);
    }

    el.style.left = `${Math.round(targetLeft)}px`;
    el.style.top = `${Math.round(targetTop)}px`;
    el.style.transform = 'none';

    // Determine whether open popover fits below or needs to flip above / shift left
    const hasPopover = colorPopoverTarget.value !== null || showLinkInput.value;
    if (hasPopover) {
      const estimatedPopoverHeight = colorPopoverTarget.value ? 330 : 60;
      const spaceBelow = winHeight - (targetTop + tooltipHeight + 8) - padding;
      const spaceAbove = targetTop - 8 - padding;
      popoverFlipUp.value = spaceBelow < estimatedPopoverHeight && spaceAbove > spaceBelow;

      const popoverWidth = colorPopoverTarget.value ? 248 : 272;
      const maxRight = winWidth - padding;
      if (targetLeft + popoverWidth > maxRight) {
        popoverOffsetX.value = Math.round(maxRight - (targetLeft + popoverWidth));
      } else {
        popoverOffsetX.value = 0;
      }
    }

    // Resolve surface-1 RGB for contrast meter accuracy
    const surfaceBg = getComputedStyle(document.documentElement).getPropertyValue('--surface-1').trim();
    const [br, bg, bb, ba] = parseColorString(surfaceBg || '#171512');
    bgProbeRgb.r = br;
    bgProbeRgb.g = bg;
    bgProbeRgb.b = bb;
    bgProbeRgb.a = ba;
  });

  const handleSave = $((type: 'color' | 'link', val?: string) => {
    if (!props.tooltip) return;
    if (type === 'color') {
      const targetField = props.tooltip.colorField || props.tooltip.fieldName;
      props.onUpdate$(targetField, val !== undefined ? val : colorValue.value, props.tooltip.sectionIndex, 'color');
    }
    if (type === 'link') {
      props.onUpdate$(props.tooltip.fieldName, inputValue.value, props.tooltip.sectionIndex, props.tooltip.propertyType as 'link' | 'image' | 'text' | 'color');
      showLinkInput.value = false;
    }
  });

  const handleTextStyle = $((type: 'color' | 'weight' | 'style', val: string) => {
    if (!props.tooltip) return;

    if (type === 'weight') {
      val = textWeight.value === 'bold' ? '' : 'bold';
    }
    if (type === 'style') {
      val = textStyle.value === 'italic' ? '' : 'italic';
    }

    const fieldName = props.tooltip.fieldName + type.charAt(0).toUpperCase() + type.slice(1);
    props.onUpdate$(fieldName, val, props.tooltip.sectionIndex, 'text');

    if (type === 'weight') textWeight.value = val;
    if (type === 'style') textStyle.value = val;
    if (type === 'color') textColor.value = val;
  });

  const handleResetText = $(() => {
    if (!props.tooltip) return;
    const baseField = props.tooltip.fieldName;

    if (props.tooltip.propertyType === 'color' || props.tooltip.propertyType === 'box' || props.tooltip.propertyType === 'button') {
      const targetField = props.tooltip.colorField || props.tooltip.fieldName;
      props.onUpdate$(targetField, '', props.tooltip.sectionIndex, 'color');
      colorValue.value = props.tooltip.defaultBgColor || '';
    }

    props.onUpdate$(baseField + 'Weight', '', props.tooltip.sectionIndex, 'text');
    props.onUpdate$(baseField + 'Style', '', props.tooltip.sectionIndex, 'text');
    props.onUpdate$(baseField + 'Color', '', props.tooltip.sectionIndex, 'text');

    textWeight.value = '';
    textStyle.value = '';
    textColor.value = props.tooltip.defaultColor || '';
    colorPopoverTarget.value = null;
  });

  const syncPickerFromColor = $((raw: string) => {
    const [r, g, b, a] = parseColorString(raw);
    const [h, s, v] = rgbToHsv(r, g, b);
    hsv.h = s === 0 && v === 0 ? hsv.h : h;
    hsv.s = s;
    hsv.v = v;
    hsv.a = a;
    hexInput.value = rgbToHex(r, g, b);
    alphaInput.value = String(Math.round(a * 100));
  });

  const toggleColorPopover = $((target: 'text' | 'fill') => {
    if (colorPopoverTarget.value === target) {
      colorPopoverTarget.value = null;
      return;
    }
    showLinkInput.value = false;
    colorPopoverTarget.value = target;
    const raw = target === 'text' ? textColor.value : colorValue.value;
    syncPickerFromColor(raw || (target === 'text' ? props.tooltip?.defaultColor : props.tooltip?.defaultBgColor) || '#171512');
  });

  const commitHsvToActiveTarget = $(() => {
    const [r, g, b] = hsvToRgb(hsv.h, hsv.s, hsv.v);
    hexInput.value = rgbToHex(r, g, b);
    alphaInput.value = String(Math.round(hsv.a * 100));
    const formatted = formatColorOutput(r, g, b, hsv.a);
    if (colorPopoverTarget.value === 'text') {
      handleTextStyle('color', formatted);
    } else if (colorPopoverTarget.value === 'fill') {
      colorValue.value = formatted;
      handleSave('color', formatted);
    }
  });

  const applyExplicitColor = $((val: string) => {
    if (colorPopoverTarget.value === 'text') {
      handleTextStyle('color', val);
    } else if (colorPopoverTarget.value === 'fill') {
      colorValue.value = val;
      handleSave('color', val);
    }
    if (val) {
      syncPickerFromColor(val);
    }
  });

  const updateSvAtPointer = $((clientX: number, clientY: number) => {
    if (!svBoxRef.value) return;
    const rect = svBoxRef.value.getBoundingClientRect();
    const xRatio = clamp((clientX - rect.left) / rect.width, 0, 1);
    const yRatio = clamp((clientY - rect.top) / rect.height, 0, 1);
    hsv.s = xRatio;
    hsv.v = 1 - yRatio;
    commitHsvToActiveTarget();
  });

  const updateHueAtPointer = $((clientX: number) => {
    if (!hueTrackRef.value) return;
    const rect = hueTrackRef.value.getBoundingClientRect();
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
    hsv.h = Math.round(ratio * 360);
    commitHsvToActiveTarget();
  });

  const updateAlphaAtPointer = $((clientX: number) => {
    if (!alphaTrackRef.value) return;
    const rect = alphaTrackRef.value.getBoundingClientRect();
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
    hsv.a = Math.round(ratio * 100) / 100;
    commitHsvToActiveTarget();
  });

  if (!props.tooltip) return null;
  const tooltip = props.tooltip;
  const hasTextStyles = tooltip.propertyType === 'text' || tooltip.propertyType === 'button' || tooltip.propertyType === 'box';
  const hasFillColor = tooltip.propertyType === 'box' || tooltip.propertyType === 'button' || tooltip.propertyType === 'color';
  const hasLinkOrImage = tooltip.propertyType === 'link' || tooltip.propertyType === 'button' || tooltip.propertyType === 'image';

  // Live contrast calculation for Custom picker footer
  const [curR, curG, curB] = hsvToRgb(hsv.h, hsv.s, hsv.v);
  const fgTuple: [number, number, number, number] = [curR, curG, curB, hsv.a];
  const oppositeRaw = colorPopoverTarget.value === 'text' && (tooltip.propertyType === 'button' || tooltip.propertyType === 'box')
    ? colorValue.value
    : colorPopoverTarget.value === 'fill' && (tooltip.propertyType === 'button' || tooltip.propertyType === 'box')
      ? textColor.value
      : '';
  const bgTuple: [number, number, number, number] = oppositeRaw
    ? parseColorString(oppositeRaw)
    : [bgProbeRgb.r, bgProbeRgb.g, bgProbeRgb.b, 1];
  const ratio = getContrastRatio(
    colorPopoverTarget.value === 'fill' && oppositeRaw ? bgTuple : fgTuple,
    colorPopoverTarget.value === 'fill' && oppositeRaw ? fgTuple : bgTuple,
  );
  const contrastLabel = ratio >= 4.5 ? 'Good contrast' : ratio >= 3.0 ? 'Large text OK' : 'Low contrast';
  const activeColorString = colorPopoverTarget.value === 'text' ? textColor.value : colorValue.value;

  return (
    <div
      ref={tooltipRef}
      class="editor-tooltip-overlay bk-et-root"
      onMouseDown$={(e) => e.stopPropagation()}
      style={`top: calc(${tooltip.y}px + 10px); left: ${Math.max(12, Math.min(tooltip.x - 160, 800))}px;`}
    >
      <div class="bk-et-bar">
        <span class="bk-et-type-label">
          {tooltip.propertyType === 'image' ? (
            <LuImage width={13} height={13} />
          ) : tooltip.propertyType === 'link' ? (
            <LuLink2 width={13} height={13} />
          ) : tooltip.propertyType === 'box' ? (
            <LuBoxSelect width={13} height={13} />
          ) : tooltip.propertyType === 'button' ? (
            <LuMousePointer2 width={13} height={13} />
          ) : tooltip.propertyType === 'color' ? (
            <LuScan width={13} height={13} />
          ) : (
            <LuType width={13} height={13} />
          )}
          <span>{formatPropertyLabel(tooltip.propertyType, tooltip.fieldName)}</span>
        </span>

        {hasTextStyles && (
          <>
            <div class="bk-et-divider" />
            <button
              type="button"
              onMouseDown$={(e) => e.preventDefault()}
              onClick$={() => handleTextStyle('weight', 'bold')}
              class={`bk-et-btn ${textWeight.value === 'bold' ? 'is-active' : ''}`}
              title="Bold"
            >
              <LuBold width={14} height={14} />
            </button>
            <button
              type="button"
              onMouseDown$={(e) => e.preventDefault()}
              onClick$={() => handleTextStyle('style', 'italic')}
              class={`bk-et-btn ${textStyle.value === 'italic' ? 'is-active' : ''}`}
              title="Italic"
            >
              <LuItalic width={14} height={14} />
            </button>

            <button
              type="button"
              onMouseDown$={(e) => e.preventDefault()}
              onClick$={() => toggleColorPopover('text')}
              class={`bk-et-btn ${colorPopoverTarget.value === 'text' ? 'is-active' : ''}`}
              title="Text Color"
            >
              <div class="bk-et-swatch-wrap">
                <div
                  class="bk-et-swatch-fill"
                  style={`background: ${getDisplayBackground(textColor.value, 'text', tooltip.defaultColor || 'var(--text-primary)')};`}
                />
              </div>
              <LuChevronDown width={12} height={12} style="opacity: 0.65;" />
            </button>
          </>
        )}

        {hasFillColor && (
          <>
            {!hasTextStyles && <div class="bk-et-divider" />}
            <button
              type="button"
              onMouseDown$={(e) => e.preventDefault()}
              onClick$={() => toggleColorPopover('fill')}
              class={`bk-et-btn ${colorPopoverTarget.value === 'fill' ? 'is-active' : ''}`}
              title={tooltip.propertyType === 'button' ? 'Button Fill Color' : tooltip.propertyType === 'box' ? 'Container Fill Color' : 'Color'}
            >
              <div class="bk-et-swatch-wrap">
                <div
                  class="bk-et-swatch-fill"
                  style={`background: ${getDisplayBackground(colorValue.value, tooltip.propertyType, tooltip.defaultBgColor)};`}
                />
              </div>
              <LuChevronDown width={12} height={12} style="opacity: 0.65;" />
            </button>
          </>
        )}

        {hasLinkOrImage && (
          <>
            <div class="bk-et-divider" />
            <button
              type="button"
              onMouseDown$={(e) => e.preventDefault()}
              onClick$={() => {
                colorPopoverTarget.value = null;
                showLinkInput.value = !showLinkInput.value;
              }}
              class={`bk-et-btn ${showLinkInput.value ? 'is-active' : ''}`}
              title={tooltip.propertyType === 'image' ? 'Image URL' : 'Edit Link'}
            >
              {tooltip.propertyType === 'image' ? <LuImage width={14} height={14} /> : <LuLink2 width={14} height={14} />}
            </button>
          </>
        )}

        <div class="bk-et-divider" />

        <button
          type="button"
          onMouseDown$={(e) => e.preventDefault()}
          onClick$={handleResetText}
          class="bk-et-btn is-muted"
          title="Reset to default"
        >
          <LuRotateCcw width={13} height={13} />
        </button>

        <button
          type="button"
          onClick$={() => props.onClose$()}
          class="bk-et-btn is-muted"
          title="Close"
        >
          <LuX width={14} height={14} />
        </button>
      </div>

      {/* Color Popover (Colors | Custom) */}
      {colorPopoverTarget.value !== null && (
        <div
          class={`bk-et-popover ${popoverFlipUp.value ? 'is-above' : 'is-below'}`}
          style={`transform: translateX(${popoverOffsetX.value}px);`}
        >
          <div class="bk-et-tab-row">
            <div class="bk-et-tabs">
              <button
                type="button"
                class={`bk-et-tab ${colorTab.value === 'colors' ? 'is-active' : ''}`}
                onClick$={() => { colorTab.value = 'colors'; }}
              >
                Colors
              </button>
              <button
                type="button"
                class={`bk-et-tab ${colorTab.value === 'custom' ? 'is-active' : ''}`}
                onClick$={() => { colorTab.value = 'custom'; }}
              >
                Custom
              </button>
            </div>
            {(tooltip.propertyType === 'button' || tooltip.propertyType === 'box') && (
              <span style="font-size: 11px; color: var(--text-secondary); padding-right: 4px;">
                {colorPopoverTarget.value === 'text' ? 'Text' : 'Fill'}
              </span>
            )}
          </div>

          {(tooltip.propertyType === 'button' || tooltip.propertyType === 'box') && (
            <div class="bk-et-target-pills">
              <button
                type="button"
                class={`bk-et-target-pill ${colorPopoverTarget.value === 'text' ? 'is-active' : ''}`}
                onClick$={() => toggleColorPopover('text')}
              >
                Text Color
              </button>
              <button
                type="button"
                class={`bk-et-target-pill ${colorPopoverTarget.value === 'fill' ? 'is-active' : ''}`}
                onClick$={() => toggleColorPopover('fill')}
              >
                {tooltip.propertyType === 'button' ? 'Button Fill' : 'Container Fill'}
              </button>
            </div>
          )}

          {colorTab.value === 'custom' ? (
            <>
              {/* 2D Saturation / Value Canvas */}
              <div
                ref={svBoxRef}
                class="bk-et-sv-box"
                style={`background: hsl(${hsv.h}, 100%, 50%);`}
                onPointerDown$={(e) => {
                  e.preventDefault();
                  dragMode.value = 'sv';
                  (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
                  updateSvAtPointer(e.clientX, e.clientY);
                }}
                onPointerMove$={(e) => {
                  if (dragMode.value === 'sv') updateSvAtPointer(e.clientX, e.clientY);
                }}
                onPointerUp$={(e) => {
                  if (dragMode.value === 'sv') {
                    dragMode.value = null;
                    (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
                  }
                }}
              >
                <div class="bk-et-sv-white" />
                <div class="bk-et-sv-black" />
                <div
                  class="bk-et-sv-thumb"
                  style={`left: ${hsv.s * 100}%; top: ${(1 - hsv.v) * 100}%; background: ${hexInput.value};`}
                />
              </div>

              {/* Hue + Opacity Sliders */}
              <div class="bk-et-sliders">
                <div
                  ref={hueTrackRef}
                  class="bk-et-track bk-et-hue-track"
                  onPointerDown$={(e) => {
                    e.preventDefault();
                    dragMode.value = 'hue';
                    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
                    updateHueAtPointer(e.clientX);
                  }}
                  onPointerMove$={(e) => {
                    if (dragMode.value === 'hue') updateHueAtPointer(e.clientX);
                  }}
                  onPointerUp$={(e) => {
                    if (dragMode.value === 'hue') {
                      dragMode.value = null;
                      (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
                    }
                  }}
                >
                  <div
                    class="bk-et-track-thumb"
                    style={`left: ${(hsv.h / 360) * 100}%; background: hsl(${hsv.h}, 100%, 50%);`}
                  />
                </div>

                <div
                  ref={alphaTrackRef}
                  class="bk-et-track bk-et-alpha-track"
                  onPointerDown$={(e) => {
                    e.preventDefault();
                    dragMode.value = 'alpha';
                    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
                    updateAlphaAtPointer(e.clientX);
                  }}
                  onPointerMove$={(e) => {
                    if (dragMode.value === 'alpha') updateAlphaAtPointer(e.clientX);
                  }}
                  onPointerUp$={(e) => {
                    if (dragMode.value === 'alpha') {
                      dragMode.value = null;
                      (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
                    }
                  }}
                >
                  <div
                    class="bk-et-alpha-overlay"
                    style={`background: linear-gradient(to right, rgba(${curR}, ${curG}, ${curB}, 0), rgba(${curR}, ${curG}, ${curB}, 1));`}
                  />
                  <div
                    class="bk-et-track-thumb"
                    style={`left: ${hsv.a * 100}%; background: ${formatColorOutput(curR, curG, curB, hsv.a)};`}
                  />
                </div>
              </div>

              {/* Unified Hex + Opacity Field */}
              <div class="bk-et-hex-box">
                <input
                  type="text"
                  value={hexInput.value}
                  aria-label="Hex color"
                  class="bk-et-input bk-et-hex-input"
                  onInput$={(e) => {
                    hexInput.value = (e.target as HTMLInputElement).value;
                  }}
                  onChange$={() => {
                    const parsed = hexToRgba(hexInput.value);
                    if (parsed) {
                      const [r, g, b] = parsed;
                      const [h, s, v] = rgbToHsv(r, g, b);
                      hsv.h = h;
                      hsv.s = s;
                      hsv.v = v;
                      commitHsvToActiveTarget();
                    }
                  }}
                  onKeyDown$={(e) => {
                    if (e.key === 'Enter') {
                      const parsed = hexToRgba(hexInput.value);
                      if (parsed) {
                        const [r, g, b] = parsed;
                        const [h, s, v] = rgbToHsv(r, g, b);
                        hsv.h = h;
                        hsv.s = s;
                        hsv.v = v;
                        commitHsvToActiveTarget();
                      }
                    }
                  }}
                />
                <div class="bk-et-divider" style="margin: 0;" />
                <div class="bk-et-alpha-wrap">
                  <input
                    type="text"
                    value={alphaInput.value}
                    aria-label="Opacity percentage"
                    class="bk-et-input bk-et-alpha-input"
                    onInput$={(e) => {
                      alphaInput.value = (e.target as HTMLInputElement).value.replace(/[^\d]/g, '');
                    }}
                    onChange$={() => {
                      const pct = clamp(parseInt(alphaInput.value || '100', 10), 0, 100);
                      hsv.a = pct / 100;
                      commitHsvToActiveTarget();
                    }}
                    onKeyDown$={(e) => {
                      if (e.key === 'Enter') {
                        const pct = clamp(parseInt(alphaInput.value || '100', 10), 0, 100);
                        hsv.a = pct / 100;
                        commitHsvToActiveTarget();
                      }
                    }}
                  />
                  <span class="bk-et-alpha-pct">%</span>
                </div>
              </div>

              {/* WCAG Contrast Footer */}
              <div class="bk-et-contrast">
                <div
                  class="bk-et-contrast-badge"
                  style={`background: rgb(${bgTuple[0]}, ${bgTuple[1]}, ${bgTuple[2]}); color: ${formatColorOutput(curR, curG, curB, hsv.a)};`}
                >
                  TT
                </div>
                <div class="bk-et-contrast-text">
                  <span>{contrastLabel}</span>
                  <span style="opacity: 0.65; font-size: 11px;">{ratio.toFixed(1)}:1</span>
                </div>
              </div>
            </>
          ) : (
            <>
              <div class="bk-et-swatch-grid">
                {CURATED_SWATCHES.map((swatch) => {
                  const isSel = activeColorString.toUpperCase() === swatch.toUpperCase();
                  const isLight = ['#F4F4F5', '#FFFFFF'].includes(swatch);
                  return (
                    <button
                      key={swatch}
                      type="button"
                      class="bk-et-preset-chip"
                      style={`background: ${swatch};`}
                      title={swatch}
                      onClick$={() => applyExplicitColor(swatch)}
                    >
                      {isSel && <LuCheck width={12} height={12} style={`color: ${isLight ? '#171512' : '#FFFFFF'};`} />}
                    </button>
                  );
                })}
              </div>

              <div class="bk-et-token-list">
                {THEME_TOKENS.map((tok) => {
                  const isSelected = (activeColorString || '') === tok.value;
                  return (
                    <button
                      key={tok.label}
                      type="button"
                      class={`bk-et-token-btn ${isSelected ? 'is-selected' : ''}`}
                      onClick$={() => applyExplicitColor(tok.value)}
                    >
                      <span style="display: flex; align-items: center; gap: 8px;">
                        <span class="bk-et-swatch-wrap" style="width: 14px; height: 14px;">
                          <span
                            class="bk-et-swatch-fill"
                            style={`background: ${tok.value || 'transparent'};`}
                          />
                        </span>
                        <span style="color: color-mix(in srgb, var(--text-primary) 80%, transparent);">{tok.label}</span>
                      </span>
                      {isSelected && <LuCheck width={13} height={13} style="color: var(--accent);" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* Link / Image URL Popover */}
      {hasLinkOrImage && showLinkInput.value && (
        <div
          class={`bk-et-popover bk-et-link-popover ${popoverFlipUp.value ? 'is-above' : 'is-below'}`}
          style={`transform: translateX(${popoverOffsetX.value}px);`}
        >
          <span style="font-size: 11px; font-weight: 500; color: var(--text-secondary); padding-left: 2px;">
            {tooltip.propertyType === 'image' ? 'Image Source URL' : 'Destination URL'}
          </span>
          <div class="bk-et-link-field-row">
            <div class="bk-et-link-box">
              <input
                type="text"
                value={inputValue.value}
                onInput$={(e) => { inputValue.value = (e.target as HTMLInputElement).value; }}
                onKeyDown$={(e) => {
                  if (e.key === 'Enter') handleSave('link');
                }}
                placeholder={tooltip.propertyType === 'image' ? 'https://...' : 'https:// or #section'}
                class="bk-et-input bk-et-link-input"
              />
            </div>
            <button
              type="button"
              class="bk-et-save-btn"
              onClick$={() => handleSave('link')}
            >
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
