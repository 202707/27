// src/routes/dashboard/shop/accounts/layout.tsx
// Global Context Provider for the Financial Accounts module.
// Pre-fetches accounts, journal entries, expenses, bank accounts, and transactions.
// Prevents skeleton flicker and loading delays when navigating between Accounts tabs.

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
      // Step 1: Fetch primary Accounts and Recent Journal entries immediately
      const [accs, journals, exps, banks] = await Promise.all([
        invoke<any[]>("fin_list_accounts").catch(() => []),
        invoke<any[]>("fin_list_journal_entries", { fromTs: null, toTs: null, limit: 150 }).catch(() => []),
        invoke<any[]>("fin_list_expenses", { fromTs: null, toTs: null, category: null }).catch(() => []),
        invoke<any[]>("fin_list_bank_accounts").catch(() => []),
      ]);

      store.accounts = Array.isArray(accs) ? accs : [];
      store.journalEntries = Array.isArray(journals) ? journals : [];
      store.expenses = Array.isArray(exps) ? exps : [];
      store.bankAccounts = Array.isArray(banks) ? banks : [];
      store.loading = false;

      setCachedAccountsState({
        accounts: store.accounts,
        journalEntries: store.journalEntries,
        expenses: store.expenses,
        bankAccounts: store.bankAccounts,
      });

      // Step 2: Fetch bank transactions if any bank accounts exist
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

  return <Slot />;
});
