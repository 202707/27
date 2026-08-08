import { component$, useSignal, $, useContext, useComputed$ } from "@builder.io/qwik";
import { useLocation, type StaticGenerateHandler } from "@builder.io/qwik-city";

export const onStaticGenerate: StaticGenerateHandler = () => {
  return {
    params: [
      { "cms-slug": "blog" },
      { "cms-slug": "n" },
      { "cms-slug": "notes" },
      { "cms-slug": "docs" },
      { "cms-slug": "directory" },
      { "cms-slug": "articles" },
      { "cms-slug": "guides" },
      { "cms-slug": "skills" },
      { "cms-slug": "prompt" },
      { "cms-slug": "compare" },
      { "cms-slug": "alternative" },
      { "cms-slug": "posts" },
      { "cms-slug": "tools" },
      { "cms-slug": "links" },
      { "cms-slug": "listing" },
      { "cms-slug": "booking" },
      { "cms-slug": "services" },
      { "cms-slug": "courses" },
      { "cms-slug": "sponsorship" },
      { "cms-slug": "downloads" },
      { "cms-slug": "events" },
      { "cms-slug": "meetings" },
      { "cms-slug": "webinars" },
      { "cms-slug": "community" },
      { "cms-slug": "page" },
      { "cms-slug": "videos" },
      { "cms-slug": "podcast" },
      { "cms-slug": "membership" },
      { "cms-slug": "subscription" },
      { "cms-slug": "ai-tools" },
      { "cms-slug": "store" },
      { "cms-slug": "forms" },
      { "cms-slug": "jobs" },
      { "cms-slug": "subscribers" },
    ],
  };
};
import { designSystem } from "~/lib/design-system";
import { ProductTable, type ProductItem } from "~/components/ProductTable";
import { publishContent, unpublishContent, deleteContent, createContent, updateContent, createCollection } from "~/lib/ipc";
import { ArticleForm } from "~/components/ArticleForm";
import { useAppContext } from "~/lib/app-context";
import { ContentContext } from "../layout";
import type { ContentRow, CmsRow } from "~/lib/types";

const { spacing } = designSystem;

