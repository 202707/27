pub mod analytics;
pub mod approval_audit;
pub mod automations;
pub mod bots;
pub mod brand;
pub mod chat;
pub mod cli;
pub mod commands;
pub mod local_runner;
pub mod mcp_server;
pub mod prompts;
pub mod scaffold;
pub mod tasks;
pub mod tools;

// Terminal Mode (PTY) — desktop builds only (no PTY on iOS/Android)
#[cfg(not(any(target_os = "android", target_os = "ios")))]
pub mod pty;

// Re-export all commands and types
pub use analytics::*;
pub use approval_audit::*;
pub use automations::*;
pub use bots::*;
pub use brand::*;
pub use chat::*;
pub use cli::*;
pub use commands::*;
pub use local_runner::*;
pub use mcp_server::*;
pub use prompts::{build_system_prompt, build_system_prompt_with_command};
pub use scaffold::*;
pub use tasks::*;
pub use tools::*;

#[cfg(not(any(target_os = "android", target_os = "ios")))]
pub use pty::*;

