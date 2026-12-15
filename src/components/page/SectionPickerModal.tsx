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

const NATIVE_SECTIONS_BY_CATEGORY: {
  category: string;
  items: { key: string; name: string; description: string; theme?: string }[];
}[] = [
  {
    category: "Hero",
    items: [
      { key: "landing_hero", name: "Landing Hero (Agent & Download)", description: "Agent-first landing hero with dynamic GitHub release download button, rotating AI logos, and brand ticker" },
      { key: "hero_section", name: "Hero Header", description: "Large text with logo and background media" },
      { key: "hero_slider", name: "Hero Slider", description: "Carousel of full-screen images, text centred" },
      { key: "hero_slider_2", name: "Hero Slider (Left Text)", description: "Carousel with left-aligned text overlay" },
      { key: "intro", name: "Intro Profile", description: "Bio and profile picture" },
      { key: "sc_hero", name: "SuperConsole Hero", description: "Dark terminal aesthetic hero with title, subtitle, and dynamic OS download CTA", theme: "SuperConsole" },
    ]
  },
  {
    category: "Navigation",
    items: [
      { key: "sc_navbar", name: "SuperConsole Navbar", description: "Standalone top navigation bar with brand logo, links, and download CTA", theme: "SuperConsole" },
    ]
  },
  {
    category: "Content",
    items: [
      { key: "text", name: "Text Block (Centred)", description: "Centred paragraph and rich text" },
      { key: "text_left", name: "Text Block (Left Aligned)", description: "Left-aligned paragraph and rich text" },
      { key: "show_links", name: "Show Links / Categories", description: "Display active links for all or selected category (Left Aligned)" },
      { key: "show_links_centred", name: "Show Links / Categories (Centred)", description: "Display links with centred title, description, and list headers" },
      { key: "about_section", name: "About", description: "Detailed rich-text about section" },
      { key: "curriculum", name: "Curriculum", description: "Course modules and lessons" },
    ]
  },
  {
    category: "Features",
    items: [
      { key: "sc_use_cases", name: "SuperConsole Use Cases", description: "Interactive tabbed use-cases showcase with terminal output and model badges", theme: "SuperConsole" },
    ]
  },
  {
    category: "Showcase",
    items: [
      { key: "sc_right", name: "SuperConsole Right", description: "Interactive accordion on left with live terminal / image on right and key stats", theme: "SuperConsole" },
      { key: "sc_left", name: "SuperConsole Left", description: "Live terminal / image on left with interactive accordion on right and key stats", theme: "SuperConsole" },
    ]
  },
  {
    category: "Lead Capture",
    items: [
      { key: "skill_drop", name: "Drops & Files", description: "Interactive 3-step post & keyword drop unlocker with follow gate, subscriber email capture, and install prompt" },
      { key: "drops_showcase", name: "Drops & Files (Full)", description: "Full-width creator drops showcase with top follow pill, pinned featured banner, locked list, and bottom popup sheet" },
      { key: "chat_drop", name: "Chat Drop", description: "Chat-style email gate with ?resource= links, birthday sparkles on unlock, and instant access link reply" },
      { key: "resource_vault", name: "Resource Vault", description: "1 email unlocks all resource cards with top/bottom CTA and concierge video-link finder popup" },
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
    category: "Footer",
    items: [
      { key: "sc_footer", name: "SuperConsole Footer", description: "Semantic site footer with brand info, status badge, multi-column links, and copyright", theme: "SuperConsole" },
    ]
  },
  {
    category: "Misc",
    items: [
      { key: "faq", name: "FAQ", description: "Frequently asked questions" },
    ]
  }
];

const MiniSectionPreview = component$<{ sectionKey: string }>(({ sectionKey }) => {
  switch (sectionKey) {
    case "landing_hero":
    case "landingHero":
    case "hero_landing":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", padding: "6px", boxSizing: "border-box", background: "linear-gradient(to bottom, #FBFAF9, #F5F3EA)" }}>
          <div style={{ width: "32px", height: "3px", borderRadius: "2px", background: "#6B7280", opacity: 0.7 }} />
          <div style={{ width: "68px", height: "6px", borderRadius: "3px", background: "#1C1C1C" }} />
          <div style={{ width: "52px", height: "5px", borderRadius: "3px", background: "#D97757", opacity: 0.9 }} />
          <div style={{ width: "58px", height: "3px", borderRadius: "2px", background: "#9CA3AF" }} />
          <div style={{ display: "flex", gap: "3px", marginTop: "2px" }}>
            <div style={{ width: "34px", height: "8px", borderRadius: "3px", background: "#1C1C1C" }} />
            <div style={{ width: "20px", height: "8px", borderRadius: "3px", background: "#E5E7EB", border: "1px solid #D1D5DB" }} />
          </div>
          <div style={{ width: "75%", height: "18px", borderRadius: "3px", background: "#E8E6DF", marginTop: "2px", border: "1px solid #E5E7EB" }} />
        </div>
      );

    case "sc_navbar":
    case "superconsole_navbar":
    case "superconsoleNavbar":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 14px", boxSizing: "border-box", background: "#141413", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
            <div style={{ width: "10px", height: "10px", borderRadius: "2px", background: "#D97757", opacity: 0.9 }} />
            <div style={{ width: "35px", height: "4px", borderRadius: "2px", background: "#FAFAF7" }} />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <div style={{ width: "18px", height: "3px", borderRadius: "1px", background: "#71717A" }} />
            <div style={{ width: "24px", height: "7px", borderRadius: "2px", border: "1px solid rgba(255,255,255,0.25)" }} />
          </div>
        </div>
      );

    case "sc_footer":
    case "superconsole_footer":
    case "superconsoleFooter":
    case "footer_section":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "8px 10px", boxSizing: "border-box", background: "#0D0D0C", borderTop: "1px solid rgba(255,255,255,0.08)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: "6px" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              <div style={{ width: "24px", height: "4px", borderRadius: "1px", background: "#FFFFFF" }} />
              <div style={{ width: "40px", height: "2px", background: "#A1A1AA", opacity: 0.7 }} />
            </div>
            <div style={{ display: "flex", gap: "6px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <div style={{ width: "12px", height: "3px", background: "#FAFAF7" }} />
                <div style={{ width: "10px", height: "2px", background: "#71717A" }} />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <div style={{ width: "12px", height: "3px", background: "#FAFAF7" }} />
                <div style={{ width: "10px", height: "2px", background: "#71717A" }} />
              </div>
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "3px" }}>
            <div style={{ width: "35px", height: "2px", background: "#71717A" }} />
            <div style={{ display: "flex", gap: "3px" }}>
              <div style={{ width: "4px", height: "4px", borderRadius: "50%", background: "#A1A1AA" }} />
              <div style={{ width: "4px", height: "4px", borderRadius: "50%", background: "#A1A1AA" }} />
            </div>
          </div>
        </div>
      );

    case "sc_hero":
    case "superconsole_hero":
    case "superconsoleHero":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "3px", padding: "6px", boxSizing: "border-box", background: "#141413" }}>
          <div style={{ width: "85%", height: "2px", background: "rgba(255,255,255,0.1)", marginBottom: "2px" }} />
          <div style={{ width: "65px", height: "5px", borderRadius: "2px", background: "#FAFAF7" }} />
          <div style={{ width: "75px", height: "3px", borderRadius: "1px", background: "#71717A" }} />
          <div style={{ display: "flex", gap: "3px", marginTop: "2px" }}>
            <div style={{ width: "24px", height: "7px", borderRadius: "2px", background: "#FAFAFA" }} />
            <div style={{ width: "24px", height: "7px", borderRadius: "2px", border: "1px solid rgba(255,255,255,0.2)" }} />
          </div>
        </div>
      );

    case "sc_use_cases":
    case "superconsole_use_cases":
    case "superconsoleUseCases":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", gap: "3px", padding: "6px 8px", boxSizing: "border-box", background: "#141413" }}>
          <div style={{ width: "20px", height: "3px", borderRadius: "1px", background: "#D97757" }} />
          <div style={{ width: "50px", height: "5px", borderRadius: "2px", background: "#FAFAF7" }} />
          <div style={{ display: "flex", gap: "4px", flex: 1, marginTop: "2px", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "3px", padding: "3px" }}>
            <div style={{ width: "32%", borderRight: "1px solid rgba(255,255,255,0.1)", display: "flex", flexDirection: "column", gap: "2px" }}>
              <div style={{ width: "80%", height: "3px", background: "#D97757" }} />
              <div style={{ width: "70%", height: "2px", background: "#52525B" }} />
            </div>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "2px" }}>
              <div style={{ width: "60%", height: "3px", background: "#FAFAF7" }} />
              <div style={{ width: "90%", height: "10px", background: "rgba(0,0,0,0.6)", borderRadius: "2px" }} />
            </div>
          </div>
        </div>
      );

    case "sc_workspace":
    case "superconsole_workspace":
    case "superconsoleWorkspace":
    case "sc_right":
    case "superconsole_right":
    case "superconsoleRight":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", gap: "3px", padding: "6px 8px", boxSizing: "border-box", background: "#141413" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ width: "20px", height: "3px", borderRadius: "1px", background: "#3B82F6" }} />
            <div style={{ display: "flex", gap: "4px" }}>
              <div style={{ width: "10px", height: "4px", borderRadius: "1px", background: "#FAFAF7" }} />
              <div style={{ width: "10px", height: "4px", borderRadius: "1px", background: "#FAFAF7" }} />
            </div>
          </div>
          <div style={{ width: "45px", height: "5px", borderRadius: "2px", background: "#FAFAF7" }} />
          <div style={{ display: "flex", gap: "4px", flex: 1, marginTop: "2px", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "4px", padding: "3px", background: "#1c1c1c" }}>
            <div style={{ width: "38%", display: "flex", flexDirection: "column", gap: "2px" }}>
              <div style={{ width: "80%", height: "3px", background: "#FAFAF7" }} />
              <div style={{ width: "60%", height: "2px", background: "#71717A" }} />
            </div>
            <div style={{ flex: 1, background: "#0F0F0F", borderRadius: "2px", border: "1px solid rgba(255,255,255,0.08)", padding: "2px", display: "flex", flexDirection: "column", gap: "2px" }}>
              <div style={{ display: "flex", gap: "1px" }}>
                <div style={{ width: "2px", height: "2px", borderRadius: "1px", background: "#52525B" }} />
                <div style={{ width: "2px", height: "2px", borderRadius: "1px", background: "#52525B" }} />
              </div>
              <div style={{ width: "70%", height: "2px", background: "#C5C5C5" }} />
            </div>
          </div>
        </div>
      );

    case "sc_under_the_hood":
    case "superconsole_under_the_hood":
    case "superconsoleUnderTheHood":
    case "sc_hood":
    case "superconsole_hood":
    case "superconsoleHood":
    case "sc_left":
    case "superconsole_left":
    case "superconsoleLeft":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", gap: "3px", padding: "6px 8px", boxSizing: "border-box", background: "#141413" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ width: "25px", height: "3px", borderRadius: "1px", background: "#3B82F6" }} />
            <div style={{ display: "flex", gap: "4px" }}>
              <div style={{ width: "12px", height: "4px", borderRadius: "1px", background: "#FAFAF7" }} />
              <div style={{ width: "12px", height: "4px", borderRadius: "1px", background: "#FAFAF7" }} />
            </div>
          </div>
          <div style={{ width: "55px", height: "5px", borderRadius: "2px", background: "#FAFAF7" }} />
          {/* Terminal on LEFT, Accordion on RIGHT */}
          <div style={{ display: "flex", gap: "4px", flex: 1, marginTop: "2px", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "4px", padding: "3px", background: "#1c1c1c" }}>
            <div style={{ flex: 1, background: "#0F0F0F", borderRadius: "2px", border: "1px solid rgba(255,255,255,0.08)", padding: "2px", display: "flex", flexDirection: "column", gap: "2px" }}>
              <div style={{ display: "flex", gap: "1px" }}>
                <div style={{ width: "2px", height: "2px", borderRadius: "1px", background: "#3B82F6" }} />
                <div style={{ width: "2px", height: "2px", borderRadius: "1px", background: "#52525B" }} />
              </div>
              <div style={{ width: "60%", height: "2px", background: "#EAB308" }} />
              <div style={{ width: "80%", height: "2px", background: "#C5C5C5" }} />
            </div>
            <div style={{ width: "38%", display: "flex", flexDirection: "column", gap: "2px" }}>
              <div style={{ width: "70%", height: "3px", background: "#FAFAF7" }} />
              <div style={{ width: "50%", height: "2px", background: "#71717A" }} />
            </div>
          </div>
        </div>
      );

    case "hero_section":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "4px", padding: "8px", boxSizing: "border-box", background: "var(--surface-3)" }}>
          <div style={{ width: "18px", height: "18px", borderRadius: "50%", background: "var(--button-primary-bg)", opacity: 0.85 }} />
          <div style={{ width: "38px", height: "5px", borderRadius: "3px", background: "var(--surface-1)" }} />
          <div style={{ width: "65px", height: "6px", borderRadius: "3px", background: "var(--text-primary)", opacity: 0.85 }} />
          <div style={{ width: "45px", height: "4px", borderRadius: "2px", background: "var(--text-secondary)", opacity: 0.6 }} />
          <div style={{ width: "85%", height: "24px", borderRadius: "4px", background: "var(--surface-1)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: "0", height: "0", borderTop: "3px solid transparent", borderBottom: "3px solid transparent", borderLeft: "5px solid var(--text-secondary)" }} />
          </div>
        </div>
      );

    case "hero_slider":
      return (
        <div style={{ width: "100%", height: "100%", position: "relative", overflow: "hidden", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "4px", padding: "8px", boxSizing: "border-box", background: "linear-gradient(135deg, rgba(30,30,45,0.95), rgba(50,50,75,0.85))" }}>
          <div style={{ width: "70px", height: "7px", borderRadius: "3px", background: "#FFFFFF", opacity: 0.95 }} />
          <div style={{ width: "50px", height: "4px", borderRadius: "2px", background: "#FFFFFF", opacity: 0.7 }} />
          <div style={{ width: "36px", height: "10px", borderRadius: "3px", background: "var(--button-primary-bg)", marginTop: "2px" }} />
          <div style={{ position: "absolute", bottom: "5px", display: "flex", gap: "3px" }}>
            <div style={{ width: "4px", height: "4px", borderRadius: "50%", background: "var(--button-primary-bg)" }} />
            <div style={{ width: "4px", height: "4px", borderRadius: "50%", background: "rgba(255,255,255,0.4)" }} />
            <div style={{ width: "4px", height: "4px", borderRadius: "50%", background: "rgba(255,255,255,0.4)" }} />
          </div>
        </div>
      );

    case "hero_slider_2":
      return (
        <div style={{ width: "100%", height: "100%", position: "relative", overflow: "hidden", display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "center", gap: "4px", padding: "10px 14px", boxSizing: "border-box", background: "linear-gradient(135deg, rgba(20,20,30,0.95), rgba(40,40,60,0.85))" }}>
          <div style={{ width: "60px", height: "7px", borderRadius: "3px", background: "#FFFFFF", opacity: 0.95 }} />
          <div style={{ width: "44px", height: "4px", borderRadius: "2px", background: "#FFFFFF", opacity: 0.7 }} />
          <div style={{ width: "32px", height: "10px", borderRadius: "3px", background: "var(--button-primary-bg)", marginTop: "2px" }} />
          <div style={{ position: "absolute", right: "8px", top: "50%", transform: "translateY(-50%)", width: "12px", height: "12px", borderRadius: "50%", background: "rgba(255,255,255,0.2)", display: "flex", alignItems: "center", justifyContent: "center", color: "#FFF", fontSize: "7px" }}>›</div>
        </div>
      );

    case "intro":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px 10px", boxSizing: "border-box", background: "var(--surface-3)" }}>
          <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "var(--surface-1)", border: "1.5px solid var(--border)", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: "14px", height: "14px", borderRadius: "50%", background: "var(--text-secondary)", opacity: 0.5 }} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "3px", flex: 1 }}>
            <div style={{ width: "55px", height: "6px", borderRadius: "3px", background: "var(--text-primary)", opacity: 0.9 }} />
            <div style={{ width: "75px", height: "4px", borderRadius: "2px", background: "var(--text-secondary)", opacity: 0.6 }} />
            <div style={{ display: "flex", gap: "3px", marginTop: "2px" }}>
              <div style={{ width: "7px", height: "7px", borderRadius: "2px", background: "var(--button-primary-bg)", opacity: 0.7 }} />
              <div style={{ width: "7px", height: "7px", borderRadius: "2px", background: "var(--button-primary-bg)", opacity: 0.7 }} />
              <div style={{ width: "7px", height: "7px", borderRadius: "2px", background: "var(--button-primary-bg)", opacity: 0.7 }} />
            </div>
          </div>
        </div>
      );

    case "text":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "4px", padding: "8px", boxSizing: "border-box", background: "var(--surface-3)" }}>
          <div style={{ width: "65px", height: "6px", borderRadius: "3px", background: "var(--text-primary)", opacity: 0.9 }} />
          <div style={{ width: "90px", height: "4px", borderRadius: "2px", background: "var(--text-secondary)", opacity: 0.6 }} />
          <div style={{ width: "80px", height: "4px", borderRadius: "2px", background: "var(--text-secondary)", opacity: 0.6 }} />
          <div style={{ width: "55px", height: "4px", borderRadius: "2px", background: "var(--text-secondary)", opacity: 0.4 }} />
        </div>
      );

    case "text_left":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "center", gap: "4px", padding: "8px 12px", boxSizing: "border-box", background: "var(--surface-3)" }}>
          <div style={{ width: "55px", height: "7px", borderRadius: "3px", background: "var(--text-primary)", opacity: 0.9 }} />
          <div style={{ width: "100px", height: "4px", borderRadius: "2px", background: "var(--text-secondary)", opacity: 0.6 }} />
          <div style={{ width: "85px", height: "4px", borderRadius: "2px", background: "var(--text-secondary)", opacity: 0.6 }} />
          <div style={{ width: "70px", height: "4px", borderRadius: "2px", background: "var(--text-secondary)", opacity: 0.4 }} />
        </div>
      );

    case "show_links":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "center", gap: "5px", padding: "8px 10px", boxSizing: "border-box", background: "var(--surface-3)" }}>
          <div style={{ width: "50px", height: "5px", borderRadius: "2px", background: "var(--text-primary)", opacity: 0.9 }} />
          <div style={{ width: "100%", display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "3px" }}>
            {[1, 2, 3].map((i) => (
              <div key={i} style={{ height: "40px", borderRadius: "3px", background: "var(--surface-1)", border: "1px solid var(--border)", padding: "2px", display: "flex", flexDirection: "column", gap: "2px" }}>
                <div style={{ width: "100%", height: "18px", borderRadius: "2px", background: "var(--surface-2)" }} />
                <div style={{ width: "70%", height: "3px", borderRadius: "1px", background: "var(--text-primary)", opacity: 0.7 }} />
                <div style={{ width: "50%", height: "2px", borderRadius: "1px", background: "var(--text-secondary)", opacity: 0.5 }} />
              </div>
            ))}
          </div>
        </div>
      );

    case "show_links_centred":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "5px", padding: "8px 10px", boxSizing: "border-box", background: "var(--surface-3)" }}>
          <div style={{ width: "50px", height: "5px", borderRadius: "2px", background: "var(--text-primary)", opacity: 0.9 }} />
          <div style={{ width: "100%", display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "3px" }}>
            {[1, 2, 3].map((i) => (
              <div key={i} style={{ height: "40px", borderRadius: "3px", background: "var(--surface-1)", border: "1px solid var(--border)", padding: "2px", display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
                <div style={{ width: "100%", height: "18px", borderRadius: "2px", background: "var(--surface-2)" }} />
                <div style={{ width: "70%", height: "3px", borderRadius: "1px", background: "var(--text-primary)", opacity: 0.7 }} />
                <div style={{ width: "50%", height: "2px", borderRadius: "1px", background: "var(--text-secondary)", opacity: 0.5 }} />
              </div>
            ))}
          </div>
        </div>
      );

    case "about_section":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px 10px", boxSizing: "border-box", background: "var(--surface-3)" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "3px", flex: 1 }}>
            <div style={{ width: "45px", height: "6px", borderRadius: "3px", background: "var(--text-primary)", opacity: 0.9 }} />
            <div style={{ width: "100%", height: "3px", borderRadius: "1px", background: "var(--text-secondary)", opacity: 0.6 }} />
            <div style={{ width: "85%", height: "3px", borderRadius: "1px", background: "var(--text-secondary)", opacity: 0.6 }} />
            <div style={{ width: "65%", height: "3px", borderRadius: "1px", background: "var(--text-secondary)", opacity: 0.4 }} />
          </div>
          <div style={{ width: "42px", height: "48px", borderRadius: "4px", background: "var(--surface-1)", border: "1px solid var(--border)", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: "16px", height: "16px", borderRadius: "2px", background: "var(--surface-2)" }} />
          </div>
        </div>
      );

    case "curriculum":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", gap: "3px", padding: "8px 10px", boxSizing: "border-box", background: "var(--surface-3)", justifyContent: "center" }}>
          <div style={{ width: "50px", height: "5px", borderRadius: "2px", background: "var(--text-primary)", opacity: 0.9, marginBottom: "2px" }} />
          {[1, 2, 3].map((i) => (
            <div key={i} style={{ width: "100%", height: "13px", borderRadius: "3px", background: "var(--surface-1)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 5px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "3px" }}>
                <div style={{ width: "4px", height: "4px", borderRadius: "50%", background: "var(--button-primary-bg)" }} />
                <div style={{ width: "35px", height: "3px", borderRadius: "1px", background: "var(--text-secondary)", opacity: 0.8 }} />
              </div>
              <div style={{ width: "5px", height: "3px", borderRadius: "1px", background: "var(--text-secondary)", opacity: 0.4 }} />
            </div>
          ))}
        </div>
      );

    case "pricing":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: "4px", padding: "6px", boxSizing: "border-box", background: "var(--surface-3)" }}>
          {[1, 2, 3].map((i) => {
            const isFeatured = i === 2;
            return (
              <div key={i} style={{ flex: 1, height: isFeatured ? "58px" : "50px", borderRadius: "3px", background: isFeatured ? "var(--surface-1)" : "var(--surface-2)", border: isFeatured ? "1.5px solid var(--button-primary-bg)" : "1px solid var(--border)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "2px", padding: "2px" }}>
                <div style={{ width: "20px", height: "3px", borderRadius: "1px", background: "var(--text-primary)", opacity: 0.85 }} />
                <div style={{ width: "16px", height: "5px", borderRadius: "2px", background: isFeatured ? "var(--button-primary-bg)" : "var(--text-primary)" }} />
                <div style={{ width: "80%", height: "6px", borderRadius: "2px", background: isFeatured ? "var(--button-primary-bg)" : "var(--border)", marginTop: "1px" }} />
              </div>
            );
          })}
        </div>
      );

    case "cta_section":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "5px", padding: "8px", boxSizing: "border-box", background: "var(--surface-3)" }}>
          <div style={{ width: "70px", height: "6px", borderRadius: "3px", background: "var(--text-primary)", opacity: 0.95 }} />
          <div style={{ width: "90px", height: "3px", borderRadius: "1px", background: "var(--text-secondary)", opacity: 0.6 }} />
          <div style={{ width: "45px", height: "12px", borderRadius: "3px", background: "var(--button-primary-bg)", marginTop: "2px" }} />
        </div>
      );

    case "featured":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "6px", padding: "8px", boxSizing: "border-box", background: "var(--surface-3)" }}>
          <div style={{ width: "45px", height: "4px", borderRadius: "2px", background: "var(--text-secondary)", opacity: 0.7 }} />
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} style={{ width: "20px", height: "12px", borderRadius: "2px", background: "var(--surface-1)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ width: "10px", height: "3px", borderRadius: "1px", background: "var(--text-secondary)", opacity: 0.5 }} />
              </div>
            ))}
          </div>
        </div>
      );

    case "testimonials":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: "5px", padding: "6px", boxSizing: "border-box", background: "var(--surface-3)" }}>
          {[1, 2].map((i) => (
            <div key={i} style={{ flex: 1, height: "54px", borderRadius: "3px", background: "var(--surface-1)", border: "1px solid var(--border)", padding: "4px", display: "flex", flexDirection: "column", gap: "2px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "3px" }}>
                <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: "var(--button-primary-bg)", opacity: 0.7 }} />
                <div style={{ width: "26px", height: "3px", borderRadius: "1px", background: "var(--text-primary)", opacity: 0.8 }} />
              </div>
              <div style={{ width: "100%", height: "3px", borderRadius: "1px", background: "var(--text-secondary)", opacity: 0.5 }} />
              <div style={{ width: "75%", height: "3px", borderRadius: "1px", background: "var(--text-secondary)", opacity: 0.5 }} />
              <div style={{ width: "20px", height: "3px", borderRadius: "1px", background: "#EAB308", opacity: 0.9, marginTop: "1px" }} />
            </div>
          ))}
        </div>
      );

    case "people_section":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: "4px", padding: "6px", boxSizing: "border-box", background: "var(--surface-3)" }}>
          {[1, 2, 3].map((i) => (
            <div key={i} style={{ flex: 1, height: "58px", borderRadius: "3px", background: "var(--surface-1)", border: "1px solid var(--border)", overflow: "hidden", display: "flex", flexDirection: "column" }}>
              <div style={{ width: "100%", height: "28px", background: "var(--surface-2)" }} />
              <div style={{ padding: "2px 3px", display: "flex", flexDirection: "column", gap: "2px" }}>
                <div style={{ width: "65%", height: "3px", borderRadius: "1px", background: "var(--text-primary)", opacity: 0.85 }} />
                <div style={{ width: "45%", height: "2px", borderRadius: "1px", background: "var(--text-secondary)", opacity: 0.5 }} />
              </div>
            </div>
          ))}
        </div>
      );

    case "faq":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", gap: "3px", padding: "8px 10px", boxSizing: "border-box", background: "var(--surface-3)", justifyContent: "center" }}>
          <div style={{ width: "30px", height: "5px", borderRadius: "2px", background: "var(--text-primary)", opacity: 0.9, marginBottom: "2px" }} />
          {[1, 2, 3].map((i) => (
            <div key={i} style={{ width: "100%", height: "12px", borderRadius: "3px", background: "var(--surface-1)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 5px" }}>
              <div style={{ width: "55px", height: "3px", borderRadius: "1px", background: "var(--text-secondary)", opacity: 0.8 }} />
              <div style={{ width: "4px", height: "4px", borderRadius: "1px", background: "var(--text-secondary)", opacity: 0.4 }}>+</div>
            </div>
          ))}
        </div>
      );

    case "skill_drop":
    case "skillDrop":
    case "skill_gate":
    case "skillGate":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "4px", padding: "8px 12px", boxSizing: "border-box", background: "var(--surface-1)" }}>
          <div style={{ width: "76%", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "3px" }}>
              <div style={{ width: "8px", height: "8px", borderRadius: "4px", background: "var(--surface-2)", border: "1px solid var(--border)" }} />
              <div style={{ width: "22px", height: "3px", borderRadius: "1px", background: "var(--text-primary)", opacity: 0.8 }} />
            </div>
            <div style={{ width: "20px", height: "6px", borderRadius: "4px", background: "var(--surface-2)", border: "1px solid var(--border)" }} />
          </div>
          <div style={{ width: "76%", flex: 1, borderRadius: "6px", background: "var(--surface-2)", border: "1px solid var(--border)", padding: "5px 6px", display: "flex", flexDirection: "column", gap: "4px", justifyContent: "center" }}>
            <div style={{ width: "68%", height: "5px", borderRadius: "2px", background: "var(--text-primary)" }} />
            <div style={{ width: "100%", height: "8px", borderRadius: "4px", background: "var(--surface-1)", border: "1px solid var(--border)", display: "flex", padding: "1px" }}>
              <div style={{ width: "50%", height: "100%", borderRadius: "3px", background: "var(--button-primary-bg)" }} />
            </div>
            <div style={{ width: "100%", height: "10px", borderRadius: "4px", background: "var(--surface-1)", border: "1px solid var(--border)" }} />
            <div style={{ width: "100%", height: "9px", borderRadius: "4px", background: "var(--button-primary-bg)" }} />
          </div>
        </div>
      );

    case "drops_showcase":
    case "dropsShowcase":
    case "skill_drop_full":
    case "skillDropFull":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", gap: "4px", padding: "7px 10px", boxSizing: "border-box", background: "var(--surface-1)" }}>
          <div style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ width: "20px", height: "4px", borderRadius: "2px", background: "var(--text-primary)", opacity: 0.7 }} />
            <div style={{ width: "24px", height: "7px", borderRadius: "999px", background: "var(--button-primary-bg)" }} />
          </div>
          <div style={{ width: "54%", height: "5px", borderRadius: "2px", background: "var(--text-primary)", alignSelf: "center" }} />
          <div style={{ width: "100%", height: "8px", borderRadius: "4px", background: "var(--button-primary-bg)" }} />
          <div style={{ width: "100%", height: "22px", borderRadius: "5px", background: "#0f172a", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 6px", boxSizing: "border-box" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              <div style={{ width: "32px", height: "3px", borderRadius: "1px", background: "#ffffff" }} />
              <div style={{ width: "16px", height: "5px", borderRadius: "999px", background: "var(--button-primary-bg)" }} />
            </div>
            <div style={{ width: "22px", height: "14px", borderRadius: "3px", background: "rgba(59,130,246,0.45)" }} />
          </div>
          <div style={{ width: "100%", height: "10px", borderRadius: "4px", background: "var(--surface-2)", border: "1px solid var(--border)" }} />
        </div>
      );

    case "chat_drop":
    case "chatDrop":
    case "chat_gate":
    case "chatGate":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", gap: "4px", padding: "8px 10px", boxSizing: "border-box", background: "var(--surface-1)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            <div style={{ width: "6px", height: "6px", borderRadius: "2px", background: "#C56B27" }} />
            <div style={{ width: "34px", height: "3.5px", borderRadius: "1.5px", background: "var(--text-primary)", opacity: 0.85 }} />
          </div>
          <div style={{ flex: 1, borderRadius: "6px", border: "1px solid var(--border)", background: "var(--surface-2)", padding: "5px 6px", display: "flex", flexDirection: "column", gap: "4px", justifyContent: "center" }}>
            <div style={{ width: "62%", height: "7px", borderRadius: "4px", background: "var(--surface-3)" }} />
            <div style={{ width: "36%", height: "14px", borderRadius: "4px", background: "rgba(197, 107, 39, 0.25)", border: "1px solid var(--border)" }} />
            <div style={{ width: "86%", padding: "3px", borderRadius: "4px", background: "var(--surface-3)", display: "flex", gap: "3px", alignItems: "center" }}>
              <div style={{ flex: 1, height: "7px", borderRadius: "3px", background: "var(--surface-1)", border: "1px solid var(--border)" }} />
              <div style={{ width: "20px", height: "7px", borderRadius: "3px", background: "#C56B27" }} />
            </div>
          </div>
        </div>
      );

    case "resource_vault":
    case "resourceVault":
    case "vault":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", gap: "4px", padding: "7px 10px", boxSizing: "border-box", background: "var(--surface-1)" }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
            <div style={{ width: "24px", height: "2px", borderRadius: "1px", background: "#C56B27" }} />
            <div style={{ width: "44px", height: "5px", borderRadius: "2px", background: "var(--text-primary)" }} />
            <div style={{ width: "70%", height: "8px", borderRadius: "3px", background: "var(--surface-2)", border: "1px solid var(--border)", display: "flex", justifyContent: "flex-end", padding: "1px" }}>
              <div style={{ width: "18px", height: "100%", borderRadius: "2px", background: "#C56B27" }} />
            </div>
          </div>
          <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px" }}>
            <div style={{ borderRadius: "4px", border: "1px solid var(--border)", background: "var(--surface-2)", padding: "3px", display: "flex", flexDirection: "column", gap: "2px" }}>
              <div style={{ flex: 1, borderRadius: "2px", background: "#1e293b" }} />
              <div style={{ width: "75%", height: "3px", borderRadius: "1px", background: "var(--text-primary)" }} />
            </div>
            <div style={{ borderRadius: "4px", border: "1px solid var(--border)", background: "var(--surface-2)", padding: "3px", display: "flex", flexDirection: "column", gap: "2px" }}>
              <div style={{ flex: 1, borderRadius: "2px", background: "#1e293b" }} />
              <div style={{ width: "68%", height: "3px", borderRadius: "1px", background: "var(--text-primary)" }} />
            </div>
          </div>
        </div>
      );

    case "custom":
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "6px", background: "linear-gradient(135deg, rgba(56, 189, 248, 0.12) 0%, rgba(129, 140, 248, 0.12) 100%)", border: "1px dashed rgba(56, 189, 248, 0.35)", borderRadius: "4px" }}>
          <div style={{ padding: "2px 7px", borderRadius: "8px", background: "rgba(56, 189, 248, 0.2)", color: "#0284c7", fontSize: "9px", fontWeight: 700, letterSpacing: "0.04em" }}>CUSTOM WIDGET</div>
          <div style={{ width: "60px", height: "4px", borderRadius: "2px", background: "var(--text-primary)", opacity: 0.8 }} />
          <div style={{ width: "40px", height: "3px", borderRadius: "1.5px", background: "var(--text-secondary)", opacity: 0.5 }} />
        </div>
      );

    default:
      return (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "4px", background: "var(--surface-3)" }}>
          <div style={{ width: "40px", height: "5px", borderRadius: "2px", background: "var(--text-primary)", opacity: 0.7 }} />
          <div style={{ width: "60px", height: "3px", borderRadius: "1px", background: "var(--text-secondary)", opacity: 0.4 }} />
        </div>
      );
  }
});

