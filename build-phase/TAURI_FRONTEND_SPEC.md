# BusinessKit — Tauri App Frontend UI Spec

> Instruction file for Claude Code. Build the Qwik UI inside the Tauri desktop app phase by phase.
> This is the APP frontend — not the web (CF) frontend. Web frontend is a separate spec later.
> Backend (Rust commands) is complete — all data comes via `invoke()` calls, never fetch/HTTP.

---

## Core Rules

- **Tauri IPC only** — all data via `import { invoke } from '@tauri-apps/api/core'`. No fetch, no routeLoader$, no sharedMap. No HTTP calls to any backend.
- **Qwik patterns** — `component$`, `useSignal`, `useStore`, `useVisibleTask$` for invoke calls (browser-only). Never plain function components.
- **Design system** — use `src/lib/design-system.ts` from the existing web app as the token reference. Copy the CSS vars into `src/global.css`. Never hardcode colors, spacing, or typography.
- **Component reference** — existing `src/components/` in the web app are the UI reference. Rewrite them as Tauri-compatible (replace routeLoader$/routeAction$ with invoke(), remove sharedMap, remove CF Worker assumptions).
- **Flowbite Qwik** — same as web app. `flowbite-qwik` + Tailwind CSS v4.
- **Mobile-first** — even though this is desktop, start with compact layout that scales up.
- **No SSR** — Tauri webview renders purely client-side. No `routeLoader$` needed. All data loaded via `useVisibleTask$` + `invoke()`.
- **Error handling** — every `invoke()` call must handle errors gracefully. Show inline error states, never crash the UI.
- **TypeScript strict** — match types to Rust command return structs exactly.

---

## IPC Pattern (use everywhere)

```typescript
// Standard invoke pattern for all data loading
import { invoke } from '@tauri-apps/api/core';

// In component:
const data = useSignal<Profile | null>(null);
const error = useSignal<string | null>(null);
const loading = useSignal(true);

useVisibleTask$(async () => {
  try {
    data.value = await invoke<Profile>('get_profile', { profileId: activeProfileId });
  } catch (e) {
    error.value = String(e);
  } finally {
    loading.value = false;
  }
});
```

---

## App Route Structure to Create

```
src/
├── routes/
│   ├── layout.tsx              App shell — sidebar + topbar, license gate
│   ├── index.tsx               Redirect to /dashboard
│   ├── login/
│   │   └── index.tsx           WorkOS OAuth login (opens system browser)
│   ├── onboarding/
│   │   └── index.tsx           Connect Turso + org setup (first launch)
│   └── dashboard/
│       ├── index.tsx           Home — org overview, project switcher, quick stats
│       ├── profile/
│       │   └── index.tsx       Profile editor — links, page settings, bio
│       ├── analytics/
│       │   └── index.tsx       Analytics dashboard
│       ├── crm/
│       │   ├── index.tsx       Contacts list
│       │   ├── [id]/
│       │   │   └── index.tsx   Contact detail
│       │   ├── deals/
│       │   │   └── index.tsx   Deals pipeline
│       │   └── tasks/
│       │       └── index.tsx   Tasks list
│       ├── social/
│       │   ├── index.tsx       Social hub
│       │   ├── posts/
│       │   │   └── index.tsx   Posts list + create
│       │   ├── queue/
│       │   │   └── index.tsx   Scheduled queue
│       │   ├── accounts/
│       │   │   └── index.tsx   Connected accounts
│       │   └── analytics/
│       │       └── index.tsx   Social analytics
│       ├── content/
│       │   ├── index.tsx       CMS list (blogs, guides, notes, etc.)
│       │   └── [id]/
│       │       └── index.tsx   Content editor
│       ├── community/
│       │   ├── index.tsx       Community list
│       │   └── [id]/
│       │       └── index.tsx   Community detail — members, posts, events
│       ├── newsletter/
│       │   └── index.tsx       Subscribers + email health
│       ├── store/
│       │   └── index.tsx       Products list + create
│       ├── affiliate/
│       │   └── index.tsx       Affiliate overview
│       ├── agents/
│       │   └── index.tsx       Agent dashboard
│       ├── chat/
│       │   └── index.tsx       Chat UI (streaming)
│       ├── deploy/
│       │   └── index.tsx       CF deploy pipeline UI
│       └── settings/
│           └── index.tsx       Org + profile settings, credentials, billing
```

