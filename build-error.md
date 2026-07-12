error[E0428]: the name `__tauri_command_name_list_connections` is defined multiple times
   --> src/commands/connections.rs:91:1
    |
 91 | #[tauri::command]
    | ^^^^^^^^^^^^^^^^^ `__tauri_command_name_list_connections` redefined here
    |
   ::: src/commands/social.rs:442:1
    |
442 | #[tauri::command]
    | ----------------- previous definition of the macro `__tauri_command_name_list_connections` here
    |
    = note: `__tauri_command_name_list_connections` must be defined only once in the macro namespace of this module
    = note: this error originates in the attribute macro `tauri::command` (in Nightly builds, run with -Z macro-backtrace for more info)

error[E0428]: the name `__cmd__list_connections` is defined multiple times
   --> src/commands/connections.rs:91:1
    |
 91 | #[tauri::command]
    | ^^^^^^^^^^^^^^^^^ `__cmd__list_connections` redefined here
    |
   ::: src/commands/social.rs:442:1
    |
442 | #[tauri::command]
    | ----------------- previous definition of the macro `__cmd__list_connections` here
    |
    = note: `__cmd__list_connections` must be defined only once in the macro namespace of this module
    = note: this error originates in the attribute macro `tauri::command` (in Nightly builds, run with -Z macro-backtrace for more info)

error[E0428]: the name `__tauri_command_name_create_connection` is defined multiple times
   --> src/commands/connections.rs:133:1
    |
133 | #[tauri::command]
    | ^^^^^^^^^^^^^^^^^ `__tauri_command_name_create_connection` redefined here
    |
   ::: src/commands/social.rs:480:1
    |
480 | #[tauri::command]
    | ----------------- previous definition of the macro `__tauri_command_name_create_connection` here
    |
    = note: `__tauri_command_name_create_connection` must be defined only once in the macro namespace of this module
    = note: this error originates in the attribute macro `tauri::command` (in Nightly builds, run with -Z macro-backtrace for more info)

error[E0428]: the name `__cmd__create_connection` is defined multiple times
   --> src/commands/connections.rs:133:1
    |
133 | #[tauri::command]
    | ^^^^^^^^^^^^^^^^^ `__cmd__create_connection` redefined here
    |
   ::: src/commands/social.rs:480:1
    |
480 | #[tauri::command]
    | ----------------- previous definition of the macro `__cmd__create_connection` here
    |
    = note: `__cmd__create_connection` must be defined only once in the macro namespace of this module
    = note: this error originates in the attribute macro `tauri::command` (in Nightly builds, run with -Z macro-backtrace for more info)

error[E0432]: unresolved import `crate::app_state`
 --> src/commands/connections.rs:6:12
  |
6 | use crate::app_state::AppState;
  |            ^^^^^^^^^ could not find `app_state` in the crate root

        Info File src-tauri/src/lib.rs changed. Rebuilding application...                                                                         
        Info DevCommand (`cargo  run --no-default-features --color always --`)
   Compiling businesskit v0.1.0 (/Users/2.o/businesskit/src-tauri)
error[E0428]: the name `__tauri_command_name_list_connections` is defined multiple times
   --> src/commands/connections.rs:91:1
    |
 91 | #[tauri::command]
    | ^^^^^^^^^^^^^^^^^ `__tauri_command_name_list_connections` redefined here
    |
   ::: src/commands/social.rs:442:1
    |
442 | #[tauri::command]
    | ----------------- previous definition of the macro `__tauri_command_name_list_connections` here
    |
    = note: `__tauri_command_name_list_connections` must be defined only once in the macro namespace of this module
    = note: this error originates in the attribute macro `tauri::command` (in Nightly builds, run with -Z macro-backtrace for more info)

error[E0428]: the name `__cmd__list_connections` is defined multiple times
   --> src/commands/connections.rs:91:1
    |
 91 | #[tauri::command]
    | ^^^^^^^^^^^^^^^^^ `__cmd__list_connections` redefined here
    |
   ::: src/commands/social.rs:442:1
    |
442 | #[tauri::command]
    | ----------------- previous definition of the macro `__cmd__list_connections` here
    |
    = note: `__cmd__list_connections` must be defined only once in the macro namespace of this module
    = note: this error originates in the attribute macro `tauri::command` (in Nightly builds, run with -Z macro-backtrace for more info)

error[E0428]: the name `__tauri_command_name_create_connection` is defined multiple times
   --> src/commands/connections.rs:133:1
    |
133 | #[tauri::command]
    | ^^^^^^^^^^^^^^^^^ `__tauri_command_name_create_connection` redefined here
    |
   ::: src/commands/social.rs:480:1
    |
480 | #[tauri::command]
    | ----------------- previous definition of the macro `__tauri_command_name_create_connection` here
    |
    = note: `__tauri_command_name_create_connection` must be defined only once in the macro namespace of this module
    = note: this error originates in the attribute macro `tauri::command` (in Nightly builds, run with -Z macro-backtrace for more info)

error[E0428]: the name `__cmd__create_connection` is defined multiple times
   --> src/commands/connections.rs:133:1
    |
133 | #[tauri::command]
    | ^^^^^^^^^^^^^^^^^ `__cmd__create_connection` redefined here
    |
   ::: src/commands/social.rs:480:1
    |
480 | #[tauri::command]
    | ----------------- previous definition of the macro `__cmd__create_connection` here
    |
    = note: `__cmd__create_connection` must be defined only once in the macro namespace of this module
    = note: this error originates in the attribute macro `tauri::command` (in Nightly builds, run with -Z macro-backtrace for more info)

error[E0432]: unresolved import `crate::app_state`
 --> src/commands/connections.rs:6:12
  |
6 | use crate::app_state::AppState;
  |            ^^^^^^^^^ could not find `app_state` in the crate root

Some errors have detailed explanations: E0428, E0432.
For more information about an error, try `rustc --explain E0428`.
