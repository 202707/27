// src/components/settings/PlanBillingTab.tsx
//
// Plan & Billing settings tab panel (subscription summary, workspace slot allocation, plan limits).

import { component$, useSignal, useStylesScoped$, $, type PropFunction } from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { LuCreditCard, LuCheckCircle2, LuAlertCircle, LuRocket, LuUsers, LuFolderOpen, LuCalendarClock, LuInfo } from "@qwikest/icons/lucide";
import { useAppContext } from "~/lib/app-context";
import { FORM_CONTROLS_CSS } from "./settings-styles";

export interface PlanAllocations {
  total_slots: number;
  used_slots: number;
  available_slots: number;
  current_plan: string;
  expires_at?: number | null;
  subscription_status?: string;
  previous_plan?: string | null;
  started_at?: number | null;
  ended_at?: number | null;
  cancel_at_period_end?: boolean;
  was_trial?: boolean;
}

interface PlanBillingTabProps {
  org: any | null;
  planAllocations: PlanAllocations | null;
  isOrgAdminOrOwner: boolean;
  onAllocationsUpdated$: PropFunction<(allocations: PlanAllocations) => void>;
}

const PLAN_STYLES = `
${FORM_CONTROLS_CSS}

.premium-card {
  border-radius: 1rem;
  padding: 1.75rem;
  color: white;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1);
  position: relative;
  overflow: hidden;
  margin-bottom: 2rem;
  width: 100%;
  box-sizing: border-box;
}

.premium-card::after {
  content: '';
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.15) 0%, rgba(255, 255, 255, 0) 100%);
  pointer-events: none;
}

.plan-hero-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  position: relative;
  z-index: 10;
  flex-wrap: wrap;
  gap: 1rem;
}

.plan-hero-title-group {
  min-width: 160px;
}

.plan-hero-subtitle {
  font-size: 0.875rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  opacity: 0.9;
  margin-bottom: 0.25rem;
}

.plan-hero-title {
  font-size: clamp(2rem, 5cqw, 2.5rem);
  font-weight: 700;
  margin: 0;
  line-height: 1.1;
}

.plan-hero-billing {
  text-align: right;
  background: rgba(0, 0, 0, 0.2);
  padding: 0.75rem 1rem;
  border-radius: 0.75rem;
  backdrop-filter: blur(4px);
  box-sizing: border-box;
}

.plan-hero-billing-label {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  opacity: 0.8;
  margin-bottom: 0.25rem;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.375rem;
}

.plan-hero-billing-val {
  font-size: 1.125rem;
  font-weight: 600;
}

.plan-info-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.25rem;
  height: 1.25rem;
  padding: 0;
  margin-left: 0.125rem;
  border: none;
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.14);
  color: inherit;
  cursor: pointer;
  transition: background 0.15s ease, opacity 0.15s ease;
}

.plan-info-btn:hover {
  background: rgba(255, 255, 255, 0.28);
}

.plan-info-card {
  margin-top: 1rem;
  padding: 0.75rem 1rem;
  background: rgba(0, 0, 0, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 0.75rem;
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  gap: 0.625rem;
  font-size: 0.875rem;
  position: relative;
  z-index: 10;
  box-sizing: border-box;
}

.plan-info-card-body {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.5rem;
  line-height: 1.4;
}

.plan-trial-banner {
  margin-top: 1.5rem;
  padding: 1rem 1.25rem;
  background: rgba(255, 255, 255, 0.15);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 0.75rem;
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  gap: 0.75rem;
  z-index: 10;
  position: relative;
  box-sizing: border-box;
}

.workspace-alloc-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1rem;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.workspace-alloc-list {
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 0.75rem;
  overflow: hidden;
  width: 100%;
  box-sizing: border-box;
}

.workspace-alloc-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid var(--border);
  flex-wrap: wrap;
  gap: 0.75rem;
  box-sizing: border-box;
}

.workspace-alloc-item:last-child {
  border-bottom: none;
}

.workspace-alloc-left {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-width: 0;
  flex: 1 1 200px;
}

.workspace-alloc-right {
  flex-shrink: 0;
  display: flex;
  align-items: center;
}

.stat-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 1.25rem;
  margin-bottom: 2.5rem;
  width: 100%;
  box-sizing: border-box;
}

.stat-card {
  padding: 1.25rem 1.5rem;
  border: 1px solid var(--border);
  border-radius: 0.75rem;
  background: var(--surface-2);
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  transition: transform 0.2s, box-shadow 0.2s;
  box-sizing: border-box;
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
  flex-shrink: 0;
}

.plan-footer-actions {
  display: flex;
  gap: 1rem;
  align-items: center;
  padding-top: 1.5rem;
  border-top: 1px solid var(--border);
  flex-wrap: wrap;
}

.workspace-upgrade-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 0.375rem;
  font-weight: 600;
  padding: 0.375rem 0.75rem;
  font-size: 0.75rem;
  line-height: 1.25;
  color: #ffffff;
  cursor: pointer;
  transition: opacity 0.15s ease;
}

.workspace-upgrade-btn:disabled,
.workspace-upgrade-btn.is-disabled {
  background: var(--surface-3, var(--muted)) !important;
  color: var(--text-primary) !important;
  border: 1px solid var(--border);
  cursor: not-allowed;
  opacity: 0.65;
}

@media (max-width: 768px) {
  .premium-card {
    padding: 1.25rem;
  }
  .stat-card-grid {
    grid-template-columns: 1fr;
    gap: 0.75rem;
  }
}
`;

