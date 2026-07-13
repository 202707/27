import { component$, useSignal, $, useStylesScoped$, useContext, useVisibleTask$ } from "@builder.io/qwik";
import { type DocumentHead } from "@builder.io/qwik-city";
import { LuImage, LuFileEdit, LuCalendar, LuTimer, LuSend } from "@qwikest/icons/lucide";
import { invoke } from "@tauri-apps/api/core";
import { SocialContext } from "../layout";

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

const wrapIcon = (svg: string) => svg.replace('<svg ', '<svg style="width:100%;height:100%;display:block;" ');
const PLATFORM_ICONS: Record<string, string> = {
  twitter: wrapIcon(xFormerlyTwitterSvg), x: wrapIcon(xFormerlyTwitterSvg), instagram: wrapIcon(instagramSvg), facebook: wrapIcon(facebookSvg),
  linkedin: wrapIcon(linkedinSvg), tiktok: wrapIcon(tiktokSvg), youtube: wrapIcon(youtubeSvg),
  pinterest: wrapIcon(pinterestSvg), threads: wrapIcon(threadsSvg), reddit: wrapIcon(redditSvg),
  bluesky: wrapIcon(blueskySvg), snapchat: wrapIcon(snapchatSvg),
  default: `<svg style="width:100%;height:100%;display:block;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
};

const STYLES = `
  .posts-layout { display:grid; grid-template-columns:1fr 360px; gap:1.5rem; }
  @media(max-width:1024px){ .posts-layout { grid-template-columns:1fr; } }

  .post-list { display:flex; flex-direction:column; gap:0.75rem; }
  .post-card { background:var(--surface-2); border:1px solid var(--border); border-radius:0.75rem; padding:1.125rem; cursor:pointer; transition:border-color 0.15s; }
  .post-card:hover { border-color:var(--accent); }
  .post-card-header { display:flex; align-items:center; gap:0.5rem; margin-bottom:0.625rem; }
  .post-status-pill { padding:0.2rem 0.5rem; border-radius:1rem; font-size:0.7rem; font-weight:600; text-transform:capitalize; }
  .post-content { font-size:0.875rem; color:var(--text-primary); line-height:1.5; margin-bottom:0.625rem; display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; overflow:hidden; }
  .post-meta { font-size:0.75rem; color:var(--text-secondary); display:flex; gap:1rem; flex-wrap:wrap; }
  .post-platforms { display:flex; gap:0.25rem; flex-wrap:wrap; }
  .platform-chip { padding:0.15rem 0.5rem; border-radius:1rem; background:var(--surface); border:1px solid var(--border); font-size:0.7rem; color:var(--text-secondary); text-transform:capitalize; }

  .compose-panel { background:var(--surface-2); border:1px solid var(--border); border-radius:0.75rem; padding:1.25rem; height:fit-content; position:sticky; top:1rem; }
  .compose-title { font-size:1rem; font-weight:600; color:var(--text-primary); margin-bottom:1rem; }
  .compose-textarea { width:100%; min-height:120px; background:var(--surface); border:1px solid var(--border); border-radius:0.5rem; color:var(--text-primary); font-size:0.875rem; padding:0.75rem; resize:vertical; font-family:inherit; line-height:1.5; box-sizing:border-box; }
  .compose-textarea:focus { outline:none; border-color:var(--accent); }
  .compose-tools { display:flex; align-items:center; justify-content:space-between; margin-top:0.5rem; }
  .tool-btn { background:transparent; border:none; color:var(--text-secondary); cursor:pointer; padding:0.25rem; border-radius:0.25rem; display:flex; align-items:center; justify-content:center; transition:color 0.15s; }
  .tool-btn:hover { color:var(--text-primary); background:var(--surface); }
  .compose-row { display:flex; gap:0.5rem; flex-wrap:wrap; margin-top:0.75rem; }
  .compose-select { flex:1; min-width:120px; padding:0.5rem 0.75rem; background:var(--surface); border:1px solid var(--border); border-radius:0.5rem; color:var(--text-primary); font-size:0.8rem; }
  .compose-input { flex:1; padding:0.5rem 0.75rem; background:var(--surface); border:1px solid var(--border); border-radius:0.5rem; color:var(--text-primary); font-size:0.8rem; }
  .compose-mode-tabs { display:flex; gap:0.25rem; margin-top:0.75rem; background:var(--surface); border:1px solid var(--border); border-radius:0.5rem; padding:0.25rem; }
  .compose-mode-tab { flex:1; display:flex; align-items:center; justify-content:center; gap:0.4rem; padding:0.375rem 0.25rem; border-radius:0.375rem; font-size:0.75rem; font-weight:500; cursor:pointer; border:none; background:transparent; color:var(--text-secondary); transition:all 0.15s; }
  .compose-mode-tab.active { background:var(--button-primary-bg); color:var(--button-primary-text); }
  .btn-full { width:100%; padding:0.625rem; border-radius:0.5rem; background:var(--button-primary-bg); color:var(--button-primary-text); font-size:0.875rem; font-weight:600; border:none; cursor:pointer; margin-top:0.75rem; transition:opacity 0.15s; }
  .btn-full:hover { opacity:0.88; }
  .btn-full:disabled { opacity:0.5; cursor:not-allowed; }

  .filters-bar { display:flex; gap:0.75rem; margin-bottom:1.25rem; flex-wrap:wrap; }
  .filter-select { padding:0.4rem 0.75rem; background:var(--surface-2); border:1px solid var(--border); border-radius:0.5rem; color:var(--text-primary); font-size:0.8rem; }
  .empty { text-align:center; padding:3rem; color:var(--text-secondary); font-size:0.875rem; }
  .char-count { font-size:0.7rem; color:var(--text-secondary); text-align:right; margin-top:0.25rem; }
  .account-checkbox-list { display:flex; flex-direction:column; gap:0.4rem; max-height:140px; overflow-y:auto; margin-top:0.5rem; }
  .account-check-item { display:flex; align-items:center; gap:0.5rem; font-size:0.8rem; color:var(--text-primary); cursor:pointer; }
  .section-label { font-size:0.75rem; font-weight:600; color:var(--text-secondary); text-transform:uppercase; letter-spacing:0.04em; margin-top:0.75rem; margin-bottom:0.35rem; }
`;

const STATUS_COLORS: Record<string, string> = {
  draft:      "background:#f1f5f9;color:#475569;",
  scheduled:  "background:#dbeafe;color:#1d4ed8;",
  publishing: "background:#fef9c3;color:#92400e;",
  published:  "background:#dcfce7;color:#166534;",
  failed:     "background:#fee2e2;color:#991b1b;",
  cancelled:  "background:#f1f5f9;color:#475569;",
};

export default component$(() => {
  useStylesScoped$(STYLES);
  
  const socialStore = useContext(SocialContext);
  const accounts = socialStore.accounts.filter((a) => a.isConnected);

  const posts = useSignal<any[]>([]);
  const loadingPosts = useSignal(true);
  
  const content        = useSignal("");
  const mode           = useSignal<"draft"|"schedule"|"queue"|"publish">("schedule");
  const scheduledFor   = useSignal("");
  const selectedAccIds = useSignal<string[]>([]);
  const statusFilter   = useSignal("");
  const submitting     = useSignal(false);

  const fetchPosts = $(async () => {
    loadingPosts.value = true;
    try {
      const res = await invoke("list_social_posts", { limit: 50 });
      posts.value = res as any[];
    } catch (e) {
      console.error("Failed to list posts", e);
    } finally {
      loadingPosts.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(() => {
    fetchPosts();
  });

  const filteredPosts = statusFilter.value
    ? posts.value.filter((p: any) => p.status === statusFilter.value)
    : posts.value;

  const toggleAccount = $((id: string) => {
    const cur = selectedAccIds.value;
    selectedAccIds.value = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
  });

  const handleSubmit = $(async () => {
    if (!content.value.trim() || (mode.value !== "draft" && selectedAccIds.value.length === 0)) return;
    submitting.value = true;
    try {
      let scheduled_at = null;
      if (mode.value === "schedule" && scheduledFor.value) {
         scheduled_at = Math.floor(new Date(scheduledFor.value).getTime() / 1000);
      }

      for (const accountId of selectedAccIds.value) {
        const account = accounts.find((a: any) => a.id === accountId);
        if (!account) continue;

        await invoke("create_social_post", {
          data: {
            account_id: account.id,
            platform: account.platform,
            content: content.value,
            media_urls: null, // Placeholder for future media support
            scheduled_at: scheduled_at,
            group_id: null,
          }
        });
      }
      
      content.value = "";
      selectedAccIds.value = [];
      await fetchPosts();
    } catch (e) {
      console.error("Failed to create post", e);
    } finally {
      submitting.value = false;
    }
  });

  return (
    <>
      <div class="posts-layout">
        {/* Post List */}
        <div>
          <div class="filters-bar">
            <select class="filter-select" value={statusFilter.value} onChange$={(e) => statusFilter.value = (e.target as HTMLSelectElement).value}>
              <option value="">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="scheduled">Scheduled</option>
              <option value="published">Published</option>
              <option value="failed">Failed</option>
            </select>
            <span style="font-size:0.8rem;color:var(--text-secondary);align-self:center;">{filteredPosts.length} posts</span>
          </div>

          <div class="post-list">
            {loadingPosts.value ? (
              <div class="empty">Loading posts...</div>
            ) : filteredPosts.length === 0 ? (
              <div class="empty">No posts yet. Write your first one →</div>
            ) : (
              filteredPosts.map((post: any) => (
                <div class="post-card" key={post.id}>
                  <div class="post-card-header">
                    <span class="post-status-pill" style={STATUS_COLORS[post.status] || STATUS_COLORS.draft}>
                      {post.status}
                    </span>
                    {post.scheduledAt && (
                      <span style="font-size:0.75rem;color:var(--text-secondary);margin-left:auto;">
                        📅 {new Date(post.scheduledAt * 1000).toLocaleDateString("en", { month:"short", day:"numeric", hour:"2-digit", minute:"2-digit" })}
                      </span>
                    )}
                  </div>
                  <div class="post-content">{post.content}</div>
                  <div class="post-meta">
                    <span class="platform-chip">{post.platform || "unknown"}</span>
                    <span>via {post.scheduledVia || "businesskit"}</span>
                    <span>{new Date((post.createdAt as number) * 1000).toLocaleDateString()}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Compose Panel */}
        <div class="compose-panel">
          <div class="compose-title">✏️ Compose Post</div>

          <textarea
            class="compose-textarea"
            placeholder="What do you want to share?"
            value={content.value}
            onInput$={(e) => content.value = (e.target as HTMLTextAreaElement).value}
          />
          <div class="compose-tools">
            <button class="tool-btn" title="Add Image">
              <LuImage style="width:1.2rem;height:1.2rem;" />
            </button>
            <div class="char-count">{content.value.length} / 2200</div>
          </div>

          {/* Mode tabs */}
          <div class="compose-mode-tabs">
            {(["draft","schedule","queue","publish"] as const).map((m) => (
              <button key={m} class={`compose-mode-tab${mode.value === m ? " active" : ""}`} onClick$={() => mode.value = m}>
                {m === "draft" && <LuFileEdit style="width:0.875rem;height:0.875rem;" />}
                {m === "schedule" && <LuCalendar style="width:0.875rem;height:0.875rem;" />}
                {m === "queue" && <LuTimer style="width:0.875rem;height:0.875rem;" />}
                {m === "publish" && <LuSend style="width:0.875rem;height:0.875rem;" />}
                {m === "draft" ? "Draft" : m === "schedule" ? "Schedule" : m === "queue" ? "Queue" : "Now"}
              </button>
            ))}
          </div>

          {/* Scheduled for datetime */}
          {mode.value === "schedule" && (
            <>
              <div class="section-label">Scheduled for</div>
              <input
                type="datetime-local"
                class="compose-input"
                style="width:100%;box-sizing:border-box;"
                value={scheduledFor.value}
                onChange$={(e) => scheduledFor.value = (e.target as HTMLInputElement).value}
              />
            </>
          )}

          {/* Account selection */}
          {mode.value !== "draft" && accounts.length > 0 && (
            <>
              <div class="section-label">Publish to</div>
              <div class="account-checkbox-list">
                {accounts.map((a: any) => (
                  <label key={a.id} class="account-check-item">
                    <input
                      type="checkbox"
                      checked={selectedAccIds.value.includes(a.id)}
                      onChange$={() => toggleAccount(a.id)}
                    />
                    <div style="width:0.8rem;height:0.8rem;display:flex;align-items:center;justify-content:center;opacity:0.8;" dangerouslySetInnerHTML={PLATFORM_ICONS[a.platform] || PLATFORM_ICONS.default} />
                    {a.platformDisplayName || a.platform}
                    {a.platformUsername && (
                      <span style="color:var(--text-secondary);font-size:0.7rem;margin-left:auto;">
                        {a.platformUsername.startsWith('@') ? a.platformUsername : `@${a.platformUsername}`}
                      </span>
                    )}
                  </label>
                ))}
              </div>
            </>
          )}

          <button
            class="btn-full"
            disabled={!content.value.trim() || (mode.value !== "draft" && selectedAccIds.value.length === 0) || submitting.value}
            onClick$={handleSubmit}
          >
            {submitting.value ? "Posting…" : mode.value === "draft" ? "Save Draft" : mode.value === "schedule" ? "Schedule" : mode.value === "queue" ? "Add to Queue" : "Publish Now"}
          </button>
        </div>
      </div>
    </>
  );
});

export const head: DocumentHead = {
  title: "Posts — Social",
  meta: [{ name: "description", content: "Compose, schedule and manage your social media posts." }],
};
