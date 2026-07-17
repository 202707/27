// src-tauri/src/db/schema/mod.rs

pub mod ads;
pub mod affiliate;
pub mod agents;
pub mod community;
pub mod content;
pub mod crm;
pub mod email;
pub mod feedback;
pub mod forms;
pub mod gsc;
pub mod jobs;
pub mod review;
pub mod social;
pub mod chat_agent;
pub mod voice_calls;
pub mod community_triggers;
pub mod product_triggers;
pub mod links;
pub mod pages;
pub mod products;

#[derive(Clone, Copy)]
pub struct Migration {
    pub id: &'static str,
    pub table: &'static str,
    pub sql: &'static str,
}
