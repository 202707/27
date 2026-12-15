// src/routes/dashboard/shop/stays/layout.tsx
//
// Global Context Provider for the Hotel / Stays module.
// Fetches rooms, reservations, open folios, guests, & analytics ONCE at layout level.
// Prevents skeleton flicker and loading delays when navigating between Stays tabs.

import {
  component$,
  Slot,
  useContextProvider,
  createContextId,
  useStore,
  useVisibleTask$,
  $,
  QRL,
} from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { beginSwrSync, getSwrData, setSwrData, subscribeSwrInvalidate } from "~/lib/app-swr-cache";
import type { StayRoom, StayReservation } from "~/components/shop/stays/RoomLayoutGrid";
import type { StayFolio } from "~/components/shop/stays/FolioDetailSlideOver";
import type { CustomerBasic } from "~/components/shop/CustomerLookupSlideOver";

export interface StaysState {
  rooms: StayRoom[];
  reservations: StayReservation[];
  folios: StayFolio[];
  guests: any[];
  customers: CustomerBasic[];
  analytics: any;
  loading: boolean;
  error: string;
  loadData: QRL<() => Promise<void>>;
  refresh: QRL<() => Promise<void>>;
}

export const StaysContext = createContextId<StaysState>("stays_context");

const STAYS_SWR_KEY = "shop:stays";

interface StaysSwrSnapshot {
  rooms: StayRoom[];
  reservations: StayReservation[];
  folios: StayFolio[];
  guests: any[];
  customers: CustomerBasic[];
  analytics: any | null;
}

export default component$(() => {
  const cached = getSwrData<StaysSwrSnapshot>(STAYS_SWR_KEY);
  const state = useStore<StaysState>({
    rooms: cached?.rooms || [],
    reservations: cached?.reservations || [],
    folios: cached?.folios || [],
    guests: cached?.guests || [],
    customers: cached?.customers || [],
    analytics: cached?.analytics ?? null,
    loading: !cached,
    error: "",
    loadData: $(async () => {}),
    refresh: $(async () => {}),
  });

  const fetchData = $(async (silent = false) => {
    const hasWarm = !state.loading || state.rooms.length > 0;
    const endSync = silent || hasWarm ? beginSwrSync(STAYS_SWR_KEY) : null;
    try {
      // Step 1: Fetch primary Room Grid & Active Reservations immediately for instant UI display
      const [rmRes, resRes, folRes] = await Promise.all([
        invoke<StayRoom[]>("shop_list_stay_rooms", {}).catch(() => []),
        invoke<StayReservation[]>("shop_list_stay_reservations", {}).catch(() => []),
        invoke<StayFolio[]>("shop_list_open_folios", {}).catch(() => []),
      ]);

      state.rooms = rmRes;
      state.reservations = resRes;
      state.folios = folRes;
      state.loading = false;

      // Step 2: Fetch secondary background data (guests, customers, analytics) non-blockingly
      const [gstRes, custRes, anaRes] = await Promise.all([
        invoke<any[]>("shop_list_all_stay_guests", {}).catch(() => []),
        invoke<CustomerBasic[]>("shop_list_customers", {}).catch(() => []),
        invoke<any>("shop_get_stay_analytics", {}).catch(() => null),
      ]);
      state.guests = gstRes;
      state.customers = custRes;
      if (anaRes) state.analytics = anaRes;

      setSwrData<StaysSwrSnapshot>(STAYS_SWR_KEY, {
        rooms: state.rooms,
        reservations: state.reservations,
        folios: state.folios,
        guests: state.guests,
        customers: state.customers,
        analytics: state.analytics,
      });
    } catch (e: any) {
      console.error("[StaysContext] load failed:", e);
      state.error = e.message || "Failed to load stays data";
      state.loading = false;
    } finally {
      endSync?.();
    }
  });

  const refreshData = $(async () => {
    try {
      await fetchData(true);
    } catch (e: any) {
      console.error("[StaysContext] sync failed:", e);
    }
  });

  state.loadData = $(async () => { await fetchData(false); });
  state.refresh = refreshData;

  useContextProvider(StaysContext, state);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ cleanup }) => {
    const unsub = subscribeSwrInvalidate(["shop"], () => {
      fetchData(true);
    });
    cleanup(unsub);
    await fetchData(Boolean(getSwrData<StaysSwrSnapshot>(STAYS_SWR_KEY)));
  });

  return <Slot />;
});
