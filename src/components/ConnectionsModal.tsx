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
  LuSave,
  LuLoader,
  LuChevronDown,
  LuSearch,
  LuInfo,
} from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import { invoke } from "@tauri-apps/api/core";
import composioLogoUrl from "~/assets/composio.svg?url";

const COMMON_SERVICES = [
  "zernio", "webflow", "composio", "gst_einvoice", "razorpay", "payu", "cashfree", "stripe", "paddle", "twilio", "sendgrid", "mailchimp", "openai",
  "anthropic", "google", "slack", "notion", "airtable", "hubspot", "salesforce",
  "zapier", "shopify", "github", "twitter", "instagram", "linkedin", "mcp"
];

const LOGO_TOKEN = "pk_IDWh7HGRQeK9H368zgbzTw";
const SERVICE_DOMAINS: Record<string, string> = {
  zernio:        "zernio.com",
  webflow:       "webflow.com",
  composio:      "composio.dev",
  gst_einvoice:  "gst.gov.in",
  razorpay:      "razorpay.com",
  payu:          "payu.in",
  cashfree:      "cashfree.com",
  stripe:        "stripe.com",
  paddle:        "paddle.com",
  twilio:        "twilio.com",
  sendgrid:      "sendgrid.com",
  mailchimp:     "mailchimp.com",
  openai:        "openai.com",
  anthropic:     "anthropic.com",
  google:        "google.com",
  slack:         "slack.com",
  notion:        "notion.so",
  airtable:      "airtable.com",
  hubspot:       "hubspot.com",
  salesforce:    "salesforce.com",
  zapier:        "zapier.com",
  shopify:       "shopify.com",
  github:        "github.com",
  twitter:       "twitter.com",
  instagram:     "instagram.com",
  linkedin:      "linkedin.com",
  youtube:       "youtube.com",
  tiktok:        "tiktok.com",
  pinterest:     "pinterest.com",
};

function logoUrl(service: string) {
  if (service === "other") return "";
  if (service === "composio") return composioLogoUrl;
  const domain = SERVICE_DOMAINS[service.toLowerCase()] ?? `${service.toLowerCase()}.com`;
  return `https://img.logo.dev/${domain}?token=${LOGO_TOKEN}`;
}

const getFieldConfig = (service: string) => {
  switch (service) {
    case "zernio":
      return [
        { id: "client_id", label: "Zernio API Key", type: "password", placeholder: "sk_..." }
      ];
    case "gst_einvoice":
      return [
        { id: "client_id", label: "GSTIN / API Username", type: "text", placeholder: "e.g. 27AAPFU0939F1ZV or GSP Username" },
        { id: "client_secret", label: "API Password", type: "password", placeholder: "NIC / GSP Portal Password" },
        { id: "access_token", label: "Client ID / Auth Key", type: "password", placeholder: "GSP Client ID or Bearer Token" },
        { id: "url", label: "GSP / NIC Base URL (Optional)", type: "url", placeholder: "https://einvoice1.gst.gov.in or GSP endpoint" }
      ];
    case "razorpay":
      return [
        { id: "client_id", label: "Key ID", type: "text", placeholder: "rzp_live_..." },
        { id: "client_secret", label: "Key Secret", type: "password", placeholder: "Paste your Key Secret" }
      ];
    case "payu":
      return [
        { id: "client_id", label: "Merchant Key", type: "text", placeholder: "Paste Merchant Key" },
        { id: "client_secret", label: "Merchant Salt", type: "password", placeholder: "Paste Merchant Salt" }
      ];
    case "cashfree":
      return [
        { id: "client_id", label: "App ID", type: "text", placeholder: "Paste App ID" },
        { id: "client_secret", label: "Secret Key", type: "password", placeholder: "Paste Secret Key" }
      ];
    case "webflow":
      return [
        { id: "access_token", label: "Webflow API Token (Bearer)", type: "password", placeholder: "1537d6e21cbb2fd3..." },
        { id: "client_id", label: "Webflow Site ID", type: "text", placeholder: "5b9689b27794ec383d778e79" }
      ];
    case "mcp":
      return [
        { id: "mcp_server_url", label: "MCP Server URL", type: "text", placeholder: "http://localhost:8080/mcp" }
      ];
    case "stripe":
      return [
        { id: "client_id", label: "Publishable Key", type: "text", placeholder: "pk_..." },
        { id: "access_token", label: "Secret Key", type: "password", placeholder: "sk_..." }
      ];
    case "paddle":
      return [
        { id: "client_id", label: "Vendor ID", type: "text", placeholder: "Optional" },
        { id: "access_token", label: "API Key", type: "password", placeholder: "Paste your API key" }
      ];
    case "twilio":
      return [
        { id: "client_id", label: "Account SID", type: "text", placeholder: "AC..." },
        { id: "client_secret", label: "Auth Token", type: "password", placeholder: "Paste your auth token" }
      ];
    case "twitter":
    case "instagram":
    case "facebook":
    case "linkedin":
    case "tiktok":
    case "google":
    case "slack":
    case "github":
      return [
        { id: "client_id", label: "Client ID", type: "text", placeholder: "Paste your client ID" },
        { id: "client_secret", label: "Client Secret", type: "password", placeholder: "Paste your client secret" },
        { id: "access_token", label: "Access Token (Optional)", type: "password", placeholder: "For direct API access" }
      ];
    case "other":
      return [
        { id: "access_token", label: "API Key / Token", type: "password", placeholder: "Primary token or key" },
        { id: "client_id", label: "Client ID", type: "text", placeholder: "Optional" },
        { id: "client_secret", label: "Client Secret", type: "password", placeholder: "Optional" },
        { id: "username", label: "Username", type: "text", placeholder: "Optional" },
        { id: "password", label: "Password", type: "password", placeholder: "Optional" },
        { id: "url", label: "URL Endpoint", type: "url", placeholder: "https://..." }
      ];
    default:
      return [
        { id: "access_token", label: "API Key / Token", type: "password", placeholder: "Paste your API key here" }
      ];
  }
};

