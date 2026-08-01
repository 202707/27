// src-tauri/build.rs
// Reads secrets from ../.env AND real process environment variables,
// and emits them as compile-time env vars so option_env!("ENCRYPTION_SECRET")
// picks up the value at build time.
//
// Priority: actual env var > .env file (CI env wins over local .env)
// The .env file is gitignored — never committed to source control.

use std::collections::HashMap;
use std::fs;
use std::path::Path;

fn main() {
    let target_os = std::env::var("CARGO_CFG_TARGET_OS").unwrap_or_default();
    if target_os == "macos" || target_os == "ios" {
        println!("cargo:rustc-link-lib=framework=Security");
    }

    // Secrets we need to bake into the binary
    const SECRETS: &[&str] = &[
        "ENCRYPTION_SECRET",
        "TURSO_DATABASE_URL",
        "TURSO_AUTH_TOKEN",
        "WORKOS_CLIENT_ID",
        "WORKOS_API_KEY",
    ];

    // Step 1: Load ../.env (workspace root) — local dev default
    let mut values: HashMap<String, String> = HashMap::new();
    // Look for .env in the parent directory (project root), and fallback to current directory (src-tauri)
    // because Xcode's User Script Sandboxing blocks reading files outside the target directory.
    // Step 1: Load secrets from both root .env and src-tauri/.env
    let root_env_path = Path::new(env!("CARGO_MANIFEST_DIR")).join("..").join(".env");
    let local_env_path = Path::new(env!("CARGO_MANIFEST_DIR")).join(".env");

    for path in &[root_env_path, local_env_path] {
        if let Ok(contents) = fs::read_to_string(path) {
            for line in contents.lines() {
                let line = line.trim();
                let line = line.trim_matches('\r').trim();
                if line.is_empty() || line.starts_with('#') {
                    continue;
                }
                if let Some((key, val)) = line.split_once('=') {
                    let key = key.trim().to_string();
                    let val = val.trim().trim_matches('"').trim_matches('\'').trim_matches('\r').trim().to_string();
                    if !val.is_empty() {
                        values.insert(key, val);
                    }
                }
            }
        }
    }

    // Step 2: Override with real process env vars (CI/CD takes priority)
    for &key in SECRETS {
        if let Ok(val) = std::env::var(key) {
            if !val.is_empty() {
                values.insert(key.to_string(), val);
            }
        }
    }

    // Emit all collected values as compile-time rustc env vars
    for (key, val) in &values {
        println!("cargo:rustc-env={}={}", key, val);
    }

    // Re-run build.rs when .env or any of the secrets change
    println!("cargo:rerun-if-changed=../.env");
    for &key in SECRETS {
        println!("cargo:rerun-if-env-changed={}", key);
    }

    tauri_build::build()
}
