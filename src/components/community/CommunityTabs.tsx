import { component$, useSignal, useStylesScoped$ } from "@builder.io/qwik";
import { Link, useLocation } from "@builder.io/qwik-city";
import { LuLayoutDashboard, LuMessageSquare, LuCalendarDays, LuUsers, LuTrophy, LuChevronDown } from "@qwikest/icons/lucide";

const TAB_STYLES = `
  .tabs-container {
    display: flex;
    align-items: center;
  }
  .tabs-desktop {
    display: flex;
    gap: 0.25rem;
    background: var(--surface-3);
    padding: 0.25rem;
    border-radius: 0.5rem;
    height: 2.5rem;
    align-items: center;
  }
  @media (max-width: 768px) {
    .tabs-desktop {
      display: none;
    }
  }
  .tabs-dropdown {
    display: none;
    position: relative;
  }
  @media (max-width: 768px) {
    .tabs-dropdown {
      display: block;
      width: max-content;
      min-width: 150px;
    }
  }
  .dropdown-trigger {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 1rem;
    background: var(--surface-3);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--text-primary);
    cursor: pointer;
    width: 100%;
    text-transform: capitalize;
    justify-content: space-between;
  }
  .dropdown-menu {
    position: absolute;
    top: 100%;
    left: 0;
    min-width: 200px;
    margin-top: 0.5rem;
    background: var(--surface-3);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    z-index: 100;
    display: flex;
    flex-direction: column;
    padding: 0.5rem;
    gap: 0.25rem;
  }
  .dropdown-item {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 0.75rem;
    font-size: 0.875rem;
    color: var(--text-primary);
    text-decoration: none;
    transition: background 0.15s;
    border-radius: 0.35rem;
    text-align: left;
  }
  .dropdown-item:hover {
    color: var(--text-primary);
  }
  .dropdown-item.active {
    background: var(--surface-2);
    color: var(--text-primary);
    box-shadow: 0 1px 3px rgba(0,0,0,0.1);
  }
`;

export const CommunityTabs = component$((props: { communityId: string; memberCount?: number }) => {
  useStylesScoped$(TAB_STYLES);
  const loc = useLocation();
  const path = loc.url.pathname;
  const isDropdownOpen = useSignal(false);

  const tabs = [
    { label: "Community", href: `/dashboard/community/`, icon: LuLayoutDashboard },
    { label: "Posts", href: `/dashboard/community/${props.communityId}/posts/`, icon: LuMessageSquare },
    { label: "Events", href: `/dashboard/community/${props.communityId}/events/`, icon: LuCalendarDays },
    { label: props.memberCount ? `Members (${props.memberCount})` : "Members", href: `/dashboard/community/${props.communityId}/members/`, icon: LuUsers },
    { label: "Leaderboard", href: `/dashboard/community/${props.communityId}/leaderboard/`, icon: LuTrophy },
    { label: "Analytics", href: `/dashboard/community/${props.communityId}/analytics/`, icon: LuLayoutDashboard },
  ];

  const getIsActive = (href: string) => {
    // Exact match for the list view since otherwise prefix matching breaks
    if (href === "/dashboard/community/") {
      return false; // we are already inside a specific community, so the list view tab is not active
    }
    // Exact match for overview, otherwise prefix match
    if (href.endsWith(`${props.communityId}/`)) {
      return path === href || path === href.replace(/\/$/, "");
    }
    return path.startsWith(href) || path.startsWith(href.replace(/\/$/, ""));
  };

  const activeTabObj = tabs.find(t => getIsActive(t.href)) || tabs[0];
  const ActiveIcon = activeTabObj.icon;

  const tabStyle = (isActive: boolean) =>
    `padding: 0.35rem 1rem; border-radius: 0.375rem; font-size: 0.8125rem; font-weight: 500; text-decoration: none; text-transform: capitalize; display: flex; align-items: center; height: 100%; box-sizing: border-box; transition: background 0.15s; ${isActive
      ? 'background: var(--surface-2); color: var(--text-primary); box-shadow: 0 1px 3px rgba(0,0,0,0.1);'
      : 'background: transparent; color: var(--text-secondary);'
    }`;

  return (
    <div class="tabs-container">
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
              <span style="display: flex; align-items: center; gap: 0.5rem;">
                <Icon style="width: 1rem; height: 1rem;" /> {t.label}
              </span>
            </Link>
          );
        })}
      </div>

      <div class="tabs-dropdown">
        <button
          class="dropdown-trigger"
          onClick$={() => isDropdownOpen.value = !isDropdownOpen.value}
        >
          <div style="display: flex; align-items: center; gap: 0.5rem;">
            <ActiveIcon style="width: 1rem; height: 1rem;" />
            {activeTabObj.label}
          </div>
          <LuChevronDown style={{ width: '1rem', height: '1rem', transition: 'transform 0.2s', transform: isDropdownOpen.value ? 'rotate(180deg)' : 'none' }} />
        </button>

        {isDropdownOpen.value && (
          <div class="dropdown-menu">
            {tabs.map((t) => {
              const isActive = getIsActive(t.href);
              const Icon = t.icon;
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  class={`dropdown-item ${isActive ? 'active' : ''}`}
                  onClick$={() => isDropdownOpen.value = false}
                >
                  <Icon style="width: 1rem; height: 1rem;" />
                  {t.label}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
});