function getPlanDetails(plan: string) {
  switch (plan?.toUpperCase()) {
    case "BASIC":
      return { name: "Basic", profiles: 1, team: 0, apps: "Unlimited", deploy: true, color: "linear-gradient(135deg, #3b82f6, #2dd4bf)" };
    case "PRO":
      return { name: "Pro", profiles: 2, team: 2, apps: "Unlimited", deploy: true, color: "linear-gradient(135deg, #8b5cf6, #ec4899)" };
    case "BUSINESS":
      return { name: "Business", profiles: 10, team: 10, apps: "Unlimited", deploy: true, color: "linear-gradient(135deg, #f59e0b, #ef4444)" };
    case "FREE":
    default:
      return { name: "FREE", profiles: 1, team: 0, apps: "Default Only", deploy: false, color: "linear-gradient(135deg, #64748b, #94a3b8)" };
  }
}

function normalizeUnixSeconds(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val) && val > 0) {
    return val > 100_000_000_000 ? Math.floor(val / 1000) : val;
  }
  if (typeof val === "string" && val.trim()) {
    const asNum = Number(val);
    if (Number.isFinite(asNum) && asNum > 0) {
      return asNum > 100_000_000_000 ? Math.floor(asNum / 1000) : asNum;
    }
    const parsedMs = Date.parse(val);
    if (Number.isFinite(parsedMs) && parsedMs > 0) {
      return Math.floor(parsedMs / 1000);
    }
  }
  return null;
}

function formatDate(timestamp: number) {
  if (!timestamp) return "N/A";
  return new Date(timestamp * 1000).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
}

