warning: variable does not need to be mutable
   --> src/db/central.rs:118:13
    |
118 |         let mut workos_id = owner_id.to_string();
    |             ----^^^^^^^^^
    |             |
    |             help: remove this `mut`
    |
    = note: `#[warn(unused_mut)]` (part of `#[warn(unused)]`) on by default

warning: variable does not need to be mutable
   --> src/db/central.rs:119:13
    |
119 |         let mut internal_id = owner_id.to_string();
    |             ----^^^^^^^^^^^
    |             |
    |             help: remove this `mut`

warning: unused variable: `workos_id`
   --> src/db/central.rs:118:13
    |
118 |         let mut workos_id = owner_id.to_string();
    |             ^^^^^^^^^^^^^ help: if this is intentional, prefix it with an underscore: `_workos_id`
    |
    = note: `#[warn(unused_variables)]` (part of `#[warn(unused)]`) on by default

warning: unused variable: `internal_id`
   --> src/db/central.rs:119:13
    |
119 |         let mut internal_id = owner_id.to_string();
    |             ^^^^^^^^^^^^^^^ help: if this is intentional, prefix it with an underscore: `_internal_id`

warning: `businesskit` (lib) generated 4 warnings (run `cargo fix --lib -p businesskit` to apply 4 suggestions)
    Finished `release` profile [optimized] target(s) in 2m 32s
