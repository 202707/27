import { $, component$, useStylesScoped$ } from "@builder.io/qwik";
import { designSystem } from "~/lib/design-system";
import type { HomeCategorySection } from "~/lib/types";
import { isValidUrl, normalizeUrl } from "~/lib/metadata";
import { trackLinkClick } from "~/lib/analytics-client";
import { resolveCategoryType, renderSpecializedCategoryCard } from "~/components/public/category-renderer";

const { spacing, typography, borderRadius } = designSystem;

const CATEGORY_SECTION_STYLES = `
  .category-section-full-width {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    width: 100vw;
    margin-left: calc(50% - 50vw);
    margin-right: calc(50% - 50vw);
    padding: 4rem;
    box-sizing: border-box;
    background: var(--surface-2);
  }

  .category-section-standard {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    width: 100%;
    margin-bottom: 3rem;
  }

  .category-section-title {
    margin: 0;
    font-size: 2rem;
    line-height: 1.2;
    font-weight: 600;
    color: var(--text-primary);
  }

  .category-section-description {
    margin: 0;
    font-size: 1rem;
    line-height: 1.6;
    color: var(--text-secondary);
  }

  .landing-category-grid {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 0.75rem;
  }

  .landing-category-grid--courses {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.75rem;
  }

  .landing-category-grid--links {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.75rem;
  }

  @media (max-width: 1024px) {
    .category-section-full-width {
      padding: 2rem;
    }

    .landing-category-grid {
      grid-template-columns: repeat(3, 1fr);
    }

    .landing-category-grid--courses {
      grid-template-columns: repeat(2, 1fr);
    }

    .landing-category-grid--links {
      grid-template-columns: repeat(2, 1fr);
    }
  }

  @media (max-width: 768px) {
    .category-section-full-width {
      padding: 1rem;
    }

    .landing-category-grid {
      grid-template-columns: repeat(2, 1fr);
    }

    .landing-category-grid--courses {
      grid-template-columns: 1fr;
    }

    .landing-category-grid--links {
      grid-template-columns: 1fr;
    }
  }
`;

const noopNavigate = $(() => {});

const normalizeHref = (value?: string | null): string | null => {
  if (!value) {
    return null;
  }
  const normalized = normalizeUrl(value);
  return isValidUrl(normalized) ? normalized : null;
};

interface CategorySectionsProps {
  sections: HomeCategorySection[];
  fullWidth?: boolean;
  sectionBackground?: string;
  centerHeader?: boolean;
  listGap?: string;
}

export const CategorySections = component$<CategorySectionsProps>(({ sections, fullWidth = false, sectionBackground = "var(--surface-2)", centerHeader = false, listGap = "0" }) => {
  useStylesScoped$(CATEGORY_SECTION_STYLES);
  const homeSectionStyle = `display: flex; flex-direction: column; gap: ${spacing.sm}; width: 100%;`;
  const homeSectionHeaderStyle = `display: flex; flex-direction: column; gap: ${spacing.xs};`;
  const homeHeadingStyle = fullWidth
    ? ""
    : `font-size: 1.25rem; font-weight: ${typography.weights.semibold}; margin: 0; color: var(--text-secondary);`;
  const homeDescriptionStyle = fullWidth ? "" : `font-size: ${typography.sizes.sm}; color: var(--text-secondary); margin: 0;`;
  const homeEmptyStyle = `border: 1px dashed var(--border); border-radius: ${borderRadius.md}; padding: ${spacing.lg}; text-align: center; color: var(--text-secondary); background-color: var(--surface-2);`;

  return (
    <>
      {sections.map((section) => {
        const categoryIdentifier = section.category.slug ?? section.category.name ?? "";
        const sectionCategoryType = resolveCategoryType(categoryIdentifier);
        const links = section.links || [];

        return (
          <section key={section.category.id} class={fullWidth ? "category-section-full-width" : "category-section-standard"} style={fullWidth ? `background: ${sectionBackground};` : homeSectionStyle}>
            {section.heading && (
              <div style={centerHeader ? `${homeSectionHeaderStyle}; align-items: center; text-align: center;` : homeSectionHeaderStyle}>
                <h2 class={fullWidth ? "category-section-title" : undefined} style={homeHeadingStyle}>{section.heading}</h2>
                {section.description && <p class={fullWidth ? "category-section-description" : undefined} style={homeDescriptionStyle}>{section.description}</p>}
              </div>
            )}
            <div style={section.heading || section.description ? `margin-top: ${listGap};` : undefined}>
            {links.length === 0 ? (
              <div style={homeEmptyStyle}>No links published yet.</div>
            ) : sectionCategoryType === "faqs" ? (
              <div style="width: 100%; display: block;">
                {links.map((link: any, index: number) => {
                  const specializedCard = renderSpecializedCategoryCard(sectionCategoryType, {
                    key: link.id ?? `faq-${index}`,
                    link,
                    href: "#",
                    imageUrl: null,
                    index,
                  });
                  return specializedCard;
                })}
              </div>
            ) : (
              <div class={`landing-category-grid${sectionCategoryType === "courses" ? " landing-category-grid--courses" : ""}${sectionCategoryType === "links" ? " landing-category-grid--links" : ""}`}>
                {links.map((link: any, index: number) => {
                  const href = normalizeHref(link.url) ?? "#";
                  const isExternal = href.startsWith("http");
                  const resolvedHref = isExternal ? href : `/l/${link.id ?? ""}`;
                  const imageUrl = link.image_url ? normalizeHref(link.image_url) : null;
                  const logoUrl = link.logo_url ? normalizeHref(link.logo_url) : null;
                  const platformName = link.platform_name ?? null;
                  const postUrls = link.post_url ?? null;
                  const navigate$ = isExternal
                    ? $(() =>
                        trackLinkClick({
                          linkId: typeof link.id === "string" ? link.id : null,
                          categorySlug: section.category.slug,
                          targetUrl: href,
                        }),
                      )
                    : noopNavigate;
                  const cardKey = link.id ?? `${resolvedHref}-${index}`;

                  const specializedCard = renderSpecializedCategoryCard(sectionCategoryType, {
                    key: cardKey,
                    link,
                    href: resolvedHref,
                    imageUrl,
                    logoUrl,
                    platformName,
                    postUrls,
                    onNavigate$: navigate$ === noopNavigate ? undefined : navigate$,
                    index,
                  });

                  return specializedCard ?? null;
                })}
              </div>
            )}
            </div>
          </section>
        );
      })}
    </>
  );
});
