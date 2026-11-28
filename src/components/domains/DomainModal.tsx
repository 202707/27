// src/components/domains/DomainModal.tsx
//
// WHAT:  SlideOver form for adding new domains and inspecting/editing existing domains.
//        Patterned 1:1 after LinkModal.tsx with identical spacing, input tokens,
//        haptic feedback, and section structure.
//
// HOW:   Accepts `open: Signal<boolean>` and `editingDomain: Signal<DomainItem | null>`.
//        - Add Mode: Accepts domain input, provides "Fetch" RDAP button to preview/autofill
//          registrar, expiry, logo, IP, and nameservers, or creates domain via `domainsAdd()`.
//        - Edit Mode: Displays nameservers, RDAP statuses, agent notes,
//          and allows modifying auto-renew (manual only), notes, expiry, and prices.
//
// RULES: No routeLoader$, no server$, invoke() IPC only.

import {
  component$,
  useSignal,
  useStore,
  useTask$,
  type Signal,
  type PropFunction,
  $,
  useComputed$,
} from "@builder.io/qwik";
import {
  LuGlobe,
  LuCalendar,
  LuSave,
  LuLoader,
  LuLock,
  LuLink,
  LuFileText,
  LuServer,
  LuShieldCheck,
  LuAlertTriangle,
  LuCpu,
  LuSearch,
  LuExternalLink,
  LuCheck,
  LuFolder,
  LuUpload,
} from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import { MediaPickerModal, type MediaItem } from "~/components/media/MediaPickerModal";
import { MediaModal } from "~/components/media/MediaModal";
import { triggerHaptic } from "~/lib/haptics";
import { useAppContext } from "~/lib/app-context";
import { BRANDFETCH_CLIENT_ID, getRegistrarLogoUrl } from "~/lib/domains";
import { domainsAdd, domainsUpdate, domainsRdapLookup, domainsOpenUrl } from "~/lib/ipc";
import type { DomainItem } from "~/lib/types";

export interface DomainModalProps {
  open: Signal<boolean>;
  editingDomain: Signal<DomainItem | null>;
  onSaved$: PropFunction<(domain: DomainItem) => void>;
}

interface FormState {
  domain: string;
  notes: string;
  registrar_name: string;
  registrar_url: string;
  logo_url: string;
  ip_address: string;
  auto_renew: boolean;
  expires_at_date: string;
  renew_price_dollars: string;
  transfer_price_dollars: string;
}

