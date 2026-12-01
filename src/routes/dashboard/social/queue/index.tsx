// Social Queue Slots page — recurring weekly queue schedule synced with social_queue and Zernio /v1/queue.
import { $, component$, useContext, useSignal, useStylesScoped$, useVisibleTask$ } from "@builder.io/qwik";
import { type DocumentHead } from "@builder.io/qwik-city";
import { SocialContext } from "../layout";
import { socialDeleteQueueSlot, socialListQueueSlots, socialSaveQueueSlot, socialSyncQueueSlots } from "~/lib/ipc";
import type { SocialQueueSlotRow } from "~/lib/types";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const STYLES = `
  .queue-layout { display: grid; grid-template-columns: 320px 1fr; gap: 1rem; align-items: start; }
  @media (max-width: 900px) { .queue-layout { grid-template-columns: 1fr; } }
  .card { background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.75rem; padding: 1.25rem; }
  .slot-row { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.75rem; border: 1px solid var(--border); border-radius: 0.5rem; background: var(--surface-1); margin-bottom: 0.5rem; }
  .btn-primary { width: 100%; height: 2.25rem; border-radius: 0.5rem; border: none; background: var(--button-primary-bg); color: var(--button-primary-text); font-weight: 600; font-size: 0.85rem; cursor: pointer; }
  .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
  .field { width: 100%; box-sizing: border-box; height: 2.25rem; border-radius: 0.5rem; border: 1px solid var(--border); background: var(--field-fill, var(--surface-1)); color: var(--text-primary); padding: 0 0.65rem; font-size: 0.85rem; margin-bottom: 0.75rem; }
  .label { display: block; font-size: 0.72rem; font-weight: 600; color: var(--text-secondary); text-transform: uppercase; margin-bottom: 0.3rem; }
`;

export default component$(() => {
  useStylesScoped$(STYLES);
  const store = useContext(SocialContext);
  const slots = useSignal<SocialQueueSlotRow[]>([]);
  const accountId = useSignal("");
  const dayOfWeek = useSignal(1);
  const timeOfDay = useSignal("09:00");
  const timezone = useSignal(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  const saving = useSignal(false);
  const syncing = useSignal(false);
  const syncMsg = useSignal("");

  const loadSlots = $(async () => {
    slots.value = await socialListQueueSlots();
    if (!accountId.value && store.accounts.length > 0) {
      accountId.value = String(store.accounts[0].id);
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    await loadSlots();
  });

  const handleSyncFromZernio = $(async () => {
    syncing.value = true;
    syncMsg.value = "";
    try {
      const res = await socialSyncQueueSlots();
      syncMsg.value = `Synced ${res.synced_slots ?? 0} slot(s) from Zernio.`;
      await loadSlots();
    } catch (e) {
      syncMsg.value = `Sync failed: ${String(e)}`;
    } finally {
      syncing.value = false;
    }
  });

  const handleSave = $(async () => {
    if (!accountId.value) return;
    saving.value = true;
    try {
      await socialSaveQueueSlot({
        accountId: accountId.value,
        dayOfWeek: Number(dayOfWeek.value),
        timeOfDay: timeOfDay.value,
        timezone: timezone.value || "UTC",
        isActive: true,
      });
      await loadSlots();
    } finally {
      saving.value = false;
    }
  });

  const handleDelete = $(async (id: string) => {
    await socialDeleteQueueSlot(id);
    await loadSlots();
  });

  return (
    <div class="queue-layout">
      <div class="card">
        <h3 style="margin:0 0 1rem; font-size:1rem; font-weight:600;">Add Queue Slot</h3>
        <label class="label">Account</label>
        <select class="field" value={accountId.value} onChange$={(e) => accountId.value = (e.target as HTMLSelectElement).value}>
          <option value="">Select account</option>
          {store.accounts
            .filter((a: any) => a.isConnected && (a.platform || "").toLowerCase() !== "reddit")
            .map((a: any) => (
              <option key={a.id} value={a.id}>
                {`${a.platform} (${a.username || a.displayName || a.id})`}
              </option>
            ))}
        </select>

        <label class="label">Day of Week</label>
        <select class="field" value={String(dayOfWeek.value)} onChange$={(e) => dayOfWeek.value = Number((e.target as HTMLSelectElement).value)}>
          {DAYS.map((name, idx) => (
            <option key={name} value={String(idx)}>{name}</option>
          ))}
        </select>

        <label class="label">Time (24h)</label>
        <input class="field" type="time" value={timeOfDay.value} onChange$={(e) => timeOfDay.value = (e.target as HTMLInputElement).value} />

        <label class="label">Timezone</label>
        <input class="field" type="text" value={timezone.value} onInput$={(e) => timezone.value = (e.target as HTMLInputElement).value} />

        <button class="btn-primary" disabled={!accountId.value || saving.value} onClick$={handleSave}>
          {saving.value ? "Saving…" : "Save Queue Slot"}
        </button>
      </div>

      <div class="card">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem; margin-bottom:1rem;">
          <h3 style="margin:0; font-size:1rem; font-weight:600;">Configured Queue Slots</h3>
          <button
            type="button"
            disabled={syncing.value}
            onClick$={handleSyncFromZernio}
            style="border:1px solid var(--border); background:var(--surface-3); color:var(--text-primary); padding:0.35rem 0.75rem; border-radius:0.45rem; font-size:0.78rem; font-weight:600; cursor:pointer;"
          >
            {syncing.value ? "Syncing…" : "Sync from Zernio"}
          </button>
        </div>
        {syncMsg.value && (
          <div style="font-size:0.78rem; color:var(--text-secondary); margin-bottom:0.75rem;">{syncMsg.value}</div>
        )}
        {slots.value.length === 0 ? (
          <div style="font-size:0.85rem; color:var(--text-secondary);">No queue slots configured yet.</div>
        ) : (
          slots.value.map((s) => (
            <div class="slot-row" key={s.id}>
              <div>
                <div style="font-weight:600; font-size:0.88rem; color:var(--text-primary);">
                  {DAYS[s.day_of_week] || `Day ${s.day_of_week}`} • {s.time_of_day} ({s.timezone})
                </div>
                <div style="font-size:0.75rem; color:var(--text-secondary); text-transform:capitalize;">
                  {s.platform || "account"} {s.username ? `@${s.username}` : ""}
                </div>
              </div>
              <button
                onClick$={() => handleDelete(s.id)}
                style="border:1px solid var(--border); background:transparent; color:var(--text-secondary); padding:0.3rem 0.65rem; border-radius:0.375rem; font-size:0.75rem; cursor:pointer;"
              >
                Remove
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
});

export const head: DocumentHead = {
  title: "Queue — Social",
};
