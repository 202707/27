# Composio Integration Strategy

## Overview

Composio offers a generous 20K free tool calls/month tier, making it highly suitable for independent users of BusinessKit. While Zernio remains the primary powerhouse for multi-channel publishing, Composio will be introduced as an alternative connection method, specifically aimed at extending BusinessKit's capabilities—most notably for fetching historical social media data.

## Key Objectives

1. **Add Composio as a Connection Type**: Allow users to connect their social accounts (e.g., Instagram, Twitter) using Composio alongside Zernio natively within the BusinessKit `Connections` architecture.
2. **Historical Data Sync**: Utilize Composio's API to fetch historical posts and media (posts that were made natively on the platform, not through BusinessKit).
3. **Save to Local DB**: Map the fetched historical posts to BusinessKit's `social_posts` table so they seamlessly populate the user's dashboard and calendar.

## Technical Plan

### 1. Database & State

- BusinessKit already supports multiple API connections via `connection_id` in the `social_accounts` table.
- A new Composio connection will simply be another row in `social_connections` with `service = 'composio'`.

### 2. UI Updates

- **Accounts Page**: Add a "Connect via Composio" option to the Connect Account panel.
- **Compose Box**: Thanks to the dynamic connection UI, no changes are needed here! The button will automatically show "Publish Now [Composio Icon] [composio1]".

### 3. Backend (Rust Tauri)

- Create an OAuth integration flow for Composio (similar to the existing Zernio implementation).
- Implement a background or manual sync task using Composio's `INSTAGRAM_GET_IG_USER_MEDIA` endpoint.
- Parse the resulting media edges and `INSERT INTO social_posts` to persist historical data locally.

## Relevant Composio Tools

- **`INSTAGRAM_GET_IG_USER_MEDIA`**: Fetches the list of all historical media objects from a connected Instagram Business/Creator account.
- **`INSTAGRAM_GET_IG_MEDIA`**: Fetches detailed insights, comments, and engagement for a specific post.
- **`INSTAGRAM_CREATE_POST` / `INSTAGRAM_POST_IG_USER_MEDIA`**: Available if we ever decide to use Composio as an alternative publishing route.

*Created for later reference when the Zernio setup is 100% complete.*

<https://composio.dev/>
<https://github.com/composiohq/composio/>
