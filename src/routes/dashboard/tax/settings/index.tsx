// src/routes/dashboard/tax/settings/index.tsx
// Tax regime setup + GST rate seeding + default rate picker.
//
// Flow:
//   1. Pick regime (GST / VAT / SalesTax / None)
//   2. Fill in GSTIN + legal name (GST only)
//   3. Toggle E-Invoice / E-Way (GST only)
//   4. Set home currency + country
//   5. Save → fin_set_tax_regime → fin_seed_default_accounts
//   6. Seed GST rates → fin_seed_gst_rates → shows rate list
//   7. Pick default rate → fin_assign_tax_rate_to_item not needed here;
//      the default is stored in fin_tax_configs.default_tax_rate_id
//      (or shown as a UI hint for products).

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

const inputStyle = "width:100%;padding:0.5rem 0.75rem;border:1px solid var(--border);border-radius:0.375rem;background:var(--field-fill,var(--surface-2));color:var(--text-primary);font-size:0.875rem;box-sizing:border-box;";
const labelStyle = { display: "block", fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.375rem" };

export default component$(() => {
  const nav        = useNavigate();
  const saving     = useSignal(false);
  const done       = useSignal(false);
  const err        = useSignal<string | null>(null);
  const seeding     = useSignal(false);
  const seedDone    = useSignal(false);
  const taxRates    = useSignal<{ id: string; name: string; rate_pct: number }[]>([]);
  const defaultRate  = useSignal("");
  const defaultSaved = useSignal(false);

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

  const loadRates = $(async () => {
    try {
      const rates = await invoke<{ id: string; name: string; rate_pct: number }[]>("fin_list_tax_rates");
      taxRates.value = rates;
    } catch { /* noop */ }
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
        const country = settings.country ?? "IN";
        form.country  = country;
        form.currency = settings.currency ?? "INR";
        const suggestion = REGIMES.find(r => r.suggest.includes(country));
        if (suggestion) form.regime = suggestion.id;
      }
    } catch { /* noop */ }

    // Load existing seeded rates + current default
    await loadRates();
    try {
      const def = await invoke<string | null>("fin_get_default_tax_rate");
      if (def) defaultRate.value = def;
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
      // Auto-seed rates for GST regime
      if (form.regime === "GST") {
        await invoke("fin_seed_gst_rates");
        await loadRates();
        seedDone.value = true;
      }
      done.value = true;
      setTimeout(() => nav("/dashboard/tax/"), 1200);
    } catch (e: any) {
      err.value = e?.message ?? String(e);
    } finally {
      saving.value = false;
    }
  });

  const handleSeedRates = $(async () => {
    seeding.value = true;
    try {
      await invoke("fin_seed_gst_rates");
      await loadRates();
      seedDone.value = true;
    } catch (e: any) {
      err.value = e?.message ?? String(e);
    } finally {
      seeding.value = false;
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
                border: selected ? "2px solid var(--button-primary-bg,var(--text-primary))" : "1px solid var(--border)",
                borderRadius: "0.75rem",
                background: selected ? "var(--surface-3)" : "var(--surface-2)",
                cursor: "pointer",
                textAlign: "left",
                transition: "all 150ms",
              }}>
              <div style={{ fontSize: "1.5rem", marginBottom: "0.5rem" }}>{r.flag}</div>
              <div style={{ fontWeight: 700, fontSize: "0.9375rem",
                color: selected ? "var(--button-primary-bg,var(--text-primary))" : "var(--text-primary)",
                marginBottom: "0.25rem" }}>{r.label}</div>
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
              <label style={labelStyle}>GSTIN</label>
              <input
                value={form.gstin}
                onInput$={(e) => { form.gstin = (e.target as HTMLInputElement).value; }}
                placeholder="22AAAAA0000A1Z5"
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Legal Business Name</label>
              <input
                value={form.legal_name}
                onInput$={(e) => { form.legal_name = (e.target as HTMLInputElement).value; }}
                placeholder="Acme Traders Pvt Ltd"
                style={inputStyle}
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
          <label style={labelStyle}>Home Currency</label>
          <input
            value={form.currency}
            onInput$={(e) => { form.currency = (e.target as HTMLInputElement).value.toUpperCase(); }}
            placeholder="INR"
            maxLength={3}
            style={inputStyle}
          />
        </div>
        <div>
          <label style={labelStyle}>Country (ISO-2)</label>
          <input
            value={form.country}
            onInput$={(e) => { form.country = (e.target as HTMLInputElement).value.toUpperCase(); }}
            placeholder="IN"
            maxLength={2}
            style={inputStyle}
          />
        </div>
      </div>

      {/* GST Rates section */}
      {(form.regime === "GST" || taxRates.value.length > 0) && (
        <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.75rem", padding: "1.25rem", marginBottom: "1.5rem" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: taxRates.value.length > 0 ? "1rem" : 0 }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>GST Rate Slabs</div>
              <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", marginTop: "0.125rem" }}>
                {taxRates.value.length > 0
                  ? `${taxRates.value.length} rates active — assign to products in Shop → Products`
                  : "Seed standard GST slabs (0%, 5%, 12%, 18%, 28%)"}
              </div>
            </div>
            <button type="button" class="btn btn-secondary" onClick$={handleSeedRates}
              disabled={seeding.value}>
              {seeding.value ? "Seeding…" : seedDone.value ? "✓ Re-seed" : "Seed GST Rates"}
            </button>
          </div>

          {taxRates.value.length > 0 && (
            <>
              {/* Rate list */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "1rem" }}>
                {taxRates.value.map(r => (
                  <span key={r.id} style={{
                    padding: "0.25rem 0.75rem",
                    borderRadius: "999px",
                    background: "var(--surface-3,var(--surface-1))",
                    border: "1px solid var(--border)",
                    fontSize: "0.8125rem",
                    fontWeight: 600,
                  }}>
                    {r.name} · {r.rate_pct}%
                  </span>
                ))}
              </div>

              {/* Default rate picker */}
              <div>
                <label style={labelStyle}>Default Rate for New Products</label>
                <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                  <select
                    value={defaultRate.value}
                    onChange$={$(async (e) => {
                      const v = (e.target as HTMLSelectElement).value;
                      defaultRate.value = v;
                      defaultSaved.value = false;
                      if (v) {
                        try {
                          await invoke("fin_set_default_tax_rate", { rateId: v });
                          defaultSaved.value = true;
                          setTimeout(() => { defaultSaved.value = false; }, 2000);
                        } catch { /* noop */ }
                      }
                    })}
                    style={{ ...Object.fromEntries(inputStyle.split(";").filter(Boolean).map(s => { const [k,...v]=s.split(":"); return [k.trim().replace(/-([a-z])/g,(_,c)=>c.toUpperCase()), v.join(":").trim()]; })), height: "38px" }}
                  >
                    <option value="">— No default (set per-product) —</option>
                    {taxRates.value.map(r => (
                      <option key={r.id} value={r.id}>
                        {`${r.name} — ${r.rate_pct}%`}
                      </option>
                    ))}
                  </select>
                  {defaultSaved.value && (
                    <span style={{ fontSize: "0.8125rem", color: "#10b981", whiteSpace: "nowrap" }}>Saved ✓</span>
                  )}
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.375rem" }}>
                  Pre-selected in Shop → Products → Edit for new products.
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {err.value && (
        <div style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)", borderRadius: "0.5rem", padding: "0.75rem 1rem", color: "#ef4444", fontSize: "0.875rem", marginBottom: "1rem" }}>
          {err.value}
        </div>
      )}

      {done.value && (
        <div style={{ background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.25)", borderRadius: "0.5rem", padding: "0.75rem 1rem", color: "#10b981", fontSize: "0.875rem", marginBottom: "1rem" }}>
          ✓ Tax regime saved. Chart of accounts seeded. Rates seeded. Redirecting…
        </div>
      )}

      <button type="button" class="btn btn-primary" onClick$={handleSave}
        disabled={saving.value || !form.regime}>
        {saving.value ? "Saving…" : "Save & Continue →"}
      </button>
    </div>
  );
});
