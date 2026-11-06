// src/components/pagex/superconsole/SuperConsoleNavbarSection.tsx
// ============================================================================
// SuperConsole Theme - Standalone Navbar Section Component
//
// Developer/terminal dark aesthetic top navigation bar featuring:
// 1. Brand logo & title with fallback terminal prompt icon.
// 2. Configurable navigation links + Login shortcut.
// 3. CTA button (Download / Get Started) with dynamic OS GitHub release detection.
// 4. Mobile responsive toggle menu.
// 5. Full visual builder tooltip & inline editing support (page-section-guide).
// ============================================================================

import {
  component$,
  useSignal,
  useVisibleTask$,
  useComputed$,
  useStylesScoped$,
} from "@builder.io/qwik";
import {
  detectUserOS,
  fetchLatestReleaseAsset,
  getFallbackDownloadUrl,
  type DetectedOS,
} from "~/lib/github-release";

export interface SuperConsoleNavbarSectionProps {
  data: any;
  order?: number;
  previewMode?: boolean;
  editable?: boolean;
  onUpdate$?: any;
}

export const SuperConsoleNavbarSectionSchema = [
  { name: "brandName", label: "Brand Name", type: "text" },
  { name: "brandLogoUrl", label: "Brand Logo Image URL", type: "text" },
  { name: "loginText", label: "Login Link Text", type: "text" },
  { name: "loginUrl", label: "Login Link URL", type: "text" },
  { name: "ctaText", label: "CTA Button Text", type: "text" },
  { name: "ctaUrl", label: "CTA Button URL (Leave blank for auto GitHub release)", type: "text" },
  { name: "ctaBgColor", label: "CTA Button Background", type: "text" },
  { name: "ctaTextColor", label: "CTA Button Text Color", type: "text" },
  { name: "githubRepo", label: "GitHub Repo (owner/repo)", type: "text" },
  { name: "bgColor", label: "Navbar Background Color", type: "text" },
  { name: "borderColor", label: "Border Bottom Color", type: "text" },
  { name: "isSticky", label: "Sticky Navigation", type: "boolean" },
  {
    name: "links",
    label: "Navigation Links",
    type: "array",
    fields: [
      { name: "label", label: "Link Label", type: "text" },
      { name: "url", label: "Link URL", type: "text" },
    ],
  },
];

export const SuperConsoleNavbarSectionDefaultData = {
  brandName: "SuperConsole",
  brandLogoUrl: "",
  loginText: "Login",
  loginUrl: "/login",
  ctaText: "Download",
  ctaUrl: "",
  ctaBgColor: "transparent",
  ctaTextColor: "#FAF9F5",
  githubRepo: "businesskitai/businesskit",
  bgColor: "#141413",
  borderColor: "rgba(255, 255, 255, 0.1)",
  isSticky: false,
  links: [],
};

