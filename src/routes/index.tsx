// src/routes/index.tsx
//
// WHAT:  App entry — redirect to /dashboard or /login based on license.
// HOW:   useVisibleTask$ checks license via invoke → navigate. Shows spinner only.

import { component$, useVisibleTask$ } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import { authStatus, getLicenseStatus } from "~/lib/ipc";
import { isLicenseActive } from "~/lib/types";

export default component$(() => {
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    try {
      const session = await authStatus();
      if (!session) {
        window.location.href = "/login";
        return;
      }
      const lic = await getLicenseStatus();
      if (isLicenseActive(lic)) {
        window.location.href = "/dashboard";
      } else {
        window.location.href = "/login";
      }
    } catch {
      window.location.href = "/login";
    }
  });

  return (
    <div style="display:flex;align-items:center;justify-content:center;height:100vh;background:var(--surface-1)">
      <div class="spinner" />
    </div>
  );
});

export const head: DocumentHead = {
  title: "BusinessKit",
  meta: [{ name: "description", content: "BusinessKit desktop app" }],
};
