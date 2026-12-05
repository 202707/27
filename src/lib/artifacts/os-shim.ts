// src/lib/artifacts/os-shim.ts
// Browser shim for Node's `os` module required by `recast` inside `@hyperframes/sdk`.
export const EOL = "\n";
export function platform() {
  return "browser";
}
export function arch() {
  return "wasm32";
}
export function homedir() {
  return "/";
}
export function tmpdir() {
  return "/tmp";
}
export default { EOL, platform, arch, homedir, tmpdir };
