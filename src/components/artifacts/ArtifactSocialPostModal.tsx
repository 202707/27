// src/components/artifacts/ArtifactSocialPostModal.tsx
//
// Social posting & scheduling modal for Carousels/Slides/Reports (matching the reference layout):
// - Shows artifact slide/cover summary & connected Social accounts (`list_social_accounts`)
// - Caption textarea synced with artifact `metadata.caption`
// - `Now` vs `Later` quick schedule presets (`Tomorrow 9:00`, `Tomorrow 12:00`, etc.) or custom datetime
// - Saves directly to `social_posts` via `create_social_post`.

import { component$, useSignal, useVisibleTask$, $, type PropFunction } from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { LuX, LuSend, LuCalendar, LuCheckCircle2, LuShare2 } from "@qwikest/icons/lucide";
import { parseArtifactMetadata } from "~/lib/artifacts/sdk-client";
import type { ArtifactRecord } from "~/lib/types";

export interface ArtifactSocialPostModalProps {
  artifact: ArtifactRecord;
  slideCount: number;
  shareUrl?: string | null;
  onCaptionChanged$: PropFunction<(caption: string) => void>;
  onPosted$?: PropFunction<() => void>;
  onClose$: PropFunction<() => void>;
}

interface SocialAcct {
  id: string;
  platform: string;
  account_name?: string;
  username?: string;
  status?: string;
}

function nextPresetTimestamp(daysFromToday: number, hour: number, minute = 0): number {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  d.setHours(hour, minute, 0, 0);
  if (d.getTime() <= Date.now()) {
    d.setDate(d.getDate() + 1);
  }
  return Math.floor(d.getTime() / 1000);
}