---

## Phase 1 — App Shell + Auth + Onboarding

**Goal:** App launches, WorkOS login, org loaded, license validated, project switcher working. White screen gone.

### Reference components:
- `src/components/ThinSidebar.tsx` — sidebar nav reference
- `src/components/DashboardNavBar.tsx` — topbar reference
- `src/routes/onboarding/index.tsx` — onboarding flow reference
- `src/routes/login/index.tsx` — login reference

### Tasks:

**1. WorkOS Login (`src/routes/login/index.tsx`)**
- On mount: `invoke('get_license_status')` — if active session exists, redirect to `/dashboard`
- "Sign in with WorkOS" button → `invoke('initiate_workos_login')` — opens system browser via Tauri shell
- Listen for Tauri event `auth:callback` → session stored in Rust → redirect to `/dashboard` or `/onboarding`
- Simple centered layout: BusinessKit logo, sign in button, version number

**2. Onboarding (`src/routes/onboarding/index.tsx`)**
Only shown on first launch (no org connected yet). 3 steps:

Step 1 — Connect Turso:
```typescript
await invoke('connect_user_db', { tursoUrl, tursoToken })
// On success → provision DB automatically → step 2
```

Step 2 — Organization setup:
```typescript
await invoke('create_project', { name, slug })
// Creates org + first profile
```

Step 3 — Optional credentials (SES, OpenAI, Anthropic keys):
```typescript
await invoke('save_credentials', { profileId, credType, value })
```

Reference: `src/routes/onboarding/index.tsx` for step flow and UX.

**3. App Shell (`src/routes/layout.tsx`)**

On mount:
```typescript
const license = await invoke<LicenseStatus>('get_license_status');
const org = await invoke<Organization>('get_organization');
const projects = await invoke<Profile[]>('get_projects');
```

If license inactive → show license expired banner, block all nav except Settings + billing link.

Layout structure:
```
┌─────────────────────────────────────┐
│  Topbar: org name | project switcher | user avatar  │
├──────────┬──────────────────────────┤
│ Sidebar  │  <RouterOutlet />        │
│ (240px)  │                          │
│          │                          │
└──────────┴──────────────────────────┘
```

Sidebar nav items (icons + labels):
```
Dashboard
─────────
Profile
Analytics
─────────
CRM
Social
Content
Community
Newsletter
Store
Affiliate
Agents
Chat
─────────
Deploy
Settings
```

Project switcher in topbar — dropdown showing all profiles from `get_projects()`. On select: `invoke('switch_project', { profileId })` → reload current route data.

Reference: `src/components/ThinSidebar.tsx` for nav structure and active state logic.

**4. Dashboard Home (`src/routes/dashboard/index.tsx`)**
```typescript
const analytics = await invoke('get_analytics_summary', { profileId });
const projects = await invoke('get_projects');
const license = await invoke('get_license_status');
```

Show:
- Welcome card: org name, active project, plan
- Quick stats grid: total links, total products, total subscribers, total contacts
- Recent activity (last 5 analytics events)
- Deploy status card: current version vs latest, deploy button if update available
- Projects list with quick-switch

Reference: existing dashboard home in `src/routes/dashboard/index.tsx` for card layout.

---

## Phase 2 — Profile Editor

**Goal:** Allow users to update their profile information, social links, and profile theme.

### Reference: `src/routes/dashboard/settings/profile/index.tsx`

### IPC calls:
```typescript
invoke('get_profile')
invoke('update_profile', { data })
```

### UI sections:
1. **Profile Info** — avatar upload, username, display name, bio, about. Save button calls `update_profile`.
2. **Social Links** — grid of social inputs (Website, Twitter, Instagram, etc.). Save button calls `update_profile` with JSON serialized `social_links`.
3. **Profile Theme** — background color, card color, border color, pattern selector. Save button calls `update_profile` with JSON serialized `profile_theme`.


---

## Phase 3 — Analytics

**Goal:** Revenue, traffic, link clicks, product performance.

### Reference: `src/routes/dashboard/analytics/index.tsx` (51KB)

### IPC calls:
```typescript
invoke('get_analytics_summary', { profileId })
// Returns: profile_analytics + link_analytics + product_analytics aggregated
```

