// src/routes/onboarding/index.tsx
//
// WHAT:  First-launch onboarding wizard — 3 steps.
// HOW:   Step-based UI driven by local signal. Each step invokes Rust commands.
//        No navigation between steps — same page, signal-controlled rendering.
//
// FLOW:
//   Step 1: Create project   → invoke('create_project')  → success → step 2
//   Step 2: Connect Turso DB → invoke('connect_user_db') → success → step 3
//   Step 3: Add credentials  → invoke('save_api_key') per key → finish → /dashboard

import { $, component$, useSignal, useContext } from "@builder.io/qwik";
import { useNavigate } from "@builder.io/qwik-city";
import type { DocumentHead } from "@builder.io/qwik-city";
import { connectUserDb, createProject, saveApiKey } from "~/lib/ipc";
import { AppContext } from "~/lib/app-context";
import { LuCheck, LuLoader2, LuArrowRight, LuDatabase, LuFolderOpen, LuKey } from "@qwikest/icons/lucide";

type Step = 1 | 2 | 3;

export default component$(() => {
  const ctx = useContext(AppContext);
  const nav = useNavigate();
  const step = useSignal<Step>(1);
  const loading = useSignal(false);
  const error = useSignal<string | null>(null);

  // Step 1 — Turso DB
  const tursoUrl = useSignal("");
  const tursoToken = useSignal("");

  // Step 2 — Project
  const projectName = useSignal("Personal");
  const projectSlug = useSignal("personal");

  // Step 3 — Credentials (optional)
  const openaiKey = useSignal("");
  const anthropicKey = useSignal("");
  const resendKey = useSignal("");

  const handleStep1 = $(async () => {
    if (!projectName.value) {
      error.value = "Project name is required.";
      return;
    }
    if (!projectSlug.value) {
      projectSlug.value = projectName.value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    }
    error.value = null;
    loading.value = true;
    try {
      await createProject(projectName.value, projectSlug.value);
      step.value = 2;
    } catch (e) {
      error.value = String(e);
    } finally {
      loading.value = false;
    }
  });

  const handleStep2 = $(async () => {
    if (!tursoUrl.value || !tursoToken.value) {
      error.value = "Turso URL and token are required.";
      return;
    }
    error.value = null;
    loading.value = true;
    try {
      const orgId = ctx.org.value?.id;
      if (!orgId) {
        throw new Error("Organization not loaded. Please reload the page.");
      }
      await connectUserDb(tursoUrl.value.trim(), tursoToken.value.trim(), orgId);
      step.value = 3;
    } catch (e) {
      error.value = String(e);
    } finally {
      loading.value = false;
    }
  });

  const handleStep3 = $(async () => {
    loading.value = true;
    error.value = null;
    try {
      const saves: Promise<void>[] = [];
      if (openaiKey.value)    saves.push(saveApiKey("openai", openaiKey.value));
      if (anthropicKey.value) saves.push(saveApiKey("anthropic", anthropicKey.value));
      if (resendKey.value)    saves.push(saveApiKey("resend", resendKey.value));
      await Promise.all(saves);
      nav("/dashboard");
    } catch (e) {
      error.value = String(e);
    } finally {
      loading.value = false;
    }
  });

  const slugify = $((val: string) => {
    projectSlug.value = val
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  });

  return (
    <div class="auth-screen" style="align-items:flex-start;padding-top:40px">
      <div class="auth-card" style="max-width:520px">
        {/* Logo */}
        <div class="auth-logo">
          <div class="auth-logo-icon">
            <svg width="20" height="18" viewBox="0 0 43 38" fill="none">
              <path fill-rule="evenodd" clip-rule="evenodd"
                d="M34.2 36.3C34.9 37.6 36.5 38 37.8 37.3C39.1 36.6 39.5 34.9 38.8 33.7L36.1 29H40C41.5 29 42.7 27.8 42.7 26.4C42.7 24.9 41.5 23.7 40 23.7H33L25.3 10.4C24 12.1 22.7 14.4 23.2 17.3L34.2 36.3ZM18.3 8.8L15.5 4C14.8 2.7 15.2 1.1 16.5 0.4C17.8 -0.4 19.4 0.1 20.1 1.3L21.3 3.4L22.5 1.3C23.3 0.1 24.9 -0.4 26.2 0.4C27.5 1.1 27.9 2.7 27.2 4L15.8 23.7H24.5C26.1 24.2 27.3 26 27.3 27.7C27.3 28.1 27.2 28.5 27.1 29H2.7C1.2 29 0 27.8 0 26.4C0 24.9 1.2 23.7 2.7 23.7H9.6L18.3 8.8ZM8 30C9.1 30 10.1 30.6 11.2 31.6L8.5 36.3C7.8 37.6 6.1 38 4.9 37.3C3.6 36.6 3.1 34.9 3.9 33.7L5.8 30.3C6.3 30.2 6.6 30.1 6.9 30.1C7.2 30 7.5 30 8 30Z"
                fill="white"/>
            </svg>
          </div>
          <span style="font-size:1rem;font-weight:700;color:var(--text-primary)">
            BusinessKit Setup
          </span>
        </div>

        {/* Step indicator */}
        <div class="step-indicator">
          {([1, 2, 3] as Step[]).map((s) => (
            <div
              key={s}
              class={
                "step-dot" +
                (s === step.value ? " active" : "") +
                (s < step.value ? " done" : "")
              }
            />
          ))}
        </div>

        {/* Error */}
        {error.value && (
          <div class="error-banner" style="margin-bottom:16px">
            {error.value}
          </div>
        )}

        {/* ── Step 1: Create Project ── */}
        {step.value === 1 && (
          <div>
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
              <LuFolderOpen style="width:20px;height:20px;color:var(--accent)" />
              <h2 style="font-size:1.25rem;font-weight:700;color:var(--text-primary)">
                Create your first project
              </h2>
            </div>
            <p class="text-sm text-secondary" style="margin-bottom:24px;line-height:1.6">
              A project is your public profile — links, products, community, and more live under it.
            </p>

            <div class="form-group">
              <label class="form-label">Project name</label>
              <input
                class="form-input"
                type="text"
                placeholder="My Business"
                value={projectName.value}
                onInput$={(e) => {
                  projectName.value = (e.target as HTMLInputElement).value;
                  slugify(projectName.value);
                }}
              />
            </div>

            <div class="form-group">
              <label class="form-label">URL slug</label>
              <div style="display:flex;align-items:center;gap:0">
                <div style="height:36px;padding:0 10px;background:var(--surface-3);border:1px solid var(--border);border-right:none;border-radius:var(--radius-sm) 0 0 var(--radius-sm);display:flex;align-items:center;font-size:0.8125rem;color:var(--text-muted);white-space:nowrap">
                  businesskit.io/
                </div>
                <input
                  class="form-input"
                  type="text"
                  placeholder="my-business"
                  value={projectSlug.value}
                  style="border-radius:0 var(--radius-sm) var(--radius-sm) 0"
                  onInput$={(e) => (projectSlug.value = (e.target as HTMLInputElement).value)}
                />
              </div>
            </div>

            <button
              class="btn btn-primary w-full btn-lg"
              onClick$={handleStep1}
              disabled={loading.value}
              style="margin-top:8px"
            >
              {loading.value ? <LuLoader2 style="width:16px;height:16px" /> : null}
              {loading.value ? "Creating…" : "Create & Continue"}
              {!loading.value && <LuArrowRight style="width:16px;height:16px" />}
            </button>
            <button
              class="btn w-full btn-lg"
              onClick$={() => window.location.href = "/dashboard"}
              disabled={loading.value}
              style="margin-top:8px; background:transparent; border:1px solid var(--border); color:var(--text-secondary);"
            >
              Cancel
            </button>
          </div>
        )}

        {/* ── Step 2: Connect Turso ── */}
        {step.value === 2 && (
          <div>
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
              <LuDatabase style="width:20px;height:20px;color:var(--accent)" />
              <h2 style="font-size:1.25rem;font-weight:700;color:var(--text-primary)">
                Connect your database
              </h2>
            </div>
            <p class="text-sm text-secondary" style="margin-bottom:24px;line-height:1.6">
              BusinessKit stores your data in your own Turso database. Create a free database at
              <a href="https://turso.tech" target="_blank" style="color:var(--accent);margin-left:4px">turso.tech</a>.
            </p>

            <div class="form-group">
              <label class="form-label">Database URL</label>
              <input
                class="form-input"
                type="text"
                placeholder="libsql://your-db.turso.io"
                value={tursoUrl.value}
                onInput$={(e) => (tursoUrl.value = (e.target as HTMLInputElement).value)}
              />
            </div>

            <div class="form-group">
              <label class="form-label">Auth Token</label>
              <input
                class="form-input"
                type="password"
                placeholder="eyJhbGciOiJFZERTQSJ9…"
                value={tursoToken.value}
                onInput$={(e) => (tursoToken.value = (e.target as HTMLInputElement).value)}
              />
              <p class="text-xs text-muted" style="margin-top:4px">
                Found in Turso dashboard → your database → Generate token
              </p>
            </div>

            <button
              class="btn btn-primary w-full btn-lg"
              onClick$={handleStep2}
              disabled={loading.value}
              style="margin-top:8px"
            >
              {loading.value ? <LuLoader2 style="width:16px;height:16px" /> : null}
              {loading.value ? "Connecting…" : "Connect & Continue"}
              {!loading.value && <LuArrowRight style="width:16px;height:16px" />}
            </button>
            <button
              class="btn w-full btn-lg"
              onClick$={() => window.location.href = "/dashboard"}
              disabled={loading.value}
              style="margin-top:8px; background:transparent; border:1px solid var(--border); color:var(--text-secondary);"
            >
              Cancel
            </button>
          </div>
        )}

        {/* ── Step 3: Credentials ── */}
        {step.value === 3 && (
          <div>
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
              <LuKey style="width:20px;height:20px;color:var(--accent)" />
              <h2 style="font-size:1.25rem;font-weight:700;color:var(--text-primary)">
                Add API keys <span style="font-size:0.875rem;font-weight:400;color:var(--text-muted)">(optional)</span>
              </h2>
            </div>
            <p class="text-sm text-secondary" style="margin-bottom:24px;line-height:1.6">
              Keys are stored securely in your Mac Keychain — never sent to any server.
              You can add or change these later in Settings.
            </p>

            {[
              { key: openaiKey, label: "OpenAI API key", placeholder: "sk-proj-…", name: "openai" },
              { key: anthropicKey, label: "Anthropic API key", placeholder: "sk-ant-…", name: "anthropic" },
              { key: resendKey, label: "Resend API key", placeholder: "re_…", name: "resend" },
            ].map(({ key, label, placeholder }) => (
              <div class="form-group" key={label}>
                <label class="form-label">{label}</label>
                <input
                  class="form-input"
                  type="password"
                  placeholder={placeholder}
                  value={key.value}
                  onInput$={(e) => (key.value = (e.target as HTMLInputElement).value)}
                />
              </div>
            ))}

            <div style="display:flex;gap:8px;margin-top:16px">
              <button
                class="btn btn-secondary"
                onClick$={() => (step.value = 2)}
                disabled={loading.value}
              >
                Back
              </button>
              <button
                class="btn btn-ghost flex-1"
                onClick$={() => nav("/dashboard")}
                disabled={loading.value}
              >
                Skip for now
              </button>
              <button
                class="btn btn-primary flex-1 btn-lg"
                onClick$={handleStep3}
                disabled={loading.value}
              >
                {loading.value
                  ? <LuLoader2 style="width:16px;height:16px" />
                  : <LuCheck style="width:16px;height:16px" />}
                {loading.value ? "Saving…" : "Finish Setup"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

export const head: DocumentHead = {
  title: "Setup — BusinessKit",
};
