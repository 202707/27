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
import { AppsDashboardCard } from "~/components/AppsDashboardCard";

export default component$(() => {
  const ctx = useAppContext();

  const analytics = useSignal<ProfileAnalytics | null>(null);
  const updateInfo = useSignal<UpdateInfo | null>(null);
  const statsLoading = useSignal(true);
  const deployLoading = useSignal(true);
  const debugInfo = useSignal<string>("loading...");

  // UpdateInfo type inline (matches ipc.ts return type)
  type UpdateInfo = { current: string; latest: string; update_available: boolean };
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const profileId = track(() => ctx.activeProfileId.value);

    // Always fetch debug info so we can see state on iOS
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      debugInfo.value = await invoke<string>("get_app_debug");
    } catch (e) { debugInfo.value = `debug_err: ${e}`; }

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
      {/* DEBUG PANEL — shows Rust state — remove after iOS is fixed */}
      <div style="background:#1a1a2e;border:1px solid #ff6b6b;border-radius:8px;padding:12px;margin-bottom:16px;font-family:monospace;font-size:10px;color:#ff6b6b;word-break:break-all;white-space:pre-wrap;">
        <strong style="color:#ffd93d">🔍 iOS Debug (remove after fix)</strong>{"\n"}
        {debugInfo.value}{"\n"}
        profiles_in_ctx: {ctx.profiles.value.length} | org: {ctx.org.value?.name ?? "null"} | orgs: {ctx.organizations.value.length}
      </div>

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

      {/* Apps Grid */}
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 1rem; margin-bottom: var(--space-xl);">
        <AppsDashboardCard
          href="/dashboard/agents/"
          backgroundImageUrl=""
          label="LIVE NOW"
          title="AI"
          subtitle="AI-powered automation"
          appName="Agents"
          appDescription="Get done by Talking"
          footerColor="#06B6D4"
          iconId="agents"
          ctaLabel="Open"
          layout="list"
        />
        <AppsDashboardCard
          href="/dashboard/crm/"
          backgroundImageUrl=""
          label="LIVE NOW"
          title="CRM"
          subtitle="Manage your customers"
          appName="CRM"
          appDescription="Manage Your Leads"
          footerColor="#14B8A6"
          iconId="crm"
          ctaLabel="Open"
          layout="list"
        />
        <AppsDashboardCard
          href="/dashboard/live-agent/"
          backgroundImageUrl=""
          label="LIVE NOW"
          title="Live Agent"
          subtitle="Live chat support"
          appName="Live Agent"
          appDescription="Open live agent"
          footerColor="#3B82F6"
          iconId="chat-agent"
          ctaLabel="Open"
          layout="list"
        />
        <AppsDashboardCard
          href="/dashboard/newsletter/"
          backgroundImageUrl=""
          label="LIVE NOW"
          title="Newsletter"
          subtitle="Send updates to subscribers"
          appName="Newsletter"
          appDescription="Open workspace"
          footerColor="#F43F5E"
          iconId="newsletter"
          ctaLabel="Open"
          layout="list"
        />
        <AppsDashboardCard
          href="/dashboard/store/"
          backgroundImageUrl=""
          label="LIVE NOW"
          title="Store"
          subtitle="Sell products & services"
          appName="Store"
          appDescription="Open workspace"
          footerColor="#F59E0B"
          iconId="digital-download"
          ctaLabel="Open"
          layout="list"
        />
        <AppsDashboardCard
          href="/dashboard/content/"
          backgroundImageUrl=""
          label="LIVE NOW"
          title="Content"
          subtitle="Blog, guides, notes & more"
          appName="Content"
          appDescription="Open workspace"
          footerColor="#22C55E"
          iconId="blog"
          ctaLabel="Open"
          layout="list"
        />
        <AppsDashboardCard
          href="/dashboard/docs/"
          backgroundImageUrl=""
          label="LIVE NOW"
          title="Docs"
          subtitle="Build public documentation"
          appName="Docs"
          appDescription="Open workspace"
          footerColor="#6366F1"
          iconId="docs"
          ctaLabel="Open"
          layout="list"
        />
        <AppsDashboardCard
          href="/dashboard/c/links/"
          backgroundImageUrl=""
          label="LIVE NOW"
          title="Link in Bio"
          subtitle="Your personal landing page"
          appName="Link in Bio"
          appDescription="Manage your links"
          footerColor="#3B82F6"
          iconId="link-in-bio"
          ctaLabel="Open"
          layout="list"
        />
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
