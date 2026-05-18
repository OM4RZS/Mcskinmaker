use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs::File;
use std::io::{Read, Write};
use std::path::PathBuf;
use zip::write::FileOptions;
use zip::ZipWriter;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PackMetadata {
    pub name: String,
    pub description: String,
    pub pack_format: u32,
    pub is_bedrock: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportResult {
    pub success: bool,
    pub file_path: Option<String>,
    pub error_message: Option<String>,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ValidationError {
    pub code: String,
    pub message: String,
    pub file_path: Option<String>,
}

fn is_flat_structure(entries: &[PathBuf], root_path: &PathBuf) -> bool {
    for entry in entries {
        let relative = entry.strip_prefix(root_path).unwrap_or(entry);
        let parts: Vec<_> = relative.components().collect();

        if parts.len() > 2 && parts[0] == std::path::Component::Normal(std::borrow::Cow::Borrowed("assets")) {
            continue;
        }
        if parts.len() > 2 && parts[0] == std::path::Component::Normal(std::borrow::Cow::Borrowed("data")) {
            continue;
        }

        if parts.len() > 2 {
            return false;
        }
    }
    true
}

fn validate_pack_structure(root_path: &PathBuf) -> Result<Vec<PackMetadata>, Vec<ValidationError>> {
    let mut errors = Vec::new();

    let pack_mcmeta = root_path.join("pack.mcmeta");
    if !pack_mcmeta.exists() {
        errors.push(ValidationError {
            code: "MISSING_PACK_MCMETA".to_string(),
            message: "pack.mcmeta not found at root".to_string(),
            file_path: Some("pack.mcmeta".to_string()),
        });
        return Err(errors);
    }

    let mut file = match File::open(&pack_mcmeta) {
        Ok(f) => f,
        Err(e) => {
            errors.push(ValidationError {
                code: "PACK_MCMETA_READ_ERROR".to_string(),
                message: format!("Failed to read pack.mcmeta: {}", e),
                file_path: Some("pack.mcmeta".to_string()),
            });
            return Err(errors);
        }
    };

    let mut contents = String::new();
    if let Err(e) = file.read_to_string(&mut contents) {
        errors.push(ValidationError {
            code: "PACK_MCMETA_PARSE_ERROR".to_string(),
            message: format!("Failed to parse pack.mcmeta: {}", e),
            file_path: Some("pack.mcmeta".to_string()),
        });
        return Err(errors);
    }

    let json: serde_json::Value = match serde_json::from_str(&contents) {
        Ok(v) => v,
        Err(e) => {
            errors.push(ValidationError {
                code: "INVALID_JSON".to_string(),
                message: format!("Invalid JSON in pack.mcmeta: {}", e),
                file_path: Some("pack.mcmeta".to_string()),
            });
            return Err(errors);
        }
    };

    let pack_format = json["pack"]["pack_format"]
        .as_u64()
        .unwrap_or(0) as u32;

    let name = json["pack"]["description"]
        .as_str()
        .unwrap_or("Unnamed Pack")
        .to_string();

    Ok(vec![PackMetadata {
        name,
        description: String::new(),
        pack_format,
        is_bedrock: false,
    }])
}

#[tauri::command]
pub fn validate_pack(path: String) -> Result<Vec<PackMetadata>, Vec<ValidationError>> {
    let root_path = PathBuf::from(&path);
    validate_pack_structure(&root_path)
}

#[tauri::command]
pub fn export_java_pack(
    source_path: String,
    output_path: String,
) -> ExportResult {
    let source = PathBuf::from(&source_path);
    let output = PathBuf::from(&output_path);

    let validation = validate_pack_structure(&source);
    if let Err(errors) = validation {
        return ExportResult {
            success: false,
            file_path: None,
            error_message: Some(format!(
                "Pack validation failed: {}",
                errors.iter().map(|e| e.message.clone()).collect::<Vec<_>>().join("; ")
            )),
            warnings: vec![],
        };
    }

    let file = match File::create(&output) {
        Ok(f) => f,
        Err(e) => {
            return ExportResult {
                success: false,
                file_path: None,
                error_message: Some(format!("Failed to create output file: {}", e)),
                warnings: vec![],
            };
        }
    };

    let mut zip = ZipWriter::new(file);
    let options = FileOptions::<()>::default()
        .compression_method(zip::CompressionMethod::Deflated)
        .unix_permissions(0o644);

    let mut collected_files: Vec<PathBuf> = Vec::new();
    if let Ok(entries) = collect_files_recursive(&source, &source) {
        collected_files = entries;
    }

    for file_path in &collected_files {
        let relative = file_path.strip_prefix(&source).unwrap_or(file_path);
        let path_str = relative.to_string_lossy().replace("\\", "/");

        if let Err(e) = zip.start_file(&path_str, options.clone()) {
            return ExportResult {
                success: false,
                file_path: None,
                error_message: Some(format!("Failed to add file {}: {}", path_str, e)),
                warnings: vec![],
            };
        }

        if file_path.is_file() {
            let mut file = match File::open(file_path) {
                Ok(f) => f,
                Err(_) => continue,
            };
            let mut buffer = Vec::new();
            if file.read_to_end(&mut buffer).is_ok() {
                let _ = zip.write_all(&buffer);
            }
        }
    }

    if let Err(e) = zip.finish() {
        return ExportResult {
            success: false,
            file_path: None,
            error_message: Some(format!("Failed to finish ZIP: {}", e)),
            warnings: vec![],
        };
    }

    ExportResult {
        success: true,
        file_path: Some(output.to_string_lossy().to_string()),
        error_message: None,
        warnings: vec![],
    }
}

fn collect_files_recursive(
    dir: &PathBuf,
    root: &PathBuf,
) -> Result<Vec<PathBuf>, std::io::Error> {
    let mut files = Vec::new();

    if dir.is_dir() {
        for entry in std::fs::read_dir(dir)? {
            let entry = entry?;
            let path = entry.path();

            if path.is_dir() {
                if let Ok(mut sub_files) = collect_files_recursive(&path, root) {
                    files.append(&mut sub_files);
                }
            } else {
                files.push(path);
            }
        }
    }

    Ok(files)
}

#[tauri::command]
pub fn export_bedrock_pack(
    source_path: String,
    output_path: String,
    header_uuid: String,
    module_uuid: String,
) -> ExportResult {
    if header_uuid == module_uuid {
        return ExportResult {
            success: false,
            file_path: None,
            error_message: Some("CHKMANIF110: header.uuid and modules[0].uuid must differ".to_string()),
            warnings: vec![],
        };
    }

    export_java_pack(source_path, output_path)
}