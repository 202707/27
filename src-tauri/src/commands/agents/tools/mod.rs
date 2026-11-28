// src-tauri/src/commands/agents/tools/mod.rs
//
// The agent's toolbelt. One registry of ToolSpecs, two transports:
//   1. In-app chat (chat.rs's native tool-calling loop) calls `execute()` in-process.
//   2. Desktop CLI parity (stdio JSON-RPC) proxies external CLIs into the SAME `execute()`.
// Both transports produce identical writes — no forked logic per surface.
//
// HARD RULE: every handler takes `&TursoConn` for the active profile's UserDB only.
// Nothing in this file or its submodules may reach CentralConn.
//
// Domain submodules:
//   - shop: inventory_receive_purchase_invoice, inventory_add_stock, inventory_get_levels,
//            invoice_create, invoice_send, shop_create_new_bill
//   - crm: contact_create, contact_update
//   - content: blog_post_create, content_list, content_get, content_update
//   - helpers: common DB lookup, item/vendor resolution, warehouse resolution

pub mod content;
pub mod crm;
pub mod domains;
pub mod helpers;
pub mod inbox;
pub mod pages;
pub mod shop;

use crate::db::turso::TursoConn;
use serde_json::{json, Value};

/// Per-call context. Deliberately does NOT carry a Central connection —
/// that's the enforcement point for Central=never / UserDB=only.
pub struct ToolCtx<'a> {
    pub user_db: &'a TursoConn,
    pub profile_id: String,
    pub agent_user_id: String,
    pub agent_name: String,
    pub media_attachment_id: Option<String>,
    pub media_attachment_url: Option<String>,
}

/// One tool the LLM (or an external CLI over MCP) can discover and call.
/// `input_schema` is plain JSON Schema, shown to the model so it knows how to call it.
#[derive(Debug, Clone)]
pub struct ToolSpec {
    pub name: &'static str,
    pub domain: &'static str,
    pub description: &'static str,
    pub input_schema: Value,
}

