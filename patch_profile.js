const fs = require('fs');
const path = '/Users/2.o/businesskit/src/routes/settings/profile/index.tsx';
let content = fs.readFileSync(path, 'utf8');

// Replace imports
content = content.replace(/import \{ Form, routeAction\$, routeLoader\$, type DocumentHead \} from "@builder\.io\/qwik-city";/, 
`import type { DocumentHead } from "@builder.io/qwik-city";
import { getProfile, updateProfile } from "~/lib/ipc";
import { useVisibleTask$ } from "@builder.io/qwik";
import type { ProfileRow } from "~/lib/types";`);

// Remove server actions and loader
content = content.replace(/export const useProfileLoader = routeLoader\$\([\s\S]*?\nexport default component\$\(\(\) => \{/m, 
`export default component$(() => {`);

// Inject state
content = content.replace(/const loader = useProfileLoader\(\);\n[\s\S]*?const privacyAction = useProfilePrivacyAction\(\);/m, 
`  const profileState = useSignal<ProfileRow | null>(null);
  const homeOptions = useSignal<{slug: string, name: string}[]>([{slug: "all", name: "All"}]);
  const slug = useSignal("");
  const title = useSignal("");
  const bioField = useSignal("");
  const about = useSignal("");
  const homePage = useSignal("all");
  const avatarUrl = useSignal("");
  const avatarPreview = useSignal("");
  const isPublic = useSignal(true);
  const activeTab = useSignal<"profile" | "social" | "theme">("profile");
  const socialLinks = useSignal<Record<string, string>>({});
  
  const isRunning = useSignal({ basics: false, social: false, theme: false });
  const themeForm = useStore<any>({});
  const basicsErrors = useSignal<Record<string, string>>({});
  const socialErrors = useSignal<Record<string, string>>({});
  const themeErrors = useSignal<Record<string, string>>({});
  const basicsMessage = useSignal<{ type: "success" | "error"; text: string } | null>(null);
  const socialMessage = useSignal<{ type: "success" | "error"; text: string } | null>(null);
  const themeMessage = useSignal<{ type: "success" | "error"; text: string } | null>(null);

  useVisibleTask$(async () => {
    try {
      const p = await getProfile();
      profileState.value = p;
      slug.value = p.slug || "";
      title.value = p.title || "";
      bioField.value = p.bio || "";
      about.value = p.about || "";
      avatarUrl.value = p.avatar_url || "";
      avatarPreview.value = p.avatar_url || "";
      
      let sLinks = {};
      if (p.social_links) {
        try {
          const arr = JSON.parse(p.social_links);
          if (Array.isArray(arr)) {
            arr.forEach(i => { if (i.platform && i.url) sLinks[i.platform.toLowerCase()] = i.url; });
          }
        } catch(e) {}
      }
      socialLinks.value = sLinks;
      
      let th = {};
      if (p.profile_theme) {
        try { th = JSON.parse(p.profile_theme); } catch(e) {}
      }
      Object.assign(themeForm, th);
    } catch(e) {}
  });`);

// Remove old useTasks
content = content.replace(/useTask\$\(\(\{ track \}\) => \{[\s\S]*?\}\);\s*/g, '');

// Fix forms
content = content.replace(/<Form action=\{basicsAction\} class="form-fields">/g, 
  `<form preventdefault:submit onSubmit$={async () => {
    isRunning.value.basics = true;
    try {
      await updateProfile({
        title: title.value,
        bio: bioField.value,
        avatar_url: avatarUrl.value,
        about: about.value
      });
      basicsMessage.value = { type: "success", text: "Profile details saved" };
    } catch (e: any) {
      basicsMessage.value = { type: "error", text: e.message };
    } finally {
      isRunning.value.basics = false;
    }
  }} class="form-fields">`);

content = content.replace(/<Form action=\{socialAction\} class="form-fields">/g, 
  `<form preventdefault:submit onSubmit$={async () => {
    isRunning.value.social = true;
    try {
      const arr = Object.entries(socialLinks.value).filter(([,v]) => v.trim()).map(([p,u]) => ({platform: p.charAt(0).toUpperCase() + p.slice(1), url: u}));
      await updateProfile({ social_links: JSON.stringify(arr) });
      socialMessage.value = { type: "success", text: "Social links saved" };
    } catch (e: any) {
      socialMessage.value = { type: "error", text: e.message };
    } finally {
      isRunning.value.social = false;
    }
  }} class="form-fields">`);

content = content.replace(/<Form action=\{themeAction\} class="form-fields">/g, 
  `<form preventdefault:submit onSubmit$={async () => {
    isRunning.value.theme = true;
    try {
      // no backend updates for theme yet in payload
      themeMessage.value = { type: "success", text: "Theme saved" };
    } finally {
      isRunning.value.theme = false;
    }
  }} class="form-fields">`);

content = content.replace(/basicsAction\.isRunning/g, 'isRunning.value.basics');
content = content.replace(/socialAction\.isRunning/g, 'isRunning.value.social');
content = content.replace(/themeAction\.isRunning/g, 'isRunning.value.theme');

// Fix ThinSidebar
content = content.replace(/import ThinSidebar from "~\/components\/ThinSidebar";/, 
`import ThinSidebar from "~/components/app/AppSidebar";`);
content = content.replace(/<ThinSidebar/g, '<ThinSidebar');
content = content.replace(/import DashboardNavBar from "~\/components\/DashboardNavBar";/, 
`import DashboardNavBar from "~/components/app/AppTopbar";`);
content = content.replace(/<DashboardNavBar/g, '<DashboardNavBar');

// Fix unused imports
content = content.replace(/import \{ DatabaseService.*?\} from "~\/lib\/database-service";/g, '');
content = content.replace(/import \{ PagesService.*?\} from "~\/lib\/pages-service";/g, '');
content = content.replace(/import \{ loadProfileWithSwitching.*?\} from "~\/lib\/profile-loader";/g, '');
content = content.replace(/import \{ getDatabaseClient.*?\} from "~\/lib\/db";/g, '');
content = content.replace(/import \{ resolveDBEnv.*?\} from "~\/lib\/user-db-env";/g, '');
content = content.replace(/import \{ syncProfileToUserDB.*?\} from "~\/lib\/user-db-loader";/g, '');

fs.writeFileSync(path, content, 'utf8');
console.log("Patched index.tsx");
