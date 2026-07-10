import { component$, Slot, useContextProvider, createContextId, useStore, useVisibleTask$, $, QRL } from "@builder.io/qwik";
import { listCms, listContent, listCollections } from "~/lib/ipc";
import type { CmsRow, ContentRow } from "~/lib/types";

export interface ContentState {
  hubs: CmsRow[];
  contentItems: ContentRow[];
  collections: any[];
  loading: boolean;
  error: string;
  trace: string;
  refresh: QRL<() => Promise<void>>;
}

export const ContentContext = createContextId<ContentState>("content_context");

export default component$(() => {
  const state = useStore<ContentState>({
    hubs: [],
    contentItems: [],
    collections: [],
    loading: true,
    error: "",
    trace: "INIT",
    refresh: $(async () => {}),
  });

  const fetchData = $(async () => {
    state.loading = true;
    state.trace = "STARTED";
    try {
      state.trace = "AWAITING_IPC";
      const [hubsRes, contentRes, collectionsRes] = await Promise.all([
        listCms(),
        listContent(),
        listCollections(),
      ]);
      state.trace = "IPC_SUCCESS";
      state.hubs = hubsRes || [];
      state.contentItems = contentRes || [];
      state.collections = collectionsRes || [];
    } catch (e: any) {
      console.error("Failed to load content context:", e);
      state.error = String(e);
      state.trace = "IPC_ERROR";
    } finally {
      state.loading = false;
    }
  });

  state.refresh = fetchData;

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    await fetchData();
  }, { strategy: "document-ready" });

  useContextProvider(ContentContext, state);

  return <Slot />;
});