/// The full catalog, shared verbatim by chat.rs and future MCP servers for tool discovery.
pub fn registry() -> Vec<ToolSpec> {
    vec![
        ToolSpec {
            name: "inventory_receive_purchase_invoice",
            domain: "shop",
            description: "Receive inventory items from a vendor purchase invoice, vendor bill, or restock shipment. Records a formal Goods Receipt / Purchase document (doc_type='goods_receipt'), auto-creates missing products in shop_items with clean 10-char alphanumeric SKUs (e.g. '7PKFJ7I5ND'), updates item cost prices, selling prices / markup % (shop_items.price), MRP (default_mrp), taxes, packaging, and logs stock ledger movements with movement_type 'purchase'.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "vendor_name": { "type": "string", "description": "Supplier / Vendor company name (e.g. 'Sun Pharma Healthcare', 'Apple Inc.')" },
                    "invoice_number": { "type": "string", "description": "Vendor's invoice or bill number (e.g. 'INV-MED-44021', 'INV-APL-2026-089')" },
                    "invoice_date": { "type": "string", "description": "Invoice date (e.g. '2026-09-11' or ISO date), optional." },
                    "location": { "type": "string", "description": "Warehouse / store name, optional (defaults to Main Warehouse)." },
                    "media_id": { "type": "string", "description": "Associated media/attachment ID from uploaded invoice document, optional (automatically linked if user uploaded an invoice file)." },
                    "default_markup_pct": { "type": "number", "description": "Default markup % applied to cost_price to compute selling price for shop_items.price (e.g. 20 for cost + 20%), optional." },
                    "grand_total": { "type": "number", "description": "Total final invoice payable amount (after discounts and taxes, e.g. 5091.84), optional." },
                    "subtotal": { "type": "number", "description": "Pre-tax/discount subtotal, optional." },
                    "payment_status": { "type": "string", "enum": ["paid", "due", "partial", "confirmed"], "description": "Payment status of the invoice, optional (defaults to 'confirmed' or 'paid' if paid)." },
                    "payment_method": { "type": "string", "description": "Payment method (e.g. 'cash', 'bank_transfer', 'upi', 'credit'), optional." },
                    "payment_terms": { "type": "string", "description": "Payment terms (e.g. 'Net 30', 'Net 15', 'Immediate', 'Due on Receipt'), optional." },
                    "line_items": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "item": { "type": "string", "description": "Item SKU, ID, or product name (e.g. 'URISPAS TAB', 'Apple Mac Mini', '7PKFJ7I5ND')" },
                                "sku": { "type": "string", "description": "Explicit product SKU code if provided on bill, optional." },
                                "quantity": { "type": "number", "description": "Billed quantity received (e.g. 50, 10)" },
                                "free_qty": { "type": "number", "description": "Free scheme quantity (e.g. 5 for 'buy 50 get 5 free'), optional." },
                                "scheme_on": { "type": "number", "description": "Scheme buy criteria quantity (e.g. 10 for buy 10, or 50 for buy 50), optional." },
                                "scheme_free": { "type": "number", "description": "Scheme free criteria quantity (e.g. 1 for get 1 free, or 5 for get 5 free), optional." },
                                "rate": { "type": "number", "description": "Base list price / rate before discounts (e.g. 120.00), optional." },
                                "discount": { "type": "number", "description": "Primary Trade discount % (e.g. 10 for 10%), optional." },
                                "discount2": { "type": "number", "description": "Secondary / Special discount % (e.g. 2 for 2%), optional." },
                                "tax": { "type": "number", "description": "GST / Tax % (e.g. 18 for 18%), optional." },
                                "tax_code": { "type": "string", "description": "Tax code label (e.g. 'GST 18%'), optional." },
                                "unit_cost": { "type": "number", "description": "Net unit cost after discounts/taxes if directly specified, optional." },
                                "selling_price": { "type": "number", "description": "Outward selling price for shop_items.price (e.g. 150.00), optional." },
                                "price": { "type": "number", "description": "Alias for selling_price, optional." },
                                "markup_pct": { "type": "number", "description": "Markup % on cost_price to compute selling price (e.g. 20 for cost + 20%), optional." },
                                "mrp": { "type": "number", "description": "Maximum Retail Price (default_mrp), optional." },
                                "batch_no": { "type": "string", "description": "Batch / Lot number (e.g. 'BATCH-SP991'), optional." },
                                "expiry_date": { "type": "string", "description": "Expiry date, optional." },
                                "pack_size": { "type": "string", "description": "Packaging size (e.g. '10x10', '10 TAB'), optional." },
                                "conversion_factor": { "type": "number", "description": "Units per pack (e.g. 10 tablets per strip), optional." },
                                "hsn_sac_code": { "type": "string", "description": "HSN/SAC code, optional." },
                                "barcode": { "type": "string", "description": "Barcode / EAN / UPC, optional." }
                            },
                            "required": ["item", "quantity"]
                        },
                        "description": "List of items received on the purchase invoice"
                    },
                    "notes": { "type": "string", "description": "Optional notes or comments." }
                },
                "required": ["vendor_name", "line_items"]
            }),
        },
        ToolSpec {
            name: "product_update_pricing",
            domain: "shop",
            description: "Directly update product pricing, selling price (shop_items.price), cost price (shop_items.cost_price), markup percentage, MRP, or discounts for an existing item by SKU, ID, or name.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "sku": { "type": "string", "description": "Item SKU, product name, or ID (e.g. '7PKFJ7I5ND', 'Apple Mac Mini', 'item_...')" },
                    "selling_price": { "type": "number", "description": "New selling price (shop_items.price), optional." },
                    "price": { "type": "number", "description": "Alias for selling_price, optional." },
                    "cost_price": { "type": "number", "description": "New cost / purchase price (shop_items.cost_price), optional." },
                    "markup_pct": { "type": "number", "description": "Markup percentage on cost_price to compute selling price (e.g. 20 for cost + 20%), optional." },
                    "mrp": { "type": "number", "description": "Maximum Retail Price (default_mrp), optional." },
                    "discount_pct": { "type": "number", "description": "Default discount percentage, optional." }
                },
                "required": ["sku"]
            }),
        },
        ToolSpec {
            name: "inventory_add_stock",
            domain: "shop",
            description: "Add or adjust stock quantity for a SKU, product name, or item ID. Use for restocks, counts, or corrections.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "sku": { "type": "string", "description": "Item SKU, product name, or identifier (e.g. 'Apple Mac Mini', '2B4FYFAVIO')" },
                    "quantity_delta": { "type": "number", "description": "Positive to add stock, negative to remove." },
                    "movement_type": { "type": "string", "enum": ["purchase", "adjustment"], "description": "Type of movement: 'purchase' for vendor restock or 'adjustment' for manual count/correction (default: 'adjustment')." },
                    "unit_cost": { "type": "number", "description": "Unit purchase cost if applicable." },
                    "vendor_name": { "type": "string", "description": "Vendor name if this is a purchase." },
                    "invoice_number": { "type": "string", "description": "Invoice reference number if applicable." },
                    "location": { "type": "string", "description": "Optional warehouse name or location tag." }
                },
                "required": ["sku", "quantity_delta"]
            }),
        },
        ToolSpec {
            name: "inventory_get_levels",
            domain: "shop",
            description: "Look up current stock levels, optionally filtered by SKU or category.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "sku": { "type": "string", "description": "Optional SKU or product name to query specific item balance." },
                    "category": { "type": "string", "description": "Optional category name filter." }
                }
            }),
        },
        ToolSpec {
            name: "invoice_create",
            domain: "shop",
            description: "Create and draft a customer sales invoice in the shop billing system.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "customer_name": { "type": "string", "description": "Customer name or company name" },
                    "line_items": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "description": { "type": "string" },
                                "quantity": { "type": "number" },
                                "unit_price": { "type": "number" }
                            },
                            "required": ["description", "quantity", "unit_price"]
                        }
                    },
                    "due_date": { "type": "string", "description": "Due date in YYYY-MM-DD format" }
                },
                "required": ["customer_name", "line_items"]
            }),
        },
        ToolSpec {
            name: "invoice_send",
            domain: "shop",
            description: "Mark a sales invoice as issued and ready for customer dispatch.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "invoice_id": { "type": "string", "description": "Invoice document ID or invoice number (e.g. 'doc_...' or 'INV-0001')" },
                    "recipient_email": { "type": "string", "description": "Customer email to send the invoice notification to" }
                },
                "required": ["invoice_id"]
            }),
        },
        ToolSpec {
            name: "shop_create_new_bill",
            domain: "shop",
            description: "Create a new customer sale bill / sales invoice from natural-language or handwritten-bill input. Accepts product name + qty + custom price + optional discount % per line. Handles two input modes: (1) structured items given by the user directly, (2) parsed from a handwritten bill (e.g. '5 Box Tellzy 40 Tab (1258.83 - 15%) = 5350'). Resolves or auto-creates items, records stock ledger movements (sale), and writes a SAL-NNNN document.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "customer_name": { "type": "string", "description": "Customer name, company, or 'Counter Sale' for walk-in (optional)." },
                    "customer_id":   { "type": "string", "description": "Existing customer ID if known (optional)." },
                    "bill_date":     { "type": "string", "description": "Bill date in YYYY-MM-DD or human format (optional, defaults to today)." },
                    "payment_status": { "type": "string", "enum": ["paid", "due", "credit"], "description": "Payment status: 'paid' (cash/upi received), 'due' (credit/unpaid). Default: 'paid'." },
                    "payment_method": { "type": "string", "description": "Payment method: 'cash', 'upi', 'bank_transfer', 'credit', 'cheque'. Default: 'cash'." },
                    "bill_discount_pct": { "type": "number", "description": "Optional bill-level discount % applied to the total after all line totals (e.g. 5 for 5%)." },
                    "bill_discount_amt": { "type": "number", "description": "Optional flat bill-level discount amount in ₹ (used only if bill_discount_pct is 0)." },
                    "media_id": { "type": "string", "description": "Media/attachment ID if user uploaded a bill image (auto-linked if present)." },
                    "notes": { "type": "string", "description": "Optional bill notes or remarks." },
                    "line_items": {
                        "type": "array",
                        "description": "List of items on this bill. Each line can specify a custom price / rate override instead of the catalog price.",
                        "items": {
                            "type": "object",
                            "properties": {
                                "item":         { "type": "string",  "description": "Product name, SKU, or ID (e.g. 'Tellzy 40 Tab', 'URISPAS TAB')." },
                                "qty":          { "type": "number",  "description": "Quantity to bill (e.g. 5, 10)." },
                                "price":        { "type": "number",  "description": "Custom / override unit selling price for this bill (₹). If omitted, catalog price is used." },
                                "unit_price":   { "type": "number",  "description": "Alias for price." },
                                "rate":         { "type": "number",  "description": "Alias for price (use when user says 'rate 1258.83')." },
                                "discount_pct": { "type": "number",  "description": "Line-level discount % (e.g. 15 for 15% off). Applied to price/rate." },
                                "discount":     { "type": "number",  "description": "Alias for discount_pct." },
                                "extra_discount":{ "type": "number", "description": "Secondary / extra discount % applied after the primary discount." },
                                "tax":          { "type": "number",  "description": "GST / Tax % for this line (e.g. 18). Optional." },
                                "mrp":          { "type": "number",  "description": "MRP for this item, optional." },
                                "sku":          { "type": "string",  "description": "Explicit SKU code if provided on the bill." },
                                "batch_id":     { "type": "string",  "description": "Batch ID if tracking batches, optional." }
                            },
                            "required": ["item", "qty"]
                        }
                    },
                    "notes": { "type": "string", "description": "Optional bill notes or remarks." }
                },
                "required": ["line_items"]
            }),
        },
        ToolSpec {
            name: "contact_create",
            domain: "crm",
            description: "Create a new contact or lead in the CRM.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "name": { "type": "string", "description": "Full name of the contact" },
                    "email": { "type": "string", "description": "Email address" },
                    "phone": { "type": "string", "description": "Phone number" },
                    "tags": { "type": "array", "items": { "type": "string" } }
                },
                "required": ["name"]
            }),
        },
        ToolSpec {
            name: "contact_update",
            domain: "crm",
            description: "Update fields on an existing CRM contact.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "contact_id": { "type": "string", "description": "Contact ID or email address" },
                    "fields": { "type": "object", "description": "Partial fields to update, e.g. { \"email\": \"...\", \"phone\": \"...\", \"company\": \"...\" }" }
                },
                "required": ["contact_id", "fields"]
            }),
        },
        ToolSpec {
            name: "blog_post_create",
            domain: "content",
            description: "Create or publish a rich HTML blog post, newsletter, docs article, guide, or custom CMS entry. NEVER pass Markdown or <h1> in body_html.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "title": { "type": "string", "description": "Title of the blog post, newsletter, doc, or guide" },
                    "body_html": { "type": "string", "description": "Clean semantic HTML body supporting all blocks (<h2>, <h3>, <p>, lists, taskList, tables, pre data-filename, info-card, steps, accordion-group, kbd.tech-kbd, images, video/YouTube embeds). NEVER Markdown or <h1>." },
                    "content_type": { "type": "string", "description": "Target hub slug: 'blog' (default), 'n' (newsletter), 'docs', 'guides', or any user-created custom CMS slug." },
                    "cms_id": { "type": "string", "description": "Optional target CMS UUID (use when bound to a specific or custom CMS hub)." },
                    "collection": { "type": "string", "description": "Collection name, slug, or ID for Docs or Guides (e.g. 'Getting Started', 'API & Integrations')." },
                    "slug": { "type": "string", "description": "Optional custom URL slug (auto-generated & de-duplicated if omitted)." },
                    "excerpt": { "type": "string", "description": "1-2 sentence teaser summary shown in cards and headers." },
                    "ai_summary": { "type": "string", "description": "Concise TL;DR summary rendered in the AI Summary box." },
                    "hero_image_url": { "type": "string", "description": "Optional cover/hero image URL." },
                    "media_id": { "type": "string", "description": "Optional Media Library item ID." },
                    "cta_button_text": { "type": "string", "description": "Optional call-to-action button label." },
                    "cta_button_url": { "type": "string", "description": "Optional call-to-action URL." },
                    "additional_details": {
                        "type": "array",
                        "description": "Optional key/value metadata badges, e.g. [{\"key\": \"Level\", \"value\": \"Beginner\"}]",
                        "items": {
                            "type": "object",
                            "properties": {
                                "key": { "type": "string" },
                                "value": { "type": "string" }
                            }
                        }
                    },
                    "seo_title": { "type": "string", "description": "Optional SEO meta title." },
                    "seo_description": { "type": "string", "description": "Optional SEO meta description." },
                    "seo_keywords": { "type": "string", "description": "Optional comma-separated SEO keywords." },
                    "status": { "type": "string", "enum": ["draft", "publish", "published"], "default": "draft" },
                    "published": { "type": "boolean", "description": "Alternative boolean flag to publish immediately (true) or save as draft (false)." },
                    "hidden": { "type": "boolean", "description": "If true, saves as an unlisted entry hidden from main public listings.", "default": false },
                    "hide_author": { "type": "boolean", "description": "If true, hides the author block on public view.", "default": false }
                },
                "required": ["title", "body_html"]
            }),
        },
        ToolSpec {
            name: "content_list",
            domain: "content",
            description: "List existing blog posts, newsletters, docs, guides, custom hub entries, and collections for the active profile.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "content_type": { "type": "string", "description": "Optional hub slug filter (e.g. 'blog', 'n', 'docs', 'guides', or custom slug)." },
                    "cms_id": { "type": "string", "description": "Optional target CMS UUID filter." },
                    "published_only": { "type": "boolean", "description": "If true, return only published entries.", "default": false },
                    "limit": { "type": "integer", "description": "Maximum rows to return (default 30, max 100)." }
                }
            }),
        },
        ToolSpec {
            name: "content_get",
            domain: "content",
            description: "Fetch full HTML content and metadata for an existing blog post, newsletter, doc, guide, or custom hub entry by ID or slug.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "content_id_or_slug": { "type": "string", "description": "Content ID (e.g. 'post_...') or URL slug." },
                    "content_type": { "type": "string", "description": "Optional hub slug filter ('blog', 'n', 'docs', 'guides', or custom slug) when looking up a shared slug." },
                    "cms_id": { "type": "string", "description": "Optional target CMS UUID filter." }
                },
                "required": ["content_id_or_slug"]
            }),
        },
        ToolSpec {
            name: "content_update",
            domain: "content",
            description: "Update an existing blog post, newsletter, doc, guide, or custom hub entry (HTML body, title, slug, collection, publish status, CTA, SEO, or additional_details).",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "content_id_or_slug": { "type": "string", "description": "Target content ID or URL slug." },
                    "content_type": { "type": "string", "description": "Optional hub slug hint ('blog', 'n', 'docs', 'guides', or custom slug) to disambiguate slug lookup." },
                    "cms_id": { "type": "string", "description": "Optional target CMS UUID hint to disambiguate lookup." },
                    "move_to_content_type": { "type": "string", "description": "Optional target hub slug (e.g. move from 'notes' to 'blog')." },
                    "move_to_cms_id": { "type": "string", "description": "Optional target CMS UUID to move entry into." },
                    "title": { "type": "string" },
                    "slug": { "type": "string" },
                    "body_html": { "type": "string", "description": "Updated clean semantic HTML body (never Markdown or <h1>)." },
                    "collection": { "type": "string", "description": "New collection name, slug, or ID." },
                    "excerpt": { "type": "string" },
                    "ai_summary": { "type": "string" },
                    "hero_image_url": { "type": "string" },
                    "media_id": { "type": "string" },
                    "cta_button_text": { "type": "string" },
                    "cta_button_url": { "type": "string" },
                    "additional_details": { "type": "array", "items": { "type": "object" } },
                    "seo_title": { "type": "string" },
                    "seo_description": { "type": "string" },
                    "seo_keywords": { "type": "string" },
                    "status": { "type": "string", "enum": ["draft", "publish", "published"] },
                    "published": { "type": "boolean" },
                    "hidden": { "type": "boolean" },
                    "hide_author": { "type": "boolean" }
                },
                "required": ["content_id_or_slug"]
            }),
        },
        ToolSpec {
            name: "page_create",
            domain: "pages",
            description: "Create a complete website page or landing page with title, slug, and visual sections. Use native sections by default (sc_navbar, sc_hero, sc_use_cases, sc_workspace, sc_under_the_hood, sc_footer, hero_section, pricing, faq, text). For custom HTML/CSS blocks, use component_create first and pass { 'type': 'custom', 'component_id': id }.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "title": { "type": "string", "description": "Website page title (e.g. 'Home', 'About Us', 'Pricing', 'Services')" },
                    "slug": { "type": "string", "description": "URL slug for the page (e.g. 'home', 'about', 'pricing'), optional" },
                    "excerpt": { "type": "string", "description": "Short summary or meta excerpt for the page, optional" },
                    "sections": {
                        "type": "array",
                        "description": "List of visual section blocks. Common types & data schemas:\n- sc_navbar: { brandName, brandLogoUrl, links: [{label, url}], ctaText, ctaUrl, loginText, loginUrl, bgColor, isSticky }\n- sc_hero: { title, subtitle, primaryButtonText, primaryButtonUrl, secondaryButtonText, secondaryButtonUrl, noteText, githubRepo, bgColor }\n- sc_use_cases: { badgeText, title, subtitle, pillText, tabs: [{id, icon, title, eyebrow, subtitle, headline, body, code}], bgColor }\n- sc_workspace: { badgeText, title, subtitle, stats: [{value, label, description}], overviewTitle, overviewIcon, overviewSubtitle, tabs: [{id, title, subtitle, breadcrumb, code}], bgColor }\n- sc_under_the_hood: { badgeText, title, stats: [{value, label, description}], overviewTitle, overviewIcon, overviewSubtitle, tabs: [{id, title, subtitle, breadcrumb, code}], bgColor }\n- sc_footer: { brandName, brandLogoUrl, brandUrl, tagline, statusText, statusDotColor, columns: [{title, links: [{label, url}]}], copyright, githubUrl, twitterUrl, discordUrl, bgColor }\n- hero_section: { logoUrl, text1, text2, heading, text3, mediaUrl, text4, bgColor, highlightBoxColor }\n- pricing: { title, description, plans: [{offer, title, description, scarcity, price, sale_price, price_text, features: [{key, value}], cta_text, cta_url}], bgColor }\n- faq: { title, description, items: [{question, answer}], bgColor }\n- testimonials: { title, description, items: [{name, role, platform, url, quote, avatar_url, rating}], bgColor }\n- cta_section: { title, h3, description, richtext, buttonText, buttonUrl, bgColor }\n- text: { title, description, htmlContent, bgColor }\n- custom: { component_id: 'comp_...' } (must reference a component created via component_create)",
                        "items": { "type": "object" }
                    },
                    "content": { "type": "string", "description": "Fallback text or markdown if sections is not provided, optional" },
                    "faq": {
                        "type": "array",
                        "description": "Optional FAQ list [{ 'question': '...', 'answer': '...' }]",
                        "items": { "type": "object" }
                    },
                    "seo_title": { "type": "string", "description": "SEO page title, optional" },
                    "seo_description": { "type": "string", "description": "SEO meta description, optional" },
                    "seo_og_image": { "type": "string", "description": "OpenGraph image URL, optional" },
                    "published": { "type": "boolean", "description": "Whether to publish immediately (defaults to false for draft)", "default": false }
                },
                "required": ["title"]
            }),
        },
        ToolSpec {
            name: "page_get",
            domain: "pages",
            description: "Fetch a website page and all its visual sections, faq, and metadata by page ID or slug.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "page_id_or_slug": { "type": "string", "description": "Page ID or slug (e.g. 'about', 'pricing', 'page_xyz')" }
                },
                "required": ["page_id_or_slug"]
            }),
        },
        ToolSpec {
            name: "page_update",
            domain: "pages",
            description: "Update an existing website page's visual sections, title, slug, excerpt, FAQ, SEO metadata, or published status.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "page_id_or_slug": { "type": "string", "description": "Page ID or slug (e.g. 'about', 'pricing', 'page_xyz')" },
                    "title": { "type": "string", "description": "New website page title, optional" },
                    "slug": { "type": "string", "description": "New URL slug, optional" },
                    "excerpt": { "type": "string", "description": "New excerpt or summary, optional" },
                    "sections": {
                        "type": "array",
                        "description": "Updated list of section blocks (see page_create for section schemas)",
                        "items": { "type": "object" }
                    },
                    "faq": {
                        "type": "array",
                        "description": "Updated FAQ items, optional",
                        "items": { "type": "object" }
                    },
                    "published": { "type": "boolean", "description": "Publish (true) or draft (false) status, optional" },
                    "seo_title": { "type": "string", "description": "Updated SEO title, optional" },
                    "seo_description": { "type": "string", "description": "Updated SEO description, optional" },
                    "seo_og_image": { "type": "string", "description": "Updated OpenGraph image URL, optional" }
                },
                "required": ["page_id_or_slug"]
            }),
        },
        ToolSpec {
            name: "page_publish",
            domain: "pages",
            description: "Toggle published or draft status for a website page by ID or slug.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "page_id_or_slug": { "type": "string", "description": "Page ID or slug (e.g. 'about', 'page_xyz')" },
                    "published": { "type": "boolean", "description": "True to publish, false to unpublish/draft (defaults to true)", "default": true }
                },
                "required": ["page_id_or_slug"]
            }),
        },
        ToolSpec {
            name: "page_list",
            domain: "pages",
            description: "List all website pages, URLs, slugs, and publication statuses for the profile.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "published_only": { "type": "boolean", "description": "Filter to only show published pages, optional" }
                }
            }),
        },
        ToolSpec {
            name: "component_create",
            domain: "pages",
            description: "Create a bespoke custom HTML/CSS/JS section component saved in user_components. To make it editable in the Visual Builder, every text element must have `contenteditable=\"true\"` and `data-field=\"fieldName\"`, and buttons/images should have `data-element-type=\"button|image|link\"`. Include `schema` with field types ('text', 'textarea', 'url', 'color', 'image') for full editing in the Section Editor slideover.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "name": { "type": "string", "description": "Component name (e.g. 'ROI Profit Calculator', 'Interactive Timeline', 'Hero Banner')" },
                    "html": { "type": "string", "description": "Complete HTML markup. MUST include `contenteditable=\"true\"` and `data-field=\"...\"` on text elements, and `data-element-type=\"...\"` on interactive elements so they can be edited inline in the Visual Builder." },
                    "css": { "type": "string", "description": "Scoped CSS styles for the component (e.g. `.comp-name { ... }`), optional" },
                    "js": { "type": "string", "description": "Client-side JavaScript interaction logic, optional" },
                    "ts": { "type": "string", "description": "TypeScript / TSX component source if maintaining a Qwik or React component definition, optional" },
                    "schema": {
                        "type": "array",
                        "description": "Form fields for the Section Editor slideover. REQUIRED for full field editing. Array of objects: [{ name: 'title', label: 'Headline', type: 'text' }, { name: 'primaryBtnUrl', label: 'Button URL', type: 'url' }, { name: 'bgColor', label: 'Background Color', type: 'color' }, { name: 'textColor', label: 'Text Color', type: 'color' }]. Supported types: 'text', 'textarea', 'color', 'url', 'image', 'select'.",
                        "items": {
                            "type": "object",
                            "properties": {
                                "name": { "type": "string" },
                                "label": { "type": "string" },
                                "type": { "type": "string", "enum": ["text", "textarea", "color", "url", "image", "select", "boolean"] },
                                "options": { "type": "array", "items": { "type": "string" } }
                            },
                            "required": ["name", "label", "type"]
                        }
                    },
                    "collection": { "type": "string", "description": "Category or collection name (e.g. 'Hero', 'Marketing', 'Widgets', 'Custom'), default 'Custom'" }
                },
                "required": ["name", "html"]
            }),
        },
        ToolSpec {
            name: "component_list",
            domain: "pages",
            description: "List all custom components stored in user_components for the profile.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "collection": { "type": "string", "description": "Optional collection filter, optional" }
                }
            }),
        },
        ToolSpec {
            name: "component_get",
            domain: "pages",
            description: "Fetch a custom component by its ID with full HTML, CSS, and JS source.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "component_id": { "type": "string", "description": "Component ID (e.g. 'comp_xyz')" }
                },
                "required": ["component_id"]
            }),
        },
        ToolSpec {
            name: "page_get_section_schema",
            domain: "pages",
            description: "Inspect JSON schema, data fields, and reference HTML/CSS blueprints for native sections. MANDATORY before designing a custom component: inspect blueprints from the MATCHING native category ('category: \"Content\"' for FAQs/text, 'category: \"Conversion\"' for pricing/CTA, 'category: \"Hero\"' for hero headers, 'category: \"Features\"' for feature tabs/grids, 'category: \"Showcase\"' for split previews, 'category: \"Social Proof\"' for testimonials). Also supports specific 'section_types' or 'theme'.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "category": { "type": "string", "description": "PRIMARY FILTER: Section category to inspect blueprints for ('Hero', 'Features', 'Conversion', 'Content', 'Social Proof', 'Showcase', 'Navigation', 'Footer', or 'list' to see all categories). Returns all native sections in that category." },
                    "section_type": { "type": "string", "description": "Specific section type (e.g. 'sc_hero', 'pricing', 'faq'), comma-separated types, or theme discovery ('themes')." },
                    "section_types": { "type": "array", "items": { "type": "string" }, "description": "Array of specific section types to inspect simultaneously (e.g. ['sc_hero', 'hero_section'])." },
                    "theme": { "type": "string", "description": "Theme name filter (e.g. 'superconsole', 'classic', 'nike', 'tesla', or 'list' to discover all themes)." },
                    "limit": { "type": "number", "description": "Max number of sections to return (e.g. 5). Defaults to returning all matching sections." }
                }
            }),
        },
        ToolSpec {
            name: "system_get_capabilities",
            domain: "system",
            description: "Discover all available BusinessKit platform capabilities, domains, tool counts, and features. Call when the user asks what abilities, tools, or domains exist.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "domain": { "type": "string", "description": "Optional domain filter (e.g. 'shop', 'crm', 'content', 'pages', 'domains')" }
                }
            }),
        },
        ToolSpec {
            name: "domain_list_expiring",
            domain: "domains",
            description: "List tracked domains from my_domains that are expired or expiring within N days (defaults to 30 days). Returns days left, registrar, auto-renew status, renewal price, and notes.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "days": { "type": "number", "description": "Lookahead horizon in days (e.g. 7, 30, 60). Defaults to 30." }
                }
            }),
        },
        ToolSpec {
            name: "domain_set_agent_notes",
            domain: "domains",
            description: "Record agent analysis, recommendation, or renewal reminders into agent_notes on a domain without overwriting user notes.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "id": { "type": "string", "description": "Domain row ID or domain name (e.g. 'dom_xyz' or 'example.com')" },
                    "text": { "type": "string", "description": "Agent analysis or notes to save" }
                },
                "required": ["id", "text"]
            }),
        },
        // ── Inbox Tools ──────────────────────────────────────────────────────────
        ToolSpec {
            name: "inbox_tool_set_category",
            domain: "inbox",
            description: "Classify an email thread into a named category bucket (e.g. 'billing', 'support', 'sales', 'spam').",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "thread_id": { "type": "string", "description": "Thread ID to classify (e.g. 'th_...')" },
                    "category": { "type": "string", "description": "Category label to apply (e.g. 'billing', 'support', 'onboarding', 'spam')" }
                },
                "required": ["thread_id", "category"]
            }),
        },
        ToolSpec {
            name: "inbox_tool_set_state",
            domain: "inbox",
            description: "Transition an email thread state: open → snoozed, closed, or archived (Reply Zero state machine).",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "thread_id": { "type": "string", "description": "Thread ID (e.g. 'th_...')" },
                    "state": { "type": "string", "enum": ["open", "snoozed", "closed", "archived"], "description": "New thread state" }
                },
                "required": ["thread_id", "state"]
            }),
        },
        ToolSpec {
            name: "inbox_tool_add_label",
            domain: "inbox",
            description: "Append a label tag to a thread's label list (non-destructive — existing labels are preserved).",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "thread_id": { "type": "string", "description": "Thread ID" },
                    "label": { "type": "string", "description": "Label to add (e.g. 'vip', 'follow-up', 'escalated')" }
                },
                "required": ["thread_id", "label"]
            }),
        },
        ToolSpec {
            name: "inbox_tool_link_entity",
            domain: "inbox",
            description: "Link an email thread to a CRM entity such as a contact, deal, or order.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "thread_id": { "type": "string", "description": "Thread ID" },
                    "entity_type": { "type": "string", "description": "Entity type (e.g. 'contact', 'deal', 'order', 'ticket')" },
                    "entity_id": { "type": "string", "description": "Entity ID (e.g. 'ct_...', 'deal_...')" }
                },
                "required": ["thread_id", "entity_type", "entity_id"]
            }),
        },
        ToolSpec {
            name: "inbox_tool_draft_reply",
            domain: "inbox",
            description: "Draft an outbound email reply on behalf of the agent. The draft is stored with author='agent' and must be reviewed before sending. Will refuse to act on threads containing suspicious/held messages.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "thread_id": { "type": "string", "description": "Thread ID to reply to" },
                    "mailbox_id": { "type": "string", "description": "Mailbox ID to send from" },
                    "body": { "type": "string", "description": "Email body text (plain text or simple HTML)" },
                    "subject": { "type": "string", "description": "Email subject line (default: 'Re:')" },
                    "to_addrs": { "type": "string", "description": "Comma-separated recipient addresses" }
                },
                "required": ["thread_id", "mailbox_id", "body"]
            }),
        },
        ToolSpec {
            name: "inbox_tool_schedule_send",
            domain: "inbox",
            description: "Schedule a draft message to be sent at a future Unix timestamp (send_after).",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "message_id": { "type": "string", "description": "Draft message ID (msg_...)" },
                    "send_after": { "type": "integer", "description": "Unix timestamp (seconds) when the message should be sent" }
                },
                "required": ["message_id", "send_after"]
            }),
        },
        ToolSpec {
            name: "inbox_tool_archive",
            domain: "inbox",
            description: "Archive an email thread — sets state='archived'. Use after a conversation is fully resolved.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "thread_id": { "type": "string", "description": "Thread ID to archive" }
                },
                "required": ["thread_id"]
            }),
        },
        ToolSpec {
            name: "inbox_tool_extract_verification_code",
            domain: "inbox",
            description: "Extract an OTP, PIN, or verification code from the latest inbound message in a thread. Returns the numeric code string.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "thread_id": { "type": "string", "description": "Thread ID to scan for verification codes" }
                },
                "required": ["thread_id"]
            }),
        },
        ToolSpec {
            name: "inbox_tool_save_attachments",
            domain: "inbox",
            description: "Flag all attachments on a message to be auto-filed into the media library (storage='media'). Call after reviewing a message with attachments you want to keep.",
            input_schema: json!({
                "type": "object",
                "properties": {
                    "message_id": { "type": "string", "description": "Message ID whose attachments should be filed" }
                },
                "required": ["message_id"]
            }),
        },
    ]
}

