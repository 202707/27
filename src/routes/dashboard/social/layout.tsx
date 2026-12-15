import { component$, Slot, useContextProvider, createContextId, useStore, useVisibleTask$, $, QRL } from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { beginSwrSync, getSwrData, setSwrData, subscribeSwrInvalidate } from "~/lib/app-swr-cache";

export interface SocialState {
  accounts: any[];
  connections: any[];
  loading: boolean;
  error: string;
  refresh: QRL<() => Promise<void>>;

  // Inbox state
  inboxConversations: any[];
  inboxMessages: Record<string, any[]>;
  inboxLoading: boolean;
  inboxSyncing: boolean;
  inboxFetched: boolean;
}

export const SocialContext = createContextId<SocialState>("social_context");

const SOCIAL_SWR_KEY = "social:layout";

interface SocialSwrSnapshot {
  accounts: any[];
  connections: any[];
}

export default component$(() => {
  const cached = getSwrData<SocialSwrSnapshot>(SOCIAL_SWR_KEY);
  const state = useStore<SocialState>({
    accounts: cached?.accounts || [],
    connections: cached?.connections || [],
    loading: !cached,
    error: "",
    refresh: $(async () => {}),
    inboxConversations: [],
    inboxMessages: {},
    inboxLoading: false,
    inboxSyncing: false,
    inboxFetched: false,
  });

  const PLATFORMS = ["twitter", "facebook", "instagram", "tiktok", "youtube", "linkedin", "pinterest", "threads", "reddit", "bluesky", "snapchat", "googlebusiness", "whatsapp", "twitch"];

  const fetchData = $(async (showLoading: boolean = true) => {
    const hasWarm = state.accounts.length > 0 || state.connections.length > 0;
    if (showLoading && !hasWarm) state.loading = true;
    const endSync = !showLoading || hasWarm ? beginSwrSync(SOCIAL_SWR_KEY) : null;
    try {
      const [accs, conns] = await Promise.all([
        invoke("list_social_accounts").catch(e => { console.error("acc err", e); return []; }),
        invoke("list_connections").catch(e => { console.error("conn err", e); return []; })
      ]);
      state.accounts = accs as any[];
      state.connections = (conns as any[]).filter((c: any) => {
        const svc = c.service?.toLowerCase() || "";
        return svc.includes("zernio") || svc.includes("composio") || PLATFORMS.includes(svc);
      });
      setSwrData<SocialSwrSnapshot>(SOCIAL_SWR_KEY, {
        accounts: state.accounts,
        connections: state.connections,
      });
    } catch (err: any) {
      console.error("Social data fetch error:", err);
      state.error = err.message || "An error occurred";
    } finally {
      state.loading = false;
      endSync?.();
    }
  });

  state.refresh = $(async () => { await fetchData(false); });

  useContextProvider(SocialContext, state);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ cleanup }) => {
    const unsub = subscribeSwrInvalidate(["social"], () => {
      fetchData(false);
    });
    cleanup(unsub);
    await fetchData(!getSwrData<SocialSwrSnapshot>(SOCIAL_SWR_KEY));
  });

  return (
    <>
      <Slot />
    </>
  );
});
