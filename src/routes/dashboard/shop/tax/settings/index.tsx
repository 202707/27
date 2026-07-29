// src/routes/dashboard/shop/tax/settings/index.tsx
// Tax regime setup — first screen used in Phase 4.
// Reads country from settings to pre-suggest the right regime.
// On save: calls fin_set_tax_regime, then fin_seed_default_accounts, then fin_seed_gst_rates.

import { component$, useSignal, useStore, useVisibleTask$, $ } from "@builder.io/qwik";
import { useNavigate } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";

const REGIMES = [
  {
    id: "GST",
    label: "GST (India)",
    desc: "Goods & Services Tax — CGST + SGST for intra-state, IGST for inter-state. Mandatory for turnover > ₹40L.",
    flag: "🇮🇳",
    suggest: ["IN"],
  },
  {
    id: "VAT",
    label: "VAT",
    desc: "Value Added Tax — used in UK, EU, Gulf (UAE, Saudi). Single rate applied to sales.",
    flag: "🇬🇧",
    suggest: ["GB", "DE", "FR", "AE", "SA", "EU"],
  },
  {
    id: "SalesTax",
    label: "Sales Tax (US)",
    desc: "US state + county + city rates. No federal VAT — varies by jurisdiction.",
    flag: "🇺🇸",
    suggest: ["US"],
  },
  {
    id: "None",
    label: "No Tax / Exempt",
    desc: "Your business is tax-exempt or below the registration threshold. No tax added to invoices.",
    flag: "🚫",
    suggest: [],
  },
];

