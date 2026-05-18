pub mod fs_resolver;
pub mod modrinth_connector;
pub mod workspace_guard;
pub mod pack_compiler;
pub mod file_tree;

use fs_resolver::{detect_launchers, get_launcher_instances};
use modrinth_connector::{read_modrinth_profiles, check_modrinth_folder_rename_safe, generate_rename_sql_patch};
use workspace_guard::validate_workspace;
use pack_compiler::{validate_pack, export_java_pack, export_bedrock_pack};
use file_tree::{read_resource_pack_tree, read_texture_bytes, get_asset_list, count_assets_by_type};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![
            detect_launchers,
            get_launcher_instances,
            read_modrinth_profiles,
            check_modrinth_folder_rename_safe,
            generate_rename_sql_patch,
            validate_workspace,
            validate_pack,
            export_java_pack,
            export_bedrock_pack,
            read_resource_pack_tree,
            read_texture_bytes,
            get_asset_list,
            count_assets_by_type,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}