export const DomainModal = component$<DomainModalProps>((props) => {
  const isEditMode = useComputed$(() => props.editingDomain.value !== null);
  const appCtx = useAppContext();
  const saving = useSignal(false);
  const errorMsg = useSignal<string | null>(null);

  const fetchingRdap = useSignal(false);
  const fetchedNameservers = useSignal<string[]>([]);
  const fetchedStatuses = useSignal<string[]>([]);
  const fetchSuccess = useSignal(false);
  const mediaPickerOpen = useSignal(false);
  const mediaUploadOpen = useSignal(false);

  const form = useStore<FormState>({
    domain: "",
    notes: "",
    registrar_name: "",
    registrar_url: "",
    logo_url: "",
    ip_address: "",
    auto_renew: false,
    expires_at_date: "",
    renew_price_dollars: "",
    transfer_price_dollars: "",
  });

  // Populate form on open / edit change
  useTask$(({ track }) => {
    track(() => props.open.value);
    track(() => props.editingDomain.value);

    errorMsg.value = null;
    fetchingRdap.value = false;
    fetchSuccess.value = false;
    mediaPickerOpen.value = false;
    mediaUploadOpen.value = false;

    const item = props.editingDomain.value;
    if (item) {
      form.domain = item.domain;
      form.notes = item.notes || "";
      form.registrar_name = item.registrar_name || "";
      form.registrar_url = item.registrar_url || "";
      form.logo_url = item.logo_url || "";
      form.ip_address = item.ip_address || "";
      form.auto_renew = item.auto_renew;
      if (item.expires_at) {
        const d = new Date(item.expires_at * 1000);
        form.expires_at_date = d.toISOString().split("T")[0];
      } else {
        form.expires_at_date = "";
      }
      form.renew_price_dollars = item.renew_price ? (item.renew_price / 100).toFixed(2) : "";
      form.transfer_price_dollars = item.transfer_price ? (item.transfer_price / 100).toFixed(2) : "";
      fetchedNameservers.value = item.nameservers || [];
      fetchedStatuses.value = item.rdap_status || [];
    } else {
      form.domain = "";
      form.notes = "";
      form.registrar_name = "";
      form.registrar_url = "";
      form.logo_url = "";
      form.ip_address = "";
      form.auto_renew = false;
      form.expires_at_date = "";
      form.renew_price_dollars = "";
      form.transfer_price_dollars = "";
      fetchedNameservers.value = [];
      fetchedStatuses.value = [];
    }
  });

  // Query RDAP to autofill all fields
  const handleFetchRdap$ = $(async () => {
    if (!form.domain.trim()) {
      errorMsg.value = "Please enter a domain name first.";
      triggerHaptic("light");
      return;
    }

    fetchingRdap.value = true;
    errorMsg.value = null;
    fetchSuccess.value = false;

    try {
      const data = await domainsRdapLookup(form.domain.trim());
      if (data.registrar_name) form.registrar_name = data.registrar_name;
      if (data.registrar_url) form.registrar_url = data.registrar_url;
      if (data.logo_url && !form.logo_url.trim()) form.logo_url = data.logo_url;
      if (data.ip_address) form.ip_address = data.ip_address;
      if (data.expires_at) {
        const d = new Date(data.expires_at * 1000);
        form.expires_at_date = d.toISOString().split("T")[0];
      }
      if (data.renew_price) {
        form.renew_price_dollars = (data.renew_price / 100).toFixed(2);
      }
      if (data.transfer_price) {
        form.transfer_price_dollars = (data.transfer_price / 100).toFixed(2);
      }
      if (data.nameservers) {
        fetchedNameservers.value = data.nameservers;
      }
      if (data.rdap_status) {
        fetchedStatuses.value = data.rdap_status;
      }
      fetchSuccess.value = true;
      triggerHaptic("success");
    } catch (e: any) {
      errorMsg.value = String(e?.message || e || "Failed to fetch RDAP data.");
      triggerHaptic("error");
    } finally {
      fetchingRdap.value = false;
    }
  });

  const handleSave$ = $(async () => {
    errorMsg.value = null;

    if (!form.domain.trim()) {
      errorMsg.value = "Domain name is required.";
      triggerHaptic("error");
      return;
    }

    saving.value = true;
    try {
      const activeStaffId = typeof window !== "undefined" ? localStorage.getItem("pos_active_staff_id") : null;
      const activeProfile = appCtx.profiles.value?.find((p) => p.id === appCtx.activeProfileId.value);
      const activeUserId = activeProfile?.user_id;
      const effectiveActor = (activeStaffId && activeStaffId.trim())
        ? activeStaffId.trim()
        : (activeUserId && activeUserId.trim())
        ? activeUserId.trim()
        : undefined;

      let expiresAtTs: number | undefined = undefined;
      if (form.expires_at_date.trim()) {
        const parsed = new Date(form.expires_at_date).getTime();
        if (!isNaN(parsed)) {
          expiresAtTs = Math.floor(parsed / 1000);
        }
      }

      const renewCents = form.renew_price_dollars.trim()
        ? Math.round(parseFloat(form.renew_price_dollars) * 100)
        : undefined;
      const transferCents = form.transfer_price_dollars.trim()
        ? Math.round(parseFloat(form.transfer_price_dollars) * 100)
        : undefined;

      const trimmedLogo = form.logo_url.trim();

      if (isEditMode.value && props.editingDomain.value) {
        const prevLogo = (props.editingDomain.value.logo_url || "").trim();
        const updated = await domainsUpdate({
          id: props.editingDomain.value.id,
          autoRenew: props.editingDomain.value.source === "cloudflare" ? undefined : form.auto_renew,
          registrarName: form.registrar_name.trim() || undefined,
          registrarUrl: form.registrar_url.trim() || undefined,
          logoUrl: trimmedLogo !== prevLogo ? trimmedLogo : undefined,
          ipAddress: form.ip_address.trim() || undefined,
          notes: form.notes,
          expiresAt: expiresAtTs,
          renewPrice: renewCents,
          transferPrice: transferCents,
          updatedBy: effectiveActor,
        });

        triggerHaptic("success");
        props.open.value = false;
        await props.onSaved$(updated);
      } else {
        let created = await domainsAdd(form.domain.trim(), effectiveActor);

        // If user customized logo, registrar, URL, IP, notes, expiry, or pricing before saving
        if (
          trimmedLogo ||
          form.notes.trim() ||
          form.registrar_url.trim() ||
          form.registrar_name.trim() ||
          form.ip_address.trim() ||
          expiresAtTs !== undefined ||
          renewCents !== undefined ||
          transferCents !== undefined ||
          form.auto_renew
        ) {
          created = await domainsUpdate({
            id: created.id,
            autoRenew: form.auto_renew,
            registrarName: form.registrar_name.trim() || undefined,
            registrarUrl: form.registrar_url.trim() || undefined,
            logoUrl: trimmedLogo || undefined,
            ipAddress: form.ip_address.trim() || undefined,
            notes: form.notes,
            expiresAt: expiresAtTs,
            renewPrice: renewCents,
            transferPrice: transferCents,
            updatedBy: effectiveActor,
          });
        }

        triggerHaptic("success");
        props.open.value = false;
        await props.onSaved$(created);
      }
    } catch (e: any) {
      errorMsg.value = String(e?.message || e || "Failed to save domain.");
      triggerHaptic("error");
    } finally {
      saving.value = false;
    }
  });

  const currentItem = props.editingDomain.value;
  const isCloudflare = currentItem?.source === "cloudflare";
  const cleanDomainForLogo = form.domain.trim().replace(/^https?:\/\//, "").split("/")[0];
  const fallbackLogoUrl = cleanDomainForLogo
    ? `https://cdn.brandfetch.io/${cleanDomainForLogo}/w/400/h/400?c=${BRANDFETCH_CLIENT_ID}`
    : "";
  const effectiveLogoUrl = form.logo_url.trim() || fallbackLogoUrl;

  return (
    <>
      <SlideOver
        open={props.open}
        title={isEditMode.value ? (currentItem?.domain || "Domain Details") : "Add Domain"}
        subtitle={isEditMode.value ? (currentItem?.registrar_name || "Portfolio domain") : "Track registration & renewal"}
        width="480px"
        icon="database"
      >
      <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
        {/* Error banner */}
        {errorMsg.value && (
          <div
            style={{
              padding: "0.75rem 1rem",
              background: "rgba(239, 68, 68, 0.1)",
              border: "1px solid var(--error, #ef4444)",
              borderRadius: "0.5rem",
              color: "var(--error, #ef4444)",
              fontSize: "0.875rem",
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
            }}
          >
            <LuAlertTriangle style="width:1.125rem;height:1.125rem;flex-shrink:0;" />
            <span>{errorMsg.value}</span>
          </div>
        )}

        {/* ── Section: Domain Name & RDAP Fetch ── */}
        <div>
          <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: "600", marginBottom: "0.375rem", color: "var(--text-primary)" }}>
            Domain Name
          </label>
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                flex: 1,
                background: isEditMode.value ? "var(--surface-1, #18181b)" : "var(--field-fill)",
                border: "1px solid var(--border)",
                borderRadius: "0.5rem",
                padding: "0.5rem 0.75rem",
              }}
            >
              {effectiveLogoUrl ? (
                <img
                  key={effectiveLogoUrl}
                  src={effectiveLogoUrl}
                  alt=""
                  width="20"
                  height="20"
                  style={{ borderRadius: "4px", objectFit: "contain", background: "var(--surface-2)", flexShrink: 0 }}
                  onError$={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                />
              ) : (
                <LuGlobe style="width:1rem;height:1rem;color:var(--text-secondary);flex-shrink:0;" />
              )}
              <input
                type="text"
                placeholder="example.com"
                value={form.domain}
                disabled={isEditMode.value}
                onInput$={(e) => {
                  form.domain = (e.target as HTMLInputElement).value;
                }}
                onKeyDown$={(e) => {
                  if (e.key === "Enter" && !isEditMode.value && form.domain.trim()) {
                    e.preventDefault();
                    handleFetchRdap$();
                  }
                }}
                style={{
                  width: "100%",
                  background: "transparent",
                  border: "none",
                  outline: "none",
                  color: "var(--text-primary)",
                  fontSize: "0.875rem",
                }}
              />
            </div>
            {!isEditMode.value && (
              <button
                type="button"
                onClick$={handleFetchRdap$}
                disabled={fetchingRdap.value || !form.domain.trim()}
                style={{
                  height: "2.375rem",
                  padding: "0 0.875rem",
                  background: "var(--surface-2)",
                  border: "1px solid var(--border)",
                  borderRadius: "0.5rem",
                  fontSize: "0.8125rem",
                  fontWeight: "600",
                  color: "var(--text-primary)",
                  cursor: fetchingRdap.value || !form.domain.trim() ? "not-allowed" : "pointer",
                  opacity: fetchingRdap.value || !form.domain.trim() ? 0.6 : 1,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.375rem",
                  flexShrink: 0,
                  whiteSpace: "nowrap",
                }}
                title="Fetch registration, registrar, dates and nameservers from RDAP"
              >
                {fetchingRdap.value ? (
                  <>
                    <LuLoader style="width:0.875rem;height:0.875rem;animation:spin 1s linear infinite;" />
                    <span>Fetching…</span>
                  </>
                ) : fetchSuccess.value ? (
                  <>
                    <LuCheck style="width:0.875rem;height:0.875rem;color:var(--success, #22c55e);" />
                    <span>Fetched</span>
                  </>
                ) : (
                  <>
                    <LuSearch style="width:0.875rem;height:0.875rem;" />
                    <span>Fetch</span>
                  </>
                )}
              </button>
            )}
          </div>
          {!isEditMode.value && (
            <p style={{ margin: "0.25rem 0 0", fontSize: "0.75rem", color: "var(--text-secondary)" }}>
              Click <strong>Fetch</strong> to auto-fill registrar, expiry date, IP address, and nameservers from RDAP.
            </p>
          )}
        </div>

        {/* ── Section: Domain Logo ── */}
        <div>
          <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: "600", marginBottom: "0.375rem", color: "var(--text-primary)" }}>
            Domain Logo
          </label>
          <div style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
            <div
              style={{
                width: "2.375rem",
                height: "2.375rem",
                borderRadius: "0.5rem",
                border: "1px solid var(--border)",
                background: "var(--surface-1, #18181b)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                flexShrink: 0,
              }}
            >
              {effectiveLogoUrl ? (
                <img
                  key={`preview-${effectiveLogoUrl}`}
                  src={effectiveLogoUrl}
                  alt="Domain logo preview"
                  width="38"
                  height="38"
                  style={{ width: "100%", height: "100%", objectFit: "contain" }}
                  onError$={(e) => { (e.target as HTMLElement).style.display = "none"; }}
                />
              ) : (
                <LuGlobe style="width:1rem;height:1rem;color:var(--text-secondary);" />
              )}
            </div>
            <input
              type="url"
              placeholder="https://… (defaults to Brandfetch)"
              value={form.logo_url}
              onInput$={(e) => { form.logo_url = (e.target as HTMLInputElement).value; }}
              style={{
                flex: 1,
                minWidth: 0,
                height: "2.375rem",
                boxSizing: "border-box",
                background: "var(--field-fill)",
                border: "1px solid var(--border)",
                borderRadius: "0.5rem",
                padding: "0 0.75rem",
                color: "var(--text-primary)",
                fontSize: "0.875rem",
                outline: "none",
              }}
            />
            <button
              type="button"
              title="Browse Media Library"
              onClick$={() => {
                triggerHaptic("selection");
                mediaPickerOpen.value = true;
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: "2.375rem",
                height: "2.375rem",
                padding: "0",
                background: "var(--surface-2)",
                color: "var(--text-primary)",
                border: "1px solid var(--border)",
                borderRadius: "0.5rem",
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              <LuFolder style="width:1rem;height:1rem;" />
            </button>
            <button
              type="button"
              title="Upload New Logo"
              onClick$={() => {
                triggerHaptic("selection");
                mediaUploadOpen.value = true;
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: "2.375rem",
                height: "2.375rem",
                padding: "0",
                background: "var(--button-primary-bg)",
                color: "var(--button-primary-text)",
                border: "none",
                borderRadius: "0.5rem",
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              <LuUpload style="width:1rem;height:1rem;" />
            </button>
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem", marginTop: "0.25rem" }}>
            <p style={{ margin: 0, fontSize: "0.75rem", color: "var(--text-secondary)" }}>
              Upload a custom logo, pick from Media Library, or leave blank for Brandfetch.
            </p>
            {form.logo_url.trim() && (
              <button
                type="button"
                onClick$={() => {
                  form.logo_url = "";
                  triggerHaptic("selection");
                }}
                style={{
                  background: "transparent",
                  border: "none",
                  padding: 0,
                  color: "var(--text-secondary)",
                  fontSize: "0.75rem",
                  cursor: "pointer",
                  textDecoration: "underline",
                  flexShrink: 0,
                }}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* ── Section: Registrar & Renewal URL ── */}
        <div>
          <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: "600", marginBottom: "0.375rem", color: "var(--text-primary)" }}>
            Registrar Information
          </label>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                background: "var(--field-fill)",
                border: "1px solid var(--border)",
                borderRadius: "0.5rem",
                padding: "0.5rem 0.75rem",
              }}
            >
              {getRegistrarLogoUrl(form.registrar_name, form.registrar_url) ? (
                <img
                  src={getRegistrarLogoUrl(form.registrar_name, form.registrar_url)!}
                  alt=""
                  width="18"
                  height="18"
                  style={{ borderRadius: "3px", objectFit: "contain", background: "var(--surface-2)", flexShrink: 0 }}
                  onError$={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                />
              ) : (
                <LuServer style="width:1rem;height:1rem;color:var(--text-secondary);flex-shrink:0;" />
              )}
              <input
                type="text"
                placeholder="Registrar Name (e.g. Namecheap, Cloudflare, GoDaddy)"
                value={form.registrar_name}
                onInput$={(e) => { form.registrar_name = (e.target as HTMLInputElement).value; }}
                style={{
                  width: "100%",
                  background: "transparent",
                  border: "none",
                  outline: "none",
                  color: "var(--text-primary)",
                  fontSize: "0.875rem",
                }}
              />
            </div>

            {/* Registrar Renewal / Dashboard Link with Visit button */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                background: "var(--field-fill)",
                border: "1px solid var(--border)",
                borderRadius: "0.5rem",
                padding: "0.5rem 0.75rem",
              }}
            >
              <LuLink style="width:1rem;height:1rem;color:var(--text-secondary);flex-shrink:0;" />
              <input
                type="text"
                placeholder="https://dashboard.registrar.com/..."
                value={form.registrar_url}
                onInput$={(e) => { form.registrar_url = (e.target as HTMLInputElement).value; }}
                style={{
                  flex: 1,
                  background: "transparent",
                  border: "none",
                  outline: "none",
                  color: "var(--text-primary)",
                  fontSize: "0.875rem",
                }}
              />
              {form.registrar_url.trim() && (
                <button
                  type="button"
                  onClick$={$(() => {
                    domainsOpenUrl(form.registrar_url.trim());
                  })}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.25rem",
                    padding: "0.25rem 0.5rem",
                    background: "var(--surface-2)",
                    border: "1px solid var(--border)",
                    borderRadius: "0.375rem",
                    fontSize: "0.75rem",
                    fontWeight: "500",
                    color: "var(--accent)",
                    cursor: "pointer",
                    flexShrink: 0,
                  }}
                  title="Visit Registrar URL in system browser"
                >
                  <LuExternalLink style="width:0.75rem;height:0.75rem;" />
                  <span>Visit</span>
                </button>
              )}
            </div>
          </div>
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.75rem", color: "var(--text-secondary)" }}>
            Clicking "Renew" on this domain directly opens this URL in your default browser.
          </p>
        </div>

        {/* ── Section: Expiry Date ── */}
        <div>
          <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: "600", marginBottom: "0.375rem", color: "var(--text-primary)" }}>
            Expiry Date
          </label>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              background: "var(--field-fill)",
              border: "1px solid var(--border)",
              borderRadius: "0.5rem",
              padding: "0.5rem 0.75rem",
            }}
          >
            <LuCalendar style="width:1rem;height:1rem;color:var(--text-secondary);flex-shrink:0;" />
            <input
              type="date"
              value={form.expires_at_date}
              onInput$={(e) => { form.expires_at_date = (e.target as HTMLInputElement).value; }}
              style={{
                width: "100%",
                background: "transparent",
                border: "none",
                outline: "none",
                color: "var(--text-primary)",
                fontSize: "0.875rem",
              }}
            />
          </div>
          {currentItem?.expires_at && (
            <p style={{ margin: "0.25rem 0 0", fontSize: "0.75rem", color: "var(--text-secondary)" }}>
              {currentItem.days_left !== null && currentItem.days_left !== undefined ? (
                currentItem.days_left <= 0 ? (
                  <span style={{ color: "var(--error, #ef4444)", fontWeight: "600" }}>Expired {Math.abs(currentItem.days_left)} days ago</span>
                ) : (
                  <span>{currentItem.days_left} days remaining until expiration</span>
                )
              ) : null}
            </p>
          )}
        </div>

        {/* ── Section: Auto-Renew ── */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0.75rem 1rem",
            background: "var(--surface-1, #18181b)",
            border: "1px solid var(--border)",
            borderRadius: "0.5rem",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", fontSize: "0.875rem", fontWeight: "600", color: "var(--text-primary)" }}>
              {isCloudflare && <LuLock style="width:0.875rem;height:0.875rem;color:var(--accent);" />}
              <span>Auto-Renew</span>
            </div>
            <p style={{ margin: "0.125rem 0 0", fontSize: "0.75rem", color: "var(--text-secondary)" }}>
              {isCloudflare
                ? "Authoritative from Cloudflare Registrar API (read-only)"
                : "Toggle your manual renewal expectation"}
            </p>
          </div>
          <button
            type="button"
            disabled={isCloudflare}
            onClick$={() => { form.auto_renew = !form.auto_renew; }}
            style={{
              width: "2.75rem",
              height: "1.5rem",
              borderRadius: "9999px",
              border: "none",
              cursor: isCloudflare ? "not-allowed" : "pointer",
              background: form.auto_renew ? "var(--accent)" : "var(--border)",
              position: "relative",
              transition: "background 200ms ease",
              flexShrink: "0",
              opacity: isCloudflare ? 0.7 : 1,
            }}
            role="switch"
            aria-checked={form.auto_renew}
          >
            <span
              style={{
                position: "absolute",
                top: "0.1875rem",
                left: form.auto_renew ? "1.3125rem" : "0.1875rem",
                width: "1.125rem",
                height: "1.125rem",
                background: form.auto_renew ? "var(--button-primary-text)" : "white",
                borderRadius: "9999px",
                transition: "left 200ms ease",
                boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
              }}
            />
          </button>
        </div>

        {/* ── Section: Server IP Address ── */}
        <div>
          <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: "600", marginBottom: "0.375rem", color: "var(--text-primary)" }}>
            Resolved IP Address
          </label>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              background: "var(--field-fill)",
              border: "1px solid var(--border)",
              borderRadius: "0.5rem",
              padding: "0.5rem 0.75rem",
            }}
          >
            <LuServer style="width:1rem;height:1rem;color:var(--text-secondary);flex-shrink:0;" />
            <input
              type="text"
              placeholder="e.g. 104.21.48.12"
              value={form.ip_address}
              onInput$={(e) => { form.ip_address = (e.target as HTMLInputElement).value; }}
              style={{
                width: "100%",
                background: "transparent",
                border: "none",
                outline: "none",
                color: "var(--text-primary)",
                fontSize: "0.875rem",
                fontFamily: "monospace",
              }}
            />
          </div>
        </div>

        {/* ── Section: Pricing Overrides ── */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
          <div>
            <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: "600", marginBottom: "0.375rem", color: "var(--text-primary)" }}>
              Annual Renewal ($)
            </label>
            <input
              type="number"
              step="0.01"
              placeholder="9.77"
              value={form.renew_price_dollars}
              onInput$={(e) => { form.renew_price_dollars = (e.target as HTMLInputElement).value; }}
              style={{
                width: "100%",
                boxSizing: "border-box",
                background: "var(--field-fill)",
                border: "1px solid var(--border)",
                borderRadius: "0.5rem",
                padding: "0.5rem 0.75rem",
                color: "var(--text-primary)",
                fontSize: "0.875rem",
                outline: "none",
              }}
            />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: "600", marginBottom: "0.375rem", color: "var(--text-primary)" }}>
              Transfer Cost ($)
            </label>
            <input
              type="number"
              step="0.01"
              placeholder="9.77"
              value={form.transfer_price_dollars}
              onInput$={(e) => { form.transfer_price_dollars = (e.target as HTMLInputElement).value; }}
              style={{
                width: "100%",
                boxSizing: "border-box",
                background: "var(--field-fill)",
                border: "1px solid var(--border)",
                borderRadius: "0.5rem",
                padding: "0.5rem 0.75rem",
                color: "var(--text-primary)",
                fontSize: "0.875rem",
                outline: "none",
              }}
            />
          </div>
        </div>

        {/* ── Section: User Notes ── */}
        <div>
          <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: "600", marginBottom: "0.375rem", color: "var(--text-primary)" }}>
            Notes
          </label>
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "0.5rem",
              background: "var(--field-fill)",
              border: "1px solid var(--border)",
              borderRadius: "0.5rem",
              padding: "0.5rem 0.75rem",
            }}
          >
            <LuFileText style="width:1rem;height:1rem;color:var(--text-secondary);flex-shrink:0;margin-top:0.25rem;" />
            <textarea
              rows={3}
              placeholder="e.g. Primary marketing domain; renewal handled by finance."
              value={form.notes}
              onInput$={(e) => { form.notes = (e.target as HTMLTextAreaElement).value; }}
              style={{
                width: "100%",
                background: "transparent",
                border: "none",
                outline: "none",
                color: "var(--text-primary)",
                fontSize: "0.875rem",
                resize: "vertical",
              }}
            />
          </div>
        </div>

        {/* ── Nameservers & RDAP details ── */}
        {((currentItem?.nameservers && currentItem.nameservers.length > 0) || fetchedNameservers.value.length > 0) && (
          <div>
            <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: "600", marginBottom: "0.375rem", color: "var(--text-primary)" }}>
              Nameservers
            </label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.375rem" }}>
              {(currentItem?.nameservers && currentItem.nameservers.length > 0 ? currentItem.nameservers : fetchedNameservers.value).map((ns) => (
                <span
                  key={ns}
                  style={{
                    padding: "0.25rem 0.5rem",
                    background: "var(--surface-1, #18181b)",
                    border: "1px solid var(--border)",
                    borderRadius: "0.375rem",
                    fontSize: "0.75rem",
                    color: "var(--text-secondary)",
                    fontFamily: "monospace",
                  }}
                >
                  <LuServer style="width:0.75rem;height:0.75rem;display:inline;margin-right:0.25rem;" />
                  {ns}
                </span>
              ))}
            </div>
          </div>
        )}

        {((currentItem?.rdap_status && currentItem.rdap_status.length > 0) || fetchedStatuses.value.length > 0) && (
          <div>
            <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: "600", marginBottom: "0.375rem", color: "var(--text-primary)" }}>
              EPP Statuses
            </label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.375rem" }}>
              {(currentItem?.rdap_status && currentItem.rdap_status.length > 0 ? currentItem.rdap_status : fetchedStatuses.value).map((st) => (
                <span
                  key={st}
                  style={{
                    padding: "0.25rem 0.5rem",
                    background: "var(--surface-1, #18181b)",
                    border: "1px solid var(--border)",
                    borderRadius: "0.375rem",
                    fontSize: "0.75rem",
                    textTransform: "capitalize",
                    color: st.toLowerCase().includes("prohibited") ? "var(--accent)" : "var(--text-secondary)",
                  }}
                >
                  <LuShieldCheck style="width:0.75rem;height:0.75rem;display:inline;margin-right:0.25rem;" />
                  {st}
                </span>
              ))}
            </div>
          </div>
        )}

        {isEditMode.value && currentItem?.agent_notes && currentItem.agent_notes.trim() !== "" && (
          <div>
            <label style={{ display: "flex", alignItems: "center", gap: "0.375rem", fontSize: "0.8125rem", fontWeight: "600", marginBottom: "0.375rem", color: "var(--text-primary)" }}>
              <LuCpu style="width:0.875rem;height:0.875rem;color:var(--accent);" />
              Agent Notes
            </label>
            <div
              style={{
                padding: "0.625rem 0.75rem",
                background: "rgba(99, 102, 241, 0.08)",
                border: "1px solid rgba(99, 102, 241, 0.25)",
                borderRadius: "0.5rem",
                fontSize: "0.8125rem",
                color: "var(--text-primary)",
                lineHeight: "1.4",
              }}
            >
              {currentItem.agent_notes}
            </div>
          </div>
        )}

        {/* ── Sticky Save Button ── */}
        <div
          style={{
            position: "sticky",
            bottom: "-1.5rem",
            margin: "0.5rem -1.5rem -1.5rem",
            padding: "1rem 1.5rem",
            background: "var(--surface-2)",
            borderTop: "1px solid var(--border)",
          }}
        >
          <button
            onClick$={handleSave$}
            disabled={saving.value}
            style={{
              width: "100%",
              height: "2.625rem",
              background: saving.value ? "var(--muted)" : "var(--button-primary-bg)",
              color: saving.value ? "var(--text-secondary)" : "var(--button-primary-text)",
              border: "none",
              borderRadius: "0.375rem",
              fontSize: "0.875rem",
              fontWeight: "600",
              cursor: saving.value ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.5rem",
              transition: "background 150ms ease, opacity 150ms ease",
            }}
          >
            {saving.value ? (
              <>
                <LuLoader style="width:1rem;height:1rem;animation:spin 1s linear infinite;" />
                Saving…
              </>
            ) : (
              <>
                <LuSave style="width:1rem;height:1rem;" />
                {isEditMode.value ? "Save Changes" : "Add Domain"}
              </>
            )}
          </button>
        </div>
      </div>
    </SlideOver>

      {/* Media Picker Modal for browsing library */}
      <MediaPickerModal
        open={mediaPickerOpen}
        filterType="image"
        zIndex={100020}
        onSelected$={$((media: MediaItem) => {
          const selectedUrl = media.url || media.local_url || "";
          if (selectedUrl) {
            form.logo_url = selectedUrl;
            triggerHaptic("success");
          }
        })}
      />

      {/* Media Upload Modal for uploading new domain logo */}
      <MediaModal
        open={mediaUploadOpen}
        zIndex={100040}
        onUploaded$={$((media: MediaItem) => {
          const uploadedUrl = media.url || media.local_url || "";
          if (uploadedUrl) {
            form.logo_url = uploadedUrl;
            triggerHaptic("success");
          }
        })}
      />
    </>
  );
});
