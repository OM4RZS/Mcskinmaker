---
type: blockers
created: 2026-05-18
---

# Bloqueos Conocidos

## Issues Activos

### MSVC Linker no encontrado (2026-05-18)
- **Estado**: Resuelto parcialmente
- **Problema**: Rust compiló pero linking falló porque no hay Visual Studio Build Tools
- **Solución temporal**: Añadido target `x86_64-pc-windows-gnu` para usar MinGW linker
- **Nota**: Para compilación producción completa, instalar Visual Studio Build Tools con workload "Desktop development with C++"

---

---

## Resueltos

暂无.

---

## Preguntas Abiertas

1. **Icons de aplicación**: ¿Usar iconos default de Tauri o crear custom?
2. **Testing**: ¿Qué framework para tests de frontend? (Vitest vs Jest)
3. **CI/CD**: ¿GitHub Actions para build automation?

---

## Notas de Debugging

### Error: "gh not recognized"

**Causa**: GitHub CLI no está en PATH después de instalación.

**Solución**: Refrescar PATH con:
```powershell
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User"); gh auth status
```

### Error: "create-tauri-app not a terminal"

**Causa**: npm create requiere terminal interactiva.

**Solución**: Crear proyecto manualmente (ya hecho).

### Error: Tauri build failed

**Causa común**:
- Dependencias faltantes en Cargo.toml
- Configuración incorrecta en tauri.conf.json
- Iconos faltantes en carpeta icons/

**Debug steps**:
1. `cargo check` en src-tauri/
2. Verificar todas las dependencies
3. Revisar tauri.conf.json schema

---

## Tips de Desarrollo

### Verificar instalación de Rust
```bash
rustc --version
cargo --version
```

### Limpiar build artifacts
```bash
cargo clean
rm -rf dist/
```

### Re-construir después de cambios en Rust
```bash
cargo build --manifest-path mas/src-tauri/Cargo.toml
```