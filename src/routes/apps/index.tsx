// src/routes/apps/index.tsx
//
// Apps launcher. No JS mouse handlers — uses CSS custom properties for hover colors.

import { component$, useStylesScoped$ } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import { Link } from "@builder.io/qwik-city";
import {
  LuBarChart2, LuBot, LuDollarSign, LuFileText,
  LuLayoutDashboard, LuMail, LuMessageSquare, LuRocket,
  LuSettings, LuShoppingBag, LuUsers, LuMessageCircle,
} from "@qwikest/icons/lucide";
import { useAppContext } from "~/lib/app-context";

const CSS = `
  .app-grid-card {
    display: flex;
    flex-direction: column;
    padding: 1.25rem;
    border: 1px solid var(--border);
    border-radius: 1rem;
    background: var(--surface-2);
    gap: 0.875rem;
    transition: border-color 0.15s, box-shadow 0.15s, transform 0.15s;
    position: relative;
  }
  .app-grid-card:hover {
    border-color: var(--card-accent);
    transform: translateY(-1px);
    box-shadow: 0 4px 16px color-mix(in srgb, var(--card-accent) 15%, transparent);
  }
  .app-list-row {
    display: flex;
    align-items: center;
    gap: 0.875rem;
    padding: 0.75rem 1rem;
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    background: var(--surface-2);
    transition: border-color 0.15s;
  }
  .app-list-row:hover {
    border-color: var(--card-accent);
  }
  .app-open-btn {
    display: inline-flex;
    align-items: center;
    padding: 0.3rem 0.75rem;
    font-size: 0.75rem;
    font-weight: 600;
    border-radius: 0.375rem;
    text-decoration: none;
    background: var(--card-accent);
    color: #fff;
    align-self: flex-start;
    transition: opacity 0.15s;
  }
  .app-open-btn:hover { opacity: 0.82; }
  .app-open-btn-outline {
    flex-shrink: 0;
    padding: 0.25rem 0.6rem;
    font-size: 0.75rem;
    font-weight: 600;
    border-radius: 0.375rem;
    text-decoration: none;
    border: 1.5px solid var(--card-accent);
    color: var(--card-accent);
    background: transparent;
    transition: background 0.15s, color 0.15s;
  }
  .app-open-btn-outline:hover {
    background: var(--card-accent);
    color: #fff;
  }
`;

type IconKey =
  | "mail" | "file" | "users" | "message-square" | "message-circle"
  | "shopping-bag" | "dollar" | "bar-chart" | "bot" | "rocket"
  | "layout-dashboard" | "settings";

const ICON_MAP: Record<IconKey, any> = {
  "mail": LuMail, "file": LuFileText, "users": LuUsers,
  "message-square": LuMessageSquare, "message-circle": LuMessageCircle,
  "shopping-bag": LuShoppingBag, "dollar": LuDollarSign, "bar-chart": LuBarChart2,
  "bot": LuBot, "rocket": LuRocket, "layout-dashboard": LuLayoutDashboard, "settings": LuSettings,
};

const APPS: Array<{ category: string; name: string; description: string; href: string; color: string; iconKey: IconKey }> = [
  { category: "Marketing",        name: "Newsletter",  description: "Send updates to your subscribers",     href: "/dashboard/newsletter", color: "#F43F5E", iconKey: "mail"             },
  { category: "Marketing",        name: "Blog",        description: "Write posts and grow your audience",    href: "/dashboard/content",    color: "#22C55E", iconKey: "file"             },
  { category: "CRM & Tools",      name: "CRM",         description: "Manage your customers and deals",       href: "/dashboard/crm",        color: "#14B8A6", iconKey: "users"            },
  { category: "CRM & Tools",      name: "Community",   description: "Build and engage your community",       href: "/dashboard/community",  color: "#8B5CF6", iconKey: "message-square"   },
  { category: "CRM & Tools",      name: "Chat Agent",  description: "AI-powered customer support",           href: "/dashboard/chat",       color: "#06B6D4", iconKey: "message-circle"   },
  { category: "Store & Commerce", name: "Store",       description: "Sell digital products and services",    href: "/dashboard/store",      color: "#F59E0B", iconKey: "shopping-bag"     },
  { category: "Store & Commerce", name: "Affiliate",   description: "Run your affiliate referral program",   href: "/dashboard/affiliate",  color: "#EF4444", iconKey: "dollar"           },
  { category: "System",           name: "Analytics",   description: "Track performance and visitor metrics", href: "/dashboard/analytics",  color: "#10B981", iconKey: "bar-chart"        },
  { category: "System",           name: "Agents",      description: "AI agents that work for your business", href: "/dashboard/agents",     color: "#6366F1", iconKey: "bot"              },
  { category: "System",           name: "Deploy",      description: "Deploy your site to Cloudflare Pages",  href: "/dashboard/deploy",     color: "#F97316", iconKey: "rocket"           },
  { category: "System",           name: "Dashboard",   description: "Overview, stats and quick actions",     href: "/dashboard",            color: "#64748B", iconKey: "layout-dashboard" },
  { category: "System",           name: "Settings",    description: "Configure workspace and integrations",  href: "/dashboard/settings",   color: "#94A3B8", iconKey: "settings"         },
];

