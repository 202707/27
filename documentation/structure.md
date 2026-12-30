# Documentation Structure

One row per page. Use **Title** and **Slug** exactly. Slugs are unique inside an app and never change after publishing.

**Status** `ready` means the project files show enough to write the page. `needs-confirmation` is a † page: don't write it. Log what's missing in `NEEDS-CONFIRMATION.md` and move on.

A `ready` page still has to be verified in the code before you write it. The source files listed for each app are starting points.

URL pattern: `/docs/{app}/{slug}`. File path: `documentation/content/{app}/{slug}.md`.

---

## Get Started

Folder: `get-started/` · Source: src-tauri/src/commands/auth.rs, profile.rs; README.md

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Get Started | What Is BusinessKit | `what-is-businesskit` | ready |
| 2 | Get Started | Supported Platforms and What Differs | `supported-platforms-what-differs` | ready |
| 3 | Get Started | Install BusinessKit | `install-businesskit` | ready |
| 4 | Your Account | Sign In and Sign Out | `sign-in-sign-out` | ready |
| 5 | Your Account | Create Your First Profile | `create-first-profile` | ready |
| 6 | Your Account | Set Up Your Database for the First Time | `set-up-database-first-time` | ready |
| 7 | Your Account | Open Extra Windows | `open-extra-windows` | ready |

## Apps

Folder: `apps/` · Source: src/routes/apps/index.tsx

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Browse & Install | Browse Apps | `browse-apps` | ready |
| 2 | Browse & Install | Search Apps | `search-apps` | ready |
| 3 | Browse & Install | Switch Between Grid and List View | `switch-between-grid-list-view` | ready |
| 4 | Browse & Install | Install an App | `install-app` | ready |
| 5 | Browse & Install | Upgrade to Unlock Premium Apps | `upgrade-unlock-premium-apps` | ready |
| 6 | Browse & Install | Free Apps (Link in Bio and Store) | `free-apps` | ready |

## Dashboard

Folder: `dashboard/` · Source: src-tauri/src/commands/analytics.rs; src/routes/dashboard/index.tsx

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Overview | Dashboard Analytics | `dashboard-analytics` | ready |

## Shop

Folder: `shop/` · Source: src-tauri/src/commands/shop/ (billing, payments, shift, customers, vendors, price_lists, discounts, reviews)

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Get Started | What Is Shop | `what-is-shop` | ready |
| 2 | Get Started | Install Shop | `install-shop` | ready |
| 3 | Setup | Categories, Brands and Collections | `categories-brands-collections` | ready |
| 4 | Setup | Units of Measure | `units-measure` | ready |
| 5 | Setup | Warehouses | `warehouses` | ready |
| 6 | Setup | Shop Staff | `shop-staff` | ready |
| 7 | Setup | Shop Settings | `shop-settings` | needs-confirmation |
| 8 | Pricing & Discounts | Price Lists and Customer Pricing | `price-lists-customer-pricing` | ready |
| 9 | Pricing & Discounts | Discount Codes | `discount-codes` | ready |
| 10 | Pricing & Discounts | Shop Affiliates | `shop-affiliates` | needs-confirmation |
| 11 | Billing & POS | Invoices and Sales Orders | `invoices-sales-orders` | ready |
| 12 | Billing & POS | Payments on a Bill | `payments-on-bill` | ready |
| 13 | Billing & POS | POS Shifts and Cash Counting | `pos-shifts-cash-counting` | ready |
| 14 | Billing & POS | Print or Download an Invoice | `print-or-download-invoice` | ready |
| 15 | Billing & POS | Try Billing with Demo Bills | `try-billing-with-demo-bills` | ready |
| 16 | Customers & Vendors | Customers and Credit Balances | `customers-credit-balances` | ready |
| 17 | Customers & Vendors | Loyalty Points and Wallets | `loyalty-points-wallets` | ready |
| 18 | Customers & Vendors | Customer Tags and Campaign Audiences | `customer-tags-campaign-audiences` | ready |
| 19 | Customers & Vendors | Vendors and Vendor Items | `vendors-vendor-items` | ready |
| 20 | Reviews | Product Reviews and Replies | `product-reviews-replies` | ready |
| 21 | Reports | Billing and Sales Analytics | `billing-sales-analytics` | ready |
| 22 | Reports | Today's Profit and Item Rate History | `today-profit-item-rate-history` | ready |
| 23 | Storefront | Online Storefront Orders and Shipping | `online-storefront-orders-shipping` | needs-confirmation |
| 24 | Recipes | Bill a Walk-In Customer and Print the Invoice | `bill-walk-in-customer-print-invoice` | ready |
| 25 | Recipes | Sell on Credit and Collect Payment Later | `sell-on-credit-collect-payment-later` | ready |
| 26 | Recipes | Give a Wholesale Customer Their Own Prices | `give-wholesale-customer-own-prices` | ready |
| 27 | Recipes | Launch a Discount Code for a Sale | `launch-discount-code-sale` | ready |
| 28 | Recipes | Turn a Sales Order into an Invoice | `turn-sales-order-into-invoice` | ready |