export const SectionPickerModal = component$<SectionPickerModalProps>(({ isOpen, onClose$, onSelect$, availableCustomComponents = [] }) => {
  const activeTab = useSignal(NATIVE_SECTIONS_BY_CATEGORY[0].category);
  const searchQuery = useSignal("");
  const localOpen = useSignal(isOpen);
  useTask$(({ track }) => {
    const propOpen = track(() => isOpen);
    localOpen.value = propOpen;
  });

  // Merge native and custom components
  const mergedCategories: { category: string; items: { key: string; name: string; description: string; theme?: string; customId?: string; thumbnailUrl?: string }[] }[] = JSON.parse(JSON.stringify(NATIVE_SECTIONS_BY_CATEGORY));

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
    ? mergedCategories.flatMap(c => c.items).filter(item => {
        const q = searchQuery.value.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          (item.theme && item.theme.toLowerCase().includes(q))
        );
      })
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
        <style>{`
          .section-picker-layout {
            display: flex;
            flex: 1;
            min-height: 0;
          }
          .section-picker-sidebar {
            width: 200px;
            background: var(--surface-2);
            border-right: 1px solid var(--border);
            display: flex;
            flex-direction: column;
            overflow-y: auto;
            flex-shrink: 0;
          }
          .section-picker-tab-btn {
            padding: ${spacing.sm} ${spacing.md};
            text-align: left;
            border: none;
            cursor: pointer;
            transition: all 0.2s;
            display: flex;
            align-items: center;
            justify-content: space-between;
          }
          .section-picker-grid-container {
            flex: 1;
            padding: ${spacing.lg};
            overflow-y: auto;
            background: var(--surface-1);
          }
          .section-picker-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: ${spacing.md};
          }

          @media (max-width: 768px) {
            .section-picker-layout {
              flex-direction: column !important;
            }
            .section-picker-sidebar {
              width: 100% !important;
              flex-direction: row !important;
              overflow-x: auto !important;
              border-right: none !important;
              border-bottom: 1px solid var(--border) !important;
              padding: 0 0.5rem !important;
              gap: 0 !important;
              white-space: nowrap !important;
              scrollbar-width: none !important;
            }
            .section-picker-tab-btn {
              padding: 0.625rem 0.875rem !important;
              border-radius: 0 !important;
              border-left: none !important;
              border-top: none !important;
              border-right: none !important;
              border-bottom: 2px solid transparent !important;
              margin-bottom: -1px !important;
              font-size: ${typography.sizes.xs} !important;
              gap: 0.35rem !important;
              flex-shrink: 0 !important;
            }
            .section-picker-tab-btn.active {
              border-bottom: 2px solid var(--button-primary-bg) !important;
            }
            .section-picker-grid-container {
              padding: 0.875rem !important;
            }
            .section-picker-grid {
              grid-template-columns: 1fr !important;
              gap: 0.75rem !important;
            }
          }
        `}</style>

        {/* Main Content Area: Sidebar + Grid */}
        <div class="section-picker-layout">
          
          {/* Sidebar Tabs */}
          <div class="section-picker-sidebar">
            {mergedCategories.map(cat => {
              const isActive = activeTab.value === cat.category;
              return (
                <button
                  key={cat.category}
                  type="button"
                  onClick$={() => activeTab.value = cat.category}
                  class={`section-picker-tab-btn ${isActive ? 'active' : ''}`}
                  style={{
                    background: isActive ? "var(--surface-1)" : "transparent",
                    borderLeft: isActive ? "3px solid var(--button-primary-bg)" : "3px solid transparent",
                    color: isActive ? "var(--text-primary)" : "var(--text-secondary)",
                    fontWeight: isActive ? 600 : 400,
                    fontSize: typography.sizes.sm,
                  }}
                >
                  <span>{cat.category}</span>
                  <span style={{ 
                    fontSize: typography.sizes.xs, 
                    background: "var(--surface-3)", 
                    padding: "2px 6px", 
                    borderRadius: borderRadius.pill 
                  }}>
                    {cat.items.length}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Grid Area */}
          <div class="section-picker-grid-container">
            <div class="section-picker-grid">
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
                  {/* Thumbnail / Mini Live Preview */}
                  <div style={{
                    width: "100%",
                    height: "90px",
                    background: "var(--surface-3)",
                    borderBottom: "1px solid var(--border)",
                    overflow: "hidden",
                    position: "relative",
                  }}>
                    {item.thumbnailUrl ? (
                      <img src={item.thumbnailUrl} alt={item.name} width="400" height="100" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                      <MiniSectionPreview sectionKey={item.key} />
                    )}
                  </div>
                  
                  {/* Info */}
                  <div style={{ padding: spacing.sm }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.375rem", margin: `0 0 ${spacing.xs} 0` }}>
                      <h4 style={{ margin: 0, fontSize: typography.sizes.sm, fontWeight: 600, color: "var(--text-primary)" }}>
                        {item.name}
                      </h4>
                      {item.theme && (
                        <span style={{
                          fontSize: "0.625rem",
                          fontWeight: 600,
                          color: "var(--text-secondary)",
                          background: "var(--surface-3)",
                          border: "1px solid var(--border)",
                          borderRadius: borderRadius.pill,
                          padding: "0.1rem 0.4rem",
                          whiteSpace: "nowrap",
                          flexShrink: 0,
                        }}>
                          {item.theme}
                        </span>
                      )}
                    </div>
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
