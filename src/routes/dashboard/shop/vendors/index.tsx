// src/routes/dashboard/shop/vendors/index.tsx
//
// Phase 3 — Vendor list + Add Vendor slide-over + Vendor detail / edit slide-over
//
// IPC: shop_list_vendors, shop_create_vendor, shop_get_vendor_detail, shop_update_vendor

import {
  component$,
  useSignal,
  useVisibleTask$,
  useComputed$,
  useStylesScoped$,
  $,
} from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { LuImage, LuBuilding2, LuShoppingBag, LuLink2 } from "@qwikest/icons/lucide";
import { registerScrollUnpinListener } from "~/lib/table-sticky";
import { SlideOver } from "~/components/SlideOver";
import { MediaPickerModal, type MediaItem } from "~/components/media/MediaPickerModal";
import { VendorB2BPortalSlideOver, type PortalDocDetail } from "~/components/shop/VendorB2BPortalSlideOver";
import { PurchaseInvoiceView, type PurchaseInvoiceData } from "~/components/shop/PurchaseInvoiceView";
import { ReceiveStockSlideOver } from "~/components/shop/ReceiveStockSlideOver";

interface Vendor {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  gstin?: string;
  payment_terms: string;
  lead_time_days: number;
  credit_used: number;
  gst_compliance_rating?: number;
  b2b_url?: string | null;
  is_active: number;
  created_at: number;
  media_id?: string | null;
  image_url?: string | null;
}

interface VendorDetail extends Vendor {
  supplied_items: Array<{ item_id: string; item_name: string; purchase_price: number; is_preferred: number }>;
  recent_receipts: Array<{ id: string; doc_number: string; doc_date: number; notes?: string }>;
}

const TERMS = ["immediate", "net7", "net15", "net30", "net60"];

const inp = {
  width: "100%",
  height: "2.375rem",
  padding: "0 0.75rem",
  background: "var(--field-fill)",
  border: "1px solid var(--border)",
  borderRadius: "0.375rem",
  color: "var(--text-primary)",
  fontSize: "0.875rem",
  outline: "none",
  boxSizing: "border-box" as const,
  fontFamily: "inherit",
};

const lbl = {
  display: "block",
  fontSize: "0.8125rem",
  fontWeight: "500" as const,
  color: "var(--text-secondary)",
  marginBottom: "0.375rem",
};

const STYLES = `
  .vnd-table-row {
    border-bottom: 1px solid var(--border);
    cursor: pointer;
    transition: background 120ms;
  }
  .vnd-table-row:hover {
    background: var(--surface-3, rgba(255, 255, 255, 0.04));
  }
  .vnd-table-row:hover .vnd-sticky-actions {
    background: var(--surface-3, rgba(255, 255, 255, 0.04));
  }
  .vnd-action-btn {
    padding: 0.375rem 0.625rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    font-size: 0.75rem;
    font-weight: 500;
    color: var(--text-secondary);
    transition: all 0.15s ease;
  }
  .vnd-action-btn:hover {
    background: var(--surface-3);
    color: var(--text-primary);
    border-color: var(--accent, #3b82f6);
  }
  .vnd-action-btn.has-portal {
    color: var(--text-primary);
  }
  .vnd-action-label {
    display: inline;
  }
  .vnd-name-cell {
    min-width: 15.5rem;
  }
  .vnd-name-text {
    display: inline-block;
    min-width: 11.5rem;
    max-width: 16rem;
    white-space: normal;
    word-break: normal;
    overflow-wrap: break-word;
    line-height: 1.3;
  }
  @media (max-width: 640px) {
    .vnd-action-label {
      display: none;
    }
    .vnd-action-btn {
      padding: 0.375rem;
    }
    .vnd-sticky-actions {
      position: sticky;
      right: 0;
      z-index: 2;
      background: var(--surface-2);
      box-shadow: inset 1px 0 0 var(--border);
      padding-left: 0.5rem !important;
      padding-right: 0.5rem !important;
    }
    thead .vnd-sticky-actions {
      background: var(--surface-3);
      z-index: 3;
    }
    [data-vnd-scroll="true"][data-scrolled="true"] .vnd-sticky-actions,
    [data-vnd-scroll="true"][data-scrolled="true"] thead .vnd-sticky-actions {
      position: static !important;
      right: auto !important;
      box-shadow: none !important;
      background: transparent !important;
      padding-left: 0.5rem !important;
      padding-right: 0.75rem !important;
    }
  }
`;