## Products & Inventory

Folder: `products-inventory/` · Source: src-tauri/src/commands/shop/items.rs, variants.rs, stock.rs

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Products | Products, Services and Bundles | `products-services-bundles` | ready |
| 2 | Products | Variants and Barcodes | `variants-barcodes` | ready |
| 3 | Products | Batches, Expiry and MRP | `batches-expiry-mrp` | ready |
| 4 | Products | Pack Sizes and Scheme Quantities | `pack-sizes-scheme-quantities` | needs-confirmation |
| 5 | Stock | Stock Levels by Warehouse | `stock-levels-by-warehouse` | ready |
| 6 | Stock | Stock Ledger | `stock-ledger` | ready |
| 7 | Stock | Stock Adjustments and Transfers | `stock-adjustments-transfers` | ready |
| 8 | Stock | Goods Receipts (Purchases) | `goods-receipts` | ready |
| 9 | Stock | Reorder Rules and Low-Stock Alerts | `reorder-rules-low-stock-alerts` | ready |
| 10 | Recipes | Receive a Supplier Delivery and Update Selling Prices | `receive-supplier-delivery-update-selling-prices` | ready |
| 11 | Recipes | Reorder Stock Before It Runs Out | `reorder-stock-before-it-runs-out` | ready |
| 12 | Recipes | Count and Correct Your Stock | `count-correct-stock` | ready |

## Restaurant & Café

Folder: `restaurant-cafe/` · Source: src-tauri/src/commands/shop/restaurant.rs

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Floor | Set Up Tables and the Floor Layout | `set-up-tables-floor-layout` | ready |
| 2 | Floor | Take Table Reservations | `take-table-reservations` | ready |
| 3 | Floor | Assign Waiters to Tables | `assign-waiters-tables` | ready |
| 4 | Kitchen | Send Orders to the Kitchen (KOT) | `send-orders-kitchen` | ready |
| 5 | Kitchen | Manage the Kitchen Queue | `manage-kitchen-queue` | ready |
| 6 | Kitchen | Build Recipes | `build-recipes` | ready |
| 7 | Online Orders | Receive Food-Aggregator Orders | `receive-food-aggregator-orders` | needs-confirmation |
| 8 | Recipes | Take a Restaurant Order from Table to Final Bill | `take-restaurant-order-from-table-final-bill` | ready |

## Hotel & Stays

Folder: `hotel-stays/` · Source: src-tauri/src/commands/shop/stays.rs

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Rooms & Rates | Set Up Rooms | `set-up-rooms` | ready |
| 2 | Rooms & Rates | Set Room Rates and Booking Rules | `set-room-rates-booking-rules` | ready |
| 3 | Rooms & Rates | Sync Room Calendars with Booking Sites (iCal) | `sync-room-calendars-with-booking-sites` | ready |
| 4 | Reservations | Manage Stay Reservations | `manage-stay-reservations` | ready |
| 5 | Reservations | Register Booking Guests | `register-booking-guests` | ready |
| 6 | Reservations | Check Guests In and Out | `check-guests-in-out` | ready |
| 7 | Reservations | See Today's Arrivals and Departures | `see-today-arrivals-departures` | ready |
| 8 | Billing | Manage Guest Folios and Settle Bills | `manage-guest-folios-settle-bills` | ready |
| 9 | Insights | Understand Occupancy and Revenue | `understand-occupancy-revenue` | ready |
| 10 | Recipes | Check In a Hotel Guest and Settle Their Stay | `check-in-hotel-guest-settle-stay` | ready |

## Tax

Folder: `tax/` · Source: src-tauri/src/commands/fin/tax.rs, gst.rs, einvoice.rs, eway.rs, tds.rs

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Setup | Choose Your Tax Regime | `choose-tax-regime` | ready |
| 2 | Setup | Set Up Tax Rates | `set-up-tax-rates` | ready |
| 3 | Setup | Set Up HSN and SAC Codes | `set-up-hsn-sac-codes` | needs-confirmation |
| 4 | Returns | GST Returns (GSTR-1 and GSTR-3B) | `gst-returns` | ready |
| 5 | Returns | Vendor Input Tax Credit | `vendor-input-tax-credit` | ready |
| 6 | Returns | VAT Returns and Reverse Charge (UK/EU) | `vat-returns-reverse-charge` | needs-confirmation |
| 7 | Returns | US Sales Tax Rates and Nexus | `us-sales-tax-rates-nexus` | needs-confirmation |
| 8 | Documents | Generate e-Invoices (IRN) | `generate-e-invoices` | needs-confirmation |
| 9 | Documents | Create e-Way Bills | `create-e-way-bills` | needs-confirmation |
| 10 | Documents | Track TDS and TCS | `track-tds-tcs` | ready |
| 11 | Recipes | Prepare Your GST Return from Your Invoices | `prepare-gst-return-from-invoices` | ready |

## Accounts

Folder: `accounts/` · Source: src-tauri/src/commands/fin/ (accounts, journal, bank, expenses, gateway, reports, currency)

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Books | Chart of Accounts | `chart-accounts` | ready |
| 2 | Books | How Invoices Post to the Ledger | `how-invoices-post-ledger` | ready |
| 3 | Books | Journal Entries and Corrections | `journal-entries-corrections` | ready |
| 4 | Banking | Bank Accounts and Statement Import | `bank-accounts-statement-import` | ready |
| 5 | Banking | Match Bank Transactions | `match-bank-transactions` | ready |
| 6 | Banking | Record Expenses | `record-expenses` | ready |
| 7 | Banking | Connect Payment Gateways (Razorpay, Stripe, UPI) | `connect-payment-gateways` | needs-confirmation |
| 8 | Banking | Reconcile Payment Gateway Transactions | `reconcile-payment-gateway-transactions` | ready |
| 9 | Reports | Profit & Loss, Balance Sheet and Trial Balance | `profit-loss-balance-sheet-trial-balance` | ready |
| 10 | Currency | Multi-Currency Invoicing and Exchange Rates | `multi-currency-invoicing-exchange-rates` | ready |
| 11 | Recipes | Close the Month: Reconcile Bank and Gateway Payments | `close-month-reconcile-bank-gateway-payments` | ready |

## Link in Bio

Folder: `link-in-bio/` · Source: src-tauri/src/commands/analytics.rs; src/routes/dashboard/c/links/

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Get Started | What Is Link in Bio | `what-is-link-in-bio` | ready |
| 2 | Pages & Links | Create a Link Page | `create-link-page` | needs-confirmation |
| 3 | Pages & Links | Manage Your Links | `manage-links` | needs-confirmation |
| 4 | Analytics | Read Link and Category Analytics | `read-link-category-analytics` | ready |

## Website

Folder: `website/` · Source: src-tauri/src/commands/deploy.rs; src/routes/dashboard/pages/

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Pages | Edit Your Site Pages | `edit-site-pages` | needs-confirmation |
| 2 | Pages | Page Sliders | `page-sliders` | needs-confirmation |
| 3 | Publish | Connect Cloudflare | `connect-cloudflare` | ready |
| 4 | Publish | Deploy Your Site | `deploy-site` | ready |
| 5 | Publish | Check Deployment Status | `check-deployment-status` | ready |
| 6 | Publish | Cloudflare Edge Caching | `cloudflare-edge-caching` | ready |
| 7 | Analytics | Page Analytics | `page-analytics` | needs-confirmation |

