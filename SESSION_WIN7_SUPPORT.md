# Windows 7 Native Build & Deployment Session Log

**Session Date:** October 12, 2026  
**Target Release:** BusinessKit `v0.0.22`  
**Target Operating System:** Windows 7 SP1 (64-bit)  
**Hardware Verified:** Sony VAIO E-Series (VPCEG15EN, Intel Core i3-2310M, 2 GB RAM, Intel HD Graphics)

---

## 1. Executive Summary

This session successfully achieved **full, native desktop execution of BusinessKit on Windows 7 SP1** without virtual machines. 

The application backend (Rust, Tokio async runtime, Hickory DNS, TLS encryption, and remote Turso database replication) and the frontend (Qwik SSG, custom frameless window, real-time analytics dashboard) are confirmed working natively on legacy hardware.

---

## 2. Issues Encountered & Technical Resolutions

| Issue | Root Cause | Resolution |
| :--- | :--- | :--- |
| **CAB Download 404** | Microsoft CDN URL for Edge 109 CAB expired | Replaced with permanent GitHub archive mirror (`westinyang/WebView2RuntimeArchive`) |
| **Cargo `edition2024` Error** | Rust 1.77.2 toolchain does not understand Rust Edition 2024 transitive crates (`digest 0.11`, `aws-lc-sys`) | Switched `release-win7` CI runner to **Rust stable** with standard lockfile |
| **LNK2019 WinMain Error** | Setting `RUSTFLAGS="-C link-arg=/SUBSYSTEM:WINDOWS,6.1"` applied to host cargo build scripts (`quote`, `getrandom`), forcing them to search for GUI `WinMain` | Removed global `RUSTFLAGS`; Tauri automatically handles subsystem entry points |
| **`GetSystemTimePreciseAsFileTime` Error** | Win32 API added in Windows 8; physically missing in Windows 7 `kernel32.dll` | Intercepted via **VxKex** with `/WINVERSPOOF:NONE` so Windows 7 DWM compatibility is preserved |
| **`Could not find webview runtime`** | The 109 CAB archive extracted with a double-nested directory structure, hiding `msedgewebview2.exe` | Added directory flattening in CI and recursive runtime detection up to 4 directory levels in `main.rs` |
| **`0x800705B4` Timeout (White Screen)** | Legacy Intel HD Graphics driver froze when Chromium 109 attempted D3D11 hardware acceleration | Automatically injected `--disable-gpu` via `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS` in `main.rs` |
| **SlideOver Bottom Overflow** | `container-type: inline-size` on `.app-main` and `.app-content` created layout containment in Chromium, trapping `position: fixed` below `AppTopbar` | Removed `container-type` from root layout elements in `global.css`; converted to `@media` and `.app-layout.agent-open` rules |
| **Frameless Window Looking Naked on Win 7** | `set_decorations(false)` stripped the iconic Windows 7 Aero Glass titlebar and borders | Kept `set_decorations(true)` on Windows 7/8 in `lib.rs` and `tauri.win7.conf.json`, and hid HTML `TitleBar.tsx` via `.is-win7` |

---

## 3. Exact Code Changes by File and Line Range

