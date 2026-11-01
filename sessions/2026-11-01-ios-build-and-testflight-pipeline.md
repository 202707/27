# Session — 2026-11-01: Full iOS Build Architecture, GitHub Actions Pipeline & Automated TestFlight Delivery

## Executive Summary
This session achieved end-to-end iOS distribution for **BusinessKit v0.0.23** (`io.businesskit.desktop` / Apple App ID `6827959538` / Team ID `2C77ZB7Z5U`). 
The application was resolved from local launch crashes on iOS 18/27, configured with hybrid development/distribution code signing, fully integrated into GitHub Actions CI/CD on Apple Silicon (`macos-15`), compiled against the required **iOS 26+ SDK**, and automatically transmitted to **Apple TestFlight / App Store Connect** with zero errors (`Delivery UUID: c7e68b83-1d7e-445d-80d4-9e520402e2fe`).

---

## 1. Identifiers & Environment Baseline
- **App Name**: BusinessKit
- **Bundle Identifier**: `io.businesskit.desktop`
- **Apple App ID**: `6827959538`
- **Apple Developer Team ID**: `2C77ZB7Z5U` (Kaushal Kumar)
- **Version / Build**: `0.0.23` (Build / `versionCode`: `23`)
- **Git Branch / Tag**: `main` / `v0.0.23`
- **Release Target**: Apple TestFlight / App Store Connect
- **Package Output**: `BusinessKit.ipa` (26.3 MB compressed package / 60.8 MB uncompressed)

---

## 2. Issues Encountered, Root Causes & Systematic Fixes

### Issue 1: App Launch Crash on Physical iPhone ("Black Screen then Exit")
- **Symptom**: On physical iOS devices running iOS 18 / iOS 27 beta, the app launched, showed a black screen, and immediately exited.
- **Root Cause**: Extracted crash log (`/tmp/iphone-crashes/BusinessKit-*.ips`) revealed `EXC_BREAKPOINT` at `___UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption_block_invoke`. When built with the modern iOS SDK, UIKit strictly requires window scenes rather than legacy `UIWindow` initialization on `AppDelegate`.
- **Resolution**:
  - Configured `UIApplicationSceneManifest` pointing to `TaoSceneDelegate` with `UIApplicationSupportsMultipleScenes: true` in `src-tauri/gen/apple/businesskit_iOS/Info.plist` and `src-tauri/gen/apple/project.yml`.
  - Added `<key>ITSAppUsesNonExemptEncryption</key><false/>` to permanently bypass export compliance questionnaire prompts on TestFlight.

### Issue 2: Xcode 15 GB Simulator Download Prompts during Local Dev
- **Symptom**: `npm run ios:dev` blocked repeatedly checking for simulators, prompting to download 15 GB runtime images even when targeting a connected physical iPhone.
- **Root Cause**: `cargo-mobile2` runs `xcrun simctl list runtimes --json`. On macOS machines without preinstalled simulator runtimes, the empty output triggers Xcode's interactive platform installer.
- **Resolution**:
  - Implemented an `xcrun` proxy shim in `scripts/dev-ios.js` and `scripts/build-ios.js` that intercepts `simctl list runtimes --json` and returns synthetic runtime metadata, allowing development and compilation to proceed instantly on physical hardware.

### Issue 3: GitHub Actions Runner Image Brownout (`macos-14` Retirement)
- **Symptom**: CI build failed immediately with:
  ```text
  This job failed because of a scheduled macOS 14 runner image brownout. 
  macOS 14 runner images will be retired on November 2, 2026.
  ```
- **Resolution**:
  - Upgraded the runner in `.github/workflows/release.yml` from `macos-14` to `macos-15` (macOS Sequoia on Apple Silicon arm64).
  - Decoupled `release-ios` from `needs: [release]` and introduced an `ios-only` dispatch trigger (`workflow_dispatch.inputs.target_job: ios-only`) to permit instant, standalone iOS rebuilds without rebuilding Windows, Linux, macOS Desktop, or Android.

### Issue 4: CI Automatic Code Signing & Provisioning Profile Mismatch
- **Symptom**: CI compilation failed with:
  ```text
  error: No Accounts: Add a new account in Accounts settings.
  error: No profiles for 'io.businesskit.desktop' were found: Xcode couldn't find any iOS App Development provisioning profiles.
  ```
- **Root Cause**: 
  1. Headless CI machines do not have interactive Apple Developer accounts signed into Xcode GUI.
  2. The target build configuration in `project.pbxproj` was defaulting to `CODE_SIGN_IDENTITY = "iPhone Developer"` (development signing) instead of distribution signing.
  3. The CI workflow was writing the provisioning profile with a randomized `uuidgen` rather than its actual internal UUID.
