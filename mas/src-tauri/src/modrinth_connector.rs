use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModrinthProfile {
    pub name: String,
    pub folder_name: String,
    pub game_version: Option<String>,
    pub java_path: Option<String>,
    pub last_played: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModrinthError {
    pub code: String,
    pub message: String,
}

#[cfg(windows)]
pub fn get_modrinth_db_path() -> Option<PathBuf> {
    use std::env;

    let appdata = env::var("APPDATA").ok()?;
    let db_path = PathBuf::from(appdata).join("ModrinthApp").join("app.db");

    if db_path.exists() {
        Some(db_path)
    } else {
        None
    }
}

#[cfg(not(windows))]
pub fn get_modrinth_db_path() -> Option<PathBuf> {
    use std::env;

    let xdg_data = env::var("XDG_DATA_HOME")
        .map(PathBuf::from)
        .unwrap_or_else(|_| {
            env::var("HOME")
                .map(|h| PathBuf::from(h).join(".local/share"))
                .map(PathBuf::from)
                .unwrap_or_default()
        });

    let db_path = xdg_data.join("ModrinthApp").join("app.db");

    if db_path.exists() {
        Some(db_path)
    } else {
        None
    }
}

#[tauri::command]
pub fn read_modrinth_profiles() -> Result<Vec<ModrinthProfile>, ModrinthError> {
    let db_path = get_modrinth_db_path().ok_or_else(|| ModrinthError {
        code: "DB_NOT_FOUND".to_string(),
        message: "Modrinth app.db not found. Is Modrinth App installed?".to_string(),
    })?;

    let conn = rusqlite::Connection::open(&db_path)
        .map_err(|e| ModrinthError {
            code: "DB_OPEN_ERROR".to_string(),
            message: format!("Failed to open Modrinth database: {}", e),
        })?;

    conn.execute_batch("PRAGMA query_only = ON;")
        .map_err(|e| ModrinthError {
            code: "DB_READONLY_ERROR".to_string(),
            message: format!("Failed to set read-only mode: {}", e),
        })?;

    let mut stmt = conn
        .prepare(
            "SELECT name, game_version, java_path, last_played
             FROM profiles
             ORDER BY name ASC",
        )
        .map_err(|e| ModrinthError {
            code: "QUERY_ERROR".to_string(),
            message: format!("Failed to prepare query: {}", e),
        })?;

    let profiles_iter = stmt
        .query_map([], |row| {
            Ok(ModrinthProfile {
                name: row.get(0)?,
                folder_name: row.get(0)?,
                game_version: row.get(1).ok(),
                java_path: row.get(2).ok(),
                last_played: row.get(3).ok(),
            })
        })
        .map_err(|e| ModrinthError {
            code: "ITER_ERROR".to_string(),
            message: format!("Failed to iterate profiles: {}", e),
        })?;

    let mut profiles = Vec::new();
    for profile in profiles_iter.flatten() {
        profiles.push(profile);
    }

    Ok(profiles)
}

#[tauri::command]
pub fn check_modrinth_folder_rename_safe(folder_name: String) -> Result<bool, ModrinthError> {
    let profiles = read_modrinth_profiles()?;
    let exists = profiles.iter().any(|p| p.folder_name == folder_name);
    Ok(!exists)
}

#[tauri::command]
pub fn generate_rename_sql_patch(old_name: String, new_name: String) -> Result<String, ModrinthError> {
    Ok(format!(
        "-- SQL patch to safely rename Modrinth profile folder
-- WARNING: Apply this manually and with Modrinth App closed

UPDATE profiles
SET name = '{}'
WHERE name = '{}';

-- Verify the change:
SELECT name FROM profiles WHERE name = '{}';",
        new_name, old_name, new_name
    ))
}