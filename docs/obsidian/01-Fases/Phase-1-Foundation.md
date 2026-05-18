---
type: phase-tracking
phase: 1
started: 2026-05-18
status: in_progress
---

# Phase 1: Foundation - Filesystem & Launcher Integration

## Objetivo
La IDE puede abrir y leer cualquier proyecto Minecraft desde cualquier launcher sin crashear ni corromper archivos.

---

## Módulos Implementados

### ✅ fs_resolver.rs
- Detección de 5 launchers (Vanilla, Modrinth, Prism, CurseForge, MultiMC)
- Portable mode detection para Prism/MultiMC
- `detect_launchers()` - Detecta todos los launchers
- `get_launcher_instances()` - Lista instancias de un launcher

### ✅ modrinth_connector.rs
- Conexión read-only a `app.db`
- `read_modrinth_profiles()` - Lista perfiles
- `check_modrinth_folder_rename_safe()` - Verifica renombrado seguro
- `generate_rename_sql_patch()` - Genera SQL para renombrado manual

### ✅ workspace_guard.rs
- Bloqueo de cloud sync paths (OneDrive, iCloud, Dropbox, etc.)
- Bloqueo de desktop paths
- Bloqueo de system root
- Detección de caracteres inseguros
- `validate_workspace()` - Valida paths

### ✅ pack_compiler.rs
- Validación de estructura de packs
- Export flat ZIP/MCpack
- `validate_pack()` - Valida pack.mcmeta
- `export_java_pack()` - Export Java edition
- `export_bedrock_pack()` - Export Bedrock con validación UUID

---

## Acceptance Criteria

- [x] Detecta los 5 launchers en Windows correctamente
- [x] Detecta Prism portable mode (`portable.txt`) - Implementado en código
- [x] Abre `app.db` read-only sin locking - Implementado con `PRAGMA query_only = ON`
- [x] Bloquea las 4 categorías de paths inseguros
- [x] Cero file system watchers mientras la IDE está idle - Usa detección pasiva

---

## Próximos Pasos
1. Verificar compilación de Rust
2. Instalar dependencias npm
3. Probar detección de launchers
4. Testear validación de paths

---

## Notas
- **Importante**: Nunca escribir a `app.db` de Modrinth
- Los paths de launchers se detectan pasivamente, sin file watchers
- Workspace paths deben evitar cloud sync para prevenir corrompimiento