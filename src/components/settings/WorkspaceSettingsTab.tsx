// src/components/settings/WorkspaceSettingsTab.tsx
//
// Workspace / organization details tab panel.

import { component$, useStylesScoped$ } from "@builder.io/qwik";
import { LuBuilding } from "@qwikest/icons/lucide";
import { FORM_CONTROLS_CSS } from "./settings-styles";

interface WorkspaceSettingsTabProps {
  orgName: string;
}

export const WorkspaceSettingsTab = component$<WorkspaceSettingsTabProps>(({ orgName }) => {
  useStylesScoped$(FORM_CONTROLS_CSS);

  return (
    <div class="tab-panel">
      <div class="field-group">
        <h2 style="font-size:1.25rem; font-weight:600; margin-bottom:1.5rem; display:flex; align-items:center; gap:0.5rem;">
          <LuBuilding class="w-5 h-5 flex-shrink-0" /> Workspace Details
        </h2>

        <div class="field-group" style="max-width: 500px;">
          <label class="field-label">Organization Name</label>
          <input class="text-input" value={orgName} disabled style="background:var(--surface-2);" />
          <p class="form-hint">Organization rename is not available yet.</p>
        </div>
      </div>
    </div>
  );
});
