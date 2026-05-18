use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FileNode {
    pub name: String,
    pub path: String,
    #[serde(rename = "type")]
    pub node_type: NodeType,
    pub asset_type: Option<AssetType>,
    pub children: Option<Vec<FileNode>>,
    pub count: Option<u32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum NodeType {
    File,
    Folder,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum AssetType {
    Block,
    Item,
    Particle,
    Model,
    Font,
    Gui,
    Armor,
    Other,
}

impl AssetType {
    pub fn from_path(path: &str) -> Option<AssetType> {
        let path_lower = path.to_lowercase();

        if path_lower.contains("/textures/block") || path_lower.contains("\\textures\\block") {
            Some(AssetType::Block)
        } else if path_lower.contains("/textures/item") || path_lower.contains("\\textures\\item") {
            Some(AssetType::Item)
        } else if path_lower.contains("/textures/particle") || path_lower.contains("\\textures\\particle") {
            Some(AssetType::Particle)
        } else if path_lower.contains("/textures/gui") || path_lower.contains("\\textures\\gui") {
            Some(AssetType::Gui)
        } else if path_lower.contains("/textures/armor") || path_lower.contains("\\textures\\armor") {
            Some(AssetType::Armor)
        } else if path_lower.contains("/models/block") || path_lower.contains("\\models\\block") {
            Some(AssetType::Model)
        } else if path_lower.contains("/models/item") || path_lower.contains("\\models\\item") {
            Some(AssetType::Model)
        } else if path_lower.contains("/models/") || path_lower.contains("\\models\\") {
            Some(AssetType::Model)
        } else if path_lower.contains("/textures/") || path_lower.contains("\\textures\\") {
            Some(AssetType::Other)
        } else {
            None
        }
    }
}

fn read_dir_recursive(dir_path: &Path, depth: u32) -> Option<FileNode> {
    if depth > 10 {
        return None;
    }

    let name = dir_path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| dir_path.to_string_lossy().to_string());

    let path = dir_path.to_string_lossy().to_string();

    if !dir_path.is_dir() {
        return Some(FileNode {
            name,
            path: path.clone(),
            node_type: NodeType::File,
            asset_type: AssetType::from_path(&path),
            children: None,
            count: None,
        });
    }

    let mut children: Vec<FileNode> = Vec::new();
    let mut file_count: u32 = 0;

    if let Ok(entries) = fs::read_dir(dir_path) {
        let mut entries: Vec<_> = entries.flatten().collect();
        entries.sort_by(|a, b| {
            let a_is_dir = a.path().is_dir();
            let b_is_dir = b.path().is_dir();
            if a_is_dir != b_is_dir {
                b_is_dir.cmp(&a_is_dir)
            } else {
                a.file_name().cmp(&b.file_name())
            }
        });

        for entry in entries {
            let entry_path = entry.path();
            let entry_name = entry.file_name().to_string_lossy().to_string();

            if entry_name.starts_with('.') {
                continue;
            }

            if let Some(child) = read_dir_recursive(&entry_path, depth + 1) {
                if child.node_type == NodeType::File {
                    file_count += 1;
                }
                children.push(child);
            }
        }
    }

    Some(FileNode {
        name,
        path,
        node_type: NodeType::Folder,
        asset_type: AssetType::from_path(&path),
        children: Some(children),
        count: Some(file_count),
    })
}

#[tauri::command]
pub fn read_resource_pack_tree(workspace_path: String) -> Result<FileNode, String> {
    let path = Path::new(&workspace_path);

    if !path.exists() {
        return Err("Workspace path does not exist".to_string());
    }

    let assets_path = path.join("assets");

    if !assets_path.exists() {
        return Err("No 'assets' folder found in workspace".to_string());
    }

    read_dir_recursive(&assets_path, 0)
        .ok_or_else(|| "Failed to read assets directory".to_string())
}

#[tauri::command]
pub fn read_texture_bytes(path: String) -> Result<Vec<u8>, String> {
    fs::read(&path).map_err(|e| format!("Failed to read file {}: {}", path, e))
}

#[tauri::command]
pub fn get_asset_list(workspace_path: String, filter: Option<String>) -> Result<Vec<FileNode>, String> {
    let tree = read_resource_pack_tree(workspace_path)?;

    fn flatten_nodes(node: &FileNode, filter: &Option<AssetType>, results: &mut Vec<FileNode>) {
        if node.node_type == NodeType::File {
            if let Some(ref asset_type) = node.asset_type {
                match filter {
                    Some(f) if f == asset_type => {
                        results.push(node.clone());
                    }
                    None => {
                        results.push(node.clone());
                    }
                    _ => {}
                }
            }
        }

        if let Some(ref children) = node.children {
            for child in children {
                flatten_nodes(child, filter, results);
            }
        }
    }

    let asset_filter = filter.as_ref().and_then(|f| {
        match f.to_lowercase().as_str() {
            "block" => Some(AssetType::Block),
            "item" => Some(AssetType::Item),
            "particle" => Some(AssetType::Particle),
            "model" => Some(AssetType::Model),
            "other" => Some(AssetType::Other),
            _ => None,
        }
    });

    let mut results: Vec<FileNode> = Vec::new();
    flatten_nodes(&tree, &asset_filter, &mut results);

    results.sort_by(|a, b| a.name.cmp(&b.name));

    Ok(results)
}

#[tauri::command]
pub fn count_assets_by_type(workspace_path: String) -> Result<std::collections::HashMap<String, u32>, String> {
    let tree = read_resource_pack_tree(workspace_path)?;

    let mut counts: std::collections::HashMap<String, u32> = std::collections::HashMap::new();
    counts.insert("block".to_string(), 0);
    counts.insert("item".to_string(), 0);
    counts.insert("particle".to_string(), 0);
    counts.insert("model".to_string(), 0);
    counts.insert("other".to_string(), 0);

    fn count_recursive(node: &FileNode, counts: &mut std::collections::HashMap<String, u32>) {
        if node.node_type == NodeType::File {
            if let Some(ref asset_type) = node.asset_type {
                let key = match asset_type {
                    AssetType::Block => "block",
                    AssetType::Item => "item",
                    AssetType::Particle => "particle",
                    AssetType::Model => "model",
                    _ => "other",
                };
                *counts.get_mut(key).unwrap() += 1;
            }
        }

        if let Some(ref children) = node.children {
            for child in children {
                count_recursive(child, counts);
            }
        }
    }

    count_recursive(&tree, &mut counts);

    Ok(counts)
}