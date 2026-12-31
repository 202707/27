// Social Overview + Unified AI Review Queue (Post Drafts, Reply Drafts, CRM/Automation Proposals).
import { $, component$, useContext, useSignal, useStylesScoped$, useVisibleTask$ } from "@builder.io/qwik";
import { type DocumentHead, Link } from "@builder.io/qwik-city";
import { SocialContext } from "./layout";
import {
  socialApprovePostDraft,
  socialApproveReplyDraft,
  socialRejectPostDraft,
  socialRejectReplyDraft,
  socialResolveApproval,
  socialRunTriageNow,
  socialSetAgentConfig,
} from "~/lib/ipc";
import { svg as xFormerlyTwitterSvg } from "thesvg/x-formerly-twitter";
import { svg as instagramSvg } from "thesvg/instagram";
import { svg as facebookSvg } from "thesvg/facebook";
import { svg as linkedinSvg } from "thesvg/linkedin";
import { svg as tiktokSvg } from "thesvg/tiktok";
import { svg as youtubeSvg } from "thesvg/youtube";
import { svg as pinterestSvg } from "thesvg/pinterest";
import { svg as threadsSvg } from "thesvg/threads";
import { svg as redditSvg } from "thesvg/reddit";
import { svg as blueskySvg } from "thesvg/bluesky";
import { svg as snapchatSvg } from "thesvg/snapchat";
import { svg as whatsappSvg } from "thesvg/whatsapp";
import googleBusinessLogo from "~/assets/google-business.svg?raw";

const STYLES = `
  .account-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 1rem;
    margin-top: 1rem;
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
    border-radius: 0.5rem;
    object-fit: cover;
    background: var(--surface-1);
    border: 1px solid var(--border);
    display: flex; align-items: center; justify-content: center;
    font-weight: 700; font-size: 1.1rem; color: var(--text-primary);
    padding: 0.4rem;
  }
  .account-avatar :global(svg) { width:1.5rem !important; height:1.5rem !important; display:block; }
  .account-meta { flex: 1; min-width: 0; }
  .account-name { font-size: 0.9rem; font-weight: 600; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .account-platform { font-size: 0.75rem; color: var(--text-secondary); text-transform: capitalize; }
  .status-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
  .status-dot.connected { background: #22c55e; }
  .status-dot.disconnected { background: #ef4444; }
  .account-stats { display: flex; gap: 1rem; }
  .account-stat { flex: 1; }
  .account-stat-value { font-size: 1rem; font-weight: 600; color: var(--text-primary); }
  .account-stat-label { font-size: 0.7rem; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.05em; }
  .account-actions { display: flex; gap: 0.5rem; margin-top: auto; }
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
  .section-title { font-size: 1rem; font-weight: 600; color: var(--text-primary); margin: 1.5rem 0 0.75rem; display: flex; align-items: center; gap: 0.5rem; }
  .quick-stats {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 0.75rem;
    margin-bottom: 1.25rem;
  }
  .stat-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 1rem;
  }
  .stat-card-value { font-size: 1.4rem; font-weight: 700; color: var(--text-primary); }
  .stat-card-label { font-size: 0.72rem; color: var(--text-secondary); margin-top: 0.2rem; }
  .review-panel {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 1rem;
    margin-bottom: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
  .review-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .review-item {
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: 0.6rem;
    padding: 0.9rem;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }
  .review-badges { display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap; font-size: 0.7rem; }
  .chip {
    padding: 0.15rem 0.45rem;
    border-radius: 0.35rem;
    background: var(--surface-3);
    border: 1px solid var(--border);
    color: var(--text-secondary);
    font-weight: 600;
  }
  .chip-warn { background: rgba(245, 158, 11, 0.14); border-color: rgba(245, 158, 11, 0.4); color: #f59e0b; }
  .chip-accent { background: rgba(59, 130, 246, 0.14); border-color: rgba(59, 130, 246, 0.4); color: var(--accent); }
  .btn-inline {
    height: 1.75rem;
    padding: 0 0.55rem;
    border-radius: 0.5rem;
    font-size: 0.72rem;
    font-weight: 500;
    cursor: pointer;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.3rem;
    white-space: nowrap;
    line-height: 1.2;
    transition: all 0.15s ease;
  }
  .btn-inline:hover:not(:disabled) {
    background: var(--surface-3);
    border-color: var(--border-hover, var(--border));
  }
  .btn-inline-primary {
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    border: 1px solid transparent;
  }
  .btn-inline-primary:hover:not(:disabled) {
    background: var(--button-primary-bg);
    opacity: 0.9;
  }
  .btn-inline:disabled { opacity: 0.5; cursor: not-allowed; }
  .edit-box {
    width: 100%;
    box-sizing: border-box;
    min-height: 76px;
    background: var(--field-fill, var(--surface-2));
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    padding: 0.6rem;
    color: var(--text-primary);
    font-family: inherit;
    font-size: 0.85rem;
    line-height: 1.45;
  }
  .skeleton { background:var(--surface-3); border-radius:0.25rem; animation:pulse 1.5s infinite; }
  @keyframes pulse { 0% { opacity:0.6; } 50% { opacity:1; } 100% { opacity:0.6; } }
`;

