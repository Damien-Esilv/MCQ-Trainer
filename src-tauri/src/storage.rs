use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::ipc::Response;
use tauri::{AppHandle, Manager, State};

pub struct StorageState {
    pub lock: Mutex<()>,
    pub data_dir: PathBuf,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StoredMediaMeta {
    pub id: String,
    pub quiz_id: String,
    pub mime_type: String,
    pub filename: String,
}

pub fn init_data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))?;
    let data_dir = base.join("data");
    fs::create_dir_all(data_dir.join("quizzes"))
        .map_err(|e| format!("Failed to create quizzes dir: {e}"))?;
    fs::create_dir_all(data_dir.join("media"))
        .map_err(|e| format!("Failed to create media dir: {e}"))?;
    Ok(data_dir)
}

fn sanitize_id(id: &str) -> Result<&str, String> {
    if id.is_empty()
        || id.contains('/')
        || id.contains('\\')
        || id.contains("..")
        || id.contains('\0')
    {
        return Err(format!("Invalid identifier: {id}"));
    }
    Ok(id)
}

fn collection_path(data_dir: &Path, name: &str) -> Result<PathBuf, String> {
    match name {
        "folders" | "attempts" | "preferences" | "trash" | "session_draft" => {
            Ok(data_dir.join(format!("{name}.json")))
        }
        _ => Err(format!("Unsupported collection: {name}")),
    }
}

fn default_collection_value(name: &str) -> Value {
    if name == "preferences" {
        Value::Object(Map::new())
    } else if name == "session_draft" {
        Value::Null
    } else {
        Value::Array(Vec::new())
    }
}

fn write_bytes_atomic(path: &Path, bytes: &[u8]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create dir: {e}"))?;
    }
    let tmp_name = format!(
        ".{}.tmp",
        path.file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("data")
    );
    let tmp_path = path.with_file_name(tmp_name);
    fs::write(&tmp_path, bytes).map_err(|e| format!("Failed to write temp file: {e}"))?;
    fs::rename(&tmp_path, path).map_err(|e| format!("Failed to finalize file write: {e}"))?;
    Ok(())
}

fn write_json_atomic<T: Serialize>(path: &Path, value: &T) -> Result<(), String> {
    let json =
        serde_json::to_vec_pretty(value).map_err(|e| format!("JSON serialization error: {e}"))?;
    write_bytes_atomic(path, &json)
}

fn read_media_index(data_dir: &Path) -> Result<Vec<StoredMediaMeta>, String> {
    let idx_path = data_dir.join("media").join("index.json");
    if !idx_path.exists() {
        return Ok(Vec::new());
    }
    let raw = fs::read_to_string(&idx_path).map_err(|e| format!("Failed to read media index: {e}"))?;
    serde_json::from_str(&raw).map_err(|e| format!("Invalid media index JSON: {e}"))
}

fn write_media_index(data_dir: &Path, items: &[StoredMediaMeta]) -> Result<(), String> {
    let idx_path = data_dir.join("media").join("index.json");
    write_json_atomic(&idx_path, &items)
}

#[tauri::command]
pub fn storage_read_collection(
    state: State<'_, StorageState>,
    name: String,
) -> Result<Value, String> {
    let _guard = state.lock.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    let path = collection_path(&state.data_dir, &name)?;
    if !path.exists() {
        return Ok(default_collection_value(&name));
    }
    let raw = fs::read_to_string(&path).map_err(|e| format!("Failed to read {name}: {e}"))?;
    serde_json::from_str(&raw).map_err(|e| format!("Invalid JSON in {name}: {e}"))
}

#[tauri::command]
pub fn storage_write_collection(
    state: State<'_, StorageState>,
    name: String,
    data: Value,
) -> Result<(), String> {
    let _guard = state.lock.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    let path = collection_path(&state.data_dir, &name)?;
    write_json_atomic(&path, &data)
}

#[tauri::command]
pub fn storage_list_quizzes(state: State<'_, StorageState>) -> Result<Vec<Value>, String> {
    let _guard = state.lock.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    let dir = state.data_dir.join("quizzes");
    if !dir.exists() {
        return Ok(Vec::new());
    }
    let mut quizzes = Vec::new();
    let entries = fs::read_dir(&dir).map_err(|e| format!("Failed to read quizzes dir: {e}"))?;
    for entry in entries {
        let entry = entry.map_err(|e| format!("Dir entry error: {e}"))?;
        let path = entry.path();
        if path.extension().and_then(|s| s.to_str()) != Some("json") {
            continue;
        }
        let raw = fs::read_to_string(&path)
            .map_err(|e| format!("Failed to read quiz file {}: {e}", path.display()))?;
        let quiz: Value = serde_json::from_str(&raw)
            .map_err(|e| format!("Invalid quiz JSON {}: {e}", path.display()))?;
        quizzes.push(quiz);
    }
    Ok(quizzes)
}

