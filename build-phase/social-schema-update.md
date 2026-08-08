CREATE TABLE IF NOT EXISTS social_account_connections (
    social_account_id TEXT NOT NULL,
    connection_id TEXT NOT NULL,

    -- Integration specific IDs (required as per your need)
    integration_profile_id TEXT,
    integration_account_id TEXT,
    
    is_primary INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    
    PRIMARY KEY (social_account_id, connection_id),
    FOREIGN KEY (social_account_id) REFERENCES social_accounts(id) ON DELETE CASCADE,
    FOREIGN KEY (connection_id) REFERENCES connections(id) ON DELETE CASCADE
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_sac_account ON social_account_connections (social_account_id);
CREATE INDEX IF NOT EXISTS idx_sac_connection ON social_account_connections (connection_id);
CREATE INDEX IF NOT EXISTS idx_sac_int_profile ON social_account_connections (integration_profile_id);
CREATE INDEX IF NOT EXISTS idx_sac_int_account ON social_account_connections (integration_account_id);

-- Remove these old columns:
-- zernio_conversation_id TEXT,

-- Add / Replace with:
external_conversation_id TEXT,

-- Remove this:
-- zernio_message_id TEXT,

-- Add this:
external_message_id TEXT,
