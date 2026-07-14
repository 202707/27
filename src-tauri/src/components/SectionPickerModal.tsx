import { component$, useSignal } from "@builder.io/qwik";
import type { PropFunction } from "@builder.io/qwik";
import { designSystem } from "~/lib/design-system";
import { LuX } from "@qwikest/icons/lucide";

const { spacing, borderRadius, shadows, typography } = designSystem;

export interface AvailableComponentInfo {
  id: string;
  name: string;
  thumbnailUrl: string | null;
  collection: string | null;
}

interface SectionPickerModalProps {
  isOpen: boolean;
  availableCustomComponents?: AvailableComponentInfo[];
  onClose$: PropFunction<() => void>;
  onSelect$: PropFunction<(sectionKey: string, customComponentId?: string) => void>;
}

const NATIVE_SECTIONS_BY_CATEGORY = [
  {
    category: "Hero",
    items: [
      { key: "hero_section", name: "Hero Header", description: "Large text with logo and background media" },
      { key: "hero_slider", name: "Hero Slider", description: "Carousel of full-screen images" },
      { key: "intro", name: "Intro Profile", description: "Bio and profile picture" },
    ]
  },
  {
    category: "Content",
    items: [
      { key: "text", name: "Text Block", description: "Simple paragraph text" },
      { key: "about_section", name: "About", description: "Detailed rich-text about section" },
      { key: "curriculum", name: "Curriculum", description: "Course modules and lessons" },
    ]
  },
  {
    category: "Conversion",
    items: [
      { key: "pricing", name: "Pricing", description: "Pricing plans and features" },
      { key: "cta_section", name: "Call to Action", description: "Highlight a single button or link" },
      { key: "featured", name: "Featured Links", description: "Grid of featured image links" },
    ]
  },
  {
    category: "Social Proof",
    items: [
      { key: "testimonials", name: "Testimonials", description: "Social proof quotes and reviews" },
      { key: "people_section", name: "People", description: "Team members or speakers" },
    ]
  },
  {
    category: "Misc",
    items: [
      { key: "faq", name: "FAQ", description: "Frequently asked questions" },
      { key: "categories", name: "Category List", description: "Your product and link categories" },
    ]
  }
];

export const SectionPickerModal = component$<SectionPickerModalProps>(({ isOpen, onClose$, onSelect$, availableCustomComponents = [] }) => {
  const activeTab = useSignal(NATIVE_SECTIONS_BY_CATEGORY[0].category);

  if (!isOpen) return null;

  // Merge native and custom components
  const mergedCategories: { category: string; items: { key: string; name: string; description: string; customId?: string; thumbnailUrl?: string }[] }[] = JSON.parse(JSON.stringify(NATIVE_SECTIONS_BY_CATEGORY));

  availableCustomComponents.forEach((comp) => {
    const colName = comp.collection || "Custom";
    let cat = mergedCategories.find((c) => c.category.toLowerCase() === colName.toLowerCase());
    if (!cat) {
      cat = { category: colName, items: [] };
      mergedCategories.push(cat);
    }
    cat.items.push({
      key: "custom",
      customId: comp.id,
      name: comp.name,
      description: "Custom AI generated component",
      thumbnailUrl: comp.thumbnailUrl || undefined,
    });
  });

  const activeCategory = mergedCategories.find(c => c.category === activeTab.value) || mergedCategories[0];

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        background: "rgba(0, 0, 0, 0.5)",
        backdropFilter: "blur(4px)",
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
      onClick$={(e) => {
        if (e.target === e.currentTarget) onClose$();
      }}
    >
      <div
        style={{
          background: "var(--surface-1)",
          borderRadius: borderRadius.lg,
          boxShadow: shadows.xl,
          width: "100%",
          maxWidth: "800px",
          maxHeight: "90vh",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: spacing.md,
          borderBottom: "1px solid var(--border)",
        }}>
          <h3 style={{ margin: 0, fontSize: typography.sizes.lg, fontWeight: 600, color: "var(--text-primary)" }}>
            Add New Section
          </h3>
          <button
            type="button"
            onClick$={onClose$}
            style={{
              background: "transparent",
              border: "none",
              color: "var(--text-secondary)",
              cursor: "pointer",
              padding: "4px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <LuX width={20} height={20} />
          </button>
        </div>
        
        <div style={{
          display: "flex",
          borderBottom: "1px solid var(--border)",
          padding: `0 ${spacing.md}`,
          overflowX: "auto",
          gap: spacing.md,
        }}>
          {mergedCategories.map((category) => (
            <button
              key={category.category}
              type="button"
              onClick$={() => activeTab.value = category.category}
              style={{
                background: "transparent",
                border: "none",
                borderBottom: activeTab.value === category.category ? `2px solid var(--accent)` : "2px solid transparent",
                color: activeTab.value === category.category ? "var(--text-primary)" : "var(--text-secondary)",
                padding: `${spacing.md} 0`,
                fontWeight: activeTab.value === category.category ? 600 : 500,
                cursor: "pointer",
                whiteSpace: "nowrap",
                transition: "all 0.2s",
              }}
            >
              {category.category}
            </button>
          ))}
        </div>

        <div style={{ padding: spacing.lg }}>
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
            gap: spacing.md,
          }}>
            {activeCategory.items.map((section) => (
              <button
                key={section.customId ? `custom-${section.customId}` : section.key}
                type="button"
                onClick$={() => {
                  onSelect$(section.key, section.customId);
                  onClose$();
                }}
                style={{
                  background: "var(--surface-2)",
                  border: "1px solid var(--border)",
                  borderRadius: borderRadius.md,
                  padding: spacing.md,
                  textAlign: "left",
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                  display: "flex",
                  flexDirection: "column",
                  gap: spacing.xs,
                }}
                onMouseEnter$={(e) => {
                  (e.target as HTMLElement).style.borderColor = "var(--accent)";
                  (e.target as HTMLElement).style.boxShadow = shadows.sm;
                }}
                onMouseLeave$={(e) => {
                  (e.target as HTMLElement).style.borderColor = "var(--border)";
                  (e.target as HTMLElement).style.boxShadow = "none";
                }}
              >
                <strong style={{ color: "var(--text-primary)", fontSize: typography.sizes.sm }}>
                  {section.name}
                </strong>
                <span style={{ color: "var(--text-secondary)", fontSize: "12px", lineHeight: 1.4 }}>
                  {section.description}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});
