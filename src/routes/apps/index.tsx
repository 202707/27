// src/routes/apps/index.tsx
//
// Apps page — lists all available BusinessKit apps.
//
// What this file does:
//   Renders two sections:
//     1. "Business Tools" — 4 installable apps (Shop, Tax, Accounts, Payroll).
//        Each card shows "Install" until the app is provisioned, then "Open".
//        Clicking Install calls invoke("install_app") → provisions schema → flips button.
//     2. All existing marketing/SaaS apps — always-open, no install step.
//
// Install state flow:
//   mount → get_installed_apps() → installedApps signal
//   click Install → installingApp = app_id → install_app() → update installedApps
//
// IPC commands used: get_installed_apps, install_app

import { component$, useSignal, useStylesScoped$, $, type QRL, useComputed$ } from "@builder.io/qwik";
import { useNavigate } from "@builder.io/qwik-city";
import type { DocumentHead } from "@builder.io/qwik-city";
import type { AppsDashboardCardIconId } from "~/components/AppsDashboardCard";
import { AppsDashboardCard } from "~/components/AppsDashboardCard";
import { designSystem } from "~/lib/design-system";
import { useAppContext } from "~/lib/app-context";
import { invoke } from "@tauri-apps/api/core";

// ── Installable apps (App Store) ──────────────────────────────────────────────
// Each entry maps to a Rust app_id and provisions its own schema slice on install.

const INSTALLABLE_APPS: ReadonlyArray<{
  id: string;
  name: string;
  description: string;
  iconId: AppsDashboardCardIconId;
  href: string;
  color: string;
  category: string;
  tagline: string;
}> = [
    {
      id: "shop",
      name: "Shop",
      description: "POS, billing, products & inventory",
      tagline: "Sell anything. Print bills. Track stock.",
      iconId: "shop",
      href: "/dashboard/shop",
      color: "#F97316",
      category: "Business & POS",
    },
    {
      id: "tax",
      name: "Tax",
      description: "GST/VAT, e-invoices, TDS & returns",
      tagline: "Indian GST, e-invoice & TDS filing.",
      iconId: "tax",
      href: "/dashboard/tax",
      color: "#14B8A6",
      category: "Business & POS",
    },
    {
      id: "accounts",
      name: "Accounts",
      description: "Double-entry books, bank & expenses",
      tagline: "P&L, bank reconciliation & journals.",
      iconId: "accounts",
      href: "/dashboard/accounts",
      color: "#6366F1",
      category: "Business & POS",
    },
    {
      id: "payroll",
      name: "Payroll",
      description: "Employees, attendance & payslips",
      tagline: "Monthly payroll runs & payslip PDFs.",
      iconId: "payroll",
      href: "/dashboard/payroll",
      color: "#EC4899",
      category: "Business & POS",
    },
    {
      id: "social",
      name: "Social",
      description: "Manage all your social media",
      tagline: "Post, schedule & analyze social.",
      iconId: "social",
      href: "/dashboard/social",
      color: "#8B5CF6",
      category: "Marketing",
    },
    {
      id: "community",
      name: "Community",
      description: "Build a community around your brand",
      tagline: "Host discussions, events & members.",
      iconId: "community",
      href: "/dashboard/community",
      color: "#EC4899",
      category: "Community",
    },
    {
      id: "gsc",
      name: "GSC",
      description: "Google Search Console analytics",
      tagline: "Track SEO performance.",
      iconId: "website",
      href: "/dashboard/gsc",
      color: "#10B981",
      category: "Marketing",
    },
    {
      id: "feedback",
      name: "Feedback",
      description: "Collect user feedback & votes",
      tagline: "Feature requests & bug reports.",
      iconId: "form",
      href: "/dashboard/feedback",
      color: "#F59E0B",
      category: "CRM & Tools",
    },
    {
      id: "review",
      name: "Testimonials",
      description: "Collect and showcase reviews",
      tagline: "Gather customer reviews.",
      iconId: "testimonials",
      href: "/dashboard/testimonials",
      color: "#F43F5E",
      category: "CRM & Tools",
    },
    {
      id: "affiliate",
      name: "Affiliate",
      description: "Manage affiliate programs",
      tagline: "Track referrals & payouts.",
      iconId: "link-in-bio",
      href: "/dashboard/affiliate",
      color: "#A855F7",
      category: "Marketing",
    },
    {
      id: "forms",
      name: "Form",
      description: "Create beautiful forms and surveys",
      tagline: "Build forms & surveys.",
      iconId: "form",
      href: "/dashboard/forms",
      color: "#F97316",
      category: "CRM & Tools",
    },
    {
      id: "jobs",
      name: "Jobs",
      description: "Post job listings and hire talent",
      tagline: "Manage job postings.",
      iconId: "jobs",
      href: "/dashboard/jobs",
      color: "#8B5CF6",
      category: "CRM & Tools",
    },
  ];

