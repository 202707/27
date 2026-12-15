import { component$, Slot, useContextProvider, createContextId, useStore, useVisibleTask$, $, QRL } from "@builder.io/qwik";
import type { CmsRow, ContentRow } from "~/lib/types";
import { beginSwrSync, getSwrData, setSwrData, subscribeSwrInvalidate } from "~/lib/app-swr-cache";

export interface ContentState {
  hubs: CmsRow[];
  contentItems: ContentRow[];
  collections: any[];
  analyticsData: import("~/lib/types").ContentAnalyticsRow[];
  cmsAnalyticsData: import("~/lib/types").CmsAnalyticsRow[];
  loading: boolean;
  contentLoading: boolean;
  error: string;
  trace: string;
  refresh: QRL<() => Promise<void>>;
}

export const ContentContext = createContextId<ContentState>("content_context");

const CONTENT_SWR_KEY = "content:layout";

interface ContentSwrSnapshot {
  hubs: CmsRow[];
  contentItems: ContentRow[];
  collections: any[];
  analyticsData: import("~/lib/types").ContentAnalyticsRow[];
  cmsAnalyticsData: import("~/lib/types").CmsAnalyticsRow[];
}

export default component$(() => {
  const cached = getSwrData<ContentSwrSnapshot>(CONTENT_SWR_KEY);
  const state = useStore<ContentState>({
    hubs: cached?.hubs || [],
    contentItems: cached?.contentItems || [],
    collections: cached?.collections || [],
    analyticsData: cached?.analyticsData || [],
    cmsAnalyticsData: cached?.cmsAnalyticsData || [],
    loading: !cached,
    contentLoading: !cached,
    error: "",
    trace: cached ? "CACHE_HIT" : "INIT",
    refresh: $(async () => {}),
  });

  const fetchData = $(async (silent = false) => {
    const hasWarm = state.hubs.length > 0;
    if (!silent && !hasWarm) {
      state.loading = true;
      state.contentLoading = true;
    }
    state.trace = "STARTED";
    const endSync = hasWarm || silent ? beginSwrSync(CONTENT_SWR_KEY) : null;
    try {
      state.trace = "AWAITING_IPC";
      const { listCms, listContent, listCollections, getContentAnalytics, getAllCmsAnalytics } = await import("~/lib/ipc");
      const { invoke } = await import("@tauri-apps/api/core");

      // Fire background tasks in parallel — never block /dashboard/content hub cards on full article bodies
      invoke("aggregate_content_analytics", { forceRefresh: false }).catch(e => console.error("Content aggregation failed:", e));

      const contentPromise = Promise.all([
        listContent().catch(e => { console.warn("listContent failed:", e); return []; }),
        listCollections().catch(e => { console.warn("listCollections failed:", e); return []; }),
      ]).then(([contentRes, collectionsRes]) => {
        state.contentItems = contentRes || [];
        state.collections = collectionsRes || [];
      }).finally(() => {
        state.contentLoading = false;
      });

      const analyticsPromise = Promise.all([
        getContentAnalytics().catch(e => { console.warn("getContentAnalytics failed:", e); return []; }),
        getAllCmsAnalytics().catch(e => { console.warn("getAllCmsAnalytics failed:", e); return []; }),
      ]).then(([contentAnalytics, cmsAnalytics]) => {
        state.analyticsData = contentAnalytics || [];
        state.cmsAnalyticsData = cmsAnalytics || [];
      });

      // Unblock /dashboard/content hub grid as soon as lightweight listCms resolves
      const hubsRes = await listCms().catch(e => { console.warn("listCms failed:", e); return []; });
      state.trace = "IPC_SUCCESS";
      state.hubs = hubsRes || [];
      state.loading = false;

      await Promise.all([contentPromise, analyticsPromise]);
      setSwrData<ContentSwrSnapshot>(CONTENT_SWR_KEY, {
        hubs: state.hubs,
        contentItems: state.contentItems,
        collections: state.collections,
        analyticsData: state.analyticsData,
        cmsAnalyticsData: state.cmsAnalyticsData,
      });
    } catch (e: any) {
      console.error("Failed to load content context:", e);
      state.error = String(e);
      state.trace = "IPC_ERROR";
      state.contentLoading = false;
    } finally {
      state.loading = false;
      endSync?.();
    }
  });

  state.refresh = $(async () => { await fetchData(false); });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ cleanup }) => {
    const unsub = subscribeSwrInvalidate(["content"], () => {
      fetchData(true);
    });
    cleanup(unsub);
    await fetchData(Boolean(getSwrData<ContentSwrSnapshot>(CONTENT_SWR_KEY)));
  }, { strategy: "document-ready" });

  useContextProvider(ContentContext, state);

  return <Slot />;
});
