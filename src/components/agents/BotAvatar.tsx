// src/components/agents/BotAvatar.tsx
// Deterministic SVG blob avatar seeded from bot id, or custom `imageUrl` when provided.
// Matches BOTS-spec §6 (unique organic SVG blobs without external mascot dependencies).

import { component$, useSignal } from "@builder.io/qwik";

const PALETTES: Array<[string, string, string]> = [
  ["#6366F1", "#A855F7", "#EEF2FF"],
  ["#F59E0B", "#EF4444", "#FFFBEB"],
  ["#10B981", "#06B6D4", "#ECFDF5"],
  ["#EC4899", "#8B5CF6", "#FDF2F8"],
  ["#3B82F6", "#14B8A6", "#EFF6FF"],
  ["#F97316", "#F59E0B", "#FFF7ED"],
];

const BLOB_PATHS = [
  "M30 8 C42 6, 54 16, 54 30 C54 44, 44 54, 30 54 C16 54, 6 44, 6 30 C6 15, 18 10, 30 8 Z",
  "M28 7 C43 7, 52 14, 53 28 C55 43, 45 53, 30 53 C14 53, 8 42, 7 29 C6 16, 15 7, 28 7 Z",
  "M32 7 C45 9, 53 19, 53 31 C53 45, 41 53, 28 53 C15 53, 7 43, 7 29 C7 16, 19 5, 32 7 Z",
  "M29 8 C44 6, 53 17, 54 30 C54 44, 43 54, 29 53 C15 52, 6 43, 7 28 C8 14, 17 9, 29 8 Z",
];

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export interface BotAvatarProps {
  botId: string;
  name?: string;
  imageUrl?: string | null;
  size?: number;
  rounded?: number;
}

export const BotAvatar = component$<BotAvatarProps>((props) => {
  const imgFailed = useSignal(false);
  const size = props.size ?? 38;
  const radius = props.rounded ?? Math.round(size * 0.3);
  const seed = hashSeed(props.botId || props.name || "bot");
  const [c1, c2, eyeBg] = PALETTES[seed % PALETTES.length];
  const blob = BLOB_PATHS[(seed >> 3) % BLOB_PATHS.length];
  const eyeStyle = (seed >> 6) % 3;
  const gradId = `botgrad_${seed.toString(36)}_${size}`;

  const cleanImg = (props.imageUrl || "").trim();
  if (cleanImg && !imgFailed.value) {
    return (
      <img
        src={cleanImg}
        alt={props.name || "Bot"}
        width={size}
        height={size}
        onError$={() => {
          imgFailed.value = true;
        }}
        style={`width:${size}px;height:${size}px;border-radius:${radius}px;object-fit:cover;flex-shrink:0;border:1px solid var(--border);background:var(--surface-1);display:block;`}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 60 60"
      fill="none"
      aria-label={props.name || "Bot avatar"}
      style={`width:${size}px;height:${size}px;border-radius:${radius}px;flex-shrink:0;display:block;background:var(--surface-1);border:1px solid var(--border);`}
    >
      <defs>
        <linearGradient id={gradId} x1="6" y1="6" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop stop-color={c1} />
          <stop offset="1" stop-color={c2} />
        </linearGradient>
      </defs>
      <path d={blob} fill={`url(#${gradId})`} />
      {eyeStyle === 0 ? (
        <>
          <circle cx="22.5" cy="28" r="3.4" fill={eyeBg} />
          <circle cx="37.5" cy="28" r="3.4" fill={eyeBg} />
          <path d="M24 37.5 Q30 41.5 36 37.5" stroke={eyeBg} stroke-width="2.4" stroke-linecap="round" fill="none" />
        </>
      ) : eyeStyle === 1 ? (
        <>
          <rect x="19" y="25" width="5.5" height="6.5" rx="2.75" fill={eyeBg} />
          <rect x="35.5" y="25" width="5.5" height="6.5" rx="2.75" fill={eyeBg} />
          <circle cx="30" cy="37.5" r="2.1" fill={eyeBg} opacity="0.9" />
        </>
      ) : (
        <>
          <path d="M19 28.5 Q22.5 24.5 26 28.5" stroke={eyeBg} stroke-width="2.6" stroke-linecap="round" fill="none" />
          <circle cx="37.5" cy="28" r="3.3" fill={eyeBg} />
          <path d="M23.5 37 Q30 40.5 36.5 37" stroke={eyeBg} stroke-width="2.3" stroke-linecap="round" fill="none" />
        </>
      )}
    </svg>
  );
});