// ── Always-open SaaS apps (no install needed) ─────────────────────────────────

const SAAS_APPS: ReadonlyArray<{
  name: string;
  description: string;
  iconId: AppsDashboardCardIconId;
  href: string;
  color: string;
  status: "live" | "coming";
  liveCaption?: string;
  category: string;
}> = [
    { category: "Marketing", name: "Link in Bio", description: "Your personal landing page", iconId: "link-in-bio", href: "/dashboard/c/links/", color: "#3B82F6", status: "live", liveCaption: "Manage your links" },
    { category: "Marketing", name: "Website", description: "Publish your website in minutes", iconId: "website", href: "/dashboard/pages/", color: "#0EA5E9", status: "live", liveCaption: "Edit your site" },
    { category: "Marketing", name: "CRM", description: "Manage your customers and deals", iconId: "crm", href: "/dashboard/crm/", color: "#14B8A6", status: "live", liveCaption: "Open CRM" },
    { category: "Marketing", name: "Ads", description: "Manage ad campaigns", iconId: "sponsorships", href: "/dashboard/ads/", color: "#3B82F6", status: "coming" },

    { category: "Content / Blog", name: "Blog", description: "Write posts and grow your audience", iconId: "blog", href: "/dashboard/content/blog/", color: "#22C55E", status: "live", liveCaption: "Write a post" },
    { category: "Content / Blog", name: "Newsletter", description: "Send updates to your subscribers", iconId: "newsletter", href: "/dashboard/content/n/", color: "#F43F5E", status: "live", liveCaption: "Open workspace" },
    { category: "Content / Blog", name: "Notes", description: "Write and organize personal notes", iconId: "notes", href: "/dashboard/content/notes/", color: "#EAB308", status: "live", liveCaption: "Open workspace" },
    { category: "Content / Blog", name: "Docs", description: "Build public documentation", iconId: "docs", href: "/dashboard/content/docs/", color: "#6366F1", status: "live", liveCaption: "Open workspace" },

    { category: "Tools", name: "Directory", description: "Build a directory with listings", iconId: "directory", href: "/dashboard/content/", color: "#A855F7", status: "live", liveCaption: "Open directory" },
    { category: "Tools", name: "Chat Agent", description: "AI-powered customer support", iconId: "chat-agent", href: "/dashboard/chat/", color: "#06B6D4", status: "live", liveCaption: "Open inbox" },
    { category: "Tools", name: "Agents", description: "Custom AI agents & automations", iconId: "chat-agent", href: "/dashboard/agents/", color: "#06B6D4", status: "coming" },

    { category: "Store (Digital)", name: "Downloads", description: "Sell eBooks, PDFs, templates, and more", iconId: "digital-download", href: "/dashboard/store/digital-download/", color: "#F59E0B", status: "live", liveCaption: "Open workspace" },
    { category: "Store (Digital)", name: "Courses", description: "Publish multi-lesson learning paths", iconId: "store-courses", href: "/dashboard/store/courses/", color: "#6366F1", status: "live", liveCaption: "Open workspace" },
    { category: "Store (Digital)", name: "1:1 meetings", description: "Offer paid consultation calls", iconId: "meetings", href: "/dashboard/store/meeting/", color: "#EF4444", status: "live", liveCaption: "Open workspace" },
    { category: "Store (Digital)", name: "Live webinars", description: "Host one-off live events", iconId: "webinars", href: "/dashboard/store/webinar/", color: "#0EA5E9", status: "live", liveCaption: "Open workspace" },
    { category: "Store (Digital)", name: "Services", description: "Offer custom services and packages", iconId: "services", href: "/dashboard/store/service/", color: "#22C55E", status: "live", liveCaption: "Open workspace" },
    { category: "Store (Digital)", name: "Sponsorships", description: "Sell sponsored posts and shoutouts", iconId: "sponsorships", href: "/dashboard/store/sponsorship/", color: "#A855F7", status: "live", liveCaption: "Open workspace" },
    { category: "Store (Digital)", name: "Events", description: "Sell tickets and manage capacity", iconId: "events", href: "/dashboard/store/event/", color: "#F97316", status: "live", liveCaption: "Open workspace" },
  ];

const SAAS_CATEGORIES = ["Marketing", "Content / Blog", "Community", "Store (Digital)", "Tools"];
const LIVE_LABELS = ["LIVE NOW", "TRY NOW", "NEW EVENT"] as const;

const PAGE_STYLE = `
  .apps-grid {
    display: grid;
    grid-template-columns: repeat(1, minmax(0, 1fr));
    gap: 1rem;
    justify-items: center;
  }

  @media (min-width: 640px) {
    .apps-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (min-width: 1024px) {
    .apps-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }

  .section-title {
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--text-secondary);
    margin-bottom: 1rem;
  }

  .install-section {
    margin-bottom: 3rem;
  }

  .category-box {
    position: relative;
    border: 1px solid var(--border);
    border-radius: ${designSystem.borderRadius["2xl"]};
    background: transparent;
    margin-bottom: 3rem;
    padding: 2rem 1rem 1rem 1rem;
  }

  .category-badge {
    position: absolute;
    left: 1.5rem;
    top: 0;
    transform: translateY(-50%);
    background: var(--surface-2);
    color: var(--text-primary);
    padding: 0.25rem 0.75rem;
    border-radius: ${designSystem.borderRadius.pill};
    border: 1px solid var(--border);
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    display: flex;
    align-items: center;
    outline: 4px solid var(--surface-1);
    box-shadow: 0 1px 2px rgba(0,0,0,0.05);
  }

  @media (max-width: 768px) {
    .category-box {
      padding: 1.5rem 0.5rem 0.5rem 0.5rem;
    }
    .apps-grid {
      gap: 0.5rem;
    }
  }

  @media (min-width: 768px) {
    .category-badge {
      left: 2rem;
    }
  }
`;