/// Fast-Path Resolver for explicit slash commands.
/// Returns ONLY the exact tool(s) needed, eliminating context bloat.
pub fn tools_for_slash_command(message: &str) -> Option<Vec<ToolSpec>> {
    let trimmed = message.trim();
    let cmd = trimmed.split_whitespace().next().unwrap_or("");
    let all = registry();

    let target_names: Option<&[&str]> = match cmd {
        "/add-inventory-from-invoice" | "/receive-stock" => Some(&["inventory_receive_purchase_invoice"]),
        "/update-price" | "/set-price" => Some(&["product_update_pricing"]),
        "/check-stock" | "/inventory" => Some(&["inventory_get_levels"]),
        "/adjust-stock" | "/stock-adjustment" => Some(&["inventory_add_stock"]),
        "/create-invoice" | "/bill" => Some(&["invoice_create"]),
        "/send-invoice" => Some(&["invoice_send"]),
        "/create-new-bill" | "/new-bill" | "/sale" => Some(&["shop_create_new_bill"]),
        "/add-contact" | "/create-lead" => Some(&["contact_create"]),
        "/update-contact" => Some(&["contact_update"]),
        "/write-blog" | "/write-newsletter" | "/draft-post" | "/publish-post" => Some(&["blog_post_create"]),
        "/write-docs" | "/write-guide" => Some(&["blog_post_create", "content_list"]),
        "/update-content" => Some(&["content_get", "content_update", "content_list"]),
        "/list-content" => Some(&["content_list"]),
        "/get-content" => Some(&["content_get"]),
        "/seo-audit" => Some(&["content_list", "content_get", "content_update"]),
        "/create-page" => Some(&["page_create", "page_get_section_schema"]),
        "/get-page" => Some(&["page_get"]),
        "/update-page" => Some(&["page_get", "page_update", "page_list", "page_get_section_schema"]),
        "/publish-page" => Some(&["page_publish", "page_list"]),
        "/list-pages" => Some(&["page_list"]),
        "/create-component" => Some(&["component_create", "page_get_section_schema"]),
        "/list-components" => Some(&["component_list"]),
        "/expiring-domains" | "/domains" => Some(&["domain_list_expiring"]),
        "/domain-notes" => Some(&["domain_set_agent_notes"]),
        "/capabilities" | "/tools" | "/help" => Some(&["system_get_capabilities"]),
        _ => None,
    };

    target_names.map(|names| all.into_iter().filter(|t| names.contains(&t.name)).collect())
}

