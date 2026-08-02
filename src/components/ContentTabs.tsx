import { component$, useSignal, useStylesScoped$ } from "@builder.io/qwik";
import { Link, useLocation } from "@builder.io/qwik-city";
import { 
  LuPenTool, LuFolder, LuBarChart3, LuChevronDown, LuFileText, LuUsers
} from "@qwikest/icons/lucide";

const TAB_STYLES = `
  .tabs-container {
    display: flex;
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
    right: 0;
    margin-top: 0.35rem;
    background: var(--surface-3);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    z-index: 100;
    display: flex;
    flex-direction: column;
    padding: 1rem;
    gap: 1rem;
  }
  .dropdown-item {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.75rem 1rem;
    font-size: 0.875rem;
    color: var(--text-primary);
    text-decoration: none;
    transition: background 0.15s;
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

export const ContentTabs = component$(() => {
  useStylesScoped$(TAB_STYLES);
  const loc = useLocation();
  const path = loc.url.pathname;
  const isDropdownOpen = useSignal(false);

  const tabs = [
    { label: "Content", href: "/dashboard/content/", icon: LuPenTool },
  ];

  const match = path.match(/^\/dashboard\/content\/([^/]+)\/?/);
  const currentSlug = match ? match[1] : null;
  if (currentSlug && !["collections", "analytics", "settings", "subscribers"].includes(currentSlug)) {
    // Format slug to Title Case (e.g., 'n' -> 'Newsletter', 'blog' -> 'Blog', 'my-notes' -> 'My Notes')
    const formattedLabel = currentSlug === "n"
      ? "Newsletter"
      : currentSlug
          .split('-')
          .map(word => word.charAt(0).toUpperCase() + word.slice(1))
          .join(' ');
      
    tabs.splice(1, 0, {
      label: formattedLabel,
      href: `/dashboard/content/${currentSlug}/`,
      icon: LuFileText
    });

    // Subscribers tab
    tabs.push({
      label: "Subscribers",
      href: "/dashboard/content/subscribers/",
      icon: LuUsers
    });

    // Dynamic Collections tab for this specific CMS
    tabs.push({
      label: "Collections",
      href: `/dashboard/content/${currentSlug}/collections/`,
      icon: LuFolder
    });
    
    // Dynamic Analytics tab for this specific CMS
    tabs.push({
      label: "Analytics",
      href: `/dashboard/content/${currentSlug}/analytics/`,
      icon: LuBarChart3
    });
  } else if (path === "/dashboard/content/" || path === "/dashboard/content" || path.startsWith("/dashboard/content/subscribers") || path.startsWith("/dashboard/content/analytics") || path.startsWith("/dashboard/content/collections")) {
    if (path !== "/dashboard/content/" && path !== "/dashboard/content") {
      tabs.push({
        label: "Newsletter",
        href: "/dashboard/content/n/",
        icon: LuFileText
      });
    }

    tabs.push({
      label: "Subscribers",
      href: "/dashboard/content/subscribers/",
      icon: LuUsers
    });

    // Global Collections tab for root context
    tabs.push({
      label: "Collections",
      href: "/dashboard/content/collections/",
      icon: LuFolder
    });
    
    // Global Analytics tab ONLY for root content page and the analytics page itself
    tabs.push({
      label: "Analytics",
      href: "/dashboard/content/analytics/",
      icon: LuBarChart3
    });
  }

  const getIsActive = (href: string) => {
    if (href === "/dashboard/content/") {
      return path === href || path === "/dashboard/content";
    }
    return path === href || path.startsWith(href);
  };

  const activeTabObj = tabs.find(t => getIsActive(t.href)) || tabs[0];
  const ActiveIcon = activeTabObj.icon;

  const tabStyle = (isActive: boolean) =>
    `padding: 0 1rem; border-radius: 0.375rem; font-size: 0.8125rem; font-weight: 500; text-decoration: none; text-transform: capitalize; display: flex; align-items: center; height: 100%; box-sizing: border-box; transition: background 0.15s; ${isActive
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