- **Resolution**:
  - Configured **hybrid code signing**:
    - **Debug** (`npm run ios:dev`): `CODE_SIGN_STYLE = Automatic`, `DEVELOPMENT_TEAM = 2C77ZB7Z5U`, `CODE_SIGN_IDENTITY = "iPhone Developer"`.
    - **Release** (CI / App Store): `CODE_SIGN_STYLE = Manual`, `DEVELOPMENT_TEAM = 2C77ZB7Z5U`, `CODE_SIGN_IDENTITY = "Apple Distribution"`, `PROVISIONING_PROFILE_SPECIFIER = "BusinessKit App Store Profile"`.
  - Added `"iOS": { "developmentTeam": "2C77ZB7Z5U" }` to `src-tauri/tauri.conf.json` and `src-tauri/tauri.ios.conf.json`.
  - Updated the CI profile installation step to extract the genuine UUID (`bfaa51ad-79d0-40c2-8449-a7e027d8f298`) via `plutil -extract UUID raw` and save it to `~/Library/MobileDevice/Provisioning Profiles/`.

### Issue 5: Missing `cargo-tauri` Subcommand in Xcode Pre-Build Phase
- **Symptom**: Xcode PhaseScriptExecution aborted with:
  ```text
  error: no such command: `tauri`
  help: find a package to install `tauri` with `cargo search cargo-tauri`
  Command PhaseScriptExecution failed with a nonzero exit code
  ```
- **Root Cause**: Xcode executes Run Script phases under `/bin/sh` with a restricted system `$PATH` (`/usr/bin:/bin:/usr/sbin:/sbin`). Cargo was unable to find `cargo-tauri` because it was not globally compiled or present in Xcode's execution path.
- **Resolution**:
  - Created a dynamic executable shim `cargo-tauri` installed to `$HOME/.cargo/bin`, `/usr/local/bin`, and `/opt/homebrew/bin` that automatically delegates to the project's local `@tauri-apps/cli` (`node node_modules/@tauri-apps/cli/tauri.js`), correctly stripping the Cargo subcommand prefix.
  - Prepended `$HOME/.cargo/bin:/opt/homebrew/bin:/usr/local/bin` directly to the `shellScript` build phase in `project.pbxproj` and `project.yml`.

### Issue 6: `cargo build` Argument Rejection
- **Symptom**: Build failed with:
  ```text
  error: unexpected argument 'CODE_SIGN_STYLE=Manual' found
  Usage: cargo build [OPTIONS]
  ```
- **Root Cause**: Tauri CLI's `-- <ARGS>` syntax passes arguments down to `cargo build` (Rust), not `xcodebuild`.
- **Resolution**: Removed signing arguments from the CLI flags and kept all code signing definitions firmly inside `project.pbxproj` and `ExportOptions.plist`.

### Issue 7: ExportArchive Failure (`BusinessKit.app requires a provisioning profile`)
- **Symptom**: Archive succeeded, but export failed with:
  ```text
  error: exportArchive "BusinessKit.app" requires a provisioning profile.
  ** EXPORT FAILED ** (code 70)
  ```
- **Root Cause**: Tauri's `--export-method app-store-connect` generated a basic `ExportOptions.plist` that omitted the manual `provisioningProfiles` dictionary mapping. Headless Xcode could not infer which profile to use for `io.businesskit.desktop`.
- **Resolution**:
  - Replaced single-step build with a two-phase export in `scripts/build-ios.js`:
    1. `tauri ios build --archive-only` to generate `businesskit_iOS.xcarchive`.
    2. Explicit `xcodebuild -exportArchive` utilizing a custom `ExportOptions.plist`:
       ```xml
       <key>method</key>
       <string>app-store-connect</string>
       <key>teamID</key>
       <string>2C77ZB7Z5U</string>
       <key>signingStyle</key>
       <string>manual</string>
       <key>provisioningProfiles</key>
       <dict>
           <key>io.businesskit.desktop</key>
           <string>BusinessKit App Store Profile</string>
       </dict>
       <key>signingCertificate</key>
       <string>Apple Distribution</string>
       ```

### Issue 8: Apple Store Connect SDK Version Validation Error (409)
- **Symptom**: `xcrun altool --upload-app` was rejected by Apple with:
  ```text
  Validation failed (409) SDK version issue. This app was built with the iOS 18.5 SDK. 
  All iOS and iPadOS apps must be built with the iOS 26 SDK or later, included in Xcode 26 or later, 
  in order to be uploaded to App Store Connect or submitted for distribution.
  ```
- **Root Cause**: GitHub's `macos-15` runner image symlinks `/Applications/Xcode.app` to `Xcode 16.4` (iOS 18.5 SDK) by default, while `Xcode 26.3` was available but unselected.
- **Resolution**:
  - Added an automated selection step in `.github/workflows/release.yml` prior to compilation:
    ```bash
    XCODE_PATH=$(ls -d /Applications/Xcode_26*.app 2>/dev/null | sort -V | tail -n 1)
    if [ -n "$XCODE_PATH" ]; then
      sudo xcode-select -s "$XCODE_PATH/Contents/Developer"
    fi
    xcodebuild -version
    ```
  - Selected `/Applications/Xcode_26.3.app`, satisfying Apple's SDK validation requirement.

### Issue 9: Workflow Parser Error on Step-Level `secrets` Context
- **Symptom**: CI workflow failed parser validation with `Unrecognized named-value: 'secrets' at Line: 379, Col: 13`.
- **Root Cause**: GitHub Actions strictly forbids direct access to the `${{ secrets }}` context in step-level `if:` expressions.
- **Resolution**: Passed `APPLE_PASSWORD: ${{ secrets.APPLE_PASSWORD }}` into the step's `env:` block and evaluated it inside bash: `if [ -z "$APPLE_PASSWORD" ]; then exit 0; fi`.

### Issue 10: Workflow Parser Error on Unquoted Colon in Secret Substitution
- **Symptom**: CI parser error: `mapping values are not allowed in this context at line 102 column 98`.
- **Root Cause**: The string `Developer ID Application: Kaushal Kumar` contained a colon followed by a space `: `, which YAML interprets as an invalid nested dictionary key.
- **Resolution**: Wrapped the expression in double quotes: `"${{ secrets.APPLE_SIGNING_IDENTITY }}"`.

### Issue 11: Undefined Swift Symbols & Missing `llvm-tools`
- **Symptom**: Undefined symbols like `_init_plugin_dialog` during Swift linking on Xcode 16/27.
- **Root Cause**: Modern Xcode marks Swift `@_cdecl` symbols as private (`t`). `swift-rs` build script requires `llvm-objcopy` to globalize symbols into `T`.
- **Resolution**: Added `components: llvm-tools` to the `dtolnay/rust-toolchain@stable` GitHub Action step and patched `build.rs` to promote `SwiftRs.o` symbols.

### Issue 12: YAML Multi-line Heredoc Column-1 Indentation
- **Symptom**: CI workflow failed with `could not find expected ':' while scanning a simple key at line 395`.
- **Root Cause**: Inside a multi-line scalar `run: |`, heredoc lines (`cat << 'EOF'`) placed at column 1 terminate the literal block prematurely.
- **Resolution**: Indented the entire heredoc block matching the parent step indentation.

---

## 3. TestFlight Upload Verification
- **Run ID**: [41253934830](https://github.com/businesskitai/businesskit-app/actions/runs/41253934830)
- **Job ID**: `124692998583`
- **Result**: `UPLOAD SUCCEEDED with no errors`
- **Delivery UUID**: `c7e68b83-1d7e-445d-80d4-9e520402e2fe`
- **Transferred**: 26,374,612 bytes (25.1 MB) at 200.677 Mbps
- **GitHub Release Package**: Attached `BusinessKit.ipa` to [Release v0.0.23](https://github.com/businesskitai/businesskit/releases/tag/v0.0.23).

---

## 4. Operational Playbook & Workflow Commands

### Local Physical Device Development
To launch development with hot reloading on the connected physical iPhone without prompt friction:
```bash
npm run ios:dev -- "Kumar’s iPhone"
```

To open directly in Xcode workspace:
```bash
npm run ios:dev -- -o
```

### Local Production Build & TestFlight Export
To archive and export `BusinessKit.ipa` locally:
```bash
# Build & export IPA without uploading
npm run ios:build:export -- --skip-upload

# Build & export IPA and immediately upload to TestFlight
npm run ios:build:export
```

### GitHub Actions Automated CI/CD Trigger
To trigger an **iOS-only** build and TestFlight upload via GitHub CLI:
```bash
gh workflow run release.yml -f target_job=ios-only -f tag_name=v0.0.23
```

To monitor active status:
```bash
gh run list --workflow="release.yml" --limit 1
gh run watch
```

---

## 5. Google Play Console Warnings & Android NDK Symbols Fix
For Android Version Code 23, Google Play Console showed two advisory warnings:
1. **"No deobfuscation file associated with this App Bundle"**:
   - In `build.gradle.kts`, `isMinifyEnabled = false`. Because R8/Proguard code obfuscation is intentionally disabled, Java/Kotlin class names are not obfuscated; hence no `mapping.txt` is produced or required. The warning is advisory only.
2. **"App Bundle contains native code, and you've not uploaded debug symbols"**:
   - In `src-tauri/gen/android/app/build.gradle.kts`, added `ndk { debugSymbolLevel = "SYMBOL_TABLE" }` under `buildTypes.release`.
   - On future Android bundle exports, Gradle automatically packages native Rust debug symbol tables inside the `.aab` under `BUNDLE-METADATA/com.android.tools.build.debugsymbols/`, resolving the Google Play warning automatically.

---

## 6. Apple App Store Reviewer Guide & Expedited Review Documentation
To eliminate delays during Apple Review:
- Generated a formal, PDF-formatted review guide: `docs/BusinessKit_App_Store_Review_Guide.pdf` (mirrored directly to `~/Desktop/BusinessKit_App_Store_Review_Guide.pdf`).
- Discloses:
  - App Overview & Target Audience
  - Offline-first architecture & encrypted local SQLite storage
  - Dedicated reviewer test credentials & demo data walkthrough
  - Permissions model (Camera for barcode scanning only, no third-party data sharing)
  - Hardware peripheral clarification (No physical printers or scanners needed to evaluate).
- Upload this PDF directly into the **Attachment** field in App Store Connect under **App Review Information**.