export const ArtifactSocialPostModal = component$<ArtifactSocialPostModalProps>((props) => {
  const meta = parseArtifactMetadata(props.artifact.metadata);
  const accounts = useSignal<SocialAcct[]>([]);
  const selectedAccountId = useSignal<string>("");
  const caption = useSignal<string>(meta.caption || `${props.artifact.name}\n\n${props.slideCount} slides`);
  const postTiming = useSignal<"now" | "later">("later");
  const scheduledTs = useSignal<number>(nextPresetTimestamp(1, 9, 0));
  const busy = useSignal(false);
  const statusMsg = useSignal<string | null>(null);
  const errorMsg = useSignal<string | null>(null);

  const presets = [
    { label: "Tomorrow, 9:00", ts: nextPresetTimestamp(1, 9, 0) },
    { label: "Tomorrow, 12:00", ts: nextPresetTimestamp(1, 12, 0) },
    { label: "+2 days, 8:30", ts: nextPresetTimestamp(2, 8, 30) },
    { label: "+4 days, 9:00", ts: nextPresetTimestamp(4, 9, 0) },
  ];

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    try {
      const list = await invoke<SocialAcct[]>("list_social_accounts");
      accounts.value = (list || []).filter((a) => a && a.id);
      const preferred =
        accounts.value.find((a) => a.platform?.toLowerCase() === "linkedin") ||
        accounts.value[0];
      if (preferred) {
        selectedAccountId.value = preferred.id;
      }
    } catch {
      accounts.value = [];
    }
  });

  const activeAccount = accounts.value.find((a) => a.id === selectedAccountId.value) || null;

  const handleSubmit = $(async () => {
    busy.value = true;
    errorMsg.value = null;
    statusMsg.value = null;
    try {
      await props.onCaptionChanged$(caption.value);
      const bodyText = props.shareUrl && !caption.value.includes(props.shareUrl)
        ? `${caption.value.trim()}\n\n${props.shareUrl}`
        : caption.value.trim();

      const platform = activeAccount?.platform || meta.platform || "linkedin";
      const mediaList = props.artifact.export_url
        ? JSON.stringify([{ url: props.artifact.export_url, type: "document" }])
        : "[]";

      const created = await invoke<{ status?: string }>("create_social_post", {
        data: {
          accountId: activeAccount?.id || null,
          platform,
          content: bodyText,
          mediaItems: mediaList,
          mode: postTiming.value === "now" ? "publish" : "schedule",
          scheduledFor: postTiming.value === "later" ? scheduledTs.value : null,
          source: "artifact",
          sourceId: props.artifact.id,
        },
      });
      if (created?.status === "published" && props.onPosted$) {
        await props.onPosted$();
      }
      statusMsg.value =
        postTiming.value === "now"
          ? `Sent to ${platform} queue!`
          : `Scheduled for ${new Date(scheduledTs.value * 1000).toLocaleString()}`;
    } catch (e: any) {
      errorMsg.value = e?.message || String(e);
    } finally {
      busy.value = false;
    }
  });

  return (
    <div
      style="position:fixed;inset:0;background:rgba(15,23,42,0.55);backdrop-filter:blur(2px);display:flex;align-items:center;justify-content:center;z-index:2100;padding:1rem;"
      onClick$={(e) => {
        if (e.target === e.currentTarget) props.onClose$();
      }}
    >
      <div style="width:100%;max-width:620px;background:var(--surface-2);border:1px solid var(--border);border-radius:1rem;padding:1.25rem;display:flex;flex-direction:column;gap:1rem;box-shadow:0 24px 64px rgba(0,0,0,0.45);">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <div style="display:flex;align-items:center;gap:0.45rem;font-weight:700;font-size:1rem;color:var(--text-primary);">
            <LuShare2 style="width:17px;height:17px;color:var(--accent,#6366f1);" />
            Post to {activeAccount?.platform ? activeAccount.platform : "LinkedIn / Social"}
          </div>
          <button
            type="button"
            style="background:transparent;border:none;color:var(--text-secondary);cursor:pointer;padding:4px;"
            onClick$={props.onClose$}
          >
            <LuX style="width:16px;height:16px;" />
          </button>
        </div>

        <div style="display:grid;grid-template-columns:200px 1fr;gap:1rem;align-items:start;">
          <div style="border:1px solid var(--border);border-radius:0.75rem;overflow:hidden;background:linear-gradient(155deg,#0b1957 0%,#1035ac 100%);color:#fff;padding:1rem;aspect-ratio:4/5;display:flex;flex-direction:column;justify-content:space-between;">
            <span style="font-size:0.68rem;font-weight:600;padding:0.2rem 0.5rem;border-radius:999px;background:rgba(0,0,0,0.35);align-self:flex-start;">
              {props.artifact.name} · {props.slideCount} slides
            </span>
            <div style="font-size:1.05rem;font-weight:800;line-height:1.15;">
              {props.artifact.name}
            </div>
            <div style="font-size:0.7rem;opacity:0.8;">
              Ready to attach PDF/link in Social
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:0.7rem;">
            {accounts.value.length > 0 ? (
              <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;padding:0.45rem 0.65rem;border-radius:0.55rem;border:1px solid var(--border);background:var(--surface-1);">
                <div style="display:flex;align-items:center;gap:0.45rem;min-width:0;">
                  <span style="width:8px;height:8px;border-radius:999px;background:#10b981;flex-shrink:0;" />
                  <select
                    value={selectedAccountId.value}
                    onChange$={(e) => {
                      selectedAccountId.value = (e.target as HTMLSelectElement).value;
                    }}
                    style="background:transparent;border:none;color:var(--text-primary);font-size:0.8rem;font-weight:600;outline:none;"
                  >
                    {accounts.value.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {`${acc.account_name || acc.username || acc.platform} (${acc.platform})`}
                      </option>
                    ))}
                  </select>
                </div>
                <span style="font-size:0.68rem;color:#10b981;font-weight:600;">Connected</span>
              </div>
            ) : (
              <div style="font-size:0.74rem;padding:0.5rem 0.65rem;border-radius:0.55rem;border:1px dashed var(--border);color:var(--text-secondary);">
                No social account connected yet — will save as a draft post in Social.
              </div>
            )}

            <div>
              <div style="font-size:0.72rem;font-weight:600;color:var(--text-secondary);margin-bottom:0.25rem;">
                Caption
              </div>
              <textarea
                rows={4}
                value={caption.value}
                onInput$={(e) => {
                  caption.value = (e.target as HTMLTextAreaElement).value;
                }}
                style="width:100%;box-sizing:border-box;padding:0.55rem 0.65rem;border-radius:0.55rem;border:1px solid var(--border);background:var(--surface-1);color:var(--text-primary);font-size:0.8rem;font-family:inherit;resize:vertical;outline:none;"
              />
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.4rem;background:var(--surface-1);padding:0.25rem;border-radius:0.55rem;border:1px solid var(--border);">
              <button
                type="button"
                style={`height:2rem;border-radius:0.4rem;border:none;cursor:pointer;font-size:0.78rem;font-weight:600;display:inline-flex;align-items:center;justify-content:center;gap:0.35rem;background:${postTiming.value === "now" ? "var(--surface-2)" : "transparent"};color:var(--text-primary);`}
                onClick$={() => {
                  postTiming.value = "now";
                }}
              >
                <LuSend style="width:13px;height:13px;" /> Now
              </button>
              <button
                type="button"
                style={`height:2rem;border-radius:0.4rem;border:none;cursor:pointer;font-size:0.78rem;font-weight:600;display:inline-flex;align-items:center;justify-content:center;gap:0.35rem;background:${postTiming.value === "later" ? "var(--surface-2)" : "transparent"};color:var(--text-primary);`}
                onClick$={() => {
                  postTiming.value = "later";
                }}
              >
                <LuCalendar style="width:13px;height:13px;" /> Later
              </button>
            </div>

            {postTiming.value === "later" && (
              <div style="display:flex;flex-wrap:wrap;gap:0.35rem;">
                {presets.map((p) => {
                  const active = Math.abs(scheduledTs.value - p.ts) < 120;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      style={`padding:0.3rem 0.6rem;border-radius:999px;font-size:0.72rem;font-weight:600;cursor:pointer;border:1px solid ${active ? "var(--accent,#6366f1)" : "var(--border)"};background:${active ? "rgba(99,102,241,0.14)" : "var(--surface-1)"};color:var(--text-primary);`}
                      onClick$={() => {
                        scheduledTs.value = p.ts;
                      }}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {errorMsg.value && (
          <div style="font-size:0.76rem;color:#ef4444;">{errorMsg.value}</div>
        )}
        {statusMsg.value && (
          <div style="font-size:0.78rem;color:#10b981;display:inline-flex;align-items:center;gap:0.35rem;font-weight:600;">
            <LuCheckCircle2 style="width:14px;height:14px;" /> {statusMsg.value}
          </div>
        )}

        <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
          <button
            type="button"
            style="height:2.1rem;padding:0 0.85rem;border-radius:0.5rem;border:1px solid var(--border);background:var(--surface-1);color:var(--text-primary);font-size:0.78rem;font-weight:600;cursor:pointer;"
            onClick$={props.onClose$}
          >
            Close
          </button>
          <button
            type="button"
            disabled={busy.value || !caption.value.trim()}
            style="height:2.1rem;padding:0 1rem;border-radius:0.5rem;border:none;background:#111827;color:#fff;font-size:0.78rem;font-weight:600;cursor:pointer;"
            onClick$={handleSubmit}
          >
            {busy.value ? "Saving…" : postTiming.value === "now" ? "Post Now" : "Schedule"}
          </button>
        </div>
      </div>
    </div>
  );
});
