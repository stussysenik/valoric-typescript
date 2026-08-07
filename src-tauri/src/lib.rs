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

#[cfg(test)]
mod tests {
    use std::path::PathBuf;
    use std::sync::atomic::{AtomicU32, Ordering};

    use super::*;

    static NEXT: AtomicU32 = AtomicU32::new(0);

    fn fresh_dir(tag: &str) -> PathBuf {
        let n = NEXT.fetch_add(1, Ordering::Relaxed);
        let dir = std::env::temp_dir().join(format!(
            "valoric-seam-{}-{tag}-{n}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    /// A canonical v0.1.0 line — the seam moves bytes, the core owns meaning.
    const SAMPLE: &str =
        "{\"seq\":0,\"t\":1,\"w\":\"human\",\"kind\":\"set\",\"payload\":{\"path\":\"box/1\",\"fields\":{\"x\":5}}}\n";

    /// The seam contract, round trip: save_log writes exactly the bytes given,
    /// load_log returns exactly those bytes. No canonicalization, no folding,
    /// no surprises — the seam is a pipe (CLAUDE.md §3: I/O lives here, logic
    /// lives in the core, which canonicalizes before and after).
    #[test]
    fn save_then_load_round_trips_the_bytes_identically() {
        let dir = fresh_dir("roundtrip");
        let path = dir.join("doc.ndjson");
        save_log(path.to_string_lossy().into_owned(), SAMPLE.to_string()).unwrap();
        let loaded = load_log(path.to_string_lossy().into_owned()).unwrap();
        assert_eq!(loaded, SAMPLE, "the seam must return exactly the saved bytes");
    }

    /// First run is a missing file, and a missing file is an empty document —
    /// the face treats '' as 'no document yet'. An empty file must read as an
    /// empty string, never an error and never a surprise.
    #[test]
    fn load_log_reads_an_empty_file_as_an_empty_document() {
        let dir = fresh_dir("empty");
        let path = dir.join("doc.ndjson");
        fs::write(&path, "").unwrap();
        let loaded = load_log(path.to_string_lossy().into_owned()).unwrap();
        assert_eq!(loaded, "", "an empty store file is a first run, not an error");
    }

    /// A missing file refuses by name (an Err carries the OS's name), never a
    /// panic and never a silent empty Ok — the call site must not mistake a
    /// read failure for an empty document.
    #[test]
    fn load_log_refuses_a_missing_file_by_name() {
        let dir = fresh_dir("missing");
        let path = dir.join("no-such.ndjson");
        let err = load_log(path.to_string_lossy().into_owned()).unwrap_err();
        assert!(!err.is_empty(), "a refusal must carry a name");
        assert!(
            err.contains("No such file") || err.contains("NotFound"),
            "the refusal must name the missing file, got: {err}"
        );
    }

    /// A directory path refuses by name — reading a directory is not an
    /// empty document, it is a caller error surfaced as a named Err.
    #[test]
    fn load_log_refuses_a_directory_path() {
        let dir = fresh_dir("dir-load");
        let err = load_log(dir.to_string_lossy().into_owned()).unwrap_err();
        assert!(!err.is_empty(), "a refusal must carry a name");
    }

    /// Invalid UTF-8 refuses by name — the seam never guesses at a document's
    /// bytes; a non-text store file is a named error, not silent mojibake.
    #[test]
    fn load_log_refuses_invalid_utf8_by_name() {
        let dir = fresh_dir("utf8");
        let path = dir.join("doc.ndjson");
        fs::write(&path, [0xff, 0xfe, 0x00, 0x01]).unwrap();
        let err = load_log(path.to_string_lossy().into_owned()).unwrap_err();
        assert!(!err.is_empty(), "a refusal must carry a name");
        assert!(
            err.contains("stream did not contain valid UTF-8"),
            "the refusal must name the encoding, got: {err}"
        );
    }

    /// save_log refuses when the parent directory does not exist — a save
    /// that silently dropped bytes would be worse than a refusal.
    #[test]
    fn save_log_refuses_when_the_parent_is_missing() {
        let dir = fresh_dir("parent");
        let path = dir.join("no").join("such").join("doc.ndjson");
        let err = save_log(path.to_string_lossy().into_owned(), SAMPLE.to_string()).unwrap_err();
        assert!(!err.is_empty(), "a refusal must carry a name");
    }

    /// save_log refuses a directory path — writing onto a directory is never
    /// silently allowed.
    #[test]
    fn save_log_refuses_a_directory_path() {
        let dir = fresh_dir("dir-save");
        let err = save_log(dir.to_string_lossy().into_owned(), SAMPLE.to_string()).unwrap_err();
        assert!(!err.is_empty(), "a refusal must carry a name");
    }

    /// Two saves to one path: the second replaces the first wholesale — the
    /// document is one file, and the face writes the whole document every
    /// time (the durable log is the core's concern, not this seam's).
    #[test]
    fn save_log_replaces_the_previous_document_wholesale() {
        let dir = fresh_dir("replace");
        let path = dir.join("doc.ndjson");
        save_log(path.to_string_lossy().into_owned(), "one\n".to_string()).unwrap();
        save_log(path.to_string_lossy().into_owned(), SAMPLE.to_string()).unwrap();
        let loaded = load_log(path.to_string_lossy().into_owned()).unwrap();
        assert_eq!(loaded, SAMPLE, "the last save is the whole document");
    }
}
