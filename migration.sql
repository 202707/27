-- Migration: Multi-Integration Social Accounts (Zernio -> External)

-- 1. Create the new bridge table
CREATE TABLE IF NOT EXISTS social_account_connections (
    social_account_id TEXT NOT NULL,
    connection_id TEXT NOT NULL,
    external_profile_id TEXT,
    external_account_id TEXT,
    external_user_id TEXT,
    is_primary INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    
    PRIMARY KEY (social_account_id, connection_id),
    FOREIGN KEY (social_account_id) REFERENCES social_accounts(id) ON DELETE CASCADE,
    FOREIGN KEY (connection_id) REFERENCES connections(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sac_account ON social_account_connections (social_account_id);
CREATE INDEX IF NOT EXISTS idx_sac_connection ON social_account_connections (connection_id);
CREATE INDEX IF NOT EXISTS idx_sac_int_profile ON social_account_connections (external_profile_id);
CREATE INDEX IF NOT EXISTS idx_sac_int_account ON social_account_connections (external_account_id);

-- 2. Migrate existing data into the bridge table
INSERT OR IGNORE INTO social_account_connections (
    social_account_id,
    connection_id,
    external_profile_id,
    external_account_id,
    is_primary,
    created_at
)
SELECT 
    id, 
    connection_id, 
    zernio_profile_id, 
    zernio_account_id, 
    1, 
    strftime('%s','now')
FROM social_accounts 
WHERE connection_id IS NOT NULL AND zernio_account_id IS NOT NULL;

-- 3. social_accounts: Add generic integration columns (if needed directly on account, though bridge is preferred)
-- Actually, we'll just drop the old columns as requested using SQLite's ALTER TABLE DROP COLUMN
ALTER TABLE social_accounts DROP COLUMN connection_id;
ALTER TABLE social_accounts DROP COLUMN connection_mode;
ALTER TABLE social_accounts DROP COLUMN zernio_account_id;
ALTER TABLE social_accounts DROP COLUMN zernio_profile_id;

-- 4. social_conversations: Rename zernio_conversation_id -> external_conversation_id
ALTER TABLE social_conversations RENAME COLUMN zernio_conversation_id TO external_conversation_id;

-- 5. social_messages: Rename zernio_message_id -> external_message_id
ALTER TABLE social_messages RENAME COLUMN zernio_message_id TO external_message_id;

-- 6. social_posts: Rename zernio_post_id -> external_post_id, zernio_account_id -> external_account_id
ALTER TABLE social_posts RENAME COLUMN zernio_post_id TO external_post_id;
ALTER TABLE social_posts RENAME COLUMN zernio_account_id TO external_account_id;

-- 7. social_automations: Rename zernio_automation_id -> external_automation_id
ALTER TABLE social_automations RENAME COLUMN zernio_automation_id TO external_automation_id;

-- Re-create indexes for the renamed columns
CREATE INDEX IF NOT EXISTS idx_sp_external_post ON social_posts (external_post_id);
CREATE INDEX IF NOT EXISTS idx_sp_external_account ON social_posts (external_account_id);
CREATE INDEX IF NOT EXISTS idx_social_automations_integration ON social_automations (external_automation_id);
