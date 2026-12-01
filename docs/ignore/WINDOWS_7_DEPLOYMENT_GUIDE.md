# Windows 7 Deployment Guide (Debian Appliance Bridge)

## Overview & Workflow

This guide details the complete, production-ready process for delivering the **BusinessKit desktop app** to legacy **Windows 7 workstations** (such as pharmaceutical, healthcare, and clinical lab environments).

Because Windows 7 lacks modern Windows 10/11 kernel APIs and modern WebView2, you will:
1. **Build the appliance once on a modern Windows 11 PC** (~10 minutes).
2. **Export a single self-contained file (`BusinessKit-Win7-Bridge.ova`)** with BusinessKit pre-installed (~1 GB).
3. **Deploy to Windows 7 users** with a 1-click batch launcher.
4. **Future app updates**: Delivered automatically inside the VM as tiny **~18 MB** patches via Tauri's built-in updater—**no re-exporting the `.ova` ever required**.

---

```
┌─────────────────────────────────┐
│     Your Windows 11 PC          │
│  (Fast creation & export)       │
└────────────────┬────────────────┘
                 │ 1. Build & Export (One time: ~10 mins)
                 ▼
┌─────────────────────────────────┐
│   BusinessKit-Win7-Bridge.ova   │ (Pre-installed with BusinessKit .deb)
│          (~1 GB File)           │
└────────────────┬────────────────┘
                 │ 2. Distribute (USB drive or internal LAN)
                 ▼
┌─────────────────────────────────┐
│   Customer's Windows 7 PC       │
│   (VirtualBox 6.1 + 1-Click)    │
│   - Launches directly on Win 7  │
│   - Updates automatically (18MB)│
└─────────────────────────────────┘
```

---

## Part 1: Bake the Appliance on Your Windows 11 PC

You can build this VM via the **VirtualBox GUI** or via **PowerShell (Terminal)**.

