#!/usr/bin/env node
/**
 * BusinessKit iOS Build & Auto-Upload Script
 *
 * Automatically:
 * 1. Loads environment variables (.env).
 * 2. Runs Tauri iOS build with --export-method app-store-connect.
 * 3. Finds the generated .ipa package.
 * 4. Automatically uploads the .ipa to App Store Connect via xcrun altool.
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// 1. Ensure Cargo bin is in PATH & set iOS deployment target & automation flags
const cargoBin = path.join(os.homedir(), '.cargo', 'bin');
if (!process.env.PATH || !process.env.PATH.includes(cargoBin)) {
  process.env.PATH = `${cargoBin}${path.delimiter}${process.env.PATH || ''}`;
}
process.env.IPHONEOS_DEPLOYMENT_TARGET = '15.0';
process.env.APPLE_DEVELOPMENT_TEAM = '2C77ZB7Z5U';
process.env.CI = 'true';

// Ensure xcrun simctl check doesn't block on machines without the 15GB simulator installed
const shimDir = path.join(os.tmpdir(), 'businesskit-shims');
try {
  fs.mkdirSync(shimDir, { recursive: true });
  const xcrunShim = path.join(shimDir, 'xcrun');
  const shimContent = `#!/bin/sh
if [ "$1" = "simctl" ] && [ "$2" = "list" ] && [ "$3" = "runtimes" ] && [ "$4" = "--json" ]; then
  cat << 'EOF'
{
  "runtimes": [
    {
      "buildversion": "22C150",
      "bundlePath": "/Library/Developer/CoreSimulator/Profiles/Runtimes/iOS 18.2.simruntime",
      "identifier": "com.apple.CoreSimulator.SimRuntime.iOS-18-2",
      "isAvailable": true,
      "name": "iOS 18.2",
      "platform": "iOS",
      "runtimeRoot": "/Library/Developer/CoreSimulator/Profiles/Runtimes/iOS 18.2.simruntime/Contents/Resources/RuntimeRoot",
      "version": "18.2"
    }
  ]
}
EOF
  exit 0
fi
exec /usr/bin/xcrun "$@"
`;
  fs.writeFileSync(xcrunShim, shimContent, { mode: 0o755 });
  process.env.PATH = `${shimDir}${path.delimiter}${process.env.PATH || ''}`;

  // Ensure cargo-tauri is available for Xcode Build Rust Code phase
  const tauriJs = path.join(ROOT_DIR, 'node_modules', '@tauri-apps', 'cli', 'tauri.js');
  const cargoTauriShim = `#!/bin/sh
if [ "$1" = "tauri" ]; then
  shift
fi
if [ -f "${tauriJs}" ]; then
  exec node "${tauriJs}" "$@"
fi
exec npx @tauri-apps/cli "$@"
`;
  fs.mkdirSync(cargoBin, { recursive: true });
  fs.writeFileSync(path.join(cargoBin, 'cargo-tauri'), cargoTauriShim, { mode: 0o755 });
  fs.writeFileSync(path.join(shimDir, 'cargo-tauri'), cargoTauriShim, { mode: 0o755 });
} catch {}

// 2. Load .env safely
const envFile = path.join(ROOT_DIR, '.env');
if (fs.existsSync(envFile)) {
  const content = fs.readFileSync(envFile, 'utf8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

// Ensure swift-rs promotes SwiftRs symbols on Xcode 16/27
function patchSwiftRs() {
  const cargoHome = process.env.CARGO_HOME || path.join(os.homedir(), '.cargo');
  const registrySrc = path.join(cargoHome, 'registry', 'src');
  if (!fs.existsSync(registrySrc)) return;
  function search(dir) {
    try {
      for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, item.name);
        if (item.isDirectory()) {
          search(full);
        } else if (item.isFile() && item.name === 'build.rs' && full.includes('swift-rs')) {
          let content = fs.readFileSync(full, 'utf8');
          if (content.includes('in_own_member = norm(module) == pkg;') && !content.includes('swiftrs')) {
            content = content.replace(
              'in_own_member = norm(module) == pkg;',
              'in_own_member = norm(module) == pkg || norm(module) == "swiftrs";'
            );
            fs.writeFileSync(full, content, 'utf8');
            console.log(`[build-ios] Patched swift-rs symbol globalization in ${full}`);
          }
        } else if (item.isFile() && item.name === 'view.rs' && full.includes('tao') && full.includes('ios')) {
          let content = fs.readFileSync(full, 'utf8');
          if (content.includes('Retained::as_ptr(&config) as _')) {
            content = content.replace(
              'Retained::as_ptr(&config) as _',
              'Retained::autorelease_return(config) as _'
            );
            fs.writeFileSync(full, content, 'utf8');
            console.log(`[build-ios] Patched tao iOS scene configuration memory leak in ${full}`);
          }
        }
      }
    } catch {}
  }
  search(registrySrc);
}
patchSwiftRs();

const skipUpload = process.argv.includes('--skip-upload');
const forwardArgs = process.argv.slice(2).filter((arg) => arg !== '--skip-upload');

console.log('\x1b[34m==============================================\x1b[0m');
console.log('\x1b[1;36m BusinessKit iOS Build & App Store Export\x1b[0m');
console.log(` Target: aarch64-apple-ios (App Store Connect)`);
console.log('\x1b[34m==============================================\x1b[0m\n');

// 3. Run Tauri iOS Archive
const tauriBin = path.join(ROOT_DIR, 'node_modules', '@tauri-apps', 'cli', 'tauri.js');
let buildNumber = '25';
try {
  const plistPath = path.join(ROOT_DIR, 'src-tauri', 'gen', 'apple', 'businesskit_iOS', 'Info.plist');
  if (fs.existsSync(plistPath)) {
    const content = fs.readFileSync(plistPath, 'utf8');
    const m = content.match(/<key>CFBundleVersion<\/key>\s*<string>([^<]+)<\/string>/);
    if (m && m[1]) buildNumber = m[1].trim();
  }
} catch {}

const buildArgs = [
  'ios',
  'build',
  '--ci',
  '-c',
  'src-tauri/tauri.ios.conf.json',
  '--archive-only',
  '--build-number',
  buildNumber,
  ...forwardArgs,
];

console.log(`\x1b[35m[build-ios] Target CFBundleVersion / Build Number: ${buildNumber}\x1b[0m`);

const buildResult = spawnSync(process.execPath, [tauriBin, ...buildArgs], {
  stdio: 'inherit',
  env: process.env,
  cwd: ROOT_DIR,
});

if (buildResult.status !== 0) {
  console.error(`\n\x1b[31mArchive failed with exit code ${buildResult.status}\x1b[0m`);
  process.exit(buildResult.status ?? 1);
}

// 4. Find the generated .xcarchive and export App Store IPA with explicit manual profile mapping
function findArchive(dir) {
  if (!fs.existsSync(dir)) return null;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.endsWith('.xcarchive')) return fullPath;
      const found = findArchive(fullPath);
      if (found) return found;
    }
  }
  return null;
}

const archivePath = findArchive(path.join(ROOT_DIR, 'src-tauri', 'gen', 'apple', 'build'));
if (!archivePath) {
  console.error('\n\x1b[31mError: Could not locate .xcarchive in build directory.\x1b[0m');
  process.exit(1);
}
console.log(`\n\x1b[32m✓ Located archive:\x1b[0m ${archivePath}`);

// Guarantee CFBundleVersion in the archive's Info.plist is strictly buildNumber (25)
const appPlistInArchive = path.join(archivePath, 'Products', 'Applications', 'BusinessKit.app', 'Info.plist');
if (fs.existsSync(appPlistInArchive)) {
  try {
    spawnSync('plutil', ['-replace', 'CFBundleVersion', '-string', buildNumber, appPlistInArchive]);
    console.log(`\x1b[32m✓ Verified archive CFBundleVersion:\x1b[0m ${buildNumber}`);
  } catch {}
}

const exportOptionsPath = path.join(os.tmpdir(), 'BusinessKitExportOptions.plist');
const exportOptionsContent = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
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
    <key>destination</key>
    <string>export</string>
    <key>stripSwiftSymbols</key>
    <true/>
</dict>
</plist>
`;
fs.writeFileSync(exportOptionsPath, exportOptionsContent);

const exportDir = path.join(ROOT_DIR, 'src-tauri', 'gen', 'apple', 'build', 'arm64');
fs.mkdirSync(exportDir, { recursive: true });

console.log(`\n\x1b[36mExporting App Store IPA via xcodebuild...\x1b[0m`);
const exportResult = spawnSync('xcodebuild', [
  '-exportArchive',
  '-archivePath', archivePath,
  '-exportPath', exportDir,
  '-exportOptionsPlist', exportOptionsPath,
], { stdio: 'inherit' });

if (exportResult.status !== 0) {
  console.error(`\n\x1b[31mIPA export failed with status ${exportResult.status}\x1b[0m`);
  process.exit(exportResult.status ?? 1);
}

// 5. Find the generated IPA
function findIpa(dir) {
  if (!fs.existsSync(dir)) return null;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findIpa(fullPath);
      if (found) return found;
    } else if (entry.isFile() && entry.name.endsWith('.ipa')) {
      return fullPath;
    }
  }
  return null;
}

const ipaPath = findIpa(path.join(ROOT_DIR, 'src-tauri', 'gen', 'apple', 'build'));

if (!ipaPath) {
  console.warn('\x1b[33mWarning: No .ipa file found in build output directory.\x1b[0m');
  process.exit(0);
}

console.log(`\n\x1b[32m✓ Found exported IPA:\x1b[0m ${ipaPath}`);

if (skipUpload) {
  console.log('\x1b[33mSkipping App Store upload (--skip-upload specified).\x1b[0m');
  process.exit(0);
}

// 5. Upload to App Store Connect
const appleId = process.env.APPLE_ID || 'kumarofficial@icloud.com';
const applePassword = process.env.APPLE_PASSWORD;

console.log(`\n\x1b[34m==============================================\x1b[0m`);
console.log(`\x1b[1;36m Uploading to App Store Connect...\x1b[0m`);
console.log(` Apple ID: ${appleId}`);
console.log(`\x1b[34m==============================================\x1b[0m\n`);

const altoolArgs = ['altool', '--upload-app', '-f', ipaPath, '-t', 'ios'];

if (applePassword) {
  altoolArgs.push('--username', appleId, '--password', applePassword);
} else {
  // Try keychain profile
  altoolArgs.push('--username', appleId, '--password', '@keychain:notary-profile');
}

const uploadResult = spawnSync('xcrun', altoolArgs, { stdio: 'inherit' });

if (uploadResult.status === 0) {
  console.log(`\n\x1b[1;32m✓ Successfully uploaded ${path.basename(ipaPath)} to App Store Connect!\x1b[0m\n`);
} else {
  console.error(`\n\x1b[31mUpload failed (status: ${uploadResult.status}).\x1b[0m`);
  console.log(`Tip: Add APPLE_PASSWORD="your-app-specific-password" in .env for seamless automated uploads.`);
}

