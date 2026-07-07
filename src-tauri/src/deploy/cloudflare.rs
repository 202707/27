// src-tauri/src/deploy/cloudflare.rs
//
// WHAT:  Cloudflare API client used for the deploy pipeline.
//
// HOW:   Uses `reqwest` to call the official CF REST API v4.
//        All requests carry `Authorization: Bearer {token}` from the user's
//        CF API token — stored in the OS keychain (keyring crate), never on disk.
//
// FLOW (deploy_frontend):
//   1. connect_cloudflare()   → validate token against CF API, store in keychain
//   2. check_for_updates()    → hit GitHub releases API to get latest bundle tag
//   3. deploy_frontend()      → full pipeline:
//        a. Load CF credentials from keychain
//        b. Download latest pre-built Worker bundle from GitHub releases
//        c. Upload Worker script via CF Workers API (multipart form)
//        d. Emit Tauri progress events to frontend throughout
//        e. Register deployment in Central DB via CentralDb::register_deployment()
//
// CF API endpoints used:
//   GET  /user/tokens/verify                                   — validate token
//   GET  /accounts/{id}/workers/scripts/{name}                 — check existing
//   PUT  /accounts/{id}/workers/scripts/{name}                 — upload script
//   POST /accounts/{id}/workers/scripts/{name}/schedules       — (future cron)
//   GET  /accounts/{id}/workers/deployments/by-script/{name}   — deployment status
//   GET  /zones/{zone_id}/custom_hostnames/{id}                — custom domain
//
// Worker naming convention:
//   project mode:   businesskit-{profile_slug}
//   workspace mode: businesskit-{org_slug}
//
// GitHub releases API:
//   GET https://api.github.com/repos/businesskitai/businesskit-frontend/releases/latest

use anyhow::{anyhow, Context, Result};
use serde::{Deserialize, Serialize};

// ── Data types ────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeploymentStatus {
    pub worker_name: String,
    pub current_version: Option<String>,
    pub latest_version: Option<String>,
    pub status: String,           // "pending" | "active" | "failed" | "not_deployed"
    pub deploy_url: Option<String>,
    pub deployed_at: Option<i64>,
    pub update_available: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateInfo {
    pub latest_version: String,
    pub current_version: Option<String>,
    pub update_available: bool,
    pub release_notes: Option<String>,
    pub download_url: String,
}

#[derive(Debug, Deserialize)]
#[allow(dead_code)]
struct CfApiResponse<T> {
    success: bool,
    errors: Vec<CfApiError>,
    result: Option<T>,
}

#[derive(Debug, Deserialize)]
#[allow(dead_code)]
struct CfApiError {
    message: String,
}

#[derive(Debug, Deserialize)]
#[allow(dead_code)]
struct CfTokenVerifyResult {
    id: Option<String>,
    status: Option<String>,
}

#[derive(Debug, Deserialize)]
struct GithubRelease {
    tag_name: String,
    body: Option<String>,
    assets: Vec<GithubAsset>,
}

#[derive(Debug, Deserialize)]
struct GithubAsset {
    name: String,
    browser_download_url: String,
}

// ── CloudflareClient ──────────────────────────────────────────────────────────

pub struct CloudflareClient {
    pub account_id: String,
    api_token: String,
    client: reqwest::Client,
}

impl CloudflareClient {
    pub fn new(account_id: String, api_token: String) -> Self {
        Self {
            account_id,
            api_token,
            client: reqwest::Client::builder()
                .user_agent("BusinessKit-Desktop/1.0")
                .build()
                .expect("Failed to build HTTP client"),
        }
    }

    fn base_url(&self) -> String {
        format!(
            "https://api.cloudflare.com/client/v4/accounts/{}",
            self.account_id
        )
    }

    fn auth_header(&self) -> String {
        format!("Bearer {}", self.api_token)
    }

    // ── Token + account validation ────────────────────────────────────────────

    /// Validate the CF API token against the CF API.
    /// Called by connect_cloudflare before storing credentials.
    pub async fn verify_token(&self) -> Result<bool> {
        let resp = self
            .client
            .get("https://api.cloudflare.com/client/v4/user/tokens/verify")
            .header("Authorization", self.auth_header())
            .send()
            .await
            .context("CF token verify request failed")?;

        if !resp.status().is_success() {
            return Ok(false);
        }

        let body: CfApiResponse<CfTokenVerifyResult> = resp
            .json()
            .await
            .context("CF token verify response parse failed")?;

        Ok(body.success
            && body
                .result
                .and_then(|r| r.status)
                .map(|s| s == "active")
                .unwrap_or(false))
    }

    // ── Worker deployment ─────────────────────────────────────────────────────

