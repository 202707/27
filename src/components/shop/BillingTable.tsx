// src/components/shop/BillingTable.tsx
//
// WHAT: Reusable billing & invoices table component.
//       Used in both standard Billing (/dashboard/shop/billing) and
//       Restaurant Orders & Billing (/dashboard/shop/restaurant/orders).

import { component$, $, type PropFunction } from "@builder.io/qwik";
import {
  LuFileText,
  LuPencil,
  LuTrash2,
  LuChevronDown,
  LuPrinter,
  LuDownload,
} from "@qwikest/icons/lucide";
import { WhatsAppIcon } from "./InvoicePrintModal";
import type { InvoiceBasic } from "./InvoiceDetailSlideOver";
import { fmtMoney } from "~/lib/fin-format";

export interface BillingTableProps {
  invoices: InvoiceBasic[];
  loading: boolean;
  hasMore?: boolean;
  loadingMore?: boolean;
  showProfitColumns?: boolean;
  onLoadMore$?: PropFunction<() => void>;
  onSelectInvoice$?: PropFunction<(invoice: InvoiceBasic) => void>;
  onEditInvoice$?: PropFunction<(invoice: InvoiceBasic) => void>;
  onDeleteInvoice$?: PropFunction<(invoice: InvoiceBasic) => void>;
  onPrintInvoice$?: PropFunction<(invoice: InvoiceBasic) => void>;
  onDownloadInvoice$?: PropFunction<(invoice: InvoiceBasic) => void>;
  onWhatsAppInvoice$?: PropFunction<(invoice: InvoiceBasic) => void>;
}

const statusColors: Record<string, { bg: string; text: string; border?: string }> = {
  paid: { bg: "rgba(16,185,129,0.12)", text: "#10b981", border: "rgba(16,185,129,0.3)" },
  confirmed: { bg: "rgba(59,130,246,0.12)", text: "#3b82f6", border: "rgba(59,130,246,0.3)" },
  draft: { bg: "rgba(59,130,246,0.18)", text: "#60a5fa", border: "rgba(59,130,246,0.45)" }, // Bluish highlighter
  cancelled: { bg: "rgba(239,68,68,0.12)", text: "#ef4444", border: "rgba(239,68,68,0.3)" },
  refunded: { bg: "rgba(245,158,11,0.12)", text: "#f59e0b", border: "rgba(245,158,11,0.3)" },
};

const PAY_ICON: Record<string, string> = {
  cash: "💵",
  card: "💳",
  upi: "📱",
  bank: "🏦",
  cheque: "📝",
};

const fmt = (n: number, currency?: string) => fmtMoney(n, currency);