### UI sections:
1. **Stats row** — total visits, total revenue, total clicks, conversion rate
2. **Traffic chart** — daily visits over 30 days. Use `recharts` (same as web app) or a simple SVG sparkline.
3. **Top links table** — link title, clicks, CTR
4. **Top products table** — product name, sales, revenue
5. **Date range picker** — 7d / 30d / 90d / custom

---

## Phase 4 — CRM

**Goal:** Full contact management, deals pipeline, tasks.

### Reference files:
- `src/routes/dashboard/contacts/index.tsx` (11KB)
- `src/routes/dashboard/contacts/[id]/index.tsx`
- `src/components/contactsx/AddContacts.tsx`
- `src/components/contactsx/AddDeals.tsx`
- `src/components/contactsx/AddTask.tsx`
- `src/components/ContactsDetails.tsx` (17KB)
- `src/components/CrmTabs.tsx`

### IPC calls:
```typescript
invoke('list_contacts', { profileId, filters })
invoke('get_contact', { contactId })
invoke('create_contact', { profileId, data })
invoke('update_contact', { contactId, data })
invoke('archive_contact', { contactId })
invoke('list_deals', { profileId, stageFilter })
invoke('create_deal', { profileId, data })
invoke('update_deal_stage', { dealId, stage })
invoke('list_tasks', { profileId, dueFilter })
invoke('create_task', { data })
invoke('complete_task', { taskId })
invoke('list_notes', { contactId })
invoke('create_note', { contactId, content })
invoke('log_activity', { data })
invoke('list_activities', { contactId })
```

### UI sections:

**Contacts list (`/dashboard/crm/index.tsx`):**
- Search + filter bar
- Table: avatar, name, email, company, last activity, deal count
- "Add contact" button → slide-over modal
- Reference `src/components/contactsx/AddContacts.tsx`

**Contact detail (`/dashboard/crm/[id]/index.tsx`):**
- Header: name, email, company, tags
- Tabs: Overview / Activities / Notes / Deals / Tasks
- Reference `src/components/ContactsDetails.tsx` — same tab structure

**Deals (`/dashboard/crm/deals/index.tsx`):**
- Kanban board: Lead → Qualified → Proposal → Won / Lost columns
- Drag cards between stages → `invoke('update_deal_stage')`
- Reference: search `deals` in `src/routes/dashboard/contacts/deals/index.tsx`

**Tasks (`/dashboard/crm/tasks/index.tsx`):**
- List grouped by: Today / This week / Later / Completed
- Checkbox to complete → `invoke('complete_task')`

---

## Phase 5 — Social Media

**Goal:** Post composer, queue, connected accounts, analytics.

### Reference files:
- `src/routes/dashboard/social/index.tsx`
- `src/routes/dashboard/social/posts/index.tsx`
- `src/routes/dashboard/social/queue/index.tsx`
- `src/routes/dashboard/social/accounts/index.tsx`
- `src/components/SocialTabs.tsx`

### IPC calls:
```typescript
invoke('list_social_accounts', { profileId })
invoke('upsert_social_account', { profileId, platform, tokenData })
invoke('disconnect_social_account', { accountId })
invoke('list_social_posts', { profileId, filters })
invoke('create_social_post', { profileId, data })
invoke('schedule_post', { postId, scheduledAt })
invoke('list_social_queue', { profileId })
invoke('get_social_analytics', { profileId })
invoke('list_social_inbox', { profileId })
invoke('mark_inbox_read', { messageId })
```

### UI sections:
1. **Accounts** — grid of platform cards (Twitter/X, LinkedIn, Instagram, TikTok etc). Connect/disconnect buttons. OAuth opens system browser.
2. **Post composer** — textarea, platform selector (multi-select), schedule toggle, media attach. On submit: `invoke('create_social_post')` or `invoke('schedule_post')`.
3. **Queue** — timeline list of scheduled posts. Edit/delete/publish now actions.
4. **Inbox** — unified social messages/mentions list.
5. **Analytics** — per-platform engagement stats.

---

## Phase 6 — Content (CMS)

**Goal:** Write and manage blogs, guides, notes, docs.

