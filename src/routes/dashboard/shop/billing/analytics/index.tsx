// src/routes/dashboard/shop/billing/analytics/index.tsx
// Reads from BillingCtx — data loaded by parent layout.tsx.
// Same pattern as store/digital-download/analytics/index.tsx — zero invoke here.

import { component$, useContext, useStylesScoped$, $ } from "@builder.io/qwik";
import { useNavigate } from "@builder.io/qwik-city";
import { BillingCtx } from "../layout";
import { LuArrowLeft, LuTrendingUp, LuReceipt, LuPercent } from "@qwikest/icons/lucide";

const STYLES = `
  .ba-wrap { max-width: 960px; margin: 0 auto; }
  .ba-stat-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 1rem;
    margin-bottom: 1.5rem;
  }
  @media (max-width: 640px) { .ba-stat-grid { grid-template-columns: 1fr 1fr; } }
  .ba-stat-card {
    padding: 1.25rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
  }
  .ba-chart-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 1.5rem;
    margin-bottom: 1.5rem;
  }
  .ba-bars {
    height: 200px;
    display: flex;
    align-items: flex-end;
    gap: 3px;
    padding-top: 2rem;
    overflow-x: auto;
  }
  .ba-bar-wrap {
    flex: 1;
    min-width: 8px;
    position: relative;
    display: flex;
    align-items: flex-end;
    height: 100%;
    cursor: default;
  }
  .ba-bar-tip {
    display: none;
    position: absolute;
    bottom: 100%;
    left: 50%;
    transform: translateX(-50%);
    background: var(--surface-3);
    border: 1px solid var(--border);
    color: var(--text-primary);
    padding: 0.375rem 0.625rem;
    border-radius: 0.375rem;
    font-size: 0.75rem;
    white-space: nowrap;
    z-index: 50;
    margin-bottom: 0.375rem;
    pointer-events: none;
  }
  .ba-bar-wrap:hover .ba-bar-tip { display: block; }
  .ba-breakdown {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
    margin-bottom: 1.5rem;
  }
  @media (max-width: 640px) { .ba-breakdown { grid-template-columns: 1fr; } }
  .ba-breakdown-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 1.25rem;
  }
  .skeleton {
    background: var(--surface-2);
    border-radius: 0.75rem;
    animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
  }
  @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
`;

interface Pt { date: string; revenue?: number; profit?: number; invoices?: number; }

const fmt = (n: number) => {
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
  if (n >= 1000)   return `₹${(n / 1000).toFixed(1)}k`;
  return `₹${n.toFixed(0)}`;
};
const parseJson = (s: string, def: any = []) => { try { return JSON.parse(s); } catch { return def; } };
const lifetimeArr = (rStr: string, pStr: string): Pt[] => {
  const r: Record<string, number> = parseJson(rStr, {});
  const p: Record<string, number> = parseJson(pStr, {});
  const yrs = [...new Set([...Object.keys(r), ...Object.keys(p)])].sort();
  return yrs.map(y => ({ date: y, revenue: r[y] ?? 0, profit: p[y] ?? 0, invoices: 0 }));
};

