// Social Competitors Watchlist & Hook/CTA Analysis page (/dashboard/social/competitors/).
import { $, component$, useSignal, useStylesScoped$, useVisibleTask$ } from "@builder.io/qwik";
import { type DocumentHead } from "@builder.io/qwik-city";
import {
  socialAnalyzeCompetitorPost,
  socialDeleteCompetitor,
  socialDraftPostWithAgent,
  socialListCompetitorPosts,
  socialListCompetitors,
  socialUpsertCompetitor,
  socialUpsertCompetitorPost,
} from "~/lib/ipc";
import type { SocialCompetitorPostRow, SocialCompetitorRow } from "~/lib/types";

const STYLES = `
  .comp-grid { display: grid; grid-template-columns: 340px 1fr; gap: 1rem; align-items: start; }
  @media (max-width: 960px) { .comp-grid { grid-template-columns: 1fr; } }
  .card { background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.75rem; padding: 1.15rem; margin-bottom: 1rem; }
  .field { width: 100%; box-sizing: border-box; border-radius: 0.5rem; border: 1px solid var(--border); background: var(--field-fill, var(--surface-1)); color: var(--text-primary); padding: 0.5rem 0.65rem; font-size: 0.84rem; margin-bottom: 0.65rem; font-family: inherit; }
  .label { display: block; font-size: 0.72rem; font-weight: 600; color: var(--text-secondary); text-transform: uppercase; margin-bottom: 0.25rem; }
  .btn-primary { width: 100%; height: 2.2rem; border-radius: 0.5rem; border: none; background: var(--button-primary-bg); color: var(--button-primary-text); font-weight: 600; font-size: 0.84rem; cursor: pointer; }
  .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
  .btn-sm { border: 1px solid var(--border); background: var(--surface-3); color: var(--text-primary); padding: 0.3rem 0.65rem; border-radius: 0.4rem; font-size: 0.74rem; font-weight: 600; cursor: pointer; }
  .row-card { border: 1px solid var(--border); border-radius: 0.6rem; background: var(--surface-1); padding: 0.85rem; margin-bottom: 0.65rem; }
  .pill { display: inline-flex; align-items: center; padding: 0.15rem 0.5rem; border-radius: 999px; font-size: 0.68rem; font-weight: 600; background: var(--surface-3); color: var(--text-primary); text-transform: capitalize; }
`;

const PLATFORMS = ["linkedin", "instagram", "twitter", "threads", "youtube", "tiktok", "facebook", "bluesky"];
const RELATIONSHIPS = ["competitor", "inspiration", "partner", "influencer", "watch"];

