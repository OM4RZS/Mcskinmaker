---
type: tasks
created: 2026-05-18
priority: high
status: in_progress
---

# Tareas - Phase 1

## En Curso

### Alta Prioridad

- [ ] **Verificar compilación Rust**
  - Ejecutar `cargo check` en `mas/src-tauri/`
  - Resolver errores de compilación
  - dependencias: rusqlite, winreg, zip

- [ ] **Instalar dependencias npm**
  - `npm install` en `mas/`
  - Verificar `@tauri-apps/api`

- [ ] **Probar detección de launchers**
  - Ejecutar app y verificar que detecta launchers instalados
  - Verificar portable mode detection

- [ ] **Testear validación de paths**
  - Crear workspace en desktop → debe bloquear
  - Crear workspace en OneDrive → debe bloquear
  - Crear workspace en carpeta normal → debe pasar

---

## Backlog

### Media Prioridad

- [ ] Configurar icons para Tauri
- [ ] Crear tests unitarios para fs_resolver
- [ ] Crear tests unitarios para workspace_guard
- [ ] Documentar paths de launchers por SO

### Baja Prioridad

- [ ] Configurar CI/CD para GitHub Actions
- [ ] Preparar release pipeline
- [ ] Generar icons de aplicación

---

## Completadas ✅

- [x] Setup proyecto Tauri v2
- [x] Configurar Cargo.toml
- [x] Implementar fs_resolver.rs
- [x] Implementar modrinth_connector.rs
- [x] Implementar workspace_guard.rs
- [x] Implementar pack_compiler.rs
- [x] Crear frontend React shell
- [x] Integrar módulos en lib.rs
- [x] Crear bóveda Obsidian

---

## Notas de Contexto

- Tauri v2 usa diferente API que v1 - verificar comandos
- rusqlite necesita feature `bundled` para SQLite compilado
- zip crate usado para exportación de packs