export default component$(() => {
  useStylesScoped$(STYLES);
  const nav   = useNavigate();
  const store = useContext(BillingCtx);  // ← same as digital-download

  const range  = useContext(BillingCtx).analytics ? "30d" : "30d"; // just for type safety
  const getRange  = () => "30d" as "7d" | "30d" | "12m" | "lifetime";
  const getMetric = () => "revenue" as "revenue" | "profit";

  // These are reactive signals owned by this page only
  const pageRange  = { value: "30d" as "7d" | "30d" | "12m" | "lifetime" };
  const pageMetric = { value: "revenue" as "revenue" | "profit" };

  const pts = (d: NonNullable<typeof store.analytics>, rng: string): Pt[] => {
    if (rng === "lifetime") return lifetimeArr(d.revenue_lifetime, d.profit_lifetime);
    const rStr = rng === "7d" ? d.revenue_7d : rng === "30d" ? d.revenue_30d : d.revenue_12m;
    const pStr = rng === "7d" ? d.profit_7d  : rng === "30d" ? d.profit_30d  : d.profit_12m;
    const rArr: Pt[] = parseJson(rStr, []);
    const pArr: Pt[] = parseJson(pStr, []);
    return rArr.map((pt, i) => ({ date: pt.date, revenue: pt.revenue ?? 0, profit: pArr[i]?.profit ?? 0, invoices: pt.invoices ?? 0 }));
  };

  return (
    <div style={{ padding: "1.5rem" }}>
      <div class="ba-wrap">

        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", marginBottom: "1.5rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <button type="button" onClick$={$(() => nav("/dashboard/shop/billing/"))}
              style={{ background: "transparent", border: "none", color: "var(--text-secondary)", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.35rem", fontSize: "0.875rem", padding: "0.25rem" }}>
              <LuArrowLeft style="width:1rem;height:1rem;" />
              Billing
            </button>
            <span style={{ color: "var(--border)" }}>/</span>
            <h1 style={{ fontSize: "1.125rem", fontWeight: "600", color: "var(--text-primary)", margin: 0 }}>Analytics</h1>
          </div>
        </div>

        {/* Error */}
        {store.error && !store.loading && (
          <div style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "0.5rem", padding: "1rem", color: "#ef4444", fontSize: "0.875rem", marginBottom: "1rem" }}>
            {store.error}
          </div>
        )}

        {/* Skeleton — same pattern as digital-download */}
        {store.loading ? (
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem", marginBottom: "1rem" }}>
              <div class="skeleton" style={{ height: "100px" }} />
              <div class="skeleton" style={{ height: "100px", animationDelay: "150ms" }} />
              <div class="skeleton" style={{ height: "100px", animationDelay: "300ms" }} />
            </div>
            <div class="skeleton" style={{ height: "320px", marginBottom: "1rem", animationDelay: "450ms" }} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <div class="skeleton" style={{ height: "200px", animationDelay: "600ms" }} />
              <div class="skeleton" style={{ height: "200px", animationDelay: "750ms" }} />
            </div>
          </div>
        ) : store.analytics ? (() => {
          const d      = store.analytics!;
          const margin = d.total_revenue > 0 ? (d.total_profit / d.total_revenue) * 100 : 0;

          return (
            <>
              {/* Stat Cards */}
              <div class="ba-stat-grid">
                <div class="ba-stat-card" style="background: linear-gradient(145deg, var(--surface-2), var(--surface-3));">
                  <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", color: "var(--text-secondary)", fontSize: "0.8125rem", marginBottom: "0.5rem" }}>
                    <LuReceipt style="width:0.875rem;height:0.875rem;" /> Lifetime Revenue
                  </div>
                  <div style={{ fontSize: "1.75rem", fontWeight: "700", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>{fmt(d.total_revenue)}</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>{d.total_invoices} invoices total</div>
                </div>

                <div class="ba-stat-card" style="background: linear-gradient(145deg, rgba(16,185,129,0.12), rgba(16,185,129,0.06)); border-color: rgba(16,185,129,0.25);">
                  <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", color: "#10b981", fontSize: "0.8125rem", marginBottom: "0.5rem" }}>
                    <LuTrendingUp style="width:0.875rem;height:0.875rem;" /> Lifetime Profit
                  </div>
                  <div style={{ fontSize: "1.75rem", fontWeight: "700", color: d.total_profit > 0 ? "#10b981" : "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>{fmt(d.total_profit)}</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>{d.total_profit > 0 ? `${margin.toFixed(1)}% avg margin` : "no cost data yet"}</div>
                </div>

                <div class="ba-stat-card">
                  <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", color: "var(--text-secondary)", fontSize: "0.8125rem", marginBottom: "0.5rem" }}>
                    <LuPercent style="width:0.875rem;height:0.875rem;" /> Avg Margin
                  </div>
                  <div style={{ fontSize: "1.75rem", fontWeight: "700", color: margin > 0 ? "var(--text-primary)" : "var(--text-secondary)" }}>{margin > 0 ? `${margin.toFixed(1)}%` : "—"}</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>synced {d.last_aggregated_at.slice(0, 16).replace("T", " ")} UTC</div>
                </div>
              </div>

              {/* Chart — 30d revenue by default */}
              {(() => {
                const chart  = pts(d, "30d");
                const maxVal = Math.max(...chart.map(p => p.revenue ?? 0), 1);
                return (
                  <div class="ba-chart-card">
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.25rem" }}>
                      <h3 style={{ fontSize: "1rem", fontWeight: "600", margin: 0, color: "var(--text-primary)" }}>Revenue — Last 30 Days</h3>
                    </div>
                    {chart.length > 0 ? (
                      <>
                        <div class="ba-bars">
                          {chart.map((pt, i) => {
                            const val = pt.revenue ?? 0;
                            const h   = maxVal > 0 ? Math.max((val / maxVal) * 160, val > 0 ? 4 : 0) : 0;
                            return (
                              <div key={i} class="ba-bar-wrap">
                                <div class="ba-bar-tip">
                                  <div style={{ fontWeight: 600, marginBottom: "0.2rem" }}>{pt.date}</div>
                                  <div>Revenue: {fmt(val)}</div>
                                  {pt.invoices ? <div>{pt.invoices} invoice{pt.invoices !== 1 ? "s" : ""}</div> : null}
                                </div>
                                <div style={{ width: "100%", height: `${h}px`, borderRadius: "0.25rem 0.25rem 0 0", opacity: 0.85,
                                  background: "linear-gradient(180deg,var(--accent) 0%,rgba(99,102,241,0.3) 100%)",
                                  border: "1px solid var(--accent)",
                                }} />
                              </div>
                            );
                          })}
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "var(--text-secondary)", paddingTop: "0.625rem", borderTop: "1px solid var(--border)" }}>
                          <span>{chart[0]?.date}</span>
                          {chart.length > 2 && <span>{chart[Math.floor(chart.length / 2)]?.date}</span>}
                          {chart.length > 1 && <span>{chart[chart.length - 1]?.date}</span>}
                        </div>
                      </>
                    ) : (
                      <div style={{ height: "200px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-secondary)", fontSize: "0.875rem" }}>
                        No invoices in last 30 days
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Profit chart — 30d */}
              {(() => {
                const chart  = pts(d, "30d");
                const maxVal = Math.max(...chart.map(p => p.profit ?? 0), 1);
                const hasProfitData = chart.some(p => (p.profit ?? 0) > 0);
                if (!hasProfitData) return null;
                return (
                  <div class="ba-chart-card">
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.25rem" }}>
                      <h3 style={{ fontSize: "1rem", fontWeight: "600", margin: 0, color: "var(--text-primary)" }}>Profit — Last 30 Days</h3>
                    </div>
                    <div class="ba-bars">
                      {chart.map((pt, i) => {
                        const val = pt.profit ?? 0;
                        const h   = maxVal > 0 ? Math.max((val / maxVal) * 160, val > 0 ? 4 : 0) : 0;
                        return (
                          <div key={i} class="ba-bar-wrap">
                            <div class="ba-bar-tip">
                              <div style={{ fontWeight: 600, marginBottom: "0.2rem" }}>{pt.date}</div>
                              <div>Profit: {fmt(val)}</div>
                            </div>
                            <div style={{ width: "100%", height: `${h}px`, borderRadius: "0.25rem 0.25rem 0 0", opacity: 0.85,
                              background: "linear-gradient(180deg,#10b981 0%,rgba(16,185,129,0.3) 100%)",
                              border: "1px solid #10b981",
                            }} />
                          </div>
                        );
                      })}
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "var(--text-secondary)", paddingTop: "0.625rem", borderTop: "1px solid var(--border)" }}>
                      <span>{chart[0]?.date}</span>
                      {chart.length > 1 && <span>{chart[chart.length - 1]?.date}</span>}
                    </div>
                  </div>
                );
              })()}

              {/* Yearly table */}
              {(() => {
                const yearly = lifetimeArr(d.revenue_lifetime, d.profit_lifetime);
                if (yearly.length === 0) return null;
                return (
                  <div class="ba-chart-card">
                    <h3 style={{ fontSize: "1rem", fontWeight: "600", margin: "0 0 1rem 0", color: "var(--text-primary)" }}>Year-by-Year</h3>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
                      <thead>
                        <tr style={{ borderBottom: "1px solid var(--border)" }}>
                          {["Year","Revenue","Profit","Margin"].map(h => (
                            <th key={h} style={{ textAlign: h === "Year" ? "left" : "right", padding: "0.5rem 0.75rem", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {[...yearly].reverse().map((pt, i) => {
                          const rev = pt.revenue ?? 0;
                          const prf = pt.profit  ?? 0;
                          return (
                            <tr key={i} style={{ borderBottom: "1px solid var(--border)" }}>
                              <td style={{ padding: "0.625rem 0.75rem", fontWeight: 600 }}>{pt.date}</td>
                              <td style={{ padding: "0.625rem 0.75rem", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmt(rev)}</td>
                              <td style={{ padding: "0.625rem 0.75rem", textAlign: "right", color: prf > 0 ? "#10b981" : "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>{prf > 0 ? fmt(prf) : "—"}</td>
                              <td style={{ padding: "0.625rem 0.75rem", textAlign: "right", color: "var(--text-secondary)" }}>{rev > 0 ? `${(prf/rev*100).toFixed(1)}%` : "—"}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })()}

              {/* Best days */}
              <div class="ba-breakdown">
                <div class="ba-breakdown-card">
                  <h3 style={{ fontSize: "0.875rem", fontWeight: 600, margin: "0 0 0.875rem 0", color: "var(--text-primary)" }}>Best Revenue Days (30d)</h3>
                  {(() => {
                    const arr: Pt[] = parseJson(d.revenue_30d, []);
                    const top = [...arr].sort((a,b) => (b.revenue??0)-(a.revenue??0)).slice(0,5);
                    const mx  = top[0]?.revenue ?? 1;
                    return top.length > 0 ? (
                      <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
                        {top.map((pt, i) => (
                          <div key={i}>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8125rem", marginBottom: "0.25rem" }}>
                              <span style={{ color: "var(--text-secondary)" }}>{pt.date}</span>
                              <span style={{ fontWeight: 600 }}>{fmt(pt.revenue??0)}</span>
                            </div>
                            <div style={{ height: "4px", background: "var(--border)", borderRadius: "2px" }}>
                              <div style={{ height: "100%", width: `${((pt.revenue??0)/mx*100).toFixed(1)}%`, background: "var(--accent)", borderRadius: "2px" }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : <p style={{ color: "var(--text-secondary)", fontSize: "0.8125rem", margin: 0 }}>No invoices in last 30 days</p>;
                  })()}
                </div>

                <div class="ba-breakdown-card">
                  <h3 style={{ fontSize: "0.875rem", fontWeight: 600, margin: "0 0 0.875rem 0", color: "var(--text-primary)" }}>Best Profit Days (30d)</h3>
                  {(() => {
                    const arr: Pt[] = parseJson(d.profit_30d, []);
                    const top = [...arr].sort((a,b) => (b.profit??0)-(a.profit??0)).slice(0,5);
                    const mx  = top[0]?.profit ?? 1;
                    return top.length > 0 ? (
                      <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
                        {top.map((pt, i) => (
                          <div key={i}>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8125rem", marginBottom: "0.25rem" }}>
                              <span style={{ color: "var(--text-secondary)" }}>{pt.date}</span>
                              <span style={{ fontWeight: 600, color: "#10b981" }}>{fmt(pt.profit??0)}</span>
                            </div>
                            <div style={{ height: "4px", background: "var(--border)", borderRadius: "2px" }}>
                              <div style={{ height: "100%", width: `${((pt.profit??0)/mx*100).toFixed(1)}%`, background: "#10b981", borderRadius: "2px" }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : <p style={{ color: "var(--text-secondary)", fontSize: "0.8125rem", margin: 0 }}>Add cost prices to items to see profit</p>;
                  })()}
                </div>
              </div>
            </>
          );
        })() : (
          <div style={{ textAlign: "center", padding: "4rem", color: "var(--text-secondary)" }}>
            No analytics data yet
          </div>
        )}
      </div>
    </div>
  );
});
