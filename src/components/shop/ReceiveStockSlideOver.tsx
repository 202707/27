// src/components/shop/ReceiveStockSlideOver.tsx
//
// WHAT: Slide-over panel for receiving goods from a vendor.
//       Uses VendorLookupSlideOver to pick a vendor.
//       Uses ShopProductPickerModal for cat_6 items (with 12 items limit & search).
//       Supports Batch No, Expiry Date, Free Scheme Qty,
//       Vendor Invoice/Bill #, Transaction ID, Payment Method, Amount Paid & Invoice Screenshot.
//
// IPC: shop_list_items, shop_list_warehouses, shop_receive_stock

import {
  component$,
  useSignal,
  useVisibleTask$,
  $,
  type Signal,
  type PropFunction,
} from "@builder.io/qwik";
import { LuPlus, LuTrash2, LuLoader, LuFileText, LuImage, LuUpload } from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import { invoke } from "@tauri-apps/api/core";
import { VendorLookupSlideOver, type VendorBasic } from "~/components/shop/VendorLookupSlideOver";
import { ShopProductPickerModal } from "~/components/shop/ShopProductPickerModal";
import { MediaPickerModal } from "~/components/media/MediaPickerModal";
import { MediaModal } from "~/components/media/MediaModal";

interface Warehouse { id: string; name: string; is_default: number; }

export interface ReceiveStockSlideOverProps {
  open: Signal<boolean>;
  onSaved$: PropFunction<() => void>;
}

interface ReceiveLine {
  item_id: string;
  item_name: string;
  qty: number;
  free_qty: number;
  cost: number;
  batch_no: string;
  expiry_date: string;
  shelf_location: string;
}

const inputStyle = {
  width: "100%",
  height: "2.25rem",
  padding: "0 0.75rem",
  background: "var(--field-fill)",
  border: "1px solid var(--border)",
  borderRadius: "0.375rem",
  color: "var(--text-primary)",
  fontSize: "0.875rem",
  outline: "none",
  boxSizing: "border-box" as const,
};

const labelStyle = {
  display: "block",
  fontSize: "0.8125rem",
  fontWeight: "500" as const,
  color: "var(--text-secondary)",
  marginBottom: "0.375rem",
};

