---
type: architecture
created: 2026-05-18
---

# Arquitectura - Minecraft Asset Studio

## Stack Tecnológico

| Componente | Tecnología | Versión |
|------------|------------|---------|
| Desktop Framework | Tauri v2 | 2.2 |
| Frontend | React | 18.2 |
| Lenguaje | TypeScript | 5.3 |
| 3D Engine | Three.js | r152+ |
| Database | rusqlite | 0.31 |
| Build Tool | Vite | 5.1 |

---

## Estructura del Proyecto

```
Mcskinmaker/
├── mas/
│   ├── src/                    # React frontend
│   │   ├── main.tsx            # Entry point
│   │   ├── App.tsx             # Componente principal
│   │   ├── App.css             # Estilos
│   │   ├── styles.css          # Variables globales
│   │   └── components/         # Componentes UI
│   ├── src-tauri/              # Rust backend
│   │   ├── src/
│   │   │   ├── lib.rs          # Tauri app entry
│   │   │   ├── main.rs         # Binary entry
│   │   │   ├── fs_resolver.rs  # Launcher detection
│   │   │   ├── modrinth_connector.rs  # SQLite connector
│   │   │   ├── workspace_guard.rs      # Path validation
│   │   │   └── pack_compiler.rs        # Export engine
│   │   ├── Cargo.toml
│   │   ├── build.rs
│   │   └── tauri.conf.json
│   ├── package.json
│   ├── vite.config.ts
│   ├── tsconfig.json
│   └── index.html
├── docs/obsidian/              # Bóveda Obsidian local
├── MAS_OpenCode_ProjectBrief.md
├── AGENTS.md
└── .gitignore
```

---

## Módulos Rust

### fs_resolver.rs
Responsabilidad: Detección pasiva de launchers Minecraft

```rust
#[tauri::command]
pub fn detect_launchers() -> Vec<DetectedLauncher>

#[tauri::command]
pub fn get_launcher_instances(launcher_path: String) -> Result<Vec<LauncherInstance>, String>
```

**Launchers soportados:**
- Minecraft Vanilla
- Modrinth App
- Prism Launcher
- CurseForge
- MultiMC

### modrinth_connector.rs
Responsabilidad: Conexión read-only a Modrinth SQLite

```rust
#[tauri::command]
pub fn read_modrinth_profiles() -> Result<Vec<ModrinthProfile>, ModrinthError>

#[tauri::command]
pub fn check_modrinth_folder_rename_safe(folder_name: String) -> Result<bool, ModrinthError>

#[tauri::command]
pub fn generate_rename_sql_patch(old_name: String, new_name: String) -> Result<String, ModrinthError>
```

### workspace_guard.rs
Responsabilidad: Validación de paths de workspace

```rust
#[tauri::command]
pub fn validate_workspace(path: String) -> WorkspaceValidation
```

**Reglas de validación:**
- Bloquear cloud sync (OneDrive, iCloud, Dropbox)
- Bloquear desktop paths
- Bloquear system root
- Detectar caracteres inseguros

### pack_compiler.rs
Responsabilidad: Validación y exportación de packs

```rust
#[tauri::command]
pub fn validate_pack(path: String) -> Result<Vec<PackMetadata>, Vec<ValidationError>>

#[tauri::command]
pub fn export_java_pack(source_path: String, output_path: String) -> ExportResult

#[tauri::command]
pub fn export_bedrock_pack(source_path: String, output_path: String, header_uuid: String, module_uuid: String) -> ExportResult
```

---

## Frontend Structure

### App.tsx
Estado principal:
- `launchers: DetectedLauncher[]`
- `modrinthProfiles: ModrinthProfile[]`
- `selectedLauncher: string | null`
- `workspacePath: string | null`
- `validation: ValidationResult | null`

Componentes:
- Header con status
- Sidebar con launchers detectados
- Content area con validación de workspace

---

## Reglas Importantes

### Rust
- Nunca escribir a `app.db` de Modrinth
- Manejar errores silenciosamente → structured errors, no panics
- No usar file system watchers

### TypeScript
- `strict: true` en tsconfig
- No `any` en código de validators
- Usar discriminated unions para resultados

### Canvas/3D
- Todas las operaciones de canvas son síncronas
- Three.js con `NearestFilter` - nunca `LinearFilter`
- UV coordinates son 0-16 grid, no [0,1]

---

## Decisiones Pendientes

- [ ] Configuración de icons de aplicación
- [ ] Setup de tests (Vitest para frontend, Rust tests para backend)
- [ ] CI/CD pipeline
- [ ] Sistema de logging