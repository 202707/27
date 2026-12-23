// src/components/settings/WorkspaceSettingsTab.tsx
//
// Workspace / organization details tab panel, including in-app account deletion.

import { component$, useSignal, useStylesScoped$ } from "@builder.io/qwik";
import { useNavigate } from "@builder.io/qwik-city";
import { LuAlertCircle, LuBuilding, LuTrash2 } from "@qwikest/icons/lucide";
import { deleteAccount } from "~/lib/ipc";
import { FORM_CONTROLS_CSS } from "./settings-styles";

interface WorkspaceSettingsTabProps {
  orgName: string;
}

export const WorkspaceSettingsTab = component$<WorkspaceSettingsTabProps>(({ orgName }) => {
  useStylesScoped$(FORM_CONTROLS_CSS);

  const nav = useNavigate();
  const showDeleteModal = useSignal(false);
  const isDeletingAccount = useSignal(false);
  const deleteError = useSignal<string | null>(null);

  return (
    <div class="tab-panel">
      <div class="field-group">
        <h2 style="font-size:1.25rem; font-weight:600; margin-bottom:1.5rem; display:flex; align-items:center; gap:0.5rem;">
          <LuBuilding class="w-5 h-5 flex-shrink-0" /> Workspace Details
        </h2>

        <div class="field-group" style="max-width: 500px;">
          <label class="field-label">Organization Name</label>
          <input class="text-input" value={orgName} disabled style="background:var(--surface-2);" />
          <p class="form-hint">Organization rename is not available yet.</p>
        </div>

        <div
          style={{
            marginTop: "2rem",
            paddingTop: "1.25rem",
            borderTop: "1px solid var(--border)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "1rem",
          }}
        >
          <div style={{ minWidth: "200px", flex: "1 1 260px" }}>
            <div class="field-label" style={{ marginBottom: "0.2rem", color: "#dc2626" }}>
              Delete Account
            </div>
            <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)", lineHeight: 1.4 }}>
              Delete your account and remove access to all owned profiles, permanently delete stored database connection records, and sign out of this device.
            </div>
          </div>
          <button
            type="button"
            onClick$={() => {
              deleteError.value = null;
              showDeleteModal.value = true;
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
              padding: "0.5rem 0.9rem",
              borderRadius: "0.375rem",
              border: "1px solid #dc2626",
              background: "transparent",
              color: "#dc2626",
              fontSize: "0.8125rem",
              fontWeight: 600,
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <LuTrash2 style="width:0.9rem;height:0.9rem;" />
            Delete Account
          </button>
        </div>

        {showDeleteModal.value && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 9999,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "1rem",
              background: "rgba(0, 0, 0, 0.55)",
            }}
          >
            <div
              style={{
                width: "100%",
                maxWidth: "420px",
                background: "var(--surface-1, #ffffff)",
                color: "var(--text-primary, #111827)",
                border: "1px solid var(--border, #e5e7eb)",
                borderRadius: "0.75rem",
                padding: "1.5rem",
                boxShadow: "0 20px 50px rgba(0, 0, 0, 0.25)",
              }}
            >
              <h3
                id="delete-account-title"
                style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: "0.5rem" }}
              >
                Delete your account?
              </h3>
              <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", lineHeight: 1.5, marginBottom: "1rem" }}>
                This will delete your stored database connection records, clear local session data, sign you out immediately, and permanently remove access to your account and all profiles you own. You will not be able to sign back in to this account.
              </p>

              {deleteError.value && (
                <div class="action-message error" style="margin-bottom:1rem;">
                  <LuAlertCircle class="w-4 h-4 flex-shrink-0" />
                  <span>{deleteError.value}</span>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.625rem" }}>
                <button
                  type="button"
                  disabled={isDeletingAccount.value}
                  onClick$={() => {
                    showDeleteModal.value = false;
                    deleteError.value = null;
                  }}
                  style={{
                    padding: "0.5rem 0.9rem",
                    borderRadius: "0.375rem",
                    border: "1px solid var(--border, #d1d5db)",
                    background: "transparent",
                    color: "var(--text-primary)",
                    fontSize: "0.8125rem",
                    fontWeight: 500,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeletingAccount.value}
                  onClick$={async () => {
                    isDeletingAccount.value = true;
                    deleteError.value = null;
                    try {
                      await deleteAccount();
                      if (typeof localStorage !== "undefined") {
                        localStorage.removeItem("bk-active-profile");
                        const keysToRemove: string[] = [];
                        for (let i = 0; i < localStorage.length; i++) {
                          const k = localStorage.key(i);
                          if (k && k.startsWith("bk-provisioned-")) {
                            keysToRemove.push(k);
                          }
                        }
                        for (const k of keysToRemove) {
                          localStorage.removeItem(k);
                        }
                      }
                      if (typeof sessionStorage !== "undefined") {
                        sessionStorage.removeItem("bk-window-profile");
                      }
                      showDeleteModal.value = false;
                      await nav("/login", { replaceState: true });
                    } catch (e: any) {
                      deleteError.value = e?.message || String(e);
                    } finally {
                      isDeletingAccount.value = false;
                    }
                  }}
                  style={{
                    padding: "0.5rem 0.95rem",
                    borderRadius: "0.375rem",
                    border: "none",
                    background: "#dc2626",
                    color: "#ffffff",
                    fontSize: "0.8125rem",
                    fontWeight: 600,
                    cursor: isDeletingAccount.value ? "not-allowed" : "pointer",
                    opacity: isDeletingAccount.value ? 0.7 : 1,
                  }}
                >
                  {isDeletingAccount.value ? "Deleting..." : "Delete Account"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
