---
type: context
created: 2026-05-18
---

# Contexto de Proyecto - Minecraft Asset Studio

## ¿Qué es MAS?

**Minecraft Asset Studio** es una IDE desktop comercial para estudios de Minecraft Marketplace. El objetivo es ayudar a estudios técnicos a crear y validar resource packs sin errores de formato.

### Diferenciador Principal

El producto valida específicamente:
- CTM (Connected Textures Method) properties
- pack_format compatibility
- Bedrock UUID collisions
- Modrinth path integrity

Herramientas gratuitas (Blockbench, Aseprite) no hacen esto.

---

## Modelo de Negocio

- **Free tier**: 1 proyecto, sin CTM validator, sin Bedrock export
- **Studio ($29-49/seat/month)**: Proyectos ilimitados, todos los validators
- **Enterprise**: Studio + priority support + SLA

---

## Audiencia Objetivo

**NO es para:**
- Creadores de mods individuales
- Jugadores de Java Edition solo

**SÍ es para:**
- Studios técnicos de Minecraft Marketplace
- ~295 studios autorizados
- Studios ganando $15k-$40k/mes

---

## Stack Elegido y Porqué

| Decisión | Razón |
|----------|-------|
| Tauri v2 vs Electron | Menor binary size, mejor integración FS |
| React + TypeScript | Ecosistema maduro, tipado |
| CSS Modules vs CSS-in-JS | Performance, simplicidad |
| Three.js r152+ | WebGL 2, NearestFilter para pixel art |
| HTML5 Canvas | Control granular, no dependencias extra |
| better-sqlite3 | Read-only bridge a app.db de Modrinth |
| JSZip 3.x | Export .mcpack/.zip |

---

## Validators - El Core del Producto

Phase 4 implementa los validators que venden el producto:

### CTM Validator
- Keys deben ser lowercase (OptiFine ignora case)
- `ctm` method requiere exactamente 47 tiles (0-46)
- `heights=[-64]-[-10]` para rangos negativos

### pack_format Validator
Tabla de conversión versión → format + cambios estructurales.

### Bedrock Manifest Validator
- `header.uuid` ≠ `modules[0].uuid` (CHKMANIF110)
- Module type debe ser `resources`

---

## Información de Launchers

### Windows Paths

```
Minecraft Vanilla: %APPDATA%\.minecraft
Modrinth:         %AppData%\ModrinthApp\
Prism:            %AppData%\PrismLauncher\
CurseForge:       %USERPROFILE%\curseforge\minecraft\
MultiMC:          (user-chosen)
```

### Portable Mode Detection

Prism/MultiMC buscan `portable.txt`:
1. Check `--dir` / `-d` argv
2. Check junto al ejecutable

---

## UV Coordinate System

Minecraft usa grid 0-16, no [0,1]:

```
Canvas pixel = round((UV / 16) * textureSize)
```

Conversión en Phase 3 viewport.

---

## Export Structure

**CORRECTO:**
```
pack.mcmeta  (root)
pack.png
assets/
  minecraft/
    textures/
```

**INCORRECTO:**
```
MyPack/      (no wrapper folder!)
  pack.mcmeta
  ...
```

---

## Recursos Externos

- [Tauri v2 Docs](https://tauri.app/)
- [Three.js Docs](https://threejs.org/)
- [Minecraft Wiki - Resource Pack](https://minecraft.fandom.com/wiki/Tutorials/Resource_pack)
- [OptiFine CTM Documentation](https://optifine.readthedocs.io/)

---

## Notas para Desarrollo Futuro

- Fase 2: Canvas pixel art necesita Bresenham branchless
- Fase 3: UV sync bidirectional entre 2D canvas y 3D viewport
- Fase 4: Validators son el primary sales differentiator
- Fase 5: Export con flat structure, UUID validation

---

## Historial de Decisiones

| Fecha | Decisión | Impacto |
|-------|----------|---------|
| 2026-05-18 | Tauri v2 elegido | Mejor binary size que Electron |
| 2026-05-18 | CSS Modules | Evita runtime overhead de CSS-in-JS |
| 2026-05-18 | rusqlite bundled | Evita dependencias externas de SQLite |