const wrapIcon = (svg: string) => svg.replace('<svg ', '<svg style="width:100%;height:100%;display:block;" ');
const PLATFORM_ICONS: Record<string, string> = {
  twitter: wrapIcon(xFormerlyTwitterSvg), x: wrapIcon(xFormerlyTwitterSvg), instagram: wrapIcon(instagramSvg), facebook: wrapIcon(facebookSvg),
  linkedin: wrapIcon(linkedinSvg), tiktok: wrapIcon(tiktokSvg), youtube: wrapIcon(youtubeSvg),
  pinterest: wrapIcon(pinterestSvg), threads: wrapIcon(threadsSvg), reddit: wrapIcon(redditSvg),
  bluesky: wrapIcon(blueskySvg), snapchat: wrapIcon(snapchatSvg),
  googlebusiness: wrapIcon(googleBusinessLogo), whatsapp: wrapIcon(whatsappSvg),
  default: `<svg style="width:100%;height:100%;display:block;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
};

export default component$(() => {
  useStylesScoped$(STYLES);
  const store = useContext(SocialContext);

  const runningTriage = useSignal(false);
  const busyId = useSignal<string | null>(null);
  const postEdits = useSignal<Record<string, string>>({});
  const postScheduleInputs = useSignal<Record<string, string>>({});
  const replyEdits = useSignal<Record<string, string>>({});
  const statusBanner = useSignal("");

  const loadToday = $(async () => {
    await store.refreshToday();
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    await loadToday();
  });

  const handleRunTriage = $(async () => {
    runningTriage.value = true;
    statusBanner.value = "";
    try {
      const res = await socialRunTriageNow();
      statusBanner.value = res.skipped_disabled
        ? "Social AI background jobs are paused."
        : `Triage complete: scanned ${res.scanned}, drafted ${res.drafted} replies, matched ${res.crm_matched} CRM contacts.`;
      await loadToday();
    } catch (e: any) {
      statusBanner.value = `Triage failed: ${String(e)}`;
    } finally {
      runningTriage.value = false;
    }
  });

  const handleToggleJobs = $(async () => {
    if (!store.today) return;
    const next = !store.today.config.jobs_enabled;
    await socialSetAgentConfig({ jobsEnabled: next });
    await loadToday();
  });

  const handleApprovePost = $(async (postId: string, mode: "publish" | "schedule" | "queue", defaultScheduledFor: number | null) => {
    busyId.value = postId;
    statusBanner.value = "";
    try {
      const customText = postEdits.value[postId];
      const schedInput = postScheduleInputs.value[postId];
      let schedTs = defaultScheduledFor ?? undefined;
      if (schedInput) {
        const parsed = Math.floor(new Date(schedInput).getTime() / 1000);
        if (!Number.isNaN(parsed)) schedTs = parsed;
      }
      await socialApprovePostDraft({
        postId,
        editedContent: customText,
        mode,
        scheduledFor: mode === "schedule" ? schedTs : undefined,
      });
      statusBanner.value = mode === "publish" ? "Draft approved & published." : `Draft approved & ${mode}d.`;
      await loadToday();
    } catch (e: any) {
      const msg = String(e);
      if (msg.includes("PAST_SCHEDULE_TIME")) {
        statusBanner.value = "Scheduled time is in the past. Click 'Publish Now' or pick a future time.";
      } else {
        statusBanner.value = `Action failed: ${msg}`;
      }
    } finally {
      busyId.value = null;
    }
  });

  const handleRejectPost = $(async (postId: string) => {
    busyId.value = postId;
    try {
      await socialRejectPostDraft(postId);
      statusBanner.value = "Draft rejected & archived.";
      await loadToday();
    } finally {
      busyId.value = null;
    }
  });

  const handleApproveReply = $(async (msgId: string) => {
    busyId.value = msgId;
    try {
      await socialApproveReplyDraft(msgId, replyEdits.value[msgId]);
      statusBanner.value = "Reply approved & sent.";
      await loadToday();
    } catch (e: any) {
      statusBanner.value = `Failed to send reply: ${String(e)}`;
    } finally {
      busyId.value = null;
    }
  });

  const handleRejectReply = $(async (msgId: string) => {
    busyId.value = msgId;
    try {
      await socialRejectReplyDraft(msgId);
      statusBanner.value = "Reply suggestion discarded.";
      await loadToday();
    } finally {
      busyId.value = null;
    }
  });

  const handleResolveTask = $(async (approvalId: string, approve: boolean) => {
    busyId.value = approvalId;
    try {
      await socialResolveApproval(approvalId, approve);
      statusBanner.value = approve ? "Proposal approved and applied." : "Proposal rejected.";
      await loadToday();
    } catch (e: any) {
      statusBanner.value = `Failed: ${String(e)}`;
    } finally {
      busyId.value = null;
    }
  });

  const connected = store.accounts.filter((a) => a.isConnected);
  const total = store.accounts.length;
  const reviewCount = store.today?.total_pending_review ?? 0;

  return (
    <>
      {store.loading ? (
        <div class="account-grid">
          {[1, 2, 3].map((i) => (
            <div key={i} class="account-card">
              <div class="account-card-header">
                <div class="skeleton" style="width:2.75rem;height:2.75rem;border-radius:0.5rem;" />
                <div style="flex:1;">
                  <div class="skeleton" style="height:1rem;width:60%;margin-bottom:0.4rem;" />
                  <div class="skeleton" style="height:0.8rem;width:40%;" />
                </div>
              </div>
              <div class="account-stats">
                <div class="skeleton" style="height:2rem;width:100%;" />
                <div class="skeleton" style="height:2rem;width:100%;" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          {total === 0 && (
            <div class="connect-prompt">
              <div style="font-size:2.5rem;">📡</div>
              <div class="connect-prompt-text">
                <h3>Connect your social accounts</h3>
                <p>Schedule posts, manage DMs & GBP reviews, and review AI drafts across all platforms.</p>
              </div>
              <Link href="/dashboard/social/accounts" style="padding:0 1rem;border-radius:0.375rem;font-size:0.8125rem;font-weight:500;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;height:32px;background:var(--surface-1);color:var(--text-primary);flex-shrink:0;">
                Connect Account
              </Link>
            </div>
          )}

          <div class="quick-stats">
            <div class="stat-card">
              <div class="stat-card-value">{connected.length} / {total}</div>
              <div class="stat-card-label">Connected Accounts</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-value">{reviewCount}</div>
              <div class="stat-card-label">AI Review Queue</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-value">{store.today?.unread_conversations ?? 0}</div>
              <div class="stat-card-label">Unread Threads</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-value">{store.today?.scheduled_upcoming ?? 0}</div>
              <div class="stat-card-label">Scheduled / Queued</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-value">
                {connected.reduce((sum: number, a: any) => sum + (a.followerCount || 0), 0).toLocaleString()}
              </div>
              <div class="stat-card-label">Total Followers</div>
            </div>
          </div>

          {/* Unified AI Review Queue */}
          <div class="review-panel">
            <div class="review-header">
              <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
                <span style="font-size:0.95rem; font-weight:700; color:var(--text-primary);">AI Review Queue</span>
                <Link
                  href="/dashboard/social/posts/?approval=pending"
                  style="display:inline-flex; align-items:center; justify-content:center; height:1.75rem; padding:0 0.6rem; border-radius:0.5rem; font-size:0.72rem; font-weight:500; text-decoration:none; color:var(--text-primary); border:1px solid var(--border); background:var(--surface-2); white-space:nowrap; box-sizing:border-box;"
                  title="View posts awaiting approval"
                >
                  {reviewCount} pending
                </Link>
                {store.today?.config && (
                  <span style="display:inline-flex; align-items:center; justify-content:center; height:1.75rem; padding:0 0.6rem; border-radius:0.5rem; font-size:0.72rem; font-weight:500; color:var(--text-secondary); border:1px solid var(--border); background:var(--surface-2); white-space:nowrap; box-sizing:border-box;">
                    LLM today: {store.today.config.daily_llm_used}/{store.today.config.daily_llm_cap}
                  </span>
                )}
              </div>
              <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
                <Link
                  href="/dashboard/social/posts/"
                  style="display:inline-flex; align-items:center; justify-content:center; height:1.75rem; padding:0 0.6rem; border-radius:0.5rem; font-size:0.72rem; font-weight:500; text-decoration:none; color:var(--text-primary); border:1px solid var(--border); background:var(--surface-2); white-space:nowrap; box-sizing:border-box;"
                >
                  Draft with AI
                </Link>
                <button class="btn-inline" onClick$={handleRunTriage} disabled={runningTriage.value}>
                  {runningTriage.value ? "Running Triage…" : "Run AI Triage"}
                </button>
                {store.today?.config && (
                  <button class="btn-inline" onClick$={handleToggleJobs}>
                    Jobs: {store.today.config.jobs_enabled ? "On" : "Paused"}
                  </button>
                )}
              </div>
            </div>

            {statusBanner.value && (
              <div style="font-size:0.8rem; color:var(--text-primary); background:var(--surface-3); border:1px solid var(--border); padding:0.5rem 0.75rem; border-radius:0.5rem;">
                {statusBanner.value}
              </div>
            )}

            {reviewCount === 0 ? (
              <div style="font-size:0.84rem; color:var(--text-secondary); padding:0.5rem 0;">
                All caught up. No pending AI post drafts, reply suggestions, or CRM proposals.
              </div>
            ) : (
              <>
                {store.today?.pending_posts.map((p) => {
                  let thumbUrl = "";
                  try {
                    const parsedMedia = JSON.parse((p as any).media_items || "[]");
                    if (Array.isArray(parsedMedia) && parsedMedia.length > 0) {
                      thumbUrl = String(parsedMedia[0]?.url || parsedMedia[0] || "");
                    }
                  } catch {
                    /* ignore */
                  }
                  return (
                    <div
                      key={p.id}
                      style="display:flex; align-items:center; gap:0.65rem; padding:0.55rem 0.75rem; border-radius:0.5rem; border:1px solid var(--border); background:var(--surface-1); min-width:0;"
                    >
                      <div
                        style="width:1.35rem; height:1.35rem; flex-shrink:0; display:flex; align-items:center; justify-content:center; color:var(--text-secondary);"
                        title={p.platform}
                        dangerouslySetInnerHTML={PLATFORM_ICONS[p.platform] || PLATFORM_ICONS.default}
                      />
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt=""
                          width={34}
                          height={34}
                          style="width:34px; height:34px; border-radius:0.35rem; object-fit:cover; flex-shrink:0; border:1px solid var(--border);"
                        />
                      ) : null}
                      <div style="flex:1; min-width:0; font-size:0.8rem; color:var(--text-primary); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                        {p.content}
                      </div>
                      <div style="display:flex; align-items:center; gap:0.35rem; flex-shrink:0;">
                        <Link
                          href="/dashboard/social/posts/?approval=pending"
                          style="display:inline-flex; align-items:center; justify-content:center; height:1.75rem; padding:0 0.55rem; border-radius:0.5rem; font-size:0.72rem; font-weight:500; text-decoration:none; color:var(--text-primary); border:1px solid var(--border); background:var(--surface-2); white-space:nowrap; box-sizing:border-box;"
                        >
                          View in Posts
                        </Link>
                        <button
                          type="button"
                          class="btn-inline btn-inline-primary"
                          disabled={busyId.value === p.id}
                          onClick$={() => handleApprovePost(p.id, "publish", p.scheduled_for)}
                        >
                          Approve & Publish
                        </button>
                        <Link
                          href={`/dashboard/social/posts/?edit=${encodeURIComponent(p.id)}`}
                          style="display:inline-flex; align-items:center; justify-content:center; height:1.75rem; padding:0 0.55rem; border-radius:0.5rem; font-size:0.72rem; font-weight:500; text-decoration:none; color:var(--text-primary); border:1px solid var(--border); background:var(--surface-2); white-space:nowrap; box-sizing:border-box;"
                        >
                          Edit
                        </Link>
                      </div>
                    </div>
                  );
                })}

                {store.today?.pending_replies.map((r) => (
                  <div class="review-item" key={r.message_id}>
                    <div class="review-badges">
                      <span class="chip" style="text-transform:capitalize;">{r.platform} {r.message_type}</span>
                      <span class="chip">{r.sender_name || r.sender_username || "Customer"}</span>
                      {r.agent_sentiment && <span class="chip chip-accent">{r.agent_sentiment}</span>}
                      {r.rating && <span class="chip">{r.rating}★</span>}
                    </div>
                    <div style="font-size:0.82rem; color:var(--text-secondary);">
                      {r.review_title ? <strong>{r.review_title}: </strong> : null}
                      {r.inbound_content}
                    </div>
                    <textarea
                      class="edit-box"
                      value={replyEdits.value[r.message_id] ?? r.agent_draft}
                      onInput$={(e) => {
                        replyEdits.value = { ...replyEdits.value, [r.message_id]: (e.target as HTMLTextAreaElement).value };
                      }}
                    />
                    <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
                      <button
                        class="btn-inline btn-inline-primary"
                        disabled={busyId.value === r.message_id}
                        onClick$={() => handleApproveReply(r.message_id)}
                      >
                        Approve & Send Reply
                      </button>
                      <button
                        class="btn-inline"
                        disabled={busyId.value === r.message_id}
                        onClick$={() => handleRejectReply(r.message_id)}
                      >
                        Discard
                      </button>
                    </div>
                  </div>
                ))}

                {store.today?.pending_tasks.map((t) => (
                  <div class="review-item" key={t.id}>
                    <div class="review-badges">
                      <span class="chip chip-accent">{t.task_type || "proposal"}</span>
                      <span style="font-weight:600; font-size:0.85rem; color:var(--text-primary);">{t.title}</span>
                    </div>
                    <div style="display:flex; gap:0.5rem;">
                      <button
                        class="btn-inline btn-inline-primary"
                        disabled={busyId.value === t.id}
                        onClick$={() => handleResolveTask(t.id, true)}
                      >
                        Approve
                      </button>
                      <button
                        class="btn-inline"
                        disabled={busyId.value === t.id}
                        onClick$={() => handleResolveTask(t.id, false)}
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>

          {total > 0 && (
            <>
              <div class="section-title">Connected Accounts</div>
              <div class="account-grid">
                {store.accounts.map((account: any) => (
                  <div class="account-card" key={account.id}>
                    <div class="account-card-header">
                      {account.avatarUrl ? (
                        <img src={account.avatarUrl} alt="" class="account-avatar" width={44} height={44} style="padding:0;" referrerPolicy="no-referrer" />
                      ) : (
                        <div class="account-avatar">
                          <div style="width:1.5rem;height:1.5rem;" dangerouslySetInnerHTML={PLATFORM_ICONS[account.platform] || PLATFORM_ICONS.default} />
                        </div>
                      )}
                      <div class="account-meta">
                        <div class="account-name">
                          {account.displayName || account.username || account.platform}
                        </div>
                        <div class="account-platform" style="display:flex;align-items:center;gap:0.375rem;">
                          <div class={`status-dot ${account.isConnected ? "connected" : "disconnected"}`} />
                          {account.username ? `@${account.username}` : account.platform}
                        </div>
                      </div>
                      <div style="width:1.25rem;height:1.25rem;margin-bottom:auto;margin-top:0.25rem;" dangerouslySetInnerHTML={PLATFORM_ICONS[account.platform] || PLATFORM_ICONS.default} />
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
                      <Link
                        href="/dashboard/social/posts"
                        style="flex:1;height:2rem;background:var(--surface-3);color:var(--text-primary);border-radius:0.375rem;font-size:0.8rem;font-weight:600;display:flex;align-items:center;justify-content:center;text-decoration:none;"
                      >
                        Post
                      </Link>
                      <Link
                        href="/dashboard/social/analytics"
                        style="flex:1;height:2rem;background:transparent;color:var(--text-primary);border:1px solid var(--border);border-radius:0.375rem;font-size:0.8rem;font-weight:600;display:flex;align-items:center;justify-content:center;text-decoration:none;"
                      >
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
  title: "Social | Dashboard",
  meta: [{ name: "description", content: "Manage your social media accounts, AI review queue, posts, and analytics." }],
};