/// Domain-scoped Tool Registry.
/// Filters tool definitions to only the active app domain (plus system discovery).
pub fn registry_for_domain(domain: Option<&str>) -> Vec<ToolSpec> {
    let d = domain.unwrap_or("all").trim().to_lowercase();
    let all = registry();

    if d == "all" || d.is_empty() {
        return all;
    }

    all.into_iter()
        .filter(|t| t.domain == d || t.domain == "system")
        .collect()
}

/// Tool-scoped Registry.
/// Filters tool definitions by exact tool names.
pub fn registry_for_tools(names: &[&str]) -> Vec<ToolSpec> {
    let all = registry();
    all.into_iter()
        .filter(|t| names.contains(&t.name))
        .collect()
}

/// Introspection summary of all platform capabilities.
pub fn capabilities_summary(filter_domain: Option<&str>) -> Value {
    let all = registry();
    let filter = filter_domain.map(|d| d.trim().to_lowercase());

    let domains = vec![
        ("shop", "Shop, inventory restock, purchase invoices, billing, and stock ledger"),
        ("crm", "Customer relationship management, leads, contacts, and outreach"),
        ("content", "Multi-hub CMS content publishing (blog, docs, guides, notes, newsletter, compare, prompts, etc.) with rich TipTap/Docs HTML"),
        ("pages", "Website pages, landing pages, site content, and publishing"),
        ("domains", "Domain portfolio management, RDAP status, expiry tracking, and renewal reminders"),
        ("inbox", "Unified inbox — thread triage, labelling, reply drafting, scheduling, and archiving"),
        ("system", "Platform introspection and agent system utilities"),
    ];

    let mut domain_list = Vec::new();
    for (d_name, d_desc) in domains {
        if let Some(ref f) = filter {
            if f != "all" && f != d_name {
                continue;
            }
        }

        let tools_in_domain: Vec<Value> = all
            .iter()
            .filter(|t| t.domain == d_name)
            .map(|t| {
                json!({
                    "name": t.name,
                    "description": t.description
                })
            })
            .collect();

        domain_list.push(json!({
            "domain": d_name,
            "description": d_desc,
            "tools_count": tools_in_domain.len(),
            "tools": tools_in_domain
        }));
    }

    json!({
        "total_tools": all.len(),
        "domains": domain_list
    })
}