export const BillingTable = component$<BillingTableProps>(({
  invoices,
  loading,
  hasMore = false,
  loadingMore = false,
  showProfitColumns = true,
  onLoadMore$,
  onSelectInvoice$,
  onEditInvoice$,
  onDeleteInvoice$,
  onPrintInvoice$,
  onDownloadInvoice$,
  onWhatsAppInvoice$,
}) => {
  if (loading) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            style={{
              height: "3rem",
              background: "var(--surface-2)",
              borderRadius: "0.375rem",
              opacity: 1 - i * 0.15,
            }}
          />
        ))}
      </div>
    );
  }

  if (invoices.length === 0) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "4rem 2rem",
          textAlign: "center",
          background: "var(--surface-2)",
          borderRadius: "0.75rem",
          border: "1px dashed var(--border)",
          gap: "0.75rem",
        }}
      >
        <div
          style={{
            width: "3rem",
            height: "3rem",
            background: "var(--surface-3)",
            border: "1px solid var(--border)",
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "var(--text-secondary)",
          }}
        >
          <LuFileText style={{ width: "1.5rem", height: "1.5rem" }} />
        </div>
        <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--text-primary)" }}>
          No invoices yet
        </div>
        <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
          Hit "New Bill (POS)" to record and print your first sale.
        </div>
      </div>
    );
  }

  return (
    <>
      <div
        style={{
          background: "var(--surface-2)",
          border: "1px solid var(--border)",
          borderRadius: "0.5rem",
          overflowX: "auto",
          WebkitOverflowScrolling: "touch",
        }}
      >
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "var(--surface-3)" }}>
              <th style={{ textAlign: "left", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em", padding: "0.5rem 0.875rem", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" }}>
                #
              </th>
              <th style={{ textAlign: "left", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em", padding: "0.5rem 0.875rem", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" }}>
                Date
              </th>
              <th style={{ textAlign: "left", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em", padding: "0.5rem 0.875rem", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" }}>
                Customer
              </th>
              <th style={{ textAlign: "left", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em", padding: "0.5rem 0.875rem", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" }}>
                Pay
              </th>
              <th style={{ textAlign: "left", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em", padding: "0.5rem 0.875rem", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" }}>
                Status
              </th>
              <th style={{ textAlign: "right", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em", padding: "0.5rem 0.875rem", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" }}>
                Net (Excl. Tax)
              </th>
              <th style={{ textAlign: "right", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em", padding: "0.5rem 0.875rem", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" }}>
                Tax
              </th>
              <th style={{ textAlign: "right", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-primary)", textTransform: "uppercase", letterSpacing: "0.04em", padding: "0.5rem 0.875rem", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" }}>
                Total Billed
              </th>
              {showProfitColumns && (
                <>
                  <th style={{ textAlign: "right", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em", padding: "0.5rem 0.875rem", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" }}>
                    Profit
                  </th>
                  <th style={{ textAlign: "right", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em", padding: "0.5rem 0.875rem", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" }}>
                    %
                  </th>
                </>
              )}
              <th style={{ textAlign: "right", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em", padding: "0.5rem 0.875rem", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" }}>
                Due
              </th>
              <th style={{ textAlign: "right", fontSize: "0.75rem", padding: "0.5rem 0.875rem", borderBottom: "1px solid var(--border)", whiteSpace: "nowrap" }} />
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv) => {
              const dateStr = new Date(inv.doc_date * 1000).toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              });
              const sc = statusColors[inv.status] ?? statusColors.draft;
              const netExclTax = inv.subtotal > 0 ? inv.subtotal : inv.grand_total - inv.tax_amount;
              const base = inv.subtotal > 0 ? inv.subtotal : inv.grand_total;
              const pct = base > 0 ? (inv.profit / base) * 100 : 0;

              return (
                <tr
                  key={inv.id}
                  onClick$={$(() => {
                    if (onSelectInvoice$) onSelectInvoice$(inv);
                  })}
                  style={{
                    borderBottom: "1px solid var(--border)",
                    cursor: onSelectInvoice$ ? "pointer" : "default",
                    transition: "background 100ms",
                  }}
                >
                  <td style={{ padding: "0.6875rem 0.875rem", fontSize: "0.875rem", fontWeight: 600, color: "var(--text-primary)", whiteSpace: "nowrap" }}>
                    {inv.doc_number}
                  </td>
                  <td style={{ padding: "0.6875rem 0.875rem", fontSize: "0.8125rem", color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                    {dateStr}
                  </td>
                  <td style={{ padding: "0.6875rem 0.875rem", fontSize: "0.8125rem", color: "var(--text-primary)", maxWidth: "12rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {inv.customer_name ?? <span style={{ color: "var(--text-secondary)" }}>Walk-in</span>}
                  </td>
                  <td style={{ padding: "0.6875rem 0.875rem", fontSize: "0.8125rem", color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                    {inv.payment_mode ? `${PAY_ICON[inv.payment_mode] ?? ""} ${inv.payment_mode}` : "—"}
                  </td>
                  <td style={{ padding: "0.6875rem 0.875rem" }}>
                    <span
                      style={{
                        display: "inline-block",
                        padding: "0.15rem 0.6rem",
                        borderRadius: "9999px",
                        fontSize: "0.75rem",
                        fontWeight: 600,
                        textTransform: "capitalize",
                        background: sc.bg,
                        color: sc.text,
                        border: `1px solid ${sc.border || "var(--border)"}`,
                      }}
                    >
                      {inv.status}
                    </span>
                  </td>
                  <td style={{ padding: "0.6875rem 0.875rem", fontSize: "0.8125rem", color: "var(--text-secondary)", textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                    {fmt(netExclTax)}
                  </td>
                  <td style={{ padding: "0.6875rem 0.875rem", fontSize: "0.8125rem", color: inv.tax_amount > 0 ? "var(--warning, #f59e0b)" : "var(--text-secondary)", textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                    {inv.tax_amount > 0 ? fmt(inv.tax_amount) : "—"}
                  </td>
                  <td style={{ padding: "0.6875rem 0.875rem", fontSize: "0.875rem", fontWeight: 700, color: "var(--text-primary)", textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                    {fmt(inv.grand_total)}
                  </td>

                  {showProfitColumns && (
                    <>
                      <td style={{ padding: "0.6875rem 0.875rem", fontSize: "0.8125rem", fontWeight: 600, color: inv.profit > 0 ? "#10b981" : "var(--text-secondary)", textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                        {inv.profit > 0 ? fmt(inv.profit) : "—"}
                      </td>
                      <td style={{ padding: "0.6875rem 0.875rem", fontSize: "0.8125rem", color: inv.profit > 0 ? "#10b981" : "var(--text-secondary)", textAlign: "right", whiteSpace: "nowrap" }}>
                        {inv.profit > 0 ? `${pct.toFixed(1)}%` : "—"}
                      </td>
                    </>
                  )}

                  <td style={{ padding: "0.6875rem 0.875rem", fontSize: "0.875rem", fontWeight: 600, color: inv.amount_due > 0 ? "var(--error, #ef4444)" : "var(--text-secondary)", textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                    {inv.amount_due > 0 ? fmt(inv.amount_due) : "—"}
                  </td>

                  <td style={{ padding: "0.6875rem 0.5rem", textAlign: "right", whiteSpace: "nowrap" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.25rem", justifyContent: "flex-end" }}>
                      {inv.status === "draft" && onDeleteInvoice$ && (
                        <button
                          type="button"
                          title="Delete draft"
                          onClick$={$((e: Event) => {
                            e.stopPropagation();
                            onDeleteInvoice$(inv);
                          })}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "var(--error, #ef4444)",
                            cursor: "pointer",
                            padding: "0.25rem",
                            borderRadius: "0.25rem",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <LuTrash2 style={{ width: "0.875rem", height: "0.875rem" }} />
                        </button>
                      )}
                      {inv.status !== "paid" && onEditInvoice$ && (
                        <button
                          type="button"
                          title="Edit invoice"
                          onClick$={$((e: Event) => {
                            e.stopPropagation();
                            onEditInvoice$(inv);
                          })}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "var(--text-secondary)",
                            cursor: "pointer",
                            padding: "0.25rem",
                            borderRadius: "0.25rem",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <LuPencil style={{ width: "0.875rem", height: "0.875rem" }} />
                        </button>
                      )}
                      {inv.status !== "draft" && onWhatsAppInvoice$ && (
                        <button
                          type="button"
                          title="Send via WhatsApp"
                          onClick$={$((e: Event) => {
                            e.stopPropagation();
                            onWhatsAppInvoice$(inv);
                          })}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "#25D366",
                            cursor: "pointer",
                            padding: "0.25rem",
                            borderRadius: "0.25rem",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <WhatsAppIcon style={{ width: "0.9375rem", height: "0.9375rem" }} />
                        </button>
                      )}
                      {onDownloadInvoice$ && (
                        <button
                          type="button"
                          title="Download invoice as PDF"
                          onClick$={$((e: Event) => {
                            e.stopPropagation();
                            onDownloadInvoice$(inv);
                          })}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "var(--text-secondary)",
                            cursor: "pointer",
                            padding: "0.25rem",
                            borderRadius: "0.25rem",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <LuDownload style={{ width: "0.875rem", height: "0.875rem" }} />
                        </button>
                      )}
                      {onPrintInvoice$ && (
                        <button
                          type="button"
                          title="Print invoice"
                          onClick$={$((e: Event) => {
                            e.stopPropagation();
                            onPrintInvoice$(inv);
                          })}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "var(--text-secondary)",
                            cursor: "pointer",
                            padding: "0.25rem",
                            borderRadius: "0.25rem",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <LuPrinter style={{ width: "0.875rem", height: "0.875rem" }} />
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

      {hasMore && onLoadMore$ && (
        <div style={{ display: "flex", justifyContent: "center", marginTop: "1rem" }}>
          <button
            type="button"
            onClick$={onLoadMore$}
            disabled={loadingMore}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.4rem",
              background: "var(--surface-2)",
              color: "var(--text-secondary)",
              border: "1px solid var(--border)",
              borderRadius: "0.375rem",
              padding: "0 1.25rem",
              height: "2.25rem",
              fontSize: "0.875rem",
              fontWeight: 500,
              cursor: loadingMore ? "default" : "pointer",
              opacity: loadingMore ? 0.6 : 1,
            }}
          >
            <LuChevronDown style={{ width: "1rem", height: "1rem" }} />
            {loadingMore ? "Loading…" : "Load more"}
          </button>
        </div>
      )}

      <div style={{ textAlign: "center", marginTop: "0.625rem", fontSize: "0.75rem", color: "var(--text-secondary)" }}>
        Showing {invoices.length} invoice{invoices.length !== 1 ? "s" : ""}
      </div>
    </>
  );
});
