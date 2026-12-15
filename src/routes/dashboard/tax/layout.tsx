// src/routes/dashboard/tax/layout.tsx
// Tax module layout — /dashboard/tax/*
// Global Context Provider for the Tax & Compliance module.

import {
  component$,
  useContextProvider,
  createContextId,
  useStore,
  useVisibleTask$,
  Slot,
  $,
  QRL,
} from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { setGlobalCurrency } from "~/lib/fin-format";
import { beginSwrSync, getSwrData, setSwrData, subscribeSwrInvalidate } from "~/lib/app-swr-cache";

export interface TaxCtxState {
  config: any | null;
  rates: any[];
  invoices: any[];
  einvoices: Record<string, any>;
  ewayBills: any[];
  tdsEntries: any[];
  loading: boolean;
  error: string | null;
  loadData: QRL<() => Promise<void>>;
  refresh: QRL<() => Promise<void>>;
}

export const TaxCtx = createContextId<TaxCtxState>("tax-ctx");

const TAX_SWR_KEY = "tax:layout";

interface TaxSwrSnapshot {
  config: any | null;
  rates: any[];
  invoices: any[];
  einvoices: Record<string, any>;
  ewayBills: any[];
  tdsEntries: any[];
}

export default component$(() => {
  const cached = getSwrData<TaxSwrSnapshot>(TAX_SWR_KEY);
  const store = useStore<TaxCtxState>({
    config: cached?.config ?? null,
    rates: cached?.rates || [],
    invoices: cached?.invoices || [],
    einvoices: cached?.einvoices || {},
    ewayBills: cached?.ewayBills || [],
    tdsEntries: cached?.tdsEntries || [],
    loading: !cached,
    error: null,
    loadData: $(async () => {}),
    refresh: $(async () => {}),
  });

  const fetchData = $(async (silent = false) => {
    const hasWarm = !store.loading || store.rates.length > 0 || store.invoices.length > 0;
    const endSync = silent || hasWarm ? beginSwrSync(TAX_SWR_KEY) : null;
    try {
      const [config, rates, invs, eway, tds, einvList] = await Promise.all([
        invoke("fin_get_tax_config").catch(() => null),
        invoke<any[]>("fin_list_tax_rates").catch(() => []),
        invoke<any[]>("shop_list_invoices", { filters: { limit: 100 } }).catch(() => []),
        invoke<any[]>("fin_list_eway_bills", { limit: 100 }).catch(() => []),
        invoke<any[]>("fin_list_tds_entries", { fromTs: null, toTs: null, entryType: null }).catch(() => []),
        invoke<any[]>("fin_list_einvoices", { limit: 200 }).catch(() => []),
      ]);

      store.config = config;
      store.rates = Array.isArray(rates) ? rates : [];
      store.invoices = Array.isArray(invs) ? invs : [];
      store.ewayBills = Array.isArray(eway) ? eway : [];
      store.tdsEntries = Array.isArray(tds) ? tds : [];

      const einvMap: Record<string, any> = {};
      if (Array.isArray(einvList)) {
        for (const ei of einvList) {
          if (ei.document_id) {
            einvMap[ei.document_id] = ei;
          }
          if (ei.id) {
            einvMap[ei.id] = ei;
          }
        }
      }
      store.einvoices = einvMap;

      if (store.config?.currency) {
        setGlobalCurrency(store.config.currency);
      }

      setSwrData<TaxSwrSnapshot>(TAX_SWR_KEY, {
        config: store.config,
        rates: store.rates,
        invoices: store.invoices,
        einvoices: store.einvoices,
        ewayBills: store.ewayBills,
        tdsEntries: store.tdsEntries,
      });

      store.loading = false;
    } catch (e: any) {
      console.error("[TaxContext] load failed:", e);
      store.error = e?.message ?? "Failed to load tax data";
      store.loading = false;
    } finally {
      endSync?.();
    }
  });

  const refreshData = $(async () => {
    try {
      await fetchData(true);
    } catch (e: any) {
      console.error("[TaxContext] sync failed:", e);
    }
  });

  store.loadData = $(async () => { await fetchData(false); });
  store.refresh = refreshData;

  useContextProvider(TaxCtx, store);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ cleanup }) => {
    const unsub = subscribeSwrInvalidate(["tax", "accounts", "shop"], () => {
      fetchData(true);
    });
    cleanup(unsub);
    await fetchData(Boolean(getSwrData<TaxSwrSnapshot>(TAX_SWR_KEY)));
  });

  return (
    <Slot />
  );
});
