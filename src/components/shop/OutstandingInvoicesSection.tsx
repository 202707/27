// src/components/shop/OutstandingInvoicesSection.tsx
//
// Shared expandable prior unpaid invoice list + InvoiceDetailSlideOver quick-view host.
// Keeps nested invoice inspection, payment collection, print, PDF download, and WhatsApp
// actions consistent across CustomerDetailSlideOver, NewBillModal, and OnlineOrderReviewSlideOver.

import {
  component$,
  useSignal,
  useVisibleTask$,
  $,
  type Signal,
  type PropFunction,
} from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { fmtMoney } from "~/lib/fin-format";
import {
  InvoiceDetailSlideOver,
  type InvoiceBasic,
  type InvoiceDetail,
} from "./InvoiceDetailSlideOver";
import { InvoicePrintModal, openWhatsAppInvoice } from "./InvoicePrintModal";

export interface QuickInvoiceTarget {
  document_id: string;
  doc_number: string;
  grand_total: number;
  amount_paid: number;
  amount_due: number;
  doc_date: number;
  customer_name?: string | null;
  customer_phone?: string | null;
}

export interface OutstandingInvoicesListProps {
  invoices: QuickInvoiceTarget[];
  open: Signal<boolean>;
  maxHeight?: string;
  fontSize?: string;
  toggleColor?: string;
  marginTop?: string;
  paddingTop?: string;
  horizontalPadding?: string;
  bleedX?: string;
  onSelect$: PropFunction<(inv: QuickInvoiceTarget) => void>;
}

export const OutstandingInvoicesList = component$<OutstandingInvoicesListProps>(
  ({
    invoices,
    open,
    maxHeight = "130px",
    fontSize = "0.75rem",
    toggleColor = "var(--accent)",
    marginTop = "0.625rem",
    paddingTop = "0.5rem",
    horizontalPadding = "1rem",
    bleedX = "0px",
    onSelect$,
  }) => {
    if (!invoices || invoices.length === 0) return null;

    return (
      <div
        style={{
          marginTop,
          marginLeft: bleedX !== "0px" ? `calc(-1 * ${bleedX})` : undefined,
          marginRight: bleedX !== "0px" ? `calc(-1 * ${bleedX})` : undefined,
          borderTop: "1px solid var(--border)",
        }}
      >
        <div style={{ padding: `${paddingTop} ${horizontalPadding}` }}>
          <button
            type="button"
            onClick$={() => { open.value = !open.value; }}
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: "transparent",
              border: "none",
              color: toggleColor,
              fontSize,
              fontWeight: "500",
              cursor: "pointer",
              padding: 0,
              textDecoration: "none",
              textAlign: "left",
            }}
          >
            <span>
              {open.value
                ? "Hide prior unpaid invoices"
                : `View ${invoices.length} prior unpaid invoice(s)`}
            </span>
            <span style={{ fontSize: "0.85em", opacity: 0.85 }}>{open.value ? "↑" : "→"}</span>
          </button>
        </div>

        {open.value && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              maxHeight,
              overflowY: "auto",
            }}
          >
            {invoices.map((inv) => (
              <button
                key={inv.document_id}
                type="button"
                onClick$={() => onSelect$(inv)}
                title={`Open ${inv.doc_number} to inspect items or collect payment`}
                style={{
                  width: "100%",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize,
                  padding: `0.5rem ${horizontalPadding}`,
                  background: "transparent",
                  border: "none",
                  borderTop: "1px solid var(--border)",
                  borderRadius: 0,
                  cursor: "pointer",
                  textAlign: "left",
                  boxSizing: "border-box",
                }}
              >
                <span
                  style={{
                    color: "var(--accent, #3b82f6)",
                    fontWeight: "600",
                    textDecoration: "none",
                  }}
                >
                  {inv.doc_number} →
                </span>
                <span style={{ color: "var(--error, #ef4444)", fontWeight: "600", fontVariantNumeric: "tabular-nums" }}>
                  Due: {fmtMoney(inv.amount_due)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }
);

export interface InvoiceQuickDetailHostProps {
  selected: Signal<QuickInvoiceTarget | null>;
  zIndex?: number;
  onPaymentRecorded$?: PropFunction<() => void>;
}

/**
 * Renders an interactive InvoiceDetailSlideOver + InvoicePrintModal outside any transformed
 * parent SlideOver so viewport positioning and Escape ordering behave properly.
 */
export const InvoiceQuickDetailHost = component$<InvoiceQuickDetailHostProps>(
  ({ selected, zIndex = 100020, onPaymentRecorded$ }) => {
    const showDetail = useSignal(false);
    const pickedInvoice = useSignal<InvoiceBasic | null>(null);
    const pickedDetail = useSignal<InvoiceDetail | null>(null);
    const detailLoading = useSignal(false);
    const detailError = useSignal<string | null>(null);

    const showPrintModal = useSignal(false);
    const printInvoiceDetail = useSignal<InvoiceDetail | null>(null);

    // eslint-disable-next-line qwik/no-use-visible-task
    useVisibleTask$(async ({ track }) => {
      const sel = track(() => selected.value);
      if (!sel) return;

      showDetail.value = true;
      pickedDetail.value = null;
      detailError.value = null;
      detailLoading.value = true;
      pickedInvoice.value = {
        id: sel.document_id,
        doc_number: sel.doc_number,
        doc_date: sel.doc_date,
        status: sel.amount_paid > 0.005 ? "partial" : "confirmed",
        subtotal: sel.grand_total,
        discount_amt: 0,
        tax_amount: 0,
        grand_total: sel.grand_total,
        amount_paid: sel.amount_paid,
        amount_due: sel.amount_due,
        profit: 0,
        customer_name: sel.customer_name ?? null,
        payment_mode: null,
      };

      try {
        const detail = await invoke<InvoiceDetail>("shop_get_invoice", {
          invoiceId: sel.document_id,
        });
        pickedDetail.value = detail;
        pickedInvoice.value = {
          ...(pickedInvoice.value ?? {}),
          ...detail,
        };
      } catch (err: any) {
        detailError.value = String(err?.message || err);
      } finally {
        detailLoading.value = false;
      }
    });

    // Clear selection on close so clicking the same invoice again re-opens it.
    // eslint-disable-next-line qwik/no-use-visible-task
    useVisibleTask$(({ track }) => {
      const isOpen = track(() => showDetail.value);
      if (!isOpen && selected.value) {
        selected.value = null;
      }
    });

    const handlePrint = $((detail: InvoiceDetail) => {
      printInvoiceDetail.value = detail;
      showPrintModal.value = true;
    });

    const handleWhatsApp = $(async (detail: InvoiceDetail) => {
      const phone = detail.customer_phone || selected.value?.customer_phone || "";
      let storeName = "Our Store";
      try {
        const cfg = await invoke<{ legal_name?: string } | null>("fin_get_tax_config").catch(() => null);
        if (cfg?.legal_name) storeName = cfg.legal_name;
      } catch { /* ignore */ }
      await openWhatsAppInvoice(detail, phone, storeName);
    });

    return (
      <>
        <InvoiceDetailSlideOver
          open={showDetail}
          invoice={pickedInvoice}
          detail={pickedDetail}
          loading={detailLoading}
          error={detailError}
          zIndex={zIndex}
          onPrint$={handlePrint}
          onDownload$={handlePrint}
          onWhatsApp$={handleWhatsApp}
          onPaymentRecorded$={$(async () => {
            if (onPaymentRecorded$) await onPaymentRecorded$();
          })}
        />

        {showPrintModal.value && (
          <InvoicePrintModal
            open={showPrintModal}
            invoice={printInvoiceDetail}
            zIndex={zIndex + 20}
          />
        )}
      </>
    );
  }
);
