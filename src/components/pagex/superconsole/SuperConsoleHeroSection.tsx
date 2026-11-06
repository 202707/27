// src/components/pagex/superconsole/SuperConsoleHeroSection.tsx
// ============================================================================
// SuperConsole Theme - Hero Section Component
//
// Terminal/developer-first dark aesthetic hero section with:
// 1. High-contrast typography supporting <br> line breaks.
// 2. Dynamic OS-detected GitHub public release download CTA button.
// 3. Stable hover interaction (no movement on hover).
// 4. Full visual builder tooltip & inline editing support (page-section-guide).
// ============================================================================

import {
  component$,
  useSignal,
  useVisibleTask$,
  useComputed$,
  useStylesScoped$,
} from "@builder.io/qwik";
import { SiApple, SiLinux, SiAndroid } from "@qwikest/icons/simpleicons";
import {
  detectUserOS,
  fetchLatestReleaseAsset,
  getFallbackDownloadUrl,
  getOSLabel,
  type DetectedOS,
} from "~/lib/github-release";

export interface SuperConsoleHeroSectionProps {
  data: any;
  order: number;
  previewMode?: boolean;
  editable?: boolean;
  onUpdate$?: any;
}

export const SuperConsoleHeroSectionSchema = [
  { name: "title", label: "Main Headline", type: "text" },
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
  { name: "noteText", label: "Pricing / Microcopy Note", type: "text" },
  { name: "noteTextColor", label: "Note Text Color", type: "text" },
  { name: "githubRepo", label: "GitHub Repo (owner/repo)", type: "text" },
  { name: "bgColor", label: "Section Background", type: "text" },
];

export const SuperConsoleHeroSectionDefaultData = {
  title: "Where builders<br />run agents at scale.",
  titleColor: "#FAFAF7",
  subtitle:
    "Project-isolated credentials. Built-in scheduler. Any CLI.<br />One workspace where every agent knows exactly what it can touch — and nothing else.",
  subtitleColor: "#A1A1AA",
  primaryButtonText: "Download for Mac",
  primaryButtonUrl: "",
  primaryButtonBgColor: "#FAFAFA",
  primaryButtonTextColor: "#141413",
  secondaryButtonText: "Book a demo →",
  secondaryButtonUrl: "/contact",
  secondaryButtonBgColor: "transparent",
  secondaryButtonTextColor: "#E4E4E7",
  noteText: "Individual and team plans. Enterprise from $9/user/mo.",
  noteTextColor: "#71717A",
  githubRepo: "businesskitai/businesskit",
  bgColor: "#141413",
};

