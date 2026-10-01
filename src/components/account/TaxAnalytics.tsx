/* eslint-disable @typescript-eslint/no-unused-vars */
// src/components/account/TaxAnalytics.tsx
// Comprehensive Tax & Compliance Analytics view matching Billing Analytics design.
// Features: 7d/30d/12m/lifetime time ranges, metric switcher, slab breakdown, 6m trend, and YoY table.

import { component$, useStylesScoped$, useSignal, useVisibleTask$, $, QRL } from "@builder.io/qwik";
import { Link, useNavigate } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import {
  LuArrowLeft,
  LuTrendingUp,
  LuReceipt,
  LuRefreshCw,
  LuPercent,
  LuScale,
  LuFileText,
  LuLayers,
} from "@qwikest/icons/lucide";
import { fmtMoney } from "~/lib/fin-format";

const STYLES = `
  .ta-wrap { max-width: 1080px; margin: 0 auto; }
  .ta-stat-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 1rem;
    margin-bottom: 1.5rem;
  }
  @media (max-width: 900px) { .ta-stat-grid { grid-template-columns: repeat(2, 1fr); } }
  @media (max-width: 540px) { .ta-stat-grid { grid-template-columns: 1fr; } }
  .ta-stat-card {
    padding: 1.25rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    position: relative;
    overflow: hidden;
  }
  .ta-chart-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 1.5rem;
    margin-bottom: 1.5rem;
  }
  .ta-bars-scroll {
    overflow-x: auto;
    overflow-y: visible;
    -webkit-overflow-scrolling: touch;
  }
  .ta-bars {
    height: 190px;
    display: flex;
    align-items: flex-end;
    gap: 4px;
    padding-top: 2.75rem;
    min-width: 100%;
    overflow: visible;
  }
  .ta-bar-wrap {
    flex: 1;
    min-width: 10px;
    position: relative;
    display: flex;
    align-items: flex-end;
    height: 100%;
    cursor: default;
  }
  .ta-bar-tip {
    display: none;
    position: absolute;
    top: 4px;
    left: 50%;
    transform: translateX(-50%);
    background: #1e1e2e;
    border: 1px solid rgba(255,255,255,0.15);
    color: #fff;
    padding: 0.4rem 0.65rem;
    border-radius: 0.4rem;
    font-size: 0.7rem;
    white-space: nowrap;
    z-index: 200;
    pointer-events: none;
    box-shadow: 0 4px 16px rgba(0,0,0,0.5);
  }
  .ta-bar-wrap:hover .ta-bar-tip { display: block; }
  .ta-breakdown-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
    margin-bottom: 1.5rem;
  }
  @media (max-width: 768px) { .ta-breakdown-grid { grid-template-columns: 1fr; } }
  .ta-breakdown-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 1.25rem;
  }
  .ta-select {
    height: 2rem;
    padding: 0 0.75rem;
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    font-size: 0.8125rem;
    background: var(--surface-2);
    color: var(--text-primary);
    cursor: pointer;
  }
  .skeleton {
    background: var(--surface-2);
    border-radius: 0.75rem;
    animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
  }
  @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
`;

interface TaxAnalyticsProps {
  backUrl?: string;
  currency?: string;
}

interface TaxDataPoint {
  date?: string;
  month?: string;
  label?: string;
  tax?: number;
  taxable?: number;
  itc?: number;
  liability?: number;
  invoices?: number;
}

const parseJson = (s?: string | null, def: any = []) => {
  if (!s) return def;
  try { return JSON.parse(s); } catch { return def; }
};

