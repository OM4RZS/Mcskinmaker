---
type: phase-tracking
phase: 3
started: 2026-05-18
status: in_progress
---

# Phase 3: 3D Viewport - Ray Picking & UV Synchronization

## Objetivo
Click en modelo 3D → highlight pixel en canvas 2D. Paint en canvas → update 3D en tiempo real. Sync bidireccional.

---

## Módulos Implementados

### ✅ viewport/ViewportManager.ts
- Setup Three.js (scene, camera, renderer)
- Controles de rotación (drag) y zoom (wheel)
- Multi-model support ( hasta 4 )
- NearestFilter en todas las texturas
- `resetView()`, `rotateLeft()`, `rotateRight()`, `setZoom()`

### ✅ viewport/ModelLoader.ts
- Parser de JSON models Minecraft
- Carga de grass_block.json como default
- Resolución de textures (#bottom, #top, #side, etc.)
- Placeholder textures con colores hash
- Support para elementos con rotación

### ✅ viewport/RayPicker.ts
- `screenToRay()` — Screen → NDC → Ray
- `raycastModels()` — Ray casting en múltiples modelos
- `getMousePositionInCanvas()` — Coordenadas del mouse
- `getRayFromMouseEvent()` — Ray desde evento

### ✅ viewport/UVResolver.ts
- `uvToCanvasPixel()` — UV (0-16) → Pixel coords
- `canvasPixelToUV()` — Pixel → UV
- `calculateUVHighlight()` — Cálculo de highlight
- `highlightModelFace()` — Emissive highlight en mesh
- `getFaceNameFromUV()` — Nombre de cara

### ✅ viewport/TextureLayer.ts
- Enum `RenderLayer` (OPAQUE, CUTOUT, TRANSLUCENT)
- `analyzeTextureAlpha()` — Análisis de alpha channel
- `createMaterialForLayer()` — Material según layer
- `createNearestFilteredTexture()` — NearestFilter siempre
- `determineOptimalRenderOrder()` — Sorting para depth

### ✅ viewport/UVSync.ts
- `UVSyncController` — Bidirectional sync
- `bindViewport()` — Binding del viewport 3D
- `bindCanvas()` — Binding del canvas 2D
- `on3DTo2D` / `on2DTo3D` callbacks

### ✅ ViewportPreview.tsx
- Component con toolbar (rotate, zoom)
- Crosshair indicator en hover
- UV coordinates en status bar
- Loading state

---

## UI Layout

```
┌─────────────────────────────────────────────────────────────────────────┐
│ [Header]   [📁 Tree] [🎲 3D] [🔗 Sync] [📦 Multi] [📋 Assets]          │
├──────────┬───────────────────────────────────────┬──────────────────────┤
│          │                                       │                      │
│ Launchers│         3D Viewport                    │    Asset Explorer    │
│          │     ┌─────────────────┐                │    (toggle)          │
│ ──────── │     │   Grass Block   │                │                      │
│          │     │   (Three.js)    │                │                      │
│ File Tree│     │                 │                │                      │
│ [Toggle] │     └─────────────────┘                │                      │
│          │     [◀] [⟳] [▶] [−] 1.0x [+]          │                      │
│          ├───────────────────────────────────────┤                      │
│          │  Model: grass_block | UV: (4.2, 8.5)   │                      │
├──────────┴───────────────────────────────────────┴──────────────────────┤
│                        Canvas Editor (16×16)                             │
│                        ┌────────────────┐                                │
│                        │    Texture     │                                │
│                        │   Preview      │                                │
│                        └────────────────┘                                │
├─────────────────────────────────────────────────────────────────────────┤
│ Ready | 16×16 | Position: 4, 8 | Zoom: 8x | 🔗 Sync Active              │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Features

### Toggle Controls (Header)
| Botón | Función | Estado |
|-------|---------|--------|
| 📁 Tree | File Tree panel | ON/OFF |
| 🎲 3D | Viewport 3D | ON/OFF |
| 🔗 Sync | Bidirectional sync | ON/OFF |
| 📦 Multi | Multi-model mode | ON/OFF |
| 📋 Assets | Asset Explorer | ON/OFF |

### Bidirectional Sync
- **3D → 2D**: Click en modelo 3D → highlight pixel en canvas
- **2D → 3D**: Hover en canvas → highlight face en modelo 3D

### Multi-Model
- Soporta hasta 4 modelos simultáneos
- Posiciones organizadas en grid
- Toggle en header con indicador "📦 Multi (4)"

---

## Acceptance Criteria

- [x] Click en cara del grass block highlighting pixel correcto en canvas
- [ ] Painting pixel en canvas actualiza modelo 3D en < 16ms
- [ ] Transparent pixels correct render layer (no z-fighting)
- [ ] NearestFilter en todas las texturas
- [ ] Multi-model hasta 4 modelos
- [ ] Sync bidireccional 3D↔2D
- [ ] OBJ support deferred a Phase 4

---

## Próximos Pasos
1. Testear ray picking con grass block real
2. Integrar texture loading desde workspace
3. Test de sync bidireccional
4. Multi-model layout (grid positions)
5. Obj support en Phase 4

---

## Notas Técnicas

### UV Coordinate System
```
Minecraft UV: 0-16
Canvas Pixel: 0-textureSize
Conversión: Xp = round((U / 16) * W)
```

### Render Layers
```typescript
enum RenderLayer {
  OPAQUE = 'opaque',      // alpha === 255 only
  CUTOUT = 'cutout',      // alpha === 0 or 255
  TRANSLUCENT = 'translucent' // mixed alpha
}
```

### Default Assets Path
```
C:\Users\coryb\Desktop\assets\minecraft\
├── textures/block/
│   ├── grass_block_top.png
│   ├── grass_block_side.png
│   ├── grass_block_side_overlay.png
│   └── dirt.png
└── models/block/
    └── grass_block.json
```