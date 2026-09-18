// src/routes/apps/index.tsx
//
// Apps page — lists all available BusinessKit apps organized by category.
//
// What this file does:
//   Renders all BusinessKit apps grouped by category (Business & POS, Marketing,
//   Content / Blog, CRM & Tools, Community, Store).
//   Installable apps feature on-demand schema provisioning and subscription gating.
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
import { version } from "../../../package.json";

export interface AppItem {
  id?: string; // present if installable on-demand
  name: string;
  description: string;
  tagline?: string;
  iconId: AppsDashboardCardIconId;
  href: string;
  color: string;
  category: string;
  status?: "live" | "coming";
  liveCaption?: string;
}

const ALL_APPS: ReadonlyArray<AppItem> = [
  // ── Business & POS ──────────────────────────────────────────────────────────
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

  // ── Marketing ───────────────────────────────────────────────────────────────
  {
    category: "Marketing",
    name: "Link in Bio",
    description: "Your personal landing page",
    tagline: "Manage your links",
    iconId: "link-in-bio",
    href: "/dashboard/c/links/",
    color: "#3B82F6",
    status: "live",
    liveCaption: "Manage your links",
  },
  {
    category: "Marketing",
    name: "Website",
    description: "Publish your website in minutes",
    tagline: "Edit your site",
    iconId: "website",
    href: "/dashboard/pages/",
    color: "#0EA5E9",
    status: "live",
    liveCaption: "Edit your site",
  },
  {
    category: "Marketing",
    name: "CRM",
    description: "Manage your customers and deals",
    tagline: "Manage Your Leads",
    iconId: "crm",
    href: "/dashboard/crm/",
    color: "#14B8A6",
    status: "live",
    liveCaption: "Open CRM",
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
    category: "Marketing",
    name: "Ads",
    description: "Manage ad campaigns",
    iconId: "sponsorships",
    href: "/dashboard/ads/",
    color: "#3B82F6",
    status: "coming",
  },

  // ── Content / Blog ──────────────────────────────────────────────────────────
  {
    category: "Content / Blog",
    name: "Blog",
    description: "Write posts and grow your audience",
    iconId: "blog",
    href: "/dashboard/content/blog/",
    color: "#22C55E",
    status: "live",
    liveCaption: "Write a post",
  },
  {
    category: "Content / Blog",
    name: "Newsletter",
    description: "Send updates to your subscribers",
    iconId: "newsletter",
    href: "/dashboard/content/n/",
    color: "#F43F5E",
    status: "live",
    liveCaption: "Open workspace",
  },
  {
    category: "Content / Blog",
    name: "Notes",
    description: "Write and organize personal notes",
    iconId: "notes",
    href: "/dashboard/content/notes/",
    color: "#EAB308",
    status: "live",
    liveCaption: "Open workspace",
  },
  {
    category: "Content / Blog",
    name: "Docs",
    description: "Build public documentation",
    iconId: "docs",
    href: "/dashboard/content/docs/",
    color: "#6366F1",
    status: "live",
    liveCaption: "Open workspace",
  },

  // ── AI & Customer Engagement ───────────────────────────────────────────────
  {
    id: "chat-agent",
    name: "Chat Agent",
    description: "AI live chat & voice call support",
    tagline: "AI customer support & call logs.",
    iconId: "chat-agent",
    href: "/dashboard/chat",
    color: "#06B6D4",
    category: "AI & Customer Engagement",
  },
  {
    category: "AI & Customer Engagement",
    name: "Agents",
    description: "Custom AI agents & automations",
    tagline: "Build custom autonomous AI agents.",
    iconId: "agents",
    href: "/dashboard/agents",
    color: "#06B6D4",
    status: "live",
    liveCaption: "Open Agents",
  },
  {
    id: "forms",
    name: "Form",
    description: "Create beautiful forms and surveys",
    tagline: "Build forms & surveys.",
    iconId: "form",
    href: "/dashboard/forms",
    color: "#F97316",
    category: "AI & Customer Engagement",
  },
  {
    id: "feedback",
    name: "Feedback",
    description: "Collect user feedback & votes",
    tagline: "Feature requests & bug reports.",
    iconId: "form",
    href: "/dashboard/feedback",
    color: "#F59E0B",
    category: "AI & Customer Engagement",
  },
  {
    id: "review",
    name: "Testimonials",
    description: "Collect and showcase reviews",
    tagline: "Gather customer reviews.",
    iconId: "testimonials",
    href: "/dashboard/testimonials",
    color: "#F43F5E",
    category: "AI & Customer Engagement",
  },
  {
    id: "jobs",
    name: "Jobs",
    description: "Post job listings and hire talent",
    tagline: "Manage job postings.",
    iconId: "jobs",
    href: "/dashboard/jobs",
    color: "#8B5CF6",
    category: "AI & Customer Engagement",
  },
  {
    category: "AI & Customer Engagement",
    name: "Directory",
    description: "Build a directory with listings",
    iconId: "directory",
    href: "/dashboard/content/",
    color: "#A855F7",
    status: "live",
    liveCaption: "Open directory",
  },

  // ── Community ───────────────────────────────────────────────────────────────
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

  // ── Store (Digital) ─────────────────────────────────────────────────────────
  {
    category: "Store (Digital)",
    name: "Downloads",
    description: "Sell eBooks, PDFs, templates, and more",
    iconId: "digital-download",
    href: "/dashboard/store/digital-download/",
    color: "#F59E0B",
    status: "live",
    liveCaption: "Open workspace",
  },
  {
    category: "Store (Digital)",
    name: "Courses",
    description: "Publish multi-lesson learning paths",
    iconId: "store-courses",
    href: "/dashboard/store/courses/",
    color: "#6366F1",
    status: "live",
    liveCaption: "Open workspace",
  },
  {
    category: "Store (Digital)",
    name: "1:1 meetings",
    description: "Offer paid consultation calls",
    iconId: "meetings",
    href: "/dashboard/store/meeting/",
    color: "#EF4444",
    status: "live",
    liveCaption: "Open workspace",
  },
  {
    category: "Store (Digital)",
    name: "webinars",
    description: "Host one-off live events",
    iconId: "webinars",
    href: "/dashboard/store/webinar/",
    color: "#0EA5E9",
    status: "live",
    liveCaption: "Open workspace",
  },
  {
    category: "Store (Digital)",
    name: "Services",
    description: "Offer custom services and packages",
    iconId: "services",
    href: "/dashboard/store/service/",
    color: "#22C55E",
    status: "live",
    liveCaption: "Open workspace",
  },
  {
    category: "Store (Digital)",
    name: "Sponsorships",
    description: "Sell sponsored posts and shoutouts",
    iconId: "sponsorships",
    href: "/dashboard/store/sponsorship/",
    color: "#A855F7",
    status: "live",
    liveCaption: "Open workspace",
  },
  {
    category: "Store (Digital)",
    name: "Events",
    description: "Sell tickets and manage capacity",
    iconId: "events",
    href: "/dashboard/store/event/",
    color: "#F97316",
    status: "live",
    liveCaption: "Open workspace",
  },
];

