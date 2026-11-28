#!/usr/bin/env node
/**
 * BusinessKit Release & Version Bump Automation
 *
 * Usage:
 *   node scripts/release.js <new-version> [versionCode] [--push]
 *
 * Examples:
 *   node scripts/release.js 0.0.22
 *   node scripts/release.js 0.0.22 22
 *   node scripts/release.js 0.0.22 22 --push
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const args = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const flags = new Set(process.argv.slice(2).filter((arg) => arg.startsWith('--')));

const shouldPush = flags.has('--push');
const skipBuild = flags.has('--skip-build');

if (args.length === 0) {
  console.error(`\x1b[31mError: Missing new version argument.\x1b[0m`);
  console.log(`\nUsage:`);
  console.log(`  node scripts/release.js <new-version> [versionCode] [--push] [--skip-build]`);
  console.log(`\nExample:`);
  console.log(`  node scripts/release.js 0.0.22 22 --push\n`);
  process.exit(1);
}

const rawVersion = args[0].trim();
const newVersion = rawVersion.startsWith('v') ? rawVersion.slice(1) : rawVersion;
const newTag = `v${newVersion}`;

// Derive versionCode if not explicitly supplied
let versionCode = args[1] ? parseInt(args[1], 10) : null;
if (!versionCode || Number.isNaN(versionCode)) {
  const parts = newVersion.split('.');
  const lastNum = parseInt(parts[parts.length - 1], 10);
  versionCode = !Number.isNaN(lastNum) ? lastNum : 1;
}

console.log(`\x1b[34m==============================================\x1b[0m`);
console.log(`\x1b[1;36m BusinessKit Version Bump: ${newTag} (versionCode: ${versionCode})\x1b[0m`);
console.log(`\x1b[34m==============================================\x1b[0m\n`);

// 1. package.json
const pkgPath = path.join(ROOT_DIR, 'package.json');
let pkgContent = fs.readFileSync(pkgPath, 'utf8');
pkgContent = pkgContent.replace(/"version":\s*"[^"]+"/, `"version": "${newVersion}"`);
fs.writeFileSync(pkgPath, pkgContent, 'utf8');
console.log(`\x1b[32m✓\x1b[0m package.json (${newVersion})`);

// 2. package-lock.json
const pkgLockPath = path.join(ROOT_DIR, 'package-lock.json');
if (fs.existsSync(pkgLockPath)) {
  let pkgLockContent = fs.readFileSync(pkgLockPath, 'utf8');
  // Update root version and packages[""].version
  let replacedCount = 0;
  pkgLockContent = pkgLockContent.replace(/"version":\s*"[^"]+"/g, (match) => {
    if (replacedCount < 2) {
      replacedCount++;
      return `"version": "${newVersion}"`;
    }
    return match;
  });
  fs.writeFileSync(pkgLockPath, pkgLockContent, 'utf8');
  console.log(`\x1b[32m✓\x1b[0m package-lock.json (${newVersion})`);
}

// 3. src-tauri/Cargo.toml
const cargoPath = path.join(ROOT_DIR, 'src-tauri', 'Cargo.toml');
let cargoContent = fs.readFileSync(cargoPath, 'utf8');
cargoContent = cargoContent.replace(/^version\s*=\s*"[^"]+"/m, `version = "${newVersion}"`);
fs.writeFileSync(cargoPath, cargoContent, 'utf8');
console.log(`\x1b[32m✓\x1b[0m src-tauri/Cargo.toml (${newVersion})`);

// 4. src-tauri/tauri.conf.json & src-tauri/tauri.ios.conf.json
const tauriConfPath = path.join(ROOT_DIR, 'src-tauri', 'tauri.conf.json');
let tauriConfContent = fs.readFileSync(tauriConfPath, 'utf8');
tauriConfContent = tauriConfContent.replace(/"version":\s*"[^"]+"/, `"version": "${newVersion}"`);
if (tauriConfContent.includes('"bundleVersion"')) {
  tauriConfContent = tauriConfContent.replace(/"bundleVersion":\s*"[^"]+"/, `"bundleVersion": "${versionCode}"`);
}
fs.writeFileSync(tauriConfPath, tauriConfContent, 'utf8');

const tauriIosConfPath = path.join(ROOT_DIR, 'src-tauri', 'tauri.ios.conf.json');
if (fs.existsSync(tauriIosConfPath)) {
  let tauriIosContent = fs.readFileSync(tauriIosConfPath, 'utf8');
  if (tauriIosContent.includes('"bundleVersion"')) {
    tauriIosContent = tauriIosContent.replace(/"bundleVersion":\s*"[^"]+"/, `"bundleVersion": "${versionCode}"`);
    fs.writeFileSync(tauriIosConfPath, tauriIosContent, 'utf8');
  }
}
console.log(`\x1b[32m✓\x1b[0m src-tauri/tauri.conf.json (${newVersion}, bundleVersion: ${versionCode})`);

// 5. src-tauri/gen/android/app/build.gradle.kts
const gradlePath = path.join(ROOT_DIR, 'src-tauri', 'gen', 'android', 'app', 'build.gradle.kts');
if (fs.existsSync(gradlePath)) {
  let gradleContent = fs.readFileSync(gradlePath, 'utf8');
  gradleContent = gradleContent.replace(
    /versionCode\s*=\s*tauriProperties\.getProperty\("tauri\.android\.versionCode",\s*"\d+"\)\.toInt\(\)\.coerceAtLeast\(\d+\)/,
    `versionCode = tauriProperties.getProperty("tauri.android.versionCode", "${versionCode}").toInt().coerceAtLeast(${versionCode})`
  );
  gradleContent = gradleContent.replace(
    /versionName\s*=\s*tauriProperties\.getProperty\("tauri\.android\.versionName",\s*"[^"]+"\)/,
    `versionName = tauriProperties.getProperty("tauri.android.versionName", "${newVersion}")`
  );
  fs.writeFileSync(gradlePath, gradleContent, 'utf8');
  console.log(`\x1b[32m✓\x1b[0m src-tauri/gen/android/app/build.gradle.kts (versionCode: ${versionCode}, versionName: ${newVersion})`);
}

// 6. src-tauri/src/commands/agents/mcp_server.rs
const mcpServerPath = path.join(ROOT_DIR, 'src-tauri', 'src', 'commands', 'agents', 'mcp_server.rs');
if (fs.existsSync(mcpServerPath)) {
  let mcpContent = fs.readFileSync(mcpServerPath, 'utf8');
  mcpContent = mcpContent.replace(
    /"serverInfo":\s*\{\s*"name":\s*"businesskit",\s*"version":\s*"[^"]*"\s*\}/,
    `"serverInfo": {\n                            "name": "businesskit",\n                            "version": "${newVersion}"\n                        }`
  );
  fs.writeFileSync(mcpServerPath, mcpContent, 'utf8');
  console.log(`\x1b[32m✓\x1b[0m src-tauri/src/commands/agents/mcp_server.rs (${newVersion})`);
}

// 7. src-tauri/src/commands/updater.rs (uses env!("CARGO_PKG_VERSION") dynamically)
console.log(`\x1b[32m✓\x1b[0m src-tauri/src/commands/updater.rs (dynamic CARGO_PKG_VERSION: ${newVersion})`);

// 8. src/components/app/AppTopbar.tsx & src/lib/github-release.ts
const topbarPath = path.join(ROOT_DIR, 'src', 'components', 'app', 'AppTopbar.tsx');
if (fs.existsSync(topbarPath)) {
  let topbarContent = fs.readFileSync(topbarPath, 'utf8');
  topbarContent = topbarContent.replace(
    /function getOsDownloadInfo\(tag\s*=\s*"[^"]*",/g,
    `function getOsDownloadInfo(tag = "${newTag}",`
  );
  topbarContent = topbarContent.replace(
    /const currentAppVersion\s*=\s*useSignal\("[^"]+"\);/g,
    `const currentAppVersion = useSignal("${newVersion}");`
  );
  fs.writeFileSync(topbarPath, topbarContent, 'utf8');
  console.log(`\x1b[32m✓\x1b[0m src/components/app/AppTopbar.tsx (${newTag} / ${newVersion})`);
}

const ghReleasePath = path.join(ROOT_DIR, 'src', 'lib', 'github-release.ts');
if (fs.existsSync(ghReleasePath)) {
  let ghContent = fs.readFileSync(ghReleasePath, 'utf8');
  ghContent = ghContent.replace(
    /const FALLBACK_TAG\s*=\s*"[^"]+";/,
    `const FALLBACK_TAG = "${newTag}";`
  );
  ghContent = ghContent.replace(
    /const FALLBACK_VER\s*=\s*"[^"]+";/,
    `const FALLBACK_VER = "${newVersion}";`
  );
  fs.writeFileSync(ghReleasePath, ghContent, 'utf8');
  console.log(`\x1b[32m✓\x1b[0m src/lib/github-release.ts (${newTag} / ${newVersion})`);
}

// 9. src-tauri/gen/apple/businesskit_iOS/Info.plist
const iosPlistPath = path.join(ROOT_DIR, 'src-tauri', 'gen', 'apple', 'businesskit_iOS', 'Info.plist');
if (fs.existsSync(iosPlistPath)) {
  let plistContent = fs.readFileSync(iosPlistPath, 'utf8');
  plistContent = plistContent.replace(
    /<key>CFBundleShortVersionString<\/key>\s*<string>[^<]+<\/string>/,
    `<key>CFBundleShortVersionString</key>\n\t<string>${newVersion}</string>`
  );
  plistContent = plistContent.replace(
    /<key>CFBundleVersion<\/key>\s*<string>[^<]+<\/string>/,
    `<key>CFBundleVersion</key>\n\t<string>${versionCode}</string>`
  );
  fs.writeFileSync(iosPlistPath, plistContent, 'utf8');
  console.log(`\x1b[32m✓\x1b[0m src-tauri/gen/apple/businesskit_iOS/Info.plist (${newVersion} / ${versionCode})`);
}

// 10. src-tauri/gen/apple/project.yml
const iosProjectYmlPath = path.join(ROOT_DIR, 'src-tauri', 'gen', 'apple', 'project.yml');
if (fs.existsSync(iosProjectYmlPath)) {
  let ymlContent = fs.readFileSync(iosProjectYmlPath, 'utf8');
  ymlContent = ymlContent.replace(/CFBundleShortVersionString:\s*[^\n]+/, `CFBundleShortVersionString: ${newVersion}`);
  ymlContent = ymlContent.replace(/CFBundleVersion:\s*"?[^"\n]+"?/, `CFBundleVersion: "${versionCode}"`);
  fs.writeFileSync(iosProjectYmlPath, ymlContent, 'utf8');
  console.log(`\x1b[32m✓\x1b[0m src-tauri/gen/apple/project.yml (${newVersion} / ${versionCode})`);
}

if (!skipBuild) {
  console.log(`\n\x1b[33mRunning verification (cargo check & npm run build)...\x1b[0m`);
  try {
    console.log(`  > cargo check (updates src-tauri/Cargo.lock)`);
    execSync('cargo check', { cwd: path.join(ROOT_DIR, 'src-tauri'), stdio: 'inherit' });
    console.log(`  > npm run build`);
    execSync('npm run build', { cwd: ROOT_DIR, stdio: 'inherit' });
    console.log(`\x1b[32m✓\x1b[0m Verification passed successfully.\n`);
  } catch (err) {
    console.error(`\x1b[31mVerification failed! Please fix the errors before committing.\x1b[0m`);
    process.exit(1);
  }
} else {
  console.log(`\x1b[33mSkipping verification builds (--skip-build specified).\x1b[0m\n`);
}

if (shouldPush) {
  console.log(`\x1b[33mExecuting Git commit, tag, and push...\x1b[0m`);
  execSync('git add .', { cwd: ROOT_DIR, stdio: 'inherit' });
  const commitMsg = `release: ${newTag} (versionCode ${versionCode})`;
  execSync(`git commit -m "${commitMsg}"`, { cwd: ROOT_DIR, stdio: 'inherit' });
  execSync(`git tag ${newTag}`, { cwd: ROOT_DIR, stdio: 'inherit' });
  execSync('git push origin main', { cwd: ROOT_DIR, stdio: 'inherit' });
  execSync(`git push origin ${newTag}`, { cwd: ROOT_DIR, stdio: 'inherit' });
  console.log(`\n\x1b[1;32m🎉 Successfully released and pushed ${newTag} to origin!\x1b[0m\n`);
} else {
  console.log(`\x1b[1;32m✓ All files updated successfully to ${newTag}.\x1b[0m`);
  console.log(`\nNext steps to commit and push:\n`);
  console.log(`  git add .`);
  console.log(`  git commit -m "release: ${newTag} (versionCode ${versionCode})"`);
  console.log(`  git tag ${newTag}`);
  console.log(`  git push origin main`);
  console.log(`  git push origin ${newTag}`);
  console.log(`\n(Or run with --push next time to automate this step)\n`);
}