#[tauri::command]
pub fn storage_get_quiz(
    state: State<'_, StorageState>,
    id: String,
) -> Result<Option<Value>, String> {
    let _guard = state.lock.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    let id = sanitize_id(&id)?;
    let path = state.data_dir.join("quizzes").join(format!("{id}.json"));
    if !path.exists() {
        return Ok(None);
    }
    let raw = fs::read_to_string(&path).map_err(|e| format!("Failed to read quiz {id}: {e}"))?;
    let quiz: Value = serde_json::from_str(&raw).map_err(|e| format!("Invalid quiz JSON: {e}"))?;
    Ok(Some(quiz))
}

#[tauri::command]
pub fn storage_save_quiz(state: State<'_, StorageState>, quiz: Value) -> Result<(), String> {
    let _guard = state.lock.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    let id = quiz
        .get("id")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "Quiz missing string id".to_string())?;
    let id = sanitize_id(id)?;
    let path = state.data_dir.join("quizzes").join(format!("{id}.json"));
    write_json_atomic(&path, &quiz)
}

#[tauri::command]
pub fn storage_delete_quiz(state: State<'_, StorageState>, id: String) -> Result<(), String> {
    let _guard = state.lock.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    let id = sanitize_id(&id)?;
    let path = state.data_dir.join("quizzes").join(format!("{id}.json"));
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("Failed to delete quiz {id}: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
pub fn storage_save_media(
    state: State<'_, StorageState>,
    meta: StoredMediaMeta,
    bytes: Vec<u8>,
) -> Result<(), String> {
    let _guard = state.lock.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    let id = sanitize_id(&meta.id)?.to_string();
    let media_path = state.data_dir.join("media").join(&id);
    write_bytes_atomic(&media_path, &bytes)?;

    let mut index = read_media_index(&state.data_dir)?;
    index.retain(|item| item.id != id);
    index.push(meta);
    write_media_index(&state.data_dir, &index)
}

#[tauri::command]
pub fn storage_save_media_meta_batch(
    state: State<'_, StorageState>,
    items: Vec<StoredMediaMeta>,
) -> Result<(), String> {
    let _guard = state.lock.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    let mut index = read_media_index(&state.data_dir)?;
    for meta in items {
        sanitize_id(&meta.id)?;
        index.retain(|existing| existing.id != meta.id);
        index.push(meta);
    }
    write_media_index(&state.data_dir, &index)
}

#[tauri::command]
pub fn storage_list_media(
    state: State<'_, StorageState>,
    quiz_id: Option<String>,
) -> Result<Vec<StoredMediaMeta>, String> {
    let _guard = state.lock.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    let index = read_media_index(&state.data_dir)?;
    Ok(match quiz_id {
        Some(qid) => index.into_iter().filter(|item| item.quiz_id == qid).collect(),
        None => index,
    })
}

#[tauri::command]
pub fn storage_read_media_bytes(
    state: State<'_, StorageState>,
    id: String,
) -> Result<Response, String> {
    let _guard = state.lock.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    let id = sanitize_id(&id)?;
    let path = state.data_dir.join("media").join(id);
    let bytes = fs::read(&path).map_err(|e| format!("Failed to read media {id}: {e}"))?;
    Ok(Response::new(bytes))
}

#[tauri::command]
pub fn storage_delete_media_by_quiz(
    state: State<'_, StorageState>,
    quiz_id: String,
    delete_files: bool,
) -> Result<(), String> {
    let _guard = state.lock.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    let mut index = read_media_index(&state.data_dir)?;
    if delete_files {
        for item in index.iter().filter(|item| item.quiz_id == quiz_id) {
            if let Ok(safe_id) = sanitize_id(&item.id) {
                let path = state.data_dir.join("media").join(safe_id);
                let _ = fs::remove_file(path);
            }
        }
    }
    index.retain(|item| item.quiz_id != quiz_id);
    write_media_index(&state.data_dir, &index)
}

#[tauri::command]
pub fn storage_delete_media_files(
    state: State<'_, StorageState>,
    ids: Vec<String>,
) -> Result<(), String> {
    let _guard = state.lock.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    for id in ids {
        if let Ok(safe_id) = sanitize_id(&id) {
            let path = state.data_dir.join("media").join(safe_id);
            let _ = fs::remove_file(path);
        }
    }
    Ok(())
}

#[tauri::command]
pub fn export_write_file(path: String, bytes: Vec<u8>) -> Result<(), String> {
    write_bytes_atomic(Path::new(&path), &bytes)
}

#[tauri::command]
pub fn mirror_write_backup(dir: String, bytes: Vec<u8>) -> Result<(), String> {
    let trimmed = dir.trim();
    if trimmed.is_empty() {
        return Err("Mirror directory is empty".to_string());
    }
    let target = Path::new(trimmed).join("mcq-trainer-mirror-latest.zip");
    write_bytes_atomic(&target, &bytes)
}

#[tauri::command]
pub fn mirror_read_backup(dir: String) -> Result<Response, String> {
    let trimmed = dir.trim();
    if trimmed.is_empty() {
        return Err("Mirror directory is empty".to_string());
    }
    let target = Path::new(trimmed).join("mcq-trainer-mirror-latest.zip");
    if !target.exists() {
        return Err("No mirror archive found in the selected folder.".to_string());
    }
    let bytes = fs::read(&target).map_err(|e| format!("Failed to read mirror backup: {e}"))?;
    Ok(Response::new(bytes))
}
