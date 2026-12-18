mod storage;

use std::sync::RwLock;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            let data_dir = storage::init_data_dir(app.handle())?;
            app.manage(storage::StorageState {
                lock: RwLock::new(()),
                data_dir,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            storage::storage_read_collection,
            storage::storage_write_collection,
            storage::storage_list_quizzes,
            storage::storage_get_quiz,
            storage::storage_save_quiz,
            storage::storage_delete_quiz,
            storage::storage_save_media,
            storage::storage_save_media_meta_batch,
            storage::storage_list_media,
            storage::storage_read_media_bytes,
            storage::storage_delete_media_by_quiz,
            storage::storage_delete_media_files,
            storage::export_write_file,
            storage::mirror_write_backup,
            storage::mirror_read_backup,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
