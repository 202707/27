// src/components/PageTypesModal.tsx
//
// WHAT:  Full-screen overlay modal — enable / disable content categories for a profile.
//        Matches web PageTypesModal.tsx design exactly. "links" is always required.
//
// HOW:   Receives enabled[] (slug list) from ProfileRow.enabled_categories (JSON).
//        Local toggle state — saved via invoke('update_profile') on Save.
//        Grouped by Core / Content / Commerce / Creative / Community.
//
// RULES: No routeLoader$, no server$. Saves via updateProfile() IPC.

import { component$, useSignal, useTask$, $, type Signal, type QRL } from "@builder.io/qwik";
import { LuX, LuSave, LuLoader } from "@qwikest/icons/lucide";

// ── Category catalogue ────────────────────────────────────────────────────────
const REQUIRED = "links";

const CATEGORY_GROUPS: Record<string, { slug: string; name: string; description: string }[]> = {
  Core: [
    { slug: "links",     name: "Links",     description: "Standard link list for your profile" },
    { slug: "tools",     name: "Tools",     description: "Curated tools and resources" },
    { slug: "startups",  name: "Startups",  description: "Products and ventures you've built" },
  ],
  Content: [
    { slug: "books",      name: "Books",      description: "Reading list and recommendations" },
    { slug: "courses",    name: "Courses",    description: "Online courses you offer or recommend" },
    { slug: "downloads",  name: "Downloads",  description: "Downloadable files and assets" },
    { slug: "news",       name: "News",       description: "News articles and updates" },
    { slug: "newsletter", name: "Newsletter", description: "Email newsletter sign-up" },
    { slug: "feed",       name: "Feed",       description: "RSS or activity feed" },
  ],
  Commerce: [
    { slug: "store",       name: "Store",       description: "Digital and physical product store" },
    { slug: "shop",        name: "Shop",        description: "Curated shopping picks" },
    { slug: "gears",       name: "Gears",       description: "Equipment and gear you use" },
    { slug: "wears",       name: "Wears",       description: "Clothing and fashion picks" },
    { slug: "sponsorship", name: "Sponsorship", description: "Sponsorship opportunities" },
  ],
  Creative: [
    { slug: "portfolio", name: "Portfolio", description: "Showcase your creative work" },
    { slug: "movies",    name: "Movies",    description: "Films and shows you recommend" },
    { slug: "music",     name: "Music",     description: "Music you love or create" },
    { slug: "gallery",   name: "Gallery",   description: "Photo and image gallery" },
  ],
  Community: [
    { slug: "events",     name: "Events",     description: "Live events and meetups" },
    { slug: "faqs",       name: "FAQs",       description: "Frequently asked questions" },
    { slug: "groups",     name: "Groups",     description: "Communities and groups" },
    { slug: "about",      name: "About",      description: "About you page" },
    { slug: "one-on-one", name: "1-on-1",     description: "Book personal sessions" },
  ],
};

const ALL_CATS = Object.values(CATEGORY_GROUPS).flat();

interface PageTypesModalProps {
  open: Signal<boolean>;
  enabled: Signal<string[]>;
  saving: Signal<boolean>;
  onSave$: QRL<(enabled: string[]) => Promise<void>>;
}

