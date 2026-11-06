// src/components/pagex/LandingHeroSection.tsx
// ============================================================================
// Landing Hero Section Component
//
// Desktop & mobile landing hero section.
// Features:
// 1. Dynamic GitHub public repo release asset fetcher for the primary CTA
//    (auto-detects macOS ARM/x64, Windows, Linux AppImage/deb, Android APK).
// 2. High-contrast typography fully powered by design-system tokens.
// 3. Simple text title with primary text color.
// 4. Stable hover interaction on download button (no translateY/movement).
// 5. Borderless media container supporting both images and video (YouTube,
//    MP4, WebM, OGG).
// 6. 2rem additional top padding for an open, spacious editorial layout.
// 7. Full visual builder tooltip & inline editing support (page-section-guide).
// ============================================================================

import {
  component$,
  useSignal,
  useVisibleTask$,
  useComputed$,
  useStylesScoped$,
} from "@builder.io/qwik";
import { SiApple, SiLinux, SiAndroid } from "@qwikest/icons/simpleicons";
import { designSystem } from "~/lib/design-system";
import {
  detectUserOS,
  fetchLatestReleaseAsset,
  getFallbackDownloadUrl,
  getOSLabel,
  type DetectedOS,
} from "~/lib/github-release";

const { spacing, borderRadius, typography, shadows, transitions } = designSystem;

export interface LandingHeroSectionProps {
  data: any;
  order: number;
  previewMode?: boolean;
  editable?: boolean;
  onUpdate$?: any;
}

export const LandingHeroSectionSchema = [
  { name: "tagline", label: "Top Tagline", type: "text" },
  { name: "taglineColor", label: "Tagline Color", type: "text" },
  { name: "title", label: "Main Title", type: "textarea" },
  { name: "titleColor", label: "Title Color", type: "text" },
  { name: "subtitle", label: "Subtitle Description", type: "textarea" },
  { name: "subtitleColor", label: "Subtitle Color", type: "text" },
  { name: "primaryButtonText", label: "Download Button Label", type: "text" },
  { name: "primaryButtonTextColor", label: "Download Button Text Color", type: "text" },
  { name: "primaryButtonBgColor", label: "Download Button Background", type: "text" },
  { name: "primaryButtonUrl", label: "Download URL (Auto GitHub Release if blank)", type: "text" },
  { name: "secondaryButtonText", label: "Secondary Button Label", type: "text" },
  { name: "secondaryButtonTextColor", label: "Secondary Button Text Color", type: "text" },
  { name: "secondaryButtonBgColor", label: "Secondary Button Background", type: "text" },
  { name: "secondaryButtonUrl", label: "Secondary Button URL", type: "text" },
  { name: "mediaUrl", label: "Hero Media URL (Desktop)", type: "text" },
  { name: "tabletMediaUrl", label: "Hero Media URL (Tablet)", type: "text" },
  { name: "mobileMediaUrl", label: "Hero Media URL (Mobile)", type: "text" },
  { name: "trustText", label: "Trust Banner Text", type: "text" },
  { name: "trustTextColor", label: "Trust Banner Text Color", type: "text" },
  { name: "githubRepo", label: "GitHub Repo (owner/repo)", type: "text" },
  { name: "bgColor", label: "Section Background", type: "text" },
];

