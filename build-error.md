warning: static `ALLOW_APP_QUIT` is never used
  --> src/lib.rs:15:8
   |
15 | static ALLOW_APP_QUIT: AtomicBool = AtomicBool::new(false);
   |        ^^^^^^^^^^^^^^
   |
   = note: `#[warn(dead_code)]` (part of `#[warn(unused)]`) on by default

warning: function `should_hide_on_close` is never used
  --> src/lib.rs:19:15
   |
19 | pub(crate) fn should_hide_on_close(
   |               ^^^^^^^^^^^^^^^^^^^^

warning: function `load_keep_running_in_background_pref` is never used
  --> src/lib.rs:27:15
   |
27 | pub(crate) fn load_keep_running_in_background_pref() -> bool {
   |               ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