## CRM

Folder: `crm/` · Source: src-tauri/src/commands/crm.rs; src/routes/dashboard/crm/

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Get Started | What Is CRM | `what-is-crm` | ready |
| 2 | Get Started | Open the CRM | `open-crm` | ready |
| 3 | Contacts | Add a Contact | `add-contact` | ready |
| 4 | Contacts | Edit and Delete a Contact | `edit-delete-contact` | ready |
| 5 | Contacts | Browse the Leads Table | `browse-leads-table` | ready |
| 6 | Contacts | Organize Contacts in Groups | `organize-contacts-in-groups` | needs-confirmation |
| 7 | Contacts | Import Contacts | `import-contacts` | needs-confirmation |
| 8 | Deals | Create a Deal | `create-deal` | ready |
| 9 | Deals | Edit and Delete a Deal | `edit-delete-deal` | ready |
| 10 | Deals | Deal Stages | `deal-stages` | needs-confirmation |
| 11 | Follow-Ups | Notes on a Contact or Deal | `notes-on-contact-or-deal` | needs-confirmation |
| 12 | Follow-Ups | Activities and Tasks | `activities-tasks` | needs-confirmation |
| 13 | Follow-Ups | Message Templates | `message-templates` | needs-confirmation |
| 14 | Proposals & Invoices | Send a Proposal | `send-proposal` | needs-confirmation |
| 15 | Proposals & Invoices | Create a CRM Invoice | `create-crm-invoice` | needs-confirmation |
| 16 | Insights | CRM Analytics | `crm-analytics` | needs-confirmation |
| 17 | Recipes | Add a Lead and Open a Deal | `add-lead-open-deal` | ready |

## Social

Folder: `social/` · Source: src-tauri/src/commands/social.rs; src/routes/dashboard/social/

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Accounts | Connect Social Accounts | `connect-social-accounts` | ready |
| 2 | Accounts | Disconnect a Social Account | `disconnect-social-account` | ready |
| 3 | Posts | Compose a Social Post | `compose-social-post` | ready |
| 4 | Posts | Schedule and Queue Posts | `schedule-queue-posts` | ready |
| 5 | Posts | Publish a Post Now | `publish-post-now` | ready |
| 6 | Posts | Delete a Post | `delete-post` | ready |
| 7 | Analytics | Social Analytics | `social-analytics` | needs-confirmation |
| 8 | Recipes | Schedule and Publish a Social Post | `schedule-publish-social-post` | ready |

## Content (CMS)

Folder: `content/` · Source: src-tauri/src/commands/content.rs, media.rs; src/routes/dashboard/content/

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Content Hubs | What Are Content Hubs | `what-are-content-hubs` | ready |
| 2 | Content Hubs | Create and Edit Content | `create-edit-content` | ready |
| 3 | Content Hubs | Format Content with the Rich Text Editor | `format-content-with-rich-text-editor` | ready |
| 4 | Content Hubs | Publish, Unpublish and Archive Content | `publish-unpublish-archive-content` | ready |
| 5 | Content Hubs | Categories and Collections | `categories-collections` | ready |
| 6 | Content Hubs | Content Analytics | `content-analytics` | needs-confirmation |
| 7 | Media Library | Upload and Manage Media | `upload-manage-media` | ready |
| 8 | Media Library | Process Images | `process-images` | ready |

## Blog

Folder: `blog/` · Source: src-tauri/src/commands/content.rs; src/routes/dashboard/content/blog/

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Posts | Write a Blog Post | `write-blog-post` | ready |
| 2 | Posts | Grow Your Audience with Blog Analytics | `grow-audience-with-blog-analytics` | needs-confirmation |

## Newsletter

Folder: `newsletter/` · Source: src/routes/dashboard/content/n/

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Sending | Write and Send a Newsletter | `write-send-newsletter` | needs-confirmation |
| 2 | Sending | Manage Subscribers | `manage-subscribers` | needs-confirmation |
| 3 | Sending | Newsletter Tracking | `newsletter-tracking` | needs-confirmation |

