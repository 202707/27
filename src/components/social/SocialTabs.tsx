import { component$, useSignal, useStyles$, useVisibleTask$ } from "@builder.io/qwik";
import { Link, useLocation } from "@builder.io/qwik-city";
import { 
  LuLayoutDashboard, LuPenTool, LuCalendar, LuClock, LuMessageSquare, 
  LuBarChart3, LuTarget, LuGitBranch, LuLink
} from "@qwikest/icons/lucide";
import { MobileDock } from "~/components/MobileDock";
import { socialGetToday } from "~/lib/ipc";

const TAB_STYLES = `
  .tabs-container {
    display: flex;
    max-width: 100%;
  }
  .tabs-desktop {
    display: flex;
    gap: 0.25rem;
    background: var(--surface-3);
    padding: 2px;
    border-radius: 0.5rem;
    height: 32px;
    box-sizing: border-box;
    align-items: center;
    overflow-x: auto;
    max-width: 100%;
    white-space: nowrap;
  }
`;

export const SocialTabs = component$(() => {
  useStyles$(TAB_STYLES);
  const loc = useLocation();
  const path = loc.url.pathname;
  const pendingReview = useSignal(0);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    const today = await socialGetToday();
    if (today) {
      pendingReview.value = today.total_pending_review || 0;
    }
  });

  const tabs = [
    { label: "Overview",    href: "/dashboard/social/",            icon: LuLayoutDashboard, badge: pendingReview.value },
    { label: "Posts",       href: "/dashboard/social/posts/",      icon: LuPenTool, badge: 0 },
    { label: "Calendar",    href: "/dashboard/social/calendar/",   icon: LuCalendar, badge: 0 },
    { label: "Queue",       href: "/dashboard/social/queue/",      icon: LuClock, badge: 0 },
    { label: "Inbox",       href: "/dashboard/social/inbox/",      icon: LuMessageSquare, badge: 0 },
    { label: "Analytics",   href: "/dashboard/social/analytics/",  icon: LuBarChart3, badge: 0 },
    { label: "Competitors", href: "/dashboard/social/competitors/",icon: LuTarget, badge: 0 },
    { label: "Sequences",   href: "/dashboard/social/sequences/",  icon: LuGitBranch, badge: 0 },
    { label: "Accounts",    href: "/dashboard/social/accounts/",   icon: LuLink, badge: 0 },
  ];

  const getIsActive = (href: string) => {
    // If it's the base overview tab, it should only be active exactly there
    if (href === "/dashboard/social/") {
      return path === href || path === "/dashboard/social";
    }
    return path === href || path.startsWith(href);
  };

  const tabStyle = (isActive: boolean) =>
    `padding: 0 1rem; border-radius: 0.375rem; font-size: 0.8125rem; font-weight: 500; text-decoration: none; text-transform: capitalize; display: flex; align-items: center; height: 100%; box-sizing: border-box; transition: background 0.15s; ${isActive
      ? 'background: var(--surface-2); color: var(--text-primary); box-shadow: 0 1px 3px rgba(0,0,0,0.1);'
      : 'background: transparent; color: var(--text-secondary);'
    }`;

  return (
    <div class="tabs-container">
      {/* Desktop Tabs Bar */}
      <div class="tabs-desktop">
        {tabs.map((t) => {
          const isActive = getIsActive(t.href);
          const Icon = t.icon;
          return (
            <Link
              key={t.href}
              href={t.href}
              style={tabStyle(isActive)}
            >
              <span style="display: flex; align-items: center; gap: 0.45rem;">
                <Icon style="width: 1rem; height: 1rem;" /> {t.label}
                {t.badge > 0 && (
                  <span style="background:var(--accent); color:var(--button-primary-text); font-size:0.65rem; font-weight:700; padding:0.05rem 0.4rem; border-radius:999px; line-height:1.4;">
                    {t.badge}
                  </span>
                )}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Mobile Floating macOS Dock Slider */}
      <MobileDock>
        <div class="tabs-dock-slider">
          {tabs.map((t) => {
            const isActive = getIsActive(t.href);
            const Icon = t.icon;
            return (
              <Link
                key={t.href}
                href={t.href}
                class={`dock-tab-item ${isActive ? "active" : ""}`}
              >
                <Icon style="width: 0.9375rem; height: 0.9375rem; flex-shrink: 0;" />
                <span>{t.label}</span>
              </Link>
            );
          })}
        </div>
      </MobileDock>
    </div>
  );
});
