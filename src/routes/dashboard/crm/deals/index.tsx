import { component$, $, useSignal, useStylesScoped$, useVisibleTask$ } from "@builder.io/qwik";
import { type DocumentHead } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import { CrmTabs } from "~/components/crm/CrmTabs";
import { AddDeals } from "~/components/crm/AddDeals";
import type { DealRow, ContactRow } from "~/lib/types";

const DEALS_STYLES = `
  .deals-main {
    flex: 1;
    padding: 2rem;
    max-width: 1400px;
    width: 100%;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    height: 100vh;
    box-sizing: border-box;
  }
  @media (max-width: 768px) {
    .deals-main {
      padding: 1rem;
    }
  }
  .header-actions {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1.5rem;
    flex-wrap: wrap;
    gap: 1rem;
  }
  .btn-primary {
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    padding: 0.5rem 1rem;
    border-radius: 0.5rem;
    font-size: 0.875rem;
    font-weight: 500;
    border: none;
    cursor: pointer;
  }
  .kanban-board {
    display: flex;
    gap: 1.5rem;
    overflow-x: auto;
    flex: 1;
    padding-bottom: 2rem;
  }
  .kanban-col {
    width: 320px;
    min-width: 320px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    display: flex;
    flex-direction: column;
    max-height: 100%;
  }
  .kanban-col-header {
    padding: 1rem;
    border-bottom: 1px solid var(--border);
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-weight: 600;
  }
  .kanban-col-count {
    background: var(--surface);
    color: var(--text-secondary);
    padding: 0.125rem 0.5rem;
    border-radius: 1rem;
    font-size: 0.75rem;
  }
  .kanban-cards {
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    overflow-y: auto;
    flex: 1;
    min-height: 150px;
  }
  .kanban-card {
    background: var(--background);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    padding: 1rem;
    cursor: grab;
    box-shadow: 0 1px 2px rgba(0,0,0,0.05);
  }
  .kanban-card:active {
    cursor: grabbing;
  }
  .deal-title {
    font-weight: 600;
    color: var(--text-primary);
    font-size: 0.875rem;
    margin-bottom: 0.5rem;
  }
  .deal-contact {
    font-size: 0.75rem;
    color: var(--text-secondary);
    margin-bottom: 0.75rem;
  }
  .deal-metrics {
    display: flex;
    justify-content: space-between;
    font-size: 0.8125rem;
    color: var(--text-primary);
    background: var(--surface);
    padding: 0.5rem;
    border-radius: 0.375rem;
  }
  .deal-prob {
    font-weight: 600;
    color: var(--accent);
  }
`;

const COLUMNS = [
  { id: "new", label: "New" },
  { id: "contacted", label: "Contacted" },
  { id: "proposal", label: "Proposal" },
  { id: "negotiation", label: "Negotiation" },
  { id: "won", label: "Won" },
  { id: "lost", label: "Lost" }
];

export default component$(() => {
  useStylesScoped$(DEALS_STYLES);
  
  const deals = useSignal<DealRow[]>([]);
  const contactsMap = useSignal<Record<string, ContactRow>>({});
  const loading = useSignal(true);

  const isAddOpen = useSignal(false);
  const draggedDealId = useSignal<string | null>(null);

  const formatCurrency = (cents: number, currency: string = 'USD') => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 0 }).format((cents || 0) / 100);
  };

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    loading.value = true;
    try {
      const [dealsData, contactsRaw] = await Promise.all([
        invoke<DealRow[]>('list_deals', { contactId: null }),
        invoke<ContactRow[]>('list_contacts', { opts: { limit: 1000 } })
      ]);
      deals.value = dealsData || [];
      const map: Record<string, ContactRow> = {};
      (contactsRaw || []).forEach(c => { map[c.id] = c; });
      contactsMap.value = map;
    } catch (err) {
      console.error("Failed to load deals:", err);
    } finally {
      loading.value = false;
    }
  });

  const handleDragStart$ = $((dealId: string) => {
    draggedDealId.value = dealId;
  });

  const handleDragOver$ = $(() => {
    // allow drop
  });

  const handleDrop$ = $(async (stageId: string) => {
    if (!draggedDealId.value) return;
    const dealId = draggedDealId.value;
    draggedDealId.value = null;

    // Optimistic UI update
    const currentDeals = [...deals.value];
    const dealIndex = currentDeals.findIndex(d => d.id === dealId);
    if (dealIndex > -1 && currentDeals[dealIndex].stage !== stageId) {
      currentDeals[dealIndex] = { ...currentDeals[dealIndex], stage: stageId };
      deals.value = currentDeals;
      
      try {
        await invoke('update_deal_stage', { dealId, stage: stageId, lostReason: null });
      } catch (err) {
        console.error("Failed to update deal stage:", err);
        // revert if failed
        window.location.reload();
      }
    }
  });

  return (
    <div style="display: flex; min-height: 100vh; background: var(--background);">
      <div class="deals-main">
        <div class="header-actions">
          <CrmTabs />
          <button class="btn-primary" onClick$={() => isAddOpen.value = true}>
            + Add Deal
          </button>
        </div>

        {loading.value ? (
          <div style="text-align:center;padding:3rem;color:var(--text-secondary);">Loading...</div>
        ) : (
          <div class="kanban-board">
            {COLUMNS.map((col) => {
              const colDeals = deals.value.filter(d => (d.stage || 'new') === col.id);
              return (
                <div 
                  class="kanban-col" 
                  key={col.id}
                  preventdefault:dragover
                  onDragOver$={handleDragOver$}
                  onDrop$={() => handleDrop$(col.id)}
                >
                  <div class="kanban-col-header">
                    <span>{col.label}</span>
                    <span class="kanban-col-count">{colDeals.length}</span>
                  </div>
                  <div class="kanban-cards">
                    {colDeals.map((deal) => {
                      const contact = contactsMap.value[deal.contact_id];
                      return (
                        <div 
                          class="kanban-card" 
                          key={deal.id}
                          draggable
                          onDragStart$={() => handleDragStart$(deal.id)}
                        >
                          <div class="deal-title">{deal.title}</div>
                          <div class="deal-contact">
                            {contact ? `${contact.first_name} ${contact.last_name || ''}` : 'Unknown Contact'}
                          </div>
                          <div class="deal-metrics">
                            <span>{formatCurrency(deal.value_cents, deal.currency)}</span>
                            <span class="deal-prob">{deal.probability || 0}%</span>
                          </div>
                          {deal.expected_close_at && (
                            <div style="font-size:0.75rem;color:var(--text-secondary);margin-top:0.5rem;display:flex;justify-content:space-between;">
                              <span>Expected Close:</span>
                              <span>{new Date((deal.expected_close_at as number) * 1000).toLocaleDateString()}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <AddDeals 
        isOpen={isAddOpen.value} 
        onClose$={$(() => isAddOpen.value = false)} 
        contacts={Object.values(contactsMap.value)}
      />
    </div>
  );
});

export const head: DocumentHead = {
  title: "Deals - CRM",
};
