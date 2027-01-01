// src-tauri/src/commands/agents/tools/shop.rs
// Shop Domain Tools: Inventory (Purchases, Restocks, Levels) and Billing (Invoices).

use super::helpers::{
    create_catalog_item_with_params, get_or_create_default_warehouse, get_stock_balance,
    match_catalog_item, parse_date_to_timestamp, record_vendor_item_alias,
    resolve_or_create_item_with_params, resolve_or_create_vendor, run_idempotent_write,
    ItemCreationParams, ItemMatchOutcome, MatchedItem,
};
use super::ToolCtx;
use crate::db::turso::{TursoConn, TursoParam};
use crate::turso_params;
use serde_json::{json, Value};
use uuid::Uuid;

/// Process a vendor purchase invoice: creates a goods_receipt document,
/// writes document lines, updates item cost prices, and appends rows to shop_stock_ledger with movement_type = 'purchase'.
pub async fn get_or_create_tax_rate(
    conn: &TursoConn,
    profile_id: &str,
    tax_pct: f64,
    tax_label: &str,
) -> (Option<String>, f64) {
    if tax_pct <= 0.0 && tax_label.is_empty() {
        return (None, 0.0);
    }
    // Query existing tax rates
    if let Ok(mut rows) = conn
        .query(
            "SELECT id, name, rate_pct FROM fin_tax_rates WHERE profile_id = ?1 AND is_active = 1",
            turso_params![profile_id],
        )
        .await
    {
        while let Ok(Some(row)) = rows.next().await {
            let id: String = row.get(0).unwrap_or_default();
            let name: String = row.get(1).unwrap_or_default();
            let rate: f64 = row.get(2).unwrap_or(0.0);
            if (!tax_label.is_empty() && (id == tax_label || name.eq_ignore_ascii_case(tax_label)))
                || (tax_pct > 0.0 && (rate - tax_pct).abs() < 0.01)
            {
                return (Some(id), rate);
            }
        }
    }

    // Auto-create tax rate if not present
    let tr_id = format!("tr_{}", &Uuid::new_v4().to_string().replace('-', "")[..8]);
    let name = if !tax_label.is_empty() {
        tax_label.to_string()
    } else {
        format!("GST {}%", tax_pct)
    };
    let half_tax = (tax_pct / 2.0 * 100.0).round() / 100.0;
    let components = json!({ "cgst": half_tax, "sgst": half_tax, "igst": tax_pct }).to_string();
    let _ = conn
        .execute(
            "INSERT INTO fin_tax_rates (id, profile_id, name, rate_pct, components, is_active, created_at) \
             VALUES (?1, ?2, ?3, ?4, ?5, 1, strftime('%s','now'))",
            turso_params![tr_id.clone(), profile_id, name, tax_pct, components],
        )
        .await;

    (Some(tr_id), tax_pct)
}

pub async fn inventory_receive_purchase_invoice(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    run_idempotent_write(ctx, "inventory_receive_purchase_invoice", &args, || {
        inventory_receive_purchase_invoice_impl(args.clone(), ctx)
    })
    .await
}

