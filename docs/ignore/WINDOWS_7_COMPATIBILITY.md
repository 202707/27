# Windows 7 Compatibility & Legacy OS Deployment Guide

## Overview & Context

In regulated enterprise environments—particularly **pharmaceutical manufacturing, clinical laboratories, hospital workstations, and legacy retail POS terminals**—Windows 7 remains prevalent due to:
1. **FDA 21 CFR Part 11 / GAMP 5 validation requirements**: Recertifying analytical instrument operating systems can be prohibitively costly.
2. **Proprietary hardware drivers**: Laboratory instruments (spectrophotometers, chromatographs, legacy barcode scanners) often only provide Windows 7 drivers.
3. **Air-gapped local networks**: Workstations are intentionally kept offline or isolated from corporate WANs.

Because modern desktop runtimes target contemporary operating systems, this document explains why native Tauri v2 `.exe` builds cannot run directly on Windows 7, clarifies the role of Microsoft Edge, and details the production bridge options for legacy deployments.

---

## Can You Install Microsoft Edge on Windows 7?

### The Browser vs. The Tauri Runtime

| Component | Can It Install on Windows 7? | Does It Make `BusinessKit.exe` Work? |
| :--- | :--- | :--- |
| **Microsoft Edge Browser** | **Partial (Frozen at v109)** | **No** |
| **Microsoft Edge WebView2 Runtime** | **Only Fixed Version 109 (Manual CAB extraction)** | **No** |

1. **Microsoft Edge Browser Status**:
   - Microsoft officially ended Windows 7 and Windows 8.1 support for Microsoft Edge in **January 2023**.
   - You can still install **Microsoft Edge Version 109** (the final supported build). Any newer version (v110+) immediately halts the installer with an unsupported OS error.
   
2. **Why Installing Edge Does Not Fix the `.exe`**:
   - **Tauri requires WebView2, not the Edge browser**: Tauri embeds `WebView2Loader.dll` and communicates with the embeddable runtime, not the standalone Edge consumer browser.
   - **Missing Windows 10 Kernel APIs**: Even if Edge 109 and a Fixed Version WebView2 are present, the compiled Rust binary will crash instantly at startup with:
     ```text
     Entry Point Not Found (Error 0xc0000139)
     ```
     This occurs because modern Rust dependencies and Tauri's windowing layer (`tao` / `wry`) import Win32 APIs that physically do not exist in Windows 7's `kernel32.dll`, `user32.dll`, and `dcomp.dll` (such as Per-Monitor DPI v2, DirectComposition, and modern overlay titlebar hooks).

---

## Technical Bottlenecks for Native Execution

```
┌─────────────────────────────────────────────────────────────────┐
│                    BusinessKit.exe (Tauri v2)                   │
└───────────────┬─────────────────────────────────┬───────────────┘
                │ Requires                        │ Requires
┌───────────────▼─────────────────┐   ┌───────────▼───────────────┐
│     Windows 10/11 Kernel        │   │    Evergreen WebView2     │
│   (Per-Monitor DPI v2, DComp,   │   │  (Chromium 120+, Auto-    │
│    Modern Thread Pooling)       │   │   updating runtime)       │
└───────────────┬─────────────────┘   └───────────┬───────────────┘
                │                                 │
     ❌ Missing in Windows 7             ❌ Refuses install on Win 7
```

1. **Rust Compiler**: Modern Rust (1.78+) and key async crates (`tokio`, `reqwest`) dropped Tier 1 support for Windows 7 targets.
2. **Windowing & Display**: Window backdrop effects, borderless overlays (`"titleBarStyle": "Overlay"` in `tauri.conf.json`), and hardware compositor hooks fail under the legacy Windows 7 Desktop Window Manager (DWM).
3. **Backend Logic Coupling**: BusinessKit's static Qwik SSG frontend depends on the native Rust process via `invoke()` IPC. A browser cannot run the application alone because all business logic, database queries (`TursoConn`), and cryptography live in the local Rust backend.

---