export const TaxAnalytics = component$<TaxAnalyticsProps>(({ backUrl = "/dashboard/tax/", currency = "INR" }) => {
  useStylesScoped$(STYLES);
  const nav = useNavigate();

  const loading = useSignal(true);
  const syncing = useSignal(false);
  const error = useSignal<string | null>(null);
  const analytics = useSignal<any | null>(null);

  const timeRange = useSignal<"7d" | "30d" | "6m" | "12m" | "lifetime">("6m");
  const metricType = useSignal<"tax" | "liability" | "itc" | "invoices">("tax");

  const loadData = $(async () => {
    loading.value = true;
    error.value = null;
    try {
      const data = await invoke<any>("fin_get_tax_analytics");
      analytics.value = data;
    } catch (err: any) {
      console.error("[TaxAnalytics] fetch failed:", err);
      error.value = err?.message || String(err);
    } finally {
      loading.value = false;
    }
  });

  const handleSync = $(async () => {
    syncing.value = true;
    try {
      const fresh = await invoke<any>("fin_aggregate_tax_analytics");
      analytics.value = fresh;
    } catch (err: any) {
      console.error("[TaxAnalytics] sync failed:", err);
      error.value = err?.message || String(err);
    } finally {
      syncing.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    await loadData();
  });

  const d = analytics.value;

  // Compute chart points based on selection
  const chartPoints: TaxDataPoint[] = (() => {
    if (!d) return [];
    if (timeRange.value === "lifetime") {
      const taxObj: Record<string, number> = parseJson(d.tax_lifetime, {});
      const liabObj: Record<string, number> = parseJson(d.liability_lifetime, {});
      const itcObj: Record<string, number> = parseJson(d.itc_lifetime, {});
      const yrs = [...new Set([...Object.keys(taxObj), ...Object.keys(liabObj), ...Object.keys(itcObj)])].sort();
      return yrs.map((y) => ({
        date: y,
        tax: taxObj[y] ?? 0,
        liability: liabObj[y] ?? 0,
        itc: itcObj[y] ?? 0,
        invoices: 0,
      }));
    }

    if (timeRange.value === "7d") {
      const t7: TaxDataPoint[] = parseJson(d.tax_7d, []);
      const l7: TaxDataPoint[] = parseJson(d.liability_7d, []);
      return t7.map((pt, i) => ({
        date: pt.date || `D${i + 1}`,
        tax: pt.tax ?? 0,
        liability: l7[i]?.liability ?? 0,
        itc: 0,
        invoices: pt.invoices ?? 0,
      }));
    }

    if (timeRange.value === "30d") {
      const t30: TaxDataPoint[] = parseJson(d.tax_30d, []);
      const l30: TaxDataPoint[] = parseJson(d.liability_30d, []);
      return t30.map((pt, i) => ({
        date: pt.date || `D${i + 1}`,
        tax: pt.tax ?? 0,
        liability: l30[i]?.liability ?? 0,
        itc: 0,
        invoices: pt.invoices ?? 0,
      }));
    }

    if (timeRange.value === "6m") {
      const all12 = parseJson(d.tax_12m, []);
      return all12.slice(-6);
    }

    // 12m
    return parseJson(d.tax_12m, []);
  })();

  const maxVal = Math.max(
    ...chartPoints.map((p) => {
      if (metricType.value === "invoices") return p.invoices ?? 0;
      if (metricType.value === "liability") return p.liability ?? 0;
      if (metricType.value === "itc") return p.itc ?? 0;
      return p.tax ?? 0;
    }),
    1
  );

  const slabsObj: Record<string, number> = parseJson(d?.slab_breakdown, {});
  const slabEntries = Object.entries(slabsObj).sort((a, b) => b[1] - a[1]);
  const totalSlabTax = slabEntries.reduce((sum, [, val]) => sum + val, 0);

  // Lifetime Multi-Year Table points
  const yearlyTax: TaxDataPoint[] = (() => {
    if (!d) return [];
    const taxObj: Record<string, number> = parseJson(d.tax_lifetime, {});
    const liabObj: Record<string, number> = parseJson(d.liability_lifetime, {});
    const itcObj: Record<string, number> = parseJson(d.itc_lifetime, {});
    const yrs = [...new Set([...Object.keys(taxObj), ...Object.keys(liabObj), ...Object.keys(itcObj)])].sort();
    return yrs.map((y) => ({
      date: y,
      tax: taxObj[y] ?? 0,
      liability: liabObj[y] ?? 0,
      itc: itcObj[y] ?? 0,
    }));
  })();

  const len = chartPoints.length;
  const xLabels = len > 0
    ? [
        chartPoints[0].date || chartPoints[0].label || "",
        len >= 6 ? chartPoints[Math.floor(len / 2)].date || chartPoints[Math.floor(len / 2)].label || "" : null,
        len > 1 ? chartPoints[len - 1].date || chartPoints[len - 1].label || "" : null,
      ].filter(Boolean) as string[]
    : [];

  return (
    <div style={{ padding: "1.5rem" }}>
      <div class="ta-wrap">
        {/* Top Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.5rem", flexWrap: "wrap", gap: "1rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <Link
              href={backUrl}
              style={{
                background: "transparent",
                border: "none",
                color: "var(--text-secondary)",
                textDecoration: "none",
                display: "flex",
                alignItems: "center",
                gap: "0.35rem",
                fontSize: "0.875rem",
                padding: "0.25rem",
              }}
            >
              <LuArrowLeft style="width:1rem;height:1rem;" />
              Tax Hub
            </Link>
            <span style={{ color: "var(--border)" }}>/</span>
            <h1 style={{ fontSize: "1.125rem", fontWeight: "600", color: "var(--text-primary)", margin: 0 }}>
              Tax & Compliance Analytics
            </h1>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              onClick$={handleSync}
              disabled={syncing.value}
              style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}
            >
              <LuRefreshCw style={`width:0.875rem;height:0.875rem; ${syncing.value ? "animation: spin 1s linear infinite;" : ""}`} />
              {syncing.value ? "Re-aggregating..." : "Sync Analytics"}
            </button>
          </div>
        </div>

        {/* Error Alert */}
        {error.value && (
          <div style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "0.5rem", padding: "1rem", color: "#ef4444", fontSize: "0.875rem", marginBottom: "1.25rem" }}>
            {error.value}
          </div>
        )}

        {/* Skeletons */}
        {loading.value ? (
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "1rem", marginBottom: "1.25rem" }}>
              {[1, 2, 3, 4].map((i) => (
                <div key={i} class="skeleton" style={{ height: "100px", animationDelay: `${i * 120}ms` }} />
              ))}
            </div>
            <div class="skeleton" style={{ height: "320px", marginBottom: "1.25rem" }} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <div class="skeleton" style={{ height: "220px" }} />
              <div class="skeleton" style={{ height: "220px" }} />
            </div>
          </div>
        ) : d ? (
          <>
            {/* Stat Cards */}
            <div class="ta-stat-grid">
              {/* Gross Output Tax */}
              <div class="ta-stat-card" style="background: linear-gradient(145deg, var(--surface-2), var(--surface-3));">
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", color: "var(--text-secondary)", fontSize: "0.8125rem", marginBottom: "0.5rem" }}>
                  <LuReceipt style="width:0.875rem;height:0.875rem;" /> Gross Output Tax
                </div>
                <div style={{ fontSize: "1.625rem", fontWeight: "700", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                  {fmtMoney(d.total_tax_collected ?? 0, currency)}
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>
                  Across {d.total_tax_invoices ?? 0} sales invoices
                </div>
              </div>

              {/* Net Tax Liability */}
              <div class="ta-stat-card" style="background: linear-gradient(145deg, rgba(245,158,11,0.12), rgba(245,158,11,0.04)); border-color: rgba(245,158,11,0.3);">
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", color: "#f59e0b", fontSize: "0.8125rem", marginBottom: "0.5rem" }}>
                  <LuScale style="width:0.875rem;height:0.875rem;" /> Net Tax Liability
                </div>
                <div style={{ fontSize: "1.625rem", fontWeight: "700", color: d.net_tax_liability > 0 ? "#f59e0b" : "#10b981", fontVariantNumeric: "tabular-nums" }}>
                  {fmtMoney(d.net_tax_liability ?? 0, currency)}
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>
                  {d.net_tax_liability > 0 ? "Payable after credit offset" : "Zero net payable"}
                </div>
              </div>

              {/* Input Tax Credit (ITC) */}
              <div class="ta-stat-card" style="background: linear-gradient(145deg, rgba(16,185,129,0.12), rgba(16,185,129,0.04)); border-color: rgba(16,185,129,0.3);">
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", color: "#10b981", fontSize: "0.8125rem", marginBottom: "0.5rem" }}>
                  <LuTrendingUp style="width:0.875rem;height:0.875rem;" /> Input Credit (ITC)
                </div>
                <div style={{ fontSize: "1.625rem", fontWeight: "700", color: "#10b981", fontVariantNumeric: "tabular-nums" }}>
                  {fmtMoney(d.total_itc_claimed ?? 0, currency)}
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>
                  {d.total_tax_collected > 0
                    ? `${((d.total_itc_claimed / d.total_tax_collected) * 100).toFixed(1)}% tax offset claimed`
                    : "From purchases & expenses"}
                </div>
              </div>

              {/* Taxable Turnover */}
              <div class="ta-stat-card">
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", color: "var(--text-secondary)", fontSize: "0.8125rem", marginBottom: "0.5rem" }}>
                  <LuPercent style="width:0.875rem;height:0.875rem;" /> Taxable Turnover
                </div>
                <div style={{ fontSize: "1.625rem", fontWeight: "700", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                  {fmtMoney(d.total_taxable_amount ?? 0, currency)}
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>
                  {d.last_aggregated_at
                    ? `Synced ${new Date(d.last_aggregated_at).toLocaleDateString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}`
                    : "Ready to aggregate"}
                </div>
              </div>
            </div>

            {/* Time Series Bar Chart Card */}
            <div class="ta-chart-card">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.25rem", flexWrap: "wrap", gap: "0.75rem" }}>
                <div>
                  <h3 style={{ fontSize: "1rem", fontWeight: "600", margin: 0, color: "var(--text-primary)" }}>
                    {metricType.value === "tax"
                      ? "Gross Tax Collection"
                      : metricType.value === "liability"
                      ? "Net Tax Liability"
                      : metricType.value === "itc"
                      ? "Input Tax Credit (ITC)"
                      : "Tax Invoices Count"}{" "}
                    Trend
                  </h3>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                    Telemetry aggregation over selected range
                  </span>
                </div>

                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <select
                    class="ta-select"
                    value={metricType.value}
                    onChange$={(e) => {
                      metricType.value = (e.target as HTMLSelectElement).value as any;
                    }}
                  >
                    <option value="tax">Tax Collected</option>
                    <option value="liability">Net Liability</option>
                    <option value="itc">Input Credit (ITC)</option>
                    <option value="invoices"># Invoices</option>
                  </select>

                  <select
                    class="ta-select"
                    value={timeRange.value}
                    onChange$={(e) => {
                      timeRange.value = (e.target as HTMLSelectElement).value as any;
                    }}
                  >
                    <option value="7d">Last 7 Days</option>
                    <option value="30d">Last 30 Days</option>
                    <option value="6m">Last 6 Months</option>
                    <option value="12m">Last 12 Months</option>
                    <option value="lifetime">Lifetime (Yearly)</option>
                  </select>
                </div>
              </div>

              {chartPoints.length > 0 ? (
                <>
                  <div class="ta-bars-scroll">
                    <div class="ta-bars">
                      {chartPoints.map((pt, idx) => {
                        const val =
                          metricType.value === "invoices"
                            ? pt.invoices ?? 0
                            : metricType.value === "liability"
                            ? pt.liability ?? 0
                            : metricType.value === "itc"
                            ? pt.itc ?? 0
                            : pt.tax ?? 0;

                        const h = maxVal > 0 ? Math.max((val / maxVal) * 165, val > 0 ? 5 : 0) : 0;
                        const dateLabel = pt.date || pt.label || `M${idx + 1}`;

                        const bg =
                          metricType.value === "liability"
                            ? "linear-gradient(180deg, #f59e0b 0%, rgba(245,158,11,0.25) 100%)"
                            : metricType.value === "itc"
                            ? "linear-gradient(180deg, #3b82f6 0%, rgba(59,130,246,0.25) 100%)"
                            : metricType.value === "invoices"
                            ? "linear-gradient(180deg, #8b5cf6 0%, rgba(139,92,246,0.25) 100%)"
                            : "linear-gradient(180deg, #10b981 0%, rgba(16,185,129,0.25) 100%)";

                        const borderCol =
                          metricType.value === "liability"
                            ? "#f59e0b"
                            : metricType.value === "itc"
                            ? "#3b82f6"
                            : metricType.value === "invoices"
                            ? "#8b5cf6"
                            : "#10b981";

                        return (
                          <div key={idx} class="ta-bar-wrap">
                            <div class="ta-bar-tip">
                              <div style={{ fontWeight: 600, marginBottom: "0.2rem", fontSize: "0.7rem", color: "rgba(255,255,255,0.6)" }}>
                                {dateLabel}
                              </div>
                              <div style={{ fontWeight: 700 }}>
                                {metricType.value === "invoices"
                                  ? `${val} invoice${val !== 1 ? "s" : ""}`
                                  : fmtMoney(val, currency)}
                              </div>
                            </div>
                            <div
                              style={{
                                width: "100%",
                                height: `${h}px`,
                                borderRadius: "0.25rem 0.25rem 0 0",
                                background: bg,
                                border: `1px solid ${borderCol}`,
                              }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "var(--text-secondary)", paddingTop: "0.625rem", borderTop: "1px solid var(--border)" }}>
                    {xLabels[0] && <span style={{ flex: 1, textAlign: "left" }}>{xLabels[0]}</span>}
                    {xLabels.length === 3 && <span style={{ flex: 1, textAlign: "center" }}>{xLabels[1]}</span>}
                    {xLabels.length >= 2 && <span style={{ flex: 1, textAlign: "right" }}>{xLabels[xLabels.length - 1]}</span>}
                  </div>
                </>
              ) : (
                <div style={{ height: "200px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-secondary)", fontSize: "0.875rem" }}>
                  No tax data recorded yet
                </div>
              )}
            </div>

            {/* Breakdown Cards Grid */}
            <div class="ta-breakdown-grid">
              {/* Slab Breakdown */}
              <div class="ta-breakdown-card">
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem" }}>
                  <LuLayers style="width:1rem;height:1rem;color:var(--accent);" />
                  <h3 style={{ fontSize: "0.9375rem", fontWeight: 600, margin: 0, color: "var(--text-primary)" }}>
                    Tax Rate Slab Breakdown
                  </h3>
                </div>

                {slabEntries.length > 0 ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    {slabEntries.map(([slab, amt]) => {
                      const pct = totalSlabTax > 0 ? (amt / totalSlabTax) * 100 : 0;
                      return (
                        <div key={slab}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8125rem", marginBottom: "0.25rem" }}>
                            <span style={{ fontWeight: 500, color: "var(--text-primary)" }}>{slab}</span>
                            <span style={{ fontWeight: 600 }}>{fmtMoney(amt, currency)} ({pct.toFixed(1)}%)</span>
                          </div>
                          <div style={{ height: "5px", background: "var(--border)", borderRadius: "3px", overflow: "hidden" }}>
                            <div style={{ height: "100%", width: `${pct}%`, background: "var(--accent)", borderRadius: "3px" }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p style={{ color: "var(--text-secondary)", fontSize: "0.8125rem", margin: 0 }}>
                    No rate slabs recorded on sales yet
                  </p>
                )}
              </div>

              {/* Multi-Year Overview Table */}
              <div class="ta-breakdown-card">
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "1rem" }}>
                  <LuFileText style="width:1rem;height:1rem;color:#10b981;" />
                  <h3 style={{ fontSize: "0.9375rem", fontWeight: 600, margin: 0, color: "var(--text-primary)" }}>
                    Year-by-Year Tax Summary
                  </h3>
                </div>

                {yearlyTax.length > 0 ? (
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8125rem" }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border)" }}>
                        <th style={{ textAlign: "left", padding: "0.4rem 0.5rem", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase" }}>Year</th>
                        <th style={{ textAlign: "right", padding: "0.4rem 0.5rem", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase" }}>Collected</th>
                        <th style={{ textAlign: "right", padding: "0.4rem 0.5rem", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase" }}>ITC</th>
                        <th style={{ textAlign: "right", padding: "0.4rem 0.5rem", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase" }}>Liability</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...yearlyTax].reverse().map((pt, i) => (
                        <tr key={i} style={{ borderBottom: "1px solid var(--border)" }}>
                          <td style={{ padding: "0.5rem", fontWeight: 600 }}>{pt.date}</td>
                          <td style={{ padding: "0.5rem", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmtMoney(pt.tax ?? 0, currency)}</td>
                          <td style={{ padding: "0.5rem", textAlign: "right", color: "#10b981", fontVariantNumeric: "tabular-nums" }}>{fmtMoney(pt.itc ?? 0, currency)}</td>
                          <td style={{ padding: "0.5rem", textAlign: "right", color: (pt.liability ?? 0) > 0 ? "#f59e0b" : "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>{fmtMoney(pt.liability ?? 0, currency)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p style={{ color: "var(--text-secondary)", fontSize: "0.8125rem", margin: 0 }}>
                    No annual tax history yet
                  </p>
                )}
              </div>
            </div>
          </>
        ) : (
          <div style={{ textAlign: "center", padding: "4rem", color: "var(--text-secondary)" }}>
            No tax analytics data yet — click "Sync Analytics" to aggregate.
          </div>
        )}
      </div>
    </div>
  );
});
