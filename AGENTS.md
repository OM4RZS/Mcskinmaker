# AGENTS.md — Minecraft Asset Studio (MAS)

Primary context: [MAS_OpenCode_ProjectBrief.md](./MAS_OpenCode_ProjectBrief.md) (read this first)
Custom agent: [.claude/agents/minecraft-skin-editor-architect.md](./.claude/agents/minecraft-skin-editor-architect.md)

---

## Stack

- **Desktop framework:** Tauri v2 (Rust backend + WebView frontend)
- **Frontend:** React 18 + TypeScript, CSS Modules only (no CSS-in-JS)
- **3D:** Three.js r152+, `NearestFilter` only — never `LinearFilter` for pixel art
- **2D canvas:** Raw HTML5 Canvas API — no Fabric.js or Konva
- **Local DB:** better-sqlite3 (read-only, Modrinth `app.db`)
- **Packaging:** JSZip 3.x for `.mcpack`/`.zip` export
- **Auth:** Clerk; **Payments:** Stripe

## Build & Run

```bash
cd mas
npm install              # Install dependencies
npm run dev              # Frontend dev server (http://localhost:1420)
cargo tauri dev          # Full app (Tauri CLI)
cargo tauri build        # Production binary
```

```bash
# Rust only
cargo check              # Verify Rust compilation
cargo build              # Build Rust backend
```

Run lint/typecheck before committing if configured.

## Obsidian Vault Memory

Local vault at `docs/obsidian/` (git-ignored). Read before each session for project state:

- `docs/obsidian/Home.md` — Project index
- `docs/obsidian/01-Fases/Phase-1-Foundation.md` — Current phase progress
- `docs/obsidian/03-Tareas/Tareas-Phase1.md` — Active backlog
- `docs/obsidian/04-Bloqueos/Bloqueos-Activos.md` — Known issues
- `docs/obsidian/02-Arquitectura/Arquitectura-General.md` — Tech decisions

Update vault after significant changes to maintain consistency across sessions.

## Architecture

```
mas/
├── src/                React frontend
│   ├── canvas/         2D pixel art engine (TypeScript, synchronous)
│   │   ├── PixelBuffer.ts        Pixel buffer core
│   │   ├── bresenham.ts          Branchless line algorithm
│   │   ├── pixel_perfect.ts      Freehand pruning
│   │   ├── concentric.ts         Circle fill
│   │   ├── TextureValidator.ts   Dimension validator
│   │   └── index.ts              Barrel export
│   ├── viewport/       3D preview (Three.js)
│   │   ├── ViewportManager.ts    Three.js setup
│   │   ├── ModelLoader.ts       JSON model parser
│   │   ├── RayPicker.ts         Ray casting
│   │   ├── UVResolver.ts        UV ↔ Pixel conversion
│   │   ├── TextureLayer.ts      Render layers
│   │   ├── UVSync.ts            Bidirectional sync
│   │   └── index.ts
│   ├── components/     UI components
│   │   ├── FileTree.tsx          Hierarchical file tree (toggle)
│   │   ├── AssetExplorer.tsx     List view (AttendingGravity style)
│   │   ├── CanvasEditor.tsx      Main canvas editor
│   │   └── ViewportPreview.tsx   3D viewport component
│   └── validators/     Core product differentiators
│
├── src-tauri/src/
│   ├── file_tree.rs    Asset structure reader
│   └── ...
```

## Critical Rules

### Canvas / 3D
- All canvas pixel operations are **synchronous** — no async in the drawing pipeline
- 2D rasterization algorithms implemented in plain TypeScript (no canvas libraries)
- UV coordinates use Minecraft's **absolute 0–16 grid**, not normalized [0,1]
- Texture dimensions must be **power-of-2** (16/32/64/128) unless it's an animation strip
- Animation strips: width = power of 2, height = width × N frames, requires `.mcmeta`

### Validators (Phase 4 — primary sales differentiator)
- CTM `.properties` files: all keys **must be lowercase** (OptiFine ignores case silently)
- CTM `ctm` method requires **exactly 47 tiles** (index 0–46)
- CTM `heights` with negative Y (1.18+): use bracket notation `heights=[-64]-[-10]`
- Bedrock `manifest.json`: `header.uuid` and `modules[0].uuid` **must differ** (CHKMANIF110)
- pack_format table in project brief (section 7.3) — show exact structural changes, not just the number

### Rust Backend
- Modrinth SQLite: **read-only only**, never write to `app.db`
- Modrinth `profiles` table uses **folder name as primary key** — renaming folders inside MAS breaks Modrinth's index
- All Rust filesystem functions must **handle permission errors gracefully** — surface as structured error objects, never panic
- Workspace paths: block OneDrive/iCloud/Dropbox, user desktop, system root, paths with non-ASCII or special chars

### TypeScript
- `"strict": true` — no `any` in validator code
- Use **discriminated unions** for validation results
- Every validator returns `ValidationResult[]` — never throw

### Tests
- Validator tests use fixture packs in `tests/fixtures/`
- No mocking in integration tests for database code

## Conventions

- No new dependencies without documenting the reason in `DEPENDENCIES.md`
- Validate inline (on-canvas) rather than blocking modals when possible
- Export structure: **flat** — no wrapping folder (correct: `pack.mcmeta` at root; wrong: `MyPack/pack.mcmeta`)

## When Stuck

If the repo doesn't yet have a file you're looking for (build scripts, configs, etc.), check the project brief — the full implementation plan, algorithm details, and acceptance criteria are there.