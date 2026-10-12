// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    std::panic::set_hook(Box::new(|info| {
        let msg = match info.payload().downcast_ref::<&'static str>() {
            Some(s) => *s,
            None => match info.payload().downcast_ref::<String>() {
                Some(s) => &s[..],
                None => "Box<dyn Any>",
            },
        };
        let location = info.location().unwrap();
        let log = format!(
            "Panic occurred in file '{}' at line {}: {}\n",
            location.file(),
            location.line(),
            msg
        );
        std::fs::write("/tmp/panic.txt", log).ok();
    }));

    let args: Vec<String> = std::env::args().collect();
    if args.iter().any(|a| a == "--mcp" || a == "mcp" || a == "mcp-server")
        || (args.iter().any(|a| a == "--profile" || a.starts_with("--profile="))
            && !args.iter().any(|a| a.starts_with("--tauri")))
    {
        let rt = tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .expect("Failed to build tokio runtime for MCP server");
        rt.block_on(app_lib::commands::agents::mcp_server::run_stdio_mcp_server(args));
        return;
    }

    #[cfg(windows)]
    {
        // Only disable GPU hardware acceleration on legacy Windows 7 / 8 to prevent Intel HD driver hangs.
        // Modern Windows 10 and 11 keep full GPU hardware acceleration.
        if app_lib::commands::updater::is_windows_7()
            && std::env::var_os("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS").is_none()
        {
            std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", "--disable-gpu");
        }

        if std::env::var_os("WEBVIEW2_BROWSER_EXECUTABLE_FOLDER").is_none() {
            fn find_wv2(dir: &std::path::Path, depth: usize) -> Option<std::path::PathBuf> {
                if depth > 4 {
                    return None;
                }
                if dir.join("msedgewebview2.exe").exists() {
                    return Some(dir.to_path_buf());
                }
                if let Ok(entries) = std::fs::read_dir(dir) {
                    for entry in entries.flatten() {
                        if let Ok(ft) = entry.file_type() {
                            if ft.is_dir() {
                                if let Some(found) = find_wv2(&entry.path(), depth + 1) {
                                    return Some(found);
                                }
                            }
                        }
                    }
                }
                None
            }

            if let Ok(exe_path) = std::env::current_exe() {
                if let Some(exe_dir) = exe_path.parent() {
                    if let Some(wv2_dir) = find_wv2(exe_dir, 0) {
                        std::env::set_var("WEBVIEW2_BROWSER_EXECUTABLE_FOLDER", &wv2_dir);
                    }
                }
            }
        }
    }

    app_lib::run();
}