### Reference files:
- `src/routes/dashboard/content/index.tsx`
- `src/routes/dashboard/blogs/index.tsx` (24KB)
- `src/components/ArticleForm.tsx` (32KB)
- `src/components/TipTapEditor.tsx` (20KB) — rich text editor, reuse directly

### IPC calls:
```typescript
invoke('list_content', { profileId, contentType, filters })
invoke('get_content', { entryId })
invoke('create_content', { profileId, contentType, data })
invoke('update_content', { entryId, data })
invoke('publish_content', { entryId })
invoke('unpublish_content', { entryId })
invoke('archive_content', { entryId })
invoke('get_content_analytics', { profileId })
```

### UI sections:
1. **Content list** — tabs: Blog / Guides / Notes / Prompts / Docs. Table with title, status (draft/published), date, views.
2. **Content editor** — TipTap rich text editor (reuse `src/components/TipTapEditor.tsx` directly — no Tauri-specific changes needed). Title, slug, tags, cover image, SEO fields. Publish/unpublish/save draft actions.
3. **Reference `src/components/ArticleForm.tsx`** for field layout.

---

## Phase 7 — Community

**Goal:** Manage community spaces, members, posts, events.

### Reference files:
- `src/routes/dashboard/community/index.tsx`
- `src/routes/dashboard/community/[communityId]/index.tsx`
- `src/components/communityx/` (all 12 components)

### IPC calls:
```typescript
invoke('list_communities', { profileId })
invoke('create_community', { profileId, data })
invoke('list_community_members', { communityId })
invoke('approve_member', { memberId })
invoke('ban_member', { memberId })
invoke('list_community_posts', { communityId, filters })
invoke('get_community_leaderboard', { communityId })
invoke('list_community_events', { communityId })
invoke('create_community_event', { communityId, data })
invoke('get_community_analytics', { communityId })
```

### UI sections:
Reference each file in `src/components/communityx/` directly — same UX, replace data fetching with invoke():
- `CommunityTabs.tsx` → tab nav reuse
- `CommunityMembers.tsx` → member list with approve/ban actions
- `CommunityPostLists.tsx` → post feed
- `CommunityLeaderboards.tsx` → points table
- `CommunityCalendar.tsx` → events calendar
- `CommunityAnalytics.tsx` → analytics view
- `AddCommunityEvent.tsx` → event creation modal

---

## Phase 8 — Newsletter + Subscribers

**Goal:** Subscriber list, email health, topics.

### Reference: `src/routes/dashboard/newsletter/index.tsx` (19KB)

### IPC calls:
```typescript
invoke('list_subscribers', { profileId, filters })
invoke('get_subscriber', { subscriberId })
invoke('import_subscribers', { profileId, csvData })
invoke('block_subscriber', { subscriberId })
invoke('unsubscribe_subscriber', { subscriberId })
invoke('count_active_subscribers', { profileId })
invoke('get_subscriber_events', { subscriberId })
invoke('get_email_health', { profileId })
invoke('list_newsletter_topics', { profileId })
invoke('create_newsletter_topic', { profileId, data })
```

### UI sections:
1. **Subscriber table** — email, status, subscribed date, open rate. Search + filter.
2. **Email health card** — delivery rate, open rate, bounce rate, spam rate.
3. **Import** — CSV upload → `invoke('import_subscribers')`.
4. **Topics** — list of newsletter topics, create new.

---

## Phase 9 — Deploy UI

**Goal:** One-click deploy to user's CF account, version management.

### Reference: no existing web equivalent — new UI.

### IPC calls:
```typescript
invoke('connect_cloudflare', { cfAccountId, cfApiToken })
invoke('check_for_updates')
invoke('get_deployment_status', { profileId })
invoke('deploy_frontend', { profileId, deployMode })
// Listen for Tauri event: 'deploy:progress' → { step, message, percent }
```

### UI sections:

**CF Connection card:**
- CF Account ID input + API Token input
- "Connect" → `invoke('connect_cloudflare')` → validate → show connected state
- Shows: account name, zone, connected status

**Deploy card (per project):**
- Current version badge vs latest version badge
- Deploy mode selector: Project (isolated) / Workspace (shared Worker)
- "Deploy" button → `invoke('deploy_frontend')` → show progress bar
- Listen to `deploy:progress` Tauri events → update progress steps:
  ```
  ✓ Validating CF credentials
  ✓ Downloading latest build
  ✓ Injecting environment variables
  ✓ Uploading to Cloudflare
  ✓ Registering deployment
  ✓ Live at username.businesskit.io
  ```