export default component$(() => {
  useStylesScoped$(STYLES);
  const competitors = useSignal<SocialCompetitorRow[]>([]);
  const posts = useSignal<SocialCompetitorPostRow[]>([]);
  const selectedCompId = useSignal<string>("");
  const notice = useSignal("");

  // Add competitor form
  const platform = useSignal("linkedin");
  const username = useSignal("");
  const displayName = useSignal("");
  const niche = useSignal("");
  const relationship = useSignal("competitor");
  const followers = useSignal("0");
  const savingComp = useSignal(false);

  // Add post snapshot form
  const postText = useSignal("");
  const postLikes = useSignal("0");
  const postComments = useSignal("0");
  const postShares = useSignal("0");
  const postSaves = useSignal("0");
  const savingPost = useSignal(false);
  const analyzingId = useSignal<string | null>(null);
  const draftingId = useSignal<string | null>(null);

  const loadAll = $(async (compId?: string) => {
    const list = await socialListCompetitors();
    competitors.value = list;
    const target = compId !== undefined ? compId : selectedCompId.value;
    posts.value = await socialListCompetitorPosts(target || undefined, false, 40);
    if (!selectedCompId.value && list.length > 0) {
      selectedCompId.value = list[0].id;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    await loadAll();
  });

  const handleSaveCompetitor = $(async () => {
    if (!username.value.trim()) return;
    savingComp.value = true;
    notice.value = "";
    try {
      const saved = await socialUpsertCompetitor({
        platform: platform.value,
        username: username.value.trim(),
        displayName: displayName.value.trim() || undefined,
        niche: niche.value.trim() || undefined,
        relationship: relationship.value,
        followerCount: Number(followers.value) || 0,
      });
      username.value = "";
      displayName.value = "";
      niche.value = "";
      followers.value = "0";
      selectedCompId.value = saved.id;
      await loadAll(saved.id);
      notice.value = `Added @${saved.username} (${saved.platform}) to watchlist.`;
    } catch (e) {
      notice.value = `Save failed: ${String(e)}`;
    } finally {
      savingComp.value = false;
    }
  });

  const handleSavePostSnapshot = $(async () => {
    if (!selectedCompId.value || !postText.value.trim()) return;
    savingPost.value = true;
    notice.value = "";
    try {
      await socialUpsertCompetitorPost({
        competitorId: selectedCompId.value,
        contentPreview: postText.value.trim(),
        likes: Number(postLikes.value) || 0,
        comments: Number(postComments.value) || 0,
        shares: Number(postShares.value) || 0,
        saves: Number(postSaves.value) || 0,
      });
      postText.value = "";
      postLikes.value = "0";
      postComments.value = "0";
      postShares.value = "0";
      postSaves.value = "0";
      await loadAll(selectedCompId.value);
      notice.value = "Saved competitor post snapshot.";
    } catch (e) {
      notice.value = `Snapshot save failed: ${String(e)}`;
    } finally {
      savingPost.value = false;
    }
  });

  const handleAnalyze = $(async (postId: string) => {
    analyzingId.value = postId;
    notice.value = "";
    try {
      await socialAnalyzeCompetitorPost(postId);
      await loadAll(selectedCompId.value || undefined);
      notice.value = "Hook, CTA, topic, and score updated.";
    } catch (e) {
      notice.value = `Analysis failed: ${String(e)}`;
    } finally {
      analyzingId.value = null;
    }
  });

  const handleDraftInspired = $(async (p: SocialCompetitorPostRow) => {
    draftingId.value = p.id;
    notice.value = "";
    try {
      const angle = p.aiNotes || p.aiHook || p.contentPreview || "";
      const res = await socialDraftPostWithAgent({
        prompt: `Write an original brand-voiced ${p.platform} post inspired by this winning angle (do NOT copy competitor wording): topic="${p.aiTopic || "industry insight"}", hook structure="${p.aiHook || ""}", CTA style="${p.aiCta || ""}". Context: ${angle.slice(0, 260)}`,
      });
      notice.value = `Created ${res.created_count ?? 0} competitor-inspired pending draft(s) in Overview / Posts.`;
    } catch (e) {
      notice.value = `Draft generation failed: ${String(e)}`;
    } finally {
      draftingId.value = null;
    }
  });

  return (
    <div class="comp-grid">
      <div>
        <div class="card">
          <h3 style="margin:0 0 0.85rem; font-size:0.95rem; font-weight:700;">Track Competitor</h3>
          <label class="label">Platform</label>
          <select class="field" value={platform.value} onChange$={(e) => platform.value = (e.target as HTMLSelectElement).value}>
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          <label class="label">Handle (without @)</label>
          <input class="field" type="text" placeholder="acmehq" value={username.value} onInput$={(e) => username.value = (e.target as HTMLInputElement).value} />

          <label class="label">Display Name</label>
          <input class="field" type="text" placeholder="Acme HQ" value={displayName.value} onInput$={(e) => displayName.value = (e.target as HTMLInputElement).value} />

          <label class="label">Relationship</label>
          <select class="field" value={relationship.value} onChange$={(e) => relationship.value = (e.target as HTMLSelectElement).value}>
            {RELATIONSHIPS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>

          <label class="label">Niche</label>
          <input class="field" type="text" placeholder="B2B SaaS / Creator tools" value={niche.value} onInput$={(e) => niche.value = (e.target as HTMLInputElement).value} />

          <label class="label">Followers</label>
          <input class="field" type="number" min="0" value={followers.value} onInput$={(e) => followers.value = (e.target as HTMLInputElement).value} />

          <button type="button" class="btn-primary" disabled={!username.value.trim() || savingComp.value} onClick$={handleSaveCompetitor}>
            {savingComp.value ? "Saving…" : "Add Competitor"}
          </button>
        </div>

        <div class="card">
          <h3 style="margin:0 0 0.85rem; font-size:0.95rem; font-weight:700;">Log Post Snapshot</h3>
          <label class="label">Competitor</label>
          <select class="field" value={selectedCompId.value} onChange$={(e) => {
            selectedCompId.value = (e.target as HTMLSelectElement).value;
            void loadAll(selectedCompId.value);
          }}>
            <option value="">All tracked competitors</option>
            {competitors.value.map((c) => (
              <option key={c.id} value={c.id}>{`@${c.username} (${c.platform})`}</option>
            ))}
          </select>

          <label class="label">Post Snippet (max 500 chars)</label>
          <textarea class="field" rows={3} placeholder="Paste a high-performing competitor post snippet to extract hook/CTA patterns…" value={postText.value} onInput$={(e) => postText.value = (e.target as HTMLTextAreaElement).value} />

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
            <div>
              <label class="label">Likes</label>
              <input class="field" type="number" min="0" value={postLikes.value} onInput$={(e) => postLikes.value = (e.target as HTMLInputElement).value} />
            </div>
            <div>
              <label class="label">Comments</label>
              <input class="field" type="number" min="0" value={postComments.value} onInput$={(e) => postComments.value = (e.target as HTMLInputElement).value} />
            </div>
            <div>
              <label class="label">Shares</label>
              <input class="field" type="number" min="0" value={postShares.value} onInput$={(e) => postShares.value = (e.target as HTMLInputElement).value} />
            </div>
            <div>
              <label class="label">Saves</label>
              <input class="field" type="number" min="0" value={postSaves.value} onInput$={(e) => postSaves.value = (e.target as HTMLInputElement).value} />
            </div>
          </div>

          <button type="button" class="btn-primary" disabled={!selectedCompId.value || !postText.value.trim() || savingPost.value} onClick$={handleSavePostSnapshot}>
            {savingPost.value ? "Saving…" : "Save Snapshot"}
          </button>
        </div>
      </div>

      <div>
        {notice.value && (
          <div style="margin-bottom:0.75rem; padding:0.65rem 0.85rem; border-radius:0.5rem; border:1px solid var(--border); background:var(--surface-2); font-size:0.82rem; color:var(--text-primary);">
            {notice.value}
          </div>
        )}

        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem;">
            <h3 style="margin:0; font-size:0.98rem; font-weight:700;">Watchlist ({competitors.value.length})</h3>
            {selectedCompId.value && (
              <button type="button" class="btn-sm" onClick$={() => { selectedCompId.value = ""; void loadAll(""); }}>
                Show All Posts
              </button>
            )}
          </div>
          {competitors.value.length === 0 ? (
            <div style="font-size:0.84rem; color:var(--text-secondary);">No competitors tracked yet. Add one on the left or run <code>/competitors</code>.</div>
          ) : (
            competitors.value.map((c) => (
              <div class="row-card" key={c.id} style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem;">
                <div>
                  <div style="display:flex; align-items:center; gap:0.45rem; flex-wrap:wrap;">
                    <strong style="font-size:0.9rem;">@{c.username}</strong>
                    <span class="pill">{c.platform}</span>
                    <span class="pill">{c.relationship}</span>
                    {c.niche && <span style="font-size:0.74rem; color:var(--text-secondary);">{c.niche}</span>}
                  </div>
                  <div style="font-size:0.76rem; color:var(--text-secondary); margin-top:0.2rem;">
                    Followers: {c.followerCount.toLocaleString()} {c.analysisNotes ? `• ${c.analysisNotes}` : ""}
                  </div>
                </div>
                <div style="display:flex; gap:0.4rem;">
                  <button type="button" class="btn-sm" onClick$={() => { selectedCompId.value = c.id; void loadAll(c.id); }}>Filter Posts</button>
                  <button type="button" class="btn-sm" onClick$={async () => {
                    await socialDeleteCompetitor(c.id);
                    if (selectedCompId.value === c.id) selectedCompId.value = "";
                    await loadAll();
                  }}>Delete</button>
                </div>
              </div>
            ))
          )}
        </div>

        <div class="card">
          <h3 style="margin:0 0 0.75rem; font-size:0.98rem; font-weight:700;">Captured Competitor Posts & AI Hook/CTA Breakdown ({posts.value.length})</h3>
          {posts.value.length === 0 ? (
            <div style="font-size:0.84rem; color:var(--text-secondary);">No captured competitor posts yet.</div>
          ) : (
            posts.value.map((p) => (
              <div class="row-card" key={p.id}>
                <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-bottom:0.45rem; flex-wrap:wrap;">
                  <div style="display:flex; gap:0.4rem; align-items:center;">
                    <span class="pill">{p.platform}</span>
                    {p.aiAnalyzed && <span class="pill">{`Score ${p.aiScore}/100`}</span>}
                    {p.aiTopic && <span class="pill">{p.aiTopic}</span>}
                  </div>
                  <div style="font-size:0.74rem; color:var(--text-secondary);">
                    Likes {p.likes} • Comments {p.comments} • Shares {p.shares} • Saves {p.saves}
                  </div>
                </div>
                <div style="font-size:0.84rem; color:var(--text-primary); line-height:1.45; white-space:pre-wrap; margin-bottom:0.55rem;">
                  {p.contentPreview || "(no snippet)"}
                </div>
                {p.aiAnalyzed && (
                  <div style="padding:0.55rem 0.7rem; border-radius:0.45rem; background:var(--surface-2); border:1px solid var(--border); font-size:0.77rem; margin-bottom:0.55rem; display:flex; flex-direction:column; gap:0.2rem;">
                    {p.aiHook && <div><strong>Hook:</strong> {p.aiHook}</div>}
                    {p.aiCta && <div><strong>CTA:</strong> {p.aiCta}</div>}
                    {p.aiNotes && <div><strong>Angle:</strong> {p.aiNotes}</div>}
                  </div>
                )}
                <div style="display:flex; gap:0.45rem; flex-wrap:wrap;">
                  <button type="button" class="btn-sm" disabled={analyzingId.value === p.id} onClick$={() => handleAnalyze(p.id)}>
                    {analyzingId.value === p.id ? "Analyzing…" : p.aiAnalyzed ? "Re-analyze Hook & CTA" : "Analyze Hook & CTA"}
                  </button>
                  <button type="button" class="btn-sm" disabled={draftingId.value === p.id} onClick$={() => handleDraftInspired(p)}>
                    {draftingId.value === p.id ? "Drafting…" : "Draft Inspired Post"}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
});

export const head: DocumentHead = { title: "Social Competitors — BusinessKit" };
