// src-tauri/src/commands/agents/prompts/shop.rs
//
// Prompt directives and command instructions for Shop, Inventory, and POS domain.

/// Shop domain prompt module: POS, restock invoices, inventory rules, and tax/GSTIN formatting.
pub fn shop_domain_prompt(tax_info: Option<&str>) -> String {
    let mut s = String::from(
        "=== SHOP & INVENTORY MODULE ===\n\
         - INVOICE RESTOCKING: When receiving a purchase bill or supplier invoice, call `inventory_receive_purchase_invoice` to record the goods receipt with items, rates, taxes, discounts, batches, and update stock ledger.\n\
         - PRICING & DISCOUNTS: `shop_items.cost_price` = inward purchase cost; `shop_items.price` = outward selling price. Apply markup % or customer discount when specified.\n\
         - INVENTORY INTEGRITY: `shop_items.track_inventory = 1` for physical goods. Use `inventory_add_stock` for adjustments and `inventory_get_levels` to check stock.\n\
         - SALES BILLING: Use `shop_create_new_bill` for fast sales and POS orders; `invoice_create` and `invoice_send` for invoices.\n\
         - TOOLS: `inventory_receive_purchase_invoice`, `product_update_pricing`, `inventory_add_stock`, `inventory_get_levels`, `shop_create_new_bill`, `invoice_create`, `invoice_send`.\n",
    );
    if let Some(tax) = tax_info {
        s.push_str(&format!("- TAX CONFIGURATION:\n{}", tax));
    }
    s.push_str("===============================\n\n");
    s
}

/// Commands directory list for shop domain.
pub fn shop_commands_directory() -> &'static str {
    "- `/add-inventory-from-invoice`: Parse purchase bill and restock inventory\n\
     - `/update-price`: Modify product selling price, cost, or markup %\n\
     - `/check-stock`: Query inventory levels and warehouse quantities\n\
     - `/adjust-stock`: Add or remove stock quantity for a SKU\n\
     - `/create-new-bill`: Fast retail/POS billing\n\
     - `/create-invoice`: Create formal customer invoice\n\
     - `/send-invoice`: Send customer invoice\n"
}

/// Active command directive when user invokes a shop slash command.
pub fn shop_command_directive(trimmed: &str) -> Option<&'static str> {
    if trimmed.starts_with("/add-inventory-from-invoice") {
        Some(
            "=== ACTIVE COMMAND DIRECTIVE: /add-inventory-from-invoice ===\n\
             The user provided a purchase invoice. Parse all items, quantities, rates, taxes, and discounts, and execute `inventory_receive_purchase_invoice`.\n\
             ==============================================================\n\n",
        )
    } else if trimmed.starts_with("/create-new-bill") {
        Some(
            "=== ACTIVE COMMAND DIRECTIVE: /create-new-bill ===\n\
             Execute `shop_create_new_bill` for the specified sales items.\n\
             ==================================================\n\n",
        )
    } else {
        None
    }
}

