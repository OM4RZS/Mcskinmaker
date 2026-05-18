# Minecraft Asset Studio (MAS) — Project Brief for OpenCode
> Versión 1.0 — Base document for AI-assisted development
> Clasificación: B2B SaaS · Desktop IDE · Minecraft Marketplace tooling

---

## 0. CONTEXT FOR THE AI ASSISTANT

You are the lead engineer on **Minecraft Asset Studio (MAS)**, a commercial desktop IDE
targeting professional Minecraft Marketplace studios (Noxcrew, Gamemode One, Spark Universe,
Blocklab Studios, and equivalents). Every decision you make must be evaluated against two
criteria in order:

1. **Does it close sales?** — MAS is sold as a B2B SaaS subscription. The buyer is a studio
   technical lead or content director, not an end user. Features that eliminate validation errors,
   reduce pipeline friction, and enforce format correctness sell the product.
2. **Is it technically correct for the Minecraft engine?** — Any rendering or packaging error
   that appears in the game at the buyer's studio destroys trust instantly.

The competitive moat is **specificity**: Blockbench is free and excellent for 3D modeling.
Aseprite is free and excellent for pixel art. Neither validates CTM properties files, pack_format
compatibility, Bedrock UUID collisions, or Modrinth SQLite path integrity. MAS does all of that
in one window.

---

## 1. COMMERCIAL POSITIONING

### Target Market
- **Primary buyer:** Technical leads and creative directors at authorized Minecraft Marketplace
  Partner studios.
- **Market size signal:** ~295 authorized studios; 43 have crossed $1M cumulative payouts;
  studios earn $15,000–$40,000/month recurring. Licensing software is operationally trivial
  at this revenue level.
- **Economic model:** Studios lose real money when a resource pack fails validation on the
  Marketplace. MAS prevents that. Price accordingly.

### Pricing Strategy
- **SaaS per-seat subscription:** $29–$49/seat/month, billed annually.
- **Studio bundle (5+ seats):** Negotiated contract, includes priority support and SLA.
- **Free tier (lead generation):** Single-project workspace, no CTM validator, no Bedrock
  export. Forces upgrade when the studio hits production scale.

### Do NOT target
- Solo mod creators and hobbyists. This is the B2C trap. Blockbench is free. You cannot win.
- Java Edition only players. Bedrock Marketplace is where the money is.

### Sales Motion
- Demo video showing: open a broken .mcpack → MAS flags duplicate UUID + wrong pack_format
  + CTM index gap in one click → export fixed pack. Time to value: 90 seconds.
- Target outreach: Minecraft Partner Program directory, Marketplace creator Discord servers,
  Planet Minecraft professional creators section.

---

## 2. TECHNOLOGY STACK

### Runtime
- **Framework:** Tauri v2 (Rust backend + WebView frontend). Chosen over Electron for
  smaller binary size and tighter OS filesystem integration without sandboxing conflicts.
- **Frontend:** React 18 + TypeScript. No CSS-in-JS; use CSS Modules.
- **3D Viewport:** Three.js r152+ (WebGL 2 only). Nearest-neighbor texture filtering enforced.
- **2D Canvas:** Raw HTML5 Canvas API — do NOT use Fabric.js or Konva. All rasterization
  algorithms must be implemented in plain TypeScript to guarantee pixel-exact output.