### Method A: Fast Track using Pre-Installed Debian 12 VDI (Recommended)
This bypasses sitting through the Debian OS installation:
1. Download a ready-to-run Debian 12 XFCE image:
   - [OSBoxes Debian 12 (64-bit)](https://www.osboxes.org/debian/) (Download the VirtualBox `.vdi` image, ~800 MB).
2. Open **VirtualBox on Windows 11** &rarr; click **New**:
   - **Name**: `BusinessKit-Bridge`
   - **Type**: `Linux` &rarr; **Version**: `Debian (64-bit)`
   - **RAM**: `1024 MB` (1 GB)
   - **Hard Disk**: Select **"Use an existing virtual hard disk file"** &rarr; browse to the downloaded `.vdi`.
3. Start the VM.

---

### Method B: Clean Install using Debian 12 Netinst ISO
If installing from official Debian ISO:
1. Download the minimal ISO: [debian-12.x.x-amd64-netinst.iso](https://www.debian.org/distrib/) (~600 MB).
2. In VirtualBox on Windows 11:
   - Create VM: 1024 MB RAM, 1 CPU, 15 GB dynamic VDI disk.
   - Attach the ISO and start.
   - In the **Software Selection** screen:
     - [x] `Debian desktop environment`
     - [x] `XFCE`
     - [x] `standard system utilities`
     - [ ] `GNOME` (Leave unchecked to keep it light)

---

## Part 2: Install BusinessKit Inside Debian

Open the terminal inside your running Debian VM and paste the following commands:

```bash
# 1. Update package list and install WebKitGTK + VirtualBox integration
sudo apt update
sudo apt install -y virtualbox-guest-x11 virtualbox-guest-utils libwebkit2gtk-4.1-0 libssl3 libappindicator3-1 curl

# 2. Transfer and install your BusinessKit Linux package
sudo dpkg -i /path/to/businesskit.deb

# Automatically resolve any missing dependencies if needed:
sudo apt-get install -f -y

# 3. Configure BusinessKit to launch automatically on system boot
mkdir -p ~/.config/autostart
cat << 'EOF' > ~/.config/autostart/businesskit.desktop
[Desktop Entry]
Type=Application
Exec=businesskit
Hidden=false
NoDisplay=false
X-GNOME-Autostart-enabled=true
Name=BusinessKit
EOF

# 4. Clean system cache to shrink the final exported .ova size
sudo apt clean
sudo rm -rf /var/cache/apt/* /var/lib/apt/lists/*

# 5. Shut down the VM cleanly
sudo poweroff
```

---

## Part 3: Export to `BusinessKit-Win7-Bridge.ova` on Windows 11

Once the VM is shut down:

### Option 1: Via VirtualBox GUI
1. In VirtualBox on Windows 11, select **`BusinessKit-Bridge`**.
2. Click **File &rarr; Export Appliance...** (or press `Ctrl + E`).
3. Set the following settings:
   - **Format**: Select **`Open Virtualization Format 1.0 (OVF 1.0)`** *(Crucial: OVF 1.0 guarantees compatibility with older VirtualBox 6.1 on Windows 7)*.
   - **File**: `BusinessKit-Win7-Bridge.ova`
   - **MAC Address Policy**: `Include only NAT network adapter MAC addresses`.
4. Click **Export**.

### Option 2: Via Windows 11 PowerShell (Terminal)
```powershell
cd "C:\Program Files\Oracle\VirtualBox"
.\VBoxManage.exe export "BusinessKit-Bridge" -o "$HOME\Downloads\BusinessKit-Win7-Bridge.ova" --ovf10
```

> **Result:** You now have a single, self-contained **`BusinessKit-Win7-Bridge.ova`** file (~1 GB) with BusinessKit fully installed.

---

## Part 4: Client Deployment on Windows 7 Workstations

Provide your client or onsite technician with:
1. **VirtualBox 6.1 for Windows** installer ([VirtualBox-6.1.50-Win.exe](https://download.virtualbox.org/virtualbox/6.1.50/VirtualBox-6.1.50-161033-Win.exe)).
2. Your **`BusinessKit-Win7-Bridge.ova`** file.
3. The **`Launch-BusinessKit.bat`** launcher script below.

### 1-Click Launcher Script (`Launch-BusinessKit.bat`)
Place this `.bat` script in the same folder as the `.ova` file:

```bat
@echo off
set VBOX_PATH=C:\Program Files\Oracle\VirtualBox
set VM_NAME=BusinessKit-Bridge
set OVA_FILE=%~dp0BusinessKit-Win7-Bridge.ova

if not exist "%VBOX_PATH%\VBoxManage.exe" (
    echo Error: VirtualBox 6.1 is not installed in %VBOX_PATH%
    pause
    exit /b
)

cd /d "%VBOX_PATH%"

:: Check if the VM is already imported
VBoxManage list vms | findstr /C:"%VM_NAME%" >nul
if errorlevel 1 (
    echo [1/2] First-Time Setup: Importing BusinessKit Appliance...
    echo This will only take about 60 seconds...
    VBoxManage import "%OVA_FILE%"
    if errorlevel 1 (
        echo Failed to import appliance.
        pause
        exit /b
    )
)

:: Launch the VM
echo [2/2] Starting BusinessKit...
VBoxManage startvm "%VM_NAME%"

exit
```

### End-User Experience:
1. Double-click **`Launch-BusinessKit.bat`**.
2. **First Run**: Imports the appliance automatically (~60 seconds).
3. **Subsequent Runs**: Launches BusinessKit directly.
4. **Seamless Mode**: Press **`Right Ctrl + L`** to float the BusinessKit window directly onto the Windows 7 desktop.

---

## Part 5: How Future App Updates Work (18 MB Only)

**You NEVER re-export or re-download the 1 GB `.ova` file for app updates.**

The `.ova` is the machine foundation. Updates are handled entirely inside the app:

### Automatic Updates (Tauri Updater)
Your app is already configured with `tauri-plugin-updater`:
1. When you push a new release (e.g., `v0.0.22`), BusinessKit inside the VM detects the new release via GitHub.
2. It downloads the **18 MB** Linux patch automatically.
3. The app restarts into the new version in ~3 seconds.

### Manual Update (If air-gapped / offline)
If the lab machine is completely offline:
1. Transfer the new `businesskit_0.0.22_amd64.deb` (18 MB) on a USB drive.
2. Inside the VM terminal, run:
   ```bash
   sudo dpkg -i /media/usb/businesskit_0.0.22_amd64.deb
   ```

---

## Summary Checklist

| Step | Action | Time | Who Does It? |
| :--- | :--- | :--- | :--- |
| **1** | Bake Debian 12 + install `businesskit.deb` on Win 11 | ~10 mins | You (Once) |
| **2** | Export `BusinessKit-Win7-Bridge.ova` (OVF 1.0) | ~3 mins | You (Once) |
| **3** | Install VirtualBox 6.1 on target Windows 7 PC | ~2 mins | Client IT (Once) |
| **4** | Double-click `Launch-BusinessKit.bat` | ~1 min | Client User |
| **5** | Future App Updates | ~10 secs (18 MB) | Automatic |
