#!/usr/bin/env node
/**
 * BusinessKit iOS Dev Script
 *
 * Automatically:
 * 1. Prepares the simctl shim so Tauri doesn't prompt for the 15 GB Simulator download.
 * 2. Patches swift-rs for Xcode 16/27 symbol interop.
 * 3. Launches `tauri ios dev` with all flags and arguments.
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// 1. Ensure Cargo bin is in PATH & set iOS deployment target
const cargoBin = path.join(os.homedir(), '.cargo', 'bin');
if (!process.env.PATH || !process.env.PATH.includes(cargoBin)) {
  process.env.PATH = `${cargoBin}${path.delimiter}${process.env.PATH || ''}`;
}
process.env.IPHONEOS_DEPLOYMENT_TARGET = '15.0';

// 2. Ensure xcrun simctl check doesn't block on machines without the 15GB simulator installed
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
} catch {}

// 3. Ensure swift-rs promotes SwiftRs symbols on Xcode 16/27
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
            console.log(`[dev-ios] Patched swift-rs symbol globalization in ${full}`);
          }
        } else if (item.isFile() && item.name === 'view.rs' && full.includes('tao') && full.includes('ios')) {
          let content = fs.readFileSync(full, 'utf8');
          if (content.includes('Retained::as_ptr(&config) as _')) {
            content = content.replace(
              'Retained::as_ptr(&config) as _',
              'Retained::autorelease_return(config) as _'
            );
            fs.writeFileSync(full, content, 'utf8');
            console.log(`[dev-ios] Patched tao iOS scene configuration memory leak in ${full}`);
          }
        }
      }
    } catch {}
  }
  search(registrySrc);
}
patchSwiftRs();

// 4. Run Tauri iOS Dev
const tauriBin = path.join(ROOT_DIR, 'node_modules', '@tauri-apps', 'cli', 'tauri.js');
const devArgs = [
  'ios',
  'dev',
  '-c',
  'src-tauri/tauri.ios.conf.json',
  ...process.argv.slice(2),
];

const result = spawnSync(process.execPath, [tauriBin, ...devArgs], {
  stdio: 'inherit',
  env: process.env,
  cwd: ROOT_DIR,
});

process.exit(result.status ?? 0);

