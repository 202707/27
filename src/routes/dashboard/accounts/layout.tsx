// src/routes/dashboard/accounts/layout.tsx
// Accounts module layout — /dashboard/accounts/*
// No inline sub-nav: AccountTabs is rendered by AppTopbar on this route.

import { component$, useContextProvider, createContextId, useStore, useVisibleTask$, Slot } from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";

export interface AccountsCtxState {
  accounts: any[];
  loading:  boolean;
  error:    string | null;
}

export const AccountsCtx = createContextId<AccountsCtxState>("accounts-ctx");

export default component$(() => {
  const store = useStore<AccountsCtxState>({ accounts: [], loading: true, error: null });
  useContextProvider(AccountsCtx, store);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    try {
      const data = await invoke("fin_list_accounts") as any[];
      store.accounts = data;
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