const CATEGORIES = ["Marketing", "Store & Commerce", "CRM & Tools", "System"];

const GridCard = component$<{ name: string; description: string; href: string; color: string; iconKey: IconKey }>(
  ({ name, description, href, color, iconKey }) => {
    const Icon = ICON_MAP[iconKey];
    return (
      // --card-accent drives all hover colors via CSS — no JS handlers needed
      <div class="app-grid-card" style={`--card-accent: ${color};`}>
        <div style={`width:2.25rem;height:2.25rem;border-radius:0.5rem;background:${color}18;display:flex;align-items:center;justify-content:center;`}>
          <Icon style={`width:1.125rem;height:1.125rem;color:${color};stroke-width:1.75px;`} />
        </div>
        <div style="flex:1;min-width:0;">
          <div style="font-size:0.8125rem;font-weight:600;color:var(--text-primary);margin-bottom:3px;">{name}</div>
          <div style="font-size:0.6875rem;color:var(--text-secondary);line-height:1.4;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;">{description}</div>
        </div>
        <Link href={href} class="app-open-btn">Open</Link>
      </div>
    );
  }
);

const ListRow = component$<{ name: string; description: string; href: string; color: string; iconKey: IconKey }>(
  ({ name, description, href, color, iconKey }) => {
    const Icon = ICON_MAP[iconKey];
    return (
      <div class="app-list-row" style={`--card-accent: ${color};`}>
        <div style={`width:2rem;height:2rem;border-radius:0.5rem;background:${color}18;display:flex;align-items:center;justify-content:center;flex-shrink:0;`}>
          <Icon style={`width:1rem;height:1rem;color:${color};stroke-width:1.75px;`} />
        </div>
        <div style="flex:1;min-width:0;">
          <div style="font-size:0.8125rem;font-weight:600;color:var(--text-primary);">{name}</div>
          <div style="font-size:0.75rem;color:var(--text-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:28rem;">{description}</div>
        </div>
        <Link href={href} class="app-open-btn-outline">Open</Link>
      </div>
    );
  }
);

export default component$(() => {
  useStylesScoped$(CSS);
  const ctx = useAppContext();

  return (
    <div style="padding:2rem;background:var(--surface-1);min-height:100vh;">
      {ctx.viewMode.value === "grid" ? (
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:0.875rem;">
          {APPS.map((app) => (
            <GridCard key={app.name} name={app.name} description={app.description} href={app.href} color={app.color} iconKey={app.iconKey} />
          ))}
        </div>
      ) : (
        <div style="display:flex;flex-direction:column;gap:2rem;">
          {CATEGORIES.map((category) => {
            const cats = APPS.filter((a) => a.category === category);
            if (!cats.length) return null;
            return (
              <div key={category} style="position:relative;border:1px solid var(--border);border-radius:1.5rem;padding:2rem 1rem 1rem;">
                <div style="position:absolute;left:1.5rem;top:0;transform:translateY(-50%);background:var(--surface-2);color:var(--text-primary);padding:0.25rem 0.75rem;border-radius:9999px;border:1px solid var(--border);font-size:0.6875rem;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;outline:4px solid var(--surface-1);box-shadow:0 1px 2px rgba(0,0,0,0.05);">
                  {category}
                </div>
                <div style="display:flex;flex-direction:column;gap:0.5rem;">
                  {cats.map((app) => (
                    <ListRow key={app.name} name={app.name} description={app.description} href={app.href} color={app.color} iconKey={app.iconKey} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

export const head: DocumentHead = { title: "Apps — BusinessKit" };