## Notes

Folder: `notes/` · Source: src/routes/dashboard/content/notes/

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Notes | Write and Organize Personal Notes | `write-organize-personal-notes` | ready |

## Docs

Folder: `docs/` · Source: src/routes/dashboard/content/docs/

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Public Documentation | Write and Publish Public Docs | `write-publish-public-docs` | ready |

## Directory

Folder: `directory/` · Source: src/routes/dashboard/content/

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Listings | Build a Directory with Listings | `build-directory-with-listings` | needs-confirmation |

## Chat Agent

Folder: `chat-agent/` · Source: src/routes/dashboard/chat/; schema chat_agent.rs, voice_calls.rs

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Get Started | What Is Chat Agent | `what-is-chat-agent` | ready |
| 2 | Get Started | Install Chat Agent | `install-chat-agent` | ready |
| 3 | Conversations | Read Live Chat Conversations | `read-live-chat-conversations` | needs-confirmation |
| 4 | Voice | Review Voice Call Logs | `review-voice-call-logs` | needs-confirmation |
| 5 | Voice | Voice Call Analytics | `voice-call-analytics` | needs-confirmation |

## Agents

Folder: `agents/` · Source: src-tauri/src/commands/agents/; src/components/agents/

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Get Started | What Are Agents | `what-are-agents` | ready |
| 2 | Get Started | Open the Agent Hub | `open-agent-hub` | ready |
| 3 | Get Started | Hosted, CLI and Terminal Modes Compared | `hosted-cli-terminal-modes-compared` | ready |
| 4 | Get Started | What Works on Mobile | `what-works-on-mobile` | ready |
| 5 | Local CLI Agents | Run Local CLI Agents (Claude, Antigravity, Codex) | `run-local-cli-agents` | ready |
| 6 | Local CLI Agents | Switch the CLI Agent's Model and Effort | `switch-cli-agent-model-effort` | ready |
| 7 | Local CLI Agents | Resume a CLI Session | `resume-cli-session` | ready |
| 8 | Local CLI Agents | Where Agent Files Go | `where-agent-files-go` | ready |
| 9 | Local CLI Agents | Why Agents Don't Ask for Folder Trust | `why-agents-dont-ask-folder-trust` | ready |
| 10 | Built-in Terminal | Work in the Built-in Terminal | `work-in-built-in-terminal` | ready |
| 11 | Built-in Terminal | Manage Terminal Sessions | `manage-terminal-sessions` | ready |
| 12 | Connect External Agents | Use BusinessKit Tools from Another Coding Agent (MCP) | `use-businesskit-tools-from-another-coding-agent` | ready |
| 13 | Chat with Hosted Models | Chat with Hosted AI Models | `chat-with-hosted-ai-models` | ready |
| 14 | Chat with Hosted Models | Add Your LLM Provider Keys | `add-llm-provider-keys` | needs-confirmation |
| 15 | Chat with Hosted Models | Choose a Model and Provider | `choose-model-provider` | needs-confirmation |
| 16 | Chat with Hosted Models | Use Extended Thinking | `use-extended-thinking` | needs-confirmation |
| 17 | Chat with Hosted Models | Attach Media to a Message | `attach-media-message` | needs-confirmation |
| 18 | Chat with Hosted Models | Stop a Running Reply | `stop-running-reply` | ready |
| 19 | Chat with Hosted Models | Pin, Save, Rename and Delete Chats | `pin-save-rename-delete-chats` | ready |
| 20 | Commands & Tools | Use Slash Commands | `use-slash-commands` | ready |
| 21 | Commands & Tools | Create Your Own Slash Commands | `create-own-slash-commands` | ready |
| 22 | Commands & Tools | What Agent Tools Can Do | `what-agent-tools-can-do` | ready |
| 23 | Commands & Tools | See Which Tools Are Available | `see-which-tools-are-available` | ready |
| 24 | Commands & Tools | Keep Agents Away from Account Credentials | `keep-agents-away-from-account-credentials` | ready |
| 25 | Automation & Knowledge | Create Custom Agents | `create-custom-agents` | needs-confirmation |
| 26 | Automation & Knowledge | Run Background Agent Tasks | `run-background-agent-tasks` | needs-confirmation |
| 27 | Automation & Knowledge | Give Agents Memory and a Knowledge Base | `give-agents-memory-knowledge-base` | needs-confirmation |
| 28 | Brand & Usage | Set Your Brand Voice and Business Goals | `set-brand-voice-business-goals` | ready |
| 29 | Brand & Usage | Track Agent Usage and Cost | `track-agent-usage-cost` | ready |
| 30 | Brand & Usage | How Long Chat History Is Kept | `how-long-chat-history-is-kept` | ready |
| 31 | Recipes | Receive Stock by Chatting with an Agent | `receive-stock-by-chatting-with-agent` | ready |
| 32 | Recipes | Bill a Customer with the /bill Command | `bill-customer-with-bill-command` | ready |
| 33 | Recipes | Publish a Blog Post with an Agent | `publish-blog-post-with-agent` | ready |
| 34 | Recipes | Create a Custom Slash Command for a Repeated Task | `create-custom-slash-command-repeated-task` | ready |
| 35 | Recipes | Connect an External Coding Agent to Your Business Data | `connect-external-coding-agent-business-data` | ready |
| 36 | Recipes | Check What Your Agents Cost This Month | `check-what-agents-cost-this-month` | ready |
| 37 | Help | Fix a Missing Terminal on Mobile | `fix-missing-terminal-on-mobile` | ready |
| 38 | Help | Fix a CLI Agent That Won't Start | `fix-cli-agent-that-wont-start` | needs-confirmation |

