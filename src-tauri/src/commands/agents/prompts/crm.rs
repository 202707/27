// src-tauri/src/commands/agents/prompts/crm.rs
//
// Prompt directives and command instructions for CRM, Contacts, and Leads domain.

/// CRM domain module prompt.
pub fn crm_domain_prompt() -> &'static str {
    "=== CRM & LEADS MODULE ===\n\
     - Manage contacts, leads, and clients using `contact_create` and `contact_update`.\n\
     ==========================\n\n"
}

/// Commands directory list for CRM domain.
pub fn crm_commands_directory() -> &'static str {
    "- `/add-contact`: Register new client or lead\n\
     - `/update-contact`: Update contact details or tags\n"
}

