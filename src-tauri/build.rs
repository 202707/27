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
    #[cfg(target_os = "macos")]
    println!("cargo:rustc-link-lib=framework=Security");

    // Secrets we need to bake into the binary
    const SECRETS: &[&str] = &[
        "ENCRYPTION_SECRET",
        "TURSO_DATABASE_URL",
        "TURSO_AUTH_TOKEN",
    ];

    // Step 1: Load ../.env (workspace root) — local dev default
    let mut values: HashMap<String, String> = HashMap::new();
    let env_path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join(".env");
    if let Ok(contents) = fs::read_to_string(&env_path) {
        for line in contents.lines() {
            let line = line.trim();
            if line.is_empty() || line.starts_with('#') {
                continue;
            }
            if let Some((key, val)) = line.split_once('=') {
                let key = key.trim().to_string();
                let val = val.trim().trim_matches('"').trim_matches('\'').to_string();
                if !val.is_empty() {
                    values.insert(key, val);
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
