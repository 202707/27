// src/lib/app-themes.ts
//
// WHAT:  Multi-color brand theme presets and DOM/localStorage helpers for BusinessKit.
// HOW:   Defines 6 big-brand inspired palettes (Stripe, Shopify, Anthropic, Coinbase,
//        Airbnb, Slack) with Light + Dark mode tokens applied via [data-color-theme]
//        and [data-theme] on <html>, persisted in localStorage ("bk-color-theme").
//        Zero DB or business logic — pure UI helper constants.

export type AppThemeMode = "light" | "dark";

export type AppBrandThemeId =
  | "stripe"
  | "shopify"
  | "anthropic"
  | "coinbase"
  | "airbnb"
  | "slack"
  | "tesla"
  | "amazon";

export type AppColorThemeId = "default" | AppBrandThemeId;

export interface BrandThemePreviewTokens {
  surface1: string;
  surface2: string;
  surface3: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  secondaryAccent: string;
  buttonBg?: string;
  buttonText?: string;
  sidebarBg: string;
  sidebarActiveBg: string;
}

export interface BrandThemeOption {
  id: AppBrandThemeId;
  name: string;
  brandInspiredBy: string;
  tagline: string;
  swatches: readonly [string, string, string, string];
  light: BrandThemePreviewTokens;
  dark: BrandThemePreviewTokens;
}

export const COLOR_THEME_STORAGE_KEY = "bk-color-theme";
export const MODE_THEME_STORAGE_KEY = "bk-theme";

