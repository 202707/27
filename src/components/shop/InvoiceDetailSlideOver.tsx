// src/components/shop/InvoiceDetailSlideOver.tsx
//
// IPC: shop_get_invoice → InvoiceWithLines (#[serde(flatten)] — all fields at root)

import {
  component$,
  type Signal,
  type PropFunction,
} from "@builder.io/qwik";
import { LuPrinter, LuDownload } from "@qwikest/icons/lucide";
import { WhatsAppIcon } from "./InvoicePrintModal";
import { SlideOver } from "~/components/SlideOver";
import { fmtMoney } from "~/lib/fin-format";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface InvoiceBasic {
  id: string;
  user_id?: string | null;
  updated_by?: string | null;
  doc_number: string;
  doc_date: number;
  status: string;
  subtotal: number;
  discount_amt: number;
  tax_amount: number;
  grand_total: number;
  amount_paid: number;
  amount_due: number;
  profit: number;           // 0 for old invoices with no cost data
  customer_name: string | null;
  payment_mode:  string | null;
}

export interface InvoiceLine {
  id: string;
  item_id: string;
  description: string | null;
  qty: number;
  unit_price: number;
  unit_cost: number;
  discount_pct: number;
  discount_amt: number;
  tax_amount:   number;
  line_meta?:   string | null;
  line_total: number;
}

// Flat — matches Rust InvoiceWithLines { #[serde(flatten)] invoice, lines }
export interface InvoiceDetail {
  id: string;
  doc_number: string;
  doc_date: number;
  status: string;
  channel: string;
  subtotal: number;
  discount_amt: number;
  tax_amount: number;
  grand_total: number;
  amount_paid: number;
  amount_due: number;
  profit: number;
  notes: string | null;
  created_at: number;
  customer_name: string | null;
  payment_mode:  string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  customer_gstin?: string | null;
  customer_pan?:   string | null;
  customer_address?: string | null;
  customer_city?:    string | null;
  customer_state?:   string | null;
  customer_dl_no?:   string | null;
  lines: InvoiceLine[];
}

export interface InvoiceDetailSlideOverProps {
  open:    Signal<boolean>;
  invoice: Signal<InvoiceBasic | null>;
  detail:  Signal<InvoiceDetail | null>;
  loading: Signal<boolean>;
  error:   Signal<string | null>;
  onEdit$?: PropFunction<(detail: InvoiceDetail) => void>;
  onPrint$?: PropFunction<(detail: InvoiceDetail) => void>;
  onDownload$?: PropFunction<(detail: InvoiceDetail) => void>;
  onWhatsApp$?: PropFunction<(detail: InvoiceDetail) => void>;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const fmt = (n: number, currency?: string) => fmtMoney(n, currency);

const fmtDate = (ts: number) =>
  new Date(ts * 1000).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  paid:      { bg: "rgba(16,185,129,0.12)",  text: "#10b981" },
  confirmed: { bg: "rgba(59,130,246,0.12)",  text: "#3b82f6" },
  partial:   { bg: "rgba(245,158,11,0.12)",  text: "#f59e0b" },
  draft:     { bg: "var(--surface-3)",        text: "var(--text-secondary)" },
};

const PAY_ICON: Record<string, string> = {
  cash: "💵",
  card: "💳",
  upi:  "📱",
};

// ── Component ─────────────────────────────────────────────────────────────────