const CATEGORIES = [
  "Business & POS",
  "Marketing",
  "Content / Blog",
  "AI & Customer Engagement",
  "Community",
  "Store (Digital)",
];

const LIVE_LABELS = ["LIVE NOW", "TRY NOW", "NEW EVENT"] as const;

const PAGE_STYLE = `
  .apps-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
    gap: 1rem;
    width: 100%;
    box-sizing: border-box;
  }

  @container app-content (max-width: 560px) {
    .apps-grid {
      grid-template-columns: repeat(1, minmax(0, 1fr));
    }
  }

  @container app-content (min-width: 561px) and (max-width: 860px) {
    .apps-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @container app-content (min-width: 861px) and (max-width: 1180px) {
    .apps-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }

  @container app-content (min-width: 1181px) {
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
    margin-bottom: 2rem;
  }

  .category-box {
    position: relative;
    border: 1px solid var(--border);
    border-radius: ${designSystem.borderRadius["2xl"]};
    background: transparent;
    margin-bottom: 2rem;
    padding: 2rem 1rem 1rem 1rem;
  }

  .category-box:last-child {
    margin-bottom: 1rem;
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
      margin-bottom: 1.5rem;
    }
    .category-box:last-child {
      margin-bottom: 0.75rem;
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
  const profileAllocatedPlan = (activeProfile?.allocated_plan || "").trim().toUpperCase();

  const licStatus = (ctx.license.value?.status || "").toLowerCase();
  const isLicActive = licStatus === "active" || licStatus === "grace" || licStatus === "trial";
  const globalPlan = (ctx.license.value?.plan || "").trim().toUpperCase();

  const isPro = (profileAllocatedPlan !== "" && profileAllocatedPlan !== "FREE") ||
                (isLicActive && globalPlan !== "" && globalPlan !== "FREE");

  const effectivePlan = isPro
    ? (profileAllocatedPlan !== "" && profileAllocatedPlan !== "FREE" ? profileAllocatedPlan : globalPlan)
    : "FREE";

  const renderAppCard = (app: AppItem, index: number, layout: "grid" | "list") => {
    if (app.id) {
      const isInstalled = installedAppsList.value.includes(app.id) || (app.id === "chat-agent" && installedAppsList.value.includes("chat"));
      const isInstalling = installingApp.value === app.id;
      const showUpgrade = !isPro;
      return (
        <AppsDashboardCard
          key={app.id}
          href={showUpgrade ? "/dashboard/settings?tab=plan" : app.href}
          backgroundImageUrl=""
          label={showUpgrade ? "PREMIUM" : (isInstalled ? "INSTALLED" : "INSTALL")}
          title={app.name}
          subtitle={app.description}
          appName={app.name}
          appDescription={showUpgrade ? "Upgrade required" : (isInstalled ? "Tap to open" : (app.tagline ?? "Install app"))}
          footerColor={app.color}
          iconId={app.iconId}
          ctaLabel={showUpgrade ? "Upgrade" : "Open"}
          installable={!showUpgrade}
          isInstalled={isInstalled && !showUpgrade}
          installing={isInstalling}
          upgradeRequired={showUpgrade}
          onInstall$={showUpgrade ? $(() => { nav("/dashboard/settings?tab=plan") }) : makeInstallHandler(app.id, app.href)}
          layout={layout}
        />
      );
    }

    const isLive = app.status === "live";
    const liveLabel = LIVE_LABELS[index % LIVE_LABELS.length];
    return (
      <AppsDashboardCard
        key={app.name}
        href={app.href}
        disabled={!isLive}
        backgroundImageUrl={layout === "grid" ? "https://cdn.prod.website-files.com/5b964cdb39ac8923aa9f2207/697a6a8b867df1eb08ad63fb_app-bg-1.avif" : ""}
        label={isLive ? liveLabel : "COMING SOON"}
        title={app.name}
        subtitle={app.description}
        appName={app.name}
        appDescription={isLive ? (app.liveCaption ?? "Open") : "Coming soon"}
        footerColor={app.color}
        iconId={app.iconId}
        ctaLabel={isLive ? "Open" : "Soon"}
        layout={layout}
      />
    );
  };

  return (
    <>
      {viewMode === "grid" ? (
        <section class="apps-grid">
          {ALL_APPS.map((app, index) => renderAppCard(app, index, "grid"))}
        </section>
      ) : (
        <div>
          {CATEGORIES.map((category) => {
            const categoryApps = ALL_APPS.filter((a) => a.category === category);
            if (categoryApps.length === 0) return null;
            return (
              <div key={category} class="category-box">
                <div class="category-badge">{category}</div>
                <div class="apps-grid">
                  {categoryApps.map((app, index) => renderAppCard(app, index, "list"))}

                  {/* ── Shop & Storefront Sub-apps inside Business & POS ── */}
                  {category === "Business & POS" && installedAppsList.value.includes("shop") && effectivePlan.toUpperCase() !== "FREE" && (
                    <>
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
                        layout="list"
                      />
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
                        layout="list"
                      />
                      <AppsDashboardCard
                        key="stays"
                        href="/dashboard/shop/stays/"
                        backgroundImageUrl=""
                        label="ACTIVE"
                        title="Hotel & Stays"
                        subtitle="Rooms, reservations & front desk"
                        appName="Hotel / Stays"
                        appDescription="Open Stays workspace"
                        footerColor="#D97757"
                        iconId="shop"
                        ctaLabel="Open"
                        isInstalled={true}
                        layout="list"
                      />
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div style="text-align:center;font-size:0.75rem;color:var(--text-muted)">
        BusinessKit v{version}
      </div>
    </>
  );
});

export const head: DocumentHead = {
  title: "Apps — BusinessKit",
};
