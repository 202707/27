// src-tauri/src/commands/updater.rs
//
// Native OS & Architecture download link resolver for BusinessKit updates.
// Accurately detects host platform (Apple Silicon vs Intel Mac, Windows x64 vs Arm, Linux AppImage/deb, Android APK)
// without relying on browser User-Agent quirks (such as MacIntel freeze).

use serde::{Deserialize, Serialize};
use std::env::consts::{ARCH, OS};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReleaseAsset {
    pub name: String,
    pub browser_download_url: String,
    #[serde(default)]
    pub size: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct GithubReleaseResponse {
    tag_name: String,
    #[serde(default)]
    assets: Vec<ReleaseAsset>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateDownloadInfo {
    pub os: String,
    pub arch: String,
    pub display_name: String,
    pub file_name: String,
    pub download_url: String,
    pub latest_version: String,
    pub current_version: String,
    pub has_update: bool,
}

const REPO_OWNER: &str = "businesskitai";
const REPO_NAME: &str = "businesskit";

/// Compares two semver strings (e.g. "0.0.21" vs "0.0.20"). Returns true if `latest` is strictly newer than `current`.
pub fn is_newer_version(latest_tag: &str, current_ver: &str) -> bool {
    let clean_latest = latest_tag
        .trim_start_matches('v')
        .trim()
        .split('-')
        .next()
        .unwrap_or("")
        .trim();
    let clean_current = current_ver
        .trim_start_matches('v')
        .trim()
        .split('-')
        .next()
        .unwrap_or("")
        .trim();

    if clean_latest.is_empty() || clean_current.is_empty() || clean_latest == clean_current {
        return false;
    }

    let latest_parts: Vec<u64> = clean_latest
        .split('.')
        .map(|s| s.parse::<u64>().unwrap_or(0))
        .collect();
    let current_parts: Vec<u64> = clean_current
        .split('.')
        .map(|s| s.parse::<u64>().unwrap_or(0))
        .collect();

    let max_len = latest_parts.len().max(current_parts.len());
    for i in 0..max_len {
        let l = latest_parts.get(i).copied().unwrap_or(0);
        let c = current_parts.get(i).copied().unwrap_or(0);
        if l > c {
            return true;
        }
        if l < c {
            return false;
        }
    }
    false
}

/// Detects whether the app is running on or packaged for Windows 7 / 8 / 8.1.
pub fn is_windows_7() -> bool {
    // 1. Check if the fixed runtime folder exists next to the current executable
    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(parent) = exe_path.parent() {
            if parent
                .join("Microsoft.WebView2.FixedVersionRuntime.109.0.1518.78.x64")
                .exists()
            {
                return true;
            }
            if let Ok(entries) = std::fs::read_dir(parent) {
                for entry in entries.flatten() {
                    let name = entry.file_name().to_string_lossy().to_lowercase();
                    if name.contains("109.0")
                        || (name.contains("fixedversion") && name.contains("webview2"))
                    {
                        return true;
                    }
                }
            }
        }
    }

    // 2. Check if WEBVIEW2_BROWSER_EXECUTABLE_FOLDER explicitly points to fixed 109 runtime
    if let Ok(var) = std::env::var("WEBVIEW2_BROWSER_EXECUTABLE_FOLDER") {
        let var_lower = var.to_lowercase();
        if var_lower.contains("109.")
            || (var_lower.contains("fixedversion") && var_lower.contains("webview2"))
        {
            return true;
        }
    }

    // 3. Query OS version on Windows (6.1 = Windows 7, 6.2/6.3 = Windows 8/8.1)
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let cmd_exe = std::env::var("ComSpec").unwrap_or_else(|_| "cmd".to_string());
        if let Ok(output) = std::process::Command::new(&cmd_exe)
            .args(["/c", "ver"])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
        {
            let ver_str = String::from_utf8_lossy(&output.stdout).to_lowercase();
            if ver_str.contains(" 6.1.")
                || ver_str.contains(" 6.2.")
                || ver_str.contains(" 6.3.")
                || ver_str.contains("version 6.1")
                || ver_str.contains("version 6.2")
                || ver_str.contains("version 6.3")
            {
                return true;
            }
        }
    }

    false
}