export default component$(() => {
  useStylesScoped$(STYLES);
  const vendors = useSignal<Vendor[]>([]);
  const vndScrolled = useSignal(false);
  const vndTouchStartX = useSignal<number | null>(null);
  const loading = useSignal(true);
  const search = useSignal("");

  // Add Vendor SlideOver
  const showAdd = useSignal(false);
  const addName = useSignal("");
  const addPhone = useSignal("");
  const addEmail = useSignal("");
  const addGstin = useSignal("");
  const addTerms = useSignal("immediate");
  const addGstRating = useSignal("");
  const addB2bUrl = useSignal("");
  const addMediaId = useSignal<string | null>(null);
  const addImageUrl = useSignal<string | null>(null);
  const showAddMediaPicker = useSignal(false);
  const addSaving = useSignal(false);
  const addError = useSignal<string | null>(null);

  // Vendor Detail / Edit SlideOver
  const showDetail = useSignal(false);
  const isEditing = useSignal(false);
  const detail = useSignal<VendorDetail | null>(null);
  const detailBasic = useSignal<Vendor | null>(null);
  const detailLoading = useSignal(false);

  // Edit fields
  const editName = useSignal("");
  const editPhone = useSignal("");
  const editEmail = useSignal("");
  const editGstin = useSignal("");
  const editTerms = useSignal("immediate");
  const editGstRating = useSignal("");
  const editB2bUrl = useSignal("");
  const editMediaId = useSignal<string | null>(null);
  const editImageUrl = useSignal<string | null>(null);
  const showEditMediaPicker = useSignal(false);
  const editSaving = useSignal(false);
  const editError = useSignal<string | null>(null);

  // In-app Supplier B2B Portal SlideOver + Print / Receive Stock actions
  const showB2BPortal = useSignal(false);
  const portalVendorId = useSignal("");
  const portalVendorName = useSignal("");
  const portalVendorPhone = useSignal("");
  const portalVendorEmail = useSignal("");
  const showPurchasePrint = useSignal(false);
  const printReceiptData = useSignal<PurchaseInvoiceData | null>(null);
  const showReceiveStock = useSignal(false);
  const receiveDraftDoc = useSignal<any | null>(null);

  const load = $(async () => {
    loading.value = true;
    try {
      vendors.value = await invoke<Vendor[]>("shop_list_vendors", {});
    } catch (e) {
      console.error("[Vendors]", e);
    } finally {
      loading.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ cleanup }) => {
    const off = registerScrollUnpinListener("data-vnd-scroll", (scrolled) => {
      if (vndScrolled.value !== scrolled) vndScrolled.value = scrolled;
    });
    cleanup(off);
    await load();
  });

  const filtered = useComputed$(() => {
    const q = search.value.toLowerCase();
    if (!q) return vendors.value;
    return vendors.value.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        (v.phone ?? "").includes(q) ||
        (v.gstin ?? "").toLowerCase().includes(q)
    );
  });

  // Open instantly from row data, load full detail in background
  const openDetail = $((v: Vendor) => {
    detailBasic.value = v;
    detail.value = null;
    showDetail.value = true;
    isEditing.value = false;
    editError.value = null;

    // Pre-populate edit fields
    editName.value = v.name || "";
    editPhone.value = v.phone || "";
    editEmail.value = v.email || "";
    editGstin.value = v.gstin || "";
    editTerms.value = v.payment_terms || "immediate";
    editGstRating.value = v.gst_compliance_rating != null ? String(v.gst_compliance_rating) : "";
    editB2bUrl.value = v.b2b_url || "";
    editMediaId.value = v.media_id ?? null;
    editImageUrl.value = v.image_url ?? null;

    detailLoading.value = true;
    invoke<VendorDetail>("shop_get_vendor_detail", { vendorId: v.id })
      .then((d) => {
        detail.value = d;
        if (d.media_id) editMediaId.value = d.media_id;
        if (d.image_url) editImageUrl.value = d.image_url;
      })
      .catch((e) => console.error("[VendorDetail]", e))
      .finally(() => {
        detailLoading.value = false;
      });
  });

  const handleCreate = $(async () => {
    if (!addName.value.trim()) {
      addError.value = "Vendor name is required";
      return;
    }
    addSaving.value = true;
    addError.value = null;
    try {
      await invoke("shop_create_vendor", {
        data: {
          name: addName.value.trim(),
          phone: addPhone.value.trim() || null,
          email: addEmail.value.trim() || null,
          gstin: addGstin.value.trim() || null,
          payment_terms: addTerms.value,
          gst_compliance_rating: addGstRating.value ? parseInt(addGstRating.value, 10) : null,
          b2b_url: addB2bUrl.value.trim() || null,
          media_id: addMediaId.value || null,
          image_url: addImageUrl.value || null,
        },
      });
      showAdd.value = false;
      addName.value = "";
      addPhone.value = "";
      addEmail.value = "";
      addGstin.value = "";
      addTerms.value = "immediate";
      addGstRating.value = "";
      addB2bUrl.value = "";
      addMediaId.value = null;
      addImageUrl.value = null;
      await load();
    } catch (e) {
      addError.value = String(e);
    } finally {
      addSaving.value = false;
    }
  });

  const handleUpdate = $(async () => {
    if (!detailBasic.value) return;
    if (!editName.value.trim()) {
      editError.value = "Vendor name is required";
      return;
    }
    editSaving.value = true;
    editError.value = null;
    try {
      const rating = editGstRating.value ? parseInt(editGstRating.value, 10) : null;
      const cleanB2bUrl = editB2bUrl.value.trim() || null;
      await invoke("shop_update_vendor", {
        data: {
          id: detailBasic.value.id,
          name: editName.value.trim(),
          phone: editPhone.value.trim() || null,
          email: editEmail.value.trim() || null,
          gstin: editGstin.value.trim() || null,
          payment_terms: editTerms.value,
          gst_compliance_rating: rating,
          b2b_url: cleanB2bUrl,
          media_id: editMediaId.value || null,
          image_url: editImageUrl.value || null,
        },
      });

      const updatedVendor: Vendor = {
        ...detailBasic.value,
        name: editName.value.trim(),
        phone: editPhone.value.trim() || undefined,
        email: editEmail.value.trim() || undefined,
        gstin: editGstin.value.trim() || undefined,
        payment_terms: editTerms.value,
        gst_compliance_rating: rating ?? undefined,
        b2b_url: cleanB2bUrl,
        media_id: editMediaId.value || null,
        image_url: editImageUrl.value || null,
      };

      detailBasic.value = updatedVendor;
      if (detail.value) {
        detail.value = {
          ...detail.value,
          ...updatedVendor,
        };
      }

      // Update in main list
      vendors.value = vendors.value.map((v) => (v.id === updatedVendor.id ? updatedVendor : v));
      isEditing.value = false;
    } catch (e) {
      editError.value = String(e);
    } finally {
      editSaving.value = false;
    }
  });

  const fmtDate = (ts: number) =>
    ts
      ? new Date(ts * 1000).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : "—";

  const fmtMoney = (n: number) =>
    `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const handlePrintB2BDoc = $((receipt: PurchaseInvoiceData) => {
    printReceiptData.value = receipt;
    showPurchasePrint.value = true;
  });

  const handleReceiveB2BDoc = $(async (doc: PortalDocDetail) => {
    const stripNotes = (raw: string) =>
      raw.replace(/\([^)]*(?:ignore|read\s*note|note)[^)]*\)/gi, "").trim();

    const normName = (raw: string) => {
      const cleaned = stripNotes(raw)
        .toLowerCase()
        .replace(/[.']/g, "")
        .replace(/[^a-z0-9\s]/g, " ");
      const units = new Set(["mg", "mcg", "gm", "g", "ml", "l", "iu", "kg", "pct"]);
      const toks = cleaned.split(/\s+/).filter(Boolean);
      const out: string[] = [];
      for (let i = 0; i < toks.length; i += 1) {
        if (/^\d+$/.test(toks[i]) && i + 1 < toks.length && units.has(toks[i + 1])) {
          out.push(`${toks[i]}${toks[i + 1]}`);
          i += 1;
        } else {
          out.push(toks[i]);
        }
      }
      return out.join(" ");
    };

    const looseKey = (raw: string) =>
      normName(raw.replace(/\([^)]*\)/g, " "))
        .split(/\s+/)
        .filter((t) => t && !/^\d+x\d+[a-z]*$/.test(t) && !/^\d+s$/.test(t))
        .join(" ");

    let localItems: Array<{ id: string; name: string; sku?: string }> = [];
    try {
      localItems = await invoke<Array<{ id: string; name: string; sku?: string }>>("shop_list_items", {
        includeArchived: false,
      });
    } catch {
      localItems = [];
    }

    const mappedLines = doc.lines.map((ln) => {
      const desc = (ln.description || "Item").trim();
      const qNorm = normName(desc);
      const qLoose = looseKey(desc);

      // Read-only matching (no DB writes): exact normalized name -> single exact loose key
      const exactNormHits = qNorm ? localItems.filter((li) => normName(li.name) === qNorm) : [];
      const exactLooseHits =
        exactNormHits.length === 1
          ? exactNormHits
          : qLoose
          ? localItems.filter((li) => looseKey(li.name) === qLoose)
          : [];
      const matched = exactNormHits.length === 1 ? exactNormHits[0] : exactLooseHits.length === 1 ? exactLooseHits[0] : undefined;

      return {
        item_id: matched?.id || "",
        item_name: matched?.name || desc,
        qty: Number(ln.qty || 1),
        free_qty: Number(ln.free_qty || 0),
        mrp: Number(ln.mrp || 0),
        pack_size: ln.pack_size || "",
        conversion_factor: Number(ln.conversion_factor || 1),
        scheme_on: Number(ln.scheme_on || 0),
        scheme_free: Number(ln.scheme_free || 0),
        discount_pct: Number(ln.discount_pct || 0),
        tax_rate_pct: Number(ln.tax_rate_pct || 0),
        batch_no: ln.batch_no || "",
        expiry_date: ln.expiry_date || "",
        pricing_snapshot: JSON.stringify({
          rate: Number(ln.unit_price || 0),
          discount: Number(ln.discount_pct || 0),
          discount2: 0,
          tax: Number(ln.tax_rate_pct || 0),
          tax_code: "",
        }),
      };
    });

    receiveDraftDoc.value = {
      id: "",
      vendor_id: portalVendorId.value,
      vendor_name: portalVendorName.value,
      ref_number: doc.doc_number,
      doc_date: doc.doc_date || doc.created_at || Math.floor(Date.now() / 1000),
      payment_method: doc.payment_mode || (doc.amount_due > 0 ? "credit" : "cash"),
      amount_paid: Number(doc.amount_paid || 0),
      notes: doc.notes || `Supplier ${doc.doc_number}`,
      lines: mappedLines,
    };
    showB2BPortal.value = false;
    showReceiveStock.value = true;
  });

  return (
    <>
      {/* ── Header ── */}
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1.25rem" }}>
        <div style={{ position: "relative", flex: 1, maxWidth: "22rem" }}>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            style={{
              position: "absolute",
              left: "0.65rem",
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--text-secondary)",
            }}
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <input
            type="search"
            placeholder="Search vendors…"
            value={search.value}
            onInput$={(e) => {
              search.value = (e.target as HTMLInputElement).value;
            }}
            style={{ ...inp, paddingLeft: "2rem" }}
          />
        </div>
        <button
          type="button"
          onClick$={() => {
            showAdd.value = true;
            addError.value = null;
          }}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.4rem",
            background: "var(--button-primary-bg)",
            color: "var(--button-primary-text)",
            border: "none",
            borderRadius: "0.375rem",
            padding: "0 1rem",
            height: "2.375rem",
            fontSize: "0.875rem",
            fontWeight: "600",
            cursor: "pointer",
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Add Vendor
        </button>
      </div>

      {/* ── Vendor List Table ── */}
      {loading.value ? (
        <div style={{ textAlign: "center", padding: "3rem 0", color: "var(--text-secondary)", fontSize: "0.875rem" }}>
          Loading vendors…
        </div>
      ) : filtered.value.length === 0 ? (
        <div style={{ textAlign: "center", padding: "4rem 0" }}>
          <div style={{ fontSize: "2.5rem", marginBottom: "0.5rem" }}>🏪</div>
          <div style={{ fontWeight: "500", color: "var(--text-primary)", marginBottom: "0.25rem" }}>
            No vendors yet
          </div>
          <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
            Add a vendor to start tracking purchases and stock receipts.
          </div>
        </div>
      ) : (
        <div
          data-vnd-scroll="true"
          data-scrolled={vndScrolled.value ? "true" : "false"}
          onTouchStart$={(e) => {
            vndTouchStartX.value = e.touches[0]?.clientX ?? null;
          }}
          onTouchMove$={(e, el) => {
            const x = e.touches[0]?.clientX;
            const movedLeft = vndTouchStartX.value !== null && x !== undefined && vndTouchStartX.value - x > 2;
            if (el.scrollLeft > 1 || movedLeft) {
              el.setAttribute("data-scrolled", "true");
              if (!vndScrolled.value) vndScrolled.value = true;
            }
          }}
          onTouchEnd$={(_, el) => {
            vndTouchStartX.value = null;
            setTimeout(() => {
              const scrolled = el.scrollLeft > 1;
              el.setAttribute("data-scrolled", scrolled ? "true" : "false");
              vndScrolled.value = scrolled;
            }, 120);
          }}
          onWheel$={(e, el) => {
            if (Math.abs(e.deltaX) > 1 || el.scrollLeft > 1) {
              const scrolled = el.scrollLeft + e.deltaX > 1;
              el.setAttribute("data-scrolled", scrolled ? "true" : "false");
              if (vndScrolled.value !== scrolled) vndScrolled.value = scrolled;
            }
          }}
          style={{
            overflowX: "auto",
            WebkitOverflowScrolling: "touch",
            background: "var(--surface-2)",
            border: "1px solid var(--border)",
            borderRadius: "0.5rem",
          }}
        >
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
            <thead>
              <tr style={{ background: "var(--surface-3)", borderBottom: "1px solid var(--border)" }}>
                {["Name", "Phone", "GSTIN", "Payment Terms", "GST Rating"].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "0.625rem 0.875rem",
                      textAlign: "left",
                      fontWeight: "600",
                      color: "var(--text-secondary)",
                      fontSize: "0.75rem",
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {h}
                  </th>
                ))}
                <th
                  class={!vndScrolled.value ? "vnd-sticky-actions" : undefined}
                  style={{
                    padding: "0.625rem 0.875rem",
                    textAlign: "right",
                    fontWeight: "600",
                    color: "var(--text-secondary)",
                    fontSize: "0.75rem",
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                    whiteSpace: "nowrap",
                  }}
                >
                  <span class="vnd-action-label">B2B Order</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.value.map((v) => (
                <tr
                  key={v.id}
                  class="vnd-table-row"
                  onClick$={$((e: MouseEvent) => {
                    if ((e.target as HTMLElement | null)?.closest?.("button, a, [data-stop-row-click]")) {
                      return;
                    }
                    openDetail(v);
                  })}
                >
                  <td class="vnd-name-cell" style={{ padding: "0.625rem 0.875rem", fontWeight: "500", color: "var(--text-primary)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}>
                      <div style={{ width: "2rem", height: "2rem", borderRadius: "0.375rem", background: "var(--surface-3)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", flexShrink: 0, fontWeight: "600", fontSize: "0.75rem", color: "var(--text-primary)" }}>
                        {v.image_url ? (
                          <img src={v.image_url} alt={v.name} width={32} height={32} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        ) : (
                          v.name.charAt(0).toUpperCase()
                        )}
                      </div>
                      <span class="vnd-name-text">{v.name}</span>
                    </div>
                  </td>
                  <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)" }}>
                    {v.phone ?? "—"}
                  </td>
                  <td
                    style={{
                      padding: "0.625rem 0.875rem",
                      color: "var(--text-secondary)",
                      fontFamily: "monospace",
                      fontSize: "0.8125rem",
                    }}
                  >
                    {v.gstin ?? "—"}
                  </td>
                  <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)" }}>
                    {v.payment_terms}
                  </td>
                  <td
                    style={{
                      padding: "0.625rem 0.875rem",
                      color: v.gst_compliance_rating != null ? "var(--text-primary)" : "var(--text-secondary)",
                    }}
                  >
                    {v.gst_compliance_rating != null ? (
                      <span
                        style={{
                          padding: "0.15rem 0.45rem",
                          borderRadius: "0.25rem",
                          fontSize: "0.75rem",
                          fontWeight: "600",
                          background:
                            v.gst_compliance_rating >= 80
                              ? "rgba(34,197,94,0.15)"
                              : v.gst_compliance_rating >= 50
                              ? "rgba(234,179,8,0.15)"
                              : "rgba(239,68,68,0.15)",
                          color:
                            v.gst_compliance_rating >= 80
                              ? "rgb(34,197,94)"
                              : v.gst_compliance_rating >= 50
                              ? "rgb(234,179,8)"
                              : "rgb(239,68,68)",
                        }}
                      >
                        {v.gst_compliance_rating}%
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td
                    class={!vndScrolled.value ? "vnd-sticky-actions" : undefined}
                    style={{ padding: "0.625rem 0.875rem", textAlign: "right", whiteSpace: "nowrap" }}
                    onClick$={(e) => e.stopPropagation()}
                  >
                    {v.b2b_url ? (
                      <button
                        type="button"
                        class="vnd-action-btn has-portal"
                        title="Order from supplier"
                        aria-label="Order from supplier"
                        onClick$={() => {
                          portalVendorId.value = v.id;
                          portalVendorName.value = v.name;
                          portalVendorPhone.value = v.phone || "";
                          portalVendorEmail.value = v.email || "";
                          showB2BPortal.value = true;
                        }}
                      >
                        <LuShoppingBag style={{ width: "0.95rem", height: "0.95rem" }} />
                        <span class="vnd-action-label">Order</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        class="vnd-action-btn"
                        title="Link B2B portal URL"
                        aria-label="Link B2B portal URL"
                        onClick$={() => {
                          openDetail(v);
                          isEditing.value = true;
                        }}
                      >
                        <LuLink2 style={{ width: "0.95rem", height: "0.95rem" }} />
                        <span class="vnd-action-label">Link B2B</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Add Vendor SlideOver ── */}
      <SlideOver
        open={showAdd}
        title="Add Vendor"
        subtitle="Create a new vendor or supplier"
        width="440px"
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem", paddingBottom: "1.5rem" }}>
          {addError.value && (
            <div
              style={{
                padding: "0.5rem 0.75rem",
                background: "rgba(239,68,68,0.08)",
                border: "1px solid rgba(239,68,68,0.25)",
                borderRadius: "0.375rem",
                color: "var(--error)",
                fontSize: "0.8125rem",
              }}
            >
              {addError.value}
            </div>
          )}

          <div>
            <label style={lbl}>Vendor Name *</label>
            <input
              type="text"
              value={addName.value}
              onInput$={(e) => {
                addName.value = (e.target as HTMLInputElement).value;
              }}
              placeholder="e.g. Medico Supplies"
              style={inp}
            />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <div>
              <label style={lbl}>Phone</label>
              <input
                type="tel"
                value={addPhone.value}
                onInput$={(e) => {
                  addPhone.value = (e.target as HTMLInputElement).value;
                }}
                placeholder="9876543210"
                style={inp}
              />
            </div>
            <div>
              <label style={lbl}>Email</label>
              <input
                type="email"
                value={addEmail.value}
                onInput$={(e) => {
                  addEmail.value = (e.target as HTMLInputElement).value;
                }}
                placeholder="vendor@email.com"
                style={inp}
              />
            </div>
          </div>

          <div>
            <label style={lbl}>GSTIN</label>
            <input
              type="text"
              value={addGstin.value}
              onInput$={(e) => {
                addGstin.value = (e.target as HTMLInputElement).value;
              }}
              placeholder="22AAAAA0000A1Z5"
              style={inp}
            />
          </div>

          <div>
            <label style={lbl}>Supplier B2B Portal URL</label>
            <input
              type="url"
              value={addB2bUrl.value}
              onInput$={(e) => {
                addB2bUrl.value = (e.target as HTMLInputElement).value;
              }}
              placeholder="https://supplier.businesskit.in/b2b/?customers_id=...&phone=..."
              style={inp}
            />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <div>
              <label style={lbl}>Payment Terms</label>
              <select
                value={addTerms.value}
                onChange$={(e) => {
                  addTerms.value = (e.target as HTMLSelectElement).value;
                }}
                style={{ ...inp, cursor: "pointer" }}
              >
                {TERMS.map((t) => (
                  <option key={t} value={t}>
                    {t === "immediate" ? "Immediate" : t.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={lbl}>GST Rating (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={addGstRating.value}
                onInput$={(e) => {
                  addGstRating.value = (e.target as HTMLInputElement).value;
                }}
                placeholder="e.g. 95"
                style={inp}
              />
            </div>
          </div>

          <div>
            <label style={lbl}>Vendor Logo / Photo</label>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <div style={{ width: "3.25rem", height: "3.25rem", borderRadius: "0.375rem", background: "var(--surface-3)", border: "1px dashed var(--border)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", flexShrink: 0 }}>
                {addImageUrl.value ? (
                  <img src={addImageUrl.value} alt="Vendor" width={52} height={52} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  <LuBuilding2 style="width:1.5rem;height:1.5rem;color:var(--text-secondary);" />
                )}
              </div>
              <div style={{ display: "flex", gap: "0.375rem" }}>
                <button
                  type="button"
                  onClick$={() => { showAddMediaPicker.value = true; }}
                  style={{ padding: "0.35rem 0.65rem", background: "var(--field-fill)", border: "1px solid var(--border)", borderRadius: "0.375rem", fontSize: "0.75rem", fontWeight: "500", color: "var(--text-primary)", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "0.25rem" }}
                >
                  <LuImage style="width:0.75rem;height:0.75rem;" />
                  {addImageUrl.value ? "Change Logo" : "Select Logo"}
                </button>
                {addImageUrl.value && (
                  <button
                    type="button"
                    onClick$={() => { addMediaId.value = null; addImageUrl.value = null; }}
                    style={{ padding: "0.35rem 0.5rem", background: "transparent", border: "none", color: "var(--error)", fontSize: "0.75rem", cursor: "pointer" }}
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end", marginTop: "1rem" }}>
            <button
              type="button"
              onClick$={() => {
                showAdd.value = false;
                addError.value = null;
              }}
              style={{
                padding: "0 1rem",
                height: "2.375rem",
                background: "transparent",
                border: "1px solid var(--border)",
                borderRadius: "0.375rem",
                color: "var(--text-secondary)",
                cursor: "pointer",
                fontSize: "0.875rem",
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={addSaving.value}
              onClick$={handleCreate}
              style={{
                padding: "0 1.25rem",
                height: "2.375rem",
                background: addSaving.value ? "var(--muted)" : "var(--button-primary-bg)",
                color: "var(--button-primary-text)",
                border: "none",
                borderRadius: "0.375rem",
                fontSize: "0.875rem",
                fontWeight: "600",
                cursor: addSaving.value ? "not-allowed" : "pointer",
              }}
            >
              {addSaving.value ? "Saving…" : "Save Vendor"}
            </button>
          </div>
        </div>
      </SlideOver>

      {/* ── Vendor Detail / Edit SlideOver ── */}
      <SlideOver
        open={showDetail}
        title={detailBasic.value?.name ?? "Vendor"}
        subtitle={detailBasic.value?.phone ?? detailBasic.value?.email ?? ""}
        width="440px"
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem", paddingBottom: "1.5rem" }}>
          {/* Action bar (Edit / Done) */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)", textTransform: "uppercase" }}>
              {isEditing.value ? "Editing Vendor" : "Vendor Details"}
            </span>
            <button
              type="button"
              onClick$={() => {
                isEditing.value = !isEditing.value;
                editError.value = null;
              }}
              style={{
                background: "transparent",
                border: "none",
                color: "var(--accent)",
                fontSize: "0.8125rem",
                fontWeight: "600",
                cursor: "pointer",
                padding: 0,
              }}
            >
              {isEditing.value ? "Cancel Edit" : "Edit Vendor"}
            </button>
          </div>

          {/* Edit Form */}
          {isEditing.value ? (
            <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.5rem", padding: "1rem", display: "flex", flexDirection: "column", gap: "0.875rem" }}>
              {editError.value && (
                <div
                  style={{
                    padding: "0.5rem 0.75rem",
                    background: "rgba(239,68,68,0.08)",
                    border: "1px solid rgba(239,68,68,0.25)",
                    borderRadius: "0.375rem",
                    color: "var(--error)",
                    fontSize: "0.8125rem",
                  }}
                >
                  {editError.value}
                </div>
              )}

              <div>
                <label style={lbl}>Vendor Name *</label>
                <input
                  type="text"
                  value={editName.value}
                  onInput$={(e) => {
                    editName.value = (e.target as HTMLInputElement).value;
                  }}
                  style={inp}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.625rem" }}>
                <div>
                  <label style={lbl}>Phone</label>
                  <input
                    type="tel"
                    value={editPhone.value}
                    onInput$={(e) => {
                      editPhone.value = (e.target as HTMLInputElement).value;
                    }}
                    style={inp}
                  />
                </div>
                <div>
                  <label style={lbl}>Email</label>
                  <input
                    type="email"
                    value={editEmail.value}
                    onInput$={(e) => {
                      editEmail.value = (e.target as HTMLInputElement).value;
                    }}
                    style={inp}
                  />
                </div>
              </div>

              <div>
                <label style={lbl}>GSTIN</label>
                <input
                  type="text"
                  value={editGstin.value}
                  onInput$={(e) => {
                    editGstin.value = (e.target as HTMLInputElement).value;
                  }}
                  style={inp}
                />
              </div>

              <div>
                <label style={lbl}>Supplier B2B Portal URL</label>
                <input
                  type="url"
                  value={editB2bUrl.value}
                  onInput$={(e) => {
                    editB2bUrl.value = (e.target as HTMLInputElement).value;
                  }}
                  placeholder="https://supplier.businesskit.in/b2b/?customers_id=...&phone=..."
                  style={inp}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.625rem" }}>
                <div>
                  <label style={lbl}>Payment Terms</label>
                  <select
                    value={editTerms.value}
                    onChange$={(e) => {
                      editTerms.value = (e.target as HTMLSelectElement).value;
                    }}
                    style={{ ...inp, cursor: "pointer" }}
                  >
                    {TERMS.map((t) => (
                      <option key={t} value={t}>
                        {t === "immediate" ? "Immediate" : t.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={lbl}>GST Rating (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={editGstRating.value}
                    onInput$={(e) => {
                      editGstRating.value = (e.target as HTMLInputElement).value;
                    }}
                    style={inp}
                  />
                </div>
              </div>

              <div>
                <label style={lbl}>Vendor Logo / Photo</label>
                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                  <div style={{ width: "3.25rem", height: "3.25rem", borderRadius: "0.375rem", background: "var(--surface-3)", border: "1px dashed var(--border)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", flexShrink: 0 }}>
                    {editImageUrl.value ? (
                      <img src={editImageUrl.value} alt="Vendor" width={52} height={52} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                      <LuBuilding2 style="width:1.5rem;height:1.5rem;color:var(--text-secondary);" />
                    )}
                  </div>
                  <div style={{ display: "flex", gap: "0.375rem" }}>
                    <button
                      type="button"
                      onClick$={() => { showEditMediaPicker.value = true; }}
                      style={{ padding: "0.35rem 0.65rem", background: "var(--field-fill)", border: "1px solid var(--border)", borderRadius: "0.375rem", fontSize: "0.75rem", fontWeight: "500", color: "var(--text-primary)", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "0.25rem" }}
                    >
                      <LuImage style="width:0.75rem;height:0.75rem;" />
                      {editImageUrl.value ? "Change Logo" : "Select Logo"}
                    </button>
                    {editImageUrl.value && (
                      <button
                        type="button"
                        onClick$={() => { editMediaId.value = null; editImageUrl.value = null; }}
                        style={{ padding: "0.35rem 0.5rem", background: "transparent", border: "none", color: "var(--error)", fontSize: "0.75rem", cursor: "pointer" }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end", marginTop: "0.5rem" }}>
                <button
                  type="button"
                  onClick$={() => {
                    isEditing.value = false;
                    editError.value = null;
                  }}
                  style={{
                    padding: "0 0.875rem",
                    height: "2.25rem",
                    background: "transparent",
                    border: "1px solid var(--border)",
                    borderRadius: "0.375rem",
                    color: "var(--text-secondary)",
                    cursor: "pointer",
                    fontSize: "0.8125rem",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={editSaving.value}
                  onClick$={handleUpdate}
                  style={{
                    padding: "0 1rem",
                    height: "2.25rem",
                    background: editSaving.value ? "var(--muted)" : "var(--button-primary-bg)",
                    color: "var(--button-primary-text)",
                    border: "none",
                    borderRadius: "0.375rem",
                    fontSize: "0.8125rem",
                    fontWeight: "600",
                    cursor: editSaving.value ? "not-allowed" : "pointer",
                  }}
                >
                  {editSaving.value ? "Saving…" : "Save Changes"}
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Vendor Profile & Logo Header */}
              {detailBasic.value && (
                <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.5rem", padding: "0.875rem 1rem", display: "flex", alignItems: "center", gap: "1rem" }}>
                  <div style={{ width: "3.5rem", height: "3.5rem", borderRadius: "0.375rem", background: "var(--surface-3)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", flexShrink: 0, fontWeight: "700", fontSize: "1.25rem", color: "var(--text-primary)" }}>
                    {editImageUrl.value ? (
                      <img src={editImageUrl.value} alt={detailBasic.value.name} width={56} height={56} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                      detailBasic.value.name.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: "700", fontSize: "1rem", color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {detailBasic.value.name}
                    </div>
                    {(detailBasic.value.phone || detailBasic.value.email) && (
                      <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", marginTop: "0.15rem" }}>
                        {detailBasic.value.phone ? `${detailBasic.value.phone}${detailBasic.value.email ? ` • ${detailBasic.value.email}` : ""}` : detailBasic.value.email}
                      </div>
                    )}
                    <div style={{ display: "flex", gap: "0.375rem", marginTop: "0.375rem" }}>
                      <button
                        type="button"
                        onClick$={() => { showEditMediaPicker.value = true; }}
                        style={{ padding: "0.25rem 0.6rem", background: "var(--field-fill)", border: "1px solid var(--border)", borderRadius: "0.25rem", fontSize: "0.72rem", fontWeight: "500", color: "var(--text-primary)", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "0.25rem" }}
                      >
                        <LuImage style="width:0.75rem;height:0.75rem;" />
                        {editImageUrl.value ? "Change Logo" : "Add Logo"}
                      </button>
                      {editImageUrl.value && (
                        <button
                          type="button"
                          onClick$={$(async () => {
                            if (!detailBasic.value) return;
                            editMediaId.value = null;
                            editImageUrl.value = null;
                            await invoke("shop_update_vendor", {
                              data: {
                                id: detailBasic.value.id,
                                media_id: null,
                                image_url: null,
                              },
                            });
                            await load();
                          })}
                          style={{ padding: "0.25rem 0.5rem", background: "transparent", border: "none", color: "var(--error)", fontSize: "0.72rem", cursor: "pointer" }}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Basic stats cards */}
              {detailBasic.value && (
                <>
                  {detailBasic.value.b2b_url && (
                    <button
                      type="button"
                      onClick$={() => {
                        if (!detailBasic.value) return;
                        portalVendorId.value = detailBasic.value.id;
                        portalVendorName.value = detailBasic.value.name;
                        portalVendorPhone.value = detailBasic.value.phone || "";
                        portalVendorEmail.value = detailBasic.value.email || "";
                        showB2BPortal.value = true;
                      }}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "0.45rem",
                        width: "100%",
                        height: "2.375rem",
                        borderRadius: "0.375rem",
                        border: "none",
                        background: "var(--button-primary-bg)",
                        color: "var(--button-primary-text)",
                        fontSize: "0.875rem",
                        fontWeight: "600",
                        cursor: "pointer",
                      }}
                    >
                      <LuShoppingBag style={{ width: "0.95rem", height: "0.95rem" }} />
                      Open Supplier B2B Portal &amp; Orders
                    </button>
                  )}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.625rem" }}>
                  {[
                    { label: "Payment Terms", value: detailBasic.value.payment_terms },
                    { label: "GSTIN", value: detailBasic.value.gstin ?? "—" },
                    {
                      label: "GST Rating",
                      value:
                        detailBasic.value.gst_compliance_rating != null
                          ? `${detailBasic.value.gst_compliance_rating}%`
                          : "Not Rated",
                    },
                    { label: "Credit Used", value: fmtMoney(detailBasic.value.credit_used || 0) },
                  ].map((s) => (
                    <div
                      key={s.label}
                      style={{
                        background: "var(--field-fill)",
                        border: "1px solid var(--border)",
                        borderRadius: "0.375rem",
                        padding: "0.625rem 0.75rem",
                      }}
                    >
                      <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>{s.label}</div>
                      <div
                        style={{
                          fontSize: "0.9375rem",
                          fontWeight: "600",
                          color: "var(--text-primary)",
                          marginTop: "0.2rem",
                        }}
                      >
                        {s.value}
                      </div>
                    </div>
                  ))}
                </div>
                </>
              )}

              {/* Items supplied and receipts */}
              {detailLoading.value ? (
                <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>Loading details…</div>
              ) : (
                detail.value && (
                  <>
                    {/* Items supplied */}
                    <div>
                      <div
                        style={{
                          fontSize: "0.75rem",
                          fontWeight: "600",
                          color: "var(--text-secondary)",
                          textTransform: "uppercase",
                          letterSpacing: "0.05em",
                          marginBottom: "0.625rem",
                          paddingBottom: "0.5rem",
                          borderBottom: "1px solid var(--border)",
                        }}
                      >
                        Items Supplied ({detail.value.supplied_items.length})
                      </div>
                      {detail.value.supplied_items.length === 0 ? (
                        <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", fontStyle: "italic" }}>
                          No items linked yet.
                        </div>
                      ) : (
                        detail.value.supplied_items.map((item) => (
                          <div
                            key={item.item_id}
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              padding: "0.5rem 0",
                              borderBottom: "1px solid var(--border)",
                            }}
                          >
                            <span style={{ color: "var(--text-primary)", fontSize: "0.875rem" }}>
                              {item.item_name}
                              {item.is_preferred ? " ⭐" : ""}
                            </span>
                            <span style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>
                              {fmtMoney(item.purchase_price)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Recent receipts */}
                    <div>
                      <div
                        style={{
                          fontSize: "0.75rem",
                          fontWeight: "600",
                          color: "var(--text-secondary)",
                          textTransform: "uppercase",
                          letterSpacing: "0.05em",
                          marginBottom: "0.625rem",
                          paddingBottom: "0.5rem",
                          borderBottom: "1px solid var(--border)",
                        }}
                      >
                        Recent Receipts ({detail.value.recent_receipts.length})
                      </div>
                      {detail.value.recent_receipts.length === 0 ? (
                        <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", fontStyle: "italic" }}>
                          No stock received yet.
                        </div>
                      ) : (
                        detail.value.recent_receipts.map((r) => (
                          <div
                            key={r.id}
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              padding: "0.5rem 0",
                              borderBottom: "1px solid var(--border)",
                            }}
                          >
                            <span style={{ color: "var(--text-primary)", fontSize: "0.875rem" }}>
                              {r.doc_number}
                            </span>
                            <span style={{ color: "var(--text-secondary)", fontSize: "0.8125rem" }}>
                              {fmtDate(r.doc_date)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </>
                )
              )}
            </>
          )}
        </div>
      </SlideOver>

      {/* In-App Supplier B2B Portal SlideOver */}
      <VendorB2BPortalSlideOver
        open={showB2BPortal}
        vendorId={portalVendorId}
        vendorName={portalVendorName}
        vendorPhone={portalVendorPhone}
        vendorEmail={portalVendorEmail}
        onPrintDoc$={handlePrintB2BDoc}
        onReceiveStock$={handleReceiveB2BDoc}
      />

      {/* Supplier Order / Bill Print Modal (PurchaseInvoiceView) */}
      <PurchaseInvoiceView
        open={showPurchasePrint}
        receipt={printReceiptData}
        readOnly
      />

      {/* Receive into Stock from Supplier Order / Bill */}
      <ReceiveStockSlideOver
        open={showReceiveStock}
        editingDocument={receiveDraftDoc}
        onSaved$={load}
      />

      {/* Media Picker for Adding Vendor Logo */}
      <MediaPickerModal
        open={showAddMediaPicker}
        filterType="image"
        onSelected$={$((media: MediaItem) => {
          addMediaId.value = media.id;
          addImageUrl.value = media.url || media.local_url || "";
        })}
      />

      {/* Media Picker for Editing Vendor Logo */}
      <MediaPickerModal
        open={showEditMediaPicker}
        filterType="image"
        onSelected$={$(async (media: MediaItem) => {
          const url = media.url || media.local_url || "";
          editMediaId.value = media.id;
          editImageUrl.value = url;
          if (detailBasic.value) {
            await invoke("shop_update_vendor", {
              data: {
                id: detailBasic.value.id,
                media_id: media.id,
                image_url: url,
              },
            });
            await load();
          }
        })}
      />
    </>
  );
});
