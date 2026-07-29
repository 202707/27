// src/routes/dashboard/shop/tax/layout.tsx
// Tax module layout — uses TaxTabs component for navigation.
// INR/IN are defaults only — user configures their own currency during Tax Setup.
// India-specific tabs (GST / E-Invoice / E-Way / TDS) appear only when regime = 'GST'.

import { component$, useContextProvider, createContextId, useStore, useVisibleTask$, Slot } from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { setGlobalCurrency } from "~/lib/fin-format";
import { TaxTabs } from "~/components/account/TaxTabs";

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
      store.config  = config as any;
      store.rates   = rates as any[];
      // Set global currency so all fin pages use the right symbol (USD, GBP, EUR, AED…)
      if (store.config?.currency) setGlobalCurrency(store.config.currency);
    } catch (e: any) {
      store.error = e?.message ?? String(e);
    } finally {
      store.loading = false;
    }
  });

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
      {/* Tab bar */}
      <div style={{
        borderBottom: "1px solid var(--border)",
        background: "var(--surface-1)",
        padding: "0 1.5rem",
        display: "flex",
        alignItems: "center",
        height: "48px",
        gap: "1rem",
      }}>
        <TaxTabs />

        {/* Regime badge */}
        {store.config?.regime && (
          <span style={{
            marginLeft: "auto",
            fontSize: "0.7rem",
            fontWeight: 700,
            padding: "0.2rem 0.625rem",
            borderRadius: "999px",
            background: "var(--surface-3)",
            color: "var(--text-secondary)",
            border: "1px solid var(--border)",
            letterSpacing: "0.04em",
          }}>
            {store.config.regime} · {store.config.currency}
          </span>
        )}
      </div>

      <div style={{ maxWidth: "980px", margin: "0 auto", padding: "1.5rem" }}>
        <Slot />
      </div>
    </div>
  );
});