export const LandingHeroSectionDefaultData = {
  tagline: "Replace 20+ creator tools.",
  title: "Business platform<br />built for AI agents",
  subtitle:
    "Your profile, links, store, billing, accounts, subscribers, CRM, analytics, and content — all connected in one place where Agents writes, updates, and manages your entire business.",
  primaryButtonText: "Download Now",
  primaryButtonUrl: "",
  primaryButtonBgColor: "var(--button-primary-bg, #14161A)",
  primaryButtonTextColor: "var(--button-primary-text, #ffffff)",
  secondaryButtonText: "Talk to us",
  secondaryButtonUrl: "mailto:support@businesskit.io",
  secondaryButtonBgColor: "var(--surface-2, #FFFFFF)",
  secondaryButtonTextColor: "var(--text-primary, #000000)",
  mediaUrl:
    "https://cdn.prod.website-files.com/5b964cdb39ac8923aa9f2207/69e359de5eb9bbe5ec662c75_business-kit-ai-hero.avif",
  imageUrl:
    "https://cdn.prod.website-files.com/5b964cdb39ac8923aa9f2207/69e359de5eb9bbe5ec662c75_business-kit-ai-hero.avif",
  tabletMediaUrl: "",
  tabletImageUrl: "",
  mobileMediaUrl: "",
  mobileImageUrl: "",
  trustText: "One platform. All your tools. Your data, forever.",
  githubRepo: "businesskitai/businesskit",
  bgColor: "var(--surface-1, #F4F2ED)",
};

const getYoutubeEmbedUrl = (url: string) => {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11
    ? `https://www.youtube.com/embed/${match[2]}`
    : null;
};

const renderFormattedText = (text: string) => {
  if (!text) return null;
  const cleaned =
    typeof text === "string"
      ? text
          .replace(/<!--[\s\S]*?-->/g, "")
          .replace(/<br\s*\/?[^>]*>/gi, "<br>")
          .replace(/\r\n|\r|\n/g, "<br>")
          .replace(/<\/?(?:span|div|p)[^>]*>/gi, "")
          .replace(/<(?!\/?br\b)[^>]*>/gi, "")
          .trim()
      : text;
  if (typeof cleaned === "string" && /<br\s*\/?>/i.test(cleaned)) {
    const parts = cleaned.split(/<br\s*\/?>/i);
    return (
      <>
        {parts.map((part, index) => (
          <>
            {part}
            {index < parts.length - 1 && <br />}
          </>
        ))}
      </>
    );
  }
  return cleaned;
};

const renderMediaBoxContent = (url: string, alt: string, editable: boolean) => {
  const finalUrl = url || "https://placehold.co/1200x675?text=BusinessKit+Hero";
  const ytEmbed = getYoutubeEmbedUrl(finalUrl);
  if (ytEmbed) {
    return (
      <div style={{ width: "100%", position: "relative" }}>
        {editable && (
          <div style="position: absolute; inset: 0; z-index: 10; cursor: pointer;"></div>
        )}
        <iframe
          src={ytEmbed}
          style="width: 100%; border: none; border-radius: 1rem;"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullscreen
        />
      </div>
    );
  }
  if (finalUrl.match(/\.(mp4|webm|ogg)$/i)) {
    return (
      <video
        src={finalUrl}
        style="width: 100%; border: none; border-radius: 1rem;"
        controls={!editable}
      />
    );
  }
  return (
    <img
      src={finalUrl}
      width={1200}
      height={675}
      alt={alt}
      style={`cursor: ${editable ? "pointer" : "default"};`}
    />
  );
};