## Bots

Folder: `bots/` · Source: src/routes/dashboard/agents/bots/; src/components/agents/BotEditorSlideOver.tsx, BotGroupEditorSlideOver.tsx; src-tauri/src/commands/agents/bots.rs

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Get Started & Config | What Are Bots | `what-are-bots` | ready |
| 2 | Get Started & Config | Create Custom Bots | `create-configure-bots` | ready |
| 3 | Get Started & Config | Bot Memory | `bot-memory-and-approvals` | ready |
| 4 | Get Started & Config | Bot Routines | `bot-routines-and-tools` | ready |
| 5 | Groups & Collaboration | Bot Groups | `bot-groups-and-mentions` | ready |
| 6 | Groups & Collaboration | Bot Delegation | `bot-delegation-and-sessions` | ready |

## Artifacts

Folder: `artifacts/` · Source: src/routes/dashboard/artifacts/; src/components/artifacts/; src-tauri/src/commands/artifacts.rs

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Get Started | What Is Artifacts | `what-is-artifacts` | ready |
| 2 | Create | Reports and Slides | `create-reports-and-slides` | ready |
| 3 | Create | Social Carousels | `build-social-carousels` | ready |
| 4 | Create | Video Compositions | `create-video-compositions` | ready |
| 5 | Edit & Export | Edit and Export | `edit-comment-export-artifacts` | ready |
| 6 | Publish & Share | Publish and Share | `publish-share-artifacts` | ready |

## Automations

Folder: `automations/` · Source: src/routes/dashboard/automations/; src/components/automations/; src-tauri/src/commands/agents/automations.rs

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Get Started | What Is Automations | `what-is-automations` | ready |
| 2 | Setup | Cloudflare Worker Setup | `connect-cloudflare-automation-worker` | ready |
| 3 | Templates | Templates and Packs | `use-templates-and-packs` | ready |
| 4 | Workflows | Build Step Workflows | `build-step-workflows` | ready |
| 5 | Run & Monitor | Activate and Runs | `review-activate-run-history` | ready |

## Inbox

