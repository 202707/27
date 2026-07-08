/* eslint-disable @typescript-eslint/no-unused-vars */
// src/routes/dashboard/index.tsx
//
// WHAT:  Dashboard home — org overview, quick stats, deploy status.
// HOW:   Reads from AppContext (org, profiles, license already loaded in layout).
//        Fetches analytics + deployment status via invoke() in useVisibleTask$.
//
// FLOW:
//   Mounts → reads ctx.org + ctx.license → shows org card
//           → invoke(get_profile_analytics) → stats grid
//           → invoke(check_for_updates) → deploy status card

import { component$, useSignal, useVisibleTask$ } from "@builder.io/qwik";
import { Link } from "@builder.io/qwik-city";
import type { DocumentHead } from "@builder.io/qwik-city";
import {
  LuLink,
  LuShoppingBag,
  LuUsers,
  LuMail,
  LuRocket,
  LuTrendingUp,
  LuArrowRight,
  LuCheck,
  LuAlertCircle,
} from "@qwikest/icons/lucide";
import { useAppContext } from "~/lib/app-context";
import { getProfileAnalytics, checkForUpdates } from "~/lib/ipc";
import type { ProfileAnalytics, UpdateInfo } from "~/lib/types";

export default component$(() => {
  const ctx = useAppContext();

  const analytics = useSignal<ProfileAnalytics | null>(null);
  const updateInfo = useSignal<UpdateInfo | null>(null);
  const statsLoading = useSignal(true);
  const deployLoading = useSignal(true);

  // UpdateInfo type inline (matches ipc.ts return type)
  type UpdateInfo = { current: string; latest: string; update_available: boolean };
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const profileId = track(() => ctx.activeProfileId.value);
    if (!profileId) return; // wait for layout boot to set profile

    // Analytics
    try {
      analytics.value = await getProfileAnalytics();
    } catch { /* show zeros */ }
    finally { statsLoading.value = false; }

    // Update check
    try {
      updateInfo.value = await checkForUpdates();
    } catch { /* ignore */ }
    finally { deployLoading.value = false; }
  });

  const org = ctx.org.value;
  const license = ctx.license.value;
  const profile = ctx.profiles.value.find(p => p.id === ctx.activeProfileId.value);
  // Profile uses 'title' field (matches DB column name)
  const profileTitle = profile?.title ?? "";
  const profileSlug = profile?.slug ?? "";
  const stats = analytics.value;

  const planColor = license?.plan === "business"
    ? "var(--accent)"
    : license?.plan === "pro"
      ? "var(--success)"
      : "var(--text-muted)";

  return (
    <div>
      {/* Welcome card */}
      <div class="card" style="margin-bottom:var(--space-lg);display:flex;align-items:center;gap:var(--space-lg)">
        <div style="flex:1;min-width:0">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
            <h1 style="font-size:1.25rem;font-weight:700;color:var(--text-primary);letter-spacing:-0.02em">
              {org?.name ?? "Your Workspace"}
            </h1>
            <span class="badge badge-accent" style={`background:${planColor}1a;color:${planColor}`}>
              {license?.plan ?? "starter"}
            </span>
          </div>
          {profile && (
            <p class="text-sm text-secondary">
            Active project: <strong style="color:var(--text-primary)">{profileTitle}</strong>
            <span style="margin-left:8px;color:var(--text-muted)">— businesskit.io/{profileSlug}</span>
          </p>
          )}
        </div>

        <div style="display:flex;gap:8px">
          <Link href="/dashboard/deploy" class="btn btn-primary">
            <LuRocket style="width:14px;height:14px" />
            Deploy
          </Link>
          <Link href="/dashboard/settings/profile" class="btn btn-secondary">
            Edit profile
          </Link>
        </div>
      </div>

      {/* Stats grid */}
      {statsLoading.value ? (
        <div class="stats-grid" style="margin-bottom:var(--space-lg)">
          {[0,1,2,3].map(i => (
            <div key={i} class="stat-card">
              <div class="skeleton" style="height:14px;width:80px;margin-bottom:12px" />
              <div class="skeleton" style="height:32px;width:60px" />
            </div>
          ))}
        </div>
      ) : (
        <div class="stats-grid" style="margin-bottom:var(--space-lg)">
          <StatCard
            icon={LuTrendingUp}
            label="Total visits"
            value={fmt(stats?.total_visits)}
            color="var(--accent)"
          />
          <StatCard
            icon={LuLink}
            label="Link clicks"
            value={fmt(stats?.total_link_clicks)}
            color="var(--success)"
          />
          <StatCard
            icon={LuShoppingBag}
            label="Revenue"
            value={fmtCents(stats?.total_revenue)}
            color="var(--warning)"
          />
          <StatCard
            icon={LuUsers}
            label="Unique visitors"
            value={fmt(stats?.unique_visits)}
            color="var(--accent)"
          />
        </div>
      )}

      {/* Bottom grid */}
      <div style="display:grid;grid-template-columns:1fr 320px;gap:var(--space-md)">
        {/* Quick links */}
        <div class="card">
          <div class="page-header" style="margin-bottom:var(--space-md)">
            <h2 style="font-size:1rem;font-weight:600;color:var(--text-primary)">Quick actions</h2>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:var(--space-sm)">
            {[
              { href: "/dashboard/crm", icon: LuUsers, label: "Add contact" },
              { href: "/dashboard/content", icon: LuMail, label: "Write post" },
              { href: "/dashboard/social", icon: LuTrendingUp, label: "Schedule social" },
              { href: "/dashboard/store", icon: LuShoppingBag, label: "Add product" },
              { href: "/dashboard/newsletter", icon: LuMail, label: "Subscribers" },
              { href: "/dashboard/analytics", icon: LuTrendingUp, label: "Analytics" },
            ].map(({ href, icon: Icon, label }) => (
              <Link key={href} href={href} style="display:flex;flex-direction:column;align-items:center;gap:8px;padding:16px 12px;border-radius:var(--radius-sm);background:var(--surface-3);border:1px solid var(--border);text-decoration:none;transition:all var(--transition-fast)" class="quick-action">
                <Icon style="width:20px;height:20px;color:var(--accent)" />
                <span style="font-size:0.75rem;font-weight:500;color:var(--text-secondary);text-align:center">{label}</span>
              </Link>
            ))}
          </div>
        </div>

        {/* Deploy status */}
        <div class="card">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:var(--space-md)">
            <LuRocket style="width:16px;height:16px;color:var(--accent)" />
            <h2 style="font-size:1rem;font-weight:600;color:var(--text-primary)">Deploy status</h2>
          </div>

          {deployLoading.value ? (
            <div style="display:flex;flex-direction:column;gap:8px">
              <div class="skeleton" style="height:14px;width:100%" />
              <div class="skeleton" style="height:14px;width:70%" />
            </div>
          ) : updateInfo.value ? (
            <>
              <div style="display:flex;justify-content:space-between;margin-bottom:8px">
                <span class="text-sm text-secondary">Current</span>
                <span class="text-sm font-medium">{updateInfo.value.current || "Not deployed"}</span>
              </div>
              <div style="display:flex;justify-content:space-between;margin-bottom:16px">
                <span class="text-sm text-secondary">Latest</span>
                <span class="text-sm font-medium">{updateInfo.value.latest}</span>
              </div>

              {updateInfo.value.update_available ? (
                <Link href="/dashboard/deploy" class="btn btn-primary w-full">
                  <LuArrowRight style="width:14px;height:14px" />
                  Update available — Deploy now
                </Link>
              ) : (
                <div style="display:flex;align-items:center;gap:6px;color:var(--success);font-size:0.875rem;font-weight:500">
                  <LuCheck style="width:16px;height:16px" />
                  Up to date
                </div>
              )}
            </>
          ) : (
            <div style="display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center;padding:16px 0">
              <LuAlertCircle style="width:24px;height:24px;color:var(--text-muted)" />
              <p class="text-sm text-secondary">Connect Cloudflare to deploy</p>
              <Link href="/dashboard/deploy" class="btn btn-primary btn-sm">
                Set up deploy
              </Link>
            </div>
          )}

          <Link href="/dashboard/analytics" style="display:flex;align-items:center;gap:4px;font-size:0.8125rem;color:var(--accent);text-decoration:none;margin-top:16px;padding-top:16px;border-top:1px solid var(--border)">
            View analytics <LuArrowRight style="width:12px;height:12px" />
          </Link>
        </div>
      </div>
    </div>
  );
});

// ── Helpers ───────────────────────────────────────────────────────────────────

const fmt = (n?: number | null) =>
  n == null ? "—" : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);

const fmtCents = (n?: number | null) =>
  n == null ? "—" : `$${(n / 100).toFixed(0)}`;

interface StatCardProps {
  icon: any;
  label: string;
  value: string;
  color: string;
}

const StatCard = component$<StatCardProps>(({ icon: Icon, label, value, color }) => (
  <div class="stat-card">
    <div style="display:flex;align-items:center;gap:6px;margin-bottom:10px">
      <Icon style={`width:14px;height:14px;color:${color}`} />
      <span class="stat-label" style="margin:0">{label}</span>
    </div>
    <div class="stat-value">{value}</div>
  </div>
));

export const head: DocumentHead = {
  title: "Dashboard — BusinessKit",
};