- Show live URL on success + "Open in browser" button

**Update available banner:**
- Shown on dashboard home if `check_for_updates()` returns newer version
- "Deploy Update" → triggers deploy pipeline

---

## Phase 10 — Settings

**Goal:** Org settings, credentials, billing, appearance.

### Reference: `src/routes/dashboard/settings/index.tsx`

### IPC calls:
```typescript
invoke('get_organization')
invoke('get_credentials', { profileId })
invoke('save_credentials', { profileId, credType, value })
invoke('get_license_status')
invoke('get_billing_portal_url', { orgId })  // opens Paddle portal in system browser
invoke('refresh_license')
```

### UI sections:
1. **Organization** — name, slug, plan badge
2. **Credentials** — API keys: OpenAI, Anthropic, Resend, SES, n8n. Masked input fields. Save per key.
3. **Billing** — plan name, status, expires date. "Manage billing" → opens Paddle portal URL in system browser via Tauri shell open.
4. **Appearance** — light/dark/system theme toggle (stored in localStorage, applies CSS var on `:root`).
5. **Danger zone** — "Disconnect Turso" (clears keychain), "Sign out"

---

## Phase 11 — Remaining Sections (Stub + Wire)

Build these as functional stubs — list + basic CRUD, no advanced UI yet:

| Route | IPC Commands | Reference |
|---|---|---|
| `/dashboard/store` | `get_products`, `create_product`, `update_product` | `src/routes/dashboard/store/` |
| `/dashboard/affiliate` | (affiliate commands from Phase 6 backend) | `src/routes/dashboard/affiliate/` |
| `/dashboard/agents` | (agent commands from Phase 6 backend) | `src/routes/dashboard/agents/` |
| `/dashboard/chat` | Streaming chat via `invoke` + Tauri events | `src/routes/dashboard/chat-agent/` |

---

## Shared Components to Build First

Before any phase — build these shared components. All other phases depend on them:

| Component | Description | Reference |
|---|---|---|
| `AppSidebar.tsx` | Main nav sidebar | `src/components/ThinSidebar.tsx` |
| `AppTopbar.tsx` | Top bar with project switcher | `src/components/DashboardNavBar.tsx` |
| `PageHeader.tsx` | Page title + action button slot | Used everywhere |
| `DataTable.tsx` | Reusable sortable table | Used in CRM, content, subscribers |
| `StatCard.tsx` | Metric card (number + label + trend) | Used in analytics, dashboard |
| `EmptyState.tsx` | Empty list placeholder with CTA | Used everywhere |
| `LoadingSpinner.tsx` | Loading state | Used everywhere |
| `ErrorBanner.tsx` | Inline error display | Used everywhere |
| `SlideOver.tsx` | Slide-in panel for forms/details | Used in CRM, content |
| `Modal.tsx` | Centered modal dialog | Used for confirmations, forms |
| `Badge.tsx` | Status badge (active/draft/error etc) | Used everywhere |

---

## Key Rules for Claude Code

- **Never use `routeLoader$`** — Tauri has no SSR. All data loaded in `useVisibleTask$`.
- **Never use `routeAction$`** — mutations via `invoke()` directly from event handlers.
- **Never use `sharedMap`** — no middleware. Active profile comes from AppState via `invoke('get_organization')` on mount.
- **Never use `fetch()`** — all backend calls go through `invoke()`.
- **`useVisibleTask$` for all invoke calls** — they run browser-side after hydration.
- **Active profile ID** — store in a Qwik context or top-level signal in `layout.tsx`, pass down via props. Don't re-fetch org on every route.
- **Tauri events** — use `listen()` from `@tauri-apps/api/event` for streaming/progress (deploy, chat).
- **TipTap editor** — reuse `src/components/TipTapEditor.tsx` directly. It has no CF Worker dependencies.
- **Design tokens** — copy `src/lib/design-system.ts` CSS vars into app `src/global.css`. All components use these vars.
- **`npm run tauri dev`** to run. `npm run tauri build` for production Mac build.
- **No WorkOS per-user auth in UI** — app session is handled by Rust backend. UI just calls `invoke('get_license_status')` to check if logged in.
