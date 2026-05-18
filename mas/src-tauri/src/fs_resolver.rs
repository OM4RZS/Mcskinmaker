use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DetectedLauncher {
    pub name: String,
    pub launcher_type: LauncherType,
    pub base_path: PathBuf,
    pub is_portable: bool,
    pub instances: Vec<LauncherInstance>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LauncherInstance {
    pub name: String,
    pub game_version: Option<String>,
    pub mods_path: Option<PathBuf>,
    pub resourcepacks_path: Option<PathBuf>,
    pub saves_path: Option<PathBuf>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum LauncherType {
    Vanilla,
    Modrinth,
    Prism,
    CurseForge,
    MultiMC,
}

#[cfg(windows)]
mod windows_resolver {
    use super::*;
    use std::env;
    use winreg::enums::*;
    use winreg::RegKey;

    pub fn detect_all() -> Vec<DetectedLauncher> {
        let mut launchers = Vec::new();

        if let Some(vanilla) = detect_vanilla() {
            launchers.push(vanilla);
        }
        if let Some(modrinth) = detect_modrinth() {
            launchers.push(modrinth);
        }
        if let Some(prism) = detect_prism() {
            launchers.push(prism);
        }
        if let Some(curseforge) = detect_curseforge() {
            launchers.push(curseforge);
        }

        launchers
    }

    fn detect_vanilla() -> Option<DetectedLauncher> {
        let appdata = env::var("APPDATA").ok()?;
        let path = PathBuf::from(appdata).join(".minecraft");
        if path.exists() {
            Some(DetectedLauncher {
                name: "Minecraft Vanilla".to_string(),
                launcher_type: LauncherType::Vanilla,
                base_path: path,
                is_portable: false,
                instances: vec![LauncherInstance {
                    name: "Minecraft".to_string(),
                    game_version: None,
                    mods_path: Some(PathBuf::from("mods")),
                    resourcepacks_path: Some(PathBuf::from("resourcepacks")),
                    saves_path: Some(PathBuf::from("saves")),
                }],
            })
        } else {
            None
        }
    }

    fn detect_modrinth() -> Option<DetectedLauncher> {
        let appdata = env::var("APPDATA").ok()?;
        let path = PathBuf::from(appdata).join("ModrinthApp");
        if path.exists() {
            Some(DetectedLauncher {
                name: "Modrinth App".to_string(),
                launcher_type: LauncherType::Modrinth,
                base_path: path.clone(),
                is_portable: false,
                instances: vec![],
            })
        } else {
            None
        }
    }

    fn detect_prism() -> Option<DetectedLauncher> {
        let appdata = env::var("APPDATA").ok()?;
        let mut path = PathBuf::from(appdata).join("PrismLauncher");

        let portable = check_portable_mode(&path);
        if let Some(portable_path) = portable {
            path = portable_path;
        }

        if path.exists() {
            Some(DetectedLauncher {
                name: "Prism Launcher".to_string(),
                launcher_type: LauncherType::Prism,
                base_path: path,
                is_portable: portable.is_some(),
                instances: vec![],
            })
        } else {
            None
        }
    }

    fn detect_curseforge() -> Option<DetectedLauncher> {
        let userprofile = env::var("USERPROFILE").ok()?;
        let path = PathBuf::from(userprofile).join("curseforge").join("minecraft");
        if path.exists() {
            Some(DetectedLauncher {
                name: "CurseForge".to_string(),
                launcher_type: LauncherType::CurseForge,
                base_path: path,
                is_portable: false,
                instances: vec![],
            })
        } else {
            None
        }
    }

    fn check_portable_mode(base_path: &PathBuf) -> Option<PathBuf> {
        let portable_file = base_path.join("portable.txt");
        if portable_file.exists() {
            return Some(base_path.clone());
        }

        let exe_dir = std::env::current_exe().ok()?;
        if let Some(exe_parent) = exe_dir.parent() {
            let portable_in_exe_dir = exe_parent.join("portable.txt");
            if portable_in_exe_dir.exists() {
                return Some(exe_parent.to_path_buf());
            }
        }

        None
    }
}

#[cfg(not(windows))]
mod cross_platform_resolver {
    use super::*;
    use std::env;

    pub fn detect_all() -> Vec<DetectedLauncher> {
        let mut launchers = Vec::new();

        if let Some(home) = env::var_os("HOME") {
            let home_path = PathBuf::from(home);

            let vanilla = detect_vanilla(&home_path);
            let modrinth = detect_modrinth(&home_path);
            let prism = detect_prism(&home_path);

            if let Some(v) = vanilla { launchers.push(v); }
            if let Some(m) = modrinth { launchers.push(m); }
            if let Some(p) = prism { launchers.push(p); }
        }

        launchers
    }

    fn detect_vanilla(home: &PathBuf) -> Option<DetectedLauncher> {
        let path = home.join(".minecraft");
        if path.exists() {
            Some(DetectedLauncher {
                name: "Minecraft Vanilla".to_string(),
                launcher_type: LauncherType::Vanilla,
                base_path: path,
                is_portable: false,
                instances: vec![],
            })
        } else {
            None
        }
    }

    fn detect_modrinth(home: &PathBuf) -> Option<DetectedLauncher> {
        let xdg_data = env::var("XDG_DATA_HOME")
            .map(PathBuf::from)
            .unwrap_or_else(|_| home.join(".local/share"));

        let path = xdg_data.join("ModrinthApp");
        if path.exists() {
            Some(DetectedLauncher {
                name: "Modrinth App".to_string(),
                launcher_type: LauncherType::Modrinth,
                base_path: path,
                is_portable: false,
                instances: vec![],
            })
        } else {
            None
        }
    }

    fn detect_prism(home: &PathBuf) -> Option<DetectedLauncher> {
        let path = home.join(".local/share/PrismLauncher");
        if path.exists() {
            Some(DetectedLauncher {
                name: "Prism Launcher".to_string(),
                launcher_type: LauncherType::Prism,
                base_path: path,
                is_portable: false,
                instances: vec![],
            })
        } else {
            None
        }
    }
}

#[tauri::command]
pub fn detect_launchers() -> Vec<DetectedLauncher> {
    #[cfg(windows)]
    {
        windows_resolver::detect_all()
    }
    #[cfg(not(windows))]
    {
        cross_platform_resolver::detect_all()
    }
}

#[tauri::command]
pub fn get_launcher_instances(launcher_path: String) -> Result<Vec<LauncherInstance>, String> {
    let path = PathBuf::from(&launcher_path);
    if !path.exists() {
        return Err("Launcher path does not exist".to_string());
    }

    let mut instances = Vec::new();

    if let Ok(entries) = std::fs::read_dir(&path) {
        for entry in entries.flatten() {
            let entry_path = entry.path();
            if entry_path.is_dir() {
                let name = entry_path
                    .file_name()
                    .map(|n| n.to_string_lossy().to_string())
                    .unwrap_or_default();

                if !name.starts_with('.') {
                    instances.push(LauncherInstance {
                        name: name.clone(),
                        game_version: None,
                        mods_path: Some(entry_path.join("mods")),
                        resourcepacks_path: Some(entry_path.join("resourcepacks")),
                        saves_path: Some(entry_path.join("saves")),
                    });
                }
            }
        }
    }

    Ok(instances)
}