### 1. `src-tauri/src/main.rs`
* **File:** [`src-tauri/src/main.rs`](file:///Users/2.o/businesskit/src-tauri/src/main.rs)
* **Lines Added:** Lines 36 to 73

#### Exact Added Code:
```rust
    #[cfg(windows)]
    {
        // 1. Force software rendering ONLY on Windows 7 / 8 to prevent legacy Intel HD GPU hangs.
        // Modern Windows 10/11 machines retain full hardware GPU acceleration.
        if app_lib::commands::updater::is_windows_7()
            && std::env::var_os("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS").is_none()
        {
            std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", "--disable-gpu");
        }

        // 2. Automatically locate the bundled fixed WebView2 runtime directory up to 4 levels deep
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
```

---

### 2. `.github/workflows/release.yml`
* **File:** [`.github/workflows/release.yml`](file:///Users/2.o/businesskit/.github/workflows/release.yml)

#### Change 2.1: Workflow Dispatch Inputs (Lines 7 to 20)
Allows manually running only the Windows 7 build or targeting a specific release tag without re-building macOS, Linux, or Android:
```yaml
  workflow_dispatch:
    inputs:
      target_job:
        description: 'Target build job to run'
        required: false
        default: 'all'
        type: choice
        options:
          - all
          - win7-only
      tag_name:
        description: 'Release tag name (optional, auto-detected from tag or Cargo.toml if blank)'
        required: false
        default: ''
```

#### Change 2.2: Job Execution Guard (Lines 23–24 and 113)
Prevents standard jobs from re-running when `target_job: win7-only`:
```yaml
  release:
    if: github.event_name == 'push' || (github.event_name == 'workflow_dispatch' && inputs.target_job != 'win7-only')
```
```yaml
  release-android:
    needs: [release]
    if: github.event_name == 'push' || (github.event_name == 'workflow_dispatch' && inputs.target_job != 'win7-only')
```

#### Change 2.3: Decouple Windows 7 Job (Line 258)
Removed `needs: [release]` from `release-win7` so it executes in parallel or independently on manual dispatch.

#### Change 2.4: Dynamic Tag Resolution (Lines 267 to 281)
Resolves the release tag dynamically from workflow dispatch input, git tag, or `src-tauri/Cargo.toml`:
```powershell
      - name: Resolve Release Tag
        id: resolve_tag
        shell: pwsh
        run: |
          $inputTag = "${{ inputs.tag_name }}".Trim()
          if (-not [string]::IsNullOrEmpty($inputTag)) {
            $tag = $inputTag
          } elseif ($env:GITHUB_REF_TYPE -eq 'tag') {
            $tag = $env:GITHUB_REF_NAME
          } else {
            $cargoVer = (Get-Content "src-tauri\Cargo.toml" | Select-String '^version\s*=\s*"([^"]+)"').Matches.Groups[1].Value.Trim()
            $tag = "v$cargoVer"
          }
          Write-Host "Resolved release tag: $tag"
          "tag=$tag" | Out-File -FilePath $env:GITHUB_OUTPUT -Append -Encoding utf8
```

#### Change 2.5: Rust Toolchain (Lines 288 to 292)
Updated from obsolete `1.77.2` to `dtolnay/rust-toolchain@stable`:
```yaml
      - name: install Rust stable
        uses: dtolnay/rust-toolchain@stable
        with:
          targets: x86_64-pc-windows-msvc
```

#### Change 2.6: Fixed WebView2 109 Download & Directory Flattening (Lines 305 to 330)
Downloads the archive from the permanent mirror and flattens any double-nested directories:
```powershell
      - name: Download & Extract Fixed WebView2 Runtime 109
        shell: pwsh
        run: |
          New-Item -ItemType Directory -Force -Path "src-tauri\Microsoft.WebView2.FixedVersionRuntime.109.0.1518.78.x64" | Out-Null
          $wv2Url = "https://github.com/westinyang/WebView2RuntimeArchive/releases/download/109.0.1518.78/Microsoft.WebView2.FixedVersionRuntime.109.0.1518.78.x64.cab"
          Write-Host "Downloading Fixed WebView2 109 Runtime from $wv2Url..."
          Invoke-WebRequest -Uri $wv2Url -OutFile "src-tauri\wv2.cab" -UserAgent "Mozilla/5.0"
          Write-Host "Extracting CAB archive..."
          if (Get-Command 7z -ErrorAction SilentlyContinue) {
            7z x "src-tauri\wv2.cab" -o"src-tauri\Microsoft.WebView2.FixedVersionRuntime.109.0.1518.78.x64" -y
          } else {
            expand.exe "src-tauri\wv2.cab" -F:* "src-tauri\Microsoft.WebView2.FixedVersionRuntime.109.0.1518.78.x64"
          }
          Remove-Item "src-tauri\wv2.cab" -Force

          # Flatten double-nested folder if the archive extracted an internal root directory with the same name
          $nestedDir = "src-tauri\Microsoft.WebView2.FixedVersionRuntime.109.0.1518.78.x64\Microsoft.WebView2.FixedVersionRuntime.109.0.1518.78.x64"
          if (Test-Path $nestedDir) {
            Write-Host "Flattening double-nested WebView2 directory..."
            Get-ChildItem -Path $nestedDir | Move-Item -Destination "src-tauri\Microsoft.WebView2.FixedVersionRuntime.109.0.1518.78.x64" -Force
            Remove-Item $nestedDir -Force -Recurse
          }
```

#### Change 2.7: Clean Build Environment (Lines 335 to 360)
Removed global host-polluting `RUSTFLAGS="-C link-arg=/SUBSYSTEM:WINDOWS,6.1"` that broke host build scripts.

#### Change 2.8: Artifact Preparation & Updater Manifest (Lines 365 to 400)
Extracts generated signatures and creates the dedicated Windows 7 auto-updater manifest (`latest-win7.json`):
```powershell
          # Handle updater signature & manifest artifacts
          $exeFile = Get-ChildItem -Path "src-tauri\target\release\bundle\nsis\*.exe" | Select-Object -First 1
          $sigFile = Get-ChildItem -Path "src-tauri\target\release\bundle\nsis\*.exe.sig" | Select-Object -First 1
          if ($exeFile) {
            $win7ExeName = $exeFile.Name -replace "-setup\.exe$", "-win7-setup.exe"
            if ($win7ExeName -eq $exeFile.Name) { $win7ExeName = $exeFile.BaseName + "-win7" + $exeFile.Extension }

            $sigContent = ""
            if ($sigFile) {
              $sigContent = (Get-Content $sigFile.FullName -Raw).Trim()
              Copy-Item $sigFile.FullName -Destination "src-tauri\target\release\bundle\win7-release\$win7ExeName.sig"
            }

            $tag = "${{ steps.resolve_tag.outputs.tag }}"
            $date = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
            $manifest = @{
              version = $tag
              notes = "BusinessKit Windows 7 Release $tag"
              pub_date = $date
              platforms = @{
                "windows-x86_64" = @{
                  signature = $sigContent
                  url = "https://github.com/businesskitai/businesskit/releases/download/$tag/$win7ExeName"
                }
              }
            } | ConvertTo-Json -Depth 5
            Set-Content -Path "src-tauri\target\release\bundle\win7-release\latest-win7.json" -Value $manifest
          }
```

#### Change 2.9: Release Upload Conditions (Lines 405 to 415)
Updated upload conditions to support `workflow_dispatch` and target the dynamic `steps.resolve_tag.outputs.tag`.

---

### 3. `src-tauri/src/commands/updater.rs`
* **File:** [`src-tauri/src/commands/updater.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/updater.rs)

#### Change 3.1: Windows 7 Multi-Tier Detection (Lines 84 to 140)
Detects Windows 7 via:
1. Presence of offline `109.0.1518.78` runtime next to binary.
2. `WEBVIEW2_BROWSER_EXECUTABLE_FOLDER` containing `109.`.
3. Shell `ver` check outputting version `6.1.` (Windows 7) or `6.2.`/`6.3.` (Windows 8/8.1).

#### Change 3.2: Download Asset Resolver (Lines 150 to 260)
Routes Windows 7 machines exclusively to `BusinessKit_*_x64-win7-setup.exe` while modern Windows 10/11 machines download the featherweight `BusinessKit_*_x64-setup.exe` (~18 MB).

---

### 4. `src-tauri/tauri.win7.conf.json`
* **File:** [`src-tauri/tauri.win7.conf.json`](file:///Users/2.o/businesskit/src-tauri/tauri.win7.conf.json)
* **Lines:** Lines 1 to 18

```json
{
  "$schema": "https://schema.tauri.app/config/2",
  "plugins": {
    "updater": {
      "endpoints": [
        "https://github.com/businesskitai/businesskit/releases/latest/download/latest-win7.json"
      ]
    }
  },
  "bundle": {
    "windows": {
      "webviewInstallMode": {
        "type": "fixedRuntime",
        "path": "./Microsoft.WebView2.FixedVersionRuntime.109.0.1518.78.x64"
      }
    }
  }
}
```

---

### 5. `package.json`
* **File:** [`package.json`](file:///Users/2.o/businesskit/package.json)
* **Line:** Line 36

```json
"build:win7": "npm run tauri build -- --config src-tauri/tauri.win7.conf.json"
```

---

## 4. End-User Windows 7 Setup Instructions

To run BusinessKit on a clean Windows 7 SP1 PC:

1. **Prerequisites Installed on PC:**
   - **Windows 7 Service Pack 1 (SP1, Build 7601)**
   - **KB4474419** (SHA-2 code signing update)
   - **Microsoft Visual C++ 2015–2022 Redistributable (x64)** (`vc_redist.x64.exe`)
   - **VxKex** (API Extensions for Windows 7)
2. **Configure VxKex (Run once in elevated CMD):**
   ```cmd
   "C:\Program Files\VxKex\KexCfg.exe" /EXE:"C:\Users\%USERNAME%\AppData\Local\BusinessKit\businesskit.exe" /ENABLE:1 /WINVERSPOOF:NONE
   ```
   *(Setting `/WINVERSPOOF:NONE` is mandatory: it supplies missing kernel time functions while keeping Windows 7 DWM window rendering intact).*
3. **Launch the Application:**
   Double-click the desktop shortcut or `businesskit.exe`. Software rendering and runtime path detection engage automatically.

---

## 5. UI Adaptability & Edge-to-Edge Windows Presentation

### 1. SlideOver Edge-to-Edge Without Containment Traps
- Top-level layout elements (`.app-layout`, `.app-main`, `.app-content`) do not use `container-type: inline-size`.
- This ensures fixed-positioned overlay drawers like `<SlideOver>` render edge-to-edge covering the full viewport height and width.

### 2. Scoped Container Queries & Responsive Reflow
- Container queries are scoped strictly to the specific widget wrappers that do not contain modals:
  - `.dash-stats-wrapper` (`container-name: dash-stats`)
  - `.bottom-grid-wrap` (`container-name: bottom-grid-wrap`)
- Breakpoints:
  - `> 1050px`: 4 columns (`repeat(4, minmax(0, 1fr))`)
  - `561px – 1050px`: 2 columns (`repeat(2, minmax(0, 1fr))`)
  - `<= 560px`: 1 column (`repeat(1, minmax(0, 1fr))`)
- Added explicit fallback `.app-layout.agent-open` and `.app-main.agent-open` overrides so when `AgentChatSidebar` opens on screens up to 1550px, the 4 stats cards and 4 bottom cards reflow cleanly into 2 columns (or 1 column on <= 900px screens) without horizontal squeezing or clipping.