## Production Deployment Solutions for Pharma & Windows 7

### Solution A: Virtual Appliance Bridge (`.ova` + Linux `.deb`) — Recommended

This approach packages the fully functional Linux `.deb` bundle (containing both the Qwik frontend and compiled Rust backend) inside a lightweight virtual machine.

#### Requirements
* Host: Windows 7 (64-bit) with **VirtualBox 6.1** installed (the last VirtualBox version supporting Windows 7 hosts).
* Hardware: VT-x / AMD-V enabled in host BIOS; minimum 2 GB Host RAM (1 GB allocated to VM).

#### How to Build the Appliance (`BusinessKit-Win7-Bridge.ova`)
> [!IMPORTANT]
> Because Windows 7 machines are Intel/AMD **`x86_64`**, this appliance must be built on an **x86_64 machine** (Intel PC, Linux workstation, or cloud VM). Do not build on Apple Silicon (ARM64) Macs, as ARM virtual machines cannot boot on x86 processors.

1. **Create Base VM**:
   - Hypervisor: VirtualBox.
   - OS: **Lubuntu 22.04 LTS (64-bit)** or **Debian 12 XFCE** (~300 MB idle RAM footprint).
   - Virtual Disk: 15 GB dynamically allocated (compresses down to ~2 GB).
   - RAM: 1024 MB, 1 vCPU.
2. **Install System Dependencies & Guest Additions**:
   ```bash
   sudo apt update
   sudo apt install -y virtualbox-guest-x11 virtualbox-guest-utils libwebkit2gtk-4.1-0 libssl3 libappindicator3-1
   ```
3. **Install BusinessKit Package**:
   ```bash
   sudo dpkg -i businesskit.deb
   sudo apt-get install -f -y
   ```
4. **Configure Autostart**:
   - Add `businesskit` to Session Autostart (`~/.config/autostart/businesskit.desktop`).
5. **Shrink & Export**:
   ```bash
   sudo apt clean
   sudo rm -rf /var/cache/apt/*
   sudo poweroff
   ```
   - In VirtualBox Manager: **File &rarr; Export Appliance...** &rarr; Select `Open Virtualization Format 1.0` &rarr; Save as `BusinessKit-Win7-Bridge.ova`.

#### End-User Experience in Pharma Lab
1. Operator installs VirtualBox 6.1 on the Windows 7 PC.
2. Double-clicks `BusinessKit-Win7-Bridge.ova` and selects **Import**.
3. Boots the VM and hits **`Host Key + L` (Right Ctrl + L)** to enter **Seamless Mode**:
   - The Linux desktop completely vanishes.
   - The BusinessKit application window floats directly on the Windows 7 desktop like a native application.

---

### Solution B: Enterprise Virtual Desktop / Remote App (VDI / RDP)

In hospital networks and large pharma corporations, running applications via centralized terminal servers is standard practice:
* **Architecture**: The modern `BusinessKit.exe` runs on a Windows Server 2022 / Windows 11 host (or cloud VM).
* **Client**: The Windows 7 workstation connects using **Remote Desktop (RDP)** or **Citrix Workspace**.
* **Advantage**: Zero virtual machine overhead on the legacy workstation, zero FDA re-validation needed on the local machine, and guaranteed full-speed hardware performance.

---

## Strategy Comparison

| Approach | Native `.exe` on Win 7 | OVA Bridge (`.deb`) | VDI / Citrix Terminal |
| :--- | :--- | :--- | :--- |
| **Compatibility** | ❌ Fails (`0xc0000139`) | ✅ 100% Functional | ✅ 100% Functional |
| **App Code Changes** | N/A | **Zero (Uses existing `.deb`)** | **Zero (Uses existing `.exe`)** |
| **Pharma IT Acceptance** | N/A | High (Self-contained appliance) | Highest (Industry standard) |
| **Host RAM Overhead** | N/A | ~512 MB – 1024 MB | ~50 MB (RDP client) |
| **Offline / Air-Gapped** | N/A | Supported (if local DB) | Requires internal LAN |
