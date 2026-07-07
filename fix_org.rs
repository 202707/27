use keyring::Entry;
use serde_json::Value;

fn main() {
    if let Ok(entry) = Entry::new("io.businesskit.app", "workos_session") {
        if let Ok(password) = entry.get_password() {
            if let Ok(json) = serde_json::from_str::<Value>(&password) {
                if let Some(org_id) = json.get("org_id").and_then(|v| v.as_str()) {
                    let path = dirs::data_local_dir().unwrap().join("businesskit").join("org_id.txt");
                    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
                    std::fs::write(&path, org_id).unwrap();
                    println!("Fixed! Wrote org_id: {} to {:?}", org_id, path);
                    return;
                }
            }
        }
    }
    println!("Failed to read org_id from keychain.");
}
