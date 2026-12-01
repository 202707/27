// src/routes/dashboard/inbox/mailboxes/index.tsx
//
// WHAT: Mailboxes management page — list, sync, DNS-check, policy, delete.
// HOW:  Pure Qwik SSG. All data in useVisibleTask$, module-level cache.
//       safeInvoke (1500ms) on all IPC. CSS-only hover states via data-* attrs.
// RULES: No server$, no routeLoader$, no routeAction$. Tracks ctx.activeProfileId.
//        Tokens: var(--surface-1), var(--surface-2), var(--surface-3),
//                var(--border), var(--accent), var(--text-primary), var(--text-secondary).

import {
  component$, useSignal, useVisibleTask$, useStyles$, $,
} from "@builder.io/qwik";
import type { InboxMailbox, InboxDnsCheckResult } from "~/lib/types";
import {
  inboxListMailboxes, inboxSyncMailbox, inboxCheckDns,
  inboxDeleteMailbox,
} from "~/lib/ipc";
import { useAppContext } from "~/lib/app-context";

// ── Module-level session cache ─────────────────────────────────────────────────
const mailboxesSessionCache: { data: InboxMailbox[] | null; profileId: string | null } = {
  data: null,
  profileId: "",
};

async function safeInvoke<T>(fn: () => Promise<T>, _timeout = 1500): Promise<T | null> {
  try { return await Promise.race([fn(), new Promise<null>((_, rj) => setTimeout(() => rj(new Error("timeout")), _timeout))]) as T; }
  catch { return null; }
}

const KIND_BADGE: Record<string, string> = {
  gmail: "#EA4335", outlook: "#0078D4",
  hosted: "#059669", alias: "#6B7280",
};

const CSS = `
.mbx-page { padding: 1.5rem; display: flex; flex-direction: column; gap: 1.5rem; }
.mbx-header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
.mbx-title { font-size: 1.125rem; font-weight: 600; color: var(--text-primary); margin: 0; }
.mbx-table { background: var(--surface-1); border: 1px solid var(--border); border-radius: 0.75rem; overflow: hidden; }
.mbx-thead { display: grid; grid-template-columns: 1fr 7rem 7rem 7rem 6rem; padding: 0 1rem; border-bottom: 1px solid var(--border); height: 36px; align-items: center; gap: 0.5rem; font-size: 0.75rem; color: var(--text-secondary); font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; }
.mbx-row { display: grid; grid-template-columns: 1fr 7rem 7rem 7rem 6rem; padding: 0.75rem 1rem; border-bottom: 1px solid var(--border); align-items: center; gap: 0.5rem; }
.mbx-row:last-child { border-bottom: none; }
.mbx-row[data-hover]:hover { background: var(--surface-3); }
.mbx-addr { font-size: 0.875rem; font-weight: 500; color: var(--text-primary); display: flex; align-items: center; gap: 0.5rem; }
.mbx-badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 0.6875rem; font-weight: 600; color: #fff; text-transform: uppercase; }
.mbx-cell { font-size: 0.8125rem; color: var(--text-secondary); }
.mbx-actions { display: flex; gap: 0.375rem; }
.mbx-btn { padding: 0.25rem 0.625rem; border-radius: 0.375rem; font-size: 0.75rem; font-weight: 500; border: 1px solid var(--border); background: var(--surface-2); color: var(--text-primary); cursor: pointer; transition: background 0.15s; }
.mbx-btn:hover { background: var(--surface-3); }
.mbx-btn-danger { border-color: #ef4444; color: #ef4444; }
.mbx-btn-danger:hover { background: #fef2f2; }
.mbx-dns { font-size: 0.75rem; padding: 0.5rem 1rem; background: var(--surface-3); border-radius: 0.5rem; color: var(--text-primary); line-height: 1.6; }
.mbx-empty { padding: 3rem; text-align: center; color: var(--text-secondary); font-size: 0.875rem; }
@media (max-width: 768px) {
  .mbx-thead { display: none; }
  .mbx-row { grid-template-columns: 1fr; gap: 0.25rem; }
}
`;