Folder: `inbox/` · Source: src/routes/dashboard/inbox/; src/components/inbox/; src-tauri/src/commands/inbox/

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Get Started | What Is Inbox | `what-is-inbox` | ready |
| 2 | Mailboxes | Connect Mailboxes | `connect-mailboxes` | ready |
| 3 | Messages | Triage and States | `triage-folders-states` | ready |
| 4 | Reply Zero | Reply Zero Review | `reply-zero-review-queue` | ready |
| 5 | Rules | Inbox Rules | `inbox-rules-and-filters` | ready |
| 6 | Rules | Address Rules | `address-allow-and-block` | ready |
| 7 | Cleanup | Unsubscriber and Blocker | `unsubscriber-and-cold-blocker` | ready |

## Forms

Folder: `forms/` · Source: src-tauri/src/commands/forms.rs; src/routes/dashboard/forms/

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Get Started | What Is Forms | `what-is-forms` | ready |
| 2 | Get Started | Install the Forms App | `install-forms-app` | ready |
| 3 | Get Started | Build Your First Form | `build-first-form` | ready |
| 4 | Build Forms | Create a Form | `create-form` | ready |
| 5 | Build Forms | Edit and Delete a Form | `edit-delete-form` | ready |
| 6 | Build Forms | Add, Edit and Reorder Questions | `add-edit-reorder-questions` | ready |
| 7 | Build Forms | Question Types | `question-types` | needs-confirmation |
| 8 | Publish & Share | Publish and Unpublish a Form | `publish-unpublish-form` | ready |
| 9 | Publish & Share | Share a Form Link | `share-form-link` | needs-confirmation |
| 10 | Publish & Share | Embed a Form on Your Website | `embed-form-on-website` | needs-confirmation |
| 11 | Responses | View Submissions | `view-submissions` | ready |
| 12 | Responses | Export Submissions | `export-submissions` | needs-confirmation |
| 13 | Responses | Read Form Analytics | `read-form-analytics` | ready |
| 14 | Recipes | Create and Publish a Contact Form | `create-publish-contact-form` | ready |
| 15 | Recipes | Run a Survey and Review the Results | `run-survey-review-results` | ready |
| 16 | Recipes | Take a Form Offline | `take-form-offline` | ready |

## Jobs

Folder: `jobs/` · Source: src-tauri/src/commands/jobs.rs; src/routes/dashboard/jobs/

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Get Started | What Is Jobs | `what-is-jobs` | ready |
| 2 | Get Started | Install the Jobs App | `install-jobs-app` | ready |
| 3 | Get Started | Post Your First Job | `post-first-job` | ready |
| 4 | Job Listings | Create a Job Listing | `create-job-listing` | ready |
| 5 | Job Listings | Edit a Job Listing | `edit-job-listing` | ready |
| 6 | Job Listings | Delete a Job Listing | `delete-job-listing` | ready |
| 7 | Job Listings | Listing Statuses and Visibility | `listing-statuses-visibility` | needs-confirmation |
| 8 | Applications | Review Job Applications | `review-job-applications` | ready |
| 9 | Applications | Move an Application Through Statuses | `move-application-through-statuses` | ready |
| 10 | Applications | Application Statuses | `application-statuses` | needs-confirmation |
| 11 | Applying | Where Candidates Apply | `where-candidates-apply` | needs-confirmation |
| 12 | Applying | Share a Job Listing | `share-job-listing` | needs-confirmation |
| 13 | Analytics | Read Job Analytics | `read-job-analytics` | ready |
| 14 | Recipes | Post a Job and Review Applicants | `post-job-review-applicants` | ready |
| 15 | Recipes | Shortlist, Hire or Reject a Candidate | `shortlist-hire-or-reject-candidate` | ready |
| 16 | Recipes | See Which Listings Get the Most Interest | `see-which-listings-get-most-interest` | ready |

## Community

Folder: `community/` · Source: src-tauri/src/commands/community.rs; src/routes/dashboard/community/

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Get Started | What Is Community | `what-is-community` | ready |
| 2 | Get Started | Install Community | `install-community` | ready |
| 3 | Communities | Create and Publish a Community | `create-publish-community` | ready |
| 4 | Communities | Edit and Delete a Community | `edit-delete-community` | ready |
| 5 | Communities | Spaces and Comments | `spaces-comments` | needs-confirmation |
| 6 | Members | Approve Members | `approve-members` | ready |
| 7 | Members | Ban a Member | `ban-member` | ready |
| 8 | Members | View the Leaderboard | `view-leaderboard` | ready |
| 9 | Posts | Create a Post | `create-post` | ready |
| 10 | Posts | Pin a Post | `pin-post` | ready |
| 11 | Posts | Delete a Post | `delete-post` | ready |
| 12 | Events | Community Events | `community-events` | needs-confirmation |
| 13 | Analytics | Community Analytics | `community-analytics` | ready |

