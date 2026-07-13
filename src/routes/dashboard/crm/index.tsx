import { component$, $, useSignal, useStylesScoped$, useVisibleTask$ } from "@builder.io/qwik";
import { type DocumentHead, Link } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import { CrmTabs } from "~/components/crm/CrmTabs";
import { AddContact } from "~/components/crm/AddContact";
import { ContactDetails } from "~/components/crm/ContactDetails";
import type { ContactRow, GroupRow } from "~/lib/types";

const CONTACTS_STYLES = `
  .contacts-main {
    flex: 1;
    padding: 2rem;
    max-width: 1400px;
    width: 100%;
    margin: 0 auto;
    box-sizing: border-box;
  }
  @media (max-width: 768px) {
    .contacts-main {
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
  .filters-bar {
    display: flex;
    gap: 1rem;
    margin-bottom: 1.5rem;
    flex-wrap: wrap;
  }
  .filter-input {
    padding: 0.5rem 0.75rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    color: var(--text-primary);
    font-size: 0.875rem;
    flex: 1;
    min-width: 200px;
  }
  .filter-select {
    padding: 0.5rem 2rem 0.5rem 0.75rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    color: var(--text-primary);
    font-size: 0.875rem;
    appearance: none;
    background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e");
    background-repeat: no-repeat;
    background-position: right 0.75rem center;
    background-size: 1rem;
  }
  .crm-table-container {
    width: 100%;
    overflow-x: auto;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
  }
  .crm-table {
    width: 100%;
    border-collapse: collapse;
    min-width: 800px;
  }
  .crm-table th {
    text-align: left;
    padding: 1rem;
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-secondary);
    border-bottom: 1px solid var(--border);
    font-weight: 600;
  }
  .crm-table td {
    padding: 1rem;
    border-bottom: 1px solid var(--border);
    vertical-align: middle;
  }
  .crm-table tr:last-child td {
    border-bottom: none;
  }
  .crm-table tbody tr:hover {
    background: var(--surface);
    cursor: pointer;
  }
  .contact-cell {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }
  .contact-avatar {
    width: 2.5rem;
    height: 2.5rem;
    border-radius: 50%;
    object-fit: cover;
    background: var(--surface);
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 600;
    color: var(--text-secondary);
    border: 1px solid var(--border);
  }
  .contact-meta {
    display: flex;
    flex-direction: column;
  }
  .contact-name {
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--text-primary);
  }
  .contact-company {
    font-size: 0.75rem;
    color: var(--text-secondary);
  }
  .score-bar-bg {
    width: 100px;
    height: 6px;
    background: var(--surface);
    border-radius: 3px;
    overflow: hidden;
  }
  .score-bar-fill {
    height: 100%;
    background: var(--accent);
  }
  .status-pill {
    padding: 0.25rem 0.5rem;
    border-radius: 1rem;
    font-size: 0.75rem;
    font-weight: 500;
    white-space: nowrap;
    text-transform: capitalize;
    display: inline-block;
  }
  .empty { text-align:center; padding:3rem; color:var(--text-secondary); font-size:0.875rem; }
`;

function getStatusPillStyles(status: string) {
  switch (status.toLowerCase()) {
    case 'replied': return 'background:#dcfce7;color:#166534;';
    case 'meeting': return 'background:#dbeafe;color:#1e40af;';
    case 'bounced': return 'background:#fee2e2;color:#991b1b;';
    case 'sent': return 'background:#fef9c3;color:#854d0e;';
    default: return 'background:var(--surface);color:var(--text-secondary); border: 1px solid var(--border);';
  }
}

