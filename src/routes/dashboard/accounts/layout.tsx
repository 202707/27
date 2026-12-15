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
import { beginSwrSync, getSwrData, patchSwrData, subscribeSwrInvalidate } from "~/lib/app-swr-cache";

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

const ACCOUNTS_SWR_KEY = "accounts:layout";

interface AccountsSwrSnapshot {
  accounts?: any[];
  journalEntries?: any[];
  expenses?: any[];
  bankAccounts?: any[];
  bankTxns?: any[];
}

export default component$(() => {
  const cached = getSwrData<AccountsSwrSnapshot>(ACCOUNTS_SWR_KEY);
  const hasCache = Boolean(cached?.accounts && cached.accounts.length > 0);

  const store = useStore<AccountsCtxState>({
    accounts: cached?.accounts || [],
    journalEntries: cached?.journalEntries || [],
    expenses: cached?.expenses || [],
    bankAccounts: cached?.bankAccounts || [],
    bankTxns: cached?.bankTxns || [],
    loading: !hasCache,
    error: null,
    loadData: $(async () => {}),
    refresh: $(async () => {}),
  });

  const fetchData = $(async (silent = false) => {
    const endSync = silent || hasCache ? beginSwrSync(ACCOUNTS_SWR_KEY) : null;
    try {
      // 1. Fetch primary accounts immediately so Chart of Accounts unblocks and renders in <100ms
      invoke<any[]>("fin_list_accounts")
        .then((accs) => {
          store.accounts = Array.isArray(accs) ? accs : [];
          store.loading = false;
          patchSwrData<AccountsSwrSnapshot>(ACCOUNTS_SWR_KEY, { accounts: store.accounts });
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

      patchSwrData<AccountsSwrSnapshot>(ACCOUNTS_SWR_KEY, {
        journalEntries: store.journalEntries,
        expenses: store.expenses,
        bankAccounts: store.bankAccounts,
      });

      if (store.bankAccounts.length > 0) {
        const txns = await invoke<any[]>("fin_list_bank_transactions", {
          bankAccountId: store.bankAccounts[0].id,
          unmatchedOnly: false,
        }).catch(() => []);
        const list = Array.isArray(txns) ? txns : [];
        store.bankTxns = list;
        patchSwrData<AccountsSwrSnapshot>(ACCOUNTS_SWR_KEY, { bankTxns: list });
      }
    } catch (e: any) {
      console.error("[AccountsContext] load failed:", e);
      store.error = e?.message ?? "Failed to load accounts data";
      store.loading = false;
    } finally {
      endSync?.();
    }
  });

  const refreshData = $(async () => {
    try {
      await fetchData(true);
    } catch (e: any) {
      console.error("[AccountsContext] sync failed:", e);
    }
  });

  store.loadData = $(async () => { await fetchData(false); });
  store.refresh = refreshData;

  useContextProvider(AccountsCtx, store);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ cleanup }) => {
    const unsub = subscribeSwrInvalidate(["accounts", "tax", "shop"], () => {
      fetchData(true);
    });
    cleanup(unsub);
    await fetchData(Boolean(getSwrData<AccountsSwrSnapshot>(ACCOUNTS_SWR_KEY)));
  });

  return (
    <Slot />
  );
});

