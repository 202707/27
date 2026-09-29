// src/lib/accounts-cache.ts
// In-Memory Fast Cache for Financial Accounts & Tax module data (0ms instant route switching)

let cachedAccounts: any[] | null = null;
let cachedJournalEntries: any[] | null = null;
let cachedExpenses: any[] | null = null;
let cachedBankAccounts: any[] | null = null;
let cachedBankTxns: any[] | null = null;

export function getCachedAccountsState() {
  return {
    accounts: cachedAccounts,
    journalEntries: cachedJournalEntries,
    expenses: cachedExpenses,
    bankAccounts: cachedBankAccounts,
    bankTxns: cachedBankTxns,
  };
}

export function setCachedAccountsState(data: {
  accounts?: any[];
  journalEntries?: any[];
  expenses?: any[];
  bankAccounts?: any[];
  bankTxns?: any[];
}) {
  if (data.accounts !== undefined) cachedAccounts = data.accounts;
  if (data.journalEntries !== undefined) cachedJournalEntries = data.journalEntries;
  if (data.expenses !== undefined) cachedExpenses = data.expenses;
  if (data.bankAccounts !== undefined) cachedBankAccounts = data.bankAccounts;
  if (data.bankTxns !== undefined) cachedBankTxns = data.bankTxns;
}

export function clearCachedAccountsState() {
  cachedAccounts = null;
  cachedJournalEntries = null;
  cachedExpenses = null;
  cachedBankAccounts = null;
  cachedBankTxns = null;
}
