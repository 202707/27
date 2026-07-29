// src/routes/dashboard/shop/accounts/layout.tsx
// Accounts module layout — uses AccountTabs component for navigation.
// All buttons use .btn .btn-primary / .btn-secondary classes from global.css
// for correct dark-mode colours.

import { component$, useContextProvider, createContextId, useStore, useVisibleTask$, Slot } from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { AccountTabs } from "~/components/account/AccountTabs";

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
    <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
      {/* Tab bar — same topbar pattern as Product / Billing pages */}
      <div style={{
        borderBottom: "1px solid var(--border)",
        background: "var(--surface-1)",
        padding: "0 1.5rem",
        display: "flex",
        alignItems: "center",
        height: "48px",
        gap: "1rem",
      }}>
        <AccountTabs />
      </div>

      <div style={{ maxWidth: "980px", margin: "0 auto", padding: "1.5rem" }}>
        <Slot />
      </div>
    </div>
  );
});
