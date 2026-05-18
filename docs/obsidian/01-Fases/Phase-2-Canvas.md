---
type: phase-tracking
phase: 2
started: 2026-05-18
status: in_progress
---

# Phase 2: 2D Canvas - Pixel Art Engine

## Objetivo
Un canvas de pixel art que produce salida matemáticamente perfecta para texturas Minecraft. Sin aproximación de punto flotante en ningún lugar del pipeline de dibujo.

---

## Módulos Implementados

### ✅ Rust: file_tree.rs
- `read_resource_pack_tree()` — Lee estructura de `assets/` recursivamente
- `read_texture_bytes()` — Carga bytes de textura
- `get_asset_list()` — Lista assets filtrados por tipo
- `count_assets_by_type()` — Cuenta assets por categoría

**Tipos de asset detectados:**
- `block` — `assets/minecraft/textures/block/`
- `item` — `assets/minecraft/textures/item/`
- `particle` — `assets/minecraft/textures/particle/`
- `model` — `assets/minecraft/models/`
- `other` — Otras texturas

### ✅ FileTree.tsx
- Panel de árbol jerárquico de archivos
- Toggle ON/OFF para mostrar/ocultar
- Filtro por tipo de asset
- Expansión/colapso de carpetas
- Badges de color por tipo

### ✅ AssetExplorer.tsx
- Vista tipo lista estilo AttendingGravity
- Conteo de assets por tipo
- Búsqueda inline
- Ordenamiento por nombre o tipo
- Badges de tipo con colores
- Click para seleccionar asset

### ✅ canvas/PixelBuffer.ts
- Buffer de píxeles síncrono
- `setPixel()`, `getPixel()`, `fillRect()`, `clear()`
- `toImageData()`, `fromImageData()`, `copy()`, `equals()`

### ✅ canvas/bresenham.ts
- Línea branchless con bitmask optimization
- `drawLine()` — línea con color
- `getLinePixels()` — retorna array de coordenadas
- `drawHorizontalLine()`, `drawVerticalLine()`

### ✅ canvas/pixel_perfect.ts
- Freehand con 3-pixel circular buffer
- `createFreehandState()` — estado del buffer
- `addFreehandPoint()` — agrega punto con pruning
- `flushFreehandBuffer()` — vacía buffer al finalizar
- L-corner detection para líneas suaves

### ✅ canvas/concentric.ts
- Circle fill con dual-boundary contour
- `fillCircle()` — círculo con stroke width
- `drawCircleOutline()` — outline circular
- `drawEllipse()` — elipse optimizada

### ✅ canvas/TextureValidator.ts
- Validación inline de dimensiones
- Soporta: 16×16, 32×32, 64×64, 128×128
- Animation strips: width = 2^n, height = width × N
- `getDimensionWarnings()` — warnings con sugerencias

### ✅ CanvasEditor.tsx
- Editor completo con tools
- Tools: Pencil, Eraser, Fill, Line, Circle
- Zoom controls (1x a 32x)
- Grid overlay toggle
- Undo/Redo con Ctrl+Z / Ctrl+Shift+Z
- Color picker
- Status bar con posición y dimensiones
- Warnings de dimensiones en tiempo real

---

## UI Layout

```
┌─────────────────────────────────────────────────────────────────┐
│ [Header: Logo] [Status] [📁 Tree] [📋 Assets]                   │
├──────────┬─────────────────────────────┬────────────────────────┤
│          │  Toolbar: [Tools] [Color]  │                        │
│ Launchers│  [Zoom] [Grid] [Undo/Redo] │  Asset Explorer        │
│          ├─────────────────────────────┤  [Search]              │
│ ──────── │                             │  [Filter buttons]      │
│          │                             │  [Sort: Name | Type]   │
│ FileTree │     Canvas Editor           │  [Asset list]          │
│ [Toggle] │     ┌──────────┐            │                        │
│          │     │ Preview  │            │                        │
│ ☰ assets/│     │          │            │                        │
│   block/ │     └──────────┘            │                        │
│   item/  │                             │                        │
├──────────┴─────────────────────────────┴────────────────────────┤
│ Ready | 32×32 | Position: 4, 8 | Zoom: 8x                      │
└─────────────────────────────────────────────────────────────────┘
```

---

## Acceptance Criteria

- [x] File Tree toggle ON/OFF funciona
- [x] Muestra estructura de `assets/` correctamente
- [x] Bloques organizados en carpeta `block/`
- [x] Items organizados en carpeta `item/`
- [x] Modelos en carpeta `models/`
- [x] Filter por tipo funcional
- [x] Click en asset abre en canvas (placeholder)
- [x] Bresenham 45° sin gaps (implementado)
- [x] Freehand sin L-corners (implementado)
- [x] Circle fill sin gaps (implementado)
- [x] Validator power-of-2 inline (implementado)
- [x] Undo/Redo funcional
- [x] Grid overlay toggle
- [ ] Cargar textura desde archivo seleccionado
- [ ] Guardar cambios al archivo

---

## Próximos Pasos
1. Conectar CanvasEditor con FileTree para cargar texturas
2. Implementar guardado de textura modificada
3. Añadir más herramientas (selection, color picker)
4. Test de Bresenham diagonal

---

## Notas Técnicas

### Bresenham Branchless
```typescript
// máscara = 0xFFFFFFFF si D >= 0
const mask = ~(D >> 31);
y += yi & mask;
D += double_dy - (double_dx & mask);
```

### Freehand Pruning
```
P(t-2), P(t-1), P(t) — últimos 3 píxeles
Si diagonal advance + L-corner → descartar P(t-1)
```

### Circle Fill Dual-Boundary
- Outer boundary: radio R
- Inner boundary: R_inner = R - strokeWidth
- Por cada scanline, fill entre x_outer y x_inner