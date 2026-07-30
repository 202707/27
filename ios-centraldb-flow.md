# iOS CentralDB Fix — How We Fixed It

## Problem

On iOS, the app showed `central_db=false | user_db=false | license=inactive` while macOS
worked perfectly. The iOS debug panel showed:

```
setup_err=Some("Central DB connect failed: TLS error: no valid native root CA
certificates found (0 invalid)")
```

### Root Cause

`libsql` 0.6+ uses `rustls-native-certs` internally to discover system CA certificates.
On iOS, the app sandbox **cannot access the system keychain** where root CAs live.
Every HTTPS connection to Turso fails at TLS handshake.

macOS works because `rustls-native-certs` can read `/System/Library/Keychains/SystemRootCertificates.keychain`.

---

## Solution — TursoConn HTTP Shim

Replaced CentralDB's `libsql::Builder::new_remote()` with a pure-`reqwest` HTTP client
talking to the Turso HTTP pipeline API (`/v2/pipeline`).

`reqwest` compiled with `rustls-tls` bundles **Mozilla's WebPKI root CA list** via
`webpki-roots` — works on all platforms including iOS sandbox.

---

## Files Changed

### `src-tauri/src/db/turso.rs` — New TursoConn shim

```rust
pub struct TursoConn {
    pipeline_url: String,     // {db_url}/v2/pipeline
    auth_header: String,      // Bearer {token}
    client: reqwest::Client,  // webpki-roots bundled, works on iOS
}
```

Provides:
- `query(sql, Vec<TursoParam>) -> Result<TursoRows>`
- `execute(sql, Vec<TursoParam>) -> Result<u64>`
- `TursoRow::get::<T>(idx)?` — same ergonomics as libsql::Row
- `turso_params![]` macro — drop-in for `libsql::params![]`

### `src-tauri/src/db/central.rs` — Switched to TursoConn

All CentralDB queries now go through TursoConn HTTP instead of libsql remote.

### `src-tauri/src/commands/deploy.rs`, `team.rs`, `organization.rs`, `rbac.rs`

All `libsql::params![...]` on central_conn calls → `crate::turso_params![...]`

---

## Verification

```bash
cargo check --target aarch64-apple-ios   # iOS
cargo check                               # macOS
```

Before fix (iOS): `central_db=false | profiles_in_ctx: 0`
After fix (iOS):  `central_db=true  | profiles_in_ctx: 3`

---

## Next: iOS Keychain for UserDB Credentials

UserDB URL + token are saved to the OS keychain after first login.

- **macOS**: `keyring::Entry::new("io.businesskit.app", "turso_url_{profile_id}")` ✓
- **iOS**: Same keyring crate with `apple-native` — Security.framework is available on iOS.
  No Keychain Sharing entitlement needed for same-app keychain items.

If `store_in_keychain()` is failing silently on iOS:
1. Test whether `keyring::Entry::new().set_password()` returns an error on iOS
2. Add a file-based fallback in the app's sandboxed data directory if needed
