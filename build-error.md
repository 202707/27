   Compiling businesskit v0.0.5 (/Users/2.o/businesskit/src-tauri)
error[E0382]: use of moved value: `role`
   --> src/commands/team.rs:294:45
    |
265 |     role: String,
    |     ---- move occurs because `role` has type `std::string::String`, which does not implement the `Copy` trait
...
282 |         libsql::params![role, app_access, now, member_id.clone(), profile_id.clone()]
    |         ----------------------------------------------------------------------------- `role` moved due to this method call
...
294 |                             libsql::params![role, app_access, user_id]
    |                                             ^^^^ value used here after move
    |
note: `into_value` takes ownership of the receiver `self`, which moves `role`
   --> /Users/2.o/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/libsql-0.6.0/src/params.rs:257:19
    |
257 |     fn into_value(self) -> Result<Value>;
    |                   ^^^^
help: you can `clone` the value and consume it, but this might not be your desired behavior
    |
282 |         libsql::params![role.clone(), app_access, now, member_id.clone(), profile_id.clone()]
    |                             ++++++++

error[E0382]: use of moved value: `app_access`
   --> src/commands/team.rs:294:51
    |
266 |     app_access: String,
    |     ---------- move occurs because `app_access` has type `std::string::String`, which does not implement the `Copy` trait
...
282 |         libsql::params![role, app_access, now, member_id.clone(), profile_id.clone()]
    |         ----------------------------------------------------------------------------- `app_access` moved due to this method call
...
294 |                             libsql::params![role, app_access, user_id]
    |                                                   ^^^^^^^^^^ value used here after move
    |
help: you can `clone` the value and consume it, but this might not be your desired behavior
    |
282 |         libsql::params![role, app_access.clone(), now, member_id.clone(), profile_id.clone()]
    |                                         ++++++++

For more information about this error, try `rustc --explain E0382`.
error: could not compile `businesskit` (lib) due to 2 previous errors
