import { component$, useStylesScoped$, useSignal, useVisibleTask$ } from "@builder.io/qwik";
import { type DocumentHead, Link } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";

const STYLES = `
  .account-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 1rem;
    margin-top: 1.5rem;
  }
  .account-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
  .account-card-header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }
  .account-avatar {
    width: 2.75rem; height: 2.75rem;
    border-radius: 50%;
    object-fit: cover;
    background: var(--surface);
    border: 1px solid var(--border);
    display: flex; align-items: center; justify-content: center;
    font-weight: 700; font-size: 1.1rem; color: var(--text-primary);
  }
  .account-meta { flex: 1; min-width: 0; }
  .account-name { font-size: 0.9rem; font-weight: 600; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .account-platform { font-size: 0.75rem; color: var(--text-secondary); text-transform: capitalize; }
  .status-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
  .status-dot.connected { background: #22c55e; }
  .status-dot.disconnected { background: #ef4444; }
  .account-stats {
    display: flex; gap: 1rem;
  }
  .account-stat { flex: 1; }
  .account-stat-value { font-size: 1rem; font-weight: 600; color: var(--text-primary); }
  .account-stat-label { font-size: 0.7rem; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.05em; }
  .account-actions { display: flex; gap: 0.5rem; }
  .btn-sm {
    padding: 0.375rem 0.75rem; border-radius: 0.5rem;
    font-size: 0.8rem; font-weight: 500; border: none; cursor: pointer;
    transition: opacity 0.15s;
  }
  .btn-sm:hover { opacity: 0.85; }
  .btn-primary { background: var(--accent); color: #fff; }
  .btn-ghost { background: var(--surface); color: var(--text-primary); border: 1px solid var(--border); }
  .btn-danger { background: #fee2e2; color: #991b1b; }
  .empty-state {
    text-align: center;
    padding: 4rem 2rem;
    color: var(--text-secondary);
  }
  .empty-icon { font-size: 3rem; margin-bottom: 1rem; }
  .empty-title { font-size: 1.1rem; font-weight: 600; color: var(--text-primary); margin-bottom: 0.5rem; }
  .section-title { font-size: 1rem; font-weight: 600; color: var(--text-primary); margin: 2rem 0 0.75rem; }
  .quick-stats {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
    gap: 0.75rem;
    margin-bottom: 1.5rem;
  }
  .stat-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 1rem;
  }
  .stat-card-value { font-size: 1.5rem; font-weight: 700; color: var(--text-primary); }
  .stat-card-label { font-size: 0.75rem; color: var(--text-secondary); margin-top: 0.25rem; }
  .connect-prompt {
    background: linear-gradient(145deg, var(--accent), var(--accent-hover));
    border-radius: 0.75rem;
    padding: 1.5rem;
    color: var(--surface-1);
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-bottom: 1.5rem;
  }
  .connect-prompt-text { flex: 1; }
  .connect-prompt h3 { font-size: 1rem; font-weight: 600; margin-bottom: 0.25rem; }
  .connect-prompt p { font-size: 0.85rem; opacity: 0.9; }
`;

const PLATFORM_ICONS: Record<string, string> = {
  twitter: "𝕏", x: "𝕏", instagram: "📸", facebook: "📘", linkedin: "💼",
  tiktok: "🎵", youtube: "▶️", pinterest: "📌", threads: "🧵", default: "🌐",
};

export default component$(() => {
  useStylesScoped$(STYLES);
  
  const accounts = useSignal<any[]>([]);
  const loading = useSignal(true);

  useVisibleTask$(async () => {
    try {
      const res = await invoke("list_social_accounts");
      accounts.value = res as any[];
    } catch (err) {
      console.error("[dashboard/social] list_social_accounts error:", err);
    } finally {
      loading.value = false;
    }
  });

  const connected = accounts.value.filter((a) => a.isConnected);
  const total     = accounts.value.length;

  return (
    <>
      {loading.value ? (
          <div class="empty-state">Loading...</div>
        ) : (
          <>
            {/* Connect prompt if no accounts */}
            {total === 0 && (
              <div class="connect-prompt">
                <div style="font-size:2.5rem;">📡</div>
                <div class="connect-prompt-text">
                  <h3>Connect your social accounts</h3>
                  <p>Schedule posts, manage DMs, and track analytics across all platforms from one place.</p>
                </div>
                <Link href="/dashboard/social/accounts" style="padding:0 1rem;border-radius:0.375rem;font-size:0.8125rem;font-weight:500;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;height:32px;box-sizing:border-box;transition:background 0.15s;background:var(--surface-1);color:var(--text-primary);box-shadow:0 1px 3px rgba(0,0,0,0.1);flex-shrink:0;">
                  Connect Account
                </Link>
              </div>
            )}

            {/* Quick stats */}
            {total > 0 && (
              <>
                <div class="quick-stats">
                  <div class="stat-card">
                    <div class="stat-card-value">{total}</div>
                    <div class="stat-card-label">Accounts</div>
                  </div>
                  <div class="stat-card">
                    <div class="stat-card-value">{connected.length}</div>
                    <div class="stat-card-label">Connected</div>
                  </div>
                  <div class="stat-card">
                    <div class="stat-card-value">
                      {connected.reduce((sum: number, a: any) => sum + (a.followerCount || 0), 0).toLocaleString()}
                    </div>
                    <div class="stat-card-label">Total Followers</div>
                  </div>
                </div>

                <div class="section-title">Connected Accounts</div>
                <div class="account-grid">
                  {accounts.value.map((account: any) => (
                    <div class="account-card" key={account.id}>
                      <div class="account-card-header">
                        {account.avatarUrl ? (
                          <img src={account.avatarUrl} alt="" class="account-avatar" width={44} height={44} />
                        ) : (
                          <div class="account-avatar">
                            {PLATFORM_ICONS[account.platform] || PLATFORM_ICONS.default}
                          </div>
                        )}
                        <div class="account-meta">
                          <div class="account-name">
                            {account.displayName || account.username || account.platform}
                          </div>
                          <div class="account-platform">{account.platform}</div>
                        </div>
                        <div class={`status-dot ${account.isConnected ? "connected" : "disconnected"}`} />
                      </div>

                      <div class="account-stats">
                        <div class="account-stat">
                          <div class="account-stat-value">{(account.followerCount || 0).toLocaleString()}</div>
                          <div class="account-stat-label">Followers</div>
                        </div>
                        <div class="account-stat">
                          <div class="account-stat-value">{(account.followingCount || 0).toLocaleString()}</div>
                          <div class="account-stat-label">Following</div>
                        </div>
                      </div>

                      <div class="account-actions">
                        <Link href="/dashboard/social/posts" class="btn-sm btn-primary" style="text-decoration:none;flex:1;text-align:center;">
                          Post
                        </Link>
                        <Link href="/dashboard/social/analytics" class="btn-sm btn-ghost" style="text-decoration:none;flex:1;text-align:center;">
                          Analytics
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}
    </>
  );
});

export const head: DocumentHead = {
  title: "Social — Dashboard",
  meta: [{ name: "description", content: "Manage all your social media accounts, posts, and analytics." }],
};
