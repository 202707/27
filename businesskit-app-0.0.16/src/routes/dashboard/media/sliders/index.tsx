// src/routes/dashboard/media/sliders/index.tsx
//
// Sliders & Banners route — Manage, create, edit, and delete image gallery carousels.

import {
  component$,
  useSignal,
  useVisibleTask$,
  useStyles$,
  $,
} from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import {
  LuPlus,
  LuSliders,
  LuImage,
  LuPencil,
  LuTrash2,
  LuLoader,
  LuSearch,
} from "@qwikest/icons/lucide";
import { SliderModal } from "~/components/media/SliderModal";
import { type Slider } from "~/components/media/SliderPickerModal";
import { invoke } from "@tauri-apps/api/core";

const SLIDERS_TOOLBAR_STYLES = `
  .sliders-toolbar {
    margin-bottom: 1.25rem;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    flex-wrap: wrap;
  }
  .sliders-toolbar-search {
    position: relative;
    width: 320px;
  }
  @media (max-width: 640px) {
    .sliders-toolbar {
      flex-direction: column;
      align-items: stretch;
      gap: 0.75rem;
    }
    .sliders-toolbar-search {
      width: 100% !important;
    }
    .sliders-toolbar-button {
      width: 100%;
      justify-content: center;
    }
  }
`;

const slidersSessionCache: { current: Slider[] | null } = { current: null };
const PAGE_SIZE = 30;

