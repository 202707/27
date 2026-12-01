// src-tauri/src/commands/inbox/mod.rs
//
// Inbox command module — Phase N: Unified Inbox (multi-mailbox, threads, messages, rules).
//
// Sub-modules:
//   mailboxes     — CRUD for connected mail accounts
//   threads       — email conversation threads (Reply Zero state machine)
//   messages      — individual inbound/outbound messages and drafts
//   rules         — plain-English triage rules
//   address_rules — allow/block/suppression lists
//   provider      — mailbox connectivity, DNS health, send/receive plumbing
//
// All commands gate on license + active profile and are scoped to profile_id.

pub mod address_rules;
pub mod agent;
pub mod imap;
pub mod mailboxes;
pub mod messages;
pub mod provider;
pub mod rules;
pub mod threads;

pub use address_rules::*;
pub use agent::*;
pub use mailboxes::*;
pub use messages::*;
pub use provider::*;
pub use rules::*;
pub use threads::*;
