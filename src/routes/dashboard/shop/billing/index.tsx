// src/routes/dashboard/shop/billing/index.tsx
//
// Billing — 30 per page, Load More, customer name column, clickable rows → InvoiceDetailSlideOver

import {
  component$, useSignal, useVisibleTask$, $,
} from "@builder.io/qwik";
import { useNavigate, type DocumentHead } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import { LuPlus, LuFileText, LuCheckCircle2, LuBarChart2, LuPencil, LuChevronDown, LuTrash2 } from "@qwikest/icons/lucide";
import { NewBillModal } from "~/components/shop/NewBillModal";
import type { BilledResult } from "~/components/shop/NewBillModal";
import type { CustomerBasic } from "~/components/shop/CustomerLookupSlideOver";
import { InvoiceDetailSlideOver } from "~/components/shop/InvoiceDetailSlideOver";
import type { InvoiceBasic, InvoiceDetail } from "~/components/shop/InvoiceDetailSlideOver";

const PAGE = 30;

interface Invoice extends InvoiceBasic {
  channel?: string;
}

export default component$(() => {
  const nav = useNavigate();
  const showBillModal = useSignal(false);
  const editInvoiceForModal = useSignal<InvoiceDetail | null>(null);

  const invoices     = useSignal<Invoice[]>([]);
  const allCustomers = useSignal<CustomerBasic[]>([]);
  const loading      = useSignal(true);
  const hasMore      = useSignal(false);
  const loadingMore  = useSignal(false);
  const todayProfit  = useSignal<number | null>(null);  // null = not yet loaded / no cost data

  // Invoice detail slideout
  const showDetail    = useSignal(false);
  const pickedInvoice = useSignal<InvoiceBasic | null>(null);
  const pickedDetail  = useSignal<InvoiceDetail | null>(null);
  const detailLoading = useSignal(false);
  const detailError   = useSignal<string | null>(null);

  // Success toast
  const lastBilled = useSignal<BilledResult | null>(null);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    try {
      const [invs, custs, profit] = await Promise.all([
        invoke<Invoice[]>("shop_list_invoices", { limit: PAGE, offset: 0 }),
        invoke<CustomerBasic[]>("shop_list_customers", {}).catch(() => [] as CustomerBasic[]),
        invoke<number>("shop_today_profit", {}).catch(() => null),
      ]);
      invoices.value     = invs;
      allCustomers.value = custs;
      hasMore.value      = invs.length === PAGE;
      todayProfit.value  = profit;
    } catch (e) {
      console.error("[billing] load failed:", e);
    } finally {
      loading.value = false;
    }
  });

  const loadMore = $(() => {
    loadingMore.value = true;
    invoke<Invoice[]>("shop_list_invoices", { limit: PAGE, offset: invoices.value.length })
      .then(more => {
        invoices.value = [...invoices.value, ...more];
        hasMore.value  = more.length === PAGE;
      })
      .catch(e => console.error("[billing] loadMore:", e))
      .finally(() => { loadingMore.value = false; });
  });

  const handleBilled = $(async (result: BilledResult) => {
    lastBilled.value = result;
    editInvoiceForModal.value = null; // clear edit mode
    // Refresh first page + profit
    try {
      const [fresh, profit] = await Promise.all([
        invoke<Invoice[]>("shop_list_invoices", { limit: PAGE, offset: 0 }),
        invoke<number>("shop_today_profit", {}).catch(() => null),
      ]);
      invoices.value    = fresh;
      hasMore.value     = fresh.length === PAGE;
      todayProfit.value = profit;
    } catch { /* ignore — list refresh is best-effort */ }
    setTimeout(() => { lastBilled.value = null; }, 5000);
  });

  const fmt = (n: number) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n);

  // Today's stats
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const todayTs = todayStart.getTime() / 1000;

  const todayInvoices = () => invoices.value.filter(i => i.doc_date >= todayTs);
  const todayTotal    = () => todayInvoices().reduce((s, i) => s + i.grand_total, 0);
  const todayPaid     = () => todayInvoices().reduce((s, i) => s + i.amount_paid, 0);
  const todayDue      = () => todayInvoices().reduce((s, i) => s + i.amount_due, 0);

  const statusColors: Record<string, { bg: string; text: string }> = {
    paid:      { bg: "rgba(16,185,129,0.1)",  text: "#10b981" },
    confirmed: { bg: "rgba(59,130,246,0.1)",  text: "#3b82f6" },
    partial:   { bg: "rgba(245,158,11,0.1)",  text: "#f59e0b" },
    draft:     { bg: "var(--surface-3)",       text: "var(--text-secondary)" },
  };

  const PAY_ICON: Record<string, string> = { cash: "💵", card: "💳", upi: "📱" };

  return (
    <>
      <NewBillModal open={showBillModal} customers={allCustomers} onBilled$={handleBilled} editInvoice={editInvoiceForModal} />

      <InvoiceDetailSlideOver
        open={showDetail}
        invoice={pickedInvoice}
        detail={pickedDetail}
        loading={detailLoading}
        error={detailError}
        onEdit$={$((detail: InvoiceDetail) => {
          editInvoiceForModal.value = detail;
          showBillModal.value = true;
        })}
      />

      {/* Success toast */}
      {lastBilled.value && (
        <div style={{ position: "fixed", top: "1rem", right: "1rem", zIndex: 600, display: "flex", alignItems: "center", gap: "0.75rem", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.5rem", padding: "0.75rem 1.25rem", boxShadow: "0 4px 24px rgba(0,0,0,0.18)" }}>
          <LuCheckCircle2 style="width:1.25rem;height:1.25rem;color:#10b981;flex-shrink:0;" />
          <div>
            <div style={{ fontSize: "0.875rem", fontWeight: "600", color: "var(--text-primary)" }}>Payment recorded</div>
            <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>{lastBilled.value.docNumber} · {fmt(lastBilled.value.total)}</div>
          </div>
          <button type="button" onClick$={$(() => { lastBilled.value = null; })}
            style={{ background: "transparent", border: "none", color: "var(--text-secondary)", cursor: "pointer", fontSize: "1.25rem", lineHeight: 1, marginLeft: "0.25rem" }}>×</button>
        </div>
      )}

      {/* Page header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.5rem", gap: "0.75rem" }}>
        <h1 style={{ fontSize: "1.125rem", fontWeight: "600", color: "var(--text-primary)" }}>Billing</h1>
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
          <button type="button" onClick$={$(() => nav("/dashboard/shop/billing/analytics/"))}
            style={{ display: "flex", alignItems: "center", gap: "0.4rem", background: "var(--surface-2)", color: "var(--text-secondary)", border: "1px solid var(--border)", borderRadius: "0.375rem", padding: "0 0.875rem", height: "2.25rem", fontSize: "0.875rem", fontWeight: "500", cursor: "pointer" }}>
            <LuBarChart2 style="width:1rem;height:1rem;" />
            Analytics
          </button>
          <button type="button" onClick$={$(() => {
              editInvoiceForModal.value = null;  // always start fresh for New Bill
              showBillModal.value = true;
            })}
            style={{ display: "flex", alignItems: "center", gap: "0.4rem", background: "var(--button-primary-bg)", color: "var(--button-primary-text)", border: "none", borderRadius: "0.375rem", padding: "0 1rem", height: "2.25rem", fontSize: "0.875rem", fontWeight: "500", cursor: "pointer" }}>
            <LuPlus style="width:1rem;height:1rem;" />
            New Bill
          </button>
        </div>
      </div>

      {/* Today stats — 4 cards (responsive grid) */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "1rem", marginBottom: "2rem" }}>
        {[
          { label: "Today's Sales",  value: todayTotal(),  color: "var(--text-primary)",    sub: `${todayInvoices().length} invoice${todayInvoices().length !== 1 ? "s" : ""}` },
          { label: "Collected",      value: todayPaid(),   color: "#10b981",                sub: null },
          { label: "Outstanding",    value: todayDue(),    color: todayDue() > 0 ? "#ef4444" : "var(--text-secondary)", sub: null },
          {
            label: "Today's Profit",
            value: todayProfit.value ?? 0,
            color: (todayProfit.value ?? 0) > 0 ? "#10b981" : "var(--text-secondary)",
            sub: todayProfit.value !== null && todayProfit.value > 0 && todayTotal() > 0
              ? `${((todayProfit.value / todayTotal()) * 100).toFixed(1)}% margin`
              : todayProfit.value === null ? "no cost data" : null,
          },
        ].map(card => (
          <div key={card.label} style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.5rem", padding: "1rem 1.25rem" }}>
            <div style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: "0.35rem" }}>{card.label}</div>
            <div style={{ fontSize: "1.5rem", fontWeight: "700", color: card.color, fontVariantNumeric: "tabular-nums" }}>
              {loading.value ? "—" : card.label === "Today's Profit" && todayProfit.value === null ? "—" : fmt(card.value)}
            </div>
            {card.sub && (
              <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>
                {loading.value ? "" : card.sub}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Invoice list */}
      <div style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: "0.75rem" }}>
        Invoices
      </div>

      {loading.value ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} style={{ height: "3rem", background: "var(--surface-2)", borderRadius: "0.375rem", opacity: 1 - i * 0.15, animation: "pulse 1.4s ease infinite", animationDelay: `${(i - 1) * 80}ms` }} />
          ))}
        </div>
      ) : invoices.value.length === 0 ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "4rem 2rem", textAlign: "center", gap: "1rem" }}>
          <div style={{ width: "3rem", height: "3rem", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-secondary)" }}>
            <LuFileText style="width:1.5rem;height:1.5rem;" />
          </div>
          <div style={{ fontSize: "0.9375rem", fontWeight: "600", color: "var(--text-primary)" }}>No invoices yet</div>
          <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>Hit "New Bill" to record your first sale.</div>
        </div>
      ) : (
        <>
          <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.5rem", overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "var(--surface-3)" }}>
                  {[
                    { label: "#",              align: "left"  },
                    { label: "Date",           align: "left"  },
                    { label: "Customer",       align: "left"  },
                    { label: "Pay",            align: "left"  },
                    { label: "Status",         align: "left"  },
                    { label: "Net (Excl. Tax)", align: "right" },
                    { label: "Tax",            align: "right" },
                    { label: "Total Billed",   align: "right" },
                    { label: "Profit",         align: "right" },
                    { label: "%",              align: "right" },
                    { label: "Due",            align: "right" },
                    { label: "",               align: "right" },  // edit / delete actions
                  ].map(h => (
                    <th key={h.label} style={{ textAlign: h.align as "left" | "right", fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em", padding: "0.5rem 0.875rem", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" }}>
                      {h.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {invoices.value.map(inv => {
                  const dateStr = new Date(inv.doc_date * 1000).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
                  const sc = statusColors[inv.status] ?? statusColors.draft;
                  const netExclTax = inv.subtotal > 0 ? inv.subtotal : (inv.grand_total - inv.tax_amount);
                  return (
                    <tr key={inv.id}
                      onClick$={$(() => {
                        pickedInvoice.value = inv;
                        pickedDetail.value  = null;
                        detailError.value   = null;
                        detailLoading.value = true;
                        showDetail.value    = true;
                        invoke<InvoiceDetail>("shop_get_invoice", { invoiceId: inv.id })
                          .then(d  => { pickedDetail.value = d; })
                          .catch(e => { detailError.value = String(e); })
                          .finally(() => { detailLoading.value = false; });
                      })}
                      style={{ borderBottom: "1px solid var(--border)", cursor: "pointer", transition: "background 100ms" }}>
                      <td style={{ padding: "0.6875rem 0.875rem", fontSize: "0.875rem", fontWeight: "600", color: "var(--text-primary)", whiteSpace: "nowrap" }}>{inv.doc_number}</td>
                      <td style={{ padding: "0.6875rem 0.875rem", fontSize: "0.8125rem", color: "var(--text-secondary)", whiteSpace: "nowrap" }}>{dateStr}</td>
                      <td style={{ padding: "0.6875rem 0.875rem", fontSize: "0.8125rem", color: "var(--text-primary)", maxWidth: "10rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {inv.customer_name ?? <span style={{ color: "var(--text-secondary)" }}>Walk-in</span>}
                      </td>
                      <td style={{ padding: "0.6875rem 0.875rem", fontSize: "0.8125rem", color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                        {inv.payment_mode ? `${PAY_ICON[inv.payment_mode] ?? ""} ${inv.payment_mode}` : "—"}
                      </td>
                      <td style={{ padding: "0.6875rem 0.875rem" }}>
                        <span style={{ display: "inline-block", padding: "0.15rem 0.6rem", borderRadius: "9999px", fontSize: "0.75rem", fontWeight: "600", textTransform: "capitalize", background: sc.bg, color: sc.text }}>
                          {inv.status}
                        </span>
                      </td>
                      {/* Net (Excl. Tax) column */}
                      <td style={{ padding: "0.6875rem 0.875rem", fontSize: "0.8125rem", color: "var(--text-secondary)", textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                        {fmt(netExclTax)}
                      </td>
                      {/* Tax column */}
                      <td style={{ padding: "0.6875rem 0.875rem", fontSize: "0.8125rem", color: inv.tax_amount > 0 ? "#f59e0b" : "var(--text-secondary)", textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                        {inv.tax_amount > 0 ? fmt(inv.tax_amount) : "—"}
                      </td>
                      {/* Total Billed — grand total */}
                      <td style={{ padding: "0.6875rem 0.875rem", fontSize: "0.875rem", fontWeight: "600", color: "var(--text-primary)", textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                        {fmt(inv.grand_total)}
                      </td>
                      {/* Profit column */}
                      {(() => {
                        // Margin on pre-tax revenue (subtotal), not on tax-inclusive grand_total
                        const base = inv.subtotal > 0 ? inv.subtotal : inv.grand_total;
                        const pct = base > 0 ? (inv.profit / base) * 100 : 0;
                        return (
                          <>
                            <td style={{ padding: "0.6875rem 0.875rem", fontSize: "0.8125rem", fontWeight: "600", color: inv.profit > 0 ? "#10b981" : "var(--text-secondary)", textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                              {inv.profit > 0 ? fmt(inv.profit) : "—"}
                            </td>
                            <td style={{ padding: "0.6875rem 0.875rem", fontSize: "0.8125rem", color: inv.profit > 0 ? "#10b981" : "var(--text-secondary)", textAlign: "right", whiteSpace: "nowrap" }}>
                              {inv.profit > 0 ? `${pct.toFixed(1)}%` : "—"}
                            </td>
                          </>
                        );
                      })()}
                      <td style={{ padding: "0.6875rem 0.875rem", fontSize: "0.875rem", fontWeight: "600", color: inv.amount_due > 0 ? "#ef4444" : "var(--text-secondary)", textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                        {inv.amount_due > 0 ? fmt(inv.amount_due) : "—"}
                      </td>
                      {/* Edit + Delete actions */}
                      <td style={{ padding: "0.6875rem 0.5rem", textAlign: "right", whiteSpace: "nowrap" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.25rem", justifyContent: "flex-end" }}>
                          {inv.status !== "paid" && (
                            <button
                              type="button"
                              title="Edit invoice"
                              onClick$={$((e) => {
                                e.stopPropagation();
                                editInvoiceForModal.value = {
                                  id:           inv.id,
                                  doc_number:   inv.doc_number,
                                  doc_date:     inv.doc_date,
                                  status:       inv.status,
                                  channel:      "pos",
                                  subtotal:     inv.subtotal,
                                  discount_amt: inv.discount_amt,
                                  tax_amount:   inv.tax_amount,
                                  grand_total:  inv.grand_total,
                                  amount_paid:  inv.amount_paid,
                                  amount_due:   inv.amount_due,
                                  profit:       inv.profit,
                                  notes:        null,
                                  created_at:   inv.doc_date,
                                  customer_name: inv.customer_name ?? null,
                                  payment_mode:  inv.payment_mode ?? null,
                                  lines:        [],
                                };
                                showBillModal.value = true;
                              })}
                              style={{ background: "transparent", border: "none", color: "var(--text-secondary)", cursor: "pointer", padding: "0.25rem", borderRadius: "0.25rem", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                            >
                              <LuPencil style="width:0.875rem;height:0.875rem;" />
                            </button>
                          )}
                          {inv.status === "draft" && (
                            <button
                              type="button"
                              title="Delete draft"
                              onClick$={$(async (e) => {
                                e.stopPropagation();
                                if (!confirm(`Delete draft ${inv.doc_number}? This cannot be undone.`)) return;
                                try {
                                  await invoke("shop_delete_invoice", { invoiceId: inv.id });
                                  // Reload first page (same as handleBilled)
                                  const fresh = await invoke<InvoiceBasic[]>("shop_list_invoices", { limit: PAGE, offset: 0 });
                                  invoices.value = fresh;
                                  hasMore.value  = fresh.length === PAGE;
                                } catch (err) {
                                  alert(String(err));
                                }
                              })}
                              style={{ background: "transparent", border: "none", color: "#ef4444", cursor: "pointer", padding: "0.25rem", borderRadius: "0.25rem", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                            >
                              <LuTrash2 style="width:0.875rem;height:0.875rem;" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Load more */}
          {hasMore.value && (
            <div style={{ display: "flex", justifyContent: "center", marginTop: "1rem" }}>
              <button type="button" onClick$={loadMore} disabled={loadingMore.value}
                style={{ display: "flex", alignItems: "center", gap: "0.4rem", background: "var(--surface-2)", color: "var(--text-secondary)", border: "1px solid var(--border)", borderRadius: "0.375rem", padding: "0 1.25rem", height: "2.25rem", fontSize: "0.875rem", fontWeight: "500", cursor: loadingMore.value ? "default" : "pointer", opacity: loadingMore.value ? 0.6 : 1 }}>
                <LuChevronDown style="width:1rem;height:1rem;" />
                {loadingMore.value ? "Loading…" : `Load more`}
              </button>
            </div>
          )}

          <div style={{ textAlign: "center", marginTop: "0.625rem", fontSize: "0.75rem", color: "var(--text-secondary)" }}>
            Showing {invoices.value.length} invoice{invoices.value.length !== 1 ? "s" : ""}
          </div>
        </>
      )}
    </>
  );
});

export const head: DocumentHead = { title: "Billing — Shop" };
