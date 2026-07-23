// src-tauri/src/db/schema/mod.rs

pub mod ads;
pub mod affiliate;
pub mod agents;
pub mod chat_agent;
pub mod community;
pub mod community_triggers;
pub mod content;
pub mod crm;
pub mod email;
pub mod feedback;
pub mod forms;
pub mod gsc;
pub mod jobs;
pub mod links;
pub mod pages;
pub mod product_triggers;
pub mod products;
pub mod review;
pub mod social;
pub mod voice_calls;

#[derive(Clone, Copy)]
pub struct Migration {
    pub id: &'static str,
    pub table: &'static str,
    pub sql: &'static str,
}