export default component$(() => {
  const nav    = useNavigate();
  const saving = useSignal(false);
  const done   = useSignal(false);
  const err    = useSignal<string | null>(null);

  const form = useStore({
    regime:           "",
    country:          "IN",
    currency:         "INR",
    gstin:            "",
    legal_name:       "",
    dl_no:            "",
    address:          "",
    invoice_terms:    "",
    einvoice_enabled: false,
    eway_enabled:     false,
  });

  // Load existing config + country from settings
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    try {
      const [cfg, settings] = await Promise.all([
        invoke("fin_get_tax_config").catch(() => null),
        invoke("get_settings").catch(() => null) as any,
      ]);

      if (cfg) {
        const c = cfg as any;
        form.regime           = c.regime;
        form.country          = c.country;
        form.currency         = c.currency;
        form.gstin            = c.gstin ?? "";
        form.legal_name       = c.legal_name ?? "";
        form.dl_no            = c.dl_no ?? "";
        form.address          = c.address ?? "";
        form.invoice_terms    = c.invoice_terms ?? "";
        form.einvoice_enabled = !!c.einvoice_enabled;
        form.eway_enabled     = !!c.eway_enabled;
      } else if (settings) {
        // Pre-suggest regime from settings.country
        const country = settings.country ?? "IN";
        form.country  = country;
        form.currency = settings.currency ?? "INR";
        // Auto-suggest
        const suggestion = REGIMES.find(r => r.suggest.includes(country));
        if (suggestion) form.regime = suggestion.id;
      }
    } catch { /* noop */ }
  });

  const handleSave = $(async () => {
    if (!form.regime) { err.value = "Please choose a tax regime."; return; }
    saving.value = true;
    err.value    = null;
    try {
      await invoke("fin_set_tax_regime", {
        args: {
          regime:           form.regime,
          country:          form.country,
          currency:         form.currency,
          gstin:            form.gstin      || null,
          legal_name:       form.legal_name || null,
          dl_no:            form.dl_no      || null,
          address:          form.address    || null,
          invoice_terms:    form.invoice_terms || null,
          einvoice_enabled: form.einvoice_enabled,
          eway_enabled:     form.eway_enabled,
        },
      });
      // Seed chart of accounts (idempotent)
      await invoke("fin_seed_default_accounts");
      done.value = true;
      setTimeout(() => nav("/dashboard/shop/tax/"), 800);
    } catch (e: any) {
      err.value = e?.message ?? String(e);
    } finally {
      saving.value = false;
    }
  });

  return (
    <div>
      <h1 style={{ fontSize: "1.25rem", fontWeight: 700, margin: "0 0 0.375rem 0" }}>Tax Setup</h1>
      <p style={{ color: "var(--text-secondary)", margin: "0 0 2rem 0", fontSize: "0.875rem" }}>
        Choose the tax system your business uses. This setting changes how tax is calculated on every invoice.
        You can update it later from this screen.
      </p>

      {/* Regime selector */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "2rem" }}>
        {REGIMES.map(r => {
          const selected = form.regime === r.id;
          return (
            <button key={r.id} type="button"
              onClick$={() => { form.regime = r.id; }}
              style={{
                padding: "1.25rem",
                border: selected ? "2px solid var(--accent)" : "1px solid var(--border)",
                borderRadius: "0.75rem",
                background: selected ? "rgba(99,102,241,0.08)" : "var(--surface-2)",
                cursor: "pointer",
                textAlign: "left",
                transition: "all 150ms",
              }}>
              <div style={{ fontSize: "1.5rem", marginBottom: "0.5rem" }}>{r.flag}</div>
              <div style={{ fontWeight: 700, fontSize: "0.9375rem", color: selected ? "var(--accent)" : "var(--text-primary)", marginBottom: "0.25rem" }}>{r.label}</div>
              <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", lineHeight: 1.4 }}>{r.desc}</div>
            </button>
          );
        })}
      </div>

      {/* GST-specific fields */}
      {form.regime === "GST" && (
        <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.75rem", padding: "1.25rem", marginBottom: "1.5rem" }}>
          <h3 style={{ fontSize: "0.9rem", fontWeight: 600, margin: "0 0 1rem 0" }}>GST Details (Optional)</h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
            <div>
              <label style={{ display: "block", fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.375rem" }}>GSTIN</label>
              <input
                value={form.gstin}
                onInput$={(e) => { form.gstin = (e.target as HTMLInputElement).value; }}
                placeholder="22AAAAA0000A1Z5"
                style={{ width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "0.375rem", background: "var(--surface-1)", color: "var(--text-primary)", fontSize: "0.875rem", boxSizing: "border-box" }}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.375rem" }}>Legal Business Name</label>
              <input
                value={form.legal_name}
                onInput$={(e) => { form.legal_name = (e.target as HTMLInputElement).value; }}
                placeholder="Acme Traders Pvt Ltd"
                style={{ width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "0.375rem", background: "var(--surface-1)", color: "var(--text-primary)", fontSize: "0.875rem", boxSizing: "border-box" }}
              />
            </div>
          </div>
          <div style={{ display: "flex", gap: "1.5rem", marginTop: "1rem" }}>
            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer", fontSize: "0.875rem" }}>
              <input type="checkbox" checked={form.einvoice_enabled}
                onChange$={(e) => { form.einvoice_enabled = (e.target as HTMLInputElement).checked; }} />
              E-Invoice required (turnover &gt; ₹5Cr)
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer", fontSize: "0.875rem" }}>
              <input type="checkbox" checked={form.eway_enabled}
                onChange$={(e) => { form.eway_enabled = (e.target as HTMLInputElement).checked; }} />
              E-Way Bill required (goods &gt; ₹50K)
            </label>
          </div>

          {/* Drug License + Address row */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginTop: "1rem" }}>
            <div>
              <label style={{ display: "block", fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.375rem" }}>
                Drug License No. (DL No.)
                <span style={{ fontSize: "0.7rem", marginLeft: "0.375rem", color: "var(--text-secondary)" }}>(pharma/medical)</span>
              </label>
              <input
                value={form.dl_no}
                onInput$={(e) => { form.dl_no = (e.target as HTMLInputElement).value; }}
                placeholder="DL-MH-123456"
                style={{ width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "0.375rem", background: "var(--surface-1)", color: "var(--text-primary)", fontSize: "0.875rem", boxSizing: "border-box" }}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.375rem" }}>Business Address (printed on invoices)</label>
              <input
                value={form.address}
                onInput$={(e) => { form.address = (e.target as HTMLInputElement).value; }}
                placeholder="123 Main St, City, State - 400001"
                style={{ width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "0.375rem", background: "var(--surface-1)", color: "var(--text-primary)", fontSize: "0.875rem", boxSizing: "border-box" }}
              />
            </div>
          </div>

          {/* Invoice Terms */}
          <div style={{ marginTop: "1rem" }}>
            <label style={{ display: "block", fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.375rem" }}>
              Invoice Terms &amp; Conditions
              <span style={{ fontSize: "0.7rem", marginLeft: "0.375rem", color: "var(--text-secondary)" }}>(printed at bottom of every invoice)</span>
            </label>
            <textarea
              value={form.invoice_terms}
              onInput$={(e) => { form.invoice_terms = (e.target as HTMLTextAreaElement).value; }}
              rows={4}
              placeholder={`Payment is due within 30 days of invoice date. Goods once sold are not returnable unless defective. All disputes are subject to local jurisdiction. E. & O. E. (Errors and Omissions Excepted). We are not responsible for delays caused by circumstances beyond our control. GST as applicable. Interest at 2% per month will be charged on overdue amounts. Thank you for your business.`}
              style={{ width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "0.375rem", background: "var(--surface-1)", color: "var(--text-primary)", fontSize: "0.8125rem", lineHeight: "1.5", resize: "vertical", minHeight: "6rem", boxSizing: "border-box", fontFamily: "inherit" }}
            />
          </div>
        </div>
      )}

      {/* Currency + Country row */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1.5rem" }}>
        <div>
          <label style={{ display: "block", fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.375rem" }}>Home Currency</label>
          <input
            value={form.currency}
            onInput$={(e) => { form.currency = (e.target as HTMLInputElement).value.toUpperCase(); }}
            placeholder="INR"
            maxLength={3}
            style={{ width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "0.375rem", background: "var(--surface-2)", color: "var(--text-primary)", fontSize: "0.875rem", boxSizing: "border-box" }}
          />
        </div>
        <div>
          <label style={{ display: "block", fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.375rem" }}>Country (ISO-2)</label>
          <input
            value={form.country}
            onInput$={(e) => { form.country = (e.target as HTMLInputElement).value.toUpperCase(); }}
            placeholder="IN"
            maxLength={2}
            style={{ width: "100%", padding: "0.5rem 0.75rem", border: "1px solid var(--border)", borderRadius: "0.375rem", background: "var(--surface-2)", color: "var(--text-primary)", fontSize: "0.875rem", boxSizing: "border-box" }}
          />
        </div>
      </div>

      {err.value && (
        <div style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)", borderRadius: "0.5rem", padding: "0.75rem 1rem", color: "#ef4444", fontSize: "0.875rem", marginBottom: "1rem" }}>
          {err.value}
        </div>
      )}

      {done.value && (
        <div style={{ background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.25)", borderRadius: "0.5rem", padding: "0.75rem 1rem", color: "#10b981", fontSize: "0.875rem", marginBottom: "1rem" }}>
          ✓ Tax regime saved. Chart of accounts seeded. Redirecting…
        </div>
      )}

      <button type="button" class="btn btn-primary" onClick$={handleSave}
        disabled={saving.value || !form.regime}>
        {saving.value ? "Saving…" : "Save & Continue →"}
      </button>
    </div>
  );
});
