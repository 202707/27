warning: unused variable: `state`]
   --> src/commands/auth.rs:366:5
    |
366 |     state: State<'_, Arc<AppState>>,
    |     ^^^^^ help: if this is intentional, prefix it with an underscore: `_state`
    |
    = note: `#[warn(unused_variables)]` (part of `#[warn(unused)]`) on by default

warning: unused variable: `api_key`
   --> src/commands/auth.rs:374:9
    |
374 |     let api_key = option_env!("WORKOS_API_KEY")
    |         ^^^^^^^ help: if this is intentional, prefix it with an underscore: `_api_key`

warning: constant `CALLBACK_PORT` is never used
  --> src/commands/auth.rs:15:7
   |
15 | const CALLBACK_PORT: u16 = 4666;
   |       ^^^^^^^^^^^^^
   |
   = note: `#[warn(dead_code)]` (part of `#[warn(unused)]`) on by default

warning: constant `REDIRECT_URI` is never used
  --> src/commands/auth.rs:17:7
   |
17 | const REDIRECT_URI: &str = "<http://localhost:4666/callback>";
   |       ^^^^^^^^^^^^

warning: function `callback_html` is never used
   --> src/commands/auth.rs:161:4
    |
161 | fn callback_html(message: &str) -> String {
    |    ^^^^^^^^^^^^^

warning: function `recv_callback` is never used
   --> src/commands/auth.rs:315:4
    |
315 | fn recv_callback(
    |    ^^^^^^^^^^^^^

       Compiling businesskit v0.0.12 (/Users/2.o/businesskit/src-tauri)
warning: unused variable: `state`
   --> src/commands/auth.rs:366:5
    |
366 |     state: State<'_, Arc<AppState>>,
    |     ^^^^^ help: if this is intentional, prefix it with an underscore: `_state`
    |
    = note: `#[warn(unused_variables)]` (part of `#[warn(unused)]`) on by default

warning: unused variable: `api_key`
   --> src/commands/auth.rs:374:9
    |
374 |     let api_key = option_env!("WORKOS_API_KEY")
    |         ^^^^^^^ help: if this is intentional, prefix it with an underscore: `_api_key`

warning: constant `CALLBACK_PORT` is never used
  --> src/commands/auth.rs:15:7
   |
15 | const CALLBACK_PORT: u16 = 4666;
   |       ^^^^^^^^^^^^^
   |
   = note: `#[warn(dead_code)]` (part of `#[warn(unused)]`) on by default

warning: constant `REDIRECT_URI` is never used
  --> src/commands/auth.rs:17:7
   |
17 | const REDIRECT_URI: &str = "<http://localhost:4666/callback>";
   |       ^^^^^^^^^^^^

warning: function `callback_html` is never used
   --> src/commands/auth.rs:161:4
    |
161 | fn callback_html(message: &str) -> String {
    |    ^^^^^^^^^^^^^

warning: function `recv_callback` is never used
   --> src/commands/auth.rs:315:4
    |
315 | fn recv_callback(
    |    ^^^^^^^^^^^^^
