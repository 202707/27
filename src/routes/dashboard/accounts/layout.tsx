// src/routes/dashboard/accounts/layout.tsx
// Accounts module layout — /dashboard/accounts/*
// Global Context Provider for the Financial Accounts module.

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
import { getCachedAccountsState, setCachedAccountsState } from "~/lib/accounts-cache";

export interface AccountsCtxState {
  accounts: any[];
  journalEntries: any[];
  expenses: any[];
  bankAccounts: any[];
  bankTxns: any[];
  loading: boolean;
  error: string | null;
  loadData: QRL<() => Promise<void>>;
  refresh: QRL<() => Promise<void>>;
}

export const AccountsCtx = createContextId<AccountsCtxState>("accounts-ctx");

export default component$(() => {
  const cached = getCachedAccountsState();
  const hasCache = !!cached.accounts && cached.accounts.length > 0;

  const store = useStore<AccountsCtxState>({
    accounts: cached.accounts || [],
    journalEntries: cached.journalEntries || [],
    expenses: cached.expenses || [],
    bankAccounts: cached.bankAccounts || [],
    bankTxns: cached.bankTxns || [],
    loading: !hasCache,
    error: null,
    loadData: $(async () => {}),
    refresh: $(async () => {}),
  });

  const fetchData = $(async () => {
    try {
      // 1. Fetch primary accounts immediately so Chart of Accounts unblocks and renders in <100ms
      invoke<any[]>("fin_list_accounts")
        .then((accs) => {
          store.accounts = Array.isArray(accs) ? accs : [];
          store.loading = false;
          setCachedAccountsState({ accounts: store.accounts });
        })
        .catch(() => {
          store.loading = false;
        });

      // 2. Fetch the remaining tabs in parallel without holding up the accounts screen
      const [journals, exps, banks] = await Promise.all([
        invoke<any[]>("fin_list_journal_entries", { fromTs: null, toTs: null, limit: 100 }).catch(() => []),
        invoke<any[]>("fin_list_expenses", { fromTs: null, toTs: null, category: null }).catch(() => []),
        invoke<any[]>("fin_list_bank_accounts").catch(() => []),
      ]);

      store.journalEntries = Array.isArray(journals) ? journals : [];
      store.expenses = Array.isArray(exps) ? exps : [];
      store.bankAccounts = Array.isArray(banks) ? banks : [];

      setCachedAccountsState({
        journalEntries: store.journalEntries,
        expenses: store.expenses,
        bankAccounts: store.bankAccounts,
      });

      if (store.bankAccounts.length > 0) {
        invoke<any[]>("fin_list_bank_transactions", {
          bankAccountId: store.bankAccounts[0].id,
          unmatchedOnly: false,
        }).then((txns) => {
          const list = Array.isArray(txns) ? txns : [];
          store.bankTxns = list;
          setCachedAccountsState({ bankTxns: list });
        }).catch(() => {});
      }
    } catch (e: any) {
      console.error("[AccountsContext] load failed:", e);
      store.error = e?.message ?? "Failed to load accounts data";
      store.loading = false;
    }
  });

  const refreshData = $(async () => {
    try {
      await fetchData();
    } catch (e: any) {
      console.error("[AccountsContext] sync failed:", e);
    }
  });

  store.loadData = fetchData;
  store.refresh = refreshData;

  useContextProvider(AccountsCtx, store);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    await fetchData();
  });

  return (
    <Slot />
  );
});