/// Matches the host OS and architecture against release assets or falls back to canonical release URL.
pub fn resolve_os_download(
    tag: &str,
    assets: &[ReleaseAsset],
) -> (String, String, String) {
    let clean_tag = if tag.starts_with('v') {
        tag.to_string()
    } else {
        format!("v{}", tag)
    };
    let version = clean_tag.trim_start_matches('v');
    let repo_url = format!("https://github.com/{}/{}", REPO_OWNER, REPO_NAME);

    match (OS, ARCH) {
        ("macos", "aarch64") => {
            let display_name = "macOS (Apple Silicon)".to_string();
            let matched = assets.iter().find(|a| {
                let name = a.name.to_lowercase();
                name.ends_with(".dmg") && (name.contains("aarch64") || name.contains("arm64"))
            });
            let file_name = matched
                .map(|a| a.name.clone())
                .unwrap_or_else(|| format!("BusinessKit_{}_aarch64.dmg", version));
            let url = matched
                .map(|a| a.browser_download_url.clone())
                .unwrap_or_else(|| {
                    format!("{}/releases/download/{}/{}", repo_url, clean_tag, file_name)
                });
            (display_name, file_name, url)
        }
        ("macos", _) => {
            let display_name = "macOS (Intel)".to_string();
            let matched = assets.iter().find(|a| {
                let name = a.name.to_lowercase();
                name.ends_with(".dmg")
                    && (name.contains("x64") || name.contains("x86_64") || name.contains("intel"))
            });
            let file_name = matched
                .map(|a| a.name.clone())
                .unwrap_or_else(|| format!("BusinessKit_{}_x64.dmg", version));
            let url = matched
                .map(|a| a.browser_download_url.clone())
                .unwrap_or_else(|| {
                    format!("{}/releases/download/{}/{}", repo_url, clean_tag, file_name)
                });
            (display_name, file_name, url)
        }
        ("windows", "aarch64") => {
            let display_name = "Windows (Arm64)".to_string();
            let matched = assets.iter().find(|a| {
                let name = a.name.to_lowercase();
                (name.ends_with(".exe") || name.ends_with(".msi"))
                    && (name.contains("arm64") || name.contains("aarch64"))
            });
            let file_name = matched
                .map(|a| a.name.clone())
                .unwrap_or_else(|| format!("BusinessKit_{}_x64-setup.exe", version));
            let url = matched
                .map(|a| a.browser_download_url.clone())
                .unwrap_or_else(|| {
                    format!("{}/releases/download/{}/{}", repo_url, clean_tag, file_name)
                });
            (display_name, file_name, url)
        }
        ("windows", _) => {
            let win7 = is_windows_7();
            let (display_name, fallback_file) = if win7 {
                (
                    "Windows 7/8 (x64)".to_string(),
                    format!("BusinessKit_{}_x64-win7-setup.exe", version),
                )
            } else {
                (
                    "Windows 10/11 (x64)".to_string(),
                    format!("BusinessKit_{}_x64-setup.exe", version),
                )
            };

            let matched = assets
                .iter()
                .find(|a| {
                    let name = a.name.to_lowercase();
                    if !name.ends_with(".exe") || name.ends_with(".sig") {
                        return false;
                    }
                    if win7 {
                        name.contains("win7") && name.contains("setup")
                    } else {
                        !name.contains("win7") && name.contains("setup")
                    }
                })
                .or_else(|| {
                    assets.iter().find(|a| {
                        let name = a.name.to_lowercase();
                        if !name.ends_with(".exe") || name.ends_with(".sig") {
                            return false;
                        }
                        if win7 {
                            name.contains("win7")
                        } else {
                            !name.contains("win7")
                        }
                    })
                });

            let file_name = matched
                .map(|a| a.name.clone())
                .unwrap_or(fallback_file);
            let url = matched
                .map(|a| a.browser_download_url.clone())
                .unwrap_or_else(|| {
                    format!("{}/releases/download/{}/{}", repo_url, clean_tag, file_name)
                });
            (display_name, file_name, url)
        }
        ("linux", "aarch64") => {
            let display_name = "Linux (Arm64)".to_string();
            let matched = assets.iter().find(|a| {
                let name = a.name.to_lowercase();
                (name.ends_with(".deb") || name.ends_with(".appimage"))
                    && (name.contains("arm64") || name.contains("aarch64"))
                    && !name.ends_with(".sig")
            });
            let file_name = matched
                .map(|a| a.name.clone())
                .unwrap_or_else(|| format!("BusinessKit_{}_amd64.AppImage", version));
            let url = matched
                .map(|a| a.browser_download_url.clone())
                .unwrap_or_else(|| {
                    format!("{}/releases/download/{}/{}", repo_url, clean_tag, file_name)
                });
            (display_name, file_name, url)
        }
        ("linux", _) => {
            let display_name = "Linux (x64)".to_string();
            let matched = assets.iter().find(|a| {
                let name = a.name.to_lowercase();
                name.ends_with(".appimage") && !name.ends_with(".sig")
            });
            let file_name = matched
                .map(|a| a.name.clone())
                .unwrap_or_else(|| format!("BusinessKit_{}_amd64.AppImage", version));
            let url = matched
                .map(|a| a.browser_download_url.clone())
                .unwrap_or_else(|| {
                    format!("{}/releases/download/{}/{}", repo_url, clean_tag, file_name)
                });
            (display_name, file_name, url)
        }
        ("android", _) => {
            let display_name = "Android (APK)".to_string();
            let matched = assets.iter().find(|a| {
                let name = a.name.to_lowercase();
                name.ends_with(".apk")
            });
            let file_name = matched
                .map(|a| a.name.clone())
                .unwrap_or_else(|| "app-universal-release.apk".to_string());
            let url = matched
                .map(|a| a.browser_download_url.clone())
                .unwrap_or_else(|| {
                    format!("{}/releases/download/{}/{}", repo_url, clean_tag, file_name)
                });
            (display_name, file_name, url)
        }
        _ => {
            let display_name = format!("{} ({})", OS, ARCH);
            let file_name = format!("BusinessKit_{}", version);
            let url = format!("{}/releases/tag/{}", repo_url, clean_tag);
            (display_name, file_name, url)
        }
    }
}

