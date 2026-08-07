use std::fs;
use tauri::Manager;

/// The desktop document's home: the app-data directory, created on demand.
/// The document lives on the user's disk (CLAUDE.md §3); the web layer
/// persists through this seam and never sees a path of its own.
#[tauri::command]
fn default_log_path(app: tauri::AppHandle) -> Result<String, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("valoric.log").to_string_lossy().into_owned())
}

#[tauri::command]
fn save_log(path: String, content: String) -> Result<(), String> {
    fs::write(path, content).map_err(|e| e.to_string())
}

#[tauri::command]
fn load_log(path: String) -> Result<String, String> {
    fs::read_to_string(path).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_dialog::init())
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .invoke_handler(tauri::generate_handler![default_log_path, save_log, load_log])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
