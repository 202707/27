# Windows 7 Native `.exe` Build Guide

## Overview

This guide explains how to compile a standalone, native Windows 7 executable (`.exe`) for BusinessKit using **Tauri v2**, **Rust 1.77.2**, and the **Fixed WebView2 Runtime 109**.

This build is isolated from the main release pipeline:
* **Standard Build (`npm run build:desktop`)**: Featherweight **~18 MB** installer for Windows 10, Windows 11, macOS, and Linux using modern Evergreen WebView2.
* **Windows 7 Build (`npm run build:win7`)**: Standalone **~160 MB** installer embedding the offline Chromium 109 runtime for **Windows 7 SP1**.

---

## Prerequisites on the Build Machine

1. **Rust Toolchain 1.77.2**:
   * Rust 1.77.2 is the final release of Rust that included fallback timer and synchronization APIs for Windows 7 before support was dropped in Rust 1.78.
   ```bash
   rustup install 1.77.2
   rustup default 1.77.2
   rustc --version # Must output: rustc 1.77.2
   ```

2. **Fixed WebView2 Runtime 109 CAB File**:
   * Download the official Microsoft archive:
     [Microsoft.WebView2.FixedVersionRuntime.109.0.1518.78.x64.cab](https://msedge.sf.dl.delivery.mp.microsoft.com/filestreamingservice/files/0612444b-4a57-41a4-9662-79013dfeb8bb/Microsoft.WebView2.FixedVersionRuntime.109.0.1518.78.x64.cab) (~130 MB).

---

## Step-by-Step Build Process

### Step 1: Extract the Fixed Runtime into `src-tauri`

Extract the downloaded `.cab` file directly into your project's `src-tauri` folder:

```powershell
# In PowerShell / Command Prompt from project root:
expand path\to\Microsoft.WebView2.FixedVersionRuntime.109.0.1518.78.x64.cab -F:* src-tauri\Microsoft.WebView2.FixedVersionRuntime.109.0.1518.78.x64
```

Verify that the following folder exists:
`src-tauri/Microsoft.WebView2.FixedVersionRuntime.109.0.1518.78.x64/msedgewebview2.exe`

---

### Step 2: Verify Configuration Override

The configuration override is located at [`src-tauri/tauri.win7.conf.json`](file:///Users/2.o/businesskit/src-tauri/tauri.win7.conf.json):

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

### Step 3: Run the Build

Run the dedicated build script:

```bash
npm run build:win7
```

*(This internally executes `npm run tauri build -- --config src-tauri/tauri.win7.conf.json`).*

---

### Step 4: Output Location

Once the build finishes, your installer will be in:
`src-tauri/target/release/bundle/nsis/BusinessKit_0.0.21_x64-setup.exe`

---

## Client System Requirements (Target Windows 7 PC)

To run this `.exe`, the customer's Windows 7 PC must meet these basic requirements:

1. **Windows 7 Service Pack 1 (SP1, Build 7601)**:
   * **Mandatory.** Raw 2009 Windows 7 (RTM) will not boot Chromium 109.
   * *(Note: 99.9% of real-world business & pharma PCs already have SP1 installed).*
2. **Microsoft Visual C++ 2015–2022 Redistributable (x64)**:
   * Download: [vc_redist.x64.exe](https://aka.ms/vs/17/release/vc_redist.x64.exe)

---

## Build Comparison

| Feature | Standard Desktop Build | Windows 7 Build (`build:win7`) |
| :--- | :--- | :--- |
| **Command** | `npm run build:desktop` | `npm run build:win7` |
| **Installer Size** | **~18 MB** | **~160 MB** (Embedded Chromium 109) |
| **Target OS** | Windows 10, 11, macOS, Linux | Windows 7 SP1, Windows 8, Windows 8.1 |
| **Chromium Engine** | Modern Evergreen (Auto-updating) | Fixed Version 109 |
| **Rust Toolchain** | Latest stable | Locked to **1.77.2** |
| **Internet at Install** | Required (first boot) | **100% Offline Capable** |