- **Database (local):** better-sqlite3 (read-only connection to Modrinth's app.db).
- **Packaging/export:** JSZip 3.x for .mcpack/.zip generation.
- **Payments:** Stripe Billing + Stripe Customer Portal for SaaS seat management.
- **Auth:** Clerk (JWT-based, supports org/team accounts for multi-seat).

### Target Platforms
- Windows 10/11 (primary — most Marketplace studios operate on Windows)
- macOS 13+ (secondary)
- Linux (flatpak, community tier)

---

## 3. ARCHITECTURE OVERVIEW

```
MAS Desktop App (Tauri)
│
├── Rust Core (src-tauri/)
│   ├── fs_resolver.rs        ← Passive launcher path detection
│   ├── modrinth_connector.rs ← SQLite read-only bridge (app.db)
│   ├── workspace_guard.rs    ← Unsafe path filter + UTF-8 sanitizer
│   └── pack_compiler.rs      ← Flat ZIP/mcpack export engine
│
├── React Frontend (src/)
│   ├── canvas/               ← 2D pixel art engine
│   │   ├── bresenham.ts      ← Optimized line rasterizer
│   │   ├── pixel_perfect.ts  ← 3-pixel circular buffer pruner
│   │   └── concentric.ts     ← Dual-boundary circle fill engine
│   │
│   ├── viewport/             ← 3D preview (Three.js)
│   │   ├── ray_picker.ts     ← NDC → ray → barycentric UV mapper
│   │   ├── model_loader.ts   ← JSON model parser + OBJ loader
│   │   └── ctm_preview.ts    ← CTM texture stitching simulator
│   │
│   ├── validators/           ← The product's core value
│   │   ├── texture_validator.ts   ← Power-of-2, aspect ratio, mipmap rules
│   │   ├── json_model_validator.ts← from/to ranges, gui_light, alpha layers
│   │   ├── ctm_validator.ts       ← 47-tile index, case sensitivity, heights
│   │   ├── pack_format_validator.ts← Java version ↔ pack_format table
│   │   └── bedrock_manifest_validator.ts ← Dual UUID, module type, flat zip
│   │
│   └── saas/
│       ├── auth.ts            ← Clerk integration
│       └── license.ts         ← Seat enforcement + feature flags
```

---

## 4. PHASE 1 — FOUNDATION: Filesystem & Launcher Integration

**Goal:** The IDE can safely open and read any Minecraft project from any launcher without
crashing, corrupting files, or triggering OS security warnings.

**This phase must ship first.** Without stable path resolution, every feature built on top is
unreliable. Do not start Phase 2 until Phase 1 passes all integration tests.

### 4.1 Passive Launcher Path Detection

Implement `fs_resolver.rs` in Rust. Do NOT use a file system watcher daemon or recursive
directory scan. Query known registry/config locations directly.

```
Launcher          Windows                              macOS                        Linux
─────────────────────────────────────────────────────────────────────────────────────────
Minecraft Vanilla %APPDATA%\.minecraft               ~/Library/.../minecraft        ~/.minecraft
Modrinth App      %AppData%\ModrinthApp\             ~/Library/.../ModrinthApp/    $XDG_DATA_HOME/ModrinthApp/
Prism Launcher    %AppData%\PrismLauncher\           ~/Library/.../PrismLauncher/  ~/.local/share/PrismLauncher/
CurseForge        %USERPROFILE%\curseforge\minecraft\ ~/Documents/curseforge/...   ~/Documents/curseforge/...
MultiMC           (user-chosen at extraction)        ~/.config/local/multimc       ~/.config/local/multimc
```

**Prism/MultiMC portable mode:** Before using the default path, check:
1. Is the process running with `--dir` or `-d` argument? Use that path.
2. Does `portable.txt` exist in the same directory as the executable? Use that directory.

### 4.2 Modrinth SQLite Connector

Modrinth stores all instance metadata in a local SQLite database:
`<ModrinthApp root>/app.db` (with WAL files `app.db-wal`, `app.db-shm`)

**Critical behavior:** The `profiles` table uses the **folder name** of the instance as its
primary key. If the IDE renames or moves a folder, Modrinth loses the reference and throws
a "bad path" critical error that prevents launching the game.

**Implementation rules:**
- Connect in **read-only mode only**. Never write to app.db.
- Map the `profiles` table to build the virtual file tree.
- When the user attempts to rename a folder inside MAS, intercept the action and:
  - EITHER generate a recommended SQL patch the user can apply manually
  - OR show a blocking warning: "This rename will break Modrinth's launcher index. Proceed?"
- Never silently allow a rename that would corrupt the launcher state.

### 4.3 Workspace Safety Filter

Before accepting any directory as a workspace, run `workspace_guard.rs`:

```
Rule                        Detection                              Action
──────────────────────────────────────────────────────────────────────────────
Cloud sync path             Path contains "OneDrive", "iCloud",   Block + suggest alternative
                            "Dropbox", "Google Drive", etc.        (e.g. C:\mas-projects\)
User desktop                CSIDL_DESKTOP / ~/Desktop              Block + suggest alternative
System root                 C:\, D:\, /                            Block (requires admin elevation)
Special characters in path  Non-ASCII, multiple spaces, symbols    Block + show sanitized suggestion
```

UTF-8 sanitization for path validation: reject any path where the Java resource loader would
fail due to encoding. Display the sanitized alternative.

### Phase 1 Acceptance Criteria
- [ ] Detects all 5 launchers on Windows correctly
- [ ] Detects Prism portable mode (portable.txt present)
- [ ] Opens Modrinth app.db read-only without locking Modrinth App
- [ ] Blocks all 4 categories of unsafe workspace paths
- [ ] Zero file system watcher processes in Task Manager while IDE is idle

---

## 5. PHASE 2 — 2D CANVAS: Pixel Art Engine

**Goal:** A pixel art canvas that produces mathematically perfect output for Minecraft textures.
No floating-point approximation anywhere in the drawing pipeline.

### 5.1 Bresenham Line Algorithm (Branchless Optimization)

Standard Bresenham introduces conditional branches inside the rasterization loop. On modern
pipelined CPUs, these cause branch misprediction flushes. Use arithmetic bitmask optimization
to eliminate all conditionals inside the loop.

```typescript
function drawLine(
  canvas: PixelBuffer,
  x0: number, y0: number,
  x1: number, y1: number,
  color: RGBA
): void {
  let dx = Math.abs(x1 - x0);
  let dy = Math.abs(y1 - y0);
  let xi = x0 < x1 ? 1 : -1;
  let yi = y0 < y1 ? 1 : -1;
  let x = x0, y = y0;

  // Branchless variant — eliminates conditional inside hot loop
  let D = (2 * dy) - dx;
  const double_dx = dx << 1;
  const double_dy = dy << 1;

  for (let i = 0; i <= dx; i++) {
    canvas.setPixel(x, y, color);
    // mask = 0xFFFFFFFF if D >= 0, else 0x00000000
    const mask = ~(D >> 31);
    y += yi & mask;
    D += double_dy - (double_dx & mask);
    x += xi;
  }
}
```

### 5.2 Pixel-Perfect Freehand Pruning

When the user draws freehand with a mouse or stylus, the input sampling rate creates L-shaped
"jaggies". Fix this with a 3-pixel circular sliding buffer:

Keep the last three pixels drawn: P(t-2), P(t-1), P(t).

Before committing P(t-1) to the canvas, evaluate two conditions:

**Condition 1 — Diagonal advance** (P(t-2) to P(t) is a single diagonal step):
```
|x(t) - x(t-2)| === 1  AND  |y(t) - y(t-2)| === 1
```

**Condition 2 — P(t-1) is an L-corner** (shares an axis with each endpoint):
```
P(t-1) === (x(t-2), y(t))  OR  P(t-1) === (x(t), y(t-2))
```

If **both** conditions are true → discard P(t-1) before writing to the canvas layer.
Result: single-pixel-width lines with no redundant corner pixels.

### 5.3 Concentric Circle Fill (Dual Boundary)

Do NOT implement circle fill by drawing successive Bresenham circles at decreasing radii.
At diagonal angles (~45°), the line thickness projected onto the diagonal drops by 1/√2,
leaving unpainted pixel gaps between concentric rings.

Instead, implement a **dual-boundary contour generator**:

```typescript
function fillCircle(canvas: PixelBuffer, cx: number, cy: number, R: number, strokeWidth: number, color: RGBA): void {
  const R_inner = R - strokeWidth;

  // Run two simultaneous Bresenham midpoint circle instances
  // Outer: radius R
  // Inner: radius R_inner
  // For each scanline row y, compute x_outer_min..x_outer_max and x_inner_min..x_inner_max
  // Fill the horizontal span between outer and inner boundaries with a single memset-equivalent

  // For full solid circle: R_inner = 0
  for (let y = -R; y <= R; y++) {
    const x_outer = Math.round(Math.sqrt(R * R - y * y));
    const x_inner = R_inner > 0 ? Math.round(Math.sqrt(R_inner * R_inner - y * y)) : 0;
    // Fill left band
    for (let x = cx - x_outer; x <= cx - x_inner; x++) canvas.setPixel(x, cy + y, color);
    // Fill right band
    for (let x = cx + x_inner; x <= cx + x_outer; x++) canvas.setPixel(x, cy + y, color);
  }
}
```

### 5.4 Texture Dimension Validator

Show this validation inline on canvas — not as a popup after the fact.

**Valid standard dimensions:** 16×16, 32×32, 64×64, 128×128 (powers of 2, square aspect).

**Animation strip exception:**
- Width must be a power of 2
- Height must be an integer multiple of the width (height = width × N frames)
- Must have an accompanying `.mcmeta` file

```typescript
function validateTextureDimensions(w: number, h: number): ValidationResult {
  const isPowerOfTwo = (n: number) => n > 0 && (n & (n - 1)) === 0;
  if (w !== h) {
    // Could be animation strip
    if (isPowerOfTwo(w) && h % w === 0) return { valid: true, type: 'animation_strip', frames: h / w };
    return { valid: false, error: `Non-square texture ${w}×${h} will cause mipmap failures` };
  }
  if (!isPowerOfTwo(w)) return { valid: false, error: `${w}×${h} is not a power of 2` };
  return { valid: true, type: 'standard' };
}
```

### Phase 2 Acceptance Criteria
- [ ] Bresenham line at 45° diagonal produces exactly 1px per step, no diagonal gaps
- [ ] Freehand curve at medium speed produces clean 1px-wide path with no L-corners
- [ ] 32px circle fill has zero gap pixels at 45° diagonals
- [ ] Canvas rejects non-power-of-2 canvas creation with inline warning
- [ ] Canvas correctly identifies animation strip (e.g. 16×48) as 3 frames

---

## 6. PHASE 3 — 3D VIEWPORT: Ray Picking & UV Synchronization

**Goal:** Click anywhere on the 3D block model → highlight the exact pixel on the 2D texture.
Paint on the 2D texture → see the result on the 3D model in real time.

### 6.1 Screen → NDC → Ray

```typescript
function screenToRay(mouseX: number, mouseY: number, vpW: number, vpH: number, camera: THREE.Camera): THREE.Ray {
  const x_ndc = (2 * mouseX / vpW) - 1;
  const y_ndc = 1 - (2 * mouseY / vpH);

  const ndc = new THREE.Vector3(x_ndc, y_ndc, -1);
  ndc.unproject(camera); // applies inverse projection + view matrix
  const dir = ndc.sub(camera.position).normalize();
  return new THREE.Ray(camera.position, dir);
}
```

### 6.2 Barycentric UV Resolution

After ray-triangle intersection identifies the hit triangle (vertices A, B, C with UV
coordinates T_A, T_B, T_C):

```typescript
function resolveUV(P: Vec3, A: Vec3, B: Vec3, C: Vec3, T_A: Vec2, T_B: Vec2, T_C: Vec2): Vec2 {
  // Solve barycentric coordinates via Cramer's rule
  const v0 = B.sub(A), v1 = C.sub(A), v2 = P.sub(A);
  const d00 = v0.dot(v0), d01 = v0.dot(v1), d11 = v1.dot(v1);
  const d20 = v2.dot(v0), d21 = v2.dot(v1);
  const denom = d00 * d11 - d01 * d01;
  const lambda2 = (d11 * d20 - d01 * d21) / denom;
  const lambda3 = (d00 * d21 - d01 * d20) / denom;
  const lambda1 = 1 - lambda2 - lambda3;

  // Interpolate UV
  return T_A.scale(lambda1).add(T_B.scale(lambda2)).add(T_C.scale(lambda3));
}
```

### 6.3 UV → Minecraft Pixel Space

Minecraft models use an **absolute UV grid of 0–16**, not the normalized [0.0, 1.0] space
used by standard graphics APIs. Apply this conversion before highlighting the canvas pixel:

```typescript
function uvToCanvasPixel(U: number, V: number, W: number, H: number): [number, number] {
  const Xp = Math.min(Math.max(Math.round((U / 16) * W), 0), W - 1);
  const Yp = Math.min(Math.max(Math.round((V / 16) * H), 0), H - 1);
  return [Xp, Yp];
}
```

**Bidirectional sync:** On every `mousemove` event over the viewport, run this pipeline and
highlight the computed [Xp, Yp] pixel on the 2D canvas with a crosshair overlay.
Conversely, on every `mousemove` over the 2D canvas, invert the mapping and highlight the
corresponding face on the 3D model.

### 6.4 Rendering Rules for the Viewport
- **Texture filtering:** `THREE.NearestFilter` for both `magFilter` and `minFilter`. Never
  `LinearFilter`. Linear filtering blurs pixel art and makes the preview unrepresentative of
  the game.
- **Ambient occlusion:** Respect the `"ambientocclusion"` property from the model JSON.
  Default is `true` if the key is absent.
- **Transparency layers:** Determine render layer from alpha channel analysis:
  - All alpha === 255 → `THREE.MeshLambertMaterial` opaque layer
  - Alpha only 0 or 255 → cutout layer (`alphaTest: 0.5`)
  - Mixed alpha values → translucent layer (`transparent: true`, depth sort required)
- **OBJ models:** When `"loader": "forge:obj"` is present in the model JSON, load the OBJ
  file and apply `flipY: true` on UV coordinates to correct the origin discrepancy between
  OBJ's bottom-left origin and Minecraft's top-left origin.

### Phase 3 Acceptance Criteria
- [ ] Clicking any face on a vanilla grass block highlights the correct region on the texture
- [ ] Painting a single pixel on the 2D canvas updates the 3D model face in < 16ms
- [ ] Transparent pixels in a texture correctly switch the render layer (no z-fighting)
- [ ] OBJ model loads and textures appear right-side-up without manual intervention

---

## 7. PHASE 4 — VALIDATORS: JSON Models & CTM

**This phase is the product's primary differentiator for sales.** Every validation rule
here maps directly to a failure mode that costs studios real time.

### 7.1 JSON Block Model Validator

Parse and validate `assets/<namespace>/models/block/*.json`:

| Property | Rule | Error Message |
|---|---|---|
| `from`, `to` | Each coordinate in range [-16.0, 32.0]; standard range [0, 16] | "Coordinate {val} out of range. Standard: 0–16, extended: -16 to 32" |
| `gui_light` | Only `"front"` or `"side"` allowed | "Invalid gui_light value '{val}'. Use 'front' (flat) or 'side' (volumetric)" |
| `rotation.angle` | Must be 0, 22.5, 45, 67.5, or 90 | "Rotation angle {val}° is not a valid Minecraft model angle" |
| `cullface` | Must be one of: `down up north south east west` | "Unknown cullface '{val}'" |
| `tintindex` | Must be integer ≥ 0 | "Invalid tintindex" |
| `parent` | Referenced model must exist in the resource pack | "Parent model '{path}' not found" |
| `force_translucent` | If absent: infer layer from alpha analysis | (no error; auto-classified) |

**Parent resolution:** Recursively resolve `"parent"` references to inherit `textures`,
`elements`, and display settings. Cap recursion at 32 levels to prevent infinite loops.

### 7.2 CTM (Connected Textures Method) Validator

Parse and validate `.properties` files under `optifine/ctm/`:

**Rule 1 — Key case sensitivity:**
All keys must be lowercase. The OptiFine engine ignores keys with wrong casing silently.
```
FAIL: Method=ctm       → "Key 'Method' must be lowercase: 'method'"
FAIL: Connect=block    → "Key 'Connect' must be lowercase: 'connect'"
PASS: method=ctm
```

**Rule 2 — Standard CTM tile count:**
The `ctm` method requires **exactly 47 tiles**, indexed **0 through 46**:
```
FAIL: Tile file 47.png exists       → "CTM index 47 is out of range. Valid range: 0–46"
FAIL: Tile file 0.png missing       → "CTM index 0 is missing. Indexing must start at 0"
FAIL: Gaps in sequence (0,1,3...)   → "CTM tile index 2 is missing"
```

**Rule 3 — Implicit path resolution:**
```
File location                                          Implicit parameter
──────────────────────────────────────────────────────────────────────────────────────
optifine/ctm/xxx/<name>.properties                 → matchTiles=<name>
optifine/ctm/xxx/block_<name>.properties           → matchBlocks=<name>
```
Show the resolved implicit parameter in the IDE's properties panel so the creator can
verify it matches their intent.

**Rule 4 — Negative height ranges:**
For Minecraft versions supporting negative Y coordinates (1.18+), height ranges must use
bracket notation for negative values:
```
FAIL: heights=-64-10    → "Ambiguous syntax. Use heights=[-64]-[10] for negative ranges"
PASS: heights=[-64]-[-10]
PASS: heights=0-255
```

### 7.3 pack_format Compatibility Table

The IDE must show a real-time compatibility warning when the target Minecraft version does not
match the declared `pack_format` in `pack.mcmeta`.

```
Minecraft Version   pack_format   Critical Directory Changes
─────────────────────────────────────────────────────────────────────────────────
1.6.1 – 1.8.9       1             Initial resource pack system
1.9 – 1.10.2        2             Item models + multipart block states added
1.11 – 1.12.2       3             All filenames must be lowercase
1.13 – 1.14.4       4             textures/blocks → textures/block; textures/items → textures/item
1.15 – 1.16.1       5             Chests, shields, banners require alpha channels
1.16.2 – 1.16.5     6             Wall block geometry redesigned
1.17 – 1.17.1       7             Drowned texture symmetry inverted; grass_path → dirt_path
1.18 – 1.18.2       8             inventory.png gains thin inventory strip
1.19 – 1.19.2       9             pack.mcmeta supports optional "filter" section
1.19.3              12            atlases/ config folder added for atlas management
1.19.4              13            Enchantment glint split into entity + item files
1.20 – 1.20.1       15            Old unicode fonts removed; smithing_table → legacy_smithing.png
1.21+               34            icons.png split into individual sprite files
```

When a mismatch is detected, highlight the specific structural changes required. Do not just
flag the number mismatch — tell the creator exactly which folders or files need to be renamed.

### Phase 4 Acceptance Criteria
- [ ] Loading a model with `from: [17, 0, 0]` triggers range warning (17 > 16 standard)
- [ ] `Method=ctm` in a properties file is flagged as case error
- [ ] A CTM folder with 48 tile images is flagged with "index 47 out of range"
- [ ] A CTM folder missing tile 3.png is flagged with "index 3 missing"
- [ ] `heights=-64-10` is flagged; `heights=[-64]-[-10]` passes
- [ ] Switching target from 1.12 to 1.13 immediately flags all paths still using `textures/blocks/`

---

## 8. PHASE 5 — EXPORT ENGINE & SAAS LICENSING

**Goal:** One-click export of a validated, correctly structured resource pack that passes
Minecraft Marketplace submission checks.

### 8.1 Java Edition Export (.zip)

1. Run all validators from Phase 4. Block export if any **error** (not warning) is present.
2. Verify `pack.mcmeta` is present at root with correct `pack_format`.
3. Compress using **flat structure**: all files relative to the pack root. No wrapping folder.

```
CORRECT zip structure:       WRONG zip structure:
  pack.mcmeta                  MyPack/
  pack.png                       pack.mcmeta
  assets/                        pack.png
    minecraft/                   assets/
      textures/                    ...
        block/
          ...
```

### 8.2 Bedrock Edition Export (.mcpack)

A `.mcpack` is a ZIP renamed with the `.mcpack` extension. The same flat-structure rule applies.

**manifest.json validation (run before export):**

```typescript
interface BedrockManifest {
  format_version: 2;
  header: {
    name: string;
    description: string;
    uuid: string;          // Must differ from modules[0].uuid
    version: [number, number, number];
    min_engine_version: [number, number, number];
  };
  modules: [{
    type: "resources";     // Only "resources" is valid for texture packs
    uuid: string;          // Must differ from header.uuid
    version: [number, number, number];
  }];
}
```

**Duplicate UUID check (error CHKMANIF110):**
```typescript
if (manifest.header.uuid === manifest.modules[0].uuid) {
  throw new ValidationError(
    "CHKMANIF110: header.uuid and modules[0].uuid must be different. " +
    "Using the same UUID in both locations will cause the game to silently ignore this pack."
  );
}
```

**UUID format validation:**
```typescript
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
```

**Module type validation:**
Reject any module type other than `"resources"`. Types `"data"`, `"script"`,
`"world_template"`, `"persona_piece"` are reserved for different pack types and will
corrupt the resource pack import.

### 8.3 SaaS Licensing & Feature Flags

```typescript
enum MASPlan {
  FREE = 'free',        // 1 project, no CTM validator, no Bedrock export
  STUDIO = 'studio',   // Unlimited projects, all validators, both export formats
  ENTERPRISE = 'enterprise'  // STUDIO + priority support + SLA + custom billing
}

const FEATURE_FLAGS: Record<string, MASPlan> = {
  'validator.ctm':              MASPlan.STUDIO,
  'validator.bedrock_manifest': MASPlan.STUDIO,
  'export.bedrock':             MASPlan.STUDIO,
  'export.java':                MASPlan.FREE,      // Free tier can export Java
  'workspace.multiple':         MASPlan.STUDIO,
  'viewport.3d':                MASPlan.STUDIO,
  'canvas.animation_strip':     MASPlan.STUDIO,
};
```

Upsell trigger: when a free-tier user opens a `.properties` CTM file, show the CTM validator
UI in preview mode (greyed out) with the prompt: "Upgrade to Studio to validate CTM tile
indexing and catch errors before Marketplace submission."

### Phase 5 Acceptance Criteria
- [ ] Exporting a pack with `header.uuid === modules[0].uuid` is blocked with CHKMANIF110 message
- [ ] Exported `.mcpack` opens correctly in Minecraft Bedrock on first attempt
- [ ] Flat ZIP structure verified: no top-level wrapping folder
- [ ] Free tier user cannot initiate Bedrock export (button shows upgrade prompt)
- [ ] Stripe webhook correctly activates Studio features within 30s of payment

---

## 9. FILE STRUCTURE CONVENTIONS

```
mas/
├── src-tauri/              Rust backend (Tauri)
│   ├── src/
│   │   ├── fs_resolver.rs
│   │   ├── modrinth_connector.rs
│   │   ├── workspace_guard.rs
│   │   └── pack_compiler.rs
│   └── Cargo.toml
│
├── src/                    React frontend
│   ├── canvas/
│   ├── viewport/
│   ├── validators/
│   ├── saas/
│   ├── components/
│   │   ├── ValidatorPanel.tsx   ← The star of every demo
│   │   ├── CanvasEditor.tsx
│   │   ├── ViewportPreview.tsx
│   │   └── ExportDialog.tsx
│   └── main.tsx
│
├── tests/
│   ├── fixtures/           Sample broken packs for each validator
│   │   ├── broken_ctm_48tiles/
│   │   ├── broken_bedrock_same_uuid/
│   │   ├── broken_pack_format_mismatch/
│   │   └── broken_modrinth_path/
│   └── validators/
│
└── docs/
    └── SALES_DEMO_SCRIPT.md
```

---

## 10. SALES DEMO SCRIPT (Primary Conversion Asset)

The single most important artifact for converting studio leads is a 90-second screen recording
showing:

1. **Open a broken project** — a resource pack that would fail Marketplace submission.
2. **Validator Panel lights up** — show three simultaneous errors:
   - `CHKMANIF110`: Same UUID in header and modules
   - `pack_format 9` declared but target is Minecraft 1.20 (should be 15)
   - CTM method `ctm` has tile index 47 present (valid range ends at 46)
3. **One-click fix for pack_format** — IDE shows the correct value and applies it.
4. **UUID regeneration** — IDE generates two fresh RFC 4122 UUIDs and patches the manifest.
5. **CTM panel** — highlights the offending 47.png file, offers to delete or renumber.
6. **Export** — zero errors, flat .mcpack downloads, imports into Bedrock without errors.

**Tagline for the demo:** "We catch what Minecraft doesn't tell you until it's too late."

---

## 11. CODING STANDARDS FOR THIS PROJECT

- All TypeScript must be strict mode (`"strict": true` in tsconfig).
- No `any` types in validator code. Use discriminated unions for validation results.
- Every validator function must return `ValidationResult[]`, never throw.
- Canvas pixel operations must be synchronous. No async in the drawing pipeline.
- All Rust functions that touch the filesystem must handle permission errors gracefully and
  surface them to the frontend as structured error objects, not panics.
- Tests for validators must use the fixture packs in `tests/fixtures/`.
- Do not add dependencies without documenting the reason in `DEPENDENCIES.md`.

---

*End of MAS Project Brief — feed this document to OpenCode as the project context.*
*Update this file after each phase is completed by adding a [DONE] marker and the ship date.*