export default component$(() => {
  useStyles$(SLIDERS_TOOLBAR_STYLES);
  const sliders = useSignal<Slider[]>([]);
  const loading = useSignal(true);
  const error = useSignal<string | null>(null);
  const search = useSignal("");
  const displayLimit = useSignal(PAGE_SIZE);

  const sliderModalOpen = useSignal(false);
  const editingSlider = useSignal<Slider | null>(null);

  const loadSliders = $(async () => {
    if (slidersSessionCache.current !== null) {
      sliders.value = slidersSessionCache.current;
      loading.value = false;
    } else {
      loading.value = true;
    }
    error.value = null;
    try {
      const list = await invoke<Slider[]>("sliders_list");
      sliders.value = list;
      slidersSessionCache.current = list;
    } catch (e) {
      error.value = String(e);
    } finally {
      loading.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    track(() => search.value);
    displayLimit.value = PAGE_SIZE;
    loadSliders();
  });

  const handleDelete = $(async (id: string, title: string) => {
    if (!confirm(`Are you sure you want to delete slider "${title}"?`)) return;
    try {
      await invoke("sliders_delete", { sliderId: id });
      sliders.value = sliders.value.filter((s) => s.id !== id);
      slidersSessionCache.current = sliders.value;
    } catch (e) {
      alert(`Error deleting slider: ${e}`);
    }
  });

  const filteredSliders = sliders.value.filter((s) =>
    s.title.toLowerCase().includes(search.value.toLowerCase()) ||
    s.id.toLowerCase().includes(search.value.toLowerCase())
  );

  return (
    <div>
      {/* Responsive Toolbar Line: Search Input + Create Slider Button */}
      <div class="sliders-toolbar">
        <div class="sliders-toolbar-search">
          <input
            type="text"
            placeholder="Search sliders by title..."
            value={search.value}
            onInput$={(e) => { search.value = (e.target as HTMLInputElement).value; }}
            style={{
              width: "100%",
              height: "2rem",
              padding: "0 0.75rem 0 2.25rem",
              background: "var(--field-fill)",
              border: "1px solid var(--border)",
              borderRadius: "0.375rem",
              color: "var(--text-primary)",
              fontSize: "0.8125rem",
              outline: "none",
            }}
          />
          <LuSearch style="position:absolute;left:0.75rem;top:0.5rem;width:0.875rem;height:0.875rem;color:var(--text-secondary);" />
        </div>

        <button
          type="button"
          class="sliders-toolbar-button"
          onClick$={() => { editingSlider.value = null; sliderModalOpen.value = true; }}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.375rem",
            height: "2rem",
            padding: "0 0.875rem",
            background: "var(--button-primary-bg)",
            color: "var(--button-primary-text)",
            border: "none",
            borderRadius: "0.375rem",
            fontSize: "0.8125rem",
            fontWeight: "600",
            cursor: "pointer",
            whiteSpace: "nowrap",
          }}
        >
          <LuPlus style="width:0.875rem;height:0.875rem;" /> Create Slider
        </button>
      </div>

      {error.value && (
        <div style={{ padding: "0.75rem 1rem", background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.25)", borderRadius: "0.375rem", color: "var(--error)", fontSize: "0.8125rem", marginBottom: "1rem" }}>
          {error.value}
        </div>
      )}

      {loading.value ? (
        <div style={{ padding: "4rem 2rem", textAlign: "center", color: "var(--text-secondary)", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem" }}>
          <LuLoader class="animate-spin" style={{ width: "1.25rem", height: "1.25rem" }} />
          <span>Loading gallery sliders...</span>
        </div>
      ) : filteredSliders.length === 0 ? (
        /* Empty State */
        <div style={{ padding: "4rem 2rem", textAlign: "center", background: "var(--surface-2)", border: "1px dashed var(--border)", borderRadius: "0.75rem" }}>
          <LuSliders style="width:2.5rem;height:2.5rem;color:var(--text-secondary);margin:0 auto 0.75rem;" />
          <h3 style={{ fontSize: "1rem", fontWeight: "600", color: "var(--text-primary)", marginBottom: "0.25rem" }}>
            No Sliders or Hero Banners Created
          </h3>
          <p style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "1.25rem" }}>
            Organize your product images into interactive sliders for storefronts and landing pages.
          </p>
          <button
            type="button"
            onClick$={() => { editingSlider.value = null; sliderModalOpen.value = true; }}
            style={{
              padding: "0.5rem 1.25rem",
              background: "var(--button-primary-bg)",
              color: "var(--button-primary-text)",
              border: "none",
              borderRadius: "0.375rem",
              fontSize: "0.875rem",
              fontWeight: "600",
              cursor: "pointer",
            }}
          >
            + Create First Slider
          </button>
        </div>
      ) : (
        /* Grid of Sliders */
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "1rem" }}>
            {filteredSliders.slice(0, displayLimit.value).map((slider) => (
              <div
                key={slider.id}
                style={{
                  padding: "1rem",
                  background: "var(--surface-2)",
                  border: "1px solid var(--border)",
                  borderRadius: "0.5rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.75rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <h3 style={{ fontSize: "0.9375rem", fontWeight: "600", color: "var(--text-primary)", margin: 0 }}>
                      {slider.title}
                    </h3>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.15rem" }}>
                      ID: <code style={{ fontFamily: "monospace" }}>{slider.id}</code>
                    </div>
                  </div>

                  <span style={{ padding: "0.2rem 0.5rem", borderRadius: "0.25rem", background: "var(--surface-3)", color: "var(--text-secondary)", fontSize: "0.7rem", fontWeight: "600" }}>
                    {slider.items.length} {slider.items.length === 1 ? "slide" : "slides"}
                  </span>
                </div>

                {/* Thumbnail Strip */}
                <div style={{ display: "flex", gap: "0.5rem", overflowX: "auto", paddingBottom: "0.25rem", minHeight: "3.5rem" }}>
                  {slider.items.length === 0 ? (
                    <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontStyle: "italic", display: "flex", alignItems: "center" }}>
                      No images added yet
                    </div>
                  ) : (
                    slider.items.map((item, idx) => (
                      <div
                        key={item.id || idx}
                        style={{
                          width: "3.5rem",
                          height: "3.5rem",
                          borderRadius: "0.375rem",
                          border: "1px solid var(--border)",
                          overflow: "hidden",
                          background: "var(--surface-3)",
                          flexShrink: 0,
                        }}
                      >
                        {item.media_url ? (
                          <img src={item.media_url} alt="Slide preview" width="56" height="56" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        ) : (
                          <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-secondary)" }}>
                            <LuImage style={{ width: "1rem", height: "1rem" }} />
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {/* Action Buttons */}
                <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", borderTop: "1px solid var(--border)", paddingTop: "0.625rem", marginTop: "auto" }}>
                  <button
                    type="button"
                    onClick$={() => { editingSlider.value = slider; sliderModalOpen.value = true; }}
                    style={{
                      padding: "0.35rem 0.65rem",
                      background: "var(--surface-3)",
                      border: "1px solid var(--border)",
                      borderRadius: "0.25rem",
                      fontSize: "0.75rem",
                      fontWeight: "600",
                      color: "var(--text-primary)",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.25rem",
                    }}
                  >
                    <LuPencil style={{ width: "0.75rem", height: "0.75rem" }} /> Edit
                  </button>

                  <button
                    type="button"
                    onClick$={() => handleDelete(slider.id, slider.title)}
                    style={{
                      padding: "0.35rem 0.65rem",
                      background: "rgba(239,68,68,0.1)",
                      border: "1px solid rgba(239,68,68,0.2)",
                      borderRadius: "0.25rem",
                      fontSize: "0.75rem",
                      fontWeight: "600",
                      color: "#ef4444",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.25rem",
                    }}
                  >
                    <LuTrash2 style={{ width: "0.75rem", height: "0.75rem" }} /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination footer */}
          {filteredSliders.length > PAGE_SIZE && (
            <div style={{ padding: "0.75rem 0.875rem", borderTop: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem", marginTop: "1.5rem" }}>
              <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                Showing {Math.min(displayLimit.value, filteredSliders.length)} of {filteredSliders.length} sliders · newest first
              </span>
              {displayLimit.value < filteredSliders.length && (
                <button
                  type="button"
                  onClick$={() => { displayLimit.value += PAGE_SIZE; }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.35rem",
                    background: "var(--surface-3)",
                    border: "1px solid var(--border)",
                    borderRadius: "0.375rem",
                    padding: "0.35rem 0.875rem",
                    fontSize: "0.8125rem",
                    color: "var(--text-secondary)",
                    cursor: "pointer",
                    fontWeight: "500",
                  }}
                >
                  Load More (+{PAGE_SIZE})
                </button>
              )}
            </div>
          )}
        </>
      )}

      {/* Slider Create / Edit Modal */}
      <SliderModal
        open={sliderModalOpen}
        editingSlider={editingSlider.value}
        onSaved$={$(async () => {
          slidersSessionCache.current = null;
          await loadSliders();
        })}
      />
    </div>
  );
});

export const head: DocumentHead = {
  title: "Sliders & Banners — BusinessKit",
};
