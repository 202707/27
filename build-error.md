However, if the use case is to inject component styleContent, use 'useStyles$()' instead, it will be a lot more efficient.
See <https://qwik.dev/docs/core/styles/#usestyles> for more information.
error[E0061]: this function takes 1 argument but 0 arguments were supplied
   --> src/commands/organization.rs:46:24
    |
 46 |     let auth_session = crate::commands::auth::auth_status()
    |                        ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^-- argument #1 of type `AppHandle` is missing
    |
note: function defined here
   --> src/commands/auth.rs:501:8
    |
501 | pub fn auth_status(app: AppHandle) -> Result<Option<AuthInfo>, String> {
    |        ^^^^^^^^^^^ --------------
help: provide the argument
    |
 46 |     let auth_session = crate::commands::auth::auth_status(/*AppHandle*/)
    |                                                           +++++++++++++++

error[E0061]: this function takes 1 argument but 0 arguments were supplied
   --> src/commands/organization.rs:457:29
    |
457 |             let auth_info = crate::commands::auth::auth_status()
    |                             ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^-- argument #1 of type `AppHandle` is missing
    |
note: function defined here
   --> src/commands/auth.rs:501:8
    |
501 | pub fn auth_status(app: AppHandle) -> Result<Option<AuthInfo>, String> {
    |        ^^^^^^^^^^^ --------------
help: provide the argument
    |
457 |             let auth_info = crate::commands::auth::auth_status(/*AppHandle*/)
    |                                                                +++++++++++++++

error[E0061]: this function takes 1 argument but 0 arguments were supplied
   --> src/commands/organization.rs:485:25
    |
485 |         let auth_info = crate::commands::auth::auth_status()
    |                         ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^-- argument #1 of type `AppHandle` is missing
    |
note: function defined here
   --> src/commands/auth.rs:501:8
    |
501 | pub fn auth_status(app: AppHandle) -> Result<Option<AuthInfo>, String> {
    |        ^^^^^^^^^^^ --------------
help: provide the argument
    |
485 |         let auth_info = crate::commands::auth::auth_status(/*AppHandle*/)
    |                                                            +++++++++++++++

error[E0061]: this function takes 1 argument but 0 arguments were supplied
   --> src/commands/organization.rs:523:9
    |
523 |         crate::commands::auth::auth_status()?.ok_or_else(|| "Not authenticated".to_string())?;
    |         ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^-- argument #1 of type `AppHandle` is missing
    |
note: function defined here
   --> src/commands/auth.rs:501:8
    |
501 | pub fn auth_status(app: AppHandle) -> Result<Option<AuthInfo>, String> {
    |        ^^^^^^^^^^^ --------------
help: provide the argument
    |
523 |         crate::commands::auth::auth_status(/*AppHandle*/)?.ok_or_else(|| "Not authenticated".to_string())?;
    |                                            +++++++++++++++

error[E0061]: this function takes 1 argument but 0 arguments were supplied
   --> src/commands/organization.rs:549:9
    |
549 |         crate::commands::auth::auth_status()?.ok_or_else(|| "Not authenticated".to_string())?;
    |         ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^-- argument #1 of type `AppHandle` is missing
    |
note: function defined here
   --> src/commands/auth.rs:501:8
    |
501 | pub fn auth_status(app: AppHandle) -> Result<Option<AuthInfo>, String> {
    |        ^^^^^^^^^^^ --------------
help: provide the argument
    |
549 |         crate::commands::auth::auth_status(/*AppHandle*/)?.ok_or_else(|| "Not authenticated".to_string())?;
    |                                            +++++++++++++++

error[E0061]: this function takes 1 argument but 0 arguments were supplied
    --> src/commands/organization.rs:1174:16
     |
1174 |     let auth = crate::commands::auth::auth_status()?.ok_or("Not logged in")?;
     |                ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^-- argument #1 of type `AppHandle` is missing
     |
note: function defined here
    --> src/commands/auth.rs:501:8
     |
 501 | pub fn auth_status(app: AppHandle) -> Result<Option<AuthInfo>, String> {
     |        ^^^^^^^^^^^ --------------
help: provide the argument
     |
1174 |     let auth = crate::commands::auth::auth_status(/*AppHandle*/)?.ok_or("Not logged in")?;
     |                                                   +++++++++++++++

error[E0061]: this function takes 1 argument but 0 arguments were supplied
   --> src/commands/team.rs:42:21
    |
 42 |     let auth_info = crate::commands::auth::auth_status()
    |                     ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^-- argument #1 of type `AppHandle` is missing
    |
note: function defined here
   --> src/commands/auth.rs:501:8
    |
501 | pub fn auth_status(app: AppHandle) -> Result<Option<AuthInfo>, String> {
    |        ^^^^^^^^^^^ --------------
help: provide the argument
    |
 42 |     let auth_info = crate::commands::auth::auth_status(/*AppHandle*/)
    |                                                        +++++++++++++++

error[E0061]: this function takes 1 argument but 0 arguments were supplied
   --> src/rbac.rs:23:9
    |
 23 |         crate::commands::auth::auth_status()?.ok_or_else(|| "Not authenticated".to_string())?;
    |         ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^-- argument #1 of type `AppHandle` is missing
    |
note: function defined here
   --> src/commands/auth.rs:501:8
    |
501 | pub fn auth_status(app: AppHandle) -> Result<Option<AuthInfo>, String> {
    |        ^^^^^^^^^^^ --------------
help: provide the argument
    |
 23 |         crate::commands::auth::auth_status(/*AppHandle*/)?.ok_or_else(|| "Not authenticated".to_string())?;
    |                                            +++++++++++++++

2:42:48 am [vite] (client) ✨ new dependencies optimized: @tauri-apps/api/core, @tauri-apps/plugin-dialog, @tauri-apps/api/window, @tauri-apps/plugin-deep-link, @tauri-apps/api/event, thesvg/x-formerly-twitter, thesvg/instagram, thesvg/facebook, thesvg/linkedin, thesvg/tiktok, thesvg/youtube, thesvg/pinterest, thesvg/threads, thesvg/reddit, thesvg/bluesky, thesvg/snapchat, @tauri-apps/plugin-shell, @tiptap/core, @tiptap/starter-kit, @tiptap/extension-image, @tiptap/extension-link, @tiptap/extension-underline, @tiptap/extension-youtube, @tiptap/extension-task-list, @tiptap/extension-task-item
2:42:48 am [vite] (client) ✨ optimized dependencies changed. reloading
For more information about this error, try `rustc --explain E0061`.
error: could not compile `businesskit` (lib) due to 8 previous errors
       Error failed to build Android app: `Failed to run`cargo build`: command ["cargo", "build", "--package", "businesskit", "--manifest-path", "/Users/2.o/businesskit/src-tauri/Cargo.toml", "--target", "aarch64-linux-android", "--features", "", "--lib"] exited with code 101
