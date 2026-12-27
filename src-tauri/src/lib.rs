const SESSION_SERVICE: &str = "dev.pages.crafterscorporation.horizon";
const SESSION_ACCOUNT: &str = "session-token";

#[tauri::command]
fn get_session_token() -> Result<Option<String>, String> {
    let entry = keyring::Entry::new(SESSION_SERVICE, SESSION_ACCOUNT)
        .map_err(|_| "The operating system's secure credential store is unavailable.".to_string())?;
    match entry.get_password() {
        Ok(token) => Ok(Some(token)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(_) => Err("The session token could not be read from secure storage.".to_string()),
    }
}

#[tauri::command]
fn set_session_token(token: String) -> Result<(), String> {
    if !(32..=128).contains(&token.len()) || !token.bytes().all(|byte| byte.is_ascii_alphanumeric() || byte == b'_' || byte == b'-') {
        return Err("The session token has an invalid format.".to_string());
    }
    let entry = keyring::Entry::new(SESSION_SERVICE, SESSION_ACCOUNT)
        .map_err(|_| "The operating system's secure credential store is unavailable.".to_string())?;
    entry.set_password(&token)
        .map_err(|_| "The session token could not be saved to secure storage.".to_string())
}

#[tauri::command]
fn delete_session_token() -> Result<(), String> {
    let entry = keyring::Entry::new(SESSION_SERVICE, SESSION_ACCOUNT)
        .map_err(|_| "The operating system's secure credential store is unavailable.".to_string())?;
    match entry.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(_) => Err("The session token could not be removed from secure storage.".to_string()),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .invoke_handler(tauri::generate_handler![get_session_token, set_session_token, delete_session_token])
        .run(tauri::generate_context!())
        .expect("error while running Crafters Horizon");
}
