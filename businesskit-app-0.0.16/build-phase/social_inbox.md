-- ============================================================================
-- SOCIAL_INBOX
-- Unified inbox for DMs, comments, reviews, mentions, emails, etc.
-- ============================================================================

CREATE TABLE IF NOT EXISTS social_inbox (
    id                    TEXT PRIMARY KEY,

    -- Ownership & Source
    profile_id            TEXT NOT NULL,
    account_id            TEXT NOT NULL,
    inbox_source          TEXT NOT NULL DEFAULT 'zernio',   -- 'zernio' | 'direct' | 'n8n' | 'manual'

    -- Zernio identifiers
    zernio_thread_id      TEXT,
    zernio_message_id     TEXT,

    -- Classification
    type                  TEXT NOT NULL,   -- 'dm' | 'comment' | 'review' | 'mention' | 'email'
    platform              TEXT NOT NULL,

    -- Sender
    sender_platform_id    TEXT,
    sender_username       TEXT,
    sender_display_name   TEXT,
    sender_avatar_url     TEXT,
    sender_profile_url    TEXT,
    sender_follower_count INTEGER,

    -- CRM Integration
    crm_contact_id        TEXT,               -- FK → crm_contacts.id

    -- Post context (for comments/replies)
    post_id               TEXT,               -- FK → social_posts.id
    platform_post_id      TEXT,

    -- Content
    content               TEXT,
    media_urls            TEXT NOT NULL DEFAULT '[]',

    -- Review-specific
    rating                INTEGER,
    review_title          TEXT,

    -- State & Metadata
    status                TEXT NOT NULL DEFAULT 'unread',   -- unread | read | replied | archived | spam
    is_starred            INTEGER NOT NULL DEFAULT 0,
    is_pinned             INTEGER NOT NULL DEFAULT 0,
    sentiment             TEXT,               -- positive | neutral | negative (AI)
    labels                TEXT NOT NULL DEFAULT '[]',

    -- Reply tracking
    reply_content         TEXT,
    replied_at            INTEGER,
    replied_by            TEXT,               -- 'agent' | 'user' | user_id

    -- Threading
    thread_messages       TEXT NOT NULL DEFAULT '[]',
    conversation_id       TEXT,               -- Stable conversation across messages

    -- Agent / Automation
    agent_draft           TEXT,
    agent_sentiment       TEXT,
    agent_suggested_action TEXT,
    agent_processed       INTEGER NOT NULL DEFAULT 0,
    approval_status       TEXT NOT NULL DEFAULT 'auto_sent', -- pending | approved | rejected | auto_sent

    -- Auto-reply tracking
    auto_reply_sent       INTEGER NOT NULL DEFAULT 0,
    auto_reply_automation_id TEXT,
    auto_reply_sent_at    INTEGER,

    -- Assignment & Snooze
    assigned_to           TEXT,
    assigned_at           INTEGER,
    snoozed_until         INTEGER,

    -- Read receipt
    read_at               INTEGER,

    -- Email-specific fields
    email_message_id      TEXT,
    email_thread_id       TEXT,
    email_subject         TEXT,
    email_from            TEXT,
    email_to              TEXT,

    -- Timestamps
    received_at           INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    created_at            INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at            INTEGER NOT NULL DEFAULT (strftime('%s','now'))
);

-- ============================================================================
-- INDEXES (all original + your naming)
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_social_inbox_profile
    ON social_inbox (profile_id, received_at DESC);

CREATE INDEX IF NOT EXISTS idx_social_inbox_account
    ON social_inbox (account_id);

CREATE INDEX IF NOT EXISTS idx_social_inbox_status
    ON social_inbox (profile_id, status);

CREATE INDEX IF NOT EXISTS idx_social_inbox_type
    ON social_inbox (profile_id, type);

CREATE INDEX IF NOT EXISTS idx_social_inbox_platform
    ON social_inbox (profile_id, platform);

CREATE INDEX IF NOT EXISTS idx_social_inbox_crm
    ON social_inbox (crm_contact_id);

CREATE INDEX IF NOT EXISTS idx_social_inbox_thread
    ON social_inbox (zernio_thread_id);

CREATE INDEX IF NOT EXISTS idx_social_inbox_sender
    ON social_inbox (profile_id, sender_platform_id);

CREATE INDEX IF NOT EXISTS idx_social_inbox_platform_post
    ON social_inbox (platform_post_id);

CREATE INDEX IF NOT EXISTS idx_social_inbox_unread
    ON social_inbox (profile_id, status, received_at DESC);

CREATE INDEX IF NOT EXISTS idx_social_inbox_approval
    ON social_inbox (profile_id, approval_status);

CREATE INDEX IF NOT EXISTS idx_social_inbox_conversation
    ON social_inbox (conversation_id, received_at ASC);

CREATE INDEX IF NOT EXISTS idx_social_inbox_assigned
    ON social_inbox (profile_id, assigned_to);

CREATE INDEX IF NOT EXISTS idx_social_inbox_snoozed
    ON social_inbox (profile_id, snoozed_until)
    WHERE snoozed_until IS NOT NULL;

    -- ============================================================================
-- SOCIAL_LABELS
-- Custom tags/labels for social inbox items (per profile)
-- ============================================================================

CREATE TABLE IF NOT EXISTS social_labels (
    id           TEXT PRIMARY KEY,
    profile_id   TEXT NOT NULL,                    -- Scoped to creator/platform profile
    name         TEXT NOT NULL,                    -- e.g. "VIP", "Complaint", "Follow-up"
    color        TEXT NOT NULL DEFAULT '#6366f1',  -- UI color for the label
    icon         TEXT,                             -- Optional emoji or icon name
    usage_count  INTEGER NOT NULL DEFAULT 0,       -- For popularity / suggestions
    created_at   INTEGER NOT NULL DEFAULT (strftime('%s','now'))
);

-- ============================================================================
-- INDEXES
-- ============================================================================

-- Main lookup by profile
CREATE INDEX IF NOT EXISTS idx_social_labels_profile
    ON social_labels (profile_id);

-- Prevent duplicate label names per profile
CREATE UNIQUE INDEX IF NOT EXISTS idx_social_labels_name
    ON social_labels (profile_id, name);