export const SuperConsoleNavbarSection = component$<SuperConsoleNavbarSectionProps>(
  ({ data, editable = false }) => {
    useStylesScoped$(`
      .sc-navbar-section {
        position: relative;
        z-index: 1;
        width: 100%;
        background: var(--sc-nav-bg, #141413);
        border-bottom: 1px solid var(--sc-nav-border, rgba(255, 255, 255, 0.1));
        font-family: inherit;
      }

      .sc-navbar-section.sticky-nav {
        position: sticky;
        top: 0;
        z-index: 30;
        backdrop-filter: blur(12px);
      }

      .sc-nav-wrapper {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 1.25rem 4rem;
        max-width: 1400px;
        margin: 0 auto;
      }

      @media (min-width: 641px) and (max-width: 1024px) {
        .sc-nav-wrapper {
          padding: 1.25rem 2rem;
        }
      }

      @media (max-width: 640px) {
        .sc-nav-wrapper {
          padding: 1rem 1rem;
        }
      }

      :global([data-device-mode="tablet"]) .sc-nav-wrapper {
        padding-left: 2rem !important;
        padding-right: 2rem !important;
      }

      :global([data-device-mode="mobile"]) .sc-nav-wrapper {
        padding-left: 1rem !important;
        padding-right: 1rem !important;
      }
      :global([data-device-mode="mobile"]) .sc-nav-menu {
        display: none !important;
      }
      :global([data-device-mode="mobile"]) .sc-mobile-toggle {
        display: block !important;
      }

      .sc-nav-brand {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        text-decoration: none;
        color: #FFFFFF;
      }

      .sc-nav-logo-box {
        width: 2rem;
        height: 2rem;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 0.5rem;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: #D97757;
        flex-shrink: 0;
      }

      .sc-nav-brand-title {
        font-weight: 700;
        font-size: 1.25rem;
        letter-spacing: -0.02em;
        color: #FFFFFF;
      }

      .sc-nav-menu {
        display: flex;
        align-items: center;
        gap: 1.5rem;
      }

      .sc-nav-link {
        font-size: 0.875rem;
        font-weight: 500;
        color: #B0AEA5;
        text-decoration: none;
        transition: color 0.15s ease;
      }
      .sc-nav-link:hover {
        color: #FAF9F5;
      }

      .sc-nav-cta {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 0.875rem;
        font-weight: 500;
        padding: 0.45rem 1rem;
        border-radius: 0.375rem;
        border: 1px solid rgba(255, 255, 255, 0.15);
        color: #FAF9F5;
        background: transparent;
        text-decoration: none;
        transition: all 0.15s ease;
        transform: none !important;
        cursor: pointer;
      }
      .sc-nav-cta:hover {
        border-color: rgba(255, 255, 255, 0.35);
        background: rgba(255, 255, 255, 0.05);
        transform: none !important;
      }

      .sc-mobile-toggle {
        display: none;
        background: transparent;
        border: 1px solid rgba(255, 255, 255, 0.15);
        color: #FAF9F5;
        border-radius: 0.375rem;
        padding: 0.4rem 0.6rem;
        cursor: pointer;
      }

      .sc-mobile-menu {
        display: flex;
        flex-direction: column;
        gap: 1rem;
        padding: 1.25rem 2rem 1.75rem;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
        background: #141413;
      }

      @media (max-width: 768px) {
        .sc-nav-wrapper {
          padding: 1rem 1.25rem;
        }
        .sc-nav-menu {
          display: none;
        }
        .sc-mobile-toggle {
          display: block;
        }
      }
    `);

    const userOS = useSignal<DetectedOS>("mac");
    const dynamicDownloadUrl = useSignal<string>("");
    const isMobileMenuOpen = useSignal<boolean>(false);

    // eslint-disable-next-line qwik/no-use-visible-task
    useVisibleTask$(async () => {
      const detected = detectUserOS();
      userOS.value = detected;

      if (!data?.ctaUrl) {
        const repo = data?.githubRepo || "businesskitai/businesskit";
        const asset = await fetchLatestReleaseAsset(repo, detected);
        if (asset) {
          dynamicDownloadUrl.value = asset.downloadUrl;
        } else {
          dynamicDownloadUrl.value = getFallbackDownloadUrl(detected);
        }
      }
    });

    const activeCtaUrl = useComputed$(() => {
      if (data?.ctaUrl) return data.ctaUrl;
      if (dynamicDownloadUrl.value) return dynamicDownloadUrl.value;
      return getFallbackDownloadUrl(userOS.value);
    });

    const isSticky = !editable && Boolean(data?.isSticky);
    const navLinks = Array.isArray(data?.links) ? data.links : [];

    return (
      <header
        role="banner"
        itemScope
        itemType="https://schema.org/WPHeader"
        class={`sc-navbar-section ${isSticky ? "sticky-nav" : ""}`}
        style={{
          "--sc-nav-bg": data.bgColor || "#141413",
          "--sc-nav-border": data.borderColor || "rgba(255, 255, 255, 0.1)",
        }}
        data-field="bgColor"
        data-element-type="box"
        data-default-bg="#141413"
      >
        <div class="sc-nav-wrapper">
          {/* Brand Logo & Name */}
          <a
            href={editable ? "javascript:void(0)" : (data.brandUrl || "/")}
            preventdefault:click={editable}
            class="sc-nav-brand"
            onClick$={(e) => {
              if (editable) {
                e.preventDefault();
              }
            }}
          >
            <div
              class="sc-nav-logo-box"
              data-field="brandLogoUrl"
              data-element-type="image"
              style={{ cursor: editable ? "pointer" : "default" }}
            >
              {data.brandLogoUrl ? (
                <img
                  src={data.brandLogoUrl}
                  alt={data.brandName || "Logo"}
                  width={28}
                  height={28}
                  style="object-fit: contain;"
                />
              ) : (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.5"
                >
                  <polyline points="4 17 10 11 4 5" />
                  <line x1="12" y1="19" x2="20" y2="19" />
                </svg>
              )}
            </div>
            <span
              class="sc-nav-brand-title"
              data-field="brandName"
              data-default-color="#FFFFFF"
              contentEditable={editable ? "true" : undefined}
              style={{
                color: data.brandNameColor || "#FFFFFF",
                cursor: editable ? "text" : "pointer",
              }}
            >
              {data.brandName || "SuperConsole"}
            </span>
          </a>

          {/* Desktop Links & Actions */}
          <nav
            class="sc-nav-menu"
            role="navigation"
            aria-label="Main Navigation"
            itemScope
            itemType="https://schema.org/SiteNavigationElement"
          >
            {navLinks.map((link: any, idx: number) => (
              <a
                key={idx}
                href={editable ? "javascript:void(0)" : (link.url || "#")}
                preventdefault:click={editable}
                onClick$={(e) => {
                  if (editable) {
                    e.preventDefault();
                  }
                }}
                class="sc-nav-link"
                itemProp="url"
                data-field={`links.${idx}.label`}
                data-link-field={`links.${idx}.url`}
                data-element-type="link"
                data-default-color="#B0AEA5"
                contentEditable={editable ? "true" : undefined}
                style={{
                  cursor: editable ? "text" : "pointer",
                }}
              >
                <span itemProp="name">{link.label}</span>
              </a>
            ))}

            {data.loginText !== "" && (
              <a
                href={editable ? "javascript:void(0)" : (data.loginUrl || "/login")}
                preventdefault:click={editable}
                onClick$={(e) => {
                  if (editable) {
                    e.preventDefault();
                  }
                }}
                class="sc-nav-link"
                data-field="loginText"
                data-element-type="link"
                data-link-field="loginUrl"
                data-default-color="#B0AEA5"
                contentEditable={editable ? "true" : undefined}
                style={{
                  color: data.loginTextColor || "#B0AEA5",
                  cursor: editable ? "text" : "pointer",
                }}
              >
                {data.loginText ?? "Login"}
              </a>
            )}

            <a
              href={editable ? "javascript:void(0)" : activeCtaUrl.value}
              preventdefault:click={editable}
              onClick$={(e) => {
                if (editable) {
                  e.preventDefault();
                }
              }}
              class="sc-nav-cta"
              data-field="ctaText"
              data-element-type="button"
              data-link-field="ctaUrl"
              data-color-field="ctaBgColor"
              data-current-color={data.ctaBgColor || "transparent"}
              data-default-color="#FAF9F5"
              data-default-bg="transparent"
              contentEditable={editable ? "true" : undefined}
              style={{
                background: data.ctaBgColor || "transparent",
                color: data.ctaTextColor || "#FAF9F5",
                cursor: editable ? "text" : "pointer",
              }}
            >
              {data.ctaText || "Download"}
            </a>
          </nav>

          {/* Mobile Hamburger Toggle */}
          <button
            type="button"
            class="sc-mobile-toggle"
            aria-label="Toggle Navigation Menu"
            onClick$={() => (isMobileMenuOpen.value = !isMobileMenuOpen.value)}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              {isMobileMenuOpen.value ? (
                <path d="M18 6L6 18M6 6l12 12" />
              ) : (
                <path d="M3 12h18M3 6h18M3 18h18" />
              )}
            </svg>
          </button>
        </div>

        {/* Mobile Expanded Menu */}
        {isMobileMenuOpen.value && (
          <nav
            class="sc-mobile-menu"
            role="navigation"
            aria-label="Mobile Navigation"
            itemScope
            itemType="https://schema.org/SiteNavigationElement"
          >
            {navLinks.map((link: any, idx: number) => (
              <a
                key={idx}
                href={link.url || "#"}
                class="sc-nav-link"
                itemProp="url"
              >
                <span itemProp="name">{link.label}</span>
              </a>
            ))}

            {data.loginText !== "" && (
              <a
                href={data.loginUrl || "/login"}
                class="sc-nav-link"
                itemProp="url"
              >
                <span itemProp="name">{data.loginText ?? "Login"}</span>
              </a>
            )}

            <a
              href={activeCtaUrl.value}
              class="sc-nav-cta"
              style={{
                textAlign: "center",
                marginTop: "0.5rem",
              }}
            >
              {data.ctaText || "Download"}
            </a>
          </nav>
        )}
      </header>
    );
  }
);