export const PlanBillingTab = component$<PlanBillingTabProps>(({
  org,
  planAllocations,
  isOrgAdminOrOwner,
  onAllocationsUpdated$,
}) => {
  useStylesScoped$(PLAN_STYLES);

  const ctx = useAppContext();
  const assigningProfile = useSignal<string | null>(null);
  const actionMessage = useSignal<{ type: "success" | "error"; text: string } | null>(null);
  const showPlanInfo = useSignal(false);

  const licStatus = (
    planAllocations?.subscription_status ||
    ctx.license.value?.status ||
    org?.subscription_status ||
    ""
  ).toLowerCase();
  const isLicActive = licStatus === "active" || licStatus === "grace" || licStatus === "trial";
  const orgPlan = (org?.plan && org.plan.toLowerCase() !== "starter" ? org.plan : "").trim().toUpperCase();
  const globalPlan = (planAllocations?.current_plan || ctx.license.value?.plan || orgPlan || "FREE").trim().toUpperCase();
  const activeProfile = ctx.profiles.value.find((p) => p.id === ctx.activeProfileId.value);
  const profileAllocatedPlan = (activeProfile?.allocated_plan || "").trim().toUpperCase();

  const subscriptionPlan = isLicActive && globalPlan !== "" && globalPlan !== "FREE"
    ? globalPlan
    : (planAllocations?.current_plan || "FREE");
  const subscriptionPlanDetails = getPlanDetails(subscriptionPlan);

  const effectivePlan = globalPlan === "FREE"
    ? "FREE"
    : profileAllocatedPlan !== ""
      ? (profileAllocatedPlan === "FREE" ? "FREE" : (isLicActive ? profileAllocatedPlan : "FREE"))
      : (isLicActive && globalPlan !== "" && globalPlan !== "FREE" ? globalPlan : "FREE");

  const displayPlanDetails = isLicActive && subscriptionPlan !== "FREE"
    ? subscriptionPlanDetails
    : getPlanDetails(effectivePlan);
  const isTrial = licStatus === "trial" || org?.subscription_status?.toLowerCase() === "trial" || ctx.license.value?.status?.toLowerCase() === "trial";

  const nowSec = Date.now() / 1000;
  const planStartedAt =
    normalizeUnixSeconds(planAllocations?.started_at) ??
    normalizeUnixSeconds(org?.created_at);
  const hasStartDate = planStartedAt !== null && planStartedAt > 0;
  const subExpiresAt =
    normalizeUnixSeconds(planAllocations?.ended_at) ??
    normalizeUnixSeconds(planAllocations?.expires_at) ??
    normalizeUnixSeconds(ctx.license.value?.expires_at) ??
    normalizeUnixSeconds(org?.subscription_expires_at);
  const hasExpiryDate = subExpiresAt !== null && subExpiresAt > 0;
  const hasFutureSub = Boolean(subExpiresAt !== null && subExpiresAt > nowSec);
  const isScheduledCancel =
    Boolean(planAllocations?.cancel_at_period_end) ||
    (licStatus === "grace" && hasFutureSub) ||
    (licStatus === "cancelled" && hasFutureSub);
  const wasTrial = Boolean(planAllocations?.was_trial) || isTrial;
  const isEndedStatus =
    licStatus === "expired" ||
    licStatus === "cancelled" ||
    licStatus === "inactive" ||
    licStatus === "past_due";
  const isPlanEnded =
    !hasFutureSub &&
    (displayPlanDetails.name === "FREE" || !isLicActive) &&
    (hasExpiryDate || isEndedStatus);

  const rawPreviousPlan = (
    planAllocations?.previous_plan ||
    (orgPlan && orgPlan !== "FREE" ? orgPlan : "") ||
    (ctx.license.value?.plan && ctx.license.value.plan.trim().toUpperCase() !== "FREE" ? ctx.license.value.plan : "")
  ).trim().toUpperCase();
  const endedPlanName =
    rawPreviousPlan && rawPreviousPlan !== "FREE" && rawPreviousPlan !== "STARTER"
      ? getPlanDetails(rawPreviousPlan).name
      : null;

  const billingLabel = isPlanEnded
    ? wasTrial
      ? hasExpiryDate ? "Trial Ended" : "Trial Status"
      : licStatus === "cancelled"
        ? hasExpiryDate ? "Cancelled · Ended" : "Billing Status"
        : hasExpiryDate ? "Ended On" : "Billing Status"
    : displayPlanDetails.name === "FREE"
      ? "Billing Status"
      : isTrial
        ? hasFutureSub ? "Trial Active Till" : "Trial Ended"
        : isScheduledCancel && hasFutureSub
          ? "Ends On"
          : hasFutureSub
            ? "Active Till"
            : hasExpiryDate
              ? "Ended On"
              : "Active Till";

  const billingValue = isPlanEnded
    ? hasExpiryDate
      ? formatDate(subExpiresAt!)
      : licStatus === "cancelled"
        ? "Cancelled"
        : "Ended"
    : displayPlanDetails.name === "FREE"
      ? "Free Tier"
      : hasExpiryDate
        ? formatDate(subExpiresAt!)
        : "Active";

  const endedBannerText = (() => {
    if (!isPlanEnded) return null;
    const planLabel = endedPlanName ? `${endedPlanName} ` : "";
    if (wasTrial) {
      return hasExpiryDate
        ? `Your ${planLabel}trial ended on ${formatDate(subExpiresAt!)}. You are currently on the FREE tier.`
        : `Your ${planLabel}trial has ended. You are currently on the FREE tier.`;
    }
    const statusPhrase = licStatus === "cancelled" ? "was cancelled and ended" : "ended";
    return hasExpiryDate
      ? `Your ${planLabel}plan ${statusPhrase} on ${formatDate(subExpiresAt!)}. You are currently on the FREE tier.`
      : `Your ${planLabel}subscription ${licStatus === "cancelled" ? "was cancelled and has ended" : "has ended"}. You are currently on the FREE tier.`;
  })();

  const handleAssignPlan = $(async (profileId: string, targetPlan: string) => {
    assigningProfile.value = profileId;
    try {
      await invoke("assign_profile_plan", { profileId, targetPlan });
      const updatedAllocations = await invoke<PlanAllocations>("get_plan_allocations");
      await onAllocationsUpdated$(updatedAllocations);
      const updatedProfiles = await invoke("get_projects");
      ctx.profiles.value = updatedProfiles as any;
      actionMessage.value = { type: "success", text: "Workspace plan updated." };
    } catch (e: any) {
      actionMessage.value = { type: "error", text: e.toString() };
    } finally {
      assigningProfile.value = null;
      setTimeout(() => { actionMessage.value = null; }, 3000);
    }
  });

  return (
    <div class="tab-panel">
      {/* Hero Plan Card */}
      <div class="premium-card" style={{ background: displayPlanDetails.color }}>
        <div class="plan-hero-header">
          <div class="plan-hero-title-group">
            <div class="plan-hero-subtitle">Subscription Plan</div>
            <h2 class="plan-hero-title">{displayPlanDetails.name}</h2>
          </div>

          <div class="plan-hero-billing">
            <div class="plan-hero-billing-label">
              <LuCalendarClock class="w-3.5 h-3.5" />
              {billingLabel}
              {hasStartDate && (
                <button
                  type="button"
                  class="plan-info-btn"
                  aria-label="Plan start date info"
                  aria-expanded={showPlanInfo.value}
                  title={`Started on ${formatDate(planStartedAt!)}`}
                  onClick$={() => {
                    showPlanInfo.value = !showPlanInfo.value;
                  }}
                >
                  <LuInfo class="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div class="plan-hero-billing-val">
              {billingValue}
            </div>
          </div>
        </div>

        {showPlanInfo.value && hasStartDate && (
          <div class="plan-info-card">
            <LuInfo class="w-4 h-4 flex-shrink-0" />
            <div class="plan-info-card-body">
              <span>
                Plan started on <strong>{formatDate(planStartedAt!)}</strong>
              </span>
              {hasExpiryDate && (
                <span>
                  {" · "}
                  {isPlanEnded ? "Ended on" : isScheduledCancel ? "Ends on" : "Valid till"}{" "}
                  <strong>{formatDate(subExpiresAt!)}</strong>
                </span>
              )}
            </div>
          </div>
        )}

        {isTrial && hasFutureSub && (
          <div class="plan-trial-banner">
            <LuAlertCircle class="w-5 h-5 flex-shrink-0" />
            <div style="font-size:0.9375rem; font-weight:500;">
              Your {displayPlanDetails.name} trial ends soon. You will be automatically downgraded to the FREE tier unless you upgrade.
              {hasStartDate && (
                <div style="font-size:0.8125rem; opacity:0.88; margin-top:0.25rem; font-weight:400;">
                  Started on {formatDate(planStartedAt!)}
                </div>
              )}
            </div>
          </div>
        )}

        {!isTrial && isScheduledCancel && hasFutureSub && hasExpiryDate && (
          <div class="plan-trial-banner">
            <LuInfo class="w-5 h-5 flex-shrink-0" />
            <div style="font-size:0.9375rem; font-weight:500;">
              Your {displayPlanDetails.name} subscription has been cancelled and will end on {formatDate(subExpiresAt!)}. You will be downgraded to the FREE tier after that date.
              {hasStartDate && (
                <div style="font-size:0.8125rem; opacity:0.88; margin-top:0.25rem; font-weight:400;">
                  Started on {formatDate(planStartedAt!)}
                </div>
              )}
            </div>
          </div>
        )}

        {endedBannerText && (
          <div class="plan-trial-banner">
            <LuInfo class="w-5 h-5 flex-shrink-0" />
            <div style="font-size:0.9375rem; font-weight:500;">
              {endedBannerText}
              {hasStartDate && (
                <div style="font-size:0.8125rem; opacity:0.88; margin-top:0.25rem; font-weight:400;">
                  Started on {formatDate(planStartedAt!)}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Workspace Allocations */}
      <div style="margin-bottom: 2.5rem; width: 100%;">
        <div class="workspace-alloc-header">
          <h3 style="font-size:1.125rem; font-weight:600; color:var(--text-primary); margin:0;">Workspace Plan Allocation</h3>
          {planAllocations && (
            <div style="font-size:0.875rem; color:var(--text-secondary); background:var(--muted); padding:0.25rem 0.75rem; border-radius:1rem;">
              {planAllocations.used_slots} of {planAllocations.total_slots} {planAllocations.current_plan} slots used
            </div>
          )}
        </div>

        <div class="workspace-alloc-list">
          {ctx.profiles.value
            .filter((p) => !org?.id || !p.organization_id || p.organization_id === org.id)
            .map((p) => {
              const isProfPaid = (p.allocated_plan || "FREE").toUpperCase() !== "FREE";
              const now = Date.now() / 1000;
              const locked = isProfPaid && Boolean(p.plan_allocated_at && (now - p.plan_allocated_at < 2592000));
              const daysLeft = locked ? Math.ceil((2592000 - (now - p.plan_allocated_at!)) / 86400) : 0;
              const isAssigning = assigningProfile.value === p.id;
              const isActive = ctx.activeProfileId.value === p.id;
              const currentTier = (planAllocations?.current_plan || subscriptionPlan || "").toUpperCase();
              const targetPlanName = currentTier && currentTier !== "FREE" ? currentTier : "PRO";
              const targetPlanDetails = getPlanDetails(targetPlanName);
              const hasAvailableSlots = Boolean(planAllocations && planAllocations.available_slots > 0);

              return (
                <div key={p.id} class="workspace-alloc-item" style={{ opacity: isActive ? 1 : 0.85 }}>
                  <div class="workspace-alloc-left">
                    <div style="width:2.5rem; height:2.5rem; border-radius:0.5rem; background:var(--muted); display:flex; align-items:center; justify-content:center; font-weight:600; color:var(--text-primary); overflow:hidden; flex-shrink:0;">
                      {p.avatar_url ? (
                        <img src={p.avatar_url} alt={p.title} width="40" height="40" style="width:100%; height:100%; object-fit:cover;" />
                      ) : (
                        p.title.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div style="min-width: 0; flex: 1;">
                      <div style="font-weight:500; color:var(--text-primary); display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
                        <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:200px;">{p.title}</span>
                        {isActive && <span style="font-size:0.65rem; background:var(--muted); padding:0.125rem 0.375rem; border-radius:1rem; text-transform:uppercase;">Active</span>}
                      </div>
                      <div style="font-size:0.75rem; color:var(--text-secondary); margin-top:0.125rem;">
                        Currently:{" "}
                        <span style={{ fontWeight: 600, color: isProfPaid ? "var(--accent, #8b5cf6)" : "var(--text-secondary)" }}>
                          {(p.allocated_plan || "FREE").toUpperCase()}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div class="workspace-alloc-right">
                    {!isOrgAdminOrOwner ? (
                      <div style="font-size:0.75rem; color:var(--text-secondary);">Managed by organization admin or owner</div>
                    ) : isProfPaid ? (
                      locked ? (
                        <div style="font-size:0.75rem; color:var(--text-secondary); display:flex; align-items:center; gap:0.375rem;" title="Paid plans can only be changed once every 30 days.">
                          <LuCalendarClock class="w-3.5 h-3.5" />
                          Locked ({daysLeft}d)
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick$={() => handleAssignPlan(p.id, "FREE")}
                          disabled={isAssigning}
                          class="button-secondary"
                          style="padding:0.375rem 0.75rem; font-size:0.75rem;"
                        >
                          {isAssigning ? "..." : "Downgrade to FREE"}
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        onClick$={() => {
                          if (hasAvailableSlots) {
                            handleAssignPlan(p.id, targetPlanName);
                          } else {
                            alert(`No available ${targetPlanDetails.name} slots.`);
                          }
                        }}
                        disabled={isAssigning || !hasAvailableSlots}
                        class={`workspace-upgrade-btn ${!hasAvailableSlots ? "is-disabled" : ""}`}
                        title={!hasAvailableSlots ? `No available ${targetPlanDetails.name} slots.` : `Upgrade workspace to ${targetPlanDetails.name}`}
                        style={{
                          background: hasAvailableSlots ? targetPlanDetails.color : "var(--surface-3, var(--muted))",
                        }}
                      >
                        {isAssigning ? "..." : `Upgrade to ${targetPlanDetails.name}`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
        </div>

        {actionMessage.value && (
          <div class={`action-message ${actionMessage.value.type}`} style="margin-top:1rem;">
            {actionMessage.value.type === "success"
              ? <LuCheckCircle2 class="w-4 h-4 flex-shrink-0" />
              : <LuAlertCircle class="w-4 h-4 flex-shrink-0" />}
            <span>{actionMessage.value.text}</span>
          </div>
        )}
      </div>

      {/* Limits Grid */}
      <h3 style="font-size:1.125rem; font-weight:600; margin-bottom:1rem; color:var(--text-primary);">Plan Limits</h3>
      <div class="stat-card-grid">
        <div class="stat-card">
          <div style="display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.25rem;">
            <div class="stat-icon" style="margin-bottom: 0;"><LuFolderOpen class="w-5 h-5" /></div>
            <div style="font-size:0.875rem; font-weight:500; color:var(--text-secondary);">Workspaces Allowed</div>
          </div>
          <div style="font-size:1.5rem; font-weight:600; color:var(--text-primary);">{displayPlanDetails.profiles}</div>
        </div>

        <div class="stat-card">
          <div style="display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.25rem;">
            <div class="stat-icon" style="margin-bottom: 0;"><LuUsers class="w-5 h-5" /></div>
            <div style="font-size:0.875rem; font-weight:500; color:var(--text-secondary);">Team Members</div>
          </div>
          <div style="font-size:1.5rem; font-weight:600; color:var(--text-primary);">{displayPlanDetails.team}</div>
        </div>

        <div class="stat-card">
          <div style="display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.25rem;">
            <div class="stat-icon" style="margin-bottom: 0;"><LuCreditCard class="w-5 h-5" /></div>
            <div style="font-size:0.875rem; font-weight:500; color:var(--text-secondary);">App Installs</div>
          </div>
          <div style="font-size:1.5rem; font-weight:600; color:var(--text-primary);">{displayPlanDetails.apps}</div>
        </div>

        <div class="stat-card">
          <div style="display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.25rem;">
            <div class="stat-icon" style="margin-bottom: 0;"><LuRocket class="w-5 h-5" /></div>
            <div style="font-size:0.875rem; font-weight:500; color:var(--text-secondary);">Deployment</div>
          </div>
          <div style="font-size:1.125rem; font-weight:600; display:flex; align-items:center; gap:0.5rem; color:var(--text-primary);">
            {displayPlanDetails.deploy
              ? <><LuCheckCircle2 style="color:var(--success)" class="w-5 h-5 flex-shrink-0" /> Enabled</>
              : <><LuAlertCircle style="color:var(--error)" class="w-5 h-5 flex-shrink-0" /> Disabled</>}
          </div>
        </div>
      </div>

      <div class="plan-footer-actions">
        <button type="button" class="button-primary" disabled={displayPlanDetails.name === "Business"}>
          Upgrade Plan
        </button>
        <button type="button" class="button-secondary">
          Manage Billing
        </button>
      </div>
    </div>
  );
});
