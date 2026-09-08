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

import { component$, useSignal, useVisibleTask$, useStylesScoped$ } from "@builder.io/qwik";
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
import type { ProfileAnalytics } from "~/lib/types";
import { AppsDashboardCard } from "~/components/AppsDashboardCard";

export default component$(() => {
  useStylesScoped$(`
    .welcome-card {
      margin-bottom: var(--space-lg);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-lg);
    }
    .welcome-card-buttons {
      display: flex;
      gap: 8px;
      align-items: center;
    }
    @media (max-width: 768px) {
      .welcome-card {
        flex-direction: column;
        align-items: stretch;
        gap: 1rem;
      }
      .welcome-card-buttons {
        width: 100%;
        margin-top: 0.25rem;
      }
      .welcome-card-buttons .btn {
        flex: 1;
        justify-content: center;
      }
    }
  `);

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
      <div class="card welcome-card">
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

        <div class="welcome-card-buttons">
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

      {/* Apps Grid — 8 cards: installed installable apps first, filled by default/free SaaS apps */}
      {(() => {
        const installedAppsList = ctx.installedApps.value || [];
        const activeProfile = ctx.profiles.value.find(p => p.id === ctx.activeProfileId.value);
        const profileAllocatedPlan = (activeProfile?.allocated_plan || "").trim().toUpperCase();
        const licStatus = (ctx.license.value?.status || "").toLowerCase();
        const isLicActive = licStatus === "active" || licStatus === "grace" || licStatus === "trial";
        const globalPlan = (ctx.license.value?.plan || "").trim().toUpperCase();

        const isPro = (profileAllocatedPlan !== "" && profileAllocatedPlan !== "FREE") ||
                      (isLicActive && globalPlan !== "" && globalPlan !== "FREE");
        const effectivePlan = isPro
          ? (profileAllocatedPlan !== "" && profileAllocatedPlan !== "FREE" ? profileAllocatedPlan : globalPlan)
          : "FREE";
        const showUpgrade = !isPro;

        // Map of installable apps definitions
        const installableAppsMap: Record<string, {
          id: string; name: string; description: string; tagline: string;
          iconId: any; href: string; color: string;
        }> = {
          shop: { id: "shop", name: "Shop", description: "POS, billing, products & inventory", tagline: "Sell anything. Print bills. Track stock.", iconId: "shop", href: "/dashboard/shop", color: "#F97316" },
          tax: { id: "tax", name: "Tax", description: "GST/VAT, e-invoices, TDS & returns", tagline: "Indian GST, e-invoice & TDS filing.", iconId: "tax", href: "/dashboard/tax", color: "#14B8A6" },
          accounts: { id: "accounts", name: "Accounts", description: "Double-entry books, bank & expenses", tagline: "P&L, bank reconciliation & journals.", iconId: "accounts", href: "/dashboard/accounts", color: "#6366F1" },
          payroll: { id: "payroll", name: "Payroll", description: "Employees, attendance & payslips", tagline: "Monthly payroll runs & payslip PDFs.", iconId: "payroll", href: "/dashboard/payroll", color: "#EC4899" },
          chat: { id: "chat", name: "Chat Agent", description: "AI live chat & voice call support", tagline: "AI customer support & call logs.", iconId: "chat-agent", href: "/dashboard/chat/", color: "#06B6D4" },
          "chat-agent": { id: "chat-agent", name: "Chat Agent", description: "AI live chat & voice call support", tagline: "AI customer support & call logs.", iconId: "chat-agent", href: "/dashboard/chat/", color: "#06B6D4" },
          agents: { id: "agents", name: "Agents", description: "Custom AI agents & automations", tagline: "Build custom autonomous AI agents.", iconId: "chat-agent", href: "/dashboard/agents/", color: "#06B6D4" },
          social: { id: "social", name: "Social", description: "Manage all your social media", tagline: "Post, schedule & analyze social.", iconId: "social", href: "/dashboard/social", color: "#8B5CF6" },
          community: { id: "community", name: "Community", description: "Build a community around your brand", tagline: "Host discussions, events & members.", iconId: "community", href: "/dashboard/community", color: "#EC4899" },
          gsc: { id: "gsc", name: "GSC", description: "Google Search Console analytics", tagline: "Track SEO performance.", iconId: "website", href: "/dashboard/gsc", color: "#10B981" },
          feedback: { id: "feedback", name: "Feedback", description: "Collect user feedback & votes", tagline: "Feature requests & bug reports.", iconId: "form", href: "/dashboard/feedback", color: "#F59E0B" },
          review: { id: "review", name: "Testimonials", description: "Collect and showcase reviews", tagline: "Gather customer reviews.", iconId: "testimonials", href: "/dashboard/testimonials", color: "#F43F5E" },
          affiliate: { id: "affiliate", name: "Affiliate", description: "Manage affiliate programs", tagline: "Track referrals & payouts.", iconId: "link-in-bio", href: "/dashboard/affiliate", color: "#A855F7" },
          forms: { id: "forms", name: "Form", description: "Create beautiful forms and surveys", tagline: "Build forms & surveys.", iconId: "form", href: "/dashboard/forms", color: "#F97316" },
          jobs: { id: "jobs", name: "Jobs", description: "Post job listings and hire talent", tagline: "Manage job postings.", iconId: "jobs", href: "/dashboard/jobs", color: "#8B5CF6" },
        };

        // Free / Default always-open SaaS apps list
        const defaultSaasApps: Array<{
          id: string; name: string; description: string; tagline: string;
          iconId: any; href: string; color: string;
        }> = [
          { id: "crm", name: "CRM", description: "Manage your customers and deals", tagline: "Manage Your Leads", iconId: "crm", href: "/dashboard/crm/", color: "#14B8A6" },
          { id: "newsletter", name: "Newsletter", description: "Send updates to subscribers", tagline: "Open workspace", iconId: "newsletter", href: "/dashboard/content/n/", color: "#F43F5E" },
          { id: "blog", name: "Blog", description: "Write posts and grow your audience", tagline: "Write a post", iconId: "blog", href: "/dashboard/content/blog/", color: "#22C55E" },
          { id: "downloads", name: "Downloads", description: "Sell eBooks, PDFs & templates", tagline: "Open workspace", iconId: "digital-download", href: "/dashboard/store/digital-download/", color: "#F59E0B" },
          { id: "docs", name: "Docs", description: "Build public documentation", tagline: "Open workspace", iconId: "docs", href: "/dashboard/content/docs/", color: "#6366F1" },
          { id: "links", name: "Link in Bio", description: "Your personal landing page", tagline: "Manage your links", iconId: "link-in-bio", href: "/dashboard/c/links/", color: "#3B82F6" },
          { id: "website", name: "Website", description: "Publish your website in minutes", tagline: "Edit your site", iconId: "website", href: "/dashboard/pages/", color: "#0EA5E9" },
          { id: "notes", name: "Notes", description: "Write and organize personal notes", tagline: "Open workspace", iconId: "notes", href: "/dashboard/content/notes/", color: "#EAB308" },
        ];

        // 1. Gather installed installable cards
        const installedCards = installedAppsList
          .map(appId => installableAppsMap[appId])
          .filter((item): item is NonNullable<typeof item> => Boolean(item));

        // 2. Fill remaining slots up to 8 with default SaaS apps (filtering out any duplicates by href/id)
        const installedHrefs = new Set(installedCards.map(c => c.href));
        const fillCards = defaultSaasApps.filter(app => !installedHrefs.has(app.href));

        const displayCards = [...installedCards, ...fillCards].slice(0, 8);

        return (
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 1rem; margin-bottom: var(--space-xl);">
            {displayCards.map(app => (
              <AppsDashboardCard
                key={app.id}
                href={app.href}
                backgroundImageUrl=""
                label="OPEN"
                title={app.name}
                subtitle={app.description}
                appName={app.name}
                appDescription={app.tagline}
                footerColor={app.color}
                iconId={app.iconId}
                ctaLabel="Open"
                layout="list"
              />
            ))}
          </div>
        );
      })()}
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
