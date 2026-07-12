import { component$, useStylesScoped$ } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import type { AppsDashboardCardIconId } from "~/components/AppsDashboardCard";
import { AppsDashboardCard } from "~/components/AppsDashboardCard";
import { designSystem } from "~/lib/design-system";
import { useAppContext } from "~/lib/app-context";

const apps: ReadonlyArray<{
  name: string;
  description: string;
  iconId: AppsDashboardCardIconId;
  href: string;
  color: string;
  status: "live" | "coming";
  liveCaption?: string;
  category: string;
}> = [
  { category: "Marketing", name: "Link in Bio", description: "Your personal landing page", iconId: "link-in-bio", href: "/dashboard/c/links", color: "#3B82F6", status: "live", liveCaption: "Manage your links" },
  { category: "Marketing", name: "Website", description: "Publish your website in minutes", iconId: "website", href: "/dashboard/pages", color: "#0EA5E9", status: "live", liveCaption: "Edit your site" },
  { category: "Marketing", name: "Blog", description: "Write posts and grow your audience", iconId: "blog", href: "/dashboard/content/blog", color: "#22C55E", status: "live", liveCaption: "Write a post" },
  { category: "Marketing", name: "Newsletter", description: "Send updates to your subscribers", iconId: "newsletter", href: "/dashboard/newsletter", color: "#F43F5E", status: "live", liveCaption: "Open workspace" },
  { category: "Marketing", name: "Social", description: "Manage all your social media", iconId: "social", href: "/dashboard/social", color: "#8B5CF6", status: "live", liveCaption: "Open workspace" },

  { category: "CRM & Tools", name: "Form", description: "Create beautiful forms and surveys", iconId: "form", href: "/dashboard/forms", color: "#F97316", status: "live", liveCaption: "View submissions" },
  { category: "CRM & Tools", name: "Directory", description: "Build a directory with listings", iconId: "directory", href: "/dashboard/store/listings", color: "#A855F7", status: "live", liveCaption: "Open directory" },
  { category: "CRM & Tools", name: "Testimonials", description: "Collect and showcase reviews", iconId: "testimonials", href: "/dashboard/testimonials", color: "#F43F5E", status: "live", liveCaption: "View reviews" },
  { category: "CRM & Tools", name: "Jobs", description: "Post job listings and hire talent", iconId: "jobs", href: "/dashboard/jobs", color: "#8B5CF6", status: "live", liveCaption: "Manage listings" },
  { category: "CRM & Tools", name: "Chat Agent", description: "AI-powered customer support", iconId: "chat-agent", href: "/dashboard/chat", color: "#06B6D4", status: "live", liveCaption: "Open inbox" },
  { category: "CRM & Tools", name: "CRM", description: "Manage your customers and deals", iconId: "crm", href: "/dashboard/crm", color: "#14B8A6", status: "live", liveCaption: "Open CRM" },

  { category: "Store & Commerce", name: "Digital downloads", description: "Sell eBooks, PDFs, templates, and more", iconId: "digital-download", href: "/dashboard/store/digital-download/", color: "#F59E0B", status: "live", liveCaption: "Open workspace" },
  { category: "Store & Commerce", name: "Listings", description: "Run directories and marketplaces", iconId: "listings", href: "/dashboard/store/listing/", color: "#14B8A6", status: "live", liveCaption: "Open workspace" },
  { category: "Store & Commerce", name: "Courses", description: "Publish multi-lesson learning paths", iconId: "store-courses", href: "/dashboard/store/course/", color: "#6366F1", status: "live", liveCaption: "Open workspace" },
  { category: "Store & Commerce", name: "1:1 meetings", description: "Offer paid consultation calls", iconId: "meetings", href: "/dashboard/store/meeting/", color: "#EF4444", status: "live", liveCaption: "Open workspace" },
  { category: "Store & Commerce", name: "Live webinars", description: "Host one-off live events", iconId: "webinars", href: "/dashboard/store/webinar/", color: "#0EA5E9", status: "live", liveCaption: "Open workspace" },
  { category: "Store & Commerce", name: "Services", description: "Offer custom services and packages", iconId: "services", href: "/dashboard/store/service/", color: "#22C55E", status: "live", liveCaption: "Open workspace" },
  { category: "Store & Commerce", name: "Sponsorships", description: "Sell sponsored posts and shoutouts", iconId: "sponsorships", href: "/dashboard/store/sponsorship/", color: "#A855F7", status: "live", liveCaption: "Open workspace" },
  { category: "Store & Commerce", name: "Events", description: "Sell tickets and manage capacity", iconId: "events", href: "/dashboard/store/event/", color: "#F97316", status: "live", liveCaption: "Open workspace" },
  { category: "Store & Commerce", name: "Bookings", description: "Schedule appointments and calls", iconId: "bookings", href: "/dashboard/store/booking/", color: "#8B5CF6", status: "live", liveCaption: "Open workspace" },

  { category: "Knowledge Base", name: "Notes", description: "Write and organize personal notes", iconId: "notes", href: "/dashboard/content/notes", color: "#EAB308", status: "live", liveCaption: "Open workspace" },
  { category: "Knowledge Base", name: "Guides", description: "Create step-by-step tutorials", iconId: "guides", href: "/dashboard/content/guides", color: "#10B981", status: "live", liveCaption: "Open workspace" },
  { category: "Knowledge Base", name: "Skills", description: "Track and showcase your skills", iconId: "skills", href: "/dashboard/content/skills", color: "#3B82F6", status: "live", liveCaption: "Open workspace" },
  { category: "Knowledge Base", name: "Docs", description: "Build public documentation", iconId: "docs", href: "/dashboard/docs", color: "#6366F1", status: "live", liveCaption: "Open workspace" },
  { category: "Community", name: "Community", description: "Build a community around your brand", iconId: "community", href: "/dashboard/community", color: "#EC4899", status: "live", liveCaption: "Open workspace" },
];

const CATEGORIES = ["Marketing", "Community", "Store & Commerce", "CRM & Tools", "Knowledge Base"];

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

  return (
    <>
      {viewMode === "grid" ? (
        <section class="apps-grid">
          {apps.map((app, index) => {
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
          {CATEGORIES.map((category) => {
            const categoryApps = apps.filter((a) => a.category === category);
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