async fn inventory_receive_purchase_invoice_impl(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let vendor_name = args
        .get("vendor_name")
        .and_then(Value::as_str)
        .ok_or("Missing required field: vendor_name")?;
    let raw_lines = args
        .get("line_items")
        .and_then(Value::as_array)
        .ok_or("Missing required field: line_items")?;
    let invoice_number = args.get("invoice_number").and_then(Value::as_str);
    let invoice_date_str = args.get("invoice_date").and_then(Value::as_str);
    let location = args.get("location").and_then(Value::as_str);
    let media_id = args
        .get("media_id")
        .and_then(Value::as_str)
        .map(|s| s.to_string())
        .or_else(|| ctx.media_attachment_id.clone());
    // PO Desk Phase 4: when PO Desk is enabled, queue invoice into shop_intake for human review
    // instead of silently auto-creating items/vendors or mutating stock directly.
    if crate::commands::shop::doc_core::get_po_desk_flags_inner(ctx.user_db, &ctx.profile_id)
        .await
        .enabled
    {
        let mut lines = Vec::with_capacity(raw_lines.len());
        let mut subtotal = 0.0_f64;
        let mut tax_total = 0.0_f64;
        for (idx, lv) in raw_lines.iter().enumerate() {
            let desc = lv.get("name").or_else(|| lv.get("item")).or_else(|| lv.get("item_name"))
                .and_then(Value::as_str).unwrap_or("Item").to_string();
            let qty = lv.get("quantity").or_else(|| lv.get("qty")).and_then(Value::as_f64).unwrap_or(1.0);
            let rate = lv.get("rate").or_else(|| lv.get("unit_price")).and_then(Value::as_f64).unwrap_or(0.0);
            let disc = lv.get("discount").or_else(|| lv.get("discount_pct")).and_then(Value::as_f64).unwrap_or(0.0);
            let tax = lv.get("tax").or_else(|| lv.get("tax_rate_pct")).and_then(Value::as_f64).unwrap_or(0.0);
            let txb = qty * rate * (1.0 - disc / 100.0);
            let tx = txb * tax / 100.0;
            subtotal += txb;
            tax_total += tx;
            lines.push(crate::commands::shop::intake::extract::ExtractedLine {
                line_no: idx + 1,
                kind: "item".to_string(),
                description: desc,
                party_sku: lv.get("sku").and_then(Value::as_str).map(|s| s.to_string()),
                qty,
                uom: None,
                unit_price: rate,
                discount_pct: disc,
                tax_rate_pct: tax,
                line_total: txb + tx,
                page: 1,
                bbox: None,
                confidence: 0.85,
            });
        }
        let doc = crate::commands::shop::intake::extract::ExtractedDoc {
            kind: "vendor_invoice".to_string(),
            party: crate::commands::shop::intake::extract::ExtractedParty {
                name: vendor_name.to_string(),
                ..Default::default()
            },
            doc_number: invoice_number.map(|s| s.to_string()),
            doc_date: invoice_date_str.map(|s| s.to_string()),
            due_date: None,
            customer_po_number: None,
            currency: "INR".to_string(),
            lines,
            subtotal,
            tax_amount: tax_total,
            grand_total: subtotal + tax_total,
            warnings: vec![],
        };
        let (_, res) = crate::commands::shop::intake::create_intake_from_extracted(
            ctx.user_db,
            &ctx.profile_id,
            "vendor_invoice",
            "agent",
            media_id.as_deref(),
            Some(&ctx.agent_user_id),
            &doc,
        )
        .await?;
        return Ok(res);
    }

    let payment_status = args
        .get("payment_status")
        .and_then(Value::as_str)
        .unwrap_or("confirmed");
    let payment_method = args
        .get("payment_method")
        .and_then(Value::as_str)
        .unwrap_or("bank_transfer");
    let payment_terms = args.get("payment_terms").and_then(Value::as_str);
    let notes_arg = args.get("notes").and_then(Value::as_str);
    let agent_notes_arg = args.get("agent_notes").and_then(Value::as_str);

    if raw_lines.is_empty() {
        return Err("inventory_receive_purchase_invoice requires at least one line item".into());
    }

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;

    // 1. Resolve or auto-create vendor in shop_vendors
    let (vendor_id, clean_vendor_name) = resolve_or_create_vendor(conn, profile_id, vendor_name, payment_terms).await?;

    // 2. Resolve warehouse
    let (warehouse_id, warehouse_name) = if let Some(loc_name) = location {
        let mut wh_rows = conn
            .query(
                "SELECT id, name FROM shop_warehouses WHERE profile_id = ?1 AND (id = ?2 OR name LIKE ?3) LIMIT 1",
                turso_params![profile_id, loc_name, format!("%{}%", loc_name)],
            )
            .await
            .map_err(|e| e.to_string())?;

        if let Some(row) = wh_rows.next().await.map_err(|e| e.to_string())? {
            (
                row.get::<String>(0).map_err(|e| e.to_string())?,
                row.get::<String>(1).unwrap_or_else(|_| "Warehouse".to_string()),
            )
        } else {
            let wh_id = get_or_create_default_warehouse(conn, profile_id).await?;
            (wh_id, "Main Warehouse".to_string())
        }
    } else {
        let wh_id = get_or_create_default_warehouse(conn, profile_id).await?;
        (wh_id, "Main Warehouse".to_string())
    };

    // 3. Duplicate vendor invoice check + atomic GR sequence number
    crate::commands::shop::doc_core::check_duplicate_vendor_invoice(
        conn,
        profile_id,
        Some(&vendor_id),
        invoice_number,
        None,
    )
    .await?;
    let doc_number =
        crate::commands::shop::doc_core::next_doc_number(conn, profile_id, "goods_receipt").await?;
    let doc_id = format!("doc_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    let vendor_bill_date = parse_date_to_timestamp(invoice_date_str);

    let default_markup_pct = args
        .get("default_markup_pct")
        .and_then(Value::as_f64)
        .or_else(|| args.get("markup_pct").and_then(Value::as_f64))
        .or_else(|| args.get("markup").and_then(Value::as_f64));

    let root_confirm_create_new = args
        .get("confirm_create_new")
        .and_then(Value::as_bool)
        .unwrap_or(false);

    // Pre-flight duplicate & candidate check across ALL lines BEFORE writing stock/ledger rows.
    enum PreResolvedItem {
        Reuse(MatchedItem),
        CreateNew,
    }
    let mut pre_resolved: Vec<PreResolvedItem> = Vec::with_capacity(raw_lines.len());
    let mut confirmation_prompts: Vec<String> = Vec::new();

    for (idx, line_val) in raw_lines.iter().enumerate() {
        let item_ref = line_val
            .get("item")
            .and_then(Value::as_str)
            .or_else(|| line_val.get("sku").and_then(Value::as_str))
            .or_else(|| line_val.get("name").and_then(Value::as_str))
            .or_else(|| line_val.get("item_name").and_then(Value::as_str))
            .ok_or_else(|| format!("Line {}: missing item identifier/name/sku", idx + 1))?;

        let explicit_sku = line_val
            .get("sku")
            .and_then(Value::as_str)
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());

        let barcode_val = line_val
            .get("barcode")
            .and_then(Value::as_str)
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());

        let line_confirm_new = line_val
            .get("confirm_create_new")
            .and_then(Value::as_bool)
            .unwrap_or(root_confirm_create_new);

        match match_catalog_item(
            conn,
            profile_id,
            item_ref,
            explicit_sku.as_deref(),
            barcode_val.as_deref(),
            Some(&vendor_id),
            false,
        )
        .await?
        {
            ItemMatchOutcome::Exact(m) => {
                pre_resolved.push(PreResolvedItem::Reuse(m));
            }
            ItemMatchOutcome::Ambiguous(candidates) => {
                if line_confirm_new {
                    pre_resolved.push(PreResolvedItem::CreateNew);
                } else {
                    let cand_desc: Vec<String> = candidates
                        .iter()
                        .map(|c| format!("'{}' (SKU: {}, price: ₹{:.2})", c.name, c.sku, c.price))
                        .collect();
                    confirmation_prompts.push(format!(
                        "Line {} ('{}') matches existing catalog item(s): {}",
                        idx + 1,
                        item_ref.trim(),
                        cand_desc.join(", ")
                    ));
                    pre_resolved.push(PreResolvedItem::CreateNew);
                }
            }
            ItemMatchOutcome::NotFound => {
                pre_resolved.push(PreResolvedItem::CreateNew);
            }
        }
    }

    if !confirmation_prompts.is_empty() {
        return Err(format!(
            "NEEDS_PRODUCT_CONFIRMATION: Possible duplicate product(s) found before saving this purchase invoice:\n{}\n\
             Ask the user whether each item should link to one of the existing SKU/names above (re-run using that exact SKU or item name) \
             OR if it is genuinely a new product (re-run with confirm_create_new: true).",
            confirmation_prompts.join("\n")
        ));
    }

    // 4. Process line items and ledger
    struct ReceivedItem {
        item_id: String,
        item_name: String,
        sku: String,
        qty: f64,
        unit_cost: f64,
        selling_price: Option<f64>,
        mrp: f64,
        line_total: f64,
        new_balance: f64,
    }

    let mut received_items = Vec::new();
    let mut subtotal = 0.0_f64;

    for (idx, line_val) in raw_lines.iter().enumerate() {
        let item_ref = line_val
            .get("item")
            .and_then(Value::as_str)
            .or_else(|| line_val.get("sku").and_then(Value::as_str))
            .or_else(|| line_val.get("name").and_then(Value::as_str))
            .or_else(|| line_val.get("item_name").and_then(Value::as_str))
            .ok_or_else(|| format!("Line {}: missing item identifier/name/sku", idx + 1))?;

        let qty = line_val
            .get("quantity")
            .and_then(Value::as_f64)
            .or_else(|| line_val.get("quantity").and_then(Value::as_i64).map(|q| q as f64))
            .or_else(|| line_val.get("qty").and_then(Value::as_f64))
            .or_else(|| line_val.get("qty").and_then(Value::as_i64).map(|q| q as f64))
            .unwrap_or(1.0);

        let free_qty = line_val
            .get("free_qty")
            .and_then(Value::as_f64)
            .or_else(|| line_val.get("free_qty").and_then(Value::as_i64).map(|q| q as f64))
            .unwrap_or(0.0);

        let rate = line_val
            .get("rate")
            .and_then(Value::as_f64)
            .or_else(|| line_val.get("rate").and_then(Value::as_i64).map(|r| r as f64))
            .unwrap_or(0.0);

        let disc1 = line_val
            .get("discount")
            .and_then(Value::as_f64)
            .or_else(|| line_val.get("discount").and_then(Value::as_i64).map(|d| d as f64))
            .or_else(|| line_val.get("discount_pct").and_then(Value::as_f64))
            .unwrap_or(0.0);

        let disc2 = line_val
            .get("discount2")
            .and_then(Value::as_f64)
            .or_else(|| line_val.get("discount2").and_then(Value::as_i64).map(|d| d as f64))
            .unwrap_or(0.0);

        let tax = line_val
            .get("tax")
            .and_then(Value::as_f64)
            .or_else(|| line_val.get("tax").and_then(Value::as_i64).map(|t| t as f64))
            .or_else(|| line_val.get("tax_rate_pct").and_then(Value::as_f64))
            .unwrap_or(0.0);

        let tax_code = line_val
            .get("tax_code")
            .and_then(Value::as_str)
            .unwrap_or("");

        let mrp = line_val
            .get("mrp")
            .and_then(Value::as_f64)
            .or_else(|| line_val.get("mrp").and_then(Value::as_i64).map(|m| m as f64))
            .unwrap_or(0.0);

        let pack_size = line_val
            .get("pack_size")
            .and_then(Value::as_str)
            .map(|s| s.to_string());

        let conversion_factor = line_val
            .get("conversion_factor")
            .and_then(Value::as_f64)
            .unwrap_or(1.0);

        let explicit_selling_price = line_val
            .get("selling_price")
            .and_then(Value::as_f64)
            .or_else(|| line_val.get("price").and_then(Value::as_f64))
            .or_else(|| line_val.get("retail_price").and_then(Value::as_f64));

        let line_markup_pct = line_val
            .get("markup_pct")
            .and_then(Value::as_f64)
            .or_else(|| line_val.get("markup").and_then(Value::as_f64))
            .or(default_markup_pct);

        let explicit_sku = line_val
            .get("sku")
            .and_then(Value::as_str)
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());

        let hsn_code = line_val
            .get("hsn_sac_code")
            .and_then(Value::as_str)
            .or_else(|| line_val.get("hsn").and_then(Value::as_str))
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());

        let barcode_val = line_val
            .get("barcode")
            .and_then(Value::as_str)
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());

        // Compute net unit cost using rate/disc1/disc2/tax formula if rate provided
        let calc_net_cost = if rate > 0.0 {
            let d1 = (rate * disc1) / 100.0;
            let after_d1 = (rate - d1).max(0.0);
            let d2 = (after_d1 * disc2) / 100.0;
            let taxable = (after_d1 - d2).max(0.0);
            let tax_amt = (taxable * tax) / 100.0;
            ((taxable + tax_amt) * 100.0).round() / 100.0
        } else {
            0.0
        };

        let unit_cost = if calc_net_cost > 0.0 {
            calc_net_cost
        } else {
            line_val
                .get("unit_cost")
                .and_then(Value::as_f64)
                .or_else(|| line_val.get("unit_cost").and_then(Value::as_i64).map(|p| p as f64))
                .or_else(|| line_val.get("unit_price").and_then(Value::as_f64))
                .or_else(|| line_val.get("unit_price").and_then(Value::as_i64).map(|p| p as f64))
                .or_else(|| line_val.get("cost").and_then(Value::as_f64))
                .or_else(|| line_val.get("cost").and_then(Value::as_i64).map(|p| p as f64))
                .unwrap_or(0.0)
        };

        let mut scheme_on = line_val
            .get("scheme_on")
            .and_then(Value::as_f64)
            .or_else(|| line_val.get("scheme_on").and_then(Value::as_i64).map(|s| s as f64))
            .unwrap_or(0.0);

        let mut scheme_free = line_val
            .get("scheme_free")
            .and_then(Value::as_f64)
            .or_else(|| line_val.get("scheme_free").and_then(Value::as_i64).map(|s| s as f64))
            .unwrap_or(0.0);

        // Normalize / reduce deal slab scheme ratio
        if (scheme_on == 0.0 || scheme_free == 0.0 || (scheme_on == qty && scheme_free == free_qty)) && free_qty > 0.0 && qty > 0.0 {
            fn gcd(mut a: u64, mut b: u64) -> u64 {
                while b != 0 {
                    let temp = b;
                    b = a % b;
                    a = temp;
                }
                a
            }
            let q_int = qty.round() as u64;
            let f_int = free_qty.round() as u64;
            if q_int > 0 && f_int > 0 && (qty - q_int as f64).abs() < 1e-4 && (free_qty - f_int as f64).abs() < 1e-4 {
                let g = gcd(q_int, f_int);
                scheme_on = (q_int / g) as f64;
                scheme_free = (f_int / g) as f64;
            } else {
                scheme_on = qty;
                scheme_free = free_qty;
            }
        }

        let total_units = qty + free_qty;
        let landing_cost = if total_units > 0.0 {
            (qty * unit_cost) / total_units
        } else {
            unit_cost
        };

        let target_selling_price = if let Some(sp) = explicit_selling_price.filter(|&p| p > 0.0) {
            Some(sp)
        } else if let Some(m_pct) = line_markup_pct.filter(|&m| m > 0.0) {
            let base_c = if landing_cost > 0.0 { landing_cost } else { unit_cost };
            if base_c > 0.0 {
                Some(((base_c * (1.0 + m_pct / 100.0)) * 100.0).round() / 100.0)
            } else {
                None
            }
        } else {
            None
        };

        // Resolve or create tax rate ID from fin_tax_rates
        let (tax_rate_id_opt, matched_tax_rate_pct) = get_or_create_tax_rate(conn, profile_id, tax, tax_code).await;
        let final_tax_code = tax_rate_id_opt.clone().unwrap_or_else(|| tax_code.to_string());

        let d1_amt = if rate > 0.0 { (rate * disc1) / 100.0 } else { 0.0 };
        let after_d1 = (rate - d1_amt).max(0.0);
        let d2_amt = if after_d1 > 0.0 { (after_d1 * disc2) / 100.0 } else { 0.0 };
        let taxable_unit = (after_d1 - d2_amt).max(0.0);
        let taxable_amt = taxable_unit * qty;
        let tax_amt = (taxable_amt * matched_tax_rate_pct) / 100.0;

        let clean_num = |val: f64| -> Value {
            if (val.fract()).abs() < 1e-6 {
                json!(val as i64)
            } else {
                json!((val * 100.0).round() / 100.0)
            }
        };

        let pricing_snapshot = json!({
            "rate": clean_num(if rate > 0.0 { rate } else { unit_cost }),
            "discount": clean_num(disc1),
            "discount2": clean_num(disc2),
            "tax": clean_num(matched_tax_rate_pct),
            "tax_code": final_tax_code
        })
        .to_string();

        let line_total = qty * unit_cost;
        subtotal += line_total;

        let line_notes = line_val.get("notes").and_then(Value::as_str).map(|s| s.to_string());
        let line_agent_notes = line_val.get("agent_notes").and_then(Value::as_str).map(|s| s.to_string());

        let explicit_category_id = line_val
            .get("category_id")
            .or_else(|| line_val.get("category"))
            .and_then(Value::as_str)
            .map(|s| s.to_string());

        let explicit_shop_category_id = line_val
            .get("shop_category_id")
            .and_then(Value::as_str)
            .map(|s| s.to_string());

        let explicit_collection_id = line_val
            .get("collection_id")
            .or_else(|| line_val.get("collection"))
            .and_then(Value::as_str)
            .map(|s| s.to_string());

        let explicit_unit_id = line_val
            .get("unit_id")
            .or_else(|| line_val.get("unit"))
            .and_then(Value::as_str)
            .map(|s| s.to_string());

        // Resolve or auto-create item with full schema and 10-char alphanumeric SKU
        let item_params = ItemCreationParams {
            user_id: Some(ctx.agent_user_id.clone()),
            explicit_sku: explicit_sku.clone(),
            cost_price: if landing_cost > 0.0 { landing_cost } else { unit_cost },
            selling_price: target_selling_price,
            markup_pct: line_markup_pct,
            mrp: if mrp > 0.0 { Some(mrp) } else { None },
            compare_price: None,
            tax_rate_id: tax_rate_id_opt.clone(),
            barcode: barcode_val.clone(),
            hsn_sac_code: hsn_code.clone(),
            pack_size: pack_size.clone(),
            conversion_factor: if conversion_factor > 0.0 { Some(conversion_factor) } else { None },
            scheme_on: if scheme_on > 0.0 { Some(scheme_on) } else { None },
            scheme_free: if scheme_free > 0.0 { Some(scheme_free) } else { None },
            category_id: explicit_category_id,
            shop_category_id: explicit_shop_category_id,
            collection_id: explicit_collection_id,
            unit_id: explicit_unit_id,
            notes: line_notes.clone(),
            agent_notes: line_agent_notes.clone(),
        };

        let (item_id, item_name, sku_str) = match &pre_resolved[idx] {
            PreResolvedItem::Reuse(m) => (m.id.clone(), m.name.clone(), m.sku.clone()),
            PreResolvedItem::CreateNew => {
                create_catalog_item_with_params(conn, profile_id, item_ref, item_params).await?
            }
        };

        // Remember vendor bill label -> canonical item_id mapping for future restocks
        record_vendor_item_alias(
            conn,
            profile_id,
            &vendor_id,
            &item_id,
            item_ref,
            if landing_cost > 0.0 { landing_cost } else { unit_cost },
        )
        .await;

        // Compute current balance
        let current_bal = get_stock_balance(conn, profile_id, &item_id, &warehouse_id).await?;
        let new_balance = current_bal + total_units;
        let ledger_id = format!("sl_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
        let doc_line_id = format!("docl_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);

        let ledger_note = if let Some(inv) = invoice_number {
            format!("Purchase from {} (Inv: #{})", clean_vendor_name, inv)
        } else {
            format!("Purchase from {}", clean_vendor_name)
        };

        // Insert batch record if batch_no is provided
        let batch_no_opt = line_val
            .get("batch_no")
            .and_then(Value::as_str)
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());

        let mut batch_id_opt: Option<String> = None;
        if let Some(ref bno) = batch_no_opt {
            let batch_id = format!("batch_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
            let exp_ts = line_val
                .get("expiry_date")
                .and_then(Value::as_str)
                .map(|d| parse_date_to_timestamp(Some(d)));

            let _ = conn
                .execute(
                    "INSERT INTO shop_item_batches \
                     (id, profile_id, item_id, batch_no, expiry_date, qty_received, qty_remaining, \
                      purchase_price, mrp, landing_cost, pack_size, conversion_factor, warehouse_id, is_active) \
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, 1)",
                    turso_params![
                        batch_id.clone(),
                        profile_id,
                        item_id.clone(),
                        bno.clone(),
                        exp_ts.unwrap_or(0),
                        total_units,
                        total_units,
                        unit_cost,
                        mrp,
                        landing_cost,
                        pack_size.clone().unwrap_or_default(),
                        conversion_factor,
                        warehouse_id.clone()
                    ],
                )
                .await;
            batch_id_opt = Some(batch_id);
        }

        // Insert into shop_stock_ledger with movement_type = 'purchase'
        conn.execute(
            "INSERT INTO shop_stock_ledger \
             (id, profile_id, item_id, warehouse_id, movement_type, qty_in, qty_out, balance_after, unit_cost, document_id, notes) \
             VALUES (?1, ?2, ?3, ?4, 'purchase', ?5, 0.0, ?6, ?7, ?8, ?9)",
            turso_params![
                ledger_id,
                profile_id,
                item_id.clone(),
                warehouse_id.clone(),
                total_units,
                new_balance,
                landing_cost,
                doc_id.clone(),
                ledger_note
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

        // Insert into shop_document_lines
        conn.execute(
            "INSERT INTO shop_document_lines \
             (id, profile_id, document_id, item_id, description, batch_id, qty, free_qty, scheme_on, scheme_free, \
              unit_cost, unit_price, landing_cost, mrp, pack_size, conversion_factor, \
              discount_pct, discount_amt, taxable_amt, tax_rate_id, tax_rate_pct, tax_amount, \
              line_total, pricing_snapshot, sort_order) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22, ?23, ?24, ?25)",
            turso_params![
                doc_line_id,
                profile_id,
                doc_id.clone(),
                item_id.clone(),
                item_name.clone(),
                batch_id_opt,
                qty,
                free_qty,
                scheme_on,
                scheme_free,
                unit_cost,
                if rate > 0.0 { rate } else { unit_cost },
                landing_cost,
                mrp,
                pack_size.clone(),
                conversion_factor,
                disc1,
                d1_amt * qty,
                taxable_amt,
                tax_rate_id_opt.clone(),
                matched_tax_rate_pct,
                tax_amt,
                line_total,
                pricing_snapshot,
                (idx + 1) as i64
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

        // Update existing/created item in shop_items with full schema pricing
        let effective_cost = if landing_cost > 0.0 { landing_cost } else { unit_cost };
        if effective_cost > 0.0 || target_selling_price.is_some() || mrp > 0.0 || tax_rate_id_opt.is_some() || hsn_code.is_some() || pack_size.is_some() {
            let mut sets = vec![
                "updated_at = strftime('%s','now')".to_string(),
                "track_inventory = 1".to_string(),
                "updated_by = ?1".to_string(),
            ];
            let mut update_params: Vec<TursoParam> = vec![TursoParam::Text(ctx.agent_user_id.clone())];
            let mut p_idx = 2;

            if effective_cost > 0.0 {
                sets.push(format!("cost_price = ?{}", p_idx));
                update_params.push(TursoParam::Float(effective_cost));
                p_idx += 1;
            }
            if let Some(sp) = target_selling_price {
                sets.push(format!("price = ?{}", p_idx));
                update_params.push(TursoParam::Float(sp));
                p_idx += 1;
            }
            if mrp > 0.0 {
                sets.push(format!("default_mrp = ?{}", p_idx));
                update_params.push(TursoParam::Float(mrp));
                p_idx += 1;
            }
            if let Some(ref tr_id) = tax_rate_id_opt {
                sets.push(format!("tax_rate_id = ?{}", p_idx));
                update_params.push(TursoParam::Text(tr_id.clone()));
                p_idx += 1;
            }
            if let Some(ref hsn) = hsn_code {
                sets.push(format!("hsn_sac_code = ?{}", p_idx));
                update_params.push(TursoParam::Text(hsn.clone()));
                p_idx += 1;
            }
            if let Some(ref ps) = pack_size {
                sets.push(format!("pack_size = ?{}", p_idx));
                update_params.push(TursoParam::Text(ps.clone()));
                p_idx += 1;
            }
            if conversion_factor > 1.0 {
                sets.push(format!("conversion_factor = ?{}", p_idx));
                update_params.push(TursoParam::Float(conversion_factor));
                p_idx += 1;
            }
            if scheme_on > 0.0 && scheme_free > 0.0 {
                sets.push(format!("scheme_on = ?{}", p_idx));
                update_params.push(TursoParam::Float(scheme_on));
                p_idx += 1;
                sets.push(format!("scheme_free = ?{}", p_idx));
                update_params.push(TursoParam::Float(scheme_free));
                p_idx += 1;
            }
            if let Some(ref n) = line_notes {
                sets.push(format!("notes = ?{}", p_idx));
                update_params.push(TursoParam::Text(n.clone()));
                p_idx += 1;
            }
            if let Some(ref an) = line_agent_notes {
                sets.push(format!("agent_notes = ?{}", p_idx));
                update_params.push(TursoParam::Text(an.clone()));
                p_idx += 1;
            }

            update_params.push(TursoParam::Text(item_id.clone()));
            update_params.push(TursoParam::Text(profile_id.to_string()));

            let update_sql = format!(
                "UPDATE shop_items SET {} WHERE id = ?{} AND profile_id = ?{}",
                sets.join(", "),
                p_idx,
                p_idx + 1
            );
            let _ = conn.execute(&update_sql, update_params).await;
        }

        // Update variant stock if applicable
        let _ = conn
            .execute(
                "UPDATE shop_item_variants SET stock_qty = stock_qty + ?1 WHERE id = ?2 AND profile_id = ?3",
                turso_params![total_units, item_id.clone(), profile_id],
            )
            .await;

        received_items.push(ReceivedItem {
            item_id,
            item_name,
            sku: sku_str,
            qty: total_units,
            unit_cost: effective_cost,
            selling_price: target_selling_price,
            mrp,
            line_total,
            new_balance,
        });
    }

    let grand_total = ((subtotal * 100.0).round()) / 100.0;
    let subtotal_val = grand_total;

    let is_paid = payment_status.eq_ignore_ascii_case("paid");
    let amount_paid = if is_paid { grand_total } else { 0.0 };
    let amount_due = if is_paid { 0.0 } else { grand_total };
    let status_str = if is_paid { "paid" } else { "confirmed" };

    let doc_notes = match (notes_arg, payment_terms) {
        (Some(n), Some(pt)) => format!("Vendor: {} | Terms: {} | {}", clean_vendor_name, pt, n),
        (None, Some(pt)) => format!("Vendor: {} | Terms: {}", clean_vendor_name, pt),
        (Some(n), None) => format!("Vendor: {} | {}", clean_vendor_name, n),
        (None, None) => format!("Vendor: {}", clean_vendor_name),
    };

    let doc_agent_notes = agent_notes_arg.map(|s| s.to_string()).unwrap_or_else(|| {
        format!(
            "Auto-recorded {} line items from purchase invoice. Landed cost and margins logged.",
            received_items.len()
        )
    });

    let mut meta_map = serde_json::Map::new();
    if let Some(ref mid) = media_id {
        meta_map.insert("media_id".to_string(), json!(mid));
    }
    if let Some(ref murl) = ctx.media_attachment_url {
        meta_map.insert("invoice_url".to_string(), json!(murl));
    }
    let doc_meta = serde_json::to_string(&meta_map).unwrap_or_else(|_| "{}".to_string());

    // 5. Insert goods_receipt document into shop_documents (with media_id attachment reference)
    conn.execute(
        "INSERT INTO shop_documents \
         (id, profile_id, user_id, updated_by, doc_type, doc_number, ref_number, vendor_bill_date, payment_method, \
          warehouse_id, channel, status, vendor_id, media_id, subtotal, discount_amt, cash_discount_pct, cash_discount_amt, \
          inward_expense, taxable_amt, tax_amount, grand_total, amount_paid, amount_due, notes, agent_notes, meta) \
         VALUES (?1, ?2, ?3, ?4, 'goods_receipt', ?5, ?6, ?7, ?8, ?9, 'dashboard', ?10, ?11, ?12, ?13, 0, 0, 0, 0, ?13, 0, ?14, ?15, ?16, ?17, ?18, ?19)",
        turso_params![
            doc_id.clone(),
            profile_id,
            ctx.agent_user_id.clone(),
            ctx.agent_user_id.clone(),
            doc_number.clone(),
            invoice_number.unwrap_or(""),
            vendor_bill_date,
            payment_method,
            warehouse_id.clone(),
            status_str,
            vendor_id.clone(),
            media_id.clone(),
            subtotal_val,
            grand_total,
            amount_paid,
            amount_due,
            doc_notes,
            doc_agent_notes,
            doc_meta
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    // If paid, record payment
    if is_paid && grand_total > 0.0 {
        let pay_id = format!("pay_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
        let _ = conn
            .execute(
                "INSERT INTO shop_document_payments (id, profile_id, document_id, amount, payment_mode, reference) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                turso_params![
                    pay_id,
                    profile_id,
                    doc_id.clone(),
                    grand_total,
                    payment_method,
                    invoice_number.unwrap_or("")
                ],
            )
            .await;
    }

    // Auto-post purchase journal entry + log audit event
    if crate::commands::shop::doc_core::is_purchase_accounting_enabled(conn, profile_id).await {
        let _ = crate::commands::fin::journal::post_document_to_journal(
            conn,
            profile_id,
            &doc_id,
        )
        .await;
    }
    let _ = crate::commands::shop::doc_core::log_doc_event(
        conn,
        profile_id,
        &doc_id,
        "received",
        "agent",
        Some(&ctx.agent_user_id),
        None,
        Some(&json!({
            "doc_number": doc_number,
            "ref_number": invoice_number.unwrap_or(""),
            "grand_total": grand_total,
            "lines": received_items.len(),
        }).to_string()),
        Some("inventory_receive_purchase_invoice"),
    )
    .await;

    let summary_items: Vec<Value> = received_items
        .iter()
        .map(|item| {
            let mut obj = json!({
                "item_id": item.item_id,
                "item_name": item.item_name,
                "sku": item.sku,
                "quantity_received": item.qty,
                "unit_cost": item.unit_cost,
                "line_total": item.line_total,
                "new_stock_level": item.new_balance
            });
            if let Some(sp) = item.selling_price {
                obj["selling_price"] = json!(sp);
                if item.unit_cost > 0.0 && sp > 0.0 {
                    let margin_pct = (((sp - item.unit_cost) / sp) * 10000.0).round() / 100.0;
                    obj["margin_pct"] = json!(margin_pct);
                }
            }
            if item.mrp > 0.0 {
                obj["mrp"] = json!(item.mrp);
            }
            obj
        })
        .collect();

    let mut res_obj = json!({
        "document_id": doc_id,
        "doc_number": doc_number,
        "invoice_number": invoice_number.unwrap_or(""),
        "vendor_name": clean_vendor_name,
        "vendor_id": vendor_id,
        "warehouse": warehouse_name,
        "movement_type": "purchase",
        "subtotal": subtotal,
        "grand_total": grand_total,
        "status": status_str,
        "lines_count": summary_items.len(),
        "items_received": summary_items
    });

    if let Some(ref mid) = media_id {
        res_obj["media_id"] = json!(mid);
    }
    if let Some(ref murl) = ctx.media_attachment_url {
        res_obj["invoice_url"] = json!(murl);
    }

    Ok(res_obj)
}

pub async fn inventory_add_stock(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    run_idempotent_write(ctx, "inventory_add_stock", &args, || {
        inventory_add_stock_impl(args.clone(), ctx)
    })
    .await
}

async fn inventory_add_stock_impl(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let sku_or_item = args
        .get("sku")
        .and_then(Value::as_str)
        .or_else(|| args.get("item").and_then(Value::as_str))
        .or_else(|| args.get("name").and_then(Value::as_str))
        .or_else(|| args.get("item_name").and_then(Value::as_str))
        .ok_or("Missing required field: sku (or item)")?;

    let delta = args
        .get("quantity_delta")
        .and_then(Value::as_f64)
        .or_else(|| args.get("quantity_delta").and_then(Value::as_i64).map(|d| d as f64))
        .or_else(|| args.get("quantity").and_then(Value::as_f64))
        .or_else(|| args.get("quantity").and_then(Value::as_i64).map(|d| d as f64))
        .ok_or("Missing required field: quantity_delta")?;

    let movement_type = args.get("movement_type").and_then(Value::as_str).unwrap_or("adjustment");
    let unit_cost = args
        .get("unit_cost")
        .and_then(Value::as_f64)
        .or_else(|| args.get("unit_cost").and_then(Value::as_i64).map(|p| p as f64))
        .or_else(|| args.get("cost").and_then(Value::as_f64))
        .unwrap_or(0.0);
    let vendor_name = args.get("vendor_name").and_then(Value::as_str);
    let invoice_number = args.get("invoice_number").and_then(Value::as_str);
    let location = args.get("location").and_then(Value::as_str);

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;

    // 1. Resolve item by SKU, ID, or product name
    let (item_id, item_name, sku_str) = resolve_or_create_item_with_params(
        conn,
        profile_id,
        sku_or_item,
        ItemCreationParams {
            user_id: Some(ctx.agent_user_id.clone()),
            cost_price: unit_cost,
            ..Default::default()
        },
    )
    .await?;

    // 2. Resolve warehouse
    let warehouse_id = if let Some(loc_name) = location {
        let mut wh_rows = conn
            .query(
                "SELECT id FROM shop_warehouses WHERE profile_id = ?1 AND (id = ?2 OR name LIKE ?3) LIMIT 1",
                turso_params![profile_id, loc_name, format!("%{}%", loc_name)],
            )
            .await
            .map_err(|e| e.to_string())?;

        if let Some(row) = wh_rows.next().await.map_err(|e| e.to_string())? {
            row.get::<String>(0).map_err(|e| e.to_string())?
        } else {
            get_or_create_default_warehouse(conn, profile_id).await?
        }
    } else {
        get_or_create_default_warehouse(conn, profile_id).await?
    };

    // 3. Compute current balance from ledger
    let current_bal = get_stock_balance(conn, profile_id, &item_id, &warehouse_id).await?;
    let new_balance = current_bal + delta;
    let ledger_id = format!("sl_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);

    let (qty_in, qty_out) = if delta >= 0.0 {
        (delta, 0.0)
    } else {
        (0.0, -delta)
    };

    let is_purchase = movement_type.eq_ignore_ascii_case("purchase");
    let movement_str = if is_purchase { "purchase" } else { "adjustment" };

    let ledger_notes = if let Some(v) = vendor_name {
        if let Some(inv) = invoice_number {
            format!("Purchase from {} (Inv: #{})", v, inv)
        } else {
            format!("Purchase from {}", v)
        }
    } else if is_purchase {
        "Vendor Purchase Restock".to_string()
    } else {
        "Agent updated inventory".to_string()
    };

    if !is_purchase {
        let adj_id = format!("adj_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
        conn.execute(
            "INSERT INTO shop_stock_adjustments \
             (id, profile_id, item_id, warehouse_id, adjustment_type, qty_change, reason) \
             VALUES (?1, ?2, ?3, ?4, 'agent_adjustment', ?5, 'Agent chat inventory adjustment')",
            turso_params![
                adj_id,
                profile_id,
                item_id.clone(),
                warehouse_id.clone(),
                delta
            ],
        )
        .await
        .map_err(|e| e.to_string())?;
    }

    conn.execute(
        "INSERT INTO shop_stock_ledger \
         (id, profile_id, item_id, warehouse_id, movement_type, qty_in, qty_out, balance_after, unit_cost, notes) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        turso_params![
            ledger_id,
            profile_id,
            item_id.clone(),
            warehouse_id,
            movement_str,
            qty_in,
            qty_out,
            new_balance,
            unit_cost,
            ledger_notes
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    if unit_cost > 0.0 {
        let _ = conn
            .execute(
                "UPDATE shop_items SET cost_price = ?1, updated_by = ?2, updated_at = strftime('%s','now') WHERE id = ?3 AND profile_id = ?4",
                turso_params![unit_cost, ctx.agent_user_id.clone(), item_id.clone(), profile_id],
            )
            .await;
    }

    Ok(json!({
        "sku": sku_str,
        "item_id": item_id,
        "item_name": item_name,
        "movement_type": movement_str,
        "quantity_delta": delta,
        "unit_cost": unit_cost,
        "updated_quantity": new_balance,
        "status": "success"
    }))
}

pub async fn inventory_get_levels(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let sku_filter = args.get("sku").and_then(Value::as_str);
    let cat_filter = args.get("category").and_then(Value::as_str);

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;

    let mut sql = String::from(
        "SELECT i.id, i.sku, i.name, COALESCE(i.price, 0.0), COALESCE(i.default_mrp, 0.0), \
                COALESCE(i.pack_size, ''), COALESCE(i.barcode, ''), \
                COALESCE(SUM(l.qty_in - l.qty_out), 0.0) as qty_on_hand \
         FROM shop_items i \
         LEFT JOIN shop_stock_ledger l ON i.id = l.item_id AND l.profile_id = i.profile_id \
         WHERE i.profile_id = ?1 AND COALESCE(i.archived, 0) = 0 ",
    );

    let mut params: Vec<TursoParam> = vec![TursoParam::Text(profile_id.to_string())];
    let mut param_idx = 2;

    if let Some(sku) = sku_filter.map(|s| s.trim()).filter(|s| !s.is_empty()) {
        let words: Vec<&str> = sku.split_whitespace().take(4).collect();
        for w in words {
            sql.push_str(&format!(
                "AND (LOWER(COALESCE(i.sku,'')) LIKE LOWER(?{}) OR i.id = ?{} OR LOWER(i.name) LIKE LOWER(?{}) OR LOWER(COALESCE(i.barcode,'')) LIKE LOWER(?{})) ",
                param_idx, param_idx + 1, param_idx, param_idx
            ));
            params.push(TursoParam::Text(format!("%{}%", w)));
            params.push(TursoParam::Text(sku.to_string()));
            param_idx += 2;
        }
    }

    if let Some(cat) = cat_filter.map(|s| s.trim()).filter(|s| !s.is_empty()) {
        sql.push_str(&format!(
            "AND i.category_id IN (SELECT id FROM shop_categories WHERE profile_id = ?1 AND (LOWER(name) LIKE LOWER(?{}) OR LOWER(slug) LIKE LOWER(?{}))) ",
            param_idx, param_idx
        ));
        params.push(TursoParam::Text(format!("%{}%", cat)));
    }

    sql.push_str("GROUP BY i.id, i.sku, i.name, i.price, i.default_mrp, i.pack_size, i.barcode ORDER BY i.name ASC LIMIT 50");

    let mut rows = conn.query(&sql, params).await.map_err(|e| e.to_string())?;

    let mut raw_items = Vec::new();
    let mut item_ids: Vec<String> = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let id: String = row.get(0).map_err(|e| e.to_string())?;
        let sku: Option<String> = row.get(1).unwrap_or(None);
        let name: String = row.get(2).unwrap_or_else(|_| "Unnamed Item".to_string());
        let price: f64 = row.get(3).unwrap_or(0.0);
        let mrp: f64 = row.get(4).unwrap_or(0.0);
        let pack_size: String = row.get(5).unwrap_or_default();
        let barcode: String = row.get(6).unwrap_or_default();
        let qty: f64 = row.get(7).unwrap_or(0.0);
        item_ids.push(id.clone());
        raw_items.push((id, sku, name, price, mrp, pack_size, barcode, qty));
    }

    // Batch fetch reserved (open SO minus billed) and incoming (open PO minus received)
    let mut reserved_map: std::collections::HashMap<String, f64> = std::collections::HashMap::new();
    let mut incoming_map: std::collections::HashMap<String, f64> = std::collections::HashMap::new();
    if !item_ids.is_empty() {
        let ph = vec!["?"; item_ids.len()].join(", ");
        let mut p_res = vec![TursoParam::Text(profile_id.to_string())];
        for id in &item_ids { p_res.push(TursoParam::Text(id.clone())); }
        let sql_res = format!(
            "SELECT l.item_id, COALESCE(SUM(MAX(0, l.qty - COALESCE(l.qty_billed, 0))), 0.0) \
             FROM shop_document_lines l \
             JOIN shop_documents d ON d.id = l.document_id AND d.profile_id = l.profile_id \
             WHERE d.profile_id = ? AND d.doc_type IN ('sales_order', 'order') \
               AND d.status IN ('confirmed', 'partial', 'pending_approval', 'open') \
               AND l.item_id IN ({}) GROUP BY l.item_id",
            ph
        );
        if let Ok(mut rrows) = conn.query(&sql_res, p_res).await {
            while let Ok(Some(r)) = rrows.next().await {
                if let (Ok(iid), Ok(q)) = (r.get::<String>(0), r.get::<f64>(1)) {
                    reserved_map.insert(iid, q);
                }
            }
        }

        let mut p_inc = vec![TursoParam::Text(profile_id.to_string())];
        for id in &item_ids { p_inc.push(TursoParam::Text(id.clone())); }
        let sql_inc = format!(
            "SELECT l.item_id, COALESCE(SUM(MAX(0, l.qty - COALESCE(l.qty_fulfilled, 0))), 0.0) \
             FROM shop_document_lines l \
             JOIN shop_documents d ON d.id = l.document_id AND d.profile_id = l.profile_id \
             WHERE d.profile_id = ? AND d.doc_type = 'purchase_order' \
               AND d.status IN ('open', 'partial') \
               AND l.item_id IN ({}) GROUP BY l.item_id",
            ph
        );
        if let Ok(mut irows) = conn.query(&sql_inc, p_inc).await {
            while let Ok(Some(r)) = irows.next().await {
                if let (Ok(iid), Ok(q)) = (r.get::<String>(0), r.get::<f64>(1)) {
                    incoming_map.insert(iid, q);
                }
            }
        }
    }

    let items: Vec<Value> = raw_items
        .into_iter()
        .map(|(id, sku, name, price, mrp, pack_size, barcode, qty)| {
            let reserved = reserved_map.get(&id).copied().unwrap_or(0.0);
            let incoming = incoming_map.get(&id).copied().unwrap_or(0.0);
            let available = qty - reserved;
            json!({
                "id": id,
                "sku": sku,
                "name": name,
                "price": price,
                "mrp": mrp,
                "pack_size": pack_size,
                "barcode": barcode,
                "quantity_on_hand": qty,
                "reserved": reserved,
                "incoming": incoming,
                "available": available
            })
        })
        .collect();

    Ok(json!({ "items": items, "count": items.len() }))
}

pub async fn invoice_create(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    run_idempotent_write(ctx, "invoice_create", &args, || {
        invoice_create_impl(args.clone(), ctx)
    })
    .await
}

async fn invoice_create_impl(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let customer_ref = args
        .get("customer_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: customer_id")?;
    let line_items = args
        .get("line_items")
        .and_then(Value::as_array)
        .ok_or("Missing required field: line_items")?;
    let due_date = args.get("due_date").and_then(Value::as_str);

    if line_items.is_empty() {
        return Err("invoice_create requires at least one line item".into());
    }

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;

    // 1. Resolve or create customer
    let (customer_id, customer_name) = if let Some(row) = conn
        .query(
            "SELECT id, name FROM shop_customers WHERE profile_id = ?1 AND (id = ?2 OR name LIKE ?3 OR email = ?2) LIMIT 1",
            turso_params![profile_id, customer_ref, format!("%{}%", customer_ref)],
        )
        .await
        .map_err(|e| e.to_string())?
        .next()
        .await
        .map_err(|e| e.to_string())?
    {
        (
            row.get::<String>(0).map_err(|e| e.to_string())?,
            row.get::<String>(1).unwrap_or_else(|_| customer_ref.to_string()),
        )
    } else {
        let new_id = format!("cust_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
        conn.execute(
            "INSERT INTO shop_customers (id, profile_id, name, is_active) \
             VALUES (?1, ?2, ?3, 1)",
            turso_params![new_id.clone(), profile_id, customer_ref.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
        (new_id, customer_ref.to_string())
    };

    // 2. Atomic sequential document number (INV-0001)
    let doc_number =
        crate::commands::shop::doc_core::next_doc_number(conn, profile_id, "invoice").await?;
    let invoice_id = format!("doc_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);

    // 3. Compute totals and prepare lines
    let mut subtotal = 0.0_f64;
    struct PreparedLine {
        id: String,
        description: String,
        qty: f64,
        unit_price: f64,
        line_total: f64,
    }

    let mut prepared_lines = Vec::new();
    for item in line_items {
        let desc = item.get("description").and_then(Value::as_str).unwrap_or("Line item");
        let qty = item
            .get("quantity")
            .and_then(Value::as_f64)
            .or_else(|| item.get("quantity").and_then(Value::as_i64).map(|q| q as f64))
            .unwrap_or(1.0);
        let unit_price = item
            .get("unit_price")
            .and_then(Value::as_f64)
            .or_else(|| item.get("unit_price").and_then(Value::as_i64).map(|p| p as f64))
            .unwrap_or(0.0);
        let line_total = qty * unit_price;
        subtotal += line_total;

        prepared_lines.push(PreparedLine {
            id: format!("line_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]),
            description: desc.to_string(),
            qty,
            unit_price,
            line_total,
        });
    }

    let total = subtotal;
    let balance_due = total;
    let due_date_val = due_date.unwrap_or("");

    // 4. Insert shop_documents
    conn.execute(
        "INSERT INTO shop_documents \
         (id, profile_id, user_id, updated_by, doc_type, doc_number, customer_id, subtotal, taxable_amt, grand_total, amount_due, status, due_date) \
         VALUES (?1, ?2, ?3, ?4, 'invoice', ?5, ?6, ?7, ?7, ?8, ?9, 'issued', ?10)",
        turso_params![
            invoice_id.clone(),
            profile_id,
            ctx.agent_user_id.clone(),
            ctx.agent_user_id.clone(),
            doc_number.clone(),
            customer_id.clone(),
            subtotal,
            total,
            balance_due,
            due_date_val
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    // 5. Insert shop_document_lines
    for (idx, line) in prepared_lines.iter().enumerate() {
        conn.execute(
            "INSERT INTO shop_document_lines \
             (id, document_id, profile_id, line_number, description, qty, unit_price, subtotal, total) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
            turso_params![
                line.id.clone(),
                invoice_id.clone(),
                profile_id,
                (idx + 1) as i64,
                line.description.clone(),
                line.qty,
                line.unit_price,
                line.line_total,
                line.line_total
            ],
        )
        .await
        .map_err(|e| e.to_string())?;
    }

    Ok(json!({
        "invoice_id": invoice_id,
        "doc_number": doc_number,
        "customer_id": customer_id,
        "customer_name": customer_name,
        "subtotal": subtotal,
        "total": total,
        "status": "created",
        "lines_count": prepared_lines.len()
    }))
}

pub async fn invoice_send(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let invoice_id = args
        .get("invoice_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: invoice_id")?;
    let channel = args.get("channel").and_then(Value::as_str).unwrap_or("email");

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;

    // Check document exists
    let mut rows = conn
        .query(
            "SELECT id, doc_number, customer_id, grand_total FROM shop_documents \
             WHERE profile_id = ?1 AND (id = ?2 OR doc_number = ?2) LIMIT 1",
            turso_params![profile_id, invoice_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let real_id: String = row.get(0).map_err(|e| e.to_string())?;
        let doc_number: String = row.get(1).map_err(|e| e.to_string())?;
        let total: f64 = row.get(3).unwrap_or(0.0);

        conn.execute(
            "UPDATE shop_documents SET status = 'sent', updated_at = strftime('%s','now') WHERE id = ?1 AND profile_id = ?2",
            turso_params![real_id.clone(), profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

        Ok(json!({
            "invoice_id": real_id,
            "doc_number": doc_number,
            "total": total,
            "sent_via": channel,
            "status": "sent",
            "confirmation": format!("Invoice {} successfully sent via {}", doc_number, channel)
        }))
    } else {
        Err(format!("Invoice '{}' not found", invoice_id))
    }
}

/// Create a new customer sales bill from natural-language or handwritten-bill input.
///
/// Handles two modes:
///   1. Structured: user gives product name + qty + optional custom price + optional discount %
///   2. Handwritten/raw: agent parses a hand-written bill (e.g. "5 Box Tellzy 40 Tab (1258.83 - 15%) = 5350")
///      and creates a proper sale invoice via shop_documents + shop_document_lines + stock ledger.
///
/// Key behaviors:
///   - Each line item's `price` is the custom/override selling price (used as-is).
///   - If no custom price given, catalog price (shop_items.price) is used automatically.
///   - `discount_pct` reduces the effective unit price: net = price * (1 - discount_pct/100).
///   - If a product is NOT found AND no custom price provided → returns an error asking user to add the product first.
///   - If a product is NOT found BUT custom price IS provided → auto-creates it in shop_items.
///   - Generates a sequential INV-NNNN doc_number (same series as billing page).
///   - Records stock ledger movements with movement_type = 'sale' (qty_out).
///   - Optionally resolves or auto-creates customer by name.
pub async fn shop_create_new_bill(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    run_idempotent_write(ctx, "shop_create_new_bill", &args, || {
        shop_create_new_bill_impl(args.clone(), ctx)
    })
    .await
}

async fn shop_create_new_bill_impl(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    // ── Parse top-level fields ────────────────────────────────────────────────
    let raw_lines = args
        .get("line_items")
        .and_then(Value::as_array)
        .ok_or("Missing required field: line_items")?;

    if raw_lines.is_empty() {
        return Err("shop_create_new_bill requires at least one line item".into());
    }

    let customer_ref = args
        .get("customer_name")
        .and_then(Value::as_str)
        .or_else(|| args.get("customer_id").and_then(Value::as_str));

    let payment_status = args
        .get("payment_status")
        .and_then(Value::as_str)
        .unwrap_or("confirmed");

    let payment_method = args
        .get("payment_method")
        .and_then(Value::as_str)
        .unwrap_or("cash");

    let notes_arg = args.get("notes").and_then(Value::as_str);
    let agent_notes_arg = args.get("agent_notes").and_then(Value::as_str);

    // Bill-level discount (% or flat ₹)
    let bill_discount_pct = args
        .get("bill_discount_pct")
        .and_then(Value::as_f64)
        .unwrap_or(0.0);
    let bill_discount_amt = args
        .get("bill_discount_amt")
        .and_then(Value::as_f64)
        .unwrap_or(0.0);

    let bill_date_str = args
        .get("bill_date")
        .and_then(Value::as_str)
        .or_else(|| args.get("doc_date").and_then(Value::as_str))
        .or_else(|| args.get("date").and_then(Value::as_str))
        .or_else(|| args.get("invoice_date").and_then(Value::as_str));
    let media_id = args
        .get("media_id")
        .and_then(Value::as_str)
        .map(|s| s.to_string())
        .or_else(|| ctx.media_attachment_id.clone());

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;

    // ── Resolve or auto-create customer ──────────────────────────────────────
    let clean_customer_ref = customer_ref
        .map(|s| s.trim())
        .filter(|s| !s.is_empty() && !s.eq_ignore_ascii_case("Counter Sale"));

    let (customer_id_opt, customer_display) = if let Some(cref) = clean_customer_ref {
        let mut rows = conn
            .query(
                "SELECT id, name FROM shop_customers \
                 WHERE profile_id = ?1 AND (id = ?2 OR LOWER(name) = LOWER(?2) OR email = ?2 OR phone = ?2) \
                 LIMIT 1",
                turso_params![profile_id, cref],
            )
            .await
            .map_err(|e| e.to_string())?;

        if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
            let cid: String = row.get(0).map_err(|e| e.to_string())?;
            let cname: String = row.get(1).unwrap_or_else(|_| cref.to_string());
            (Some(cid), cname)
        } else {
            // Auto-create customer in shop_customers (fail loudly rather than writing a dangling customer_id)
            let new_cid = format!("cust_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
            conn.execute(
                "INSERT INTO shop_customers (id, profile_id, name, is_active) \
                 VALUES (?1, ?2, ?3, 1)",
                turso_params![new_cid.clone(), profile_id, cref.to_string()],
            )
            .await
            .map_err(|e| format!("Failed to create customer '{}': {}", cref, e))?;
            (Some(new_cid), cref.to_string())
        }
    } else {
        (None, "Counter Sale".to_string())
    };

    // ── Resolve default warehouse ─────────────────────────────────────────────
    let warehouse_id = get_or_create_default_warehouse(conn, profile_id).await?;

    // ── Atomic sequential INV-NNNN doc number (same series as billing page) ──
    let doc_number =
        crate::commands::shop::doc_core::next_doc_number(conn, profile_id, "invoice").await?;
    let doc_id = format!("doc_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    let bill_date_ts = parse_date_to_timestamp(bill_date_str);

    // ── Process line items ────────────────────────────────────────────────────
    #[allow(dead_code)]
    struct BillLine {
        item_id: String,
        item_name: String,
        sku: String,
        qty: f64,
        unit_price: f64,       // custom / catalog price BEFORE discount
        discount_pct: f64,     // primary line-level discount %
        extra_discount: f64,   // secondary / extra discount % (stored in JSON response)
        net_unit_price: f64,   // effective unit price after discounts
        line_total: f64,       // net_unit_price * qty
        mrp: f64,
        tax_rate_pct: f64,
        tax_amount: f64,
    }

    let root_confirm_create_new = args
        .get("confirm_create_new")
        .and_then(Value::as_bool)
        .unwrap_or(false);

    // Pre-flight resolution over ALL bill lines before deducting stock or writing document lines.
    enum PreResolvedBillItem {
        Existing(MatchedItem),
        CreateNew,
    }
    let mut pre_resolved_bill: Vec<PreResolvedBillItem> = Vec::with_capacity(raw_lines.len());
    let mut confirm_msgs: Vec<String> = Vec::new();

    for (idx, line_val) in raw_lines.iter().enumerate() {
        let item_ref = line_val
            .get("item")
            .and_then(Value::as_str)
            .or_else(|| line_val.get("name").and_then(Value::as_str))
            .or_else(|| line_val.get("item_name").and_then(Value::as_str))
            .or_else(|| line_val.get("sku").and_then(Value::as_str))
            .ok_or_else(|| format!("Line {}: missing item name/sku", idx + 1))?;

        let custom_price = line_val
            .get("price").and_then(Value::as_f64)
            .or_else(|| line_val.get("price").and_then(Value::as_i64).map(|p| p as f64))
            .or_else(|| line_val.get("unit_price").and_then(Value::as_f64))
            .or_else(|| line_val.get("unit_price").and_then(Value::as_i64).map(|p| p as f64))
            .or_else(|| line_val.get("rate").and_then(Value::as_f64))
            .or_else(|| line_val.get("rate").and_then(Value::as_i64).map(|r| r as f64));

        let explicit_sku = line_val
            .get("sku").and_then(Value::as_str)
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());

        let line_confirm_new = line_val
            .get("confirm_create_new")
            .and_then(Value::as_bool)
            .unwrap_or(root_confirm_create_new);

        match match_catalog_item(
            conn,
            profile_id,
            item_ref,
            explicit_sku.as_deref(),
            None,
            None,
            true,
        )
        .await?
        {
            ItemMatchOutcome::Exact(m) => {
                let eff_price = custom_price.filter(|&p| p > 0.0).unwrap_or(m.price);
                if eff_price <= 0.0 {
                    return Err(format!(
                        "NEEDS_PRICE: Product '{}' exists in your catalog but has no selling price set. \
                         Ask the user: \"'{}' has no price in your catalog. \
                         What price should I use for this bill? \
                         I'll set it and complete the bill for you.\"",
                        m.name, item_ref
                    ));
                }
                pre_resolved_bill.push(PreResolvedBillItem::Existing(m));
            }
            ItemMatchOutcome::Ambiguous(candidates) => {
                if line_confirm_new {
                    if custom_price.filter(|&p| p > 0.0).is_some() {
                        pre_resolved_bill.push(PreResolvedBillItem::CreateNew);
                    } else {
                        return Err(format!(
                            "NEEDS_PRODUCT_CREATION: Product '{}' was not found in your catalog. \
                             Ask the user: \"'{}' is not in your catalog yet. Should I add it? \
                             If yes, just tell me the selling price and I'll create the product and complete the bill for you.\"",
                            item_ref, item_ref
                        ));
                    }
                } else {
                    let cand_desc: Vec<String> = candidates
                        .iter()
                        .map(|c| format!("'{}' (SKU: {}, price: ₹{:.2})", c.name, c.sku, c.price))
                        .collect();
                    confirm_msgs.push(format!(
                        "Line {} ('{}') closely matches existing catalog product(s): {}",
                        idx + 1,
                        item_ref.trim(),
                        cand_desc.join(", ")
                    ));
                    pre_resolved_bill.push(PreResolvedBillItem::CreateNew);
                }
            }
            ItemMatchOutcome::NotFound => {
                if custom_price.filter(|&p| p > 0.0).is_some() {
                    pre_resolved_bill.push(PreResolvedBillItem::CreateNew);
                } else {
                    return Err(format!(
                        "NEEDS_PRODUCT_CREATION: Product '{}' was not found in your catalog. \
                         Ask the user: \"'{}' is not in your catalog yet. Should I add it? \
                         If yes, just tell me the selling price and I'll create the product and complete the bill for you.\"",
                        item_ref, item_ref
                    ));
                }
            }
        }
    }

    if !confirm_msgs.is_empty() {
        return Err(format!(
            "NEEDS_PRODUCT_CONFIRMATION: Possible duplicate product(s) on this sale bill:\n{}\n\
             Ask the user which existing product to bill (re-run using its exact SKU or name) \
             OR confirm adding a new product (re-run with confirm_create_new: true and its price).",
            confirm_msgs.join("\n")
        ));
    }

    let mut bill_lines: Vec<BillLine> = Vec::new();
    let mut subtotal = 0.0_f64;

    for (idx, line_val) in raw_lines.iter().enumerate() {
        // Item identifier — name, sku, or id
        let item_ref = line_val
            .get("item")
            .and_then(Value::as_str)
            .or_else(|| line_val.get("name").and_then(Value::as_str))
            .or_else(|| line_val.get("item_name").and_then(Value::as_str))
            .or_else(|| line_val.get("sku").and_then(Value::as_str))
            .ok_or_else(|| format!("Line {}: missing item name/sku", idx + 1))?;

        let qty = line_val
            .get("qty").and_then(Value::as_f64)
            .or_else(|| line_val.get("qty").and_then(Value::as_i64).map(|q| q as f64))
            .or_else(|| line_val.get("quantity").and_then(Value::as_f64))
            .or_else(|| line_val.get("quantity").and_then(Value::as_i64).map(|q| q as f64))
            .unwrap_or(1.0);

        // Custom price (if user entered it manually; falls back to catalog)
        let custom_price = line_val
            .get("price").and_then(Value::as_f64)
            .or_else(|| line_val.get("price").and_then(Value::as_i64).map(|p| p as f64))
            .or_else(|| line_val.get("unit_price").and_then(Value::as_f64))
            .or_else(|| line_val.get("unit_price").and_then(Value::as_i64).map(|p| p as f64))
            .or_else(|| line_val.get("rate").and_then(Value::as_f64))
            .or_else(|| line_val.get("rate").and_then(Value::as_i64).map(|r| r as f64));

        // Discount % on this line
        let discount_pct = line_val
            .get("discount_pct").and_then(Value::as_f64)
            .or_else(|| line_val.get("discount").and_then(Value::as_f64))
            .or_else(|| line_val.get("disc").and_then(Value::as_f64))
            .unwrap_or(0.0);

        // Extra / secondary discount %
        let extra_discount = line_val
            .get("extra_discount").and_then(Value::as_f64)
            .or_else(|| line_val.get("discount2").and_then(Value::as_f64))
            .unwrap_or(0.0);

        // Tax %
        let tax_pct = line_val
            .get("tax").and_then(Value::as_f64)
            .or_else(|| line_val.get("tax_pct").and_then(Value::as_f64))
            .or_else(|| line_val.get("gst").and_then(Value::as_f64))
            .unwrap_or(0.0);

        let tax_code = line_val
            .get("tax_code").and_then(Value::as_str)
            .unwrap_or("");

        let mrp = line_val
            .get("mrp").and_then(Value::as_f64)
            .or_else(|| line_val.get("mrp").and_then(Value::as_i64).map(|m| m as f64))
            .unwrap_or(0.0);

        let explicit_sku = line_val
            .get("sku").and_then(Value::as_str)
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());

        // ── Resolve item from pre-flight result ────────────────────────────────
        let (item_id, item_name, sku_str, catalog_price) = match &pre_resolved_bill[idx] {
            PreResolvedBillItem::Existing(m) => {
                (m.id.clone(), m.name.clone(), m.sku.clone(), m.price)
            }
            PreResolvedBillItem::CreateNew => {
                let item_params = ItemCreationParams {
                    user_id: Some(ctx.agent_user_id.clone()),
                    explicit_sku: explicit_sku.clone(),
                    selling_price: custom_price,
                    mrp: if mrp > 0.0 { Some(mrp) } else { None },
                    ..Default::default()
                };
                let (iid, iname, isku) =
                    create_catalog_item_with_params(conn, profile_id, item_ref, item_params).await?;
                let cp = custom_price.unwrap_or(0.0);
                (iid, iname, isku, cp)
            }
        };

        // ── Effective base price: custom override OR catalog price ────────────
        let base_price = custom_price.filter(|&p| p > 0.0).unwrap_or(catalog_price);

        // Guard: product in catalog but price = 0 → ask user for price
        if base_price <= 0.0 {
            return Err(format!(
                "NEEDS_PRICE: Product '{}' exists in your catalog but has no selling price set. \
                 Ask the user: \"'{}' has no price in your catalog. \
                 What price should I use for this bill? \
                 I'll set it and complete the bill for you.\"",
                item_name, item_ref
            ));
        }

        // Compute effective net unit price: base → disc1 → disc2
        let after_d1 = (base_price * (1.0 - discount_pct / 100.0)).max(0.0);
        let net_unit_price = (after_d1 * (1.0 - extra_discount / 100.0)).max(0.0);
        let net_unit_price = (net_unit_price * 100.0).round() / 100.0;

        // Tax on net amount
        let line_taxable = net_unit_price * qty;
        let tax_amount = (line_taxable * tax_pct / 100.0 * 100.0).round() / 100.0;
        let line_total = ((line_taxable + tax_amount) * 100.0).round() / 100.0;
        subtotal += line_total;

        // Resolve tax rate ID (auto-create if needed)
        let (tax_rate_id_opt, _) = get_or_create_tax_rate(conn, profile_id, tax_pct, tax_code).await;

        // ── Stock ledger: deduct qty on sale (qty_out), balance floors at 0 ──
        let current_bal = get_stock_balance(conn, profile_id, &item_id, &warehouse_id).await?;
        let new_balance = (current_bal - qty).max(0.0);
        let ledger_id = format!("sl_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
        let ledger_note = format!("Sale: {} ({})", item_name, doc_number);

        conn.execute(
            "INSERT INTO shop_stock_ledger \
             (id, profile_id, item_id, warehouse_id, movement_type, qty_in, qty_out, balance_after, unit_cost, document_id, notes) \
             VALUES (?1, ?2, ?3, ?4, 'sale', 0.0, ?5, ?6, ?7, ?8, ?9)",
            turso_params![
                ledger_id,
                profile_id,
                item_id.clone(),
                warehouse_id.clone(),
                qty,
                new_balance,
                net_unit_price,
                doc_id.clone(),
                ledger_note
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

        // Insert shop_document_lines
        let doc_line_id = format!("docl_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
        let pricing_snap = serde_json::to_string(&json!({
            "rate": base_price,
            "discount_pct": discount_pct,
            "extra_discount": extra_discount,
            "tax": tax_pct,
            "tax_code": tax_rate_id_opt.clone().unwrap_or_default()
        })).unwrap_or_default();

        conn.execute(
            "INSERT INTO shop_document_lines \
             (id, profile_id, document_id, item_id, description, qty, free_qty, \
              unit_cost, unit_price, mrp, \
              discount_pct, discount_amt, taxable_amt, tax_rate_id, tax_rate_pct, tax_amount, \
              line_total, pricing_snapshot, sort_order) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0.0, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18)",
            turso_params![
                doc_line_id,
                profile_id,
                doc_id.clone(),
                item_id.clone(),
                item_name.clone(),
                qty,
                net_unit_price,
                base_price,
                mrp,
                discount_pct,
                (base_price - after_d1) * qty,
                line_taxable,
                tax_rate_id_opt.clone(),
                tax_pct,
                tax_amount,
                line_total,
                pricing_snap,
                (idx + 1) as i64
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

        bill_lines.push(BillLine {
            item_id,
            item_name,
            sku: sku_str,
            qty,
            unit_price: base_price,
            discount_pct,
            extra_discount,
            net_unit_price,
            line_total,
            mrp,
            tax_rate_pct: tax_pct,
            tax_amount,
        });
    }

    // ── Bill-level discount ───────────────────────────────────────────────────
    let bill_disc_amt = if bill_discount_pct > 0.0 {
        (subtotal * bill_discount_pct / 100.0 * 100.0).round() / 100.0
    } else {
        bill_discount_amt
    };
    let grand_total = ((subtotal - bill_disc_amt) * 100.0).round() / 100.0;

    // ── Payment ───────────────────────────────────────────────────────────────
    let is_paid = payment_status.eq_ignore_ascii_case("paid") || payment_status.eq_ignore_ascii_case("cash");
    let amount_paid = if is_paid { grand_total } else { 0.0 };
    let amount_due = grand_total - amount_paid;
    let status_str = if is_paid { "confirmed" } else { "confirmed" };

    // ── Notes ─────────────────────────────────────────────────────────────────
    let doc_notes = notes_arg.map(|n| {
        format!("Customer: {} | {}", customer_display, n)
    }).unwrap_or_else(|| format!("Customer: {}", customer_display));

    let doc_agent_notes = agent_notes_arg.map(|s| s.to_string()).unwrap_or_else(|| {
        format!(
            "Auto-created sale bill with {} line items via /create-new-bill.",
            bill_lines.len()
        )
    });

    // ── Meta ──────────────────────────────────────────────────────────────────
    let mut meta_map = serde_json::Map::new();
    if let Some(ref mid) = media_id {
        meta_map.insert("media_id".to_string(), json!(mid));
    }
    if let Some(ref murl) = ctx.media_attachment_url {
        meta_map.insert("bill_image_url".to_string(), json!(murl));
    }
    let doc_meta = serde_json::to_string(&meta_map).unwrap_or_else(|_| "{}".to_string());

    // ── Insert shop_documents ─────────────────────────────────────────────────
    conn.execute(
        "INSERT INTO shop_documents \
         (id, profile_id, user_id, updated_by, doc_type, doc_number, customer_id, \
          payment_method, channel, status, warehouse_id, media_id, \
          subtotal, discount_amt, taxable_amt, tax_amount, grand_total, \
          amount_paid, amount_due, doc_date, vendor_bill_date, notes, agent_notes, meta) \
         VALUES (?1, ?2, ?3, ?4, 'invoice', ?5, ?6, ?7, 'pos', ?8, ?9, ?10, \
                 ?11, ?12, ?11, 0, ?13, ?14, ?15, ?16, ?16, ?17, ?18, ?19)",
        turso_params![
            doc_id.clone(),
            profile_id,
            ctx.agent_user_id.clone(),
            ctx.agent_user_id.clone(),
            doc_number.clone(),
            customer_id_opt.clone(),
            payment_method,
            status_str,
            warehouse_id.clone(),
            media_id.clone(),
            subtotal,
            bill_disc_amt,
            grand_total,
            amount_paid,
            amount_due,
            bill_date_ts,
            doc_notes,
            doc_agent_notes,
            doc_meta
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    // Record payment if paid
    if is_paid && grand_total > 0.0 {
        let pay_id = format!("pay_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
        let _ = conn
            .execute(
                "INSERT INTO shop_document_payments (id, profile_id, document_id, amount, payment_mode, reference, payment_date) \
                 VALUES (?1, ?2, ?3, ?4, ?5, 'New Bill', ?6)",
                turso_params![pay_id, profile_id, doc_id.clone(), grand_total, payment_method, bill_date_ts],
            )
            .await;
    }

    // ── Build response ────────────────────────────────────────────────────────
    let summary_lines: Vec<Value> = bill_lines
        .iter()
        .map(|l| {
            json!({
                "item_id": l.item_id,
                "item_name": l.item_name,
                "sku": l.sku,
                "qty": l.qty,
                "unit_price": l.unit_price,
                "discount_pct": l.discount_pct,
                "net_unit_price": l.net_unit_price,
                "line_total": l.line_total,
                "mrp": l.mrp,
                "tax_pct": l.tax_rate_pct,
                "tax_amount": l.tax_amount
            })
        })
        .collect();

    let mut res = json!({
        "document_id": doc_id,
        "doc_number": doc_number,
        "doc_date": bill_date_ts,
        "customer": customer_display,
        "customer_id": customer_id_opt,
        "payment_method": payment_method,
        "payment_status": if is_paid { "paid" } else { "due" },
        "subtotal": subtotal,
        "bill_discount_amt": bill_disc_amt,
        "grand_total": grand_total,
        "amount_paid": amount_paid,
        "amount_due": amount_due,
        "lines_count": bill_lines.len(),
        "items": summary_lines,
        "status": "created"
    });

    if let Some(ref mid) = media_id {
        res["media_id"] = json!(mid);
    }
    if let Some(ref murl) = ctx.media_attachment_url {
        res["bill_image_url"] = json!(murl);
    }

    Ok(res)
}

/// Directly updates product pricing (selling price, cost price, markup %, MRP, discount) on shop_items.
pub async fn product_update_pricing(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let sku_or_item = args
        .get("sku")
        .and_then(Value::as_str)
        .or_else(|| args.get("item").and_then(Value::as_str))
        .or_else(|| args.get("item_id").and_then(Value::as_str))
        .or_else(|| args.get("name").and_then(Value::as_str))
        .ok_or("Missing required field: sku or item")?;

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;

    // 1. Resolve active item
    let (item_id, item_name, sku_str, curr_cost, curr_price, curr_mrp) =
        if let ItemMatchOutcome::Exact(m) =
            match_catalog_item(conn, profile_id, sku_or_item, None, None, None, true).await?
        {
            let mut rows = conn
                .query(
                    "SELECT COALESCE(cost_price, 0.0), COALESCE(price, 0.0), COALESCE(default_mrp, 0.0) \
                     FROM shop_items WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
                    turso_params![m.id.clone(), profile_id],
                )
                .await
                .map_err(|e| e.to_string())?;
            if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
                (
                    m.id,
                    m.name,
                    m.sku,
                    row.get::<f64>(0).unwrap_or(0.0),
                    row.get::<f64>(1).unwrap_or(0.0),
                    row.get::<f64>(2).unwrap_or(0.0),
                )
            } else {
                return Err(format!("Item '{}' not found in product catalog", sku_or_item));
            }
        } else {
            return Err(format!("Item '{}' not found in product catalog", sku_or_item));
        };

    let new_cost_price = args
        .get("cost_price")
        .and_then(Value::as_f64)
        .or_else(|| args.get("cost").and_then(Value::as_f64));

    let effective_cost = new_cost_price.unwrap_or(curr_cost);

    let explicit_selling_price = args
        .get("selling_price")
        .and_then(Value::as_f64)
        .or_else(|| args.get("price").and_then(Value::as_f64));

    let markup_pct = args
        .get("markup_pct")
        .and_then(Value::as_f64)
        .or_else(|| args.get("markup").and_then(Value::as_f64));

    let target_selling_price = if let Some(sp) = explicit_selling_price {
        Some(sp)
    } else if let Some(m_pct) = markup_pct {
        if effective_cost > 0.0 {
            Some(((effective_cost * (1.0 + m_pct / 100.0)) * 100.0).round() / 100.0)
        } else {
            None
        }
    } else {
        None
    };

    let mrp_opt = args
        .get("mrp")
        .and_then(Value::as_f64)
        .or_else(|| args.get("default_mrp").and_then(Value::as_f64));

    let discount_pct_opt = args
        .get("discount_pct")
        .and_then(Value::as_f64)
        .or_else(|| args.get("discount").and_then(Value::as_f64));

    let mut update_clauses = vec![
        "updated_at = strftime('%s','now')".to_string(),
        "updated_by = ?1".to_string(),
    ];
    let mut update_params = vec![TursoParam::Text(ctx.agent_user_id.clone())];
    let mut param_num = 2;

    if let Some(cp) = new_cost_price {
        update_clauses.push(format!("cost_price = ?{}", param_num));
        update_params.push(TursoParam::Float(cp));
        param_num += 1;
    }
    if let Some(sp) = target_selling_price {
        update_clauses.push(format!("price = ?{}", param_num));
        update_params.push(TursoParam::Float(sp));
        param_num += 1;
    }
    if let Some(mrp) = mrp_opt {
        update_clauses.push(format!("default_mrp = ?{}", param_num));
        update_params.push(TursoParam::Float(mrp));
        param_num += 1;
    }
    if let Some(d_pct) = discount_pct_opt {
        update_clauses.push(format!("discount_pct = ?{}", param_num));
        update_params.push(TursoParam::Float(d_pct));
        param_num += 1;
    }
    if let Some(n) = args.get("notes").and_then(Value::as_str) {
        update_clauses.push(format!("notes = ?{}", param_num));
        update_params.push(TursoParam::Text(n.to_string()));
        param_num += 1;
    }
    if let Some(an) = args.get("agent_notes").and_then(Value::as_str) {
        update_clauses.push(format!("agent_notes = ?{}", param_num));
        update_params.push(TursoParam::Text(an.to_string()));
        param_num += 1;
    }

    update_params.push(TursoParam::Text(item_id.clone()));
    update_params.push(TursoParam::Text(profile_id.to_string()));

    let sql = format!(
        "UPDATE shop_items SET {} WHERE id = ?{} AND profile_id = ?{}",
        update_clauses.join(", "),
        param_num,
        param_num + 1
    );

    conn.execute(&sql, update_params)
        .await
        .map_err(|e| e.to_string())?;

    let final_price = target_selling_price.unwrap_or(curr_price);
    let final_cost = effective_cost;
    let margin_pct = if final_price > 0.0 && final_cost > 0.0 {
        (((final_price - final_cost) / final_price) * 10000.0).round() / 100.0
    } else {
        0.0
    };

    Ok(json!({
        "status": "success",
        "item_id": item_id,
        "item_name": item_name,
        "sku": sku_str,
        "cost_price": final_cost,
        "selling_price": final_price,
        "mrp": mrp_opt.unwrap_or(curr_mrp),
        "margin_pct": margin_pct,
        "message": format!("Updated pricing for '{}' (SKU: {}): Cost ₹{}, Selling Price ₹{} (Margin: {}%)", item_name, sku_str, final_cost, final_price, margin_pct)
    }))
}

// ── PO Desk Agent Tools (Phase 6 — draft & read only; never approve or post) ──

pub async fn po_list(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let status = args.get("status").and_then(Value::as_str).map(str::trim).filter(|s| !s.is_empty() && *s != "all").map(|s| s.to_string());
    let limit = args.get("limit").and_then(Value::as_i64).unwrap_or(50).clamp(1, 200);
    let mut rows = ctx.user_db
        .query(
            "SELECT d.id, d.doc_number, d.vendor_id, v.name, d.status, d.grand_total, d.doc_date, d.requested_date \
             FROM shop_documents d \
             LEFT JOIN shop_vendors v ON v.id = d.vendor_id AND v.profile_id = d.profile_id \
             WHERE d.profile_id = ?1 AND d.doc_type = 'purchase_order' \
               AND (?2 IS NULL OR d.status = ?2) \
             ORDER BY d.created_at DESC LIMIT ?3",
            turso_params![ctx.profile_id.clone(), status, limit],
        )
        .await
        .map_err(|e| e.to_string())?;
    let mut orders = Vec::new();
    while let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        orders.push(json!({
            "id": r.get::<String>(0).unwrap_or_default(),
            "doc_number": r.get::<String>(1).unwrap_or_default(),
            "vendor_id": r.get::<String>(2).ok(),
            "vendor_name": r.get::<String>(3).ok(),
            "status": r.get::<String>(4).unwrap_or_default(),
            "grand_total": r.get::<f64>(5).unwrap_or(0.0),
            "doc_date": r.get::<i64>(6).unwrap_or(0),
            "requested_date": r.get::<i64>(7).ok(),
        }));
    }
    Ok(json!({ "count": orders.len(), "purchase_orders": orders }))
}

pub async fn po_get(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let po_ref = args.get("po_id").or_else(|| args.get("doc_number")).and_then(Value::as_str)
        .ok_or("Missing required field: po_id")?;
    let mut hrows = ctx.user_db
        .query(
            "SELECT d.id, d.doc_number, d.vendor_id, v.name, d.status, d.grand_total, d.notes, d.doc_date \
             FROM shop_documents d \
             LEFT JOIN shop_vendors v ON v.id = d.vendor_id AND v.profile_id = d.profile_id \
             WHERE d.profile_id = ?1 AND d.doc_type = 'purchase_order' AND (d.id = ?2 OR d.doc_number = ?2) LIMIT 1",
            turso_params![ctx.profile_id.clone(), po_ref.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let header = if let Some(r) = hrows.next().await.map_err(|e| e.to_string())? {
        json!({
            "id": r.get::<String>(0).unwrap_or_default(),
            "doc_number": r.get::<String>(1).unwrap_or_default(),
            "vendor_id": r.get::<String>(2).ok(),
            "vendor_name": r.get::<String>(3).ok(),
            "status": r.get::<String>(4).unwrap_or_default(),
            "grand_total": r.get::<f64>(5).unwrap_or(0.0),
            "notes": r.get::<String>(6).ok(),
            "doc_date": r.get::<i64>(7).unwrap_or(0),
        })
    } else {
        return Err(format!("Purchase order '{}' not found", po_ref));
    };
    let po_id = header["id"].as_str().unwrap_or("").to_string();
    let mut lrows = ctx.user_db
        .query(
            "SELECT l.id, l.item_id, i.name, l.qty, COALESCE(l.qty_fulfilled, 0), COALESCE(l.qty_billed, 0), l.unit_price, l.line_total \
             FROM shop_document_lines l \
             LEFT JOIN shop_items i ON i.id = l.item_id AND i.profile_id = l.profile_id \
             WHERE l.profile_id = ?1 AND l.document_id = ?2 ORDER BY l.sort_order ASC",
            turso_params![ctx.profile_id.clone(), po_id],
        )
        .await
        .map_err(|e| e.to_string())?;
    let mut lines = Vec::new();
    while let Some(r) = lrows.next().await.map_err(|e| e.to_string())? {
        lines.push(json!({
            "id": r.get::<String>(0).unwrap_or_default(),
            "item_id": r.get::<String>(1).unwrap_or_default(),
            "item_name": r.get::<String>(2).ok(),
            "qty": r.get::<f64>(3).unwrap_or(0.0),
            "qty_fulfilled": r.get::<f64>(4).unwrap_or(0.0),
            "qty_billed": r.get::<f64>(5).unwrap_or(0.0),
            "unit_price": r.get::<f64>(6).unwrap_or(0.0),
            "line_total": r.get::<f64>(7).unwrap_or(0.0),
        }));
    }
    Ok(json!({ "header": header, "lines": lines }))
}

pub async fn po_create_draft(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let vendor_id = args.get("vendor_id").and_then(Value::as_str).ok_or("Missing required field: vendor_id")?;
    let raw_lines = args.get("lines").and_then(Value::as_array).filter(|a| !a.is_empty()).ok_or("Missing required field: lines")?;
    let notes = args.get("notes").and_then(Value::as_str).map(|s| s.to_string());
    let doc_number = crate::commands::shop::doc_core::next_doc_number(ctx.user_db, &ctx.profile_id, "purchase_order").await?;
    let doc_id = format!("po_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    let now = chrono::Utc::now().timestamp();
    let mut grand_total = 0.0_f64;
    for l in raw_lines {
        let q = l.get("qty").and_then(Value::as_f64).unwrap_or(1.0);
        let p = l.get("unit_price").and_then(Value::as_f64).unwrap_or(0.0);
        let tx = l.get("tax_rate_pct").and_then(Value::as_f64).unwrap_or(0.0);
        grand_total += q * p * (1.0 + tx / 100.0);
    }
    ctx.user_db.execute(
        "INSERT INTO shop_documents \
         (id, profile_id, user_id, updated_by, doc_type, doc_number, doc_date, vendor_id, channel, status, \
          subtotal, taxable_amt, grand_total, amount_paid, amount_due, notes, source, created_at, updated_at) \
         VALUES (?1, ?2, ?3, ?3, 'purchase_order', ?4, ?5, ?6, 'dashboard', 'draft', ?7, ?7, ?7, 0, ?7, ?8, 'agent', ?5, ?5)",
        turso_params![doc_id.clone(), ctx.profile_id.clone(), ctx.agent_user_id.clone(), doc_number.clone(), now, vendor_id.to_string(), grand_total, notes],
    ).await.map_err(|e| e.to_string())?;
    for (idx, l) in raw_lines.iter().enumerate() {
        let item_id = l.get("item_id").and_then(Value::as_str).ok_or("Each line needs item_id")?;
        let qty = l.get("qty").and_then(Value::as_f64).unwrap_or(1.0);
        let price = l.get("unit_price").and_then(Value::as_f64).unwrap_or(0.0);
        let tax_pct = l.get("tax_rate_pct").and_then(Value::as_f64).unwrap_or(0.0);
        let txb = qty * price;
        let tax_amt = txb * tax_pct / 100.0;
        let line_id = format!("docl_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
        ctx.user_db.execute(
            "INSERT INTO shop_document_lines (id, profile_id, document_id, item_id, qty, unit_price, unit_cost, taxable_amt, tax_rate_pct, tax_amount, line_total, sort_order) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6, ?7, ?8, ?9, ?10, ?11)",
            turso_params![line_id, ctx.profile_id.clone(), doc_id.clone(), item_id.to_string(), qty, price, txb, tax_pct, tax_amt, txb + tax_amt, idx as i64],
        ).await.map_err(|e| e.to_string())?;
    }
    let _ = crate::commands::shop::doc_core::log_doc_event(ctx.user_db, &ctx.profile_id, &doc_id, "created", "agent", Some(&ctx.agent_user_id), None, None, Some("Draft PO created by agent")).await;
    Ok(json!({ "id": doc_id, "doc_number": doc_number, "status": "draft", "grand_total": grand_total }))
}

pub async fn sales_order_create_draft(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let customer_id = args.get("customer_id").and_then(Value::as_str).ok_or("Missing required field: customer_id")?;
    let raw_lines = args.get("lines").and_then(Value::as_array).filter(|a| !a.is_empty()).ok_or("Missing required field: lines")?;
    let customer_po = args.get("customer_po_number").and_then(Value::as_str).map(|s| s.to_string());
    let notes = args.get("notes").and_then(Value::as_str).map(|s| s.to_string());
    let doc_number = crate::commands::shop::doc_core::next_doc_number(ctx.user_db, &ctx.profile_id, "sales_order").await?;
    let doc_id = format!("so_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    let now = chrono::Utc::now().timestamp();
    let mut grand_total = 0.0_f64;
    for l in raw_lines {
        let q = l.get("qty").and_then(Value::as_f64).unwrap_or(1.0);
        let p = l.get("unit_price").and_then(Value::as_f64).unwrap_or(0.0);
        let tx = l.get("tax_rate_pct").and_then(Value::as_f64).unwrap_or(0.0);
        grand_total += q * p * (1.0 + tx / 100.0);
    }
    ctx.user_db.execute(
        "INSERT INTO shop_documents \
         (id, profile_id, user_id, updated_by, doc_type, doc_number, doc_date, customer_id, customer_po_number, \
          channel, service_mode, status, subtotal, taxable_amt, grand_total, amount_paid, amount_due, notes, source, created_at, updated_at) \
         VALUES (?1, ?2, ?3, ?3, 'sales_order', ?4, ?5, ?6, ?7, 'wholesale', 'delivery', 'draft', ?8, ?8, ?8, 0, ?8, ?9, 'agent', ?5, ?5)",
        turso_params![doc_id.clone(), ctx.profile_id.clone(), ctx.agent_user_id.clone(), doc_number.clone(), now, customer_id.to_string(), customer_po, grand_total, notes],
    ).await.map_err(|e| e.to_string())?;
    for (idx, l) in raw_lines.iter().enumerate() {
        let item_id = l.get("item_id").and_then(Value::as_str).ok_or("Each line needs item_id")?;
        let qty = l.get("qty").and_then(Value::as_f64).unwrap_or(1.0);
        let price = l.get("unit_price").and_then(Value::as_f64).unwrap_or(0.0);
        let tax_pct = l.get("tax_rate_pct").and_then(Value::as_f64).unwrap_or(0.0);
        let txb = qty * price;
        let tax_amt = txb * tax_pct / 100.0;
        let line_id = format!("docl_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
        ctx.user_db.execute(
            "INSERT INTO shop_document_lines (id, profile_id, document_id, item_id, qty, unit_price, taxable_amt, tax_rate_pct, tax_amount, line_total, sort_order) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
            turso_params![line_id, ctx.profile_id.clone(), doc_id.clone(), item_id.to_string(), qty, price, txb, tax_pct, tax_amt, txb + tax_amt, idx as i64],
        ).await.map_err(|e| e.to_string())?;
    }
    let _ = crate::commands::shop::doc_core::log_doc_event(ctx.user_db, &ctx.profile_id, &doc_id, "created", "agent", Some(&ctx.agent_user_id), None, None, Some("Draft SO created by agent")).await;
    Ok(json!({ "id": doc_id, "doc_number": doc_number, "status": "draft", "grand_total": grand_total }))
}

pub async fn intake_list(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let status = args.get("status").and_then(Value::as_str).map(str::trim).filter(|s| !s.is_empty() && *s != "all").map(|s| s.to_string());
    let limit = args.get("limit").and_then(Value::as_i64).unwrap_or(50).clamp(1, 200);
    let mut rows = ctx.user_db
        .query(
            "SELECT id, kind, source, status, policy_decision, party_id, document_id, error, created_at \
             FROM shop_intake WHERE profile_id = ?1 AND (?2 IS NULL OR status = ?2) \
             ORDER BY created_at DESC LIMIT ?3",
            turso_params![ctx.profile_id.clone(), status, limit],
        )
        .await
        .map_err(|e| e.to_string())?;
    let mut out = Vec::new();
    while let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        out.push(json!({
            "id": r.get::<String>(0).unwrap_or_default(),
            "kind": r.get::<String>(1).unwrap_or_default(),
            "source": r.get::<String>(2).unwrap_or_default(),
            "status": r.get::<String>(3).unwrap_or_default(),
            "policy_decision": r.get::<String>(4).ok(),
            "party_id": r.get::<String>(5).ok(),
            "document_id": r.get::<String>(6).ok(),
            "error": r.get::<String>(7).ok(),
            "created_at": r.get::<i64>(8).unwrap_or(0),
        }));
    }
    Ok(json!({ "count": out.len(), "items": out }))
}

pub async fn intake_get(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let id = args.get("intake_id").and_then(Value::as_str).ok_or("Missing required field: intake_id")?;
    let mut rows = ctx.user_db
        .query(
            "SELECT id, kind, source, status, extracted_json, prepared_json, warnings_json, party_id, document_id, policy_decision, error \
             FROM shop_intake WHERE profile_id = ?1 AND id = ?2 LIMIT 1",
            turso_params![ctx.profile_id.clone(), id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    if let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        Ok(json!({
            "id": r.get::<String>(0).unwrap_or_default(),
            "kind": r.get::<String>(1).unwrap_or_default(),
            "source": r.get::<String>(2).unwrap_or_default(),
            "status": r.get::<String>(3).unwrap_or_default(),
            "extracted_json": r.get::<String>(4).ok(),
            "prepared_json": r.get::<String>(5).ok(),
            "warnings_json": r.get::<String>(6).unwrap_or_else(|_| "[]".to_string()),
            "party_id": r.get::<String>(7).ok(),
            "document_id": r.get::<String>(8).ok(),
            "policy_decision": r.get::<String>(9).ok(),
            "error": r.get::<String>(10).ok(),
        }))
    } else {
        Err(format!("Intake '{}' not found", id))
    }
}

pub async fn doc_match_check(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let bill_id = args.get("bill_id").and_then(Value::as_str).ok_or("Missing required field: bill_id")?;
    let report = crate::commands::shop::purchasing::match_vendor_bill_inner(
        ctx.user_db,
        &ctx.profile_id,
        bill_id,
    )
    .await?;
    serde_json::to_value(report).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::commands::agents::tools::inbox::contract_tests::start_sqlite_pipeline_server;
    use crate::db::schema;
    use crate::db::user::UserDb;

    #[tokio::test]
    async fn test_shop_create_new_bill_creates_customer_and_persists_media_id() {
        let srv = start_sqlite_pipeline_server();
        let url = format!("http://127.0.0.1:{}", srv.port);
        let user_db = UserDb::connect(&url, "test").await.unwrap();
        let conn = user_db.conn().unwrap();

        schema::provision_all(&conn).await.unwrap();

        let ctx = ToolCtx {
            user_db: &conn,
            profile_id: "p_bill_test".to_string(),
            agent_user_id: "agent".to_string(),
            agent_name: "Shop Agent".to_string(),
            media_attachment_id: Some("media-raw-bill-001".to_string()),
            media_attachment_url: Some("https://cdn.example.com/raw-bill.jpg".to_string()),
        };

        let res = shop_create_new_bill(
            json!({
                "customer_name": "M/S MEGHA ENTERPRISES UDAY PALACE",
                "payment_status": "paid",
                "payment_method": "cash",
                "line_items": [
                    { "item": "Tellzy 40 Tab", "qty": 90, "price": 83.93 }
                ]
            }),
            &ctx,
        )
        .await
        .expect("shop_create_new_bill succeeds");

        let cid = res["customer_id"].as_str().expect("customer_id returned");
        let doc_id = res["document_id"].as_str().expect("document_id returned");
        assert_eq!(res["media_id"], json!("media-raw-bill-001"));

        // Verify shop_customers row actually exists in DB
        let mut cust_rows = conn
            .query(
                "SELECT id, name FROM shop_customers WHERE profile_id = 'p_bill_test' AND id = ?1",
                turso_params![cid],
            )
            .await
            .unwrap();
        let cust_row = cust_rows.next().await.unwrap().expect("customer row must exist in shop_customers");
        assert_eq!(cust_row.get::<String>(0).unwrap(), cid);
        assert_eq!(cust_row.get::<String>(1).unwrap(), "M/S MEGHA ENTERPRISES UDAY PALACE");

        // Verify shop_documents links both customer_id and media_id
        let mut doc_rows = conn
            .query(
                "SELECT customer_id, media_id FROM shop_documents WHERE profile_id = 'p_bill_test' AND id = ?1",
                turso_params![doc_id],
            )
            .await
            .unwrap();
        let doc_row = doc_rows.next().await.unwrap().expect("document row must exist");
        assert_eq!(doc_row.get::<String>(0).unwrap(), cid);
        assert_eq!(doc_row.get::<String>(1).unwrap(), "media-raw-bill-001");

        // Second call with case-insensitive customer name reuses existing customer
        let res2 = shop_create_new_bill(
            json!({
                "customer_name": "m/s megha enterprises uday palace",
                "payment_status": "paid",
                "line_items": [{ "item": "Tellzy 40 Tab", "qty": 1, "price": 83.93 }]
            }),
            &ctx,
        )
        .await
        .unwrap();
        assert_eq!(res2["customer_id"], json!(cid));

        // Walk-in "Counter Sale" must not create a shop_customers row
        let res3 = shop_create_new_bill(
            json!({
                "customer_name": "Counter Sale",
                "payment_status": "paid",
                "line_items": [{ "item": "Tellzy 40 Tab", "qty": 1, "price": 83.93 }]
            }),
            &ctx,
        )
        .await
        .unwrap();
        assert!(res3["customer_id"].is_null());
    }

    #[tokio::test]
    async fn test_receive_purchase_invoice_prevents_duplicates_and_learns_vendor_alias() {
        let srv = start_sqlite_pipeline_server();
        let url = format!("http://127.0.0.1:{}", srv.port);
        let user_db = UserDb::connect(&url, "test").await.unwrap();
        let conn = user_db.conn().unwrap();
        schema::provision_all(&conn).await.unwrap();

        let ctx = ToolCtx {
            user_db: &conn,
            profile_id: "p_dup_test".to_string(),
            agent_user_id: "agent".to_string(),
            agent_name: "Shop Agent".to_string(),
            media_attachment_id: None,
            media_attachment_url: None,
        };

        // Seed canonical product "D.D 25MG VIAL" and "Deecadurabolin 25mg" (and "D.D 50MG VIAL")
        conn.execute(
            "INSERT INTO shop_items (id, profile_id, name, slug, sku, price, cost_price, is_active, archived) \
             VALUES ('item_dd25', 'p_dup_test', 'D.D 25MG VIAL', 'item-dd-25mg', 'DD25SKU001', 252.66, 200.0, 1, 0), \
                    ('item_dd50', 'p_dup_test', 'D.D 50MG VIAL', 'item-dd-50mg', 'DD50SKU001', 508.13, 400.0, 1, 0)",
            turso_params![],
        )
        .await
        .unwrap();

        // 1. Exact normalized match ("D.D 50MG VIAL (ignore read notes)" + "D.D. 25 MG VIAL 1X1ML") must reuse existing SKUs cleanly
        let r1 = inventory_receive_purchase_invoice(
            json!({
                "vendor_name": "Med Supply Co",
                "invoice_number": "INV-101",
                "line_items": [
                    { "item": "D.D. 25 MG VIAL 1X1ML", "quantity": 5, "unit_cost": 205.0 },
                    { "item": "D.D 50MG VIAL (ignore read notes)", "quantity": 3, "unit_cost": 410.0 }
                ]
            }),
            &ctx,
        )
        .await
        .expect("normalized matches should reuse without error");

        let received = r1["items_received"].as_array().unwrap();
        assert_eq!(received[0]["sku"], json!("DD25SKU001"));
        assert_eq!(received[1]["sku"], json!("DD50SKU001"));

        // 2. OCR near-match ("I.D. 25MG VIAL 1X1ML") must trigger NEEDS_PRODUCT_CONFIRMATION and NOT create a duplicate
        let err = inventory_receive_purchase_invoice(
            json!({
                "vendor_name": "Med Supply Co",
                "invoice_number": "INV-102",
                "line_items": [
                    { "item": "I.D. 25MG VIAL 1X1ML", "quantity": 4, "unit_cost": 205.0 }
                ]
            }),
            &ctx,
        )
        .await
        .unwrap_err();
        assert!(err.starts_with("NEEDS_PRODUCT_CONFIRMATION:"), "got: {}", err);
        assert!(err.contains("DD25SKU001"));
        assert!(!err.contains("DD50SKU001"), "25mg must never suggest 50mg candidate");

        // Confirm count of shop_items is still 2 (no orphan/duplicate created)
        let mut cnt_rows = conn
            .query("SELECT COUNT(*) FROM shop_items WHERE profile_id = 'p_dup_test'", turso_params![])
            .await
            .unwrap();
        assert_eq!(cnt_rows.next().await.unwrap().unwrap().get::<i64>(0).unwrap(), 2);

        // 3. Re-running with confirm_create_new: true succeeds when user confirms it is distinct
        let r2 = inventory_receive_purchase_invoice(
            json!({
                "vendor_name": "Med Supply Co",
                "invoice_number": "INV-102",
                "confirm_create_new": true,
                "line_items": [
                    { "item": "I.D. 25MG VIAL 1X1ML", "quantity": 4, "unit_cost": 205.0 }
                ]
            }),
            &ctx,
        )
        .await
        .expect("confirm_create_new should allow creation");
        assert_eq!(r2["items_received"].as_array().unwrap().len(), 1);
    }
}