export default component$(() => {
  useStylesScoped$(PAGE_STYLE);
  const ctx = useAppContext();
  const viewMode = ctx.viewMode.value;
  const nav = useNavigate();

  // ── Installed apps state ──────────────────────────────────────────────────
  const installingApp = useSignal<string | null>(null);
  const installedAppsList = useComputed$(() => ctx.installedApps.value || []);

  // ── Install handler factory ───────────────────────────────────────────────
  const makeInstallHandler = (appId: string, href: string): QRL<() => void> =>
    $(async () => {
      if (installingApp.value) return; // already installing something
      installingApp.value = appId;
      try {
        const updated = await invoke<string[]>("install_app", { appId });
        ctx.installedApps.value = updated;
        // Navigate to the app after install
        nav(href);
      } catch (e) {
        console.error("[apps] install_app failed:", e);
      } finally {
        installingApp.value = null;
      }
    });

  const activeProfile = ctx.profiles.value.find(p => p.id === ctx.activeProfileId.value);
  const profileAllocatedPlan = activeProfile?.allocated_plan || "FREE";

  const effectivePlan = (!ctx.license.value || !["active", "grace"].includes(ctx.license.value.status))
    ? "FREE"
    : profileAllocatedPlan;

  return (
    <>
      {/* ── Business & POS — Installable apps ─────────────────────────────── */}
      <div class="install-section">
        <div class="section-title">Business &amp; POS</div>
        <div class="apps-grid">
          {INSTALLABLE_APPS.map((app) => {
            const isInstalled = installedAppsList.value.includes(app.id);
            const isInstalling = installingApp.value === app.id;
            const showUpgrade = effectivePlan.toUpperCase() === "FREE";
            return (
              <AppsDashboardCard
                key={app.id}
                href={showUpgrade ? "/dashboard/settings?tab=plan" : app.href}
                backgroundImageUrl=""
                label={showUpgrade ? "PREMIUM" : (isInstalled ? "INSTALLED" : "INSTALL")}
                title={app.name}
                subtitle={app.description}
                appName={app.name}
                appDescription={showUpgrade ? "Upgrade required" : (isInstalled ? "Tap to open" : app.tagline)}
                footerColor={app.color}
                iconId={app.iconId}
                ctaLabel={showUpgrade ? "Upgrade" : "Open"}
                installable={!showUpgrade}
                isInstalled={isInstalled && !showUpgrade}
                installing={isInstalling}
                upgradeRequired={showUpgrade}
                onInstall$={showUpgrade ? $(() => { nav("/dashboard/settings?tab=plan") }) : makeInstallHandler(app.id, app.href)}
                layout={viewMode === "grid" ? "grid" : "list"}
              />
            );
          })}
        </div>
      </div>

      {/* ── Shop & Storefront (Visible when Shop is installed and accessible) ─ */}
      {installedAppsList.value.includes("shop") && effectivePlan.toUpperCase() !== "FREE" && (
        <div class="install-section">
          <div class="section-title">Shop &amp; Storefront</div>
          <div class="apps-grid">
            <AppsDashboardCard
              key="restaurant"
              href="/dashboard/shop/restaurant/"
              backgroundImageUrl=""
              label="ACTIVE"
              title="Restaurant & Café"
              subtitle="Tables, KOT tickets & kitchen display"
              appName="Restaurant"
              appDescription="Open Restaurant workspace"
              footerColor="#F97316"
              iconId="shop"
              ctaLabel="Open"
              isInstalled={true}
              layout={viewMode === "grid" ? "grid" : "list"}
            />
            <AppsDashboardCard
              key="products"
              href="/dashboard/shop/products/"
              backgroundImageUrl=""
              label="ACTIVE"
              title="Products & Inventory"
              subtitle="Stock ledger & reorder rules"
              appName="Products"
              appDescription="Open Products workspace"
              footerColor="#F97316"
              iconId="shop"
              ctaLabel="Open"
              isInstalled={true}
              layout={viewMode === "grid" ? "grid" : "list"}
            />
            <AppsDashboardCard
              key="billing"
              href="/dashboard/shop/billing/"
              backgroundImageUrl=""
              label="ACTIVE"
              title="Billing & POS"
              subtitle="Point of Sale & thermal bills"
              appName="Billing"
              appDescription="Open Billing workspace"
              footerColor="#F97316"
              iconId="shop"
              ctaLabel="Open"
              isInstalled={true}
              layout={viewMode === "grid" ? "grid" : "list"}
            />
          </div>
        </div>
      )}

      {/* ── SaaS apps — Always-open ────────────────────────────────────────── */}
      {viewMode === "grid" ? (
        <section class="apps-grid">
          {SAAS_APPS.map((app, index) => {
            const isLive = app.status === "live";
            const liveLabel = LIVE_LABELS[index % LIVE_LABELS.length];
            return (
              <AppsDashboardCard
                key={app.name}
                href={app.href}
                disabled={!isLive}
                backgroundImageUrl="https://cdn.prod.website-files.com/5b964cdb39ac8923aa9f2207/697a6a8b867df1eb08ad63fb_app-bg-1.avif"
                label={isLive ? liveLabel : "COMING SOON"}
                title={app.name}
                subtitle={app.description}
                appName={app.name}
                appDescription={isLive ? (app.liveCaption ?? "Open") : "Coming soon"}
                footerColor={app.color}
                iconId={app.iconId}
                ctaLabel={isLive ? "Open" : "Soon"}
                layout="grid"
              />
            );
          })}
        </section>
      ) : (
        <div>
          {SAAS_CATEGORIES.map((category) => {
            const categoryApps = SAAS_APPS.filter((a) => a.category === category);
            if (categoryApps.length === 0) return null;
            return (
              <div key={category} class="category-box">
                <div class="category-badge">{category}</div>
                <div class="apps-grid">
                  {categoryApps.map((app, index) => {
                    const isLive = app.status === "live";
                    const liveLabel = LIVE_LABELS[index % LIVE_LABELS.length];
                    return (
                      <AppsDashboardCard
                        key={app.name}
                        href={app.href}
                        disabled={!isLive}
                        backgroundImageUrl=""
                        label={isLive ? liveLabel : "COMING SOON"}
                        title={app.name}
                        subtitle={app.description}
                        appName={app.name}
                        appDescription={isLive ? (app.liveCaption ?? "Open") : "Coming soon"}
                        footerColor={app.color}
                        iconId={app.iconId}
                        ctaLabel={isLive ? "Open" : "Soon"}
                        layout="list"
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
});

export const head: DocumentHead = {
  title: "Apps — BusinessKit",
};
