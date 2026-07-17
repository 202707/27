🚧 Please note that development mode is slower than production.
   Compiling businesskit v0.1.0 (/Users/2.o/businesskit/src-tauri)
error[E0277]: the trait bound `Rows: std::default::Default` is not satisfied
    --> src/commands/social.rs:891:152
     |
 891 | ...' LIMIT 1", ()).await.ok().unwrap_or_default();
     |                               ^^^^^^^^^^^^^^^^^ the trait `std::default::Default` is not implemented for `Rows`
     |
note: required by a bound in `std::option::Option::<T>::unwrap_or_default`
    --> /Users/2.o/.rustup/toolchains/stable-aarch64-apple-darwin/lib/rustlib/src/rust/library/core/src/option.rs:1095:12
     |
1093 |     pub const fn unwrap_or_default(self) -> T
     |                  ----------------- required by a bound in this associated function
1094 |     where
1095 |         T: [const] Default,
     |            ^^^^^^^^^^^^^^^ required by this bound in `Option::<T>::unwrap_or_default`

error[E0277]: the trait bound `Rows: std::default::Default` is not satisfied
    --> src/commands/social.rs:926:210
     |
 926 | ....clone(), platform]).await.unwrap_or_default();
     |                               ^^^^^^^^^^^^^^^^^ the trait `std::default::Default` is not implemented for `Rows`
     |
note: required by a bound in `std::result::Result::<T, E>::unwrap_or_default`
    --> /Users/2.o/.rustup/toolchains/stable-aarch64-apple-darwin/lib/rustlib/src/rust/library/core/src/result.rs:1267:12
     |
1265 |     pub const fn unwrap_or_default(self) -> T
     |                  ----------------- required by a bound in this associated function
1266 |     where
1267 |         T: [const] Default + [const] Destruct,
     |            ^^^^^^^^^^^^^^^ required by this bound in `Result::<T, E>::unwrap_or_default`

warning: unused variable: `profile_id`
    --> src/commands/social.rs:1411:5
     |
1411 |     profile_id: String,
     |     ^^^^^^^^^^ help: if this is intentional, prefix it with an underscore: `_profile_id`
     |
     = note: `#[warn(unused_variables)]` (part of `#[warn(unused)]`) on by default

For more information about this error, try `rustc --explain E0277`.
warning: `businesskit` (lib) generated 1 warning
error: could not compile `businesskit` (lib) due to 2 previous errors; 1 warning emitted