const renderFormattedText = (text: string) => {
  if (!text) return null;
  const cleaned =
    typeof text === "string"
      ? text
          .replace(/<!--[\s\S]*?-->/g, "")
          .replace(/<br\s*\/?[^>]*>/gi, "<br>")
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

export const SuperConsoleHeroSection = component$<SuperConsoleHeroSectionProps>(
  ({ data, editable = false }) => {
    useStylesScoped$(`
      .sc-hero {
        position: relative;
        display: flex;
        flex-direction: column;
        min-height: 85vh;
        overflow: hidden;
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        text-align: center;
        background: var(--sc-hero-bg, #141413);
        color: #FAFAF7;
        font-family: inherit;
        padding-top: 0;
      }

      .sc-hero-body {
        position: relative;
        z-index: 10;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        flex: 1;
        padding: 5rem 4rem 3rem 4rem;
        max-width: 1050px;
        margin: 0 auto;
      }

      @media (min-width: 641px) and (max-width: 1024px) {
        .sc-hero-body {
          padding: 5rem 2rem 3rem 2rem;
        }
        .sc-title {
          font-size: 2.5rem !important;
        }
      }

      @media (max-width: 640px) {
        .sc-hero-body {
          padding: 5rem 1rem 3rem 1rem;
        }
        .sc-title {
          font-size: 1.875rem !important;
          line-height: 1.15 !important;
        }
        .sc-subtitle {
          font-size: 0.95rem !important;
        }
        .sc-btn-group {
          flex-direction: column;
          width: 100%;
        }
        .sc-primary-btn, .sc-secondary-btn {
          width: 100%;
          max-width: 20rem;
        }
      }

      :global([data-device-mode="tablet"]) .sc-hero-body {
        padding-top: 5rem !important;
        padding-bottom: 3rem !important;
        padding-left: 2rem !important;
        padding-right: 2rem !important;
      }
      :global([data-device-mode="tablet"]) .sc-title {
        font-size: 2.5rem !important;
      }
      :global([data-device-mode="tablet"]) .sc-subtitle {
        font-size: 1.05rem !important;
      }

      :global([data-device-mode="mobile"]) .sc-hero-body {
        padding-top: 5rem !important;
        padding-bottom: 3rem !important;
        padding-left: 1rem !important;
        padding-right: 1rem !important;
      }
      :global([data-device-mode="mobile"]) .sc-title {
        font-size: 1.875rem !important;
        line-height: 1.15 !important;
        letter-spacing: -0.02em !important;
      }
      :global([data-device-mode="mobile"]) .sc-subtitle {
        font-size: 0.95rem !important;
      }
      :global([data-device-mode="mobile"]) .sc-btn-group {
        flex-direction: column !important;
        width: 100% !important;
        gap: 0.75rem !important;
      }
      :global([data-device-mode="mobile"]) .sc-primary-btn,
      :global([data-device-mode="mobile"]) .sc-secondary-btn {
        width: 100% !important;
        max-width: 100% !important;
        box-sizing: border-box !important;
        justify-content: center !important;
      }

      .sc-title {
        font-size: clamp(2.5rem, 5.5vw, 4.5rem);
        font-weight: 600;
        line-height: 1.08;
        letter-spacing: -0.03em;
        margin: 0 0 1.5rem;
        white-space: pre-line;
      }

      .sc-subtitle {
        font-size: clamp(1.1rem, 2vw, 1.35rem);
        line-height: 1.6;
        margin: 0 auto 2.5rem;
        max-width: 48rem;
        white-space: pre-line;
      }

      .sc-btn-group {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 1rem;
      }

      .sc-primary-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.6rem;
        height: 3.25rem;
        padding: 0 2rem;
        border-radius: 0.375rem;
        font-size: 1rem;
        font-weight: 600;
        letter-spacing: -0.01em;
        text-decoration: none;
        border: none;
        cursor: pointer;
        transition: opacity 0.15s ease;
        transform: none !important;
      }
      .sc-primary-btn:hover {
        opacity: 0.92;
        transform: none !important;
      }

      .sc-secondary-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.6rem;
        height: 3.25rem;
        padding: 0 2rem;
        border-radius: 0.375rem;
        font-size: 1rem;
        font-weight: 600;
        letter-spacing: -0.01em;
        text-decoration: none;
        border: 1px solid rgba(255, 255, 255, 0.15);
        cursor: pointer;
        transition: all 0.15s ease;
        transform: none !important;
      }
      .sc-secondary-btn:hover {
        border-color: rgba(255, 255, 255, 0.35);
        background: rgba(255, 255, 255, 0.05);
        transform: none !important;
      }

      .sc-note {
        margin-top: 2rem;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.875rem;
        letter-spacing: 0.01em;
      }
    `);

    const userOS = useSignal<DetectedOS>("mac");
    const dynamicDownloadUrl = useSignal<string>("");
    const dynamicAssetLabel = useSignal<string>("");

    // eslint-disable-next-line qwik/no-use-visible-task
    useVisibleTask$(async () => {
      const detected = detectUserOS();
      userOS.value = detected;

      if (!data?.primaryButtonUrl) {
        const repo = data?.githubRepo || "businesskitai/businesskit";
        const asset = await fetchLatestReleaseAsset(repo, detected);
        if (asset) {
          dynamicDownloadUrl.value = asset.downloadUrl;
          dynamicAssetLabel.value = `Download for ${getOSLabel(detected)}`;
        } else {
          dynamicDownloadUrl.value = getFallbackDownloadUrl(detected);
          dynamicAssetLabel.value = `Download for ${getOSLabel(detected)}`;
        }
      }
    });

    const activeDownloadUrl = useComputed$(() => {
      if (data?.primaryButtonUrl) return data.primaryButtonUrl;
      if (dynamicDownloadUrl.value) return dynamicDownloadUrl.value;
      return getFallbackDownloadUrl(userOS.value);
    });

    const downloadButtonText = useComputed$(() => {
      if (data?.primaryButtonText && data?.primaryButtonText !== "Download for Mac") {
        return data.primaryButtonText;
      }
      if (dynamicAssetLabel.value) return dynamicAssetLabel.value;
      if (data?.primaryButtonText) return data.primaryButtonText;
      return `Download for ${getOSLabel(userOS.value)}`;
    });

    return (
      <section
        class="sc-hero"
        style={{
          "--sc-hero-bg": data.bgColor || "#141413",
        }}
        data-field="bgColor"
        data-element-type="box"
        data-default-bg="#141413"
      >
        {/* Hero Body */}
        <div class="sc-hero-body">
          <h1
            class="sc-title"
            data-field="title"
            data-default-color="#FAFAF7"
            style={{
              color: data.titleColor || "#FAFAF7",
              cursor: editable ? "text" : "default",
            }}
          >
            {renderFormattedText(
              data.title || "Where builders<br />run agents at scale."
            )}
          </h1>

          <p
            class="sc-subtitle"
            data-field="subtitle"
            data-default-color="#A1A1AA"
            style={{
              color: data.subtitleColor || "#A1A1AA",
              cursor: editable ? "text" : "default",
            }}
          >
            {renderFormattedText(
              data.subtitle ||
                "Project-isolated credentials. Built-in scheduler. Any CLI.<br />One workspace where every agent knows exactly what it can touch — and nothing else."
            )}
          </p>

          <div class="sc-btn-group">
            <a
              href={!editable ? activeDownloadUrl.value : "#"}
              onClick$={(e) => editable && e.preventDefault()}
              class="sc-primary-btn"
              data-field="primaryButtonText"
              data-element-type="button"
              data-link-field="primaryButtonUrl"
              data-color-field="primaryButtonBgColor"
              data-current-color={data.primaryButtonBgColor || "#FAFAFA"}
              data-default-color="#141413"
              data-default-bg="#FAFAFA"
              style={{
                background: data.primaryButtonBgColor || "#FAFAFA",
                color: data.primaryButtonTextColor || "#141413",
                cursor: editable ? "text" : "pointer",
              }}
            >
              {userOS.value === "mac" && <SiApple style="font-size: 1.15rem;" />}
              {userOS.value === "linux" && <SiLinux style="font-size: 1.15rem;" />}
              {userOS.value === "android" && <SiAndroid style="font-size: 1.15rem;" />}
              <span>{downloadButtonText.value}</span>
            </a>

            <a
              href={!editable ? (data.secondaryButtonUrl || "/contact") : "#"}
              onClick$={(e) => editable && e.preventDefault()}
              class="sc-secondary-btn"
              data-field="secondaryButtonText"
              data-element-type="button"
              data-link-field="secondaryButtonUrl"
              data-color-field="secondaryButtonBgColor"
              data-current-color={data.secondaryButtonBgColor || "transparent"}
              data-default-color="#E4E4E7"
              data-default-bg="transparent"
              style={{
                background: data.secondaryButtonBgColor || "transparent",
                color: data.secondaryButtonTextColor || "#E4E4E7",
                cursor: editable ? "text" : "pointer",
              }}
            >
              <span>{data.secondaryButtonText || "Book a demo →"}</span>
            </a>
          </div>

          <p
            class="sc-note"
            data-field="noteText"
            data-default-color="#71717A"
            style={{
              color: data.noteTextColor || "#71717A",
              cursor: editable ? "text" : "default",
            }}
          >
            {data.noteText || "Individual and team plans. Enterprise from $9/user/mo."}
          </p>
        </div>
      </section>
    );
  }
);