export default component$(() => {
  const loc = useLocation();
  const slug = loc.params["cms-slug"];
  
  const app = useAppContext();
  const state = useContext(ContentContext);
  
  const cmsHub = useComputed$<CmsRow | null>(() => {
    return state.hubs.find(h => h.slug === slug) || null;
  });
  
  const contentItems = useComputed$<ProductItem[]>(() => {
    if (!cmsHub.value) return [];
    return state.contentItems
      .filter((r) => r.cms_id === cmsHub.value!.id)
      .map((r: ContentRow) => ({
        id: r.id,
        title: r.title,
        slug: r.slug,
        excerpt: r.excerpt,
        published: r.published === 1,
      }));
  });
  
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
  const formMediaId = useSignal("");
  const formAdditionalDetails = useSignal<any[]>([]);
  const isFormOpen = useSignal(false);
  const isSaving = useSignal(false);

  const handleEdit = $(async (id: string) => {
    editingContentId.value = id;
    
    // Find the item in our local state to hydrate the form
    const item = state.contentItems.find(c => c.id === id);
    if (item) {
      formTitle.value = item.title || "";
      formSlug.value = item.slug || "";
      formContent.value = item.content || "";
      formExcerpt.value = item.excerpt || "";
      formHeroImageUrl.value = item.hero_image_url || "";
      formMediaId.value = item.media_id || "";
      formCtaButtonUrl.value = item.cta_button_url || "";
      formCtaButtonText.value = item.cta_button_text || "";
      formPublished.value = item.published === 1;
      formSecret.value = item.hidden === 1;
      formCollectionId.value = item.collection_id || "";
      formHideAuthor.value = item.hide_author === 1;
      
      try {
        if (item.additional_details) {
          formAdditionalDetails.value = JSON.parse(item.additional_details);
        } else {
          formAdditionalDetails.value = [];
        }
      } catch {
        formAdditionalDetails.value = [];
      }
      
      if (item.image_ads) {
        try {
          const ads = JSON.parse(item.image_ads);
          formImageAdsEnabled.value = true;
          formImageAdsImageUrl.value = ads.imageUrl || "";
          formImageAdsText.value = ads.text || "";
          formImageAdsUrl.value = ads.url || "";
        } catch {
          formImageAdsEnabled.value = false;
        }
      } else {
        formImageAdsEnabled.value = false;
        formImageAdsImageUrl.value = "";
        formImageAdsText.value = "";
        formImageAdsUrl.value = "";
      }
      isFormOpen.value = true;
    }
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

  if (state.error) {
    return (
      <div style="padding: 2rem; color: var(--error);">
        Failed to load content context: {state.error}
      </div>
    );
  }

  if (state.loading && state.hubs.length === 0) {
    return (
      <div style="padding: 1rem; display: flex; flex-direction: column; gap: 0.5rem; flex: 1;">
        <div style="display: flex; align-items: center; gap: 1rem; padding: 1rem; background: var(--surface-2); border-radius: 0.5rem; animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;">
          <div style="width: 2rem; height: 1.5rem; background: var(--border); border-radius: 0.25rem;" />
          <div style="flex: 1; height: 1.5rem; background: var(--border); border-radius: 0.25rem;" />
          <div style="flex: 2; height: 1.5rem; background: var(--border); border-radius: 0.25rem;" />
          <div style="width: 4rem; height: 1.5rem; background: var(--border); border-radius: 1rem;" />
          <div style="width: 3rem; height: 1.5rem; background: var(--border); border-radius: 0.25rem;" />
        </div>
        <div style="display: flex; align-items: center; gap: 1rem; padding: 1rem; background: var(--surface-2); border-radius: 0.5rem; animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite; animation-delay: 150ms;">
          <div style="width: 2rem; height: 1.5rem; background: var(--border); border-radius: 0.25rem;" />
          <div style="flex: 1; height: 1.5rem; background: var(--border); border-radius: 0.25rem;" />
          <div style="flex: 2; height: 1.5rem; background: var(--border); border-radius: 0.25rem;" />
          <div style="width: 4rem; height: 1.5rem; background: var(--border); border-radius: 1rem;" />
          <div style="width: 3rem; height: 1.5rem; background: var(--border); border-radius: 0.25rem;" />
        </div>
        <div style="display: flex; align-items: center; gap: 1rem; padding: 1rem; background: var(--surface-2); border-radius: 0.5rem; animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite; animation-delay: 300ms;">
          <div style="width: 2rem; height: 1.5rem; background: var(--border); border-radius: 0.25rem;" />
          <div style="flex: 1; height: 1.5rem; background: var(--border); border-radius: 0.25rem;" />
          <div style="flex: 2; height: 1.5rem; background: var(--border); border-radius: 0.25rem;" />
          <div style="width: 4rem; height: 1.5rem; background: var(--border); border-radius: 1rem;" />
          <div style="width: 3rem; height: 1.5rem; background: var(--border); border-radius: 0.25rem;" />
        </div>
      </div>
    );
  }


  if (!cmsHub.value) {
    return (
      <div style="padding: 2rem;">
        CMS Hub not found for {slug}
      </div>
    );
  }

  return (
    <div style={`display:flex;flex-direction:column;gap:${spacing.lg};flex:1;background:var(--surface-1);`}>
      <ProductTable
        products={contentItems}
        profileSlug={cmsHub.value.profile_id}
        pathPrefix={`/${slug}/`}
        showPrice={false}
        showSales={false}
        onEdit$={handleEdit}
        onDelete$={handleDelete}
        onToggleStatus$={handleToggleStatus}
      >
        <button
          q:slot="headerActions"
          onClick$={$(() => {
             formTitle.value = "";
             formSlug.value = "";
             formExcerpt.value = "";
             formContent.value = "";
             isCreating.value = true;
             isFormOpen.value = true;
          })}
          style="background:var(--button-primary-bg);color:var(--button-primary-text);border:none;border-radius:0.5rem;height:2rem;padding:0 1rem;font-weight:500;cursor:pointer;display:flex;align-items:center;white-space:nowrap;"
        >
          + New {cmsHub.value.title}
        </button>
      </ProductTable>

      <ArticleForm
          title={formTitle}
          slug={formSlug}
          excerpt={formExcerpt}
          content={formContent}
          heroImageUrl={formHeroImageUrl}
          mediaId={formMediaId}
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
          collections={{ value: state.collections } as any}
          additionalDetails={formAdditionalDetails}
          isEditing={!!editingContentId.value}
          isSaving={isSaving.value}
          isOpen={isFormOpen}
          entityLabel={cmsHub.value.title}
          contentId={editingContentId.value}
          onSave$={$(async () => {
             if (!cmsHub.value) return;
             isSaving.value = true;
             const adsPayload = formImageAdsEnabled.value 
               ? JSON.stringify({ imageUrl: formImageAdsImageUrl.value, text: formImageAdsText.value, url: formImageAdsUrl.value })
               : undefined;
               
             const baseData = {
               title: formTitle.value,
               slug: formSlug.value || formTitle.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, ''),
               content: formContent.value,
               excerpt: formExcerpt.value,
               hero_image_url: formHeroImageUrl.value,
               media_id: formMediaId.value || undefined,
               cta_button_url: formCtaButtonUrl.value,
               cta_button_text: formCtaButtonText.value,
               additional_details: JSON.stringify(formAdditionalDetails.value),
               published: formPublished.value ? 1 : 0,
               hidden: formSecret.value ? 1 : 0,
               collection_id: formCollectionId.value || undefined,
               hide_author: formHideAuthor.value ? 1 : 0,
               image_ads: adsPayload
             };

             try {
               const activeProfile = app.profiles.value.find(p => p.id === app.activeProfileId.value);
               const userId = activeProfile?.user_id || "system";
               
               if (editingContentId.value) {
                 await updateContent(editingContentId.value, baseData);
               } else {
                 await createContent({ cms_id: cmsHub.value.id, user_id: userId, category_id: cmsHub.value.category_id || undefined, ...baseData });
               }
               await state.refresh();
               isCreating.value = false;
               isFormOpen.value = false;
               editingContentId.value = null;
             } catch (e) {
               alert("Failed to save content");
               console.error(e);
             } finally {
               isSaving.value = false;
             }
          })}
          onCancel$={$(() => {
             isFormOpen.value = false;
             setTimeout(() => {
               editingContentId.value = null;
               isCreating.value = false;
             }, 300);
          })}
          onCreateCollection$={$(async (colData) => {
             try {
               const res = await createCollection(colData);
               return res;
             } catch (e) {
               console.error("Failed to create collection:", e);
               alert("Failed to create collection");
               return null;
             }
          })}
        />
    </div>
  );
});
