//! jobs.rs — Background job manager for long-running PO Desk work
//! Path: src-tauri/src/commands/shop/intake/jobs.rs
//!
//! Keeps the UI responsive and prevents freezing:
//!   - Caps concurrent extractions at 2 via `tokio::sync::Semaphore`.
//!   - Tracks per-job `AtomicBool` cancel flags (like `ChatCancelState`).
//!   - Emits `job:progress`, `job:done`, `job:error` events via Tauri AppHandle.

use serde_json::json;
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tauri::Emitter;
use tokio::sync::{RwLock, Semaphore};
use uuid::Uuid;

pub const MAX_CONCURRENT_EXTRACTIONS: usize = 2;

pub struct JobManager {
    pub extract_sem: Arc<Semaphore>,
    cancels: Arc<RwLock<HashMap<String, Arc<AtomicBool>>>>,
}

impl Default for JobManager {
    fn default() -> Self {
        Self {
            extract_sem: Arc::new(Semaphore::new(MAX_CONCURRENT_EXTRACTIONS)),
            cancels: Arc::new(RwLock::new(HashMap::new())),
        }
    }
}

impl JobManager {
    pub async fn register(&self, prefix: &str) -> (String, Arc<AtomicBool>) {
        let job_id = format!("{}_{}", prefix, &Uuid::new_v4().to_string().replace('-', "")[..12]);
        let flag = Arc::new(AtomicBool::new(false));
        self.cancels.write().await.insert(job_id.clone(), flag.clone());
        (job_id, flag)
    }

    pub async fn cancel(&self, job_id: &str) -> bool {
        if let Some(flag) = self.cancels.read().await.get(job_id) {
            flag.store(true, Ordering::SeqCst);
            return true;
        }
        false
    }

    pub async fn finish(&self, job_id: &str) {
        self.cancels.write().await.remove(job_id);
    }

    pub fn is_cancelled(flag: &AtomicBool) -> bool {
        flag.load(Ordering::SeqCst)
    }
}

pub fn emit_progress(app: &tauri::AppHandle, job_id: &str, stage: &str, pct: u8, message: &str) {
    let _ = app.emit(
        "job:progress",
        json!({
            "job_id": job_id,
            "stage": stage,
            "pct": pct,
            "message": message,
        }),
    );
}

pub fn emit_done(app: &tauri::AppHandle, job_id: &str, payload: serde_json::Value) {
    let _ = app.emit(
        "job:done",
        json!({
            "job_id": job_id,
            "result": payload,
        }),
    );
}

pub fn emit_error(app: &tauri::AppHandle, job_id: &str, error: &str) {
    let _ = app.emit(
        "job:error",
        json!({
            "job_id": job_id,
            "error": error,
        }),
    );
}