/// Single dispatch point for all tool calls.
pub async fn execute(tool_name: &str, args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    match tool_name {
        "inventory_receive_purchase_invoice" => shop::inventory_receive_purchase_invoice(args, ctx).await,
        "product_update_pricing" => shop::product_update_pricing(args, ctx).await,
        "inventory_add_stock" => shop::inventory_add_stock(args, ctx).await,
        "inventory_get_levels" => shop::inventory_get_levels(args, ctx).await,
        "invoice_create" => shop::invoice_create(args, ctx).await,
        "invoice_send" => shop::invoice_send(args, ctx).await,
        "shop_create_new_bill" => shop::shop_create_new_bill(args, ctx).await,
        "contact_create" => crm::contact_create(args, ctx).await,
        "contact_update" => crm::contact_update(args, ctx).await,
        "blog_post_create" => content::blog_post_create(args, ctx).await,
        "content_list" => content::content_list(args, ctx).await,
        "content_get" => content::content_get(args, ctx).await,
        "content_update" => content::content_update(args, ctx).await,
        "page_create" => pages::page_create(args, ctx).await,
        "page_get" => pages::page_get(args, ctx).await,
        "page_update" => pages::page_update(args, ctx).await,
        "page_publish" => pages::page_publish(args, ctx).await,
        "page_list" => pages::page_list(args, ctx).await,
        "component_create" => pages::component_create(args, ctx).await,
        "component_list" => pages::component_list(args, ctx).await,
        "component_get" => pages::component_get(args, ctx).await,
        "page_get_section_schema" => pages::page_get_section_schema(args, ctx).await,
        "domain_list_expiring" => domains::domain_list_expiring(args, ctx).await,
        "domain_set_agent_notes" => domains::domain_set_agent_notes(args, ctx).await,
        "inbox_tool_set_category" => inbox::inbox_tool_set_category(args, ctx).await,
        "inbox_tool_set_state" => inbox::inbox_tool_set_state(args, ctx).await,
        "inbox_tool_add_label" => inbox::inbox_tool_add_label(args, ctx).await,
        "inbox_tool_link_entity" => inbox::inbox_tool_link_entity(args, ctx).await,
        "inbox_tool_draft_reply" => inbox::inbox_tool_draft_reply(args, ctx).await,
        "inbox_tool_schedule_send" => inbox::inbox_tool_schedule_send(args, ctx).await,
        "inbox_tool_archive" => inbox::inbox_tool_archive(args, ctx).await,
        "inbox_tool_extract_verification_code" => inbox::inbox_tool_extract_verification_code(args, ctx).await,
        "inbox_tool_save_attachments" => inbox::inbox_tool_save_attachments(args, ctx).await,
        "system_get_capabilities" => {
            let dom = args.get("domain").and_then(Value::as_str);
            Ok(capabilities_summary(dom))
        }
        other => Err(format!("Unknown tool: {other}")),
    }
}