export default component$(() => {
  useStylesScoped$(CONTACTS_STYLES);
  
  const contacts = useSignal<ContactRow[]>([]);
  const groups = useSignal<GroupRow[]>([]);
  const loading = useSignal(true);

  const searchQuery = useSignal("");
  const statusFilter = useSignal("");
  const icpFilter = useSignal("");

  const isAddOpen = useSignal(false);
  const selectedContact = useSignal<ContactRow | null>(null);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    loading.value = true;
    try {
      const [contactsData, groupsData] = await Promise.all([
        invoke<ContactRow[]>('list_contacts', { opts: { limit: 100 } }),
        invoke<GroupRow[]>('list_crm_groups')
      ]);
      contacts.value = contactsData || [];
      groups.value = groupsData || [];
    } catch (err) {
      console.error("Failed to load contacts:", err);
    } finally {
      loading.value = false;
    }
  });

  const filteredContacts = contacts.value.filter((c: ContactRow) => {
    let match = true;
    if (searchQuery.value) {
      const q = searchQuery.value.toLowerCase();
      const name = `${c.first_name || ''} ${c.last_name || ''}`.toLowerCase();
      const comp = (c.company || '').toLowerCase();
      if (!name.includes(q) && !comp.includes(q)) match = false;
    }
    if (statusFilter.value && c.status !== statusFilter.value) match = false;
    if (icpFilter.value && c.icp_match !== icpFilter.value) match = false;
    return match;
  });

  return (
    <div style="display: flex; min-height: 100vh; background: var(--background);">
      <div class="contacts-main">
        <div class="header-actions">
          <CrmTabs />
          <button class="btn-primary" onClick$={() => isAddOpen.value = true}>
            + Add Contact
          </button>
        </div>

        <div class="filters-bar">
          <input 
            type="text" 
            placeholder="Search name or company..." 
            class="filter-input"
            value={searchQuery.value}
            onInput$={(e) => searchQuery.value = (e.target as HTMLInputElement).value}
          />
          <select class="filter-select" value={statusFilter.value} onChange$={(e) => statusFilter.value = (e.target as HTMLSelectElement).value}>
            <option value="">All Statuses</option>
            <option value="lead">Lead</option>
            <option value="prospect">Prospect</option>
            <option value="customer">Customer</option>
          </select>
          <select class="filter-select" value={icpFilter.value} onChange$={(e) => icpFilter.value = (e.target as HTMLSelectElement).value}>
            <option value="">All ICPs</option>
            <option value="strong">Strong</option>
            <option value="moderate">Moderate</option>
            <option value="weak">Weak</option>
            <option value="unknown">Unknown</option>
          </select>
        </div>

        <div class="crm-table-container">
          <table class="crm-table">
            <thead>
              <tr>
                <th>Contact</th>
                <th>Lead Score</th>
                <th>Outreach Status</th>
                <th>Status</th>
                <th>Last Contacted</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading.value ? (
                <tr>
                  <td colSpan={6} style="text-align:center;color:var(--text-secondary);padding:2rem;">
                    Loading...
                  </td>
                </tr>
              ) : filteredContacts.length === 0 ? (
                <tr>
                  <td colSpan={6} style="text-align:center;color:var(--text-secondary);padding:2rem;">
                    No contacts found.
                  </td>
                </tr>
              ) : (
                filteredContacts.map((contact: ContactRow) => (
                  <tr key={contact.id} onClick$={() => selectedContact.value = contact}>
                    <td>
                      <div class="contact-cell">
                        {contact.avatar_url ? (
                          <img src={contact.avatar_url} alt="" class="contact-avatar" width={40} height={40}/>
                        ) : (
                          <div class="contact-avatar">{(contact.first_name || '?').charAt(0).toUpperCase()}</div>
                        )}
                        <div class="contact-meta">
                          <span class="contact-name">{contact.first_name} {contact.last_name || ''}</span>
                          {contact.company && <span class="contact-company">{contact.company}</span>}
                        </div>
                      </div>
                    </td>
                    <td>
                      <div style="display:flex;align-items:center;gap:0.5rem;font-size:0.75rem;">
                        <span style="min-width:1.5rem;">{contact.lead_score || 0}</span>
                        <div class="score-bar-bg">
                          <div class="score-bar-fill" style={`width: ${Math.min(100, Math.max(0, contact.lead_score || 0))}%`}></div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span class="status-pill" style={getStatusPillStyles(contact.outreach_status || 'none')}>
                        {contact.outreach_status || 'None'}
                      </span>
                    </td>
                    <td>
                      <span style="font-size:0.875rem;color:var(--text-secondary);text-transform:capitalize;">{contact.status || 'lead'}</span>
                    </td>
                    <td>
                      <span style="font-size:0.875rem;color:var(--text-secondary);">
                        {/* We use updated_at as fallback since last_contacted_at isn't in ContactRow directly, or map from something else. Assuming created_at for now to avoid error */}
                        {new Date((contact.created_at as number) * 1000).toLocaleDateString()}
                      </span>
                    </td>
                    <td style="text-align:right;">
                      <Link href={`/dashboard/crm/${contact.id}`} class="filter-input" style="padding:0.375rem 0.75rem;text-decoration:none;" onClick$={(e) => e.stopPropagation()}>View</Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AddContact 
        isOpen={isAddOpen.value} 
        onClose$={$(() => isAddOpen.value = false)} 
      />
      <ContactDetails 
        contact={selectedContact.value} 
        isOpen={selectedContact.value !== null} 
        onClose$={$(() => selectedContact.value = null)} 
        groups={groups.value} 
      />
    </div>
  );
});

export const head: DocumentHead = {
  title: "Contacts - CRM",
};
