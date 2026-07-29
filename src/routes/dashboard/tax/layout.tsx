// src/routes/dashboard/tax/layout.tsx
// Tax module layout — /dashboard/tax/*
// No inline sub-nav: TaxTabs is rendered by AppTopbar on this route.
// INR/IN are defaults only — user configures their own currency during Tax Setup.

import { component$, useContextProvider, createContextId, useStore, useVisibleTask$, Slot } from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { setGlobalCurrency } from "~/lib/fin-format";

export interface TaxCtxState {
  config:   any | null;
  rates:    any[];
  loading:  boolean;
  error:    string | null;
}

export const TaxCtx = createContextId<TaxCtxState>("tax-ctx");

export default component$(() => {
  const store = useStore<TaxCtxState>({ config: null, rates: [], loading: true, error: null });
  useContextProvider(TaxCtx, store);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    try {
      const [config, rates] = await Promise.all([
        invoke("fin_get_tax_config"),
        invoke("fin_list_tax_rates"),
      ]);
      store.config = config as any;
      store.rates  = rates as any[];
      if (store.config?.currency) setGlobalCurrency(store.config.currency);
    } catch (e: any) {
      store.error = e?.message ?? String(e);
    } finally {
      store.loading = false;
    }
  });

  return (
    <div style={{ maxWidth: "980px", margin: "0 auto", padding: "1.5rem" }}>
      <Slot />
    </div>
  );
});
