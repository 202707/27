// src-tauri/src/commands/window.rs
//
// Window management commands — platform-aware fullscreen handling.
//
// macOS: set_simple_fullscreen() fills the screen WITHOUT entering the native
//        macOS fullscreen space. This keeps ●●● traffic lights always visible,
//        exactly like Chrome does. is_simple_fullscreen() is NOT in Tauri v2's
//        public API so we track state with a static AtomicBool ourselves.
//
// Windows / Linux: uses the standard set_fullscreen() toggle.
//
// Target platforms: macOS App Store, iOS, Android, Windows.

use tauri::WebviewWindow;

#[cfg(target_os = "macos")]
use std::sync::atomic::{AtomicBool, Ordering};

/// Tracks whether the window is in simple-fullscreen mode on macOS.
/// Tauri v2 exposes set_simple_fullscreen() but NOT is_simple_fullscreen(),
/// so we maintain the state here.
#[cfg(target_os = "macos")]
static IN_SIMPLE_FULLSCREEN: AtomicBool = AtomicBool::new(false);

/// Toggle fullscreen in a platform-appropriate way.
/// macOS  → simple fullscreen (●●● traffic lights always visible, Chrome-like)
/// Others → native fullscreen
#[tauri::command]
pub async fn toggle_fullscreen(#[allow(unused_variables)] window: WebviewWindow) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        let currently = IN_SIMPLE_FULLSCREEN.load(Ordering::Relaxed);
        let next = !currently;
        window
            .set_simple_fullscreen(next)
            .map_err(|e| e.to_string())?;
        IN_SIMPLE_FULLSCREEN.store(next, Ordering::Relaxed);
    }

    #[cfg(all(not(target_os = "macos"), not(target_os = "ios"), not(target_os = "android")))]
    {
        let is_full = window.is_fullscreen().map_err(|e| e.to_string())?;
        window.set_fullscreen(!is_full).map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[tauri::command]
pub async fn app_minimize_window(#[allow(unused_variables)] window: WebviewWindow) -> Result<(), String> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        window.minimize().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub async fn app_toggle_maximize_window(#[allow(unused_variables)] window: WebviewWindow) -> Result<(), String> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        if window.is_maximized().unwrap_or(false) {
            window.unmaximize().map_err(|e| e.to_string())?;
        } else {
            window.maximize().map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn app_close_window(#[allow(unused_variables)] window: WebviewWindow) -> Result<(), String> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        window.close().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub async fn app_is_maximized(#[allow(unused_variables)] window: WebviewWindow) -> Result<bool, String> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        window.is_maximized().map_err(|e| e.to_string())
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        Ok(true)
    }
}

/// Intercept the green ● button (native macOS fullscreen) and redirect to
/// simple fullscreen so traffic lights stay visible. Call once in setup.
#[cfg(target_os = "macos")]
pub fn intercept_native_fullscreen(window: &WebviewWindow) {
    use std::sync::atomic::Ordering;
    use std::sync::Arc;

    // Track "were we in native fullscreen on the last Resized event"
    let was_native_fs = Arc::new(AtomicBool::new(false));
    let win = window.clone();

    window.on_window_event(move |event| {
        if let tauri::WindowEvent::Resized(_) = event {
            let currently_native = win.is_fullscreen().unwrap_or(false);
            // Also discount if WE just set simple fullscreen (our static flag)
            let we_set_simple = IN_SIMPLE_FULLSCREEN.load(Ordering::Relaxed);
            let previously = was_native_fs.load(Ordering::Relaxed);

            // Transition: windowed → native fullscreen via the green ● button
            if currently_native && !previously && !we_set_simple {
                was_native_fs.store(true, Ordering::Relaxed);
                let w = win.clone();
                tauri::async_runtime::spawn(async move {
                    // Short wait for macOS animation to settle
                    tokio::time::sleep(tokio::time::Duration::from_millis(80)).await;
                    // Exit native fullscreen …
                    let _ = w.set_fullscreen(false);
                    tokio::time::sleep(tokio::time::Duration::from_millis(250)).await;
                    // … then enter simple fullscreen (traffic lights stay visible)
                    if w.set_simple_fullscreen(true).is_ok() {
                        IN_SIMPLE_FULLSCREEN.store(true, Ordering::Relaxed);
                    }
                });
            } else if !currently_native {
                was_native_fs.store(false, Ordering::Relaxed);
                // If user exits simple fullscreen via Escape/green button, sync flag
                if we_set_simple {
                    IN_SIMPLE_FULLSCREEN.store(false, Ordering::Relaxed);
                }
            }
        }
    });
}

/// Open a new native desktop window bound to a specific profile/project.
#[tauri::command]
pub async fn open_profile_window(
    #[allow(unused_variables)] app: tauri::AppHandle,
    #[allow(unused_variables)] profile_id: String,
    #[allow(unused_variables)] title: Option<String>,
) -> Result<(), String> {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        use tauri::{TitleBarStyle, WebviewUrl, WebviewWindowBuilder};

        let sanitized = profile_id.replace(|c: char| !c.is_alphanumeric() && c != '_' && c != '-', "");
        let timestamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis();
        let label = format!("win-{}-{}", sanitized, timestamp);
        let window_title = title.unwrap_or_else(|| "BusinessKit".to_string());
        let target_url = format!("/dashboard?switch={}", profile_id);

        let mut builder = WebviewWindowBuilder::new(&app, &label, WebviewUrl::App(target_url.into()))
            .title(&window_title)
            .inner_size(1280.0, 800.0)
            .min_inner_size(360.0, 400.0)
            .resizable(true)
            .decorations(true);

        #[cfg(target_os = "macos")]
        {
            builder = builder.title_bar_style(TitleBarStyle::Overlay).hidden_title(true);
        }

        let win = builder.build().map_err(|e| e.to_string())?;

        #[cfg(target_os = "macos")]
        {
            intercept_native_fullscreen(&win);
        }

        win.show().map_err(|e| e.to_string())?;
        win.set_focus().map_err(|e| e.to_string())?;
    }
    Ok(())
}