/// Fetches latest release details from GitHub and constructs OS-specific download information.
#[tauri::command]
pub async fn get_update_download_info(tag: Option<String>) -> Result<UpdateDownloadInfo, String> {
    let current_version = env!("CARGO_PKG_VERSION").to_string();
    let mut resolved_tag = tag.unwrap_or_default();
    let mut assets: Vec<ReleaseAsset> = Vec::new();

    // If tag was not passed or assets are needed, query GitHub API
    if resolved_tag.is_empty() {
        let client_res = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(4))
            .user_agent("BusinessKit-Desktop")
            .build();

        if let Ok(client) = client_res {
            let api_url = format!(
                "https://api.github.com/repos/{}/{}/releases/latest",
                REPO_OWNER, REPO_NAME
            );
            if let Ok(resp) = client.get(&api_url).send().await {
                if resp.status().is_success() {
                    if let Ok(data) = resp.json::<GithubReleaseResponse>().await {
                        resolved_tag = data.tag_name;
                        assets = data.assets;
                    }
                }
            }
        }
    }

    if resolved_tag.is_empty() {
        resolved_tag = format!("v{}", env!("CARGO_PKG_VERSION"));
    }

    let has_update = is_newer_version(&resolved_tag, &current_version);
    let (display_name, file_name, download_url) = resolve_os_download(&resolved_tag, &assets);

    Ok(UpdateDownloadInfo {
        os: OS.to_string(),
        arch: ARCH.to_string(),
        display_name,
        file_name,
        download_url,
        latest_version: resolved_tag,
        current_version,
        has_update,
    })
}

/// Triggers opening the exact download URL in the default system browser to start file download.
#[tauri::command]
pub async fn start_update_download(url: Option<String>) -> Result<String, String> {
    let target_url = match url {
        Some(u) if !u.trim().is_empty() => u.trim().to_string(),
        _ => {
            let info = get_update_download_info(None).await?;
            info.download_url
        }
    };

    open::that(&target_url).map_err(|e| format!("Failed to open download URL: {}", e))?;
    Ok(target_url)
}