export interface ConnectionsModalProps {
  open: Signal<boolean>;
  editingConnection: Signal<any | null>;
  onSaved$: PropFunction<() => void>;
}

interface FormState {
  name: string;
  label: string;
  service: string;
  client_id: string;
  client_secret: string;
  access_token: string;
  url: string;
  username: string;
  password: string;
  mcp_server_url: string;
  external_profile_id: string;
}

const EMPTY_FORM: FormState = {
  name: "",
  label: "",
  service: "zernio",
  client_id: "",
  client_secret: "",
  access_token: "",
  url: "",
  username: "",
  password: "",
  mcp_server_url: "",
  external_profile_id: "",
};

const inputStyle = {
  width: "100%",
  padding: "0.5rem 0.75rem",
  background: "var(--field-fill)",
  border: "1px solid var(--border)",
  borderRadius: "0.375rem",
  color: "var(--text-primary)",
  fontSize: "0.875rem",
  outline: "none",
  transition: "border-color 150ms ease",
  boxSizing: "border-box" as const,
};

const labelStyle = {
  display: "block",
  fontSize: "0.8125rem",
  fontWeight: "500" as const,
  color: "var(--text-secondary)",
  marginBottom: "0.375rem",
};

export const ConnectionsModal = component$<ConnectionsModalProps>(({ open, editingConnection, onSaved$ }) => {
  const form = useStore<FormState>({ ...EMPTY_FORM });
  const saving = useSignal(false);
  const error = useSignal<string | null>(null);
  const isProfileDropdownOpen = useSignal(false);
  const profileSearch = useSignal("");
  const isEditMode = useSignal(false);
  const fields = useComputed$(() => getFieldConfig(form.service));
  
  const fetchingProfiles = useSignal(false);
  const availableProfiles = useSignal<{id: string, name: string}[] | null>(null);

  const serviceDropdownOpen = useSignal(false);
  const serviceSearch = useSignal("");

  const filteredServices = useComputed$(() => {
    const query = serviceSearch.value.toLowerCase().trim();
    const services = [...COMMON_SERVICES, "other"];
    if (!query) return services;
    return services.filter(s => s.toLowerCase().includes(query));
  });

  // Sync form when panel opens/closes
  useTask$(({ track }) => {
    const conn = track(() => editingConnection.value);
    const isOpen = track(() => open.value);

    if (!isOpen) {
      Object.assign(form, EMPTY_FORM);
      error.value = null;
      saving.value = false;
      isEditMode.value = false;
      availableProfiles.value = null;
      serviceDropdownOpen.value = false;
      serviceSearch.value = "";
      return;
    }

    if (conn) {
      isEditMode.value = true;
      form.name = conn.name ?? "";
      form.label = conn.label ?? "";
      form.service = conn.service ?? "zernio";
      form.client_id = conn.client_id ?? "";
      form.client_secret = conn.client_secret ?? "";
      form.access_token = conn.access_token ?? "";
      form.url = conn.url ?? "";
      form.username = conn.username ?? "";
      form.password = conn.password ?? "";
      form.mcp_server_url = conn.mcp_server_url ?? "";
      form.external_profile_id = conn.external_profile_id ?? "";
    } else {
      isEditMode.value = false;
      Object.assign(form, EMPTY_FORM);
      availableProfiles.value = null;
    }
    error.value = null;
  });

  const handleSave$ = $(async () => {
    if (!form.name.trim() || !form.service.trim()) {
      error.value = "Name and Service are required.";
      return;
    }

    saving.value = true;
    error.value = null;

    if (form.service === "zernio") {
      const key = form.client_id || form.access_token;
      if (!key.trim()) {
        error.value = "Zernio API Key is required.";
        saving.value = false;
        return;
      }
      try {
        const profiles = await invoke<{id: string, name: string}[]>("fetch_external_profiles", {
          service: form.service,
          apiKey: key.trim(),
        });
        if (!form.external_profile_id && profiles.length > 0) {
          form.external_profile_id = profiles[0].id;
        }
      } catch (e) {
        error.value = "Connection Test Failed: " + String(e);
        saving.value = false;
        return;
      }
    }

    try {
      if (isEditMode.value && editingConnection.value?.id) {
        // await invoke("update_connection", { id: editingConnection.value.id, data: { ... } });
        // NOTE: update_connection command might not exist yet, we only have create_connection
        error.value = "Update not implemented yet.";
        saving.value = false;
        return;
      } else {
        await invoke("create_connection", {
          data: {
            name: form.name.trim(),
            label: form.label.trim() || null,
            service: form.service.trim(),
            client_id: form.client_id.trim() || null,
            client_secret: form.client_secret.trim() || null,
            access_token: form.access_token.trim() || null,
            url: form.url.trim() || null,
            username: form.username.trim() || null,
            password: form.password.trim() || null,
            mcp_server_url: form.mcp_server_url.trim() || null,
            external_profile_id: form.external_profile_id.trim() || null,
          }
        });
      }

      await onSaved$();
      open.value = false;
    } catch (e) {
      error.value = String(e);
    } finally {
      saving.value = false;
    }
  });

  const handleFetchProfiles$ = $(async () => {
    // Requires an API key or Client ID to fetch
    const key = form.client_id || form.access_token;
    if (!key.trim()) {
      error.value = "Please enter an API Key first to fetch profiles.";
      return;
    }
    
    fetchingProfiles.value = true;
    error.value = null;
    try {
      const profiles = await invoke<{id: string, name: string}[]>("fetch_external_profiles", {
        service: form.service,
        apiKey: key,
      });
      availableProfiles.value = profiles;
      if (profiles.length === 0) {
        error.value = "No profiles found for this key.";
      } else if (profiles.length === 1) {
        form.external_profile_id = profiles[0].id;
      }
    } catch (e) {
      error.value = "Failed to fetch profiles: " + String(e);
    } finally {
      fetchingProfiles.value = false;
    }
  });

  return (
    <SlideOver
      open={open}
      title={isEditMode.value ? "Edit Connection" : "Add Connection"}
      subtitle={isEditMode.value ? "Update connection details." : "Add a new API connection or integration."}
      width="480px"
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem", minHeight: "100%" }}>
        {error.value && (
          <div
            style={{
              padding: "0.75rem 1rem",
              background: "rgba(239,68,68,0.08)",
              border: "1px solid rgba(239,68,68,0.25)",
              borderRadius: "0.375rem",
              color: "var(--error)",
              fontSize: "0.8125rem",
              lineHeight: "1.5",
            }}
          >
            {error.value}
          </div>
        )}

        <div>
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            
            <div style={{ position: "relative" }}>
              <label style={labelStyle}>Service <span style="color:var(--error);">*</span></label>
              
              <div
                onClick$={() => { if (!isEditMode.value) serviceDropdownOpen.value = !serviceDropdownOpen.value; }}
                style={{
                  ...inputStyle,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  cursor: isEditMode.value ? "not-allowed" : "pointer",
                  opacity: isEditMode.value ? 0.7 : 1,
                  userSelect: "none",
                }}
              >
                <div style="display:flex;align-items:center;gap:0.75rem;">
                  {form.service !== "other" && logoUrl(form.service) ? (
                    <img 
                      src={logoUrl(form.service)} 
                      width={20} 
                      height={20} 
                      style="width:1.25rem;height:1.25rem;border-radius:0.25rem;object-fit:cover;background:white;" 
                      alt={form.service}
                    />
                  ) : (
                    <div style="width:1.25rem;height:1.25rem;border-radius:0.25rem;background:var(--surface-3);display:flex;align-items:center;justify-content:center;font-size:0.7rem;">🔌</div>
                  )}
                  <span style="text-transform:capitalize;">{form.service}</span>
                </div>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style={{ transform: serviceDropdownOpen.value ? "rotate(180deg)" : "none", transition: "transform 150ms" }}>
                  <path d="M6 9l6 6 6-6"/>
                </svg>
              </div>

              {serviceDropdownOpen.value && !isEditMode.value && (
                <div
                  style={{
                    position: "absolute",
                    top: "100%",
                    left: 0,
                    right: 0,
                    marginTop: "0.25rem",
                    background: "var(--surface-2)",
                    border: "1px solid var(--border)",
                    borderRadius: "0.5rem",
                    boxShadow: "0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -2px rgba(0,0,0,0.05)",
                    zIndex: 50,
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  <div style="padding:0.5rem;border-bottom:1px solid var(--border);">
                    <input
                      type="text"
                      placeholder="Search services..."
                      value={serviceSearch.value}
                      onInput$={(e) => { serviceSearch.value = (e.target as HTMLInputElement).value; }}
                      style={{
                        width: "100%",
                        padding: "0.4rem 0.6rem",
                        background: "var(--surface-3)",
                        border: "1px solid var(--border)",
                        borderRadius: "0.25rem",
                        color: "var(--text-primary)",
                        fontSize: "0.8rem",
                        outline: "none",
                        boxSizing: "border-box",
                      }}
                      autoFocus
                    />
                  </div>
                  <div style={{ maxHeight: "200px", overflowY: "auto", padding: "0.25rem" }}>
                    {filteredServices.value.length === 0 ? (
                      <div style="padding:1rem;text-align:center;color:var(--text-secondary);font-size:0.8rem;">No services found.</div>
                    ) : (
                      filteredServices.value.map(s => (
                        <div
                          key={s}
                          onClick$={() => {
                            form.service = s;
                            serviceDropdownOpen.value = false;
                            serviceSearch.value = "";
                          }}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "0.75rem",
                            padding: "0.5rem 0.75rem",
                            cursor: "pointer",
                            borderRadius: "0.25rem",
                            transition: "background 150ms",
                            background: form.service === s ? "var(--surface-3)" : "transparent",
                          }}
                          onMouseOver$={(e) => { if (form.service !== s) (e.currentTarget as HTMLElement).style.background = "var(--surface-3)"; }}
                          onMouseOut$={(e) => { if (form.service !== s) (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                        >
                          {s !== "other" ? (
                            <img 
                              src={logoUrl(s)} 
                              width={20} 
                              height={20} 
                              style="width:1.25rem;height:1.25rem;border-radius:0.25rem;object-fit:cover;background:white;" 
                              alt={s}
                            />
                          ) : (
                            <div style="width:1.25rem;height:1.25rem;border-radius:0.25rem;background:var(--surface-1);display:flex;align-items:center;justify-content:center;font-size:0.7rem;">🔌</div>
                          )}
                          <span style="font-size:0.85rem;color:var(--text-primary);text-transform:capitalize;">{s}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label style={labelStyle}>Connection Name <span style="color:var(--error);">*</span></label>
              <input
                type="text"
                value={form.name}
                onInput$={(e) => { form.name = (e.target as HTMLInputElement).value; }}
                placeholder="e.g. Production Stripe"
                style={inputStyle}
                onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                onBlur$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
              />
            </div>
            
            <div>
              <label style={labelStyle}>Label (Optional)</label>
              <input
                type="text"
                value={form.label}
                onInput$={(e) => { form.label = (e.target as HTMLInputElement).value; }}
                placeholder="e.g. Main Workspace"
                style={inputStyle}
                onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                onBlur$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
              />
            </div>
          </div>
        </div>

        <div>
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {fields.value.map((field) => (
              <div key={field.id}>
                <label style={labelStyle}>{field.label}</label>
                <div style="display:flex;gap:0.5rem;align-items:center;">
                  <input
                    type={field.type}
                    value={(form as any)[field.id]}
                    onInput$={(e) => { (form as any)[field.id] = (e.target as HTMLInputElement).value; }}
                    placeholder={field.placeholder || ""}
                    style={{...inputStyle, flex: 1}}
                    onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                    onBlur$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                  />
                  {(field.id === "client_id" || field.id === "access_token") && (form.service === "zernio" || form.service === "webflow") && (
                    <button
                      type="button"
                      onClick$={handleFetchProfiles$}
                      disabled={fetchingProfiles.value}
                      style={{
                        background: "var(--surface-3)",
                        border: "1px solid var(--border)",
                        color: "var(--text-primary)",
                        padding: "0.5rem 0.75rem",
                        borderRadius: "0.375rem",
                        fontSize: "0.8125rem",
                        fontWeight: "600",
                        cursor: fetchingProfiles.value ? "not-allowed" : "pointer",
                        whiteSpace: "nowrap",
                        height: "2.375rem",
                      }}
                    >
                      {fetchingProfiles.value ? "Fetching..." : form.service === "webflow" ? "Fetch Sites" : "Fetch Profiles"}
                    </button>
                  )}
                </div>
              </div>
            ))}
            
            {availableProfiles.value && availableProfiles.value.length > 0 ? (
              <div style={{ marginTop: "0.5rem", padding: "1rem", background: "rgba(16, 185, 129, 0.05)", border: "1px solid rgba(16, 185, 129, 0.2)", borderRadius: "0.5rem" }}>
                <label style={{...labelStyle, color: "var(--success, #10b981)"}}>Select Profile / Workspace</label>
                <div style={{ position: "relative" }}>
                  <button
                    type="button"
                    onClick$={() => isProfileDropdownOpen.value = !isProfileDropdownOpen.value}
                    style={{
                      ...inputStyle,
                      cursor: "pointer",
                      textAlign: "left",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      borderColor: "rgba(16, 185, 129, 0.4)",
                    }}
                  >
                    <span>
                      {form.external_profile_id 
                        ? availableProfiles.value?.find(p => p.id === form.external_profile_id)?.name || form.external_profile_id 
                        : "-- Select one --"}
                    </span>
                    <LuChevronDown style={{ width: "1.125rem", height: "1.125rem", color: "var(--text-secondary)", flexShrink: 0 }} />
                  </button>

                  {isProfileDropdownOpen.value && (
                    <div style={{ position: "absolute", top: "100%", left: 0, right: 0, marginTop: "0.25rem", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.5rem", zIndex: 50, maxHeight: "15rem", display: "flex", flexDirection: "column", boxShadow: "var(--shadow-md)" }}>
                      <div style={{ padding: "0.5rem", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <LuSearch style={{ color: "var(--text-secondary)", width: "1rem", height: "1rem", flexShrink: 0 }} />
                        <input
                          type="text"
                          placeholder="Search profile..."
                          value={profileSearch.value}
                          onInput$={(e) => profileSearch.value = (e.target as HTMLInputElement).value}
                          style={{ border: "none", background: "transparent", outline: "none", width: "100%", fontSize: "0.875rem", color: "var(--text-primary)" }}
                        />
                      </div>
                      <div style={{ overflowY: "auto", padding: "0.25rem 0" }}>
                        {availableProfiles.value
                          .filter(p => p.name.toLowerCase().includes(profileSearch.value.toLowerCase()) || p.id.toLowerCase().includes(profileSearch.value.toLowerCase()))
                          .map(p => (
                            <div
                              key={p.id}
                              onClick$={() => { form.external_profile_id = p.id; isProfileDropdownOpen.value = false; }}
                              style={{ padding: "0.5rem 1rem", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.75rem", transition: "background-color 0.15s" }}
                              onMouseOver$={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "var(--muted)"; }}
                              onMouseOut$={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}
                            >
                              <div style={{ width: "1.75rem", height: "1.75rem", borderRadius: "0.375rem", background: "var(--accent)", color: "var(--surface-1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.75rem", fontWeight: "bold", flexShrink: 0 }}>
                                {p.name.slice(0, 2).toUpperCase()}
                              </div>
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: "0.875rem", fontWeight: "500", color: "var(--text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div>
                                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.id}</div>
                              </div>
                            </div>
                          ))}
                        {availableProfiles.value.filter(p => p.name.toLowerCase().includes(profileSearch.value.toLowerCase()) || p.id.toLowerCase().includes(profileSearch.value.toLowerCase())).length === 0 && (
                          <div style={{ padding: "1rem", textAlign: "center", color: "var(--text-secondary)", fontSize: "0.875rem" }}>No results found</div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : form.external_profile_id ? (
              <div>
                <label style={labelStyle}>Selected Profile / Workspace ID</label>
                <input
                  type="text"
                  value={form.external_profile_id}
                  readOnly
                  style={{...inputStyle, opacity: 0.6, cursor: "not-allowed"}}
                />
              </div>
            ) : null}

            {form.username && !fields.value.some(f => f.id === 'username') && (
              <div>
                <label style={labelStyle}>Username</label>
                <input
                  type="text"
                  value={form.username}
                  readOnly
                  style={{...inputStyle, opacity: 0.6, cursor: "not-allowed"}}
                />
              </div>
            )}

            {form.service === "webflow" && (
              <div style={{ marginTop: "1rem", padding: "0.875rem 1rem", borderRadius: "0.5rem", background: "rgba(59, 130, 246, 0.08)", border: "1px solid rgba(59, 130, 246, 0.25)", fontSize: "0.8125rem", color: "var(--text-primary)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontWeight: "600", marginBottom: "0.375rem", color: "#3b82f6" }}>
                  <LuInfo style={{ width: "1.125rem", height: "1.125rem", flexShrink: 0 }} />
                  <span>Webflow API Permissions Required</span>
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginBottom: "0.625rem", lineHeight: "1.4" }}>
                  Generate your API Token from: <strong>Webflow Dashboard → Site Settings → Apps & Integrations → API Access</strong>
                </div>
                <table style={{ width: "100%", fontSize: "0.75rem", borderCollapse: "collapse", textAlign: "left" }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid var(--border)" }}>
                      <th style={{ padding: "0.35rem 0", color: "#3b82f6", fontWeight: "600" }}>Permission Needed</th>
                      <th style={{ padding: "0.35rem 0", color: "var(--text-secondary)", fontWeight: "600" }}>What it Allows</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                      <td style={{ padding: "0.35rem 0", fontWeight: "600" }}>Assets → Read & write</td>
                      <td style={{ padding: "0.35rem 0", color: "var(--text-secondary)" }}>Upload / delete images</td>
                    </tr>
                    <tr>
                      <td style={{ padding: "0.35rem 0", fontWeight: "600" }}>Sites → Read</td>
                      <td style={{ padding: "0.35rem 0", color: "var(--text-secondary)" }}>List sites / get Site ID</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}

            {form.service === "gst_einvoice" && (
              <div style={{ marginTop: "1rem", padding: "0.875rem 1rem", borderRadius: "0.5rem", background: "rgba(16, 185, 129, 0.08)", border: "1px solid rgba(16, 185, 129, 0.25)", fontSize: "0.8125rem", color: "var(--text-primary)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontWeight: "600", marginBottom: "0.375rem", color: "#10b981" }}>
                  <LuInfo style={{ width: "1.125rem", height: "1.125rem", flexShrink: 0 }} />
                  <span>How to Get Official GST API Credentials (Free)</span>
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginBottom: "0.5rem", lineHeight: "1.4" }}>
                  The Indian Government provides direct API access for GST E-Invoices and E-Way bills:
                </div>
                <ol style={{ margin: "0 0 0.75rem 1.25rem", padding: 0, fontSize: "0.75rem", color: "var(--text-secondary)", lineHeight: "1.5" }}>
                  <li>Login to the <a href="https://einvoice1.gst.gov.in" target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent, #3b82f6)", textDecoration: "underline" }}>GST E-Invoice Portal (einvoice1.gst.gov.in)</a> or <a href="https://ewaybillgst.gov.in" target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent, #3b82f6)", textDecoration: "underline" }}>E-Way Bill Portal (ewaybillgst.gov.in)</a>.</li>
                  <li>Go to <strong>API Registration → User Credentials → Create API User</strong>.</li>
                  <li>Select your registered GSP or Direct ERP integration and set your <strong>API Username & Password</strong>.</li>
                  <li>Enter your <strong>GSTIN / Username</strong> and <strong>API Password</strong> above to enable live verification.</li>
                </ol>
                <div style={{ fontSize: "0.7rem", color: "var(--text-secondary)", background: "var(--surface-3)", padding: "0.375rem 0.5rem", borderRadius: "0.25rem" }}>
                  💡 <em>Note: Even without live API credentials, BusinessKit's offline engine generates 100% compliant SHA-256 IRNs and signed QR payloads locally.</em>
                </div>
              </div>
            )}

            {form.service === "razorpay" && (
              <div style={{ marginTop: "1rem", padding: "0.875rem 1rem", borderRadius: "0.5rem", background: "rgba(59, 130, 246, 0.08)", border: "1px solid rgba(59, 130, 246, 0.25)", fontSize: "0.8125rem", color: "var(--text-primary)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontWeight: "600", marginBottom: "0.375rem", color: "#3b82f6" }}>
                  <LuInfo style={{ width: "1.125rem", height: "1.125rem", flexShrink: 0 }} />
                  <span>Razorpay API Keys Instructions</span>
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", lineHeight: "1.4" }}>
                  Generate your Key ID & Secret from: <a href="https://dashboard.razorpay.com/app/keys" target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent, #3b82f6)", textDecoration: "underline" }}><strong>Razorpay Dashboard → Account & Settings → API Keys</strong></a>.
                </div>
              </div>
            )}

            {form.service === "payu" && (
              <div style={{ marginTop: "1rem", padding: "0.875rem 1rem", borderRadius: "0.5rem", background: "rgba(59, 130, 246, 0.08)", border: "1px solid rgba(59, 130, 246, 0.25)", fontSize: "0.8125rem", color: "var(--text-primary)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontWeight: "600", marginBottom: "0.375rem", color: "#3b82f6" }}>
                  <LuInfo style={{ width: "1.125rem", height: "1.125rem", flexShrink: 0 }} />
                  <span>PayU Merchant Credentials</span>
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", lineHeight: "1.4" }}>
                  Obtain your Merchant Key & Salt from: <a href="https://onboarding.payu.in" target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent, #3b82f6)", textDecoration: "underline" }}><strong>PayU Dashboard → Manage Account → Keys & Credentials</strong></a>.
                </div>
              </div>
            )}

            {form.service === "cashfree" && (
              <div style={{ marginTop: "1rem", padding: "0.875rem 1rem", borderRadius: "0.5rem", background: "rgba(59, 130, 246, 0.08)", border: "1px solid rgba(59, 130, 246, 0.25)", fontSize: "0.8125rem", color: "var(--text-primary)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontWeight: "600", marginBottom: "0.375rem", color: "#3b82f6" }}>
                  <LuInfo style={{ width: "1.125rem", height: "1.125rem", flexShrink: 0 }} />
                  <span>Cashfree API Credentials</span>
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", lineHeight: "1.4" }}>
                  Generate App ID & Secret Key from: <a href="https://merchant.cashfree.com" target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent, #3b82f6)", textDecoration: "underline" }}><strong>Cashfree Dashboard → Developers → API Keys</strong></a>.
                </div>
              </div>
            )}
          </div>
        </div>

        <div
          style={{
            position: "sticky",
            bottom: "-1.5rem",
            marginTop: "auto",
            marginInline: "-1.5rem",
            marginBottom: "-1.5rem",
            padding: "1rem 1.5rem",
            background: "var(--surface-2)",
            borderTop: "1px solid var(--border)",
            zIndex: 10,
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
                <LuLoader style="width:1rem;height:1rem;animation:spin 1s linear infinite;" stroke-width="1" />
                Testing & Saving…
              </>
            ) : (
              <>
                <LuSave style="width:1rem;height:1rem;" stroke-width="1" />
                {isEditMode.value ? "Save Changes" : "Test & Save"}
              </>
            )}
          </button>
        </div>
      </div>
    </SlideOver>
  );
});
