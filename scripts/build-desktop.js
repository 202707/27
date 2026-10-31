#!/usr/bin/env node
/**
 * BusinessKit Desktop Build & Auto-Notarize Script
 *
 * Automatically:
 * 1. Loads environment variables (.env) safely without space-truncation issues.
 * 2. Sets APPLE_SIGNING_IDENTITY on macOS.
 * 3. Runs Tauri desktop build.
 * 4. Submits the generated .dmg to Apple Notary Service using "notary-profile" and staples it.
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// 1. Ensure Cargo bin is in PATH
const cargoBin = path.join(os.homedir(), '.cargo', 'bin');
if (!process.env.PATH || !process.env.PATH.includes(cargoBin)) {
  process.env.PATH = `${cargoBin}${path.delimiter}${process.env.PATH || ''}`;
}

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

// 3. Configure default Apple Developer ID on macOS if not already overridden
const DEFAULT_APPLE_SIGNING_IDENTITY = 'Developer ID Application: Kaushal Kumar (2C77ZB7Z5U)';
if (process.platform === 'darwin' && !process.env.APPLE_SIGNING_IDENTITY) {
  process.env.APPLE_SIGNING_IDENTITY = DEFAULT_APPLE_SIGNING_IDENTITY;
}

console.log('\x1b[34m==============================================\x1b[0m');
console.log('\x1b[1;36m BusinessKit Desktop Build & Package\x1b[0m');
if (process.platform === 'darwin') {
  console.log(`\x1b[32m Signing Identity:\x1b[0m ${process.env.APPLE_SIGNING_IDENTITY}`);
}
console.log('\x1b[34m==============================================\x1b[0m\n');

// 4. Run Tauri Build
const forwardArgs = process.argv.slice(2).filter((arg) => arg !== '--skip-notarize');
const skipNotarize = process.argv.includes('--skip-notarize');

const tauriBin = path.join(ROOT_DIR, 'node_modules', '@tauri-apps', 'cli', 'tauri.js');
const buildArgs = ['build', ...forwardArgs];

const buildResult = spawnSync(process.execPath, [tauriBin, ...buildArgs], {
  stdio: 'inherit',
  env: process.env,
  cwd: ROOT_DIR,
});

if (buildResult.status !== 0) {
  console.error(`\n\x1b[31mBuild failed with exit code ${buildResult.status}\x1b[0m`);
  process.exit(buildResult.status ?? 1);
}

// 5. On macOS, automatically Notarize and Staple the DMG
if (process.platform === 'darwin') {
  if (skipNotarize) {
    console.log('\n\x1b[33mSkipping notarization (--skip-notarize specified).\x1b[0m');
    process.exit(0);
  }

  const dmgDir = path.join(ROOT_DIR, 'src-tauri', 'target', 'release', 'bundle', 'dmg');
  if (fs.existsSync(dmgDir)) {
    const dmgFiles = fs.readdirSync(dmgDir).filter((file) => file.endsWith('.dmg'));
    if (dmgFiles.length === 0) {
      console.log('\n\x1b[33mNo .dmg file found to notarize.\x1b[0m');
    } else {
      for (const dmg of dmgFiles) {
        const dmgPath = path.join(dmgDir, dmg);
        console.log(`\n\x1b[34m==============================================\x1b[0m`);
        console.log(`\x1b[1;36m Notarizing with Apple: ${dmg}\x1b[0m`);
        console.log(`\x1b[34m==============================================\x1b[0m\n`);

        console.log(`Submitting to Apple Notary Service via profile "notary-profile"...`);
        const notaryResult = spawnSync(
          'xcrun',
          ['notarytool', 'submit', dmgPath, '--keychain-profile', 'notary-profile', '--wait'],
          { stdio: 'inherit' }
        );

        if (notaryResult.status === 0) {
          console.log(`\n\x1b[32m✓ Notarization approved! Stapling ticket to ${dmg}...\x1b[0m`);
          const stapleResult = spawnSync('xcrun', ['stapler', 'staple', dmgPath], { stdio: 'inherit' });
          if (stapleResult.status === 0) {
            console.log(`\x1b[1;32m✓ Successfully stapled notarization ticket to ${dmg}!\x1b[0m`);
          } else {
            console.warn(`\x1b[33mWarning: Stapling returned non-zero code ${stapleResult.status}\x1b[0m`);
          }
        } else {
          console.error(`\x1b[31mError: Notarization submission failed with code ${notaryResult.status}.\x1b[0m`);
          console.log(`Tip: To build without notarizing, pass --skip-notarize`);
        }
      }
    }
  }
}

console.log(`\n\x1b[1;32m✓ Desktop build process completed successfully!\x1b[0m\n`);

