import { component$, Slot, useContextProvider, createContextId, useStore, useVisibleTask$, $, QRL } from "@builder.io/qwik";
import { listCommunities } from "~/lib/ipc";
import { beginSwrSync, getSwrData, setSwrData, subscribeSwrInvalidate } from "~/lib/app-swr-cache";

export interface CommunityState {
  communities: any[];
  loading: boolean;
  error: string;
  refresh: QRL<() => Promise<void>>;
}

export const CommunityStateContext = createContextId<CommunityState>("community_state_context");

const COMMUNITY_SWR_KEY = "community:layout";

export default component$(() => {
  const cached = getSwrData<any[]>(COMMUNITY_SWR_KEY);
  const state = useStore<CommunityState>({
    communities: cached || [],
    loading: !cached,
    error: "",
    refresh: $(async () => {}),
  });

  const fetchData = $(async (silent = false) => {
    const hasWarm = !state.loading || state.communities.length > 0;
    if (!silent && !hasWarm) state.loading = true;
    const endSync = silent || hasWarm ? beginSwrSync(COMMUNITY_SWR_KEY) : null;
    try {
      const res = await listCommunities();
      state.communities = res || [];
      setSwrData<any[]>(COMMUNITY_SWR_KEY, state.communities);
    } catch (e: any) {
      state.error = e.message;
    } finally {
      state.loading = false;
      endSync?.();
    }
  });

  state.refresh = $(async () => { await fetchData(false); });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    const unsub = subscribeSwrInvalidate(["community"], () => {
      fetchData(true);
    });
    cleanup(unsub);
    fetchData(Boolean(getSwrData<any[]>(COMMUNITY_SWR_KEY)));
  });

  useContextProvider(CommunityStateContext, state);

  return <Slot />;
});