export const ReceiveStockSlideOver = component$<ReceiveStockSlideOverProps>(({ open, onSaved$ }) => {
  const warehouses = useSignal<Warehouse[]>([]);
  const lines = useSignal<ReceiveLine[]>([{ item_id: "", item_name: "", qty: 1, free_qty: 0, cost: 0, batch_no: "", expiry_date: "", shelf_location: "" }]);
  const pickedVendor = useSignal<VendorBasic | null>(null);
  const showVendorPicker = useSignal(false);
  const showItemPicker = useSignal(false);
  const activePickerLineIndex = useSignal<number | null>(null);
  const showMediaPicker = useSignal(false);
  const showMediaModal = useSignal(false);
  const warehouseId = useSignal("");
  const refNumber = useSignal("");
  const transactionId = useSignal("");
  const paymentMethod = useSignal("cash");
  const amountPaid = useSignal("");
  const mediaId = useSignal("");
  const notes = useSignal("");
  const saving = useSignal(false);
  const error = useSignal<string | null>(null);
  const loaded = useSignal(false);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const isOpen = track(() => open.value);
    if (!isOpen || loaded.value) return;
    try {
      const whs = await invoke<Warehouse[]>("shop_list_warehouses", {});
      warehouses.value = whs;
      warehouseId.value = whs.find(w => w.is_default)?.id ?? whs[0]?.id ?? "";
      loaded.value = true;
    } catch (e) {
      console.error("[ReceiveStock] load failed:", e);
    }
  });

  const reset = $(() => {
    lines.value = [{ item_id: "", item_name: "", qty: 1, free_qty: 0, cost: 0, batch_no: "", expiry_date: "", shelf_location: "" }];
    pickedVendor.value = null;
    refNumber.value = "";
    transactionId.value = "";
    paymentMethod.value = "cash";
    amountPaid.value = "";
    mediaId.value = "";
    notes.value = "";
    error.value = null;
  });

  const addLine = $(() => {
    lines.value = [...lines.value, { item_id: "", item_name: "", qty: 1, free_qty: 0, cost: 0, batch_no: "", expiry_date: "", shelf_location: "" }];
  });

  const removeLine = $((idx: number) => {
    lines.value = lines.value.filter((_, i) => i !== idx);
  });

  const handleSave = $(async () => {
    const validLines = lines.value.filter(l => l.item_id && l.qty > 0);
    if (!validLines.length) { error.value = "Add at least one item with a quantity."; return; }
    saving.value = true;
    error.value = null;
    try {
      await invoke("shop_receive_stock", {
        data: {
          warehouse_id: warehouseId.value || null,
          vendor_id: pickedVendor.value?.id ?? null,
          vendor_name: pickedVendor.value?.name ?? null,
          lines: validLines.map(l => ({
            item_id: l.item_id,
            item_name: l.item_name,
            qty: l.qty,
            free_qty: l.free_qty > 0 ? l.free_qty : undefined,
            cost: l.cost > 0 ? l.cost : undefined,
            batch_no: l.batch_no.trim() || undefined,
            expiry_date: l.expiry_date && l.expiry_date.trim() ? Math.floor(Date.parse(l.expiry_date + "T00:00:00Z") / 1000) : undefined,
            shelf_location: l.shelf_location?.trim() || undefined,
          })),
          ref_number: refNumber.value.trim() || null,
          transaction_id: transactionId.value.trim() || null,
          payment_method: paymentMethod.value || null,
          amount_paid: amountPaid.value ? parseFloat(amountPaid.value) : undefined,
          media_id: mediaId.value.trim() || null,
          notes: notes.value.trim() || null,
        },
      });
      open.value = false;
      reset();
      await onSaved$();
    } catch (e) {
      error.value = String(e);
    } finally {
      saving.value = false;
    }
  });

  return (
    <>
      <SlideOver open={open} title="Receive Stock / Purchase Entry" width="580px">
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          {error.value && (
            <div style={{ padding: "0.625rem 0.875rem", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "0.375rem", color: "var(--error)", fontSize: "0.8125rem" }}>
              {error.value}
            </div>
          )}

          {/* Header info */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <div>
              <label style={labelStyle}>Destination Warehouse</label>
              <select
                value={warehouseId.value}
                onChange$={(e) => { warehouseId.value = (e.target as HTMLSelectElement).value; }}
                style={{ ...inputStyle, cursor: "pointer" }}
              >
                {warehouses.value.map(w => (
                  <option key={w.id} value={w.id}>{`${w.name}${w.is_default ? " (Default)" : ""}`}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={labelStyle}>
                Vendor / Supplier
                <span style={{ fontSize: "0.7rem", color: "var(--text-secondary)", marginLeft: "0.25rem" }}>(optional)</span>
              </label>
              <button
                type="button"
                onClick$={() => { showVendorPicker.value = true; }}
                style={{
                  ...inputStyle,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  cursor: "pointer",
                  textAlign: "left",
                  color: pickedVendor.value ? "var(--text-primary)" : "var(--text-secondary)",
                  borderColor: pickedVendor.value ? "var(--accent)" : "var(--border)",
                }}
              >
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {pickedVendor.value ? pickedVendor.value.name : "Select or create vendor…"}
                </span>
                {pickedVendor.value ? (
                  <span
                    onClick$={(e) => { e.stopPropagation(); pickedVendor.value = null; }}
                    style={{ fontSize: "0.75rem", color: "var(--text-secondary)", padding: "0 0.25rem", cursor: "pointer" }}
                    title="Clear vendor"
                  >
                    ✕
                  </span>
                ) : (
                  <span style={{ fontSize: "0.75rem", color: "var(--accent)", fontWeight: "600" }}>+ Pick</span>
                )}
              </button>
            </div>
          </div>

          {/* Invoice / Reference & Payment Details */}
          <div style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.5rem", padding: "0.875rem", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <div style={{ fontSize: "0.8125rem", fontWeight: "600", color: "var(--text-primary)", display: "flex", alignItems: "center", gap: "0.375rem" }}>
              <LuFileText style="width:0.875rem;height:0.875rem;color:var(--accent);" /> Vendor Invoice & Payment Details
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: "500", display: "block", marginBottom: "0.25rem" }}>
                  Vendor Bill / Invoice #
                </label>
                <input
                  type="text"
                  placeholder="e.g. INV-2024-001"
                  value={refNumber.value}
                  onInput$={(e) => { refNumber.value = (e.target as HTMLInputElement).value; }}
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: "500", display: "block", marginBottom: "0.25rem" }}>
                  Payment Txn / Ref ID
                </label>
                <input
                  type="text"
                  placeholder="e.g. UPI/9182309182"
                  value={transactionId.value}
                  onInput$={(e) => { transactionId.value = (e.target as HTMLInputElement).value; }}
                  style={inputStyle}
                />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.4fr", gap: "0.75rem" }}>
              {/* Payment Method */}
              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: "500", display: "block", marginBottom: "0.25rem" }}>
                  Payment Method
                </label>
                <select
                  value={paymentMethod.value}
                  onChange$={(e) => { paymentMethod.value = (e.target as HTMLSelectElement).value; }}
                  style={{ ...inputStyle, cursor: "pointer" }}
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI / GPay / PhonePe</option>
                  <option value="bank_transfer">Bank Transfer / NEFT / IMPS</option>
                  <option value="card">Card (Debit / Credit Card)</option>
                  <option value="cheque">Cheque</option>
                  <option value="credit">Supplier Credit / On Account</option>
                </select>
              </div>

              {/* Amount Paid */}
              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: "500", display: "block", marginBottom: "0.25rem" }}>
                  Amount Paid
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={amountPaid.value}
                  onInput$={(e) => { amountPaid.value = (e.target as HTMLInputElement).value; }}
                  style={inputStyle}
                />
              </div>

              {/* Invoice Screenshot / Media ID */}
              <div>
                <label style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: "500", display: "block", marginBottom: "0.25rem" }}>
                  Invoice Screenshot
                </label>
                {mediaId.value ? (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.375rem", height: "2.25rem", padding: "0 0.625rem", background: "rgba(59,130,246,0.08)", border: "1px solid var(--accent)", borderRadius: "0.375rem" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", overflow: "hidden" }}>
                      <LuFileText style="width:0.875rem;height:0.875rem;color:var(--accent);flex-shrink:0;" />
                      <span style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-primary)", fontFamily: "monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {mediaId.value}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick$={() => { mediaId.value = ""; }}
                      style={{ background: "transparent", border: "none", color: "var(--text-secondary)", cursor: "pointer", fontSize: "0.875rem", padding: "0 0.25rem", lineHeight: 1 }}
                      title="Remove attachment"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <div style={{ display: "flex", gap: "0.375rem" }}>
                    <button
                      type="button"
                      onClick$={() => { showMediaPicker.value = true; }}
                      style={{ flex: 1, height: "2.25rem", padding: "0 0.4rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.375rem", color: "var(--text-primary)", fontSize: "0.75rem", fontWeight: "500", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.25rem" }}
                    >
                      <LuImage style="width:0.875rem;height:0.875rem;" /> Browse
                    </button>
                    <button
                      type="button"
                      onClick$={() => { showMediaModal.value = true; }}
                      style={{ flex: 1, height: "2.25rem", padding: "0 0.4rem", background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.25)", borderRadius: "0.375rem", color: "#3b82f6", fontSize: "0.75rem", fontWeight: "600", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.25rem" }}
                    >
                      <LuUpload style="width:0.875rem;height:0.875rem;" /> Upload
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Line items */}
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.625rem" }}>
              <label style={{ ...labelStyle, marginBottom: 0 }}>Items Received (Category: cat_6)</label>
              <button type="button" onClick$={addLine}
                style={{ display: "flex", alignItems: "center", gap: "0.25rem", background: "transparent", border: "none", color: "var(--accent)", fontSize: "0.8125rem", cursor: "pointer", fontWeight: "500" }}>
                <LuPlus style="width:0.875rem;height:0.875rem;" /> Add row
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {lines.value.map((line, idx) => (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.5rem",
                    padding: "0.75rem",
                    background: "var(--surface-2)",
                    border: "1px solid var(--border)",
                    borderRadius: "0.5rem",
                  }}
                >
                  {/* Row 1: Item Picker Button, Qty, Free, Cost, Remove */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 4.5rem 4.5rem 5.5rem 1.75rem", gap: "0.5rem", alignItems: "center" }}>
                    <div>
                      <span style={{ fontSize: "0.7rem", color: "var(--text-secondary)", fontWeight: "500", display: "block", marginBottom: "0.2rem" }}>Item (cat_6)</span>
                      <button
                        type="button"
                        onClick$={() => {
                          activePickerLineIndex.value = idx;
                          showItemPicker.value = true;
                        }}
                        style={{
                          ...inputStyle,
                          height: "2.125rem",
                          fontSize: "0.8125rem",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          cursor: "pointer",
                          textAlign: "left",
                          borderColor: line.item_id ? "var(--accent)" : "var(--border)",
                          background: line.item_id ? "var(--surface-3)" : "var(--field-fill)",
                          color: line.item_id ? "var(--text-primary)" : "var(--text-secondary)",
                          padding: "0 0.5rem",
                        }}
                      >
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {line.item_name || "— Pick Item —"}
                        </span>
                        <span style={{ fontSize: "0.7rem", color: "var(--accent)", fontWeight: "600", flexShrink: 0, marginLeft: "0.25rem" }}>
                          {line.item_id ? "Change" : "🔍 Pick"}
                        </span>
                      </button>
                    </div>

                    <div>
                      <span style={{ fontSize: "0.7rem", color: "var(--text-secondary)", fontWeight: "500", display: "block", marginBottom: "0.2rem" }}>Qty</span>
                      <input type="number" min="0.01" step="0.01" value={String(line.qty)}
                        onInput$={(e) => {
                          const v = parseFloat((e.target as HTMLInputElement).value) || 0;
                          lines.value = lines.value.map((l, i) => i === idx ? { ...l, qty: v } : l);
                        }}
                        style={{ ...inputStyle, height: "2.125rem", fontSize: "0.8125rem" }} />
                    </div>

                    <div>
                      <span style={{ fontSize: "0.7rem", color: "var(--text-secondary)", fontWeight: "500", display: "block", marginBottom: "0.2rem" }}>Free</span>
                      <input type="number" min="0" step="0.01" value={String(line.free_qty)}
                        placeholder="0"
                        onInput$={(e) => {
                          const v = parseFloat((e.target as HTMLInputElement).value) || 0;
                          lines.value = lines.value.map((l, i) => i === idx ? { ...l, free_qty: v } : l);
                        }}
                        style={{ ...inputStyle, height: "2.125rem", fontSize: "0.8125rem" }} />
                    </div>

                    <div>
                      <span style={{ fontSize: "0.7rem", color: "var(--text-secondary)", fontWeight: "500", display: "block", marginBottom: "0.2rem" }}>Cost/unit</span>
                      <input type="number" min="0" step="0.01" value={String(line.cost)}
                        onInput$={(e) => {
                          const v = parseFloat((e.target as HTMLInputElement).value) || 0;
                          lines.value = lines.value.map((l, i) => i === idx ? { ...l, cost: v } : l);
                        }}
                        style={{ ...inputStyle, height: "2.125rem", fontSize: "0.8125rem" }} />
                    </div>

                    <div style={{ display: "flex", alignItems: "flex-end", height: "100%", paddingBottom: "0.25rem" }}>
                      {lines.value.length > 1 ? (
                        <button type="button" onClick$={$(() => removeLine(idx))}
                          style={{ background: "transparent", border: "none", color: "var(--text-secondary)", cursor: "pointer", display: "flex", alignItems: "center", padding: "0.25rem" }}>
                          <LuTrash2 style="width:0.875rem;height:0.875rem;" />
                        </button>
                      ) : <span />}
                    </div>
                  </div>

                  {/* Row 2: Batch No, Expiry Date & Shelf Location sub-fields */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.625rem", background: "var(--surface-3)", padding: "0.5rem 0.625rem", borderRadius: "0.375rem", border: "1px solid var(--border)" }}>
                    <div>
                      <label style={{ fontSize: "0.7rem", fontWeight: "500", color: "var(--text-secondary)", marginBottom: "0.2rem", display: "block" }}>
                        Batch No <span style={{ fontSize: "0.65rem", fontWeight: "400" }}>(optional)</span>
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. B104"
                        value={line.batch_no || ""}
                        onInput$={(e) => {
                          const v = (e.target as HTMLInputElement).value;
                          lines.value = lines.value.map((l, i) => i === idx ? { ...l, batch_no: v } : l);
                        }}
                        style={{ ...inputStyle, height: "2rem", fontSize: "0.8125rem", fontFamily: "monospace" }}
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: "0.7rem", fontWeight: "500", color: "var(--text-secondary)", marginBottom: "0.2rem", display: "block" }}>
                        Expiry Date <span style={{ fontSize: "0.65rem", fontWeight: "400" }}>(optional)</span>
                      </label>
                      <input
                        type={line.expiry_date ? "date" : "text"}
                        placeholder="Pick expiry date…"
                        value={line.expiry_date || ""}
                        onFocus$={(e) => { (e.target as HTMLInputElement).type = "date"; }}
                        onBlur$={(e) => { if (!(e.target as HTMLInputElement).value) { (e.target as HTMLInputElement).type = "text"; } }}
                        onInput$={(e) => {
                          const v = (e.target as HTMLInputElement).value;
                          lines.value = lines.value.map((l, i) => i === idx ? { ...l, expiry_date: v } : l);
                        }}
                        style={{ ...inputStyle, height: "2rem", fontSize: "0.8125rem", cursor: "pointer" }}
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: "0.7rem", fontWeight: "500", color: "var(--text-secondary)", marginBottom: "0.2rem", display: "block" }}>
                        Shelf Location <span style={{ fontSize: "0.65rem", fontWeight: "400" }}>(optional)</span>
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Rack 4, Shelf B"
                        value={line.shelf_location || ""}
                        onInput$={(e) => {
                          const v = (e.target as HTMLInputElement).value;
                          lines.value = lines.value.map((l, i) => i === idx ? { ...l, shelf_location: v } : l);
                        }}
                        style={{ ...inputStyle, height: "2rem", fontSize: "0.8125rem" }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label style={labelStyle}>Notes</label>
            <textarea value={notes.value}
              onInput$={(e) => { notes.value = (e.target as HTMLTextAreaElement).value; }}
              placeholder="PO number, receiving notes, invoice instructions…"
              style={{ ...inputStyle, height: "3.5rem", paddingTop: "0.5rem", resize: "vertical" as const }} />
          </div>

          {/* Footer */}
          <div style={{ position: "sticky", bottom: "-1.5rem", margin: "0 -1.5rem -1.5rem", padding: "1rem 1.5rem", background: "var(--surface-2)", borderTop: "1px solid var(--border)" }}>
            <button type="button" disabled={saving.value} onClick$={handleSave}
              style={{ width: "100%", height: "2.5rem", background: saving.value ? "var(--muted)" : "var(--button-primary-bg)", color: saving.value ? "var(--text-secondary)" : "var(--button-primary-text)", border: "none", borderRadius: "0.375rem", fontSize: "0.9375rem", fontWeight: "600", cursor: saving.value ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem" }}>
              {saving.value ? <><LuLoader style="width:1rem;height:1rem;" /> Saving…</> : "Save Receipt"}
            </button>
          </div>
        </div>
      </SlideOver>

      {/* Rendered after SlideOver to stack ON TOP (above) of the panel */}
      <ShopProductPickerModal
        open={showItemPicker}
        title="Select Item to Receive"
        subtitle="Choose product for stock receiving (Category: cat_6)."
        systemCategoryId="cat_6"
        selectedParentId={activePickerLineIndex.value !== null ? lines.value[activePickerLineIndex.value]?.item_id : undefined}
        onSelect$={$((item) => {
          if (activePickerLineIndex.value !== null) {
            const idx = activePickerLineIndex.value;
            lines.value = lines.value.map((l, i) =>
              i === idx
                ? {
                    ...l,
                    item_id: item?.id ?? "",
                    item_name: item?.name ?? "",
                    cost: item?.cost_price ?? l.cost ?? 0,
                  }
                : l
            );
          }
        })}
      />

      <VendorLookupSlideOver
        open={showVendorPicker}
        onPicked$={$((vendor: VendorBasic) => {
          pickedVendor.value = vendor;
        })}
      />

      <MediaPickerModal
        open={showMediaPicker}
        filterType="all"
        onSelected$={$((media) => {
          mediaId.value = media.id;
          showMediaPicker.value = false;
        })}
      />

      <MediaModal
        open={showMediaModal}
        onUploaded$={$((media) => {
          mediaId.value = media.id;
          showMediaModal.value = false;
        })}
      />
    </>
  );
});