## Store (Digital)

Folder: `store/` · Source: src/routes/dashboard/store/; schema products.rs

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Get Started | What Is Store | `what-is-store` | ready |
| 2 | Get Started | Install Store | `install-store` | ready |
| 3 | Downloads | Sell a Downloadable Product (eBooks, PDFs, templates) | `sell-downloadable-product` | needs-confirmation |
| 4 | Courses | Publish a Multi-Lesson Course | `publish-multi-lesson-course` | needs-confirmation |
| 5 | 1:1 Meetings | Offer a Paid Consultation Call | `offer-paid-consultation-call` | needs-confirmation |
| 6 | Webinars | Host a One-Off Live Webinar | `host-one-off-live-webinar` | needs-confirmation |
| 7 | Services | Offer a Custom Service or Package | `offer-custom-service-or-package` | needs-confirmation |
| 8 | Sponsorships | Sell Sponsored Posts and Shoutouts | `sell-sponsored-posts-shoutouts` | needs-confirmation |
| 9 | Events | Sell Event Tickets and Manage Capacity | `sell-event-tickets-manage-capacity` | needs-confirmation |

## Settings & Account

Folder: `settings-account/` · Source: src-tauri/src/commands/organization.rs, profile.rs, auth.rs; license/; rbac.rs

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Profiles & Organizations | Switch Profiles and Organizations | `switch-profiles-organizations` | ready |
| 2 | Profiles & Organizations | Organizations, Plans and Profile Allocation | `organizations-plans-profile-allocation` | ready |
| 3 | Profiles & Organizations | Edit Your Profile | `edit-profile` | ready |
| 4 | Profiles & Organizations | Invite Team Members | `invite-team-members` | needs-confirmation |
| 5 | Profiles & Organizations | Who Can Open a Profile | `who-can-open-profile` | ready |
| 6 | Profiles & Organizations | Roles and Permissions | `roles-permissions` | needs-confirmation |
| 7 | Plan & License | Activate and Manage Your License | `activate-manage-license` | ready |
| 8 | Plan & License | Update the App | `update-app` | ready |
| 9 | Your Data & Security | How Your Data Is Stored | `how-data-is-stored` | ready |
| 10 | Your Data & Security | Connect Your Own Database | `connect-own-database` | needs-confirmation |
| 11 | Your Data & Security | How Database Setup and Updates Work | `how-database-setup-updates-work` | ready |
| 12 | Your Data & Security | How Credentials Are Protected | `how-credentials-are-protected` | needs-confirmation |
| 13 | Your Data & Security | What Happens When You Sign Out | `what-happens-when-you-sign-out` | ready |
| 14 | Your Data & Security | What Works Offline | `what-works-offline` | needs-confirmation |

## Help

Folder: `help/` · Source: docs/ARCHITECTURE.md; src-tauri/src/commands/auth.rs, profile.rs

| # | Collection | Title | Slug | Status |
| --- | --- | --- | --- | --- |
| 1 | Fix Problems | Fix Sign-In Problems | `fix-sign-in-problems` | ready |
| 2 | Fix Problems | Fix "Access Denied" When Switching Profiles | `fix-access-denied-when-switching-profiles` | ready |
| 3 | Fix Problems | Fix a Profile Stuck on Setup | `fix-profile-stuck-on-setup` | ready |
| 4 | About Your Data | Is My Data Stored on My Device? | `is-data-stored-on-device` | ready |
| 5 | About Your Data | Glossary: Profile, Organization, Central DB, Your Database | `glossary-profile-organization-central-db-database` | ready |
| 6 | Support | Contact Support | `contact-support` | needs-confirmation |
| 7 | Roadmap | Roadmap | `roadmap` | needs-confirmation |
