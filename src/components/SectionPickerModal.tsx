import { component$, useSignal, useTask$ } from "@builder.io/qwik";
import type { PropFunction } from "@builder.io/qwik";
import { designSystem } from "~/lib/design-system";
import { SlideOver } from "~/components/SlideOver";

const { spacing, borderRadius, typography } = designSystem;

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
  const searchQuery = useSignal("");
  const localOpen = useSignal(isOpen);
  useTask$(({ track }) => {
    const propOpen = track(() => isOpen);
    localOpen.value = propOpen;
  });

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
  
  const displayItems = searchQuery.value.trim() !== "" 
    ? mergedCategories.flatMap(c => c.items).filter(item => 
        item.name.toLowerCase().includes(searchQuery.value.toLowerCase()) || 
        item.description.toLowerCase().includes(searchQuery.value.toLowerCase())
      )
    : activeCategory.items;

  return (
    <SlideOver
      open={localOpen}
      title="Add Section"
      width="600px"
      onClose$={onClose$}
    >
      <div q:slot="header-tabs" style={{ flex: 1, margin: "0 1rem", maxWidth: "250px" }}>
        <input 
          type="text" 
          placeholder="Search sections..." 
          bind:value={searchQuery}
          style={{ 
            width: "100%", 
            padding: spacing.sm, 
            borderRadius: borderRadius.md, 
            border: "1px solid var(--border)", 
            background: "var(--surface-2)", 
            color: "var(--text-primary)",
            fontSize: typography.sizes.sm,
            outline: "none"
          }} 
        />
      </div>

      <div style={{ display: "flex", flex: 1, flexDirection: "column", margin: "-1.5rem" }}>
        {/* Main Content Area: Sidebar + Grid */}
        <div style={{ display: "flex", flex: 1, minHeight: 0 }}>
          
          {/* Sidebar */}
          <div style={{
            width: "200px",
            background: "var(--surface-2)",
            borderRight: "1px solid var(--border)",
            display: "flex",
            flexDirection: "column",
            overflowY: "auto",
          }}>
            {mergedCategories.map(cat => (
              <button
                key={cat.category}
                type="button"
                onClick$={() => activeTab.value = cat.category}
                style={{
                  padding: `${spacing.sm} ${spacing.md}`,
                  textAlign: "left",
                  background: activeTab.value === cat.category ? "var(--surface-1)" : "transparent",
                  border: "none",
                  borderLeft: activeTab.value === cat.category ? "3px solid var(--button-primary-bg)" : "3px solid transparent",
                  color: activeTab.value === cat.category ? "var(--text-primary)" : "var(--text-secondary)",
                  fontWeight: activeTab.value === cat.category ? 600 : 400,
                  fontSize: typography.sizes.sm,
                  cursor: "pointer",
                  transition: "all 0.2s",
                }}
              >
                {cat.category}
                <span style={{ 
                  float: "right", 
                  fontSize: typography.sizes.xs, 
                  background: "var(--surface-3)", 
                  padding: "2px 6px", 
                  borderRadius: borderRadius.pill 
                }}>
                  {cat.items.length}
                </span>
              </button>
            ))}
          </div>

          {/* Grid Area */}
          <div style={{
            flex: 1,
            padding: spacing.lg,
            overflowY: "auto",
            background: "var(--surface-1)",
          }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: spacing.md }}>
              {displayItems.length > 0 ? displayItems.map(item => (
                <div
                  key={item.key + (item.customId || "")}
                  onClick$={() => {
                    onSelect$(item.key, item.customId);
                    onClose$();
                  }}
                  style={{
                    background: "var(--surface-2)",
                    border: "1px solid var(--border)",
                    borderRadius: borderRadius.md,
                    cursor: "pointer",
                    overflow: "hidden",
                    display: "flex",
                    flexDirection: "column",
                    transition: "all 0.2s",
                  }}
                  onMouseEnter$={(e: any) => {
                    e.target.style.borderColor = "var(--button-primary-bg)";
                    e.target.style.transform = "translateY(-2px)";
                  }}
                  onMouseLeave$={(e: any) => {
                    e.target.style.borderColor = "var(--border)";
                    e.target.style.transform = "none";
                  }}
                >
                  {/* Thumbnail Placeholder */}
                  <div style={{
                    width: "100%",
                    height: "100px",
                    background: "var(--surface-3)",
                    borderBottom: "1px solid var(--border)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}>
                    {item.thumbnailUrl ? (
                      <img src={item.thumbnailUrl} alt={item.name} width="400" height="100" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                      <span style={{ color: "var(--text-secondary)", fontSize: typography.sizes.sm }}>Preview</span>
                    )}
                  </div>
                  
                  {/* Info */}
                  <div style={{ padding: spacing.sm }}>
                    <h4 style={{ margin: `0 0 ${spacing.xs} 0`, fontSize: typography.sizes.sm, fontWeight: 600, color: "var(--text-primary)" }}>
                      {item.name}
                    </h4>
                    <p style={{ margin: 0, fontSize: typography.sizes.xs, color: "var(--text-secondary)", lineHeight: 1.4 }}>
                      {item.description}
                    </p>
                  </div>
                </div>
              )) : (
                <div style={{ gridColumn: "1 / -1", padding: spacing.xl, textAlign: "center", color: "var(--text-secondary)" }}>
                  No sections found matching "{searchQuery.value}"
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </SlideOver>
  );
});
