import { component$, useSignal, useVisibleTask$, useStylesScoped$, useContext, $ } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import { useLocation } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import { LuCreditCard, LuBuilding, LuCheckCircle2, LuAlertCircle, LuRocket, LuUsers, LuFolderOpen, LuCalendarClock } from "@qwikest/icons/lucide";

import { SettingsContext } from "./layout";
import styles from "./settings.css?inline";
import { TimezoneSelect } from "~/components/TimezoneSelect";
import { useAppContext } from "~/lib/app-context";

export default component$(() => {
  useStylesScoped$(styles);
  const ctx = useAppContext();

  const loc = useLocation();
  const initialTab = loc.url.searchParams.get("tab") as "general" | "plan" | "workspace" || "general";
  const activeTab = useSignal<"general" | "plan" | "workspace">(initialTab);

  const settingsCtx = useContext(SettingsContext);
  const loading = settingsCtx.loading;

  const org = useSignal<any>(null);
  const settings = useSignal<any>(null);
  const isSaving = useSignal(false);
  const planAllocations = useSignal<{ total_slots: number; used_slots: number; available_slots: number; current_plan: string } | null>(null);
  const assigningProfile = useSignal<string | null>(null);

  // Form signals
  const siteTitle = useSignal("");
  const tagline = useSignal("");
  const siteDesc = useSignal("");
  const timezone = useSignal("");
  const location = useSignal("");
  const country = useSignal("");
  const currency = useSignal("");
  const industry = useSignal("");
  const logoUrl = useSignal("");
  const favicon = useSignal("");
  const language = useSignal("");
  const saveMessage = useSignal<{ type: "success" | "error"; text: string } | null>(null);

  const fetchError = useSignal<string | null>(null);

  // ── Debug ──────────────────────────────────────────────────────────────────
  const debugOpen = useSignal(false);
  const debugInfo = useSignal<Record<string, any>>({});

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    track(() => settingsCtx.profile);

    debugInfo.value = { status: "fetching...", profile: settingsCtx.profile };

    const results: Record<string, any> = {
      profile: settingsCtx.profile,
      timestamp: new Date().toISOString(),
    };

    try {
      fetchError.value = null;

      // Invoke each separately so we can pin the exact failure
      let fetchedOrg: any = null;
      let fetchedSettings: any = null;
      let fetchedAllocations: any = null;

      try {
        fetchedOrg = await invoke("get_organization");
        results.get_organization = { ok: true, data: fetchedOrg };
      } catch (e: any) {
        results.get_organization = { ok: false, error: String(e) };
        throw new Error(`get_organization failed: ${e}`);
      }

      try {
        fetchedSettings = await invoke("get_settings");
        results.get_settings = { ok: true, data: fetchedSettings };
      } catch (e: any) {
        results.get_settings = { ok: false, error: String(e) };
        throw new Error(`get_settings failed: ${e}`);
      }

      try {
        fetchedAllocations = await invoke("get_plan_allocations");
        results.get_plan_allocations = { ok: true, data: fetchedAllocations };
      } catch (e: any) {
        results.get_plan_allocations = { ok: false, error: String(e) };
        // non-fatal
      }

      org.value = fetchedOrg;
      settings.value = fetchedSettings;
      planAllocations.value = fetchedAllocations as any;

      // Populate form
      if (fetchedSettings) {
        const s = fetchedSettings as any;
        siteTitle.value = s.site_title || "";
        tagline.value = s.tagline || "";
        siteDesc.value = s.site_description || "";
        timezone.value = s.timezone || "UTC";
        location.value = s.location || "";
        country.value = s.country || "";
        currency.value = s.currency || "";
        industry.value = s.industry || "";
        logoUrl.value = s.logo_url || "";
        favicon.value = s.favicon || "";
        language.value = s.language || "en";
      }

      results.status = "ok";
      results.form = {
        siteTitle: siteTitle.value,
        tagline: tagline.value,
        timezone: timezone.value,
        country: country.value,
        currency: currency.value,
      };
    } catch (e: any) {
      console.error("Failed to load settings data", e);
      fetchError.value = e.message || String(e);
      results.status = "error";
      results.caught = String(e);
    }

    debugInfo.value = results;
  });


  const getPlanDetails = (plan: string) => {
    switch (plan?.toUpperCase()) {
      case "BASIC": return { name: "Basic", profiles: 1, team: 0, apps: "Unlimited", deploy: true, color: "linear-gradient(135deg, #3b82f6, #2dd4bf)" };
      case "PRO": return { name: "Pro", profiles: 2, team: 2, apps: "Unlimited", deploy: true, color: "linear-gradient(135deg, #8b5cf6, #ec4899)" };
      case "BUSINESS": return { name: "Business", profiles: 10, team: 10, apps: "Unlimited", deploy: true, color: "linear-gradient(135deg, #f59e0b, #ef4444)" };
      case "FREE":
      default:
        return { name: "FREE", profiles: 1, team: 0, apps: "Default Only", deploy: false, color: "linear-gradient(135deg, #64748b, #94a3b8)" };
    }
  };

  // If status is not active, fallback to FREE effective plan
  const effectivePlan = (!ctx.license.value || !["active", "grace"].includes(ctx.license.value.status))
    ? "FREE"
    : (ctx.license.value.plan || "FREE");

  const planDetails = getPlanDetails(effectivePlan);
  const isTrial = ctx.license.value?.status === "trial";

  const formatDate = (timestamp: number) => {
    if (!timestamp) return "N/A";
    return new Date(timestamp * 1000).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  };

  const handleAssignPlan = $(async (profileId: string, targetPlan: string) => {
    assigningProfile.value = profileId;
    try {
      await invoke("assign_profile_plan", { profileId, targetPlan });
      // Refresh allocations and profiles
      const updatedAllocations = await invoke("get_plan_allocations");
      planAllocations.value = updatedAllocations as any;
      const updatedProfiles = await invoke("get_projects");
      ctx.profiles.value = updatedProfiles as any;
      saveMessage.value = { type: "success", text: "Workspace plan updated." };
    } catch (e: any) {
      saveMessage.value = { type: "error", text: e.toString() };
    } finally {
      assigningProfile.value = null;
      setTimeout(() => { saveMessage.value = null; }, 3000);
    }
  });

  return (
    <>
      <style>{`
        .premium-card {
          border-radius: 1rem;
          padding: 2rem;
          color: white;
          box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1);
          position: relative;
          overflow: hidden;
          margin-bottom: 2rem;
        }
        .premium-card::after {
          content: '';
          position: absolute;
          top: 0; right: 0; bottom: 0; left: 0;
          background: linear-gradient(180deg, rgba(255,255,255,0.15) 0%, rgba(255,255,255,0) 100%);
          pointer-events: none;
        }
        .stat-card {
          padding: 1.5rem;
          border: 1px solid var(--border);
          border-radius: 0.75rem;
          background: var(--surface-2);
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
          transition: transform 0.2s, box-shadow 0.2s;
        }
        .stat-card:hover {
          transform: translateY(-2px);
          box-shadow: var(--shadow-sm);
        }
        .stat-icon {
          width: 2rem;
          height: 2rem;
          border-radius: 0.5rem;
          background: var(--muted);
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--text-primary);
          margin-bottom: 0.5rem;
        }
      `}</style>

      {loading ? (
        <div style="display:flex;align-items:center;justify-content:center;height:12rem;color:var(--text-secondary);">Loading...</div>
      ) : (
        <section class="profile-main">
          <div class="form-wrapper">
            <div class="form-card">
              <div class="tab-list">
                <button type="button" class={`tab-trigger ${activeTab.value === "general" ? "active" : ""}`} onClick$={() => { activeTab.value = "general"; }}>General</button>
                <button type="button" class={`tab-trigger ${activeTab.value === "plan" ? "active" : ""}`} onClick$={() => { activeTab.value = "plan"; }}>Plan & Billing</button>
                <button type="button" class={`tab-trigger ${activeTab.value === "workspace" ? "active" : ""}`} onClick$={() => { activeTab.value = "workspace"; }}>Workspace</button>
              </div>

              {activeTab.value === "plan" ? (
                <div class="tab-panel">

                  {/* Hero Plan Card */}
                  <div class="premium-card" style={{ background: planDetails.color }}>
                    <div style="display:flex; justify-content: space-between; align-items: flex-start; position: relative; z-index: 10;">
                      <div>
                        <div style="font-size:0.875rem; text-transform:uppercase; letter-spacing:0.05em; opacity:0.9; margin-bottom:0.25rem;">Current Plan</div>
                        <h2 style="font-size:2.5rem; font-weight:700; margin:0; line-height:1;">{planDetails.name}</h2>
                      </div>

                      {/* Billing Date */}
                      <div style="text-align: right; background: rgba(0,0,0,0.2); padding: 0.75rem 1rem; border-radius: 0.75rem; backdrop-filter: blur(4px);">
                        <div style="font-size:0.75rem; text-transform:uppercase; letter-spacing:0.05em; opacity:0.8; margin-bottom:0.25rem; display:flex; align-items:center; justify-content:flex-end; gap:0.375rem;">
                          <LuCalendarClock class="w-3.5 h-3.5" />
                          {isTrial ? "Trial Expires" : "Next Billing Date"}
                        </div>
                        <div style="font-size:1.125rem; font-weight:600;">
                          {formatDate(org.value?.subscription_expires_at)}
                        </div>
                      </div>
                    </div>

                    {isTrial && org.value?.subscription_expires_at && (
                      <div style="margin-top: 2rem; padding:1rem 1.25rem; background:rgba(255,255,255,0.15); border:1px solid rgba(255,255,255,0.2); border-radius:0.75rem; backdrop-filter: blur(8px); display:flex; align-items:center; gap:0.75rem; z-index: 10; position:relative;">
                        <LuAlertCircle class="w-5 h-5 flex-shrink-0" />
                        <div style="font-size:0.9375rem; font-weight:500;">
                          Your {planDetails.name} trial ends soon. You will be automatically downgraded to the FREE tier unless you upgrade.
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Workspace Allocations */}
                  <div style="margin-bottom: 2.5rem;">
                    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:1rem;">
                      <h3 style="font-size:1.125rem; font-weight:600; color:var(--text-primary); margin:0;">Workspace Plan Allocation</h3>
                      {planAllocations.value && (
                        <div style="font-size:0.875rem; color:var(--text-secondary); background:var(--bg-card-hover); padding:0.25rem 0.75rem; border-radius:1rem;">
                          {planAllocations.value.used_slots} of {planAllocations.value.total_slots} {planAllocations.value.current_plan} slots used
                        </div>
                      )}
                    </div>
                    
                    <div style="background:var(--bg-card); border:1px solid var(--border-color); border-radius:0.75rem; overflow:hidden;">
                      {ctx.profiles.value.map(p => {
                        const isPro = (p.allocated_plan || "FREE").toUpperCase() !== "FREE";
                        const now = Date.now() / 1000;
                        const locked = p.plan_allocated_at && (now - p.plan_allocated_at < 2592000);
                        const daysLeft = locked ? Math.ceil((2592000 - (now - p.plan_allocated_at!)) / 86400) : 0;
                        const isAssigning = assigningProfile.value === p.id;
                        const isActive = ctx.activeProfileId.value === p.id;
                        
                        return (
                          <div key={p.id} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"1rem 1.25rem", borderBottom:"1px solid var(--border-color)", opacity: isActive ? 1 : 0.5 }}>
                            <div style="display:flex; align-items:center; gap:0.75rem;">
                              <div style="width:2.5rem; height:2.5rem; border-radius:0.5rem; background:var(--bg-card-hover); display:flex; align-items:center; justify-content:center; font-weight:600; color:var(--text-primary); overflow:hidden;">
                                {p.avatar_url ? (
                                  <img src={p.avatar_url} alt={p.title} width="40" height="40" style="width:100%; height:100%; object-fit:cover;" />
                                ) : (
                                  p.title.charAt(0).toUpperCase()
                                )}
                              </div>
                              <div>
                                <div style="font-weight:500; color:var(--text-primary); display:flex; align-items:center; gap:0.5rem;">
                                  {p.title}
                                  {isActive && <span style="font-size:0.65rem; background:var(--muted); padding:0.125rem 0.375rem; border-radius:1rem; text-transform:uppercase;">Active</span>}
                                </div>
                                <div style="font-size:0.75rem; color:var(--text-secondary); margin-top:0.125rem;">
                                  Currently: <span style={{ fontWeight: 600, color: isPro ? planDetails.color : "var(--text-secondary)" }}>{(p.allocated_plan || "FREE").toUpperCase()}</span>
                                </div>
                              </div>
                            </div>
                            <div>
                              {!isActive ? (
                                <div style="font-size:0.75rem; color:var(--text-secondary);">Switch workspace to manage plan</div>
                              ) : locked ? (
                                <div style="font-size:0.75rem; color:var(--text-secondary); display:flex; align-items:center; gap:0.375rem;" title="Plan was changed recently.">
                                  <LuCalendarClock class="w-3.5 h-3.5" />
                                  Locked ({daysLeft}d)
                                </div>
                              ) : isPro ? (
                                <button
                                  type="button"
                                  onClick$={() => handleAssignPlan(p.id, "FREE")}
                                  disabled={isAssigning}
                                  style="padding:0.375rem 0.75rem; font-size:0.75rem; font-weight:500; border-radius:0.375rem; border:1px solid var(--border-color); background:transparent; color:var(--text-primary); cursor:pointer;"
                                >
                                  {isAssigning ? "..." : "Downgrade to FREE"}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick$={() => {
                                    if (planAllocations.value && planAllocations.value.available_slots > 0) {
                                      handleAssignPlan(p.id, planAllocations.value.current_plan);
                                    } else {
                                      alert("No available premium slots.");
                                    }
                                  }}
                                  disabled={isAssigning || (planAllocations.value?.available_slots === 0)}
                                  style={{
                                    padding:"0.375rem 0.75rem", fontSize:"0.75rem", fontWeight:"500", borderRadius:"0.375rem",
                                    border:"none", cursor:"pointer",
                                    background: planAllocations.value?.available_slots ? planDetails.color : "var(--bg-card-hover)",
                                    color: planAllocations.value?.available_slots ? "white" : "var(--text-secondary)",
                                    opacity: planAllocations.value?.available_slots ? 1 : 0.5
                                  }}
                                >
                                  {isAssigning ? "..." : `Upgrade to ${planDetails.name}`}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {saveMessage.value && (
                      <div class={`save-message ${saveMessage.value.type}`} style="margin-top:1rem;">
                        {saveMessage.value.type === "success" ? <LuCheckCircle2 class="w-4 h-4" /> : <LuAlertCircle class="w-4 h-4" />}
                        {saveMessage.value.text}
                      </div>
                    )}
                  </div>

                  {/* Limits Grid */}
                  <h3 style="font-size:1.125rem; font-weight:600; margin-bottom:1rem; color:var(--text-primary);">Plan Limits</h3>
                  <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:1.25rem; margin-bottom:2.5rem;">
                    <div class="stat-card">
                      <div style="display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.25rem;">
                        <div class="stat-icon" style="margin-bottom: 0;"><LuFolderOpen class="w-5 h-5" /></div>
                        <div style="font-size:0.875rem; font-weight:500; color:var(--text-secondary);">Workspaces Allowed</div>
                      </div>
                      <div style="font-size:1.5rem; font-weight:600; color:var(--text-primary);">{planDetails.profiles}</div>
                    </div>

                    <div class="stat-card">
                      <div style="display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.25rem;">
                        <div class="stat-icon" style="margin-bottom: 0;"><LuUsers class="w-5 h-5" /></div>
                        <div style="font-size:0.875rem; font-weight:500; color:var(--text-secondary);">Team Members</div>
                      </div>
                      <div style="font-size:1.5rem; font-weight:600; color:var(--text-primary);">{planDetails.team}</div>
                    </div>

                    <div class="stat-card">
                      <div style="display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.25rem;">
                        <div class="stat-icon" style="margin-bottom: 0;"><LuCreditCard class="w-5 h-5" /></div>
                        <div style="font-size:0.875rem; font-weight:500; color:var(--text-secondary);">App Installs</div>
                      </div>
                      <div style="font-size:1.5rem; font-weight:600; color:var(--text-primary);">{planDetails.apps}</div>
                    </div>

                    <div class="stat-card">
                      <div style="display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.25rem;">
                        <div class="stat-icon" style="margin-bottom: 0;"><LuRocket class="w-5 h-5" /></div>
                        <div style="font-size:0.875rem; font-weight:500; color:var(--text-secondary);">Deployment</div>
                      </div>
                      <div style="font-size:1.125rem; font-weight:600; display:flex; align-items:center; gap:0.5rem; color:var(--text-primary);">
                        {planDetails.deploy ? <><LuCheckCircle2 style="color:var(--success)" class="w-5 h-5" /> Enabled</> : <><LuAlertCircle style="color:var(--error)" class="w-5 h-5" /> Disabled</>}
                      </div>
                    </div>

                  </div>

                  <div style="display:flex; gap:1rem; align-items:center; padding-top:1.5rem; border-top:1px solid var(--border);">
                    <button class="button-primary" disabled={planDetails.name === "Business"} style="padding: 0.625rem 1.5rem; font-size: 0.9375rem; border-radius: 0.5rem;">
                      Upgrade Plan
                    </button>
                    <button class="button-secondary" style="padding: 0.625rem 1.5rem; font-size: 0.9375rem; border-radius: 0.5rem;">
                      Manage Billing
                    </button>
                  </div>

                </div>
              ) : activeTab.value === "general" ? (
                <div class="tab-panel">
                  <div class="field-group">
                    <form preventdefault:submit onSubmit$={async () => {
                      isSaving.value = true;
                      try {
                        await invoke("update_settings", {
                          data: {
                            site_title: siteTitle.value,
                            tagline: tagline.value,
                            site_description: siteDesc.value,
                            timezone: timezone.value,
                            location: location.value,
                            country: country.value,
                            currency: currency.value,
                            industry: industry.value,
                            logo_url: logoUrl.value,
                            favicon: favicon.value,
                            language: language.value,
                          }
                        });
                        saveMessage.value = { type: "success", text: "Settings saved successfully" };
                        setTimeout(() => { saveMessage.value = null; }, 3000);
                      } catch (e: any) {
                        saveMessage.value = { type: "error", text: String(e) };
                      } finally {
                        isSaving.value = false;
                      }
                    }}>
                      {saveMessage.value && (
                        <div class={`action-message ${saveMessage.value.type}`} style="margin-bottom:1rem;">
                          {saveMessage.value.text}
                        </div>
                      )}

                      <div style="display:grid; grid-template-columns:1fr 1fr; gap:1.5rem; max-width:800px; margin-bottom:1.5rem;">
                        <div class="field-group">
                          <label class="field-label">Site Title</label>
                          <input class="text-input" style={{ padding: "0.5rem 0.75rem", boxSizing: "border-box", height: "36px" }} value={siteTitle.value} onInput$={(e) => siteTitle.value = (e.target as HTMLInputElement).value} placeholder="My Awesome Business" />
                        </div>
                        <div class="field-group">
                          <label class="field-label">Tagline</label>
                          <input class="text-input" style={{ padding: "0.5rem 0.75rem", boxSizing: "border-box", height: "36px" }} value={tagline.value} onInput$={(e) => tagline.value = (e.target as HTMLInputElement).value} placeholder="We do awesome things" />
                        </div>
                      </div>

                      <div style="display:grid; grid-template-columns:1fr 1fr; gap:1.5rem; max-width:800px; margin-bottom:1.5rem;">
                        <div class="field-group">
                          <label class="field-label">Logo URL</label>
                          <input class="text-input" style={{ padding: "0.5rem 0.75rem", boxSizing: "border-box", height: "36px" }} value={logoUrl.value} onInput$={(e) => logoUrl.value = (e.target as HTMLInputElement).value} placeholder="https://example.com/logo.png" />
                        </div>
                        <div class="field-group">
                          <label class="field-label">Favicon URL</label>
                          <input class="text-input" style={{ padding: "0.5rem 0.75rem", boxSizing: "border-box", height: "36px" }} value={favicon.value} onInput$={(e) => favicon.value = (e.target as HTMLInputElement).value} placeholder="https://example.com/favicon.ico" />
                        </div>
                      </div>

                      <div class="field-group" style="max-width:800px; margin-bottom:1.5rem;">
                        <label class="field-label">Site Description</label>
                        <textarea class="text-area" style={{ padding: "0.5rem 0.75rem", boxSizing: "border-box" }} rows={3} value={siteDesc.value} onInput$={(e) => siteDesc.value = (e.target as HTMLTextAreaElement).value} placeholder="A short description of your business for SEO..." />
                      </div>

                      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:1.5rem; max-width:800px; margin-bottom:1.5rem;">
                        <div class="field-group">
                          <label class="field-label">Country</label>
                          <select class="text-input" style={{ padding: "0.5rem 0.75rem", boxSizing: "border-box", height: "36px" }} value={country.value} onChange$={(e) => country.value = (e.target as HTMLSelectElement).value}>
                            <option value="">Select Country</option>
                            <option value="US">United States</option>
                            <option value="UK">United Kingdom</option>
                            <option value="IN">India</option>
                            <option value="FR">France</option>
                            <option value="UAE">United Arab Emirates</option>
                            <option value="AU">Australia</option>
                            <option value="CA">Canada</option>
                            <option value="DE">Germany</option>
                          </select>
                        </div>
                        <div class="field-group">
                          <label class="field-label">Location</label>
                          <input class="text-input" style={{ padding: "0.5rem 0.75rem", boxSizing: "border-box", height: "36px" }} value={location.value} onInput$={(e) => location.value = (e.target as HTMLInputElement).value} placeholder="City, State" />
                        </div>
                        <div class="field-group">
                          <label class="field-label">Timezone</label>
                          <div style={{ height: "36px" }}>
                            <TimezoneSelect value={timezone.value} onTimezoneChange$={(v) => timezone.value = v} />
                          </div>
                        </div>
                        <div class="field-group">
                          <label class="field-label">Industry</label>
                          <select class="text-input" style={{ padding: "0.5rem 0.75rem", boxSizing: "border-box", height: "36px" }} value={industry.value} onChange$={(e) => industry.value = (e.target as HTMLSelectElement).value}>
                            <option value="">Select Industry</option>
                            <option value="ecommerce">E-commerce</option>
                            <option value="saas">SaaS / Software</option>
                            <option value="agency">Agency / Consulting</option>
                            <option value="retail">Retail</option>
                            <option value="healthcare">Healthcare</option>
                            <option value="medicines">Medicines / Pharmacy</option>
                            <option value="education">Education</option>
                            <option value="finance">Finance / Fintech</option>
                            <option value="real_estate">Real Estate</option>
                            <option value="other">Other</option>
                          </select>
                        </div>
                      </div>

                      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:1.5rem; max-width:800px; margin-bottom:2rem;">
                        <div class="field-group">
                          <label class="field-label">Currency</label>
                          <select class="text-input" style={{ padding: "0.5rem 0.75rem", boxSizing: "border-box", height: "36px" }} value={currency.value} onChange$={(e) => currency.value = (e.target as HTMLSelectElement).value}>
                            <option value="">Select Currency</option>
                            <option value="USD">USD ($)</option>
                            <option value="EUR">EUR (€)</option>
                            <option value="GBP">GBP (£)</option>
                            <option value="INR">INR (₹)</option>
                            <option value="AED">AED (د.إ)</option>
                          </select>
                        </div>
                        <div class="field-group">
                          <label class="field-label">Language</label>
                          <select class="text-input" style={{ padding: "0.5rem 0.75rem", boxSizing: "border-box", height: "36px" }} value={language.value} onChange$={(e) => language.value = (e.target as HTMLSelectElement).value}>
                            <option value="en">English</option>
                            <option value="es">Spanish</option>
                            <option value="fr">French</option>
                            <option value="hi">Hindi</option>
                          </select>
                        </div>
                      </div>

                      <div class="form-footer" style="max-width:800px;">
                        <button type="submit" class="button-primary" disabled={isSaving.value} style="height: 2rem; padding: 0 1rem; border-radius: 0.375rem;">
                          {isSaving.value ? "Saving..." : "Save Settings"}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              ) : (
                <div class="tab-panel">
                  <div class="field-group">
                    <h2 style="font-size:1.25rem; font-weight:600; margin-bottom:1.5rem; display:flex; align-items:center; gap:0.5rem;">
                      <LuBuilding class="w-5 h-5" /> Workspace Details
                    </h2>

                    <div class="field-group" style="max-width: 500px;">
                      <label class="field-label">Organization Name</label>
                      <input class="text-input" value={org.value?.name || ""} disabled style="background:var(--surface-2);" />
                      <p class="form-hint">Organization rename is not available yet.</p>
                    </div>

                    <div class="field-group" style="margin-top:4rem;">
                      <h3 style="font-size:1rem; font-weight:600; color:var(--error); margin-bottom:1rem;">Danger Zone</h3>
                      <div style="padding:1.5rem; border:1px solid rgba(239,68,68,0.3); border-radius:0.75rem; background:rgba(239,68,68,0.05); display:flex; justify-content:space-between; align-items:center;">
                        <div>
                          <div style="font-weight:600; color:var(--text-primary); margin-bottom:0.25rem;">Delete Workspace</div>
                          <div style="font-size:0.875rem; color:var(--text-secondary);">Permanently remove your workspace and all its contents. This cannot be undone.</div>
                        </div>
                        <button class="button-danger" disabled style="padding: 0.5rem 1rem; border-radius: 0.5rem;">Delete Workspace</button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}
      {/* ── Settings Debug Panel (remove after fix) ─────────────────────── */}
      <div style={{
        position: "fixed", bottom: "1rem", right: "1rem", zIndex: 9999,
        fontFamily: "monospace", fontSize: "11px",
      }}>
        {/* Toggle badge */}
        <button
          type="button"
          onClick$={() => { debugOpen.value = !debugOpen.value; }}
          style={{
            background: debugInfo.value.status === "error" ? "#ef4444"
              : debugInfo.value.status === "ok" ? "#22c55e" : "#f59e0b",
            color: "white", border: "none", borderRadius: "1rem",
            padding: "0.35rem 0.75rem", cursor: "pointer", fontWeight: 600,
            fontSize: "11px", boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
          }}
        >
          ⚙ settings debug [{debugInfo.value.status ?? "idle"}]
        </button>

        {/* Expanded overlay */}
        {debugOpen.value && (
          <div style={{
            position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)",
            zIndex: 10000, overflow: "auto", padding: "1rem",
          }}>
            <div style={{
              background: "#1e1e1e", border: "1px solid #333", borderRadius: "0.75rem",
              padding: "1rem", maxWidth: "600px", margin: "0 auto",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.75rem" }}>
                <strong style={{ color: "#fff", fontSize: "13px" }}>Settings Debug</strong>
                <button
                  type="button"
                  onClick$={() => { debugOpen.value = false; }}
                  style={{ background: "transparent", border: "none", color: "#aaa", cursor: "pointer", fontSize: "16px" }}
                >✕</button>
              </div>

              {/* Quick summary row */}
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}>
                {["get_organization","get_settings","get_plan_allocations"].map(cmd => {
                  const r = (debugInfo.value as any)[cmd];
                  const color = !r ? "#666" : r.ok ? "#22c55e" : "#ef4444";
                  const label = !r ? "?" : r.ok ? "✓" : "✗";
                  return (
                    <span key={cmd} style={{
                      background: "#2a2a2a", border: `1px solid ${color}`,
                      color, padding: "0.2rem 0.5rem", borderRadius: "0.375rem",
                    }}>
                      {label} {cmd.replace("get_","").replace("_"," ")}
                    </span>
                  );
                })}
              </div>

              {/* Full JSON dump */}
              <pre style={{
                color: "#d4d4d4", background: "#111", padding: "0.75rem",
                borderRadius: "0.5rem", overflow: "auto", maxHeight: "60vh",
                fontSize: "10px", whiteSpace: "pre-wrap", wordBreak: "break-all",
                margin: 0,
              }}>
                {JSON.stringify(debugInfo.value, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </div>
      {/* ── end Settings Debug Panel ─────────────────────────────────────── */}
    </>
  );
});

export const head: DocumentHead = {
  title: "Settings | BusinessKit",
};
