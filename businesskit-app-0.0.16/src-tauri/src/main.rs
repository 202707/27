// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    std::panic::set_hook(Box::new(|info| {
        let msg = match info.payload().downcast_ref::<&'static str>() {
            Some(s) => *s,
            None => match info.payload().downcast_ref::<String>() {
                Some(s) => &s[..],
                None => "Box<dyn Any>",
            },
        };
        let location = info.location().unwrap();
        let log = format!(
            "Panic occurred in file '{}' at line {}: {}\n",
            location.file(),
            location.line(),
            msg
        );
        std::fs::write("/tmp/panic.txt", log).ok();
    }));

    app_lib::run();
}
