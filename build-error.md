npm run tauri dev

> businesskit@0.0.24 tauri
> node scripts/tauri.cjs dev

     Running BeforeDevCommand (`npm run dev`)

> businesskit@0.0.24 dev
> vite --mode ssr

  VITE v7.3.1   ssr   ready in 934 ms

  ➜  Local:   <http://localhost:5173/>
  ➜  Network: <http://192.168.29.159:5173/>
     Running DevCommand (`cargo  run --no-default-features --color always --`)
        Info Watching /Users/2.o/businesskit/src-tauri for changes...

  🚧 Please note that development mode is slower than production.
warning: unused import: `NSString`
  --> crates/tao/src/platform_impl/macos/monitor.rs:23:53
   |
23 | ...ring, MainThreadMarker, NSString, NSUInteger};
   |                            ^^^^^^^^
   |
   = note: `#[warn(unused_imports)]` (part of `#[warn(unused)]`) on by default

warning: unused import: `DispatchQueueAttr`
  --> crates/tao/src/platform_impl/macos/util/async.rs:11:32
   |
11 | use dispatch2::{DispatchQueue, DispatchQueueAttr};
   |                                ^^^^^^^^^^^^^^^^^

warning: use of deprecated static `objc2_app_kit::NSKeyUp`
  --> crates/tao/src/platform_impl/macos/app.rs:38:30
   |
38 |     if event_type == appkit::NSKeyUp
   |                              ^^^^^^^
   |
   = note: `#[warn(deprecated)]` on by default

warning: use of deprecated static `objc2_app_kit::NSWindowFullScreenButton`: The standard window button for NSWindowFullScreenButton is always nil; use NSWindowZoomButton instead
  --> crates/tao/src/platform_impl/macos/window.rs:56:57
   |
56 | ...ectionBehavior, NSWindowFullScreenButton,
   |                    ^^^^^^^^^^^^^^^^^^^^^^^^

warning: use of deprecated static `objc2_app_kit::NSWindowFullScreenButton`: The standard window button for NSWindowFullScreenButton is always nil; use NSWindowZoomButton instead
   --> crates/tao/src/platform_impl/macos/window.rs:274:11
    |
274 |           NSWindowFullScreenButton,
    |           ^^^^^^^^^^^^^^^^^^^^^^^^

warning: use of deprecated static `objc2_app_kit::NSFilenamesPboardType`: Create multiple pasteboard items with NSPasteboardTypeFileURL or kUTTypeFileURL instead
   --> crates/tao/src/platform_impl/macos/window.rs:577:75
    |
577 | ...thObject(appkit::NSFilenamesPboardType));
    |                     ^^^^^^^^^^^^^^^^^^^^^

warning: use of deprecated static `objc2_app_kit::NSFilenamesPboardType`: Create multiple pasteboard items with NSPasteboardTypeFileURL or kUTTypeFileURL instead
   --> crates/tao/src/platform_impl/macos/window_delegate.rs:424:61
    |
424 | ...ype(&pb, appkit::NSFilenamesPboardType) }.unwrap();
    |                     ^^^^^^^^^^^^^^^^^^^^^

warning: use of deprecated static `objc2_app_kit::NSFilenamesPboardType`: Create multiple pasteboard items with NSPasteboardTypeFileURL or kUTTypeFileURL instead
   --> crates/tao/src/platform_impl/macos/window_delegate.rs:458:61
    |
458 | ...ype(&pb, appkit::NSFilenamesPboardType) }.unwrap();
    |                     ^^^^^^^^^^^^^^^^^^^^^

warning: `tao` (lib) generated 8 warnings (run `cargo fix --lib -p tao` to apply 2 suggestions)
    Finished `dev` profile [unoptimized + debuginfo] target(s) in 1.23s
     Running `target/debug/businesskit`
[2026-11-06][21:12:43][tao::platform_impl::platform::app_delegate][TRACE] Triggered `applicationDidFinishLaunching`
