use serde::{Deserialize, Serialize};
use std::path::Path;

const CLOUD_SYNC_PATTERNS: &[&str] = &[
    "onedrive",
    "icloud",
    "dropbox",
    "google drive",
    "box",
    "mega",
    "pcloud",
    "icloud drive",
];

const UNSAFE_CHARS: &[char] = &[
    '<', '>', ':', '"', '|', '?', '*',
];

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WorkspaceValidation {
    pub is_valid: bool,
    pub warnings: Vec<String>,
    pub errors: Vec<String>,
    pub sanitized_path: Option<String>,
    pub blocked_reason: Option<String>,
}

impl Default for WorkspaceValidation {
    fn default() -> Self {
        WorkspaceValidation {
            is_valid: true,
            warnings: Vec::new(),
            errors: Vec::new(),
            sanitized_path: None,
            blocked_reason: None,
        }
    }
}

fn is_path_cloud_sync(path: &Path) -> bool {
    let path_str = path.to_string_lossy().to_lowercase();
    CLOUD_SYNC_PATTERNS.iter().any(|pattern| path_str.contains(pattern))
}

fn has_unsafe_chars(path: &Path) -> bool {
    path.to_string_lossy().contains(UNSAFE_CHARS)
}

fn is_desktop_path(path: &Path) -> bool {
    let path_str = path.to_string_lossy().to_lowercase();

    if path_str.contains("desktop") && (path_str.contains("users/") || path_str.contains("users\\")) {
        return true;
    }

    #[cfg(windows)]
    {
        if let Ok(userprofile) = std::env::var("USERPROFILE") {
            let desktop = Path::new(&userprofile).join("Desktop");
            if path.starts_with(&desktop) {
                return true;
            }
        }
    }

    #[cfg(not(windows))]
    {
        if let Ok(home) = std::env::var("HOME") {
            let desktop = Path::new(&home).join("Desktop");
            if path.starts_with(&desktop) {
                return true;
            }
        }
    }

    false
}

fn is_system_root(path: &Path) -> bool {
    let components: Vec<_> = path.components().collect();

    if components.len() <= 1 {
        return true;
    }

    if path.to_string_lossy().ends_with(":\\") || path.to_string_lossy() == "/" {
        return true;
    }

    false
}

fn sanitize_path(path: &Path) -> String {
    let mut sanitized = path.to_string_lossy().to_string();

    for c in UNSAFE_CHARS {
        sanitized = sanitized.replace(*c, "_");
    }

    while sanitized.contains("  ") {
        sanitized = sanitized.replace("  ", " ");
    }

    sanitized.trim().to_string()
}

fn suggest_alternative(path: &Path) -> String {
    #[cfg(windows)]
    {
        if let Ok(userprofile) = std::env::var("USERPROFILE") {
            let alt = Path::new(&userprofile).join("MAS-Projects");
            return alt.to_string_lossy().to_string();
        }
    }

    #[cfg(not(windows))]
    {
        if let Ok(home) = std::env::var("HOME") {
            let alt = Path::new(&home).join("MAS-Projects");
            return alt.to_string_lossy().to_string();
        }
    }

    "/home/mas-projects".to_string()
}

#[tauri::command]
pub fn validate_workspace(path: String) -> WorkspaceValidation {
    let path_obj = Path::new(&path);

    if !path_obj.exists() {
        return WorkspaceValidation {
            is_valid: false,
            errors: vec!["Path does not exist".to_string()],
            blocked_reason: Some("PATH_NOT_FOUND".to_string()),
            ..Default::default()
        };
    }

    if !path_obj.is_dir() {
        return WorkspaceValidation {
            is_valid: false,
            errors: vec!["Path is not a directory".to_string()],
            blocked_reason: Some("NOT_A_DIRECTORY".to_string()),
            ..Default::default()
        };
    }

    let mut validation = WorkspaceValidation::default();

    if is_system_root(path_obj) {
        validation.is_valid = false;
        validation.errors.push("System root paths are not allowed (requires admin elevation)".to_string());
        validation.blocked_reason = Some("SYSTEM_ROOT".to_string());
    }

    if is_desktop_path(path_obj) {
        validation.is_valid = false;
        validation.errors.push("User desktop is not allowed (cloud sync conflicts)".to_string());
        validation.blocked_reason = Some("DESKTOP_PATH".to_string());
    }

    if is_path_cloud_sync(path_obj) {
        validation.is_valid = false;
        validation.errors.push(format!(
            "Cloud sync folders ({}) are not allowed. Use a local folder instead.",
            CLOUD_SYNC_PATTERNS.join(", ")
        ));
        validation.blocked_reason = Some("CLOUD_SYNC".to_string());
    }

    if has_unsafe_chars(path_obj) {
        validation.is_valid = false;
        validation.errors.push(format!(
            "Path contains unsafe characters: {}",
            UNSAFE_CHARS.iter().map(|c| c.to_string()).collect::<Vec<_>>().join(" ")
        ));
        validation.sanitized_path = Some(sanitize_path(path_obj));
        validation.blocked_reason = Some("UNSAFE_CHARS".to_string());
    }

    if !validation.is_valid {
        validation.warnings.push(format!("Suggested alternative: {}", suggest_alternative(path_obj)));
    }

    validation
}