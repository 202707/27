# BusinessKit — Git Push & Release Playbook (`GitPUSH.md`)

This guide provides fast, foolproof instructions for committing changes, bumping app versions, and pushing releases to GitHub and Google Play.

---

## ⚡ Fast Cheat-Sheet

### 1. Everyday Fast Push (Snapshots & Quick Fixes)

For normal feature development, bug fixes, and daily work without bumping the release version:

```bash
# Check status
git status

# Stage, commit, and push
git add .
git commit -m "fix(insights): update chart label formatting"
git push origin main
```

---

### 2. Automated Release & Version Bump (One Command)

BusinessKit includes an automated release runner [`scripts/release.js`](scripts/release.js). It automatically updates all 9 version files across the Node, Rust, Android, and UI stacks, verifies compilation, commits, tags, and pushes in a single step:

```bash
# Bump to 0.0.22 (versionCode 22), run cargo check & npm run build, commit, tag, and push:
npm run release 0.0.22 22 --push
```

#### Other Handy Modes

```bash
# Update all version files and run verification (without auto-pushing):
npm run release 0.0.22 22

# Quick dry-run bump (skipping long compilation steps):
npm run release 0.0.22 22 --skip-build
```

---

### 3. Manual Tagged Release Push

If you prefer running Git commands manually:

```bash
# 1. Update version across the 9 files (or run: npm run release 0.0.22 22 --skip-build)
# 2. Verify everything compiles cleanly:
cargo check --manifest-path src-tauri/Cargo.toml
npm run build

# 3. Stage and commit:
git add .
git commit -m "release: v0.0.22 (versionCode 22)"

# 4. Create annotated or lightweight tag:
git tag v0.0.22

# 5. Push both branch and tag to origin:
git push origin main
git push origin v0.0.22
```

> [!IMPORTANT]
> **Never forget to push the tag (`git push origin v0.0.22`)!**  
> GitHub Actions release automation in [`.github/workflows/release.yml`](.github/workflows/release.yml) is triggered **only** when a `v*` tag is pushed.

---

## 📋 The 9 Version Bump Files Checklist

Whenever bumping versions (e.g. from `0.0.21` to `0.0.22`), all 9 files below must stay synchronized:

| # | File Path | Field / Variable | Value Format |
| --- | ----------- | ------------------ | -------------- |
| **1** | [`package.json`](package.json) | `"version"` | `"0.0.22"` |
| **2** | [`package-lock.json`](package-lock.json) | `"version"` (root & `packages[""]`) | `"0.0.22"` |
| **3** | [`src-tauri/Cargo.toml`](src-tauri/Cargo.toml) | `version` | `"0.0.22"` |
| **4** | [`src-tauri/Cargo.lock`](src-tauri/Cargo.lock) | `[[package]] name = "businesskit"` | Updated via `cargo check` |
| **5** | [`src-tauri/tauri.conf.json`](src-tauri/tauri.conf.json) | `"version"` | `"0.0.22"` |
| **6** | [`src-tauri/gen/android/app/build.gradle.kts`](src-tauri/gen/android/app/build.gradle.kts) | `versionCode` & `versionName` | `versionCode = ... 22`, `versionName = "0.0.22"` |
| **7** | [`src-tauri/src/commands/agents/mcp_server.rs`](src-tauri/src/commands/agents/mcp_server.rs) | `serverInfo.version` | `"0.0.22"` |
| **8** | [`src-tauri/src/commands/updater.rs`](src-tauri/src/commands/updater.rs) | `FALLBACK_VERSION` | `"0.0.22"` |
| **9** | [`src/components/app/AppTopbar.tsx`](src/components/app/AppTopbar.tsx) | `getOsDownloadInfo` fallback & `currentAppVersion` | `"v0.0.22"`, `useSignal("0.0.22")` |
| **10** | [`src-tauri/gen/apple/businesskit_iOS/Info.plist`](src-tauri/gen/apple/businesskit_iOS/Info.plist) | `CFBundleShortVersionString` & `CFBundleVersion` | `"0.0.22"`, `"22"` |
| **11** | [`src-tauri/gen/apple/project.yml`](src-tauri/gen/apple/project.yml) | `CFBundleShortVersionString` & `CFBundleVersion` | `0.0.22`, `"22"` |

---

## 🍎 iOS App Store & TestFlight Specifics (`CFBundleVersion`)

App Store Connect enforces strict monotonically increasing build numbers (`CFBundleVersion`):

```yaml
# src-tauri/gen/apple/project.yml (Line ~63)
CFBundleShortVersionString: 0.0.22
CFBundleVersion: "22"
```

- **`CFBundleVersion` must always increase** (e.g. `21` $\rightarrow$ `22` $\rightarrow$ `23`). App Store Connect rejects uploads with a duplicate or lower build number.
- **Scene Manifest Requirement**: Must include `UIApplicationSceneManifest` pointing to `TaoSceneDelegate` with `UIApplicationSupportsMultipleScenes: true` so iOS 18+ does not trigger the `___UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption` launch-time trap.
- **Automated Upload**: `scripts/build-ios.js` automatically builds, signs, and uploads `.ipa` packages directly to App Store Connect via `xcrun altool --upload-app`.

---

## 📱 Android Google Play Specifics (`versionCode`)

Google Play Console enforces strict monotonically increasing version codes:

```kotlin
// src-tauri/gen/android/app/build.gradle.kts (Line ~31)
versionCode = tauriProperties.getProperty("tauri.android.versionCode", "22").toInt().coerceAtLeast(22)
versionName = tauriProperties.getProperty("tauri.android.versionName", "0.0.22")
```

- **`versionCode` must always increase** (e.g. `20` $\rightarrow$ `21` $\rightarrow$ `22`). An APK or AAB with a duplicate or lower `versionCode` will immediately fail Google Play upload.
- **Target SDK**: Kept at `targetSdk = 36` (Android 15+) and `compileSdk = 36` per Google Play 2026 developer requirements.

---

## 🛡️ Pre-Push Verification Standard

Per repository guidelines:  
> *"Note: always test and verify all the changes then we can say its done"*

Before committing any release or large refactor, always execute:

1. **Rust Backend Check**:

   ```bash
   cargo check --manifest-path src-tauri/Cargo.toml
   ```

   Ensures all IPC command handlers, database models, and traits compile cleanly with zero errors.

2. **Qwik Frontend SSG Check**:

   ```bash
   npm run build
   ```

   Validates TypeScript types, runs ESLint, and builds all static HTML pages. Must output `✓ Built server (ssr) modules`, `✓ Type checked`, and `SSG results: Generated 310 pages`.

---

## 🚀 What Happens After Pushing a Release Tag?

Pushing `git push origin v0.0.22` triggers [`.github/workflows/release.yml`](.github/workflows/release.yml) on GitHub Actions:

```mermaid
flowchart LR
    A["git push origin v0.0.23"] --> B["GitHub Actions CI"]
    B --> C["Build macOS DMGs (ARM64 & x64)"]
    B --> D["Build Windows 10/11 Setup (.exe)"]
    B --> E["Build Windows 7 Bundle (Fixed WebView2 109)"]
    B --> F["Build Linux (.AppImage & .deb)"]
    B --> G["Build Android APK & AAB"]
    B --> J["Build iOS IPA (App Store / TestFlight)"]
    C & D & E & F & G & J --> H["Upload Release Assets to GitHub"]
    G --> I["Auto-Publish AAB to Google Play Internal Track"]
    J --> K["Auto-Upload IPA to App Store Connect / TestFlight"]
```

1. **GitHub Release**:
   - Publishes drafted release under tag `v0.0.22`.
   - Attaches `.dmg` (ARM64 & x64), `-setup.exe` (Win 10/11), `-win7-setup.exe` & `latest-win7.json` (Win 7), `.AppImage`, `.deb`, and universal `.apk` files for direct user download from GitHub and the app's topbar update notification.
2. **Google Play Console**:
   - Uses `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` secret to publish `src-tauri/gen/android/app/build/outputs/bundle/**/*.aab` directly to the closed testing (`alpha`) track.

---

## 🔄 Emergency Fixes & Rollback Reference

### Delete a Mistagged Release Locally and Remotely

If a tag was created with a typo or before a fix was committed:

```bash
# Delete local tag
git tag -d v0.0.22

# Delete remote tag on origin
git push origin :refs/tags/v0.0.22
```

### Undo Last Commit (Keep Changes in Working Tree)

```bash
git reset --soft HEAD~1
```

### Discard All Uncommitted Local Changes

```bash
git restore .
git clean -fd
```