export const PageTypesModal = component$<PageTypesModalProps>(
  ({ open, enabled, saving, onSave$ }) => {
    const local = useSignal<string[]>([]);

    // Sync local selection when modal opens
    useTask$(({ track }) => {
      const isOpen = track(() => open.value);
      const enabledList = track(() => enabled.value);
      if (!isOpen) return;
      local.value = [...new Set([REQUIRED, ...enabledList])];
    });

    const toggle$ = $((slug: string) => {
      if (slug === REQUIRED) return;
      const cur = local.value;
      local.value = cur.includes(slug)
        ? cur.filter((s) => s !== slug)
        : [REQUIRED, ...cur.filter((s) => s !== REQUIRED), slug];
    });

    const handleSave$ = $(async () => {
      const unique = [...new Set(local.value)];
      await onSave$(unique);
    });

    const handleClose$ = $(() => { open.value = false; });

    if (!open.value) return <></>;

    const totalAll = ALL_CATS.length;
    const enabledCount = local.value.length;

    return (
      /* Overlay */
      <div
        onClick$={handleClose$}
        style={{
          position: "fixed", inset: "0", zIndex: "500",
          display: "flex", alignItems: "center", justifyContent: "center",
          padding: "1.5rem",
          background: "rgba(11,11,18,0.5)",
          backdropFilter: "blur(6px)",
        }}
      >
        {/* Container — stop propagation */}
        <div
          onClick$={(e) => e.stopPropagation()}
          style={{
            width: "100%", maxWidth: "62rem", maxHeight: "90vh",
            overflowY: "auto",
            background: "var(--surface-2)",
            color: "var(--text-primary)",
            borderRadius: "1rem",
            boxShadow: "0 24px 60px rgba(0,0,0,0.28)",
            display: "flex", flexDirection: "column",
            padding: "1.5rem", gap: "1.5rem",
          }}
        >
          {/* Header */}
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
            <div>
              <h2 style={{ margin: "0 0 0.25rem", fontSize: "1.125rem", fontWeight: "600" }}>
                Page Types &amp; Apps
              </h2>
              <p style={{ margin: "0", fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
                Enable or disable content categories for your workspace ({enabledCount}/{totalAll} enabled)
              </p>
            </div>
            <button
              onClick$={handleClose$}
              style={{
                display: "flex", alignItems: "center", justifyContent: "center",
                width: "2rem", height: "2rem", border: "none",
                background: "transparent", color: "var(--text-secondary)",
                cursor: "pointer", borderRadius: "0.375rem", flexShrink: "0",
              }}
              aria-label="Close"
            >
              <LuX style="width:1rem;height:1rem;" />
            </button>
          </div>

          {/* Groups */}
          <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
            {Object.entries(CATEGORY_GROUPS).map(([groupName, items]) => {
              const enabledInGroup = items.filter((c) => local.value.includes(c.slug)).length;
              return (
                <section key={groupName}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.75rem" }}>
                    <span style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                      {groupName}
                    </span>
                    <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                      {enabledInGroup}/{items.length} enabled
                    </span>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(240px,1fr))", gap: "0.75rem" }}>
                    {items.map((cat) => {
                      const isEnabled = local.value.includes(cat.slug);
                      const isRequired = cat.slug === REQUIRED;
                      return (
                        <div
                          key={cat.slug}
                          style={{
                            display: "flex", flexDirection: "column", gap: "0.5rem",
                            padding: "0.875rem",
                            borderRadius: "0.75rem",
                            border: isEnabled ? "1px solid var(--accent)" : "1px solid var(--border)",
                            background: "var(--surface-2)",
                            boxShadow: isEnabled ? "0 2px 8px rgba(0,0,0,0.06)" : "none",
                            transition: "border-color 150ms ease, box-shadow 150ms ease",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontWeight: "500", fontSize: "0.875rem" }}>
                              <span style={{ color: "var(--accent)", fontSize: "0.75rem", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                                {cat.slug}
                              </span>
                              {cat.name !== cat.slug && (
                                <span>{cat.name}</span>
                              )}
                              {isRequired && (
                                <span style={{
                                  fontSize: "0.625rem", fontWeight: "600", padding: "0.1rem 0.4rem",
                                  borderRadius: "9999px", border: "1px solid var(--border)",
                                  color: "var(--text-secondary)", textTransform: "uppercase",
                                }}>
                                  Required
                                </span>
                              )}
                            </div>
                            {/* Toggle switch */}
                            <button
                              type="button"
                              onClick$={() => toggle$(cat.slug)}
                              disabled={isRequired || saving.value}
                              style={{
                                position: "relative", width: "2.75rem", height: "1.5rem",
                                borderRadius: "9999px", border: "none",
                                background: isEnabled ? "var(--accent)" : "var(--muted)",
                                cursor: isRequired ? "not-allowed" : "pointer",
                                opacity: isRequired ? "0.6" : "1",
                                transition: "background 200ms ease", flexShrink: "0",
                                display: "inline-flex", alignItems: "center", justifyContent: "flex-start", padding: "0",
                              }}
                              role="switch"
                              aria-checked={isEnabled}
                            >
                              <span style={{
                                position: "absolute", top: "50%", left: "0.15rem",
                                width: "1.2rem", height: "1.2rem",
                                borderRadius: "9999px",
                                background: "var(--surface-2)",
                                boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
                                transform: isEnabled ? "translate(1.2rem,-50%)" : "translate(0,-50%)",
                                transition: "transform 200ms ease",
                              }} />
                            </button>
                          </div>
                          {cat.description && (
                            <p style={{ margin: "0", fontSize: "0.75rem", color: "var(--text-secondary)", lineHeight: "1.4" }}>
                              {cat.description}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Footer */}
          <footer style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            paddingTop: "1rem", borderTop: "1px solid var(--border)",
          }}>
            <span style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
              {enabledCount} of {totalAll} page types enabled
            </span>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button
                type="button"
                onClick$={handleClose$}
                disabled={saving.value}
                style={{
                  display: "inline-flex", alignItems: "center", justifyContent: "center",
                  padding: "0 1.25rem", height: "2.375rem",
                  borderRadius: "0.375rem", border: "1px solid var(--border)",
                  background: "transparent", color: "var(--text-secondary)",
                  fontWeight: "500", fontSize: "0.875rem", cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick$={handleSave$}
                disabled={saving.value}
                style={{
                  display: "inline-flex", alignItems: "center", justifyContent: "center",
                  gap: "0.5rem", padding: "0 1.25rem", height: "2.375rem",
                  borderRadius: "0.375rem", border: "none",
                  background: "var(--button-primary-bg)", color: "var(--button-primary-text)",
                  fontWeight: "600", fontSize: "0.875rem", cursor: saving.value ? "not-allowed" : "pointer",
                  opacity: saving.value ? "0.7" : "1",
                }}
              >
                {saving.value
                  ? <><LuLoader style="width:0.875rem;height:0.875rem;animation:spin 1s linear infinite;" /> Saving…</>
                  : <><LuSave style="width:0.875rem;height:0.875rem;" /> Save Page Settings</>
                }
              </button>
            </div>
          </footer>
        </div>
      </div>
    );
  }
);