// ---------------------------------------------------------------------------
// Unit Tests
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_registry_contains_all_25_tools() {
        let tools = registry();
        assert_eq!(tools.len(), 34);
        let names: Vec<&str> = tools.iter().map(|t| t.name).collect();
        assert!(names.contains(&"inventory_receive_purchase_invoice"));
        assert!(names.contains(&"product_update_pricing"));
        assert!(names.contains(&"inventory_add_stock"));
        assert!(names.contains(&"inventory_get_levels"));
        assert!(names.contains(&"invoice_create"));
        assert!(names.contains(&"invoice_send"));
        assert!(names.contains(&"shop_create_new_bill"));
        assert!(names.contains(&"contact_create"));
        assert!(names.contains(&"contact_update"));
        assert!(names.contains(&"blog_post_create"));
        assert!(names.contains(&"content_list"));
        assert!(names.contains(&"content_get"));
        assert!(names.contains(&"content_update"));
        assert!(names.contains(&"page_create"));
        assert!(names.contains(&"page_get"));
        assert!(names.contains(&"page_update"));
        assert!(names.contains(&"page_publish"));
        assert!(names.contains(&"page_list"));
        assert!(names.contains(&"page_get_section_schema"));
        assert!(names.contains(&"component_create"));
        assert!(names.contains(&"component_list"));
        assert!(names.contains(&"component_get"));
        assert!(names.contains(&"domain_list_expiring"));
        assert!(names.contains(&"domain_set_agent_notes"));
        assert!(names.contains(&"system_get_capabilities"));
    }

    #[test]
    fn test_fast_path_slash_command_resolves_single_tool() {
        let fast = tools_for_slash_command("/add-inventory-from-invoice Apple 5 pcs").unwrap();
        assert_eq!(fast.len(), 1);
        assert_eq!(fast[0].name, "inventory_receive_purchase_invoice");

        let fast_stock = tools_for_slash_command("/check-stock").unwrap();
        assert_eq!(fast_stock.len(), 1);
        assert_eq!(fast_stock[0].name, "inventory_get_levels");

        let fast_page = tools_for_slash_command("/create-page About Us").unwrap();
        let page_names: Vec<&str> = fast_page.iter().map(|t| t.name).collect();
        assert_eq!(page_names, vec!["page_create", "page_get_section_schema"]);

        let fast_comp = tools_for_slash_command("/create-component ROI Calculator").unwrap();
        let comp_names: Vec<&str> = fast_comp.iter().map(|t| t.name).collect();
        assert_eq!(comp_names, vec!["component_create", "page_get_section_schema"]);

        let fast_upd_page = tools_for_slash_command("/update-page home").unwrap();
        assert_eq!(fast_upd_page.len(), 4);

        let fast_pub_page = tools_for_slash_command("/publish-page home").unwrap();
        assert_eq!(fast_pub_page.len(), 2);

        let fast_bill = tools_for_slash_command("/create-new-bill 5 Tellzy 40 Tab 1258.83 -15%").unwrap();
        assert_eq!(fast_bill.len(), 1);
        assert_eq!(fast_bill[0].name, "shop_create_new_bill");

        let fast_sale = tools_for_slash_command("/new-bill").unwrap();
        assert_eq!(fast_sale.len(), 1);
        assert_eq!(fast_sale[0].name, "shop_create_new_bill");

        let fast_blog = tools_for_slash_command("/write-blog Launch announcement").unwrap();
        assert_eq!(fast_blog.len(), 1);
        assert_eq!(fast_blog[0].name, "blog_post_create");

        let fast_nl = tools_for_slash_command("/write-newsletter Weekly Digest").unwrap();
        assert_eq!(fast_nl.len(), 1);
        assert_eq!(fast_nl[0].name, "blog_post_create");

        let fast_post = tools_for_slash_command("/draft-post Launch announcement").unwrap();
        assert_eq!(fast_post.len(), 1);
        assert_eq!(fast_post[0].name, "blog_post_create");

        let fast_docs = tools_for_slash_command("/write-docs Worktree setup").unwrap();
        let docs_names: Vec<&str> = fast_docs.iter().map(|t| t.name).collect();
        assert_eq!(docs_names, vec!["blog_post_create", "content_list"]);

        let fast_upd = tools_for_slash_command("/update-content my-doc").unwrap();
        assert_eq!(fast_upd.len(), 3);

        let fast_seo = tools_for_slash_command("/seo-audit blog").unwrap();
        assert_eq!(fast_seo.len(), 3);
    }

    #[test]
    fn test_domain_filtering() {
        let shop_tools = registry_for_domain(Some("shop"));
        assert_eq!(shop_tools.len(), 8); // 7 shop + 1 system
        assert!(shop_tools.iter().any(|t| t.name == "inventory_receive_purchase_invoice"));
        assert!(shop_tools.iter().any(|t| t.name == "product_update_pricing"));
        assert!(shop_tools.iter().any(|t| t.name == "shop_create_new_bill"));
        assert!(!shop_tools.iter().any(|t| t.name == "contact_create"));

        let crm_tools = registry_for_domain(Some("crm"));
        assert_eq!(crm_tools.len(), 3); // 2 crm + 1 system
        assert!(crm_tools.iter().any(|t| t.name == "contact_create"));

        let content_tools = registry_for_domain(Some("content"));
        assert_eq!(content_tools.len(), 5); // 4 content + 1 system
        assert!(content_tools.iter().any(|t| t.name == "blog_post_create"));
        assert!(content_tools.iter().any(|t| t.name == "content_list"));
        assert!(content_tools.iter().any(|t| t.name == "content_get"));
        assert!(content_tools.iter().any(|t| t.name == "content_update"));

        let pages_tools = registry_for_domain(Some("pages"));
        assert_eq!(pages_tools.len(), 10); // 9 pages + 1 system
        assert!(pages_tools.iter().any(|t| t.name == "page_create"));
        assert!(pages_tools.iter().any(|t| t.name == "page_get"));
        assert!(pages_tools.iter().any(|t| t.name == "page_update"));
    }

    #[test]
    fn test_capabilities_summary() {
        let summary = capabilities_summary(None);
        assert_eq!(summary["total_tools"], 34);
        assert!(summary["domains"].is_array());
    }

    #[test]
    fn test_registry_for_tools() {
        let single = registry_for_tools(&["inventory_receive_purchase_invoice"]);
        assert_eq!(single.len(), 1);
        assert_eq!(single[0].name, "inventory_receive_purchase_invoice");

        let multi = registry_for_tools(&["inventory_receive_purchase_invoice", "contact_create"]);
        assert_eq!(multi.len(), 2);
        let names: Vec<&str> = multi.iter().map(|t| t.name).collect();
        assert!(names.contains(&"inventory_receive_purchase_invoice"));
        assert!(names.contains(&"contact_create"));

        let empty = registry_for_tools(&["non_existent_tool"]);
        assert_eq!(empty.len(), 0);
    }

    #[tokio::test]
    async fn test_in_app_agent_tool_execution() {
        let dummy_conn = crate::db::turso::TursoConn::new("https://dummy.turso.io", "dummy_token");
        let ctx = ToolCtx {
            user_db: &dummy_conn,
            profile_id: "test-profile-123".to_string(),
            agent_user_id: "agent-user-1".to_string(),
            agent_name: "In-App Agent".to_string(),
            media_attachment_id: None,
            media_attachment_url: None,
        };

        // 1. Simulate in-app agent executing system_get_capabilities
        let res = execute("system_get_capabilities", json!({"domain": "shop"}), &ctx).await;
        assert!(res.is_ok(), "system_get_capabilities must succeed");
        let val = res.unwrap();
        assert_eq!(val["domains"][0]["domain"], "shop");
        assert!(val["domains"][0]["tools"].as_array().unwrap().len() > 0);

        // 2. Simulate in-app agent executing another domain in sequence
        let res_content = execute("system_get_capabilities", json!({"domain": "content"}), &ctx).await;
        assert!(res_content.is_ok());
        let val_content = res_content.unwrap();
        assert_eq!(val_content["domains"][0]["domain"], "content");

        // 3. Unknown tool correctly returns error
        let err_res = execute("non_existent_tool", json!({}), &ctx).await;
        assert!(err_res.is_err());
    }
}