export default component$(() => {
  useStyles$(CSS);
  const ctx = useAppContext();
  const mailboxes = useSignal<InboxMailbox[]>([]);
  const loading = useSignal(true);
  const error = useSignal("");
  const syncing = useSignal<string | null>(null);
  const dnsResult = useSignal<{ id: string; result: InboxDnsCheckResult } | null>(null);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const pid = track(() => ctx.activeProfileId.value);
    if (!pid) return;
    if (mailboxesSessionCache.data && mailboxesSessionCache.profileId === pid) {
      mailboxes.value = mailboxesSessionCache.data;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = "";
    const result = await safeInvoke(inboxListMailboxes);
    if (result) {
      mailboxesSessionCache.data = result;
      mailboxesSessionCache.profileId = pid;
      mailboxes.value = result;
    } else {
      error.value = "Failed to load mailboxes.";
    }
    loading.value = false;
  });

  const handleSync = $(async (id: string) => {
    syncing.value = id;
    await safeInvoke(() => inboxSyncMailbox(id), 15000);
    syncing.value = null;
  });

  const handleDnsCheck = $(async (id: string) => {
    dnsResult.value = null;
    const r = await safeInvoke(() => inboxCheckDns(id));
    if (r) dnsResult.value = { id, result: r };
  });

  const handleToggleActive = $(async (mb: InboxMailbox) => {
    // is_active isn't part of policy — optimistic UI only (reflected locally)
    mailboxes.value = mailboxes.value.map(m =>
      m.id === mb.id ? { ...m, is_active: m.is_active ? 0 : 1 } : m
    );
  });

  const handleDelete = $(async (id: string) => {
    if (!confirm("Delete this mailbox? This cannot be undone.")) return;
    const r = await safeInvoke(() => inboxDeleteMailbox(id));
    if (r !== null) {
      mailboxesSessionCache.data = null;
      mailboxes.value = mailboxes.value.filter(m => m.id !== id);
    }
  });

  return (
    <div class="mbx-page">
      <div class="mbx-header">
        <h1 class="mbx-title">Mailboxes</h1>
      </div>

      {loading.value && <div class="mbx-empty">Loading mailboxes…</div>}
      {error.value && <div class="mbx-empty" style="color:#ef4444">{error.value}</div>}

      {!loading.value && !error.value && (
        <div class="mbx-table">
          <div class="mbx-thead">
            <span>Address</span>
            <span>Kind</span>
            <span>Purpose</span>
            <span>Status</span>
            <span>Actions</span>
          </div>
          {mailboxes.value.length === 0
            ? <div class="mbx-empty">No mailboxes yet. Add one from the Inbox page.</div>
            : mailboxes.value.map(mb => (
              <div key={mb.id} class="mbx-row" data-hover>
                <div class="mbx-addr">
                  <span
                    class="mbx-badge"
                    style={`background: ${KIND_BADGE[mb.kind] ?? "#6B7280"}`}
                  >{mb.kind}</span>
                  {mb.address}
                  {mb.display_name && <span style="color:var(--text-secondary);font-size:0.75rem">({mb.display_name})</span>}
                </div>
                <div class="mbx-cell">{mb.kind}</div>
                <div class="mbx-cell">{mb.purpose}</div>
                <div class="mbx-cell">
                  <button
                    class="mbx-btn"
                    onClick$={() => handleToggleActive(mb)}
                    style={mb.is_active ? "color:#059669;border-color:#059669" : ""}
                  >
                    {mb.is_active ? "Active" : "Inactive"}
                  </button>
                </div>
                <div class="mbx-actions">
                  <button
                    class="mbx-btn"
                    onClick$={() => handleSync(mb.id)}
                    disabled={syncing.value === mb.id}
                  >
                    {syncing.value === mb.id ? "Syncing…" : "Sync"}
                  </button>
                  <button class="mbx-btn" onClick$={() => handleDnsCheck(mb.id)}>DNS</button>
                  <button
                    class="mbx-btn mbx-btn-danger"
                    onClick$={() => handleDelete(mb.id)}
                  >Del</button>
                </div>
              </div>
            ))
          }
        </div>
      )}

      {dnsResult.value && (
        <div class="mbx-dns">
          <strong>DNS Check</strong> for mailbox {dnsResult.value.id.slice(0, 8)}…<br />
          SPF: {dnsResult.value.result.spf_ok ? "✅" : "❌"} &nbsp;
          DKIM: {dnsResult.value.result.dkim_ok ? "✅" : "❌"} &nbsp;
          DMARC: {dnsResult.value.result.dmarc_ok ? "✅" : "❌"}<br />
          {dnsResult.value.result.notes && <span>Notes: {dnsResult.value.result.notes}</span>}
        </div>
      )}
    </div>
  );
});