export const APP_BRAND_THEMES: readonly BrandThemeOption[] = [
  {
    id: "stripe",
    name: "Indigo Pulse",
    brandInspiredBy: "Stripe",
    tagline: "Crisp slate surfaces paired with electric indigo and mint.",
    swatches: ["#635BFF", "#00D4B6", "#0A2540", "#F4F7FB"],
    light: {
      surface1: "#F4F7FB",
      surface2: "#FFFFFF",
      surface3: "#EEF2F9",
      border: "#DCE3EE",
      textPrimary: "#0A2540",
      textSecondary: "#425466",
      accent: "#635BFF",
      secondaryAccent: "#00B894",
      sidebarBg: "#FFFFFF",
      sidebarActiveBg: "rgba(99, 91, 255, 0.12)",
    },
    dark: {
      surface1: "#0F1624",
      surface2: "#172033",
      surface3: "#1E2940",
      border: "#26334D",
      textPrimary: "#F8FAFC",
      textSecondary: "#94A3B8",
      accent: "#7A73FF",
      secondaryAccent: "#00D4B6",
      sidebarBg: "#131B2C",
      sidebarActiveBg: "rgba(122, 115, 255, 0.18)",
    },
  },
  {
    id: "shopify",
    name: "Commerce Emerald",
    brandInspiredBy: "Shopify",
    tagline: "Fresh sage-neutral workspace with rich emerald and lime highlights.",
    swatches: ["#008060", "#95BF47", "#11221B", "#F3F7F4"],
    light: {
      surface1: "#F3F7F4",
      surface2: "#FFFFFF",
      surface3: "#EAF2ED",
      border: "#D5E2DA",
      textPrimary: "#11221B",
      textSecondary: "#4B6358",
      accent: "#008060",
      secondaryAccent: "#7AB55C",
      sidebarBg: "#FFFFFF",
      sidebarActiveBg: "rgba(0, 128, 96, 0.11)",
    },
    dark: {
      surface1: "#111A16",
      surface2: "#18241E",
      surface3: "#203028",
      border: "#293D33",
      textPrimary: "#F2F7F4",
      textSecondary: "#96B0A3",
      accent: "#00A47C",
      secondaryAccent: "#95BF47",
      sidebarBg: "#15201B",
      sidebarActiveBg: "rgba(0, 164, 124, 0.18)",
    },
  },
  {
    id: "anthropic",
    name: "Warm Terracotta",
    brandInspiredBy: "Anthropic",
    tagline: "Editorial parchment tones with signature terracotta and warm clay.",
    swatches: ["#C6613F", "#D97757", "#1F1D1A", "#F5F2EB"],
    light: {
      surface1: "#F5F2EB",
      surface2: "#FFFDF9",
      surface3: "#EDE9DF",
      border: "#DFD9CD",
      textPrimary: "#1F1D1A",
      textSecondary: "#6B655D",
      accent: "#C6613F",
      secondaryAccent: "#D97757",
      sidebarBg: "#FCFBF7",
      sidebarActiveBg: "rgba(198, 97, 63, 0.12)",
    },
    dark: {
      surface1: "#1B1917",
      surface2: "#262320",
      surface3: "#312D29",
      border: "#3D3833",
      textPrimary: "#FAF7F2",
      textSecondary: "#A8A095",
      accent: "#D97757",
      secondaryAccent: "#E5987B",
      sidebarBg: "#211F1C",
      sidebarActiveBg: "rgba(217, 119, 87, 0.18)",
    },
  },
  {
    id: "coinbase",
    name: "Cobalt Velocity",
    brandInspiredBy: "Coinbase",
    tagline: "High-clarity cool ice surfaces with bold cobalt and sky accents.",
    swatches: ["#0052FF", "#38BDF8", "#0A0B0D", "#F3F6FC"],
    light: {
      surface1: "#F3F6FC",
      surface2: "#FFFFFF",
      surface3: "#EBF0FA",
      border: "#D8E0EF",
      textPrimary: "#0A0B0D",
      textSecondary: "#5B616E",
      accent: "#0052FF",
      secondaryAccent: "#0EA5E9",
      sidebarBg: "#FFFFFF",
      sidebarActiveBg: "rgba(0, 82, 255, 0.11)",
    },
    dark: {
      surface1: "#0D111A",
      surface2: "#141B29",
      surface3: "#1C2538",
      border: "#24314A",
      textPrimary: "#F5F8FF",
      textSecondary: "#8E9BB3",
      accent: "#3B82F6",
      secondaryAccent: "#38BDF8",
      sidebarBg: "#111723",
      sidebarActiveBg: "rgba(59, 130, 246, 0.18)",
    },
  },
  {
    id: "airbnb",
    name: "Rausch Coral",
    brandInspiredBy: "Airbnb",
    tagline: "Warm blush canvas with vibrant coral rose and sunset amber.",
    swatches: ["#FF385C", "#FF7A59", "#222222", "#FAF5F6"],
    light: {
      surface1: "#FAF5F6",
      surface2: "#FFFFFF",
      surface3: "#F5ECEE",
      border: "#E8DCDF",
      textPrimary: "#222222",
      textSecondary: "#717171",
      accent: "#E0284B",
      secondaryAccent: "#FF7A59",
      sidebarBg: "#FFFFFF",
      sidebarActiveBg: "rgba(224, 40, 75, 0.11)",
    },
    dark: {
      surface1: "#1B1417",
      surface2: "#251C20",
      surface3: "#31242A",
      border: "#3E2D34",
      textPrimary: "#FDF8F9",
      textSecondary: "#B09CA3",
      accent: "#FF385C",
      secondaryAccent: "#FF7A59",
      sidebarBg: "#20181C",
      sidebarActiveBg: "rgba(255, 56, 92, 0.18)",
    },
  },
  {
    id: "slack",
    name: "Aubergine Spectrum",
    brandInspiredBy: "Slack",
    tagline: "Deep plum anchor paired with cyan, emerald, and gold status hues.",
    swatches: ["#611F69", "#36C5F0", "#2EB67D", "#ECB22E"],
    light: {
      surface1: "#F7F4F9",
      surface2: "#FFFFFF",
      surface3: "#EFEAF3",
      border: "#E0D8E6",
      textPrimary: "#1D1C1D",
      textSecondary: "#616061",
      accent: "#611F69",
      secondaryAccent: "#2EB67D",
      sidebarBg: "#FFFFFF",
      sidebarActiveBg: "rgba(97, 31, 105, 0.11)",
    },
    dark: {
      surface1: "#18131C",
      surface2: "#221B28",
      surface3: "#2D2435",
      border: "#3B2E45",
      textPrimary: "#F8F5FA",
      textSecondary: "#A69BB0",
      accent: "#9B4DCA",
      secondaryAccent: "#36C5F0",
      sidebarBg: "#1D1723",
      sidebarActiveBg: "rgba(155, 77, 202, 0.20)",
    },
  },
  {
    id: "tesla",
    name: "Velocity Crimson",
    brandInspiredBy: "Tesla",
    tagline: "Precision steel surfaces with iconic crimson red and carbon contrast.",
    swatches: ["#E82127", "#393C41", "#111215", "#F4F5F7"],
    light: {
      surface1: "#F4F5F7",
      surface2: "#FFFFFF",
      surface3: "#EAECEF",
      border: "#D8DCE3",
      textPrimary: "#171A20",
      textSecondary: "#5C5E62",
      accent: "#E82127",
      secondaryAccent: "#393C41",
      sidebarBg: "#FFFFFF",
      sidebarActiveBg: "rgba(232, 33, 39, 0.11)",
    },
    dark: {
      surface1: "#111215",
      surface2: "#191B20",
      surface3: "#22252C",
      border: "#2C303A",
      textPrimary: "#F4F5F7",
      textSecondary: "#9CA3AF",
      accent: "#F23036",
      secondaryAccent: "#94A3B8",
      sidebarBg: "#15171C",
      sidebarActiveBg: "rgba(242, 48, 54, 0.18)",
    },
  },
  {
    id: "amazon",
    name: "Prime Amber",
    brandInspiredBy: "Amazon",
    tagline: "Squid-ink navy tones paired with signature amber orange and Prime blue.",
    swatches: ["#FF9900", "#232F3E", "#146EB4", "#F5F7F9"],
    light: {
      surface1: "#F4F6F8",
      surface2: "#FFFFFF",
      surface3: "#EAEEF2",
      border: "#D5DCE4",
      textPrimary: "#0F1111",
      textSecondary: "#565959",
      accent: "#C75D00",
      secondaryAccent: "#146EB4",
      buttonBg: "#FF9900",
      buttonText: "#111827",
      sidebarBg: "#FFFFFF",
      sidebarActiveBg: "rgba(255, 153, 0, 0.14)",
    },
    dark: {
      surface1: "#0F141B",
      surface2: "#171F2A",
      surface3: "#202B3A",
      border: "#2B384B",
      textPrimary: "#F3F6FA",
      textSecondary: "#9AA8BA",
      accent: "#FF9900",
      secondaryAccent: "#38BDF8",
      buttonBg: "#FF9900",
      buttonText: "#111827",
      sidebarBg: "#131921",
      sidebarActiveBg: "rgba(255, 153, 0, 0.18)",
    },
  },
] as const;

const VALID_COLOR_THEMES = new Set<string>([
  "default",
  ...APP_BRAND_THEMES.map((t) => t.id),
]);

export function normalizeAppColorTheme(raw: unknown): AppColorThemeId {
  if (typeof raw === "string" && VALID_COLOR_THEMES.has(raw)) {
    return raw as AppColorThemeId;
  }
  return "default";
}

export function applyAppColorTheme(themeId: AppColorThemeId): void {
  if (typeof document === "undefined") return;
  if (themeId === "default") {
    document.documentElement.removeAttribute("data-color-theme");
  } else {
    document.documentElement.setAttribute("data-color-theme", themeId);
  }
}

export function applyAppThemeMode(mode: AppThemeMode): void {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", mode);
}
