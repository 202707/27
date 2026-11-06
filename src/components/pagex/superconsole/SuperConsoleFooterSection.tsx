// src/components/pagex/superconsole/SuperConsoleFooterSection.tsx
// ============================================================================
// SuperConsole Theme - Footer Section Component
//
// Developer-first dark aesthetic footer with:
// 1. Semantic <footer> with role="contentinfo" & Schema.org WPFooter microdata.
// 2. Brand logo, name, tagline, and live status badge.
// 3. Multi-column navigation links with SiteNavigationElement microdata.
// 4. Social icon links and copyright bar.
// 5. Full responsive padding (4rem desktop / 2rem tablet / 1rem mobile).
// 6. Inline editing and SectionEditorModal support.
// ============================================================================

import {
  component$,
  useStylesScoped$,
} from "@builder.io/qwik";

export interface SuperConsoleFooterSectionProps {
  data: any;
  order: number;
  previewMode?: boolean;
  editable?: boolean;
  onUpdate$?: any;
}

export const SuperConsoleFooterDefaultColumns = [
  {
    title: "Product",
    links: [
      { label: "Features", url: "#features" },
      { label: "Use Cases", url: "#use-cases" },
      { label: "Terminal CLI", url: "#cli" },
      { label: "Changelog", url: "/changelog" },
      { label: "Roadmap", url: "/roadmap" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Documentation", url: "/docs" },
      { label: "API Reference", url: "/docs/api" },
      { label: "Agent Guides", url: "/docs/agents" },
      { label: "Community", url: "/community" },
      { label: "GitHub", url: "https://github.com/businesskitai/businesskit" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", url: "/about" },
      { label: "Blog", url: "/blog" },
      { label: "Careers", url: "/careers" },
      { label: "Contact", url: "/contact" },
      { label: "Press Kit", url: "/press" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy Policy", url: "/privacy" },
      { label: "Terms of Service", url: "/terms" },
      { label: "Security", url: "/security" },
      { label: "Compliance", url: "/compliance" },
    ],
  },
];

export const SuperConsoleFooterSectionSchema = [
  { name: "brandName", label: "Brand Name", type: "text" },
  { name: "brandLogoUrl", label: "Brand Logo URL", type: "text" },
  { name: "brandUrl", label: "Brand Link URL", type: "text" },
  { name: "tagline", label: "Brand Tagline", type: "textarea" },
  { name: "statusText", label: "Status Badge Text", type: "text" },
  { name: "statusDotColor", label: "Status Dot Color", type: "text" },
  { name: "copyright", label: "Copyright Notice", type: "text" },
  {
    name: "columns",
    label: "Footer Navigation Columns",
    type: "array",
    fields: [
      { name: "title", label: "Column Title", type: "text" },
      {
        name: "links",
        label: "Column Links",
        type: "array",
        fields: [
          { name: "label", label: "Link Label", type: "text" },
          { name: "url", label: "Link URL", type: "text" },
        ],
      },
    ],
  },
  { name: "githubUrl", label: "GitHub URL", type: "text" },
  { name: "twitterUrl", label: "X / Twitter URL", type: "text" },
  { name: "discordUrl", label: "Discord URL", type: "text" },
  { name: "bgColor", label: "Footer Background", type: "text" },
  { name: "borderColor", label: "Border Color", type: "text" },
];

export const SuperConsoleFooterSectionDefaultData = {
  brandName: "SuperConsole",
  brandLogoUrl: "",
  brandUrl: "/",
  tagline: "Where builders run autonomous agents at production scale. Local-first, project-isolated, AES-256 encrypted.",
  statusText: "All systems normal",
  statusDotColor: "#10B981",
  copyright: "© 2026 SuperConsole, Inc. All rights reserved.",
  columns: SuperConsoleFooterDefaultColumns,
  githubUrl: "https://github.com/businesskitai/businesskit",
  twitterUrl: "https://x.com",
  discordUrl: "https://discord.com",
  bgColor: "#0D0D0C",
  borderColor: "rgba(255, 255, 255, 0.08)",
};

export const SuperConsoleFooterSection = component$<SuperConsoleFooterSectionProps>(
  ({ data, editable = false }) => {
    useStylesScoped$(`
      .sc-footer-section {
        position: relative;
        width: 100%;
        background: var(--sc-footer-bg, #0D0D0C);
        border-top: 1px solid var(--sc-footer-border, rgba(255, 255, 255, 0.08));
        color: #FAFAF7;
        font-family: inherit;
        padding: 5rem 4rem 3rem;
      }

      @media (min-width: 641px) and (max-width: 1024px) {
        .sc-footer-section {
          padding: 4rem 2rem 2.5rem;
        }
      }

      @media (max-width: 640px) {
        .sc-footer-section {
          padding: 3rem 1rem 2rem;
        }
      }

      :global([data-device-mode="tablet"]) .sc-footer-section {
        padding-top: 4rem !important;
        padding-bottom: 2.5rem !important;
        padding-left: 2rem !important;
        padding-right: 2rem !important;
      }

      :global([data-device-mode="mobile"]) .sc-footer-section {
        padding-top: 3rem !important;
        padding-bottom: 2rem !important;
        padding-left: 1rem !important;
        padding-right: 1rem !important;
      }

      .sc-footer-container {
        max-width: 1300px;
        margin: 0 auto;
      }

      .sc-footer-grid {
        display: grid;
        grid-template-columns: 2fr 1fr 1fr 1fr 1fr;
        gap: 3rem;
        margin-bottom: 4rem;
      }

      @media (max-width: 1024px) {
        .sc-footer-grid {
          grid-template-columns: 1fr 1fr 1fr;
          gap: 2.5rem;
        }
        .sc-footer-brand-col {
          grid-column: span 3;
        }
      }

      @media (max-width: 640px) {
        .sc-footer-grid {
          grid-template-columns: 1fr;
          gap: 2rem;
        }
        .sc-footer-brand-col {
          grid-column: span 1;
        }
      }

      :global([data-device-mode="tablet"]) .sc-footer-grid {
        grid-template-columns: 1fr 1fr 1fr !important;
        gap: 2.5rem !important;
      }
      :global([data-device-mode="tablet"]) .sc-footer-brand-col {
        grid-column: span 3 !important;
      }

      :global([data-device-mode="mobile"]) .sc-footer-grid {
        grid-template-columns: 1fr !important;
        gap: 2rem !important;
      }
      :global([data-device-mode="mobile"]) .sc-footer-brand-col {
        grid-column: span 1 !important;
      }

      .sc-footer-brand {
        display: inline-flex;
        align-items: center;
        gap: 0.75rem;
        text-decoration: none;
        color: #FFFFFF;
        margin-bottom: 1rem;
      }

      .sc-footer-logo-box {
        width: 2rem;
        height: 2rem;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 0.5rem;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: #D97757;
      }

      .sc-footer-brand-title {
        font-weight: 700;
        font-size: 1.25rem;
        letter-spacing: -0.02em;
        color: #FFFFFF;
      }

      .sc-footer-tagline {
        font-size: 0.875rem;
        line-height: 1.6;
        color: #A1A1AA;
        max-width: 22rem;
        margin: 0 0 1.5rem;
      }

      .sc-footer-status {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.35rem 0.75rem;
        border-radius: 9999px;
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(255, 255, 255, 0.08);
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.75rem;
        color: #A1A1AA;
      }

      .sc-footer-status-dot {
        width: 0.45rem;
        height: 0.45rem;
        border-radius: 9999px;
      }

      .sc-footer-col-title {
        font-size: 0.8125rem;
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #FAFAF7;
        margin: 0 0 1.25rem;
      }

      .sc-footer-links {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        list-style: none;
        padding: 0;
        margin: 0;
      }

      .sc-footer-link {
        font-size: 0.875rem;
        color: #A1A1AA;
        text-decoration: none;
        transition: color 0.15s ease;
      }
      .sc-footer-link:hover {
        color: #FAFAF7;
      }

      .sc-footer-bottom {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-top: 2rem;
        border-top: 1px solid rgba(255, 255, 255, 0.06);
        gap: 1rem;
        flex-wrap: wrap;
      }

      .sc-footer-copy {
        font-size: 0.8125rem;
        color: #71717A;
        margin: 0;
      }

      .sc-footer-socials {
        display: flex;
        align-items: center;
        gap: 1rem;
      }

      .sc-footer-social-link {
        color: #A1A1AA;
        transition: color 0.15s ease;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .sc-footer-social-link:hover {
        color: #FAFAF7;
      }
    `);

    const columns = (
      Array.isArray(data?.columns) && data.columns.length > 0
        ? data.columns
        : SuperConsoleFooterDefaultColumns
    );

    return (
      <footer
        role="contentinfo"
        itemScope
        itemType="https://schema.org/WPFooter"
        class="sc-footer-section"
        style={{
          "--sc-footer-bg": data.bgColor || "#0D0D0C",
          "--sc-footer-border": data.borderColor || "rgba(255, 255, 255, 0.08)",
        }}
        data-field="bgColor"
        data-element-type="box"
        data-default-bg="#0D0D0C"
      >
        <div class="sc-footer-container">
          <div class="sc-footer-grid">
            {/* Brand Column */}
            <div class="sc-footer-brand-col">
              <a
                href={editable ? "javascript:void(0)" : (data.brandUrl || "/")}
                preventdefault:click={editable}
                class="sc-footer-brand"
                onClick$={(e) => editable && e.preventDefault()}
              >
                <div
                  class="sc-footer-logo-box"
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
                  class="sc-footer-brand-title"
                  data-field="brandName"
                  data-default-color="#FFFFFF"
                  contentEditable={editable ? "true" : undefined}
                  style={{
                    color: "#FFFFFF",
                    cursor: editable ? "text" : "pointer",
                  }}
                >
                  {data.brandName || "SuperConsole"}
                </span>
              </a>

              <p
                class="sc-footer-tagline"
                data-field="tagline"
                data-default-color="#A1A1AA"
                contentEditable={editable ? "true" : undefined}
                style={{ cursor: editable ? "text" : "default" }}
              >
                {data.tagline ||
                  "Where builders run autonomous agents at production scale. Local-first, project-isolated, AES-256 encrypted."}
              </p>

              <div class="sc-footer-status">
                <span
                  class="sc-footer-status-dot"
                  style={{ background: data.statusDotColor || "#10B981" }}
                  data-field="statusDotColor"
                  data-color-field="statusDotColor"
                  data-current-color={data.statusDotColor || "#10B981"}
                  data-element-type="color"
                />
                <span
                  data-field="statusText"
                  data-default-color="#A1A1AA"
                  contentEditable={editable ? "true" : undefined}
                  style={{ cursor: editable ? "text" : "default" }}
                >
                  {data.statusText || "All systems normal"}
                </span>
              </div>
            </div>

            {/* Navigation Columns */}
            {columns.map((col: any, colIdx: number) => (
              <div key={colIdx} class="sc-footer-col">
                <h3
                  class="sc-footer-col-title"
                  data-field={`columns.${colIdx}.title`}
                  data-default-color="#FAFAF7"
                  contentEditable={editable ? "true" : undefined}
                  style={{ cursor: editable ? "text" : "default" }}
                >
                  {col.title}
                </h3>
                <nav
                  aria-label={`${col.title} Links`}
                  itemScope
                  itemType="https://schema.org/SiteNavigationElement"
                >
                  <ul class="sc-footer-links">
                    {Array.isArray(col.links) &&
                      col.links.map((link: any, linkIdx: number) => (
                        <li key={linkIdx}>
                          <a
                            href={editable ? "javascript:void(0)" : (link.url || "#")}
                            preventdefault:click={editable}
                            onClick$={(e) => editable && e.preventDefault()}
                            class="sc-footer-link"
                            itemProp="url"
                            data-field={`columns.${colIdx}.links.${linkIdx}.label`}
                            data-link-field={`columns.${colIdx}.links.${linkIdx}.url`}
                            data-element-type="link"
                            data-default-color="#A1A1AA"
                            contentEditable={editable ? "true" : undefined}
                            style={{ cursor: editable ? "text" : "pointer" }}
                          >
                            <span itemProp="name">{link.label}</span>
                          </a>
                        </li>
                      ))}
                  </ul>
                </nav>
              </div>
            ))}
          </div>

          {/* Bottom Copyright & Socials */}
          <div class="sc-footer-bottom">
            <p
              class="sc-footer-copy"
              data-field="copyright"
              data-default-color="#71717A"
              contentEditable={editable ? "true" : undefined}
              style={{ cursor: editable ? "text" : "default" }}
            >
              {data.copyright || "© 2026 SuperConsole, Inc. All rights reserved."}
            </p>

            <div class="sc-footer-socials" aria-label="Social Links">
              {/* GitHub */}
              <a
                href={data.githubUrl || "https://github.com/businesskitai/businesskit"}
                target="_blank"
                rel="noopener noreferrer"
                class="sc-footer-social-link"
                aria-label="GitHub Repository"
                data-field="githubUrl"
                data-element-type="link"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                </svg>
              </a>

              {/* X / Twitter */}
              <a
                href={data.twitterUrl || "https://x.com"}
                target="_blank"
                rel="noopener noreferrer"
                class="sc-footer-social-link"
                aria-label="X / Twitter Profile"
                data-field="twitterUrl"
                data-element-type="link"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>

              {/* Discord */}
              <a
                href={data.discordUrl || "https://discord.com"}
                target="_blank"
                rel="noopener noreferrer"
                class="sc-footer-social-link"
                aria-label="Discord Server"
                data-field="discordUrl"
                data-element-type="link"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M20.317 4.37a19.791 19.791 0 00-4.885-1.515.074.074 0 00-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 00-5.487 0 12.64 12.64 0 00-.617-1.25.077.077 0 00-.079-.037A19.736 19.736 0 003.677 4.37a.07.07 0 00-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 00.031.057 19.9 19.9 0 005.993 3.03.078.078 0 00.084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 01-1.872-.892.077.077 0 01-.008-.128 10.2 10.2 0 00.372-.292.074.074 0 01.077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 01.078.01c.12.098.246.198.373.292a.077.077 0 01-.006.127 12.299 12.299 0 01-1.873.894.077.077 0 00-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 00.084.028 19.839 19.839 0 006.002-3.03.077.077 0 00.032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 00-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
                </svg>
              </a>
            </div>
          </div>
        </div>
      </footer>
    );
  }
);