    /// Upload a Worker script to the user's CF account.
    /// `script_bytes` = the raw JS/WASM bundle from the downloaded release.
    /// `worker_name`  = businesskit-{slug}
    /// `env_vars`     = injected as CF Worker environment variables binding text
    pub async fn upload_worker(
        &self,
        worker_name: &str,
        script_bytes: Vec<u8>,
        env_vars: &WorkerEnvVars,
    ) -> Result<String> {
        // CF Workers script upload uses multipart/form-data:
        //   Part "worker.js" — content-type: application/javascript
        //   Part "metadata"  — content-type: application/json (bindings etc.)

        let metadata = serde_json::json!({
            "main_module": "index.js",
            "bindings": [
                { "type": "plain_text", "name": "TURSO_URL",    "text": env_vars.turso_url },
                { "type": "plain_text", "name": "TURSO_TOKEN",  "text": env_vars.turso_token },
                { "type": "plain_text", "name": "PROFILE_ID",   "text": env_vars.profile_id },
                { "type": "plain_text", "name": "DEPLOY_MODE",  "text": env_vars.deploy_mode },
            ],
            "compatibility_date": "2024-01-01"
        });

        let form = reqwest::multipart::Form::new()
            .part(
                "metadata",
                reqwest::multipart::Part::bytes(metadata.to_string().into_bytes())
                    .mime_str("application/json")?,
            )
            .part(
                "index.js",
                reqwest::multipart::Part::bytes(script_bytes)
                    .mime_str("application/javascript+module")?,
            );

        let url = format!("{}/workers/scripts/{}", self.base_url(), worker_name);
        let resp = self
            .client
            .put(&url)
            .header("Authorization", self.auth_header())
            .multipart(form)
            .send()
            .await
            .context("CF Worker upload request failed")?;

        if !resp.status().is_success() {
            let status = resp.status();
            let text = resp.text().await.unwrap_or_default();
            return Err(anyhow!("CF Worker upload failed ({status}): {text}"));
        }

        // Return the workers.dev subdomain URL
        Ok(format!(
            "https://{}.{}.workers.dev",
            worker_name, self.account_id
        ))
    }

    /// Get the current deployment state of a named Worker.
    pub async fn get_worker_status(&self, worker_name: &str) -> Result<Option<String>> {
        let url = format!("{}/workers/scripts/{}", self.base_url(), worker_name);
        let resp = self
            .client
            .get(&url)
            .header("Authorization", self.auth_header())
            .send()
            .await
            .context("CF Worker status request failed")?;

        if resp.status().as_u16() == 404 {
            return Ok(None); // Not yet deployed
        }
        if resp.status().is_success() {
            return Ok(Some("active".to_string()));
        }
        Err(anyhow!("CF Worker status check failed: {}", resp.status()))
    }

    // ── Custom hostname (zone-level) ──────────────────────────────────────────

    /// Register a custom hostname on a CF zone (for custom domain deployments).
    /// zone_id is the CF zone ID for the user's domain.
    pub async fn add_custom_hostname(&self, zone_id: &str, hostname: &str) -> Result<String> {
        let url = format!(
            "https://api.cloudflare.com/client/v4/zones/{}/custom_hostnames",
            zone_id
        );
        let body = serde_json::json!({ "hostname": hostname, "ssl": { "method": "http" } });
        let resp = self
            .client
            .post(&url)
            .header("Authorization", self.auth_header())
            .json(&body)
            .send()
            .await
            .context("CF custom hostname request failed")?;

        if !resp.status().is_success() {
            let text = resp.text().await.unwrap_or_default();
            return Err(anyhow!("CF custom hostname failed: {}", text));
        }

        // Return hostname id from response
        let val: serde_json::Value = resp.json().await?;
        val["result"]["id"]
            .as_str()
            .map(|s| s.to_string())
            .ok_or_else(|| anyhow!("CF custom hostname response missing id"))
    }
}

// ── Worker env vars ───────────────────────────────────────────────────────────

#[derive(Debug, Clone)]
pub struct WorkerEnvVars {
    pub turso_url: String,
    pub turso_token: String,
    pub profile_id: String,
    pub deploy_mode: String,       // "project" | "workspace"
}

// ── GitHub releases helper ────────────────────────────────────────────────────

/// Check the latest published release from the BusinessKit frontend repo.
/// Returns (tag, download_url, release_notes).
pub async fn get_latest_release(client: &reqwest::Client) -> Result<(String, String, Option<String>)> {
    let resp = client
        .get("https://api.github.com/repos/businesskitai/businesskit-frontend/releases/latest")
        .header("User-Agent", "BusinessKit-Desktop/1.0")
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .context("GitHub releases request failed")?;

    if !resp.status().is_success() {
        return Err(anyhow!(
            "GitHub releases API returned {}",
            resp.status()
        ));
    }

    let release: GithubRelease = resp.json().await.context("GitHub releases parse failed")?;

    // Find the .js or .zip bundle asset
    let asset = release
        .assets
        .into_iter()
        .find(|a| a.name.ends_with(".js") || a.name.ends_with(".zip") || a.name.contains("worker"))
        .ok_or_else(|| anyhow!("No deployable asset found in latest release"))?;

    Ok((release.tag_name, asset.browser_download_url, release.body))
}

/// Download a release asset as raw bytes.
pub async fn download_asset(client: &reqwest::Client, url: &str) -> Result<Vec<u8>> {
    let resp = client
        .get(url)
        .header("User-Agent", "BusinessKit-Desktop/1.0")
        .send()
        .await
        .context("Asset download request failed")?;

    if !resp.status().is_success() {
        return Err(anyhow!("Asset download failed: {}", resp.status()));
    }

    Ok(resp.bytes().await.context("Asset read failed")?.to_vec())
}