export const InvoiceDetailSlideOver = component$<InvoiceDetailSlideOverProps>(
  ({ open, invoice, detail, loading, error, onEdit$, onPrint$, onDownload$, onWhatsApp$ }) => {
    const inv = invoice.value;
    const sc  = STATUS_COLORS[inv?.status ?? "draft"] ?? STATUS_COLORS.draft;

    // Profit — only meaningful when unit_cost was captured (i.e. > 0 on at least one line)
    const hasCostData = detail.value
      ? detail.value.lines.some(l => l.unit_cost > 0)
      : false;
    const profit = hasCostData
      ? detail.value!.lines.reduce((sum, l) => sum + (l.unit_price - l.unit_cost) * l.qty, 0)
      : null;
    const margin = profit !== null && detail.value && detail.value.subtotal > 0
      ? (profit / detail.value.subtotal) * 100
      : null;

    return (
      <SlideOver
        open={open}
        title={inv?.doc_number ?? "Invoice"}
        subtitle={inv ? fmtDate(inv.doc_date) : ""}
        width="460px"
      >
        {inv && (
          <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>

            {/* ── Customer + payment method ───────────────────────────── */}
            {(inv.customer_name || inv.payment_mode) && (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem", padding: "0.625rem 0.875rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.375rem" }}>
                <div style={{ fontSize: "0.875rem", color: "var(--text-primary)", fontWeight: "500" }}>
                  {inv.customer_name ?? "Walk-in"}
                </div>
                {inv.payment_mode && (
                  <span style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                    {PAY_ICON[inv.payment_mode] ?? "💰"} {inv.payment_mode.toUpperCase()}
                  </span>
                )}
              </div>
            )}

            {/* ── Stat cards ─────────────────────────────────────────── */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.625rem" }}>
              {[
                { label: "Total", value: fmt(inv.grand_total), color: "var(--text-primary)" },
                { label: "Paid",  value: fmt(inv.amount_paid), color: "#10b981" },
                { label: "Due",   value: inv.amount_due > 0 ? fmt(inv.amount_due) : "—", color: inv.amount_due > 0 ? "#ef4444" : "var(--text-secondary)" },
              ].map(s => (
                <div key={s.label} style={{ background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.375rem", padding: "0.625rem 0.75rem" }}>
                  <div style={{ fontSize: "0.7rem", fontWeight: "600", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.25rem" }}>{s.label}</div>
                  <div style={{ fontSize: "1rem", fontWeight: "700", color: s.color, fontVariantNumeric: "tabular-nums" }}>{s.value}</div>
                </div>
              ))}
            </div>

            {/* Status badge + channel + Print & Edit buttons */}
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
              <span style={{ display: "inline-block", padding: "0.2rem 0.8rem", borderRadius: "9999px", fontSize: "0.75rem", fontWeight: "700", textTransform: "capitalize", background: sc.bg, color: sc.text }}>
                {inv.status}
              </span>
              {detail.value?.channel && (
                <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>via {detail.value.channel}</span>
              )}
              {profit !== null && (
                <span style={{ fontSize: "0.75rem", fontWeight: "600", color: profit >= 0 ? "#10b981" : "#ef4444" }}>
                  Profit {fmt(profit)}{margin !== null ? ` (${margin.toFixed(1)}%)` : ""}
                </span>
              )}
              
              <div style={{ marginLeft: "auto", display: "flex", gap: "0.375rem" }}>
                {/* Edit button — only for non-paid invoices once detail is loaded */}
                {detail.value && inv.status !== "paid" && onEdit$ && (
                  <button
                    type="button"
                    onClick$={() => onEdit$!(detail.value!)}
                    style={{ padding: "0.25rem 0.75rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.375rem", fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)", cursor: "pointer" }}
                  >
                    Edit
                  </button>
                )}

                {/* WhatsApp button */}
                {detail.value && inv.status !== "draft" && onWhatsApp$ && (
                  <button
                    type="button"
                    onClick$={() => onWhatsApp$!(detail.value!)}
                    style={{ padding: "0.25rem 0.75rem", background: "#25D366", color: "#ffffff", border: "none", borderRadius: "0.375rem", fontSize: "0.75rem", fontWeight: "600", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
                  >
                    <WhatsAppIcon style={{ width: "0.75rem", height: "0.75rem" }} />
                    WhatsApp
                  </button>
                )}

                {/* Download PDF button */}
                {detail.value && inv.status !== "draft" && onDownload$ && (
                  <button
                    type="button"
                    onClick$={() => onDownload$!(detail.value!)}
                    style={{ padding: "0.25rem 0.75rem", background: "var(--surface-3)", color: "var(--text-primary)", border: "1px solid var(--border)", borderRadius: "0.375rem", fontSize: "0.75rem", fontWeight: "600", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
                  >
                    <LuDownload style="width:0.75rem;height:0.75rem;" />
                    PDF
                  </button>
                )}

                {/* Print button */}
                {detail.value && inv.status !== "draft" && onPrint$ && (
                  <button
                    type="button"
                    onClick$={() => onPrint$!(detail.value!)}
                    style={{ padding: "0.25rem 0.75rem", background: "var(--button-primary-bg)", color: "var(--button-primary-text)", border: "none", borderRadius: "0.375rem", fontSize: "0.75rem", fontWeight: "600", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
                  >
                    <LuPrinter style="width:0.75rem;height:0.75rem;" />
                    Print
                  </button>
                )}
              </div>
            </div>

            {/* ── Line items ─────────────────────────────────────────── */}
            <div>
              <div style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.625rem", paddingBottom: "0.5rem", borderBottom: "1px solid var(--border)" }}>
                Items
              </div>

              {error.value ? (
                <div style={{ padding: "0.75rem", background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: "0.375rem", fontSize: "0.8125rem", color: "#ef4444" }}>
                  {error.value}
                </div>
              ) : loading.value ? (
                <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", padding: "0.5rem 0" }}>Loading items…</div>
              ) : detail.value ? (
                <div style={{ display: "flex", flexDirection: "column" }}>
                  {detail.value.lines.map((line, i) => {
                    const lineProfit = (line.unit_price - line.unit_cost) * line.qty;
                    const hasProfit  = line.unit_cost > 0;
                    return (
                      <div key={line.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "0.5rem 0", borderBottom: i < detail.value!.lines.length - 1 ? "1px solid var(--border)" : "none" }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: "0.875rem", fontWeight: "500", color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {line.description ?? line.item_id}
                          </div>
                          <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.1rem", display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                            <span style={{ textDecoration: line.discount_pct > 0 ? "line-through" : "none" }}>{fmt(line.unit_price)} × {line.qty}</span>
                            {line.discount_pct > 0 && (
                              <span style={{ color: "#10b981", fontWeight: 600 }}>{line.discount_pct}% off −{fmt(line.discount_amt)}</span>
                            )}
                            {line.tax_amount > 0 && (
                              <span style={{ color: "#f59e0b" }}>(incl. {fmt(line.tax_amount)} tax)</span>
                            )}
                            {hasProfit && <span style={{ color: lineProfit >= 0 ? "#10b981" : "#ef4444" }}>profit {fmt(lineProfit)}</span>}
                          </div>
                        </div>
                        <div style={{ fontSize: "0.9375rem", fontWeight: "600", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums", marginLeft: "1rem", flexShrink: 0 }}>
                          {fmt(line.line_total)}
                        </div>
                      </div>
                    );
                  })}

                  {/* Totals */}
                  <div style={{ marginTop: "0.75rem", paddingTop: "0.75rem", borderTop: "2px solid var(--border)", display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                    {(() => {
                      const itemsGross = detail.value.lines.reduce((s, l) => s + l.unit_price * l.qty, 0);
                      return (
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8125rem" }}>
                          <span style={{ color: "var(--text-secondary)" }}>Items Subtotal</span>
                          <span style={{ fontVariantNumeric: "tabular-nums", color: "var(--text-primary)" }}>{fmt(itemsGross)}</span>
                        </div>
                      );
                    })()}
                    {detail.value.discount_amt > 0 && (
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8125rem" }}>
                        <span style={{ color: "var(--text-secondary)" }}>Discount</span>
                        <span style={{ color: "#10b981", fontVariantNumeric: "tabular-nums" }}>−{fmt(detail.value.discount_amt)}</span>
                      </div>
                    )}
                    {detail.value.tax_amount > 0 && (
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8125rem" }}>
                        <span style={{ color: "var(--text-secondary)" }}>Taxable Value (Pre-tax)</span>
                        <span style={{ fontVariantNumeric: "tabular-nums", color: "var(--text-secondary)" }}>{fmt(detail.value.subtotal)}</span>
                      </div>
                    )}
                    {detail.value.tax_amount > 0 && (
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8125rem" }}>
                        <span style={{ color: "var(--text-secondary)" }}>Tax (GST/VAT Incl.)</span>
                        <span style={{ fontVariantNumeric: "tabular-nums", color: "#f59e0b" }}>{fmt(detail.value.tax_amount)}</span>
                      </div>
                    )}
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "1rem", fontWeight: "700", borderTop: "1px solid var(--border)", paddingTop: "0.35rem", marginTop: "0.2rem" }}>
                      <span>Grand Total</span>
                      <span style={{ fontVariantNumeric: "tabular-nums" }}>{fmt(detail.value.grand_total)}</span>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Notes */}
            {detail.value?.notes && (
              <div>
                <div style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.5rem" }}>Notes</div>
                <div style={{ fontSize: "0.875rem", color: "var(--text-primary)", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.375rem", padding: "0.625rem 0.75rem" }}>
                  {detail.value.notes}
                </div>
              </div>
            )}
          </div>
        )}
      </SlideOver>
    );
  }
);