export const LandingHeroSection = component$<LandingHeroSectionProps>(
  ({ data: inputData, order, editable = false }) => {
    useStylesScoped$(`
      .landing-hero-root {
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        box-sizing: border-box;
      }
      .landing-hero-inner {
        width: 100%;
        max-width: 85rem;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
      }
      .landing-hero-tagline-pill {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: ${typography.sizes.xs};
        font-weight: ${typography.weights.semibold};
        letter-spacing: 0.08em;
        text-transform: uppercase;
        padding: 0.35rem 0.85rem;
        border-radius: ${borderRadius.pill};
        background: var(--surface-2, #FFFFFF);
        border: 1px solid var(--border, #D8D8D8);
        box-shadow: ${shadows.sm};
        margin-bottom: ${spacing.md};
      }
      .landing-hero-h1 {
        font-family: var(--font-serif, "BusinessKitSerif", "Playfair Display", Georgia, serif);
        font-size: clamp(2.25rem, 5vw, 4rem);
        font-weight: ${typography.weights.semibold};
        line-height: 1.15;
        letter-spacing: -0.015em;
        margin: 0 0 ${spacing.md} 0;
        padding: 0;
        color: var(--text-primary, #000000);
        max-width: 58rem;
        white-space: pre-line;
      }
      .landing-hero-sub {
        font-size: ${typography.sizes.lg};
        font-weight: ${typography.weights.regular};
        line-height: 1.6;
        margin: 0 0 ${spacing.xl} 0;
        padding: 0 ${spacing.md};
        max-width: 50rem;
      }
      .landing-hero-cta-group {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: ${spacing.md};
        flex-wrap: wrap;
        width: 100%;
        margin-bottom: ${spacing.xl};
      }
      .landing-hero-btn-primary {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.625rem;
        min-width: 15rem;
        height: 3rem;
        padding: 0 ${spacing.lg};
        border: none;
        border-radius: ${borderRadius.lg};
        font-size: ${typography.sizes.base};
        font-weight: ${typography.weights.semibold};
        text-decoration: none;
        cursor: pointer;
        box-shadow: ${shadows.sm};
        transition: opacity ${transitions.fast};
        transform: none !important;
      }
      .landing-hero-btn-primary:hover {
        opacity: 0.92;
        transform: none !important;
      }
      .landing-hero-btn-primary:active {
        opacity: 0.85;
        transform: none !important;
      }
      .landing-hero-btn-secondary {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        min-width: 9rem;
        height: 3rem;
        padding: 0 ${spacing.lg};
        border: 1px solid var(--border, #D8D8D8);
        border-radius: ${borderRadius.lg};
        font-size: ${typography.sizes.base};
        font-weight: ${typography.weights.semibold};
        text-decoration: none;
        cursor: pointer;
        transition: background-color ${transitions.fast}, opacity ${transitions.fast};
        transform: none !important;
      }
      .landing-hero-btn-secondary:hover {
        opacity: 0.92;
        transform: none !important;
      }
      .landing-hero-btn-secondary:active {
        opacity: 0.85;
        transform: none !important;
      }
      .landing-hero-media-box {
        width: 100%;
        max-width: 76rem;
        margin: ${spacing.md} auto ${spacing.lg} auto;
        border-radius: ${borderRadius.xl};
        border: none !important;
        outline: none !important;
        box-shadow: none !important;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
        background: transparent;
      }
      .landing-hero-media-box img,
      .landing-hero-media-box video,
      .landing-hero-media-box iframe {
        width: 100%;
        height: auto;
        max-height: 42rem;
        border: none !important;
        outline: none !important;
        border-radius: ${borderRadius.xl};
        display: block;
      }
      .landing-hero-media-box iframe {
        aspect-ratio: 16 / 9;
      }
      .landing-hero-media-desktop {
        width: 100%;
        display: flex;
        justify-content: center;
      }
      .landing-hero-media-tablet {
        width: 100%;
        display: none;
        justify-content: center;
      }
      .landing-hero-media-mobile {
        width: 100%;
        display: none;
        justify-content: center;
      }
      .landing-hero-trust-text {
        font-size: ${typography.sizes.sm};
        font-weight: ${typography.weights.medium};
        text-align: center;
        margin: 0;
        padding: 0;
        letter-spacing: 0.02em;
      }
      @media (min-width: 641px) and (max-width: 1024px) {
        .landing-hero-media-desktop.has-tablet-media {
          display: none !important;
        }
        .landing-hero-media-tablet {
          display: flex !important;
        }
      }
      @media (max-width: 768px) {
        .landing-hero-h1 {
          font-size: ${typography.sizes["3xl"]} !important;
        }
        .landing-hero-sub {
          font-size: ${typography.sizes.base} !important;
        }
        .landing-hero-cta-group {
          flex-direction: column;
          width: 100%;
        }
        .landing-hero-btn-primary,
        .landing-hero-btn-secondary {
          width: 100%;
          max-width: 20rem;
        }
        .landing-hero-media-desktop.has-mobile-media {
          display: none !important;
        }
        .landing-hero-media-mobile {
          display: flex !important;
        }
        .landing-hero-media-desktop.has-tablet-media:not(.has-mobile-media) {
          display: none !important;
        }
        .landing-hero-media-tablet.fallback-for-mobile {
          display: flex !important;
        }
      }
      :global([data-device-mode="tablet"]) .landing-hero-media-desktop.has-tablet-media {
        display: none !important;
      }
      :global([data-device-mode="tablet"]) .landing-hero-media-tablet {
        display: flex !important;
      }
      :global([data-device-mode="tablet"]) .landing-hero-media-mobile {
        display: none !important;
      }
      :global([data-device-mode="tablet"]) .landing-hero-h1 {
        font-size: 2.5rem !important;
      }
      :global([data-device-mode="tablet"]) .landing-hero-sub {
        font-size: 1.05rem !important;
      }

      :global([data-device-mode="mobile"]) .landing-hero-media-desktop.has-mobile-media,
      :global([data-device-mode="mobile"]) .landing-hero-media-desktop.has-tablet-media {
        display: none !important;
      }
      :global([data-device-mode="mobile"]) .landing-hero-media-mobile {
        display: flex !important;
      }
      :global([data-device-mode="mobile"]) .landing-hero-media-tablet.fallback-for-mobile {
        display: flex !important;
      }
      :global([data-device-mode="mobile"]) .landing-hero-h1 {
        font-size: 1.875rem !important;
        line-height: 1.15 !important;
        letter-spacing: -0.02em !important;
      }
      :global([data-device-mode="mobile"]) .landing-hero-sub {
        font-size: 0.95rem !important;
      }
      :global([data-device-mode="mobile"]) .landing-hero-cta-group {
        flex-direction: column !important;
        width: 100% !important;
        gap: 0.75rem !important;
      }
      :global([data-device-mode="mobile"]) .landing-hero-btn-primary,
      :global([data-device-mode="mobile"]) .landing-hero-btn-secondary {
        width: 100% !important;
        max-width: 20rem !important;
      }
    `);

    const data = Object.keys(inputData || {}).length === 0
      ? LandingHeroSectionDefaultData
      : { ...LandingHeroSectionDefaultData, ...inputData };

    const mediaUrl = data.mediaUrl || data.imageUrl || "";
    const tabletMediaUrl = data.tabletMediaUrl || data.tabletImageUrl || "";
    const mobileMediaUrl = data.mobileMediaUrl || data.mobileImageUrl || "";

    const detectedOs = useSignal<DetectedOS>("mac");
    const downloadUrl = useSignal<string>(
      data.primaryButtonUrl || getFallbackDownloadUrl("mac", data.githubRepo)
    );
    const releaseTagName = useSignal<string>("latest");
    const osLabel = useSignal<string>("macOS");

    // Fetch dynamic GitHub release asset for visitor's OS
    // eslint-disable-next-line qwik/no-use-visible-task
    useVisibleTask$(async () => {
      const os = detectUserOS();
      detectedOs.value = os;
      osLabel.value = getOSLabel(os);

      if (data.primaryButtonUrl && data.primaryButtonUrl.trim() !== "") {
        downloadUrl.value = data.primaryButtonUrl;
        return;
      }

      try {
        const release = await fetchLatestReleaseAsset(
          data.githubRepo || "businesskitai/businesskit",
          os
        );
        if (release && release.downloadUrl) {
          downloadUrl.value = release.downloadUrl;
          releaseTagName.value = release.tagName;
        }
      } catch {
        // Fallback already initialised
      }
    });

    const primaryLabel = useComputed$(() => {
      if (data.primaryButtonText && data.primaryButtonText !== "Download Now") {
        return data.primaryButtonText;
      }
      return `Download for ${osLabel.value}`;
    });

    // Derive display title (handles single 'title' or legacy titleLine1)
    const displayTitle = data.title ||
      (data.titleLine1 ? `${data.titleLine1} ${data.titleLine2Prefix || ''} ${data.titleLine2Suffix || ''}`.trim() : "Business platform<br />built for AI agents");

    return (
      <section
        class="landing-hero-root"
        style={{
          order: order,
          /* 7rem top padding (2rem extra), 1.5rem horizontal, 3rem bottom */
          padding: "7rem 1.5rem 3rem 1.5rem",
          background: data.bgColor || "var(--surface-1, #F4F2ED)",
        }}
      >
        <div class="landing-hero-inner">
          {/* Top Tagline */}
          {(data.tagline || editable) && (
            <div
              data-field="tagline"
              contentEditable={editable ? "true" : undefined}
              data-default-color="var(--text-primary)"
              class="landing-hero-tagline-pill"
              style={`
                color: ${data.taglineColor || "var(--text-primary, #000000)"};
                cursor: ${editable ? "text" : "default"};
              `}
            >
              {renderFormattedText(data.tagline || "Replace 20+ creator tools.")}
            </div>
          )}

          {/* Simple Text Top Title in Primary Color with <br> support */}
          <h1
            class="landing-hero-h1"
            data-field="title"
            contentEditable={editable ? "true" : undefined}
            data-default-color="var(--text-primary)"
            style={`
              color: ${data.titleColor || "var(--text-primary, #000000)"};
              background: ${data.titleHighlight || "transparent"};
              cursor: ${editable ? "text" : "default"};
            `}
          >
            {renderFormattedText(displayTitle)}
          </h1>

          {/* Subtitle */}
          {(data.subtitle || editable) && (
            <p
              data-field="subtitle"
              contentEditable={editable ? "true" : undefined}
              data-default-color="var(--text-secondary)"
              class="landing-hero-sub"
              style={`
                color: ${data.subtitleColor || "var(--text-secondary, #808080)"};
                background: ${data.subtitleHighlight || "transparent"};
                cursor: ${editable ? "text" : "default"};
              `}
            >
              {renderFormattedText(data.subtitle ||
                "Your profile, links, store, billing, accounts, subscribers, CRM, analytics, and content — all connected in one place where Agents writes, updates, and manages your entire business.")}
            </p>
          )}

          {/* Call to Actions (Dynamic GitHub Release Download + Secondary) */}
          <div class="landing-hero-cta-group">
            {/* Primary Download Button - No Movement on Hover */}
            <a
              data-field="primaryButtonText"
              data-element-type="button"
              data-link-field="primaryButtonUrl"
              data-color-field="primaryButtonBgColor"
              data-current-color={data.primaryButtonBgColor || "var(--button-primary-bg, #14161A)"}
              data-default-color="var(--button-primary-text, #ffffff)"
              data-default-bg="var(--button-primary-bg, #14161A)"
              href={!editable ? downloadUrl.value : "#"}
              onClick$={(e) => {
                if (editable) {
                  e.preventDefault();
                }
              }}
              target={!editable ? "_blank" : undefined}
              rel={!editable ? "noopener noreferrer" : undefined}
              class="landing-hero-btn-primary"
              style={`
                background: ${data.primaryButtonBgColor || "var(--button-primary-bg, #14161A)"};
                color: ${data.primaryButtonTextColor || "var(--button-primary-text, #ffffff)"};
                cursor: ${editable ? "pointer" : "pointer"};
              `}
              title={releaseTagName.value !== "latest" ? `BusinessKit ${releaseTagName.value}` : "Download BusinessKit"}
            >
              <span style={{ display: "inline-flex", alignItems: "center", flexShrink: 0 }}>
                {detectedOs.value === "mac" && (
                  <SiApple style={{ width: "1.2rem", height: "1.2rem" }} />
                )}
                {detectedOs.value === "windows" && (
                  <svg
                    viewBox="0 0 88 88"
                    width="17"
                    height="17"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M0 12.4l35.6-4.9.1 33.6-35.7.3V12.4zm35.7 33.1l-.1 34.6-35.6-4.9V45.5h35.7zm5.5-38.8L88 0v40.5l-46.8.5V6.7zm46.8 38.8V88L41.2 81.3V45.5H88z" />
                  </svg>
                )}
                {detectedOs.value === "linux" && (
                  <SiLinux style={{ width: "1.2rem", height: "1.2rem" }} />
                )}
                {detectedOs.value === "android" && (
                  <SiAndroid style={{ width: "1.2rem", height: "1.2rem" }} />
                )}
              </span>
              <span
                contentEditable={editable ? "true" : undefined}
                style={`cursor: ${editable ? "text" : "inherit"}; outline: none;`}
              >
                {primaryLabel.value}
              </span>
            </a>

            {/* Secondary CTA Button */}
            {(data.secondaryButtonText || editable) && (
              <a
                data-field="secondaryButtonText"
                data-element-type="button"
                data-link-field="secondaryButtonUrl"
                data-color-field="secondaryButtonBgColor"
                data-current-color={data.secondaryButtonBgColor || "var(--surface-2, #FFFFFF)"}
                data-default-color="var(--text-primary)"
                data-default-bg="var(--surface-2, #FFFFFF)"
                contentEditable={editable ? "true" : undefined}
                href={!editable ? data.secondaryButtonUrl || "#" : "#"}
                onClick$={(e) => {
                  if (editable) {
                    e.preventDefault();
                  }
                }}
                class="landing-hero-btn-secondary"
                style={`
                  background: ${data.secondaryButtonBgColor || "var(--surface-2, #FFFFFF)"};
                  color: ${data.secondaryButtonTextColor || "var(--text-primary, #000000)"};
                  cursor: ${editable ? "text" : "pointer"};
                `}
              >
                {data.secondaryButtonText || "Talk to us"}
              </a>
            )}
          </div>

          {/* Hero Media Box - Borderless, Supports Video & Image with Mobile/Tablet option */}
          {(mediaUrl || tabletMediaUrl || mobileMediaUrl || editable) && (() => {
            const hasTabletMedia = !!tabletMediaUrl;
            const hasMobileMedia = !!mobileMediaUrl;

            return (
              <div class="landing-hero-media-box">
                {/* Desktop Media */}
                <div
                  class={`landing-hero-media-desktop ${hasMobileMedia ? "has-mobile-media" : ""} ${hasTabletMedia ? "has-tablet-media" : ""}`}
                  data-field="mediaUrl"
                  data-element-type="image"
                >
                  {renderMediaBoxContent(mediaUrl, "BusinessKit Dashboard", editable)}
                </div>

                {/* Tablet Media */}
                {hasTabletMedia && (
                  <div
                    class={`landing-hero-media-tablet ${!hasMobileMedia ? "fallback-for-mobile" : ""}`}
                    data-field="tabletMediaUrl"
                    data-element-type="image"
                  >
                    {renderMediaBoxContent(tabletMediaUrl, "BusinessKit Dashboard Tablet View", editable)}
                  </div>
                )}

                {/* Mobile Media */}
                {hasMobileMedia && (
                  <div
                    class="landing-hero-media-mobile"
                    data-field="mobileMediaUrl"
                    data-element-type="image"
                  >
                    {renderMediaBoxContent(mobileMediaUrl, "BusinessKit Dashboard Mobile View", editable)}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Trust Banner Text */}
          {(data.trustText || editable) && (
            <p
              data-field="trustText"
              contentEditable={editable ? "true" : undefined}
              data-default-color="var(--text-primary)"
              class="landing-hero-trust-text"
              style={`
                color: ${data.trustTextColor || "var(--text-secondary, #808080)"};
                cursor: ${editable ? "text" : "default"};
              `}
            >
              {renderFormattedText(data.trustText || "One platform. All your tools. Your data, forever.")}
            </p>
          )}
        </div>
      </section>
    );
  }
);
