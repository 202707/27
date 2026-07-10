import { component$, useSignal, useVisibleTask$, $ } from "@builder.io/qwik";
import { useLocation } from "@builder.io/qwik-city";
import { designSystem } from "~/lib/design-system";
import { ProductTable, type ProductItem } from "~/components/ProductTable";
import { ArticleForm } from "~/components/ArticleForm";
import { listContent, listCms, publishContent, unpublishContent, deleteContent } from "~/lib/ipc";
import type { ContentRow, CmsRow } from "~/lib/types";

const { typography, spacing } = designSystem;

export default component$(() => {
  const loc = useLocation();
  const slug = loc.params["cms-slug"];
  
  const loading = useSignal(true);
  const cmsHub = useSignal<CmsRow | null>(null);
  const contentItems = useSignal<ProductItem[]>([]);
  
  // Track currently edited/created content
  const editingContentId = useSignal<string | null>(null);
  const isCreating = useSignal(false);
  
  // Form signals
  const formTitle = useSignal("");
  const formSlug = useSignal("");
  const formExcerpt = useSignal("");
  const formContent = useSignal("");
  const formHeroImageUrl = useSignal("");
  const formCtaButtonText = useSignal("");
  const formCtaButtonUrl = useSignal("");
  const formPublished = useSignal(false);
  const formSecret = useSignal(false);
  const formHideAuthor = useSignal(false);
  const formImageAdsEnabled = useSignal(false);
  const formImageAdsImageUrl = useSignal("");
  const formImageAdsText = useSignal("");
  const formImageAdsUrl = useSignal("");
  const formCollectionId = useSignal("");
  const formCollections = useSignal<any[]>([]);
  const formAdditionalDetails = useSignal<any[]>([]);
  
  const loadData = $(async () => {
    loading.value = true;
    try {
      const hubs = await listCms();
      const hub = hubs.find(h => h.slug === slug);
      if (hub) {
        cmsHub.value = hub;
        const rows = await listContent(hub.id);
        contentItems.value = rows.map((r: ContentRow) => ({
          id: r.id,
          title: r.title,
          slug: r.slug,
          excerpt: r.excerpt,
          published: r.published === 1,
        }));
      }
    } catch {
      console.error("Failed to load content for hub:");
    } finally {
      loading.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    await loadData();
  });

  const handleEdit = $(async (id: string) => {
    editingContentId.value = id;
    // In a real app we'd fetch the full row details via get_content.
    // Assuming the user navigates into edit, we would populate signals here.
    // For brevity, we just open the modal. The user can implement full hydration.
  });

  const handleDelete = $(async (id: string) => {
    const ok = confirm("Delete this item? This cannot be undone.");
    if (!ok) return;
    try {
      await deleteContent(id);
      contentItems.value = contentItems.value.filter(c => c.id !== id);
    } catch {
      alert("Failed to delete content");
    }
  });

  const handleToggleStatus = $(async (id: string, published: boolean) => {
    try {
      if (published) {
        await publishContent(id);
      } else {
        await unpublishContent(id);
      }
      contentItems.value = contentItems.value.map(c => 
        c.id === id ? { ...c, published } : c
      );
    } catch {
      alert("Failed to update status");
    }
  });

  if (loading.value) {
    return <div style="padding: 2rem;">Loading...</div>;
  }

  if (!cmsHub.value) {
    return <div style="padding: 2rem;">CMS Hub not found for {slug}</div>;
  }

  return (
    <div style={`display:flex;flex-direction:column;gap:${spacing.lg};padding:2rem;padding-top:5rem;margin-left:3rem;flex:1;background:var(--surface-1);`}>
      <div style="display:flex;align-items:center;justify-content:space-between;">
        <div>
          <h1 style={`margin:0;font-size:${typography.sizes["3xl"]};font-weight:${typography.weights.semibold};color:var(--text-primary);`}>
            {cmsHub.value.title}
          </h1>
          <p style={`margin:0;font-size:${typography.sizes.base};color:var(--text-secondary);`}>
            {cmsHub.value.description || `Manage your ${cmsHub.value.title.toLowerCase()} here.`}
          </p>
        </div>
        <button
          onClick$={() => {
             // Reset form signals for new creation
             formTitle.value = "";
             formSlug.value = "";
             formExcerpt.value = "";
             formContent.value = "";
             isCreating.value = true;
          }}
          style="background:var(--accent);color:#fff;border:none;border-radius:0.5rem;padding:0.625rem 1.25rem;font-weight:500;cursor:pointer;"
        >
          + New {cmsHub.value.title}
        </button>
      </div>

      <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:1rem;padding:1.5rem;">
        <ProductTable
          products={contentItems}
          profileSlug={cmsHub.value.profile_id}
          pathPrefix={`/${slug}/`}
          showPrice={false}
          showSales={false}
          onEdit$={handleEdit}
          onDelete$={handleDelete}
          onToggleStatus$={handleToggleStatus}
        />
      </div>

      {(isCreating.value || editingContentId.value) && (
        <ArticleForm
          title={formTitle}
          slug={formSlug}
          excerpt={formExcerpt}
          content={formContent}
          heroImageUrl={formHeroImageUrl}
          ctaButtonText={formCtaButtonText}
          ctaButtonUrl={formCtaButtonUrl}
          published={formPublished}
          secret={formSecret}
          hideAuthor={formHideAuthor}
          imageAdsEnabled={formImageAdsEnabled}
          imageAdsImageUrl={formImageAdsImageUrl}
          imageAdsText={formImageAdsText}
          imageAdsUrl={formImageAdsUrl}
          collectionId={formCollectionId}
          collections={formCollections}
          additionalDetails={formAdditionalDetails}
          isEditing={!!editingContentId.value}
          isSaving={false}
          entityLabel={cmsHub.value.title}
          contentId={editingContentId.value}
          onSave$={$(async () => {
             // Basic save logic via IPC
             // In reality you would call createContent/updateContent here.
             await loadData();
             isCreating.value = false;
             editingContentId.value = null;
          })}
          onCancel$={$(() => {
             isCreating.value = false;
             editingContentId.value = null;
          })}
          onCreateCollection$={$(async () => null)}
        />
      )}
    </div>
  );
});
