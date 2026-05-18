---
type: plan
created: 2026-05-18
phase: 1
status: in_progress
---

# Plan de Trabajo - Phase 1 Foundation

## Estructura Creada

```
mas/
├── src/                          # React frontend
│   ├── main.tsx
│   ├── App.tsx
│   ├── App.css
│   ├── styles.css
│   └── components/
├── src-tauri/                    # Rust backend
│   ├── src/
│   │   ├── lib.rs               # Tauri app entry
│   │   ├── main.rs              # Binary entry
│   │   ├── fs_resolver.rs       # Launcher detection
│   │   ├── modrinth_connector.rs # SQLite connector
│   │   ├── workspace_guard.rs    # Path validation
│   │   └── pack_compiler.rs     # Export engine
│   ├── Cargo.toml
│   ├── build.rs
│   └── tauri.conf.json
├── package.json
├── vite.config.ts
├── tsconfig.json
└── index.html
```

---

## Tareas Completadas ✅

1. [x] Crear proyecto Tauri v2 manualmente
2. [x] Configurar package.json con React + TypeScript
3. [x] Configurar Cargo.toml con:
   - tauri 2.2
   - rusqlite con bundled SQLite
   - zip para exports
   - winreg para Windows registry
   - dirs para paths cross-platform
4. [x] Implementar fs_resolver.rs
5. [x] Implementar modrinth_connector.rs
6. [x] Implementar workspace_guard.rs
7. [x] Implementar pack_compiler.rs
8. [x] Crear frontend React shell
9. [x] Integrar módulos en lib.rs
10. [x] Crear bóveda Obsidian

---

## Próximas Tareas

### 1. Verificar Compilación Rust
```bash
cd mas/src-tauri
cargo check
```

Resolver errores si hay.

### 2. Instalar Dependencias NPM
```bash
cd mas
npm install
```

### 3. Crear Iconos para Tauri
```bash
# Crear iconos default o custom
```

### 4. Probar Detección de Launchers
```bash
cargo tauri dev
```

### 5. Testear Validación de Paths
Crear workspaces en:
- Desktop → debe bloquear ❌
- OneDrive → debe bloquear ❌
- Carpeta normal → debe pasar ✅

---

## Acceptance Criteria Verificación

- [ ] `cargo check` pasa sin errores
- [ ] `npm install` completa sin errores
- [ ] `cargo tauri dev` abre la app
- [ ] Launchers detectados (Vanilla, Modrinth, Prism, etc.)
- [ ] Workspace validation bloquea paths inseguros
- [ ] Sin file system watchers

---

## Dependencias Añadidas a Cargo.toml

```toml
[dependencies]
tauri = { version = "2.2", features = [] }
tauri-plugin-shell = "2.2"
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
dirs = "5.0"
uuid = { version = "1.7", features = ["v4"] }
rusqlite = { version = "0.31", features = ["bundled"] }
zip = "2.1"

[target.'cfg(windows)'.dependencies]
winreg = "0.52"
```

---

## Notas de Implementación

### fs_resolver.rs
- Detecta 5 launchers en Windows
- Portable mode: check `--dir` argv + `portable.txt`
- No file system watchers

### modrinth_connector.rs
- **Read-only**: `PRAGMA query_only = ON`
- profiles usa folder_name como primary key
- Nunca escribir a app.db

### workspace_guard.rs
- Bloquea: cloud sync, desktop, system root, chars inseguros
- Sugiere alternativa si falla

### pack_compiler.rs
- Estructura flat (no wrapper folder)
- CHKMANIF110 validation para Bedrock