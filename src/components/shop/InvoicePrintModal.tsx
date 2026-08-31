// src/components/shop/InvoicePrintModal.tsx
//
// Multi-Format Invoice Print & Preview Modal:
// 1. Dot Matrix / Pharma / Wholesale (Continuous Feed Tractor Paper GST Invoice with Punch Holes)
// 2. Thermal POS Receipt (80mm / 58mm Vertical Slip)
// 3. Classic Modern Business Invoice (A4 / Standard Full Page)
//
// Dynamic configuration from GST Tax Config (fin_get_tax_config) & Active Customer.

import {
  component$,
  useSignal,
  useStylesScoped$,
  useVisibleTask$,
  $,
  type Signal,
} from "@builder.io/qwik";
import {
  LuPrinter,
  LuDownload,
  LuLoader2,
  LuX,
  LuReceipt,
  LuFileText,
  LuBuilding,
  LuSettings2,
} from "@qwikest/icons/lucide";
import { invoke } from "@tauri-apps/api/core";
import type { InvoiceDetail, InvoiceLine } from "./InvoiceDetailSlideOver";
import { fmtMoney } from "~/lib/fin-format";
import { QRCodeView } from "~/components/QRCode";

export type PrintFormat = "dotmatrix" | "thermal" | "standard";

export const WhatsAppIcon = component$<{ style?: any; class?: string }>(({ style, class: className }) => (
  <svg
    viewBox="0 0 24 24"
    width="1em"
    height="1em"
    fill="currentColor"
    style={style}
    class={className}
  >
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.82 11.82 0 00-3.48-8.413z" />
  </svg>
));

export function buildInvoiceWhatsAppMessage(inv: { doc_number: string; doc_date: number; grand_total: number; amount_paid: number; amount_due: number; customer_name?: string | null }, storeName?: string): string {
  const dateStr = new Date(inv.doc_date * 1000).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const totalStr = fmtMoney(inv.grand_total);
  const paidStr = fmtMoney(inv.amount_paid);
  const dueStr = fmtMoney(inv.amount_due);
  const store = storeName || "Our Store";
  const customer = inv.customer_name || "Valued Customer";

  return `*Invoice from ${store}*
━━━━━━━━━━━━━━━━━━━━
📄 *Invoice #:* ${inv.doc_number}
📅 *Date:* ${dateStr}
👤 *Billed To:* ${customer}
━━━━━━━━━━━━━━━━━━━━
💰 *Total Amount:* ${totalStr}
✅ *Amount Paid:* ${paidStr}
${inv.amount_due > 0 ? `⚠️ *Amount Due:* ${dueStr}\n` : ""}━━━━━━━━━━━━━━━━━━━━
Thank you for your business! 🙏`;
}

export async function openWhatsAppInvoice(
  inv: { doc_number: string; doc_date: number; grand_total: number; amount_paid: number; amount_due: number; customer_name?: string | null; customer_phone?: string | null },
  phone?: string | null,
  storeName?: string
) {
  const text = buildInvoiceWhatsAppMessage(inv, storeName);
  let cleanPhone = (phone || inv.customer_phone || "").replace(/\D/g, "");
  if (cleanPhone.length === 10) {
    cleanPhone = "91" + cleanPhone;
  }
  const url = cleanPhone
    ? `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(text)}`
    : `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;

  try {
    const { open } = await import("@tauri-apps/plugin-shell");
    await open(url);
  } catch (err) {
    console.warn("[WhatsApp] plugin-shell open failed, using window.open:", err);
    if (typeof window !== "undefined") {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  }
}

export interface InvoicePrintModalProps {
  open: Signal<boolean>;
  invoice: Signal<InvoiceDetail | null> | InvoiceDetail | null;
  storeName?: string;
  storeAddress?: string;
  storeCity?: string;
  storeState?: string;
  storeGstin?: string;
  storeDlNo?: string;
  storePhone?: string;
  storeEmail?: string;
  storePan?: string;
  terms?: string;
}

// ── Number to Words converter (Indian numbering system) ──────────────────────
function numberToWords(num: number): string {
  const a = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  const rounded = Math.round(num);
  if (rounded === 0) return "Zero";

  function convert(n: number): string {
    if (n < 20) return a[n];
    if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? " " + a[n % 10] : "");
    if (n < 1000) return a[Math.floor(n / 100)] + " Hundred" + (n % 100 !== 0 ? " " + convert(n % 100) : "");
    if (n < 100000) return convert(Math.floor(n / 1000)) + " Thousand" + (n % 1000 !== 0 ? " " + convert(n % 1000) : "");
    if (n < 10000000) return convert(Math.floor(n / 100000)) + " Lakh" + (n % 100000 !== 0 ? " " + convert(n % 100000) : "");
    return convert(Math.floor(n / 10000000)) + " Crore" + (n % 10000000 !== 0 ? " " + convert(n % 10000000) : "");
  }

  return convert(rounded).trim();
}

// ── Helper to parse line_meta ────────────────────────────────────────────────
interface ParsedLineMeta {
  pack?: string;
  hsn_sac_code?: string;
  mfg_by?: string;
  batch_no?: string;
  expiry_date?: string;
  mrp?: number;
  free_qty?: number;
  cgst_pct?: number;
  sgst_pct?: number;
  igst_pct?: number;
}

function parseLineMeta(metaStr?: string | null): ParsedLineMeta {
  if (!metaStr) return {};
  try {
    return JSON.parse(metaStr) as ParsedLineMeta;
  } catch {
    return {};
  }
}

const STYLES = `
  .print-overlay {
    position: fixed;
    inset: 0;
    z-index: 9999;
    background: rgba(0, 0, 0, 0.75);
    backdrop-filter: blur(4px);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-start;
    padding: 1.5rem 1rem;
    overflow-y: auto;
  }

  .print-modal {
    background: var(--surface-1, #121214);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    width: 100%;
    max-width: 960px;
    display: flex;
    flex-direction: column;
    box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5);
    margin: auto 0;
    overflow: hidden;
  }

  .modal-topbar {
    padding: 1rem 1.25rem;
    border-bottom: 1px solid var(--border);
    background: var(--surface-2);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
  }

  .format-tabs {
    display: flex;
    gap: 0.375rem;
    background: var(--surface-3);
    padding: 0.25rem;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
  }

  .format-tab {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.35rem 0.75rem;
    font-size: 0.8125rem;
    font-weight: 600;
    border-radius: 0.375rem;
    border: none;
    cursor: pointer;
    background: transparent;
    color: var(--text-secondary);
    transition: all 0.15s ease;
    white-space: nowrap;
  }

  .format-tab.active {
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    box-shadow: 0 1px 3px rgba(0,0,0,0.2);
  }

  .preview-container {
    padding: 1.5rem;
    background: #525659;
    display: flex;
    justify-content: center;
    align-items: flex-start;
    overflow-x: auto;
    min-height: 480px;
  }

  @media print {
    :global(body *) {
      visibility: hidden !important;
    }
    :global(body) {
      background: #ffffff !important;
      color: #000000 !important;
      margin: 0 !important;
      padding: 0 !important;
    }
    .print-overlay {
      position: static !important;
      background: transparent !important;
      padding: 0 !important;
      overflow: visible !important;
      display: block !important;
      backdrop-filter: none !important;
    }
    .modal-topbar, .format-tabs, button, input, select {
      display: none !important;
    }
    .preview-container {
      background: transparent !important;
      padding: 0 !important;
      display: block !important;
      overflow: visible !important;
      min-height: auto !important;
    }
    .print-modal {
      background: transparent !important;
      border: none !important;
      box-shadow: none !important;
      max-width: 100% !important;
      width: 100% !important;
      margin: 0 !important;
      overflow: visible !important;
    }
    #invoice-print-canvas, #invoice-print-canvas * {
      visibility: visible !important;
    }
    #invoice-print-canvas {
      position: absolute !important;
      left: 0 !important;
      top: 0 !important;
      width: 100% !important;
      margin: 0 !important;
      box-shadow: none !important;
      border: none !important;
    }
  }
`;

export const InvoicePrintModal = component$<InvoicePrintModalProps>((props) => {
  useStylesScoped$(STYLES);

  const activeFormat = useSignal<PrintFormat>("dotmatrix");
  const thermalWidth = useSignal<"80mm" | "58mm">("80mm");
  const showConfigDrawer = useSignal(false);
  const isDownloadingPdf = useSignal(false);
  const isPrinting = useSignal(false);
  const einvoiceInfo = useSignal<any | null>(null);

  // Dynamic store details initialized with prop fallbacks
  const storeInfo = useSignal({
    name: props.storeName || "MY STORE",
    address: props.storeAddress || "",
    city: props.storeCity || "",
    state: props.storeState || "",
    dlNo: props.storeDlNo || "",
    phone: props.storePhone || "",
    gstin: props.storeGstin || "",
    pan: props.storePan || "",
    terms: props.terms || "All Subject to Local Jurisdiction only. Goods once sold will not be taken back.",
    headerTopText: "[ OM ]",
    invoiceTitleText: "[ GST INVOICE ]",
    digitalSignUrl: "",
    signatoryName: "",
    jurisdictionCity: "",
    lutNumber: "",
  });

  // Load GST Tax Config from backend automatically
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    track(() => props.open.value);
    if (!props.open.value) return;

    try {
      const cfg = await invoke<any>("fin_get_tax_config").catch(() => null);
      if (cfg) {
        storeInfo.value = {
          name: cfg.legal_name || props.storeName || "MY STORE",
          address: cfg.address || props.storeAddress || "",
          city: cfg.jurisdiction_city || props.storeCity || "",
          state: cfg.state_code || props.storeState || "",
          dlNo: cfg.dl_no || props.storeDlNo || "",
          phone: cfg.phone || props.storePhone || "",
          gstin: cfg.gstin || props.storeGstin || "",
          pan: cfg.pan || props.storePan || "",
          terms: cfg.invoice_terms || props.terms || "All Subject to Local Jurisdiction only. Goods once sold will not be taken back.",
          headerTopText: cfg.header_top_text || "[ OM ]",
          invoiceTitleText: cfg.invoice_title_text || "[ GST INVOICE ]",
          digitalSignUrl: cfg.digital_sign_url || "",
          signatoryName: cfg.signatory_name || (cfg.legal_name ? `For: ${cfg.legal_name}` : "Authorized Signatory"),
          jurisdictionCity: cfg.jurisdiction_city || "Local",
          lutNumber: cfg.lut_number || "",
        };

        if (cfg.default_bill_design && ["dotmatrix", "thermal", "standard"].includes(cfg.default_bill_design)) {
          activeFormat.value = cfg.default_bill_design as PrintFormat;
        }
      }

      // Check if this invoice has an associated e-invoice record
      const currentDocId = (props.invoice && typeof props.invoice === "object" && "value" in props.invoice)
        ? (props.invoice as Signal<InvoiceDetail | null>).value?.id
        : (props.invoice as InvoiceDetail | null)?.id;

      if (currentDocId) {
        try {
          const ei = await invoke<any>("fin_get_einvoice_status", { documentId: currentDocId });
          einvoiceInfo.value = ei || null;
        } catch {
          einvoiceInfo.value = null;
        }
      }
    } catch (e) {
      console.error("[InvoicePrintModal] Failed to load tax config:", e);
    }
  });

  const inv = (props.invoice && typeof props.invoice === "object" && "value" in props.invoice)
    ? (props.invoice as Signal<InvoiceDetail | null>).value
    : (props.invoice as InvoiceDetail | null);

  if (!inv) return null;

  const dateStr = new Date(inv.doc_date * 1000).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const timeStr = new Date(inv.doc_date * 1000).toLocaleTimeString("en-IN", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
  });

  const grandTotal = inv.grand_total;
  const roundedTotal = Math.round(grandTotal);
  const wordsAmount = numberToWords(roundedTotal);

  // CGST & SGST Split
  const taxAmount = inv.tax_amount || 0;
  const halfTax = taxAmount / 2;
  const taxableVal = inv.subtotal > 0 ? inv.subtotal : (grandTotal - taxAmount);
  const avgGstRate = taxableVal > 0 ? ((taxAmount / taxableVal) * 100) : 0;
  const halfGstRate = (avgGstRate / 2).toFixed(1);

  // Customer values from invoice
  const custName = inv.customer_name || "COUNTER SALE / WALK-IN";
  const custAddr = inv.customer_address || (inv.customer_city ? `${inv.customer_city}${inv.customer_state ? `, ${inv.customer_state}` : ""}` : "");
  const custDlNo = inv.customer_dl_no || "";
  const custGstin = inv.customer_gstin || "";
  const custPan = inv.customer_pan || "";
  const custPhone = inv.customer_phone || "";

  // ── Native Print Handler ──────────────────────────────────────────────────
  const handlePrint = $(async () => {
    const canvas = document.getElementById("invoice-print-canvas");
    if (!canvas) {
      window.print();
      return;
    }

    isPrinting.value = true;
    try {
      const html2pdfModule = (await import("html2pdf.js" as any)).default || (await import("html2pdf.js" as any));
      const opt = {
        margin: activeFormat.value === "thermal" ? [2, 2, 2, 2] : [6, 6, 6, 6],
        filename: `${inv.doc_number || "invoice"}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, letterRendering: true, backgroundColor: "#ffffff" },
        jsPDF: {
          unit: "mm",
          format: activeFormat.value === "thermal" ? [thermalWidth.value === "58mm" ? 58 : 80, 220] : "a4",
          orientation: "portrait",
        },
      };

      const pdfBase64 = await html2pdfModule().set(opt).from(canvas).outputPdf("datauristring");

      try {
        await invoke("shop_open_pdf", {
          fileName: `${inv.doc_number || "invoice"}.pdf`,
          base64Data: pdfBase64,
        });
      } catch (tauriErr) {
        console.warn("[InvoicePrintModal] Tauri shop_open_pdf fallback:", tauriErr);
        window.print();
      }
    } catch (err) {
      console.error("[InvoicePrintModal] Native print error:", err);
      window.print();
    } finally {
      isPrinting.value = false;
    }
  });

  const handleDownloadPdf = $(async () => {
    const canvas = document.getElementById("invoice-print-canvas");
    if (!canvas) return;
    isDownloadingPdf.value = true;
    try {
      const html2pdfModule = (await import("html2pdf.js" as any)).default || (await import("html2pdf.js" as any));
      const opt = {
        margin: activeFormat.value === "thermal" ? [2, 2, 2, 2] : [6, 6, 6, 6],
        filename: `${inv.doc_number || "invoice"}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, letterRendering: true, backgroundColor: "#ffffff" },
        jsPDF: {
          unit: "mm",
          format: activeFormat.value === "thermal" ? [thermalWidth.value === "58mm" ? 58 : 80, 220] : "a4",
          orientation: "portrait",
        },
      };
      await html2pdfModule().set(opt).from(canvas).save();
    } catch (err) {
      console.error("[InvoicePrintModal] Failed to download PDF via html2pdf:", err);
      handlePrint();
    } finally {
      isDownloadingPdf.value = false;
    }
  });

  return (
    <div class="print-overlay" onClick$={() => { props.open.value = false; }}>
      <div class="print-modal" onClick$={(e) => e.stopPropagation()}>
        {/* ── Modal Topbar ────────────────────────────────────────── */}
        <div class="modal-topbar">
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <h2 style={{ margin: 0, fontSize: "1rem", fontWeight: "700", color: "var(--text-primary)" }}>
              Print Invoice · {inv.doc_number}
            </h2>
            <span style={{ fontSize: "0.75rem", padding: "0.15rem 0.5rem", borderRadius: "9999px", background: "var(--surface-3)", color: "var(--text-secondary)", fontWeight: "600" }}>
              {fmtMoney(inv.grand_total)}
            </span>
          </div>

          {/* Format Tabs Switcher */}
          <div class="format-tabs">
            <button
              type="button"
              class={`format-tab ${activeFormat.value === "dotmatrix" ? "active" : ""}`}
              onClick$={() => { activeFormat.value = "dotmatrix"; }}
            >
              <LuBuilding style="width:0.875rem;height:0.875rem;" />
              Dot Matrix / Pharma
            </button>
            <button
              type="button"
              class={`format-tab ${activeFormat.value === "thermal" ? "active" : ""}`}
              onClick$={() => { activeFormat.value = "thermal"; }}
            >
              <LuReceipt style="width:0.875rem;height:0.875rem;" />
              Thermal POS ({thermalWidth.value})
            </button>
            <button
              type="button"
              class={`format-tab ${activeFormat.value === "standard" ? "active" : ""}`}
              onClick$={() => { activeFormat.value = "standard"; }}
            >
              <LuFileText style="width:0.875rem;height:0.875rem;" />
              Standard Business (A4)
            </button>
          </div>

          {/* Action buttons */}
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            {activeFormat.value === "thermal" && (
              <select
                value={thermalWidth.value}
                onChange$={(e) => { thermalWidth.value = (e.target as HTMLSelectElement).value as "80mm" | "58mm"; }}
                style={{ height: "2rem", padding: "0 0.5rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.375rem", fontSize: "0.75rem", color: "var(--text-primary)" }}
              >
                <option value="80mm">80mm (Standard Roll)</option>
                <option value="58mm">58mm (Compact Roll)</option>
              </select>
            )}

            <button
              type="button"
              onClick$={() => { showConfigDrawer.value = !showConfigDrawer.value; }}
              title="Configure Store Header & Custom Texts"
              style={{ height: "2rem", padding: "0 0.6rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.375rem", fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}
            >
              <LuSettings2 style="width:0.875rem;height:0.875rem;" />
              Header
            </button>

            <button
              type="button"
              onClick$={handlePrint}
              disabled={isPrinting.value}
              title="Print invoice on WiFi / Bluetooth / USB printer"
              style={{ height: "2rem", padding: "0 0.875rem", background: "var(--button-primary-bg)", color: "var(--button-primary-text)", border: "none", borderRadius: "0.375rem", fontSize: "0.8125rem", fontWeight: "600", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.35rem" }}
            >
              {isPrinting.value ? (
                <LuLoader2 style="width:0.875rem;height:0.875rem;animation:spin 1s linear infinite;" />
              ) : (
                <LuPrinter style="width:0.875rem;height:0.875rem;" />
              )}
              {isPrinting.value ? "Opening…" : "Print"}
            </button>

            <button
              type="button"
              onClick$={handleDownloadPdf}
              disabled={isDownloadingPdf.value}
              title="Download invoice as PDF"
              style={{ height: "2rem", padding: "0 0.875rem", background: "var(--surface-3)", color: "var(--text-primary)", border: "1px solid var(--border)", borderRadius: "0.375rem", fontSize: "0.8125rem", fontWeight: "600", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.35rem" }}
            >
              {isDownloadingPdf.value ? (
                <LuLoader2 style="width:0.875rem;height:0.875rem;animation:spin 1s linear infinite;" />
              ) : (
                <LuDownload style="width:0.875rem;height:0.875rem;" />
              )}
              {isDownloadingPdf.value ? "Saving…" : "PDF"}
            </button>

            <button
              type="button"
              onClick$={$(() => {
                openWhatsAppInvoice(inv, custPhone, storeInfo.value.name);
              })}
              title="Share invoice on WhatsApp"
              style={{ height: "2rem", padding: "0 0.875rem", background: "#25D366", color: "#ffffff", border: "none", borderRadius: "0.375rem", fontSize: "0.8125rem", fontWeight: "600", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.35rem" }}
            >
              <WhatsAppIcon style={{ width: "0.9375rem", height: "0.9375rem" }} />
              WhatsApp
            </button>

            <button
              type="button"
              onClick$={() => { props.open.value = false; }}
              style={{ height: "2rem", width: "2rem", background: "transparent", border: "none", color: "var(--text-secondary)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
            >
              <LuX style="width:1.125rem;height:1.125rem;" />
            </button>
          </div>
        </div>

        {/* ── Store Header Quick Configuration Drawer ────────────── */}
        {showConfigDrawer.value && (
          <div style={{ padding: "0.875rem 1.25rem", background: "var(--surface-2)", borderBottom: "1px solid var(--border)", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0.625rem", fontSize: "0.75rem" }}>
            <div>
              <label style={{ display: "block", color: "var(--text-secondary)", marginBottom: "2px" }}>Top Inscription</label>
              <input
                type="text"
                value={storeInfo.value.headerTopText}
                onInput$={(e) => { storeInfo.value = { ...storeInfo.value, headerTopText: (e.target as HTMLInputElement).value }; }}
                placeholder="[ OM ]"
                style={{ width: "100%", height: "1.75rem", padding: "0 0.4rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.25rem", color: "var(--text-primary)", fontSize: "0.75rem" }}
              />
            </div>
            <div>
              <label style={{ display: "block", color: "var(--text-secondary)", marginBottom: "2px" }}>Invoice Title</label>
              <input
                type="text"
                value={storeInfo.value.invoiceTitleText}
                onInput$={(e) => { storeInfo.value = { ...storeInfo.value, invoiceTitleText: (e.target as HTMLInputElement).value }; }}
                placeholder="[ GST INVOICE ]"
                style={{ width: "100%", height: "1.75rem", padding: "0 0.4rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.25rem", color: "var(--text-primary)", fontSize: "0.75rem" }}
              />
            </div>
            <div>
              <label style={{ display: "block", color: "var(--text-secondary)", marginBottom: "2px" }}>Store / Firm Name</label>
              <input
                type="text"
                value={storeInfo.value.name}
                onInput$={(e) => { storeInfo.value = { ...storeInfo.value, name: (e.target as HTMLInputElement).value }; }}
                style={{ width: "100%", height: "1.75rem", padding: "0 0.4rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.25rem", color: "var(--text-primary)", fontSize: "0.75rem" }}
              />
            </div>
            <div>
              <label style={{ display: "block", color: "var(--text-secondary)", marginBottom: "2px" }}>Address</label>
              <input
                type="text"
                value={storeInfo.value.address}
                onInput$={(e) => { storeInfo.value = { ...storeInfo.value, address: (e.target as HTMLInputElement).value }; }}
                style={{ width: "100%", height: "1.75rem", padding: "0 0.4rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.25rem", color: "var(--text-primary)", fontSize: "0.75rem" }}
              />
            </div>
            <div>
              <label style={{ display: "block", color: "var(--text-secondary)", marginBottom: "2px" }}>City & State</label>
              <input
                type="text"
                value={`${storeInfo.value.city}${storeInfo.value.state ? `, ${storeInfo.value.state}` : ""}`}
                onInput$={(e) => {
                  const val = (e.target as HTMLInputElement).value;
                  storeInfo.value = { ...storeInfo.value, city: val.split(",")[0]?.trim() || val, state: val.split(",")[1]?.trim() || "" };
                }}
                style={{ width: "100%", height: "1.75rem", padding: "0 0.4rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.25rem", color: "var(--text-primary)", fontSize: "0.75rem" }}
              />
            </div>
            <div>
              <label style={{ display: "block", color: "var(--text-secondary)", marginBottom: "2px" }}>GSTIN</label>
              <input
                type="text"
                value={storeInfo.value.gstin}
                onInput$={(e) => { storeInfo.value = { ...storeInfo.value, gstin: (e.target as HTMLInputElement).value }; }}
                style={{ width: "100%", height: "1.75rem", padding: "0 0.4rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.25rem", color: "var(--text-primary)", fontSize: "0.75rem" }}
              />
            </div>
            <div>
              <label style={{ display: "block", color: "var(--text-secondary)", marginBottom: "2px" }}>Drug License (D.L. No)</label>
              <input
                type="text"
                value={storeInfo.value.dlNo}
                onInput$={(e) => { storeInfo.value = { ...storeInfo.value, dlNo: (e.target as HTMLInputElement).value }; }}
                style={{ width: "100%", height: "1.75rem", padding: "0 0.4rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.25rem", color: "var(--text-primary)", fontSize: "0.75rem" }}
              />
            </div>
            <div>
              <label style={{ display: "block", color: "var(--text-secondary)", marginBottom: "2px" }}>Phone / Mobile</label>
              <input
                type="text"
                value={storeInfo.value.phone}
                onInput$={(e) => { storeInfo.value = { ...storeInfo.value, phone: (e.target as HTMLInputElement).value }; }}
                style={{ width: "100%", height: "1.75rem", padding: "0 0.4rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.25rem", color: "var(--text-primary)", fontSize: "0.75rem" }}
              />
            </div>
          </div>
        )}

        {/* ── Document Preview Area ───────────────────────────────── */}
        <div class="preview-container">
          <div id="invoice-print-canvas" style={{ width: "100%", display: "flex", justifyContent: "center" }}>
            
            {/* ══════════════════════════════════════════════════════════════ */}
            {/* FORMAT 1: DOT MATRIX / PHARMA CONTINUOUS FEED TRACTOR PAPER */}
            {/* ══════════════════════════════════════════════════════════════ */}
            {activeFormat.value === "dotmatrix" && (
              <div
                class="print-canvas"
                style={{
                  width: "100%",
                  maxWidth: "880px",
                  background: "#ffffff",
                  color: "#111111",
                  fontFamily: "'Courier New', Courier, Consolas, monospace",
                  fontSize: "11px",
                  lineHeight: "1.35",
                  boxShadow: "0 4px 20px rgba(0,0,0,0.25)",
                  display: "flex",
                  flexDirection: "column",
                  position: "relative",
                  margin: "0 auto",
                  borderRadius: "2px",
                  padding: "16px 48px",
                }}
              >
                {/* Main Dot Matrix Content Canvas */}
                <div style={{ width: "100%" }}>
                  {inv.status === "draft" && (
                    <div style={{ textAlign: "center", color: "#dc2626", fontWeight: "bold", fontSize: "11px", letterSpacing: "1px", border: "1px dashed #dc2626", padding: "3px", marginBottom: "6px" }}>
                      *** DRAFT INVOICE — FOR REVIEW ONLY (NOT A TAX INVOICE) ***
                    </div>
                  )}

                  {/* Top header title */}
                  <div style={{ textAlign: "center", marginBottom: "4px" }}>
                    {storeInfo.value.headerTopText && (
                      <div style={{ fontWeight: "bold", fontSize: "11px", letterSpacing: "2px" }}>
                        {storeInfo.value.headerTopText}
                      </div>
                    )}
                    <div style={{ fontWeight: "bold", fontSize: "12px", letterSpacing: "1.5px" }}>
                      {inv.status === "draft" ? "[ DRAFT ESTIMATE / BILL ]" : (storeInfo.value.invoiceTitleText || "[ GST INVOICE ]")}
                    </div>
                  </div>

                  {/* 3-Column Header Info */}
                  <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1.2fr 1fr", gap: "12px", marginBottom: "8px", fontSize: "10.5px" }}>
                    {/* Seller / Store details */}
                    <div>
                      <div style={{ fontWeight: "bold", fontSize: "13px", letterSpacing: "0.5px" }}>
                        {storeInfo.value.name.toUpperCase()}
                      </div>
                      {storeInfo.value.address && <div>{storeInfo.value.address}</div>}
                      {storeInfo.value.city && <div>{storeInfo.value.city}</div>}
                      {storeInfo.value.state && <div>{storeInfo.value.state}</div>}
                      {storeInfo.value.dlNo && <div>D.L.No.{storeInfo.value.dlNo}</div>}
                      {storeInfo.value.phone && <div>MOB-{storeInfo.value.phone}</div>}
                      {storeInfo.value.gstin && <div style={{ fontWeight: "bold" }}>GSTIN--{storeInfo.value.gstin}</div>}
                    </div>

                    {/* Buyer / Customer details */}
                    <div>
                      <div style={{ fontWeight: "bold" }}>
                        To : {custName.toUpperCase()}
                      </div>
                      {custAddr && <div>{custAddr}</div>}
                      {custDlNo ? <div>DLNO:{custDlNo}</div> : (inv.customer_name ? <div>DLNO: —</div> : null)}
                      {custGstin ? <div>GST :{custGstin}</div> : (inv.customer_name ? <div>GST : —</div> : null)}
                      {custPan ? <div>PAN :{custPan}</div> : null}
                      {custPhone ? <div>PH  :{custPhone}</div> : null}
                    </div>

                    {/* Document details */}
                    <div style={{ borderLeft: "1px dashed #999", paddingLeft: "10px" }}>
                      <div><span style={{ fontWeight: "bold" }}>B.No:</span> {inv.doc_number}</div>
                      <div><span style={{ fontWeight: "bold" }}>Date:</span>{dateStr}</div>
                      <div><span style={{ fontWeight: "bold" }}>Time:</span>{timeStr}</div>
                      <div style={{ fontWeight: "bold", marginTop: "4px" }}>
                        {inv.payment_mode ? inv.payment_mode.toUpperCase() : "CASH"}
                      </div>
                    </div>
                  </div>

                  {/* Dashed Separator */}
                  <div style={{ borderTop: "1px dashed #000", margin: "6px 0" }} />

                  {/* Dot Matrix Table Header */}
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "10px", textAlign: "left" }}>
                    <thead>
                      <tr style={{ borderBottom: "1px dashed #000" }}>
                        <th style={{ padding: "3px 2px", fontWeight: "bold" }}>Particular</th>
                        <th style={{ padding: "3px 2px", fontWeight: "bold" }}>Pack</th>
                        <th style={{ padding: "3px 2px", fontWeight: "bold" }}>HSN</th>
                        <th style={{ padding: "3px 2px", fontWeight: "bold" }}>MfgBy</th>
                        <th style={{ padding: "3px 2px", fontWeight: "bold" }}>Batch No</th>
                        <th style={{ padding: "3px 2px", fontWeight: "bold", textAlign: "right" }}>Qnty</th>
                        <th style={{ padding: "3px 2px", fontWeight: "bold", textAlign: "right" }}>Free</th>
                        <th style={{ padding: "3px 2px", fontWeight: "bold", textAlign: "right" }}>Rate</th>
                        <th style={{ padding: "3px 2px", fontWeight: "bold", textAlign: "right" }}>Amount</th>
                        <th style={{ padding: "3px 2px", fontWeight: "bold", textAlign: "right" }}>CGST%</th>
                        <th style={{ padding: "3px 2px", fontWeight: "bold", textAlign: "right" }}>SGST%</th>
                        <th style={{ padding: "3px 2px", fontWeight: "bold", textAlign: "right" }}>Disc</th>
                        <th style={{ padding: "3px 2px", fontWeight: "bold", textAlign: "right" }}>M.R.P.</th>
                        <th style={{ padding: "3px 2px", fontWeight: "bold", textAlign: "right" }}>Exp.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inv.lines.map((line: InvoiceLine, idx: number) => {
                        const meta = parseLineMeta(line.line_meta);
                        const pack = meta.pack || "1";
                        const hsn = meta.hsn_sac_code || "—";
                        const mfg = meta.mfg_by || "—";
                        const batch = meta.batch_no || "—";
                        const exp = meta.expiry_date || "—";
                        const mrp = meta.mrp ? meta.mrp.toFixed(2) : line.unit_price.toFixed(2);
                        const freeQty = meta.free_qty ? String(meta.free_qty) : "";
                        const discVal = line.discount_pct > 0 ? `${line.discount_pct.toFixed(0)}%` : (line.discount_amt > 0 ? line.discount_amt.toFixed(2) : "0.00");
                        const lineNet = line.line_total || (line.unit_price * line.qty);
                        const lineCgstPct = meta.cgst_pct !== undefined ? meta.cgst_pct.toFixed(1) : halfGstRate;
                        const lineSgstPct = meta.sgst_pct !== undefined ? meta.sgst_pct.toFixed(1) : halfGstRate;

                        return (
                          <tr key={line.id || idx}>
                            <td style={{ padding: "3px 2px", fontWeight: "bold", maxWidth: "160px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {(line.description || line.item_id).toUpperCase()}
                            </td>
                            <td style={{ padding: "3px 2px" }}>{pack}</td>
                            <td style={{ padding: "3px 2px" }}>{hsn}</td>
                            <td style={{ padding: "3px 2px" }}>{mfg}</td>
                            <td style={{ padding: "3px 2px" }}>{batch}</td>
                            <td style={{ padding: "3px 2px", textAlign: "right" }}>{line.qty}</td>
                            <td style={{ padding: "3px 2px", textAlign: "right" }}>{freeQty}</td>
                            <td style={{ padding: "3px 2px", textAlign: "right" }}>{line.unit_price.toFixed(2)}</td>
                            <td style={{ padding: "3px 2px", textAlign: "right", fontWeight: "bold" }}>{lineNet.toFixed(2)}</td>
                            <td style={{ padding: "3px 2px", textAlign: "right" }}>{lineCgstPct}</td>
                            <td style={{ padding: "3px 2px", textAlign: "right" }}>{lineSgstPct}</td>
                            <td style={{ padding: "3px 2px", textAlign: "right" }}>{discVal}</td>
                            <td style={{ padding: "3px 2px", textAlign: "right" }}>{mrp}</td>
                            <td style={{ padding: "3px 2px", textAlign: "right" }}>{exp}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {/* Dashed Separator */}
                  <div style={{ borderTop: "1px dashed #000", margin: "8px 0" }} />

                  {/* Dot Matrix Summary Footer */}
                  <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: "16px", fontSize: "10px" }}>
                    {/* Left Bottom: Terms & Conditions + GST split + In Words */}
                    <div>
                      <div style={{ fontWeight: "bold", textDecoration: "underline", marginBottom: "2px" }}>Terms & Conditions:--</div>
                      <div style={{ fontSize: "9.5px", marginBottom: "4px" }}>
                        1.) All Subject to {storeInfo.value.jurisdictionCity || storeInfo.value.city.split("-")[0] || "Local"} Jurisdiction only.
                      </div>
                      <div style={{ fontSize: "9.5px", marginBottom: "8px", lineHeight: "1.25" }}>
                        {storeInfo.value.terms}
                      </div>

                      {/* Tax breakdown */}
                      {taxAmount > 0 ? (
                        <div style={{ fontSize: "10px", fontWeight: "bold" }}>
                          <div>CGST {halfGstRate}% on {taxableVal.toFixed(2)} = {halfTax.toFixed(2)}</div>
                          <div>SGST {halfGstRate}% on {taxableVal.toFixed(2)} = {halfTax.toFixed(2)}</div>
                        </div>
                      ) : (inv.customer_gst_supply_type && inv.customer_gst_supply_type !== "regular") ? (
                        <div style={{ fontSize: "8.5px", fontWeight: "bold", border: "1px dashed #000", padding: "3px 4px", margin: "4px 0", lineHeight: "1.2" }}>
                          SUPPLY MEANT FOR EXPORT/SEZ UNDER LETTER OF UNDERTAKING ({storeInfo.value.lutNumber ? `LUT: ${storeInfo.value.lutNumber}` : "LUT ON FILE"}) WITHOUT PAYMENT OF INTEGRATED TAX
                        </div>
                      ) : null}

                      {/* In Words */}
                      <div style={{ marginTop: "8px", fontWeight: "bold", fontSize: "10.5px" }}>
                        Rupees: {wordsAmount} Only
                      </div>
                    </div>

                    {/* Right Bottom: Totals & Signature */}
                    <div style={{ display: "flex", flexDirection: "column", gap: "2px", textAlign: "right" }}>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span>TOTAL :</span>
                        <span style={{ fontWeight: "bold" }}>{taxableVal.toFixed(2)} | # {inv.lines.length} ITEMS</span>
                      </div>
                      {inv.discount_amt > 0 && (
                        <div style={{ display: "flex", justifyContent: "space-between" }}>
                          <span>DISC :</span>
                          <span>{(inv.discount_amt).toFixed(2)}</span>
                        </div>
                      )}
                      {taxAmount > 0 && (
                        <>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span>ADD CGST :</span>
                            <span>{halfTax.toFixed(2)}</span>
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span>ADD SGST :</span>
                            <span>{halfTax.toFixed(2)}</span>
                          </div>
                        </>
                      )}
                      <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "bold", borderTop: "1px dashed #000", paddingTop: "2px" }}>
                        <span>NetAmount:</span>
                        <span>{grandTotal.toFixed(2)}</span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "bold", fontSize: "11.5px", marginTop: "4px" }}>
                        <span>(Rounded):</span>
                        <span>{roundedTotal.toFixed(2)}</span>
                      </div>

                      {/* Signature */}
                      <div style={{ marginTop: "12px", textAlign: "right" }}>
                        {storeInfo.value.digitalSignUrl ? (
                          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "4px" }}>
                            <img src={storeInfo.value.digitalSignUrl} alt="Digital Sign" width={120} height={36} style={{ maxHeight: "36px", objectFit: "contain" }} />
                          </div>
                        ) : (
                          <div style={{ height: "24px" }} />
                        )}
                        <div style={{ fontWeight: "bold", fontSize: "10px" }}>
                          {storeInfo.value.signatoryName || `For: ${storeInfo.value.name.toUpperCase()}`}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ══════════════════════════════════════════════════════════════ */}
            {/* FORMAT 2: THERMAL POS RECEIPT (80mm / 58mm VERTICAL ROLL)   */}
            {/* ══════════════════════════════════════════════════════════════ */}
            {activeFormat.value === "thermal" && (
              <div
                class="print-canvas"
                style={{
                  width: thermalWidth.value === "80mm" ? "320px" : "240px",
                  background: "#ffffff",
                  color: "#000000",
                  fontFamily: "'Courier New', Courier, monospace",
                  fontSize: thermalWidth.value === "80mm" ? "11px" : "10px",
                  padding: "16px 12px",
                  boxShadow: "0 4px 20px rgba(0,0,0,0.25)",
                  margin: "0 auto",
                  borderRadius: "2px",
                }}
              >
                {/* Header */}
                <div style={{ textAlign: "center", marginBottom: "8px" }}>
                  {inv.status === "draft" && (
                    <div style={{ fontSize: "11px", fontWeight: "900", color: "#dc2626", border: "1px dashed #dc2626", padding: "2px", marginBottom: "4px" }}>
                      *** DRAFT RECEIPT / ESTIMATE ***
                    </div>
                  )}
                  {storeInfo.value.headerTopText && (
                    <div style={{ fontSize: "10px", fontWeight: "bold" }}>{storeInfo.value.headerTopText}</div>
                  )}
                  <div style={{ fontWeight: "900", fontSize: "14px", letterSpacing: "0.5px" }}>
                    {storeInfo.value.name.toUpperCase()}
                  </div>
                  {storeInfo.value.address && <div>{storeInfo.value.address}</div>}
                  {(storeInfo.value.city || storeInfo.value.state) && (
                    <div>{storeInfo.value.city}{storeInfo.value.state ? `, ${storeInfo.value.state}` : ""}</div>
                  )}
                  {storeInfo.value.phone && <div>Ph: {storeInfo.value.phone}</div>}
                  {storeInfo.value.gstin && <div>GSTIN: {storeInfo.value.gstin}</div>}
                  {storeInfo.value.dlNo && <div>D.L.No: {storeInfo.value.dlNo}</div>}
                </div>

                <div style={{ borderTop: "1px dashed #000", margin: "6px 0" }} />

                <div style={{ fontSize: "10.5px", lineHeight: "1.4" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>Bill: <strong>{inv.doc_number}</strong></span>
                    <span>{dateStr} {timeStr}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>Cust: {custName}</span>
                    <span>Pay: {inv.payment_mode ? inv.payment_mode.toUpperCase() : "CASH"}</span>
                  </div>
                  {custPhone && (
                    <div>Ph: {custPhone}</div>
                  )}
                </div>

                <div style={{ borderTop: "1px dashed #000", margin: "6px 0" }} />

                {/* Items Table */}
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "10.5px" }}>
                  <thead>
                    <tr style={{ borderBottom: "1px dashed #000" }}>
                      <th style={{ textAlign: "left", padding: "2px 0" }}>Item</th>
                      <th style={{ textAlign: "right", padding: "2px 0" }}>Qty</th>
                      <th style={{ textAlign: "right", padding: "2px 0" }}>Rate</th>
                      <th style={{ textAlign: "right", padding: "2px 0" }}>Amt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inv.lines.map((line: InvoiceLine, idx: number) => {
                      const lineTot = line.line_total || (line.unit_price * line.qty);
                      return (
                        <tr key={line.id || idx}>
                          <td style={{ padding: "3px 0", maxWidth: "120px", wordBreak: "break-word" }}>
                            {line.description || line.item_id}
                          </td>
                          <td style={{ textAlign: "right", padding: "3px 0" }}>{line.qty}</td>
                          <td style={{ textAlign: "right", padding: "3px 0" }}>{line.unit_price.toFixed(2)}</td>
                          <td style={{ textAlign: "right", padding: "3px 0", fontWeight: "bold" }}>{lineTot.toFixed(2)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                <div style={{ borderTop: "1px dashed #000", margin: "6px 0" }} />

                {/* Totals */}
                <div style={{ display: "flex", flexDirection: "column", gap: "2px", fontSize: "10.5px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>Sub Total:</span>
                    <span>{taxableVal.toFixed(2)}</span>
                  </div>
                  {inv.discount_amt > 0 && (
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span>Discount:</span>
                      <span>−{inv.discount_amt.toFixed(2)}</span>
                    </div>
                  )}
                  {taxAmount > 0 ? (
                    <>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span>CGST ({halfGstRate}%):</span>
                        <span>{halfTax.toFixed(2)}</span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span>SGST ({halfGstRate}%):</span>
                        <span>{halfTax.toFixed(2)}</span>
                      </div>
                    </>
                  ) : (inv.customer_gst_supply_type && inv.customer_gst_supply_type !== "regular") ? (
                    <div style={{ fontSize: "8px", fontWeight: "bold", border: "1px dashed #000", padding: "2px 0", textAlign: "center", margin: "2px 0" }}>
                      ZERO-RATED UNDER LUT (NO IGST)
                    </div>
                  ) : null}
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: "900", borderTop: "1px dashed #000", borderBottom: "1px dashed #000", padding: "4px 0", margin: "3px 0" }}>
                    <span>TOTAL:</span>
                    <span>{fmtMoney(roundedTotal)}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>Paid ({inv.payment_mode?.toUpperCase() || "CASH"}):</span>
                    <span>{fmtMoney(inv.amount_paid || roundedTotal)}</span>
                  </div>
                  {inv.amount_due > 0 && (
                    <div style={{ display: "flex", justifyContent: "space-between", color: "#dc2626", fontWeight: "bold" }}>
                      <span>Due Balance:</span>
                      <span>{fmtMoney(inv.amount_due)}</span>
                    </div>
                  )}
                </div>

                {/* Thermal Footer */}
                <div style={{ textAlign: "center", marginTop: "14px", borderTop: "1px dashed #000", paddingTop: "8px", fontSize: "9.5px" }}>
                  <div style={{ fontWeight: "bold" }}>*** THANK YOU! VISIT AGAIN ***</div>
                  <div style={{ marginTop: "4px" }}>Item count: {inv.lines.length}</div>
                  <div style={{ marginTop: "4px", fontSize: "8.5px", color: "#444" }}>
                    {storeInfo.value.terms || "Goods once sold will not be returned."}
                  </div>
                </div>
              </div>
            )}

            {/* ══════════════════════════════════════════════════════════════ */}
            {/* FORMAT 3: CLASSIC MODERN BUSINESS INVOICE (A4 / FULL PAGE)   */}
            {/* ══════════════════════════════════════════════════════════════ */}
            {activeFormat.value === "standard" && (
              <div
                class="print-canvas"
                style={{
                  width: "100%",
                  maxWidth: "800px",
                  background: "#ffffff",
                  color: "#1f2937",
                  fontFamily: "system-ui, -apple-system, sans-serif",
                  fontSize: "12px",
                  lineHeight: "1.4",
                  padding: "36px 40px",
                  boxShadow: "0 10px 25px rgba(0,0,0,0.3)",
                  borderRadius: "2px",
                  boxSizing: "border-box",
                }}
              >
                {/* Header */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "2px solid #111827", paddingBottom: "18px" }}>
                  <div>
                    <h1 style={{ margin: 0, fontSize: "22px", fontWeight: "800", color: "#111827", letterSpacing: "-0.02em" }}>
                      {storeInfo.value.name}
                    </h1>
                    <div style={{ marginTop: "4px", fontSize: "11px", color: "#4b5563", maxWidth: "340px", lineHeight: "1.35" }}>
                      {storeInfo.value.address && <div>{storeInfo.value.address}</div>}
                      {(storeInfo.value.city || storeInfo.value.state) && (
                        <div>{storeInfo.value.city} {storeInfo.value.state && `(${storeInfo.value.state})`}</div>
                      )}
                      {storeInfo.value.phone && <div>Ph: {storeInfo.value.phone}</div>}
                      {storeInfo.value.gstin && <div>GSTIN: <strong>{storeInfo.value.gstin}</strong></div>}
                      {storeInfo.value.dlNo && <div>D.L. No.: <strong>{storeInfo.value.dlNo}</strong></div>}
                    </div>
                  </div>

                  {einvoiceInfo.value && (
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "6px 10px", border: "1px solid #111827", borderRadius: "4px", background: "#f9fafb", margin: "0 12px" }}>
                      <QRCodeView value={einvoiceInfo.value.qr_code || einvoiceInfo.value.irn} size={64} />
                      <div style={{ fontSize: "9px", color: "#111827", maxWidth: "160px", lineHeight: "1.3" }}>
                        <div style={{ fontWeight: "800", textTransform: "uppercase", fontSize: "9.5px", color: "#10b981" }}>✓ E-INVOICE SIGNED</div>
                        {einvoiceInfo.value.ack_number && <div>Ack: <strong>{einvoiceInfo.value.ack_number}</strong></div>}
                        <div style={{ fontFamily: "monospace", fontSize: "7.5px", wordBreak: "break-all", marginTop: "2px", color: "#4b5563" }}>
                          IRN: {einvoiceInfo.value.irn.slice(0, 16)}...{einvoiceInfo.value.irn.slice(-8)}
                        </div>
                      </div>
                    </div>
                  )}

                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: "20px", fontWeight: "900", color: inv.status === "draft" ? "#2563eb" : "#111827", letterSpacing: "-0.02em", textTransform: "uppercase" }}>
                      {inv.status === "draft" ? "DRAFT INVOICE" : (storeInfo.value.invoiceTitleText || "TAX INVOICE")}
                    </div>
                    <div style={{ marginTop: "6px", fontSize: "11px", color: "#4b5563" }}>
                      <div>Invoice No: <strong style={{ color: "#111827" }}>{inv.doc_number}</strong></div>
                      <div>Date: <strong style={{ color: "#111827" }}>{dateStr}</strong></div>
                      <div>Status: <span style={{ textTransform: "uppercase", fontWeight: "700", color: inv.status === "confirmed" ? "#10b981" : (inv.status === "draft" ? "#2563eb" : "#4b5563"), background: inv.status === "draft" ? "rgba(59,130,246,0.12)" : "transparent", padding: inv.status === "draft" ? "1px 6px" : "0", borderRadius: "3px" }}>{inv.status}</span></div>
                    </div>
                  </div>
                </div>

                {/* Draft Banner for Standard A4 */}
                {inv.status === "draft" && (
                  <div style={{ margin: "10px 0 0 0", padding: "6px 12px", background: "#eff6ff", border: "1px dashed #3b82f6", borderRadius: "4px", fontSize: "11px", color: "#1d4ed8", fontWeight: "600", textAlign: "center" }}>
                    ⚠️ DRAFT COPY — FOR REVIEW ONLY (NOT A VALID GST TAX INVOICE)
                  </div>
                )}

                {/* Billed To */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px", padding: "16px 0", borderBottom: "1px solid #e5e7eb" }}>
                  <div>
                    <div style={{ fontSize: "10px", fontWeight: "700", color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "4px" }}>
                      Billed To
                    </div>
                    <div style={{ fontSize: "13px", fontWeight: "700", color: "#111827" }}>
                      {inv.customer_name || "Walk-in Customer"}
                    </div>
                    {inv.customer_address && (
                      <div style={{ fontSize: "11px", color: "#4b5563", marginTop: "2px" }}>{inv.customer_address}</div>
                    )}
                    {(inv.customer_city || inv.customer_state) && (
                      <div style={{ fontSize: "11px", color: "#4b5563" }}>{inv.customer_city} {inv.customer_state}</div>
                    )}
                    {inv.customer_phone && (
                      <div style={{ fontSize: "11px", color: "#4b5563" }}>Phone: {inv.customer_phone}</div>
                    )}
                    {inv.customer_gstin && (
                      <div style={{ fontSize: "11px", color: "#111827", marginTop: "2px" }}>GSTIN: <strong>{inv.customer_gstin}</strong></div>
                    )}
                  </div>

                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: "10px", fontWeight: "700", color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "4px" }}>
                      Payment Details
                    </div>
                    <div style={{ fontSize: "11px", color: "#4b5563" }}>
                      <div>Payment Mode: <strong style={{ textTransform: "uppercase", color: "#111827" }}>{inv.payment_mode || "CASH"}</strong></div>
                      <div>Grand Total: <strong style={{ color: "#111827" }}>{fmtMoney(roundedTotal)}</strong></div>
                      <div>Amount Paid: <strong style={{ color: "#10b981" }}>{fmtMoney(inv.amount_paid || roundedTotal)}</strong></div>
                      {inv.amount_due > 0 && (
                        <div style={{ color: "#dc2626", fontWeight: "700" }}>Balance Due: {fmtMoney(inv.amount_due)}</div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Statutory Export / SEZ Notice if zero-rated */}
                {inv.customer_gst_supply_type && inv.customer_gst_supply_type !== "regular" && (
                  <div style={{ margin: "12px 0 6px 0", padding: "8px 12px", background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: "4px", fontSize: "11px", color: "#1e40af" }}>
                    <strong>Statutory Declaration:</strong> Supply meant for export/SEZ under bond or Letter of Undertaking ({storeInfo.value.lutNumber ? `LUT ARN: ${storeInfo.value.lutNumber}` : "LUT on file with GST department"}) without payment of integrated tax.
                  </div>
                )}

                {/* Items Table */}
                <table style={{ width: "100%", borderCollapse: "collapse", margin: "16px 0", fontSize: "11px" }}>
                  <thead>
                    <tr style={{ background: "#f3f4f6", borderBottom: "2px solid #e5e7eb" }}>
                      <th style={{ padding: "8px 10px", textAlign: "left", fontWeight: "700", color: "#374151" }}>#</th>
                      <th style={{ padding: "8px 10px", textAlign: "left", fontWeight: "700", color: "#374151" }}>Item Description</th>
                      <th style={{ padding: "8px 10px", textAlign: "right", fontWeight: "700", color: "#374151" }}>Qty</th>
                      <th style={{ padding: "8px 10px", textAlign: "right", fontWeight: "700", color: "#374151" }}>Unit Price</th>
                      <th style={{ padding: "8px 10px", textAlign: "right", fontWeight: "700", color: "#374151" }}>Disc%</th>
                      <th style={{ padding: "8px 10px", textAlign: "right", fontWeight: "700", color: "#374151" }}>Tax</th>
                      <th style={{ padding: "8px 10px", textAlign: "right", fontWeight: "700", color: "#374151" }}>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inv.lines.map((line: InvoiceLine, idx: number) => {
                      return (
                        <tr key={line.id} style={{ borderBottom: "1px solid #f3f4f6" }}>
                          <td style={{ padding: "8px 10px", color: "#6b7280" }}>{idx + 1}</td>
                          <td style={{ padding: "8px 10px", fontWeight: "600", color: "#111827" }}>
                            {line.description || line.item_id}
                          </td>
                          <td style={{ padding: "8px 10px", textAlign: "right", color: "#374151" }}>{line.qty}</td>
                          <td style={{ padding: "8px 10px", textAlign: "right", color: "#374151" }}>{fmtMoney(line.unit_price)}</td>
                          <td style={{ padding: "8px 10px", textAlign: "right", color: line.discount_pct > 0 ? "#10b981" : "#9ca3af" }}>
                            {line.discount_pct > 0 ? `${line.discount_pct}%` : "—"}
                          </td>
                          <td style={{ padding: "8px 10px", textAlign: "right", color: line.tax_amount > 0 ? "#f59e0b" : "#9ca3af" }}>
                            {line.tax_amount > 0 ? fmtMoney(line.tax_amount) : "0%"}
                          </td>
                          <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: "700", color: "#111827" }}>
                            {fmtMoney(line.line_total)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {/* Summary Bottom Grid */}
                <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: "24px", alignItems: "flex-start", marginTop: "12px" }}>
                  <div>
                    <div style={{ fontSize: "11px", fontWeight: "700", color: "#4b5563", textTransform: "uppercase", marginBottom: "4px" }}>
                      Amount in Words
                    </div>
                    <div style={{ fontSize: "12px", fontWeight: "600", color: "#111827", padding: "8px 10px", background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: "4px" }}>
                      {wordsAmount} Rupees Only
                    </div>

                    <div style={{ marginTop: "14px", fontSize: "11px", color: "#6b7280" }}>
                      <strong>Terms & Conditions:</strong>
                      <div style={{ marginTop: "2px" }}>{storeInfo.value.terms}</div>
                    </div>
                  </div>

                  <div style={{ background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: "6px", padding: "12px 14px", display: "flex", flexDirection: "column", gap: "6px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "#6b7280" }}>Taxable Amount:</span>
                      <span style={{ fontWeight: "600" }}>{fmtMoney(taxableVal)}</span>
                    </div>
                    {inv.discount_amt > 0 && (
                      <div style={{ display: "flex", justifyContent: "space-between", color: "#10b981" }}>
                        <span>Total Discount:</span>
                        <span>−{fmtMoney(inv.discount_amt)}</span>
                      </div>
                    )}
                    {taxAmount > 0 && (
                      <>
                        <div style={{ display: "flex", justifyContent: "space-between", color: "#4b5563" }}>
                          <span>CGST ({halfGstRate}%):</span>
                          <span>{fmtMoney(halfTax)}</span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", color: "#4b5563" }}>
                          <span>SGST ({halfGstRate}%):</span>
                          <span>{fmtMoney(halfTax)}</span>
                        </div>
                      </>
                    )}
                    <div style={{ display: "flex", justifyContent: "space-between", borderTop: "2px solid #e5e7eb", paddingTop: "6px", marginTop: "4px", fontSize: "15px", fontWeight: "800", color: "#111827" }}>
                      <span>Grand Total:</span>
                      <span>{fmtMoney(roundedTotal)}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#6b7280" }}>
                      <span>Amount Paid:</span>
                      <span>{fmtMoney(inv.amount_paid || roundedTotal)}</span>
                    </div>
                    {inv.amount_due > 0 && (
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", fontWeight: "700", color: "#ef4444" }}>
                        <span>Balance Due:</span>
                        <span>{fmtMoney(inv.amount_due)}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Signature Block */}
                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "32px", textAlign: "right" }}>
                  <div>
                    {storeInfo.value.digitalSignUrl ? (
                      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "4px" }}>
                        <img src={storeInfo.value.digitalSignUrl} alt="Digital Sign" width={140} height={42} style={{ maxHeight: "42px", objectFit: "contain" }} />
                      </div>
                    ) : (
                      <div style={{ borderBottom: "1px solid #d1d5db", width: "180px", marginBottom: "4px", height: "30px" }} />
                    )}
                    <div style={{ fontWeight: "700", fontSize: "11px", color: "#111827" }}>
                      {storeInfo.value.signatoryName || "Authorized Signatory"}
                    </div>
                    <div style={{ fontSize: "10px", color: "#6b7280" }}>For {storeInfo.value.name}</div>
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
});
