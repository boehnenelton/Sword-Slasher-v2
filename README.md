# Sword Slasher RPG: Shadow Link's Awakening

[![License: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/License-PolyForm_Noncommercial_1.0.0-DE2626.svg)](https://polyformproject.org/licenses/noncommercial/1.0.0/)
[![Format: BEJSON 105](https://img.shields.io/badge/Format-BEJSON_105_MFDB-000000.svg)](#technical-specifications--schemas)
[![Runtime: React 19 + TypeScript + Vanilla JS + Python](https://img.shields.io/badge/Runtime-React_19_%7C_Vanilla_JS_%7C_Python-FFFFFF.svg)](#system-architecture)
[![Live App: sword-slasher.pages.dev](https://img.shields.io/badge/Live_App-sword--slasher.pages.dev-DE2626.svg)](https://sword-slasher.pages.dev)

**Live React App:** [https://sword-slasher.pages.dev](https://sword-slasher.pages.dev)

**Sword Slasher RPG: Shadow Link's Awakening** (`Sword Slasher 2`) is a top-down 2.5D action-RPG engine and multi-runtime simulation suite driven by decoupled BEJSON 105 data matrices. All tile maps, spatial sector coordinates, underworld supertiles, cutscenes, triggers, actor stats, physics parameters, items, audio synthesizer profiles, and event scripts live in pure BEJSON 105 tables executed across three parity runtimes: the TypeScript React Client (`src/`), the Vanilla JavaScript Parity Engine (`Engines/JS/`), and the Single-File Experimental HTML Compiler (`Engines/Experimental/`).

> [!NOTE]
> **Flask Engine On Halt:** `Engines/PY/` (Python/Flask server engine) is currently **on halt**. Active development and cross-engine parity cover **React/TypeScript (`src/`)**, **Vanilla JS (`Engines/JS/`)**, and **Experimental Standalone (`Engines/Experimental/`)** only.

![Awakening Cutscene in Shadow Cave](Images/JS_Engine/01_awakening_cutscene.png)
*_Figure 1: Vanilla JS Parity Engine — `cs_shadow_awakening` Opening Cutscene with Eyelid Wipe, Darkness Veil, and Schema Dialog_*

---

## Table of Contents

- [Prerequisites & Setup](#prerequisites--setup)
- [Installation & Quick Start](#installation--quick-start)
- [Core Features & Usage](#core-features--usage)
- [Visual Interface Tour](#visual-interface-tour)
- [Spatial World & Dual-Grid Map Architecture](#spatial-world--dual-grid-map-architecture)
- [System Architecture](#system-architecture)
- [Technical Specifications & Schemas](#technical-specifications--schemas)
- [CLI & Compiler Reference](#cli--compiler-reference)
- [Testing & Verification](#testing--verification)
- [License & Attribution](#license--attribution)

---

## Prerequisites & Setup

- **Node.js**: `v20.0+` (or `v22+` / `v26+`) with `npm` and `tsx` for the React 19 TypeScript application and Express server (`server.ts`).
- **Python**: `Python 3.10+` for the Vanilla JS launcher (`Engines/JS/launch_js_engine.py`), the standalone single-file compiler (`Engines/Experimental/Compiler/Compile.py`), and Playwright verification (`dev/test_engines_playwright.py`).
- **Environment Configuration**:
  - Optional: Configure `GEMINI_API_KEY` in `.env` (or toggle external keys in the in-app System Menu) if using the `/api/gemini/advisor` endpoint in `server.ts`.

![Shadow Cave Home Base](Images/JS_Engine/02_shadow_cave_home_base.png)
*_Figure 2: Shadow Cave Home Base (Underworld Supertile 0x00) After Awakening Cutscene Completion_*

---

## Installation & Quick Start

### 1. Run the Vanilla JavaScript Parity Engine (`Engines/JS/`)

Use the zero-dependency Python 3 static launcher rooted at the repository root so `game_data/raw/` and `src/lib/lib_js/` resolve cleanly without CORS or 404 errors:

```bash
python3 Engines/JS/launch_js_engine.py
# Or serve manually from the repository root:
python3 -m http.server 8765
# Navigate to http://127.0.0.1:8765/Engines/JS/index.html
```

### 2. Run the TypeScript React Application (`src/`)

```bash
# Install dependencies
npm install

# Start the development server (Express + Vite on port 3000)
npm run dev

# Build the production bundle to dist/
npm run build
```

### 3. Compile & Run the Standalone Single-File HTML Game (`Engines/Experimental/`)

Compile all raw BEJSON 105 datasets from `game_data/raw/` directly into a self-contained offline HTML file (`Engines/Experimental/Compiled/standalone-game.html`):

```bash
python3 Engines/Experimental/Compiler/Compile.py --compile
```

---

## Core Features & Usage

### 1. Decoupled BEJSON 105 Simulation Runtime
- The engine ingests 22+ BEJSON 105 tables (`levels`, `portals`, `biomes`, `actors`, `actor_stats`, `items`, `objects`, `object_rules`, `events`, `cutscenes`, `triggers`, `dialogs`, `quests`, `sprites`, `tiles`, `audio`, and runtime stores) from `game_data/raw/` and `public/data/`.
- Every table lookup resolves column indices via cached field maps (`lib_bejson_Gaming_core_adapter.ts` / `.js`).

### 2. Data-Driven Cutscene Director & PPU Renderer
- Both React (`src/lib/`) and Vanilla JS (`src/lib/lib_js/lib_bejson_Gaming_cutscene_vm.js` + `lib_bejson_Gaming_cutscene_renderer.js`) execute the same BEJSON 105 cutscene opcodes (`EYELID_WIPE`, `AMBIENT_LIGHT`, `FLOOR_SIGIL`, `SHOW_ECHO`, `OPEN_DIALOG`, `SCREEN_FLASH`, `MOSAIC_PULSE`, `HDMA_WAVE`, `SHOW_BANNER`, `SET_FLAG`, `ADVANCE_STORYLINE`).
- `ON_MAP_LOAD`, `ON_TOUCH`, and `ON_INTERACT` triggers in `triggers.105a.bejson` drive story progression (`cs_shadow_awakening` on first entry to `shadow_cave`) while locking gameplay input until completion.

### 3. Spatial World & Context-Sensitive `X`-Button Map
- **Home Base (`Shadow Cave`, Supertile `0x00`)**: Campaign starting point (`512 × 512 px`, `32 × 32` metatiles) subdivided into four `256 × 256 px` quadrants (`NW (Q0)`, `NE (Q1)`, `SW (Q2)`, `SE (Q3)`).
- **Overworld `8 × 8` Sector Grid (`overworld_grid`)**: `4096 × 4096 px` world canvas partitioned into 64 sectors (`0x00`–`0x3F`, `512 × 512 px` each). Stepping through the south doorway of `Shadow Cave` transitions to Overworld Sector `0x1B` (`Col 3, Row 3`, `X = 1792, Y = 1808`).
- **Context-Sensitive `X`-Button Spatial Map**:
  - Pressing `X` indoors opens the **Underworld Supertile `0x00` Map**, highlighting Shadow Link's active quadrant and the south exit doorway.
  - Pressing `X` outdoors automatically opens the **`8 × 8` Overworld Field Map**, supporting **Mode 7 Perspective Tilt** and **2D Ortho** projection with live player sector markers.

![Indoor Underworld Supertile 0x00 Spatial Map](Images/JS_Engine/03_spatial_map_indoor.png)
*_Figure 3: Context-Sensitive X-Button Spatial Map Indoors — Underworld Supertile 0x00 4-Quadrant View_*

### 4. Combat, Equipment Layering & 10-Slot Ancilla Physics
- **Directional Equipment Layering**: 2.5D Y-sorted depth queue with dynamic shield and sword ordering (`IN_FRONT_BODY` vs. `BEHIND_BODY`) and idle sheathing (hold `B` while standing still for 120 frames).
- **Sword Slash & Whirling Blade (`B` / `J` / `Z`)**: 14-frame sweep arc with 3 angle variations, vector knockback impulse decay, and 360-degree charged spin attack.
- **10-Slot Ancilla Item Engine (`Y` / `I`)**: Parallel projectile slot allocator (`lib_bejson_Gaming_ancilla_item_engine.js`) powering the Shadow Boomerang (`shadow_boomerang`) and Dark Bow (`dark_bow`).

---

## Visual Interface Tour

All captures below were recorded at mobile portrait resolution (`390×844`) against `Engines/JS/index.html` and scaled to `194×420` (`420p` max-dimension standard).

| View | Capture | Description |
| :--- | :---: | :--- |
| **Overworld Sector `0x1B`** | ![Overworld Sector 0x1B](Images/JS_Engine/04_overworld_sector_0x1B.png) | Exiting Shadow Cave's south doorway onto Overworld Sector `0x1B (Col 3, Row 3)`. |
| **Overworld `8 × 8` Map (Mode 7)** | ![Overworld 8x8 Map](Images/JS_Engine/05_spatial_map_overworld.png) | Pressing `X` outdoors auto-selects the `8 × 8` Overworld Field Map with live sector ping. |
| **System & Debug Settings (`SELECT`)** | ![Select Settings Menu](Images/JS_Engine/06_select_settings_menu.png) | `SELECT` menu controlling audio/CRT toggles and the isolated Debug Domain switch. |
| **Sword Slash Arc (`B` Button)** | ![Sword Slash Combat](Images/JS_Engine/07_sword_slash_combat.png) | 14-frame crimson crescent blade sweep in the Debug Chamber with AABB hit detection. |
| **Boomerang Flight (`Y` Button)** | ![Boomerang Ancilla](Images/JS_Engine/08_boomerang_ancilla.png) | Outward-and-return boomerang trajectory powered by the 10-slot ancilla engine. |

---

## Spatial World & Dual-Grid Map Architecture

The spatial subsystem (`lib_bejson_Gaming_spatial_world_engine.ts` / `.js`) enforces power-of-two pixel dimensions across every tier so coordinate conversions execute via bit-shift arithmetic:

| Spatial Tier | Base Composition | Pixel Dimensions | Bit Shift (from px) | Total Capacity |
| :--- | :--- | :--- | :--- | :--- |
| **Sub-Tile (Atomic)** | `1 × 1` micro-unit | `8 × 8 px` | `>> 3` | `512 × 512` (`262,144` in Overworld) |
| **Gameplay Metatile** | `2 × 2` sub-tiles | `16 × 16 px` | `>> 4` | `256 × 256` (`65,536` in Overworld) |
| **Structural Megatile** | `2 × 2` metatiles | `32 × 32 px` | `>> 5` | `128 × 128` (`16,384` in Overworld) |
| **Indoor Quadrant** | `16 × 16` metatiles | `256 × 256 px` | `>> 8` | `4` per Underworld Supertile |
| **Sector / Supertile** | `32 × 32` metatiles | `512 × 512 px` | `>> 9` | `64` Overworld Sectors / `256` Supertiles |
| **Full Overworld Canvas** | `256 × 256` metatiles | `4096 × 4096 px` | `>> 12` | `8 × 8` Sectors (`0x00`–`0x3F`) |

```mermaid
flowchart TD
    subgraph UnderworldGrid["Underworld 16x16 Supertile Grid (256 Slots: 0x00..0xFF)"]
        ST00["Supertile 0x00: Shadow Cave (Home Base)\n512x512 px · 4 Quadrants: NW(Q0), NE(Q1), SW(Q2), SE(Q3)"]
    end

    subgraph OverworldGrid["Overworld 8x8 Sector Grid (64 Sectors: 0x00..0x3F · 4096x4096 px)"]
        SEC1B["Sector 0x1B (Col 3, Row 3)\nShadow Cave Exterior Threshold (X: 1792, Y: 1808)"]
        SECALL["Sectors 0x00..0x1A & 0x1C..0x3F\nContiguous 512x512 px Scroll-Clamped Sectors"]
    end

    subgraph DebugDomain["Isolated Debug Domain (SELECT -> DEBUG: ON)"]
        DBG["Test Room (1024x1024 px)\nItem Pedestals, Props & Enemy AI Testing"]
    end

    ST00 <-->|"South Doorway Portal (Tile 16,30 <-> Tile 112,112)\nCaches & Restores overworldReturnAnchor"| SEC1B
    SEC1B <-->|"$0600 Camera Clamp Boundary Crossing"| SECALL
```

---

## System Architecture

```text
Shadow_Link_Awakeing/
├── bejson_project.json               # Release & package version tracker
├── index.html                        # React 19 application entry point
├── package.json                      # Node dependencies & build scripts
├── server.ts                         # Express + Vite server & /api/gemini/advisor proxy
├── dev/
│   ├── change-log.md                 # Per-package release history
│   ├── test_engines_playwright.py    # Headless Chromium Playwright E2E test suite
│   └── world_map_architecture_plan.md# Spatial World & Dual-Grid technical specification
├── Engines/
│   ├── JS/                           # Vanilla JavaScript Parity Engine
│   │   ├── index.html
│   │   ├── main.js
│   │   └── launch_js_engine.py       # Stdlib loopback HTTP launcher
│   ├── PY/                           # Python/Flask Parity Server (on halt)
│   └── Experimental/                 # Single-File HTML Compiler & Output
│       ├── Compiler/Compile.py
│       └── Compiled/standalone-game.html
├── game_data/raw/                    # Source-of-truth BEJSON 105 tables
├── public/data/                      # Web client BEJSON 105 dataset mirror
└── src/
    ├── App.tsx                       # Main React view state & modal controller
    ├── components/
    │   ├── GameViewport.tsx          # 60 FPS canvas loop, 3-layer BG1/BG2/BG3 & HUD
    │   ├── GamepadDeck.tsx           # Touch analog joystick & diamond action buttons
    │   ├── WorldMapOverlay.tsx       # Context-sensitive X-button 8x8 / Supertile map
    │   ├── SubScreenOverlay.tsx      # START inventory & equipment selector
    │   └── SettingsModal.tsx         # SELECT settings & Debug Mode switch
    ├── engine/
    │   ├── bejsonEngine.ts           # BEJSON 105 loader & entity query engine
    │   ├── physicsEngine.ts          # 2D AABB collision & vector knockback decay
    │   └── soundEngine.ts            # Web Audio API procedural synthesizer
    └── lib/
        ├── lib_bejson_Gaming_core_adapter.ts
        ├── lib_bejson_Gaming_cutscene_vm.ts
        ├── lib_bejson_Gaming_cutscene_renderer.ts
        ├── lib_bejson_Gaming_spatial_world_engine.ts
        ├── lib_bejson_Gaming_engine.ts
        └── lib_js/                   # Generated JS parity mirrors for Engines/JS/
```

---

## Technical Specifications & Schemas

All data files in `game_data/raw/` and `public/data/` conform to the **BEJSON 105** specification (`Format_Version: "105"` or `"105a"`). Below is the canonical structure from `game_data/raw/portals/portals.105.bejson` linking `Shadow Cave` (`fa8b5962-afc8-439c-966a-470241c6d3f0`) and the `8 × 8` Overworld Sector Grid (`fa8b5962-afc8-439c-966a-470241c6d3f2`):

```json
{
  "Format": "BEJSON",
  "Format_Version": "105",
  "Format_Creator": "Elton Boehnen",
  "Schema_Version": "2.0.0-105",
  "Parent_Hierarchy": "../manifest/105a.mfdb.bejson",
  "Write_Owner_Module": "lib_bejson_Gaming_level_loader.js",
  "Primary_Key_Field": "port_uuid",
  "Type_Discriminator_Field": "port_record_type",
  "Domain_Type_Field": "port_transition_trigger_type",
  "Records_Type": ["WorldPortal"],
  "Fields": [
    { "name": "port_uuid", "type": "string", "required": true, "primary_key": true },
    { "name": "port_record_type", "type": "string", "required": true, "enum": ["WorldPortal"] },
    { "name": "port_transition_trigger_type", "type": "string", "required": true, "enum": ["STEP_ON_TILE", "INTERACT_DOOR", "BOSS_DEFEAT_UNLOCK", "ONE_WAY_DROP"] },
    { "name": "port_slug_code", "type": "string", "required": true },
    { "name": "port_source_lvl_uuid_fk", "type": "string", "required": true },
    { "name": "port_source_tile_coord_x_index", "type": "integer", "required": true },
    { "name": "port_source_tile_coord_y_index", "type": "integer", "required": true },
    { "name": "port_target_lvl_uuid_fk", "type": "string", "required": true },
    { "name": "port_target_spawn_coord_x_index", "type": "integer", "required": true },
    { "name": "port_target_spawn_coord_y_index", "type": "integer", "required": true },
    { "name": "port_requires_item_uuid_fk", "type": "string", "required": false },
    { "name": "port_created_utc_timestamp", "type": "string", "required": true }
  ],
  "Values": [
    [
      "3cf77a77-c513-4b62-9b6c-4c161785d10a",
      "WorldPortal",
      "STEP_ON_TILE",
      "shadow_cave_exit_to_overworld",
      "fa8b5962-afc8-439c-966a-470241c6d3f0",
      16,
      30,
      "fa8b5962-afc8-439c-966a-470241c6d3f2",
      112,
      114,
      null,
      "2026-11-23T23:55:00Z"
    ]
  ]
}
```

---

## CLI & Compiler Reference

### Vanilla JS Engine Launcher (`Engines/JS/launch_js_engine.py`)

| Flag / Mode | Description |
| :--- | :--- |
| `python3 Engines/JS/launch_js_engine.py` | Start a loopback HTTP server (`127.0.0.1`) rooted at the repository root and open `Engines/JS/index.html`. |
| `--host` / `--port` | Override bind address (default `127.0.0.1`) or starting port. |

### Single-File Compiler (`Engines/Experimental/Compiler/Compile.py`)

| Flag / Mode | Description |
| :--- | :--- |
| `python3 Engines/Experimental/Compiler/Compile.py --compile` | Headless one-shot compilation of all BEJSON 105 datasets in `game_data/raw/` into `Engines/Experimental/Compiled/compiled_game_bundle.105.bejson` and `Engines/Experimental/Compiled/standalone-game.html`. |
| `python3 Engines/Experimental/Compiler/Compile.py` | Interactive terminal configuration menu for inspecting or toggling `raw_data_path`, `compiled_data_path`, and `use_external_raw`. |

### Controls Matrix (Keyboard & Virtual Gamepad Deck)

| Input / Button | Action |
| :--- | :--- |
| `W, A, S, D` / `Arrow Keys` / Virtual Analog Joystick | 8-way player movement with corner-chamfer sliding and dynamic camera scroll clamping. |
| `B` (`J` or `Z`) | Tap for 14-frame Sword Slash; hold while moving to charge 360-degree Whirling Blade; hold for 2s while standing still to sheath/unsheath equipment. |
| `Y` (`I`) | Activate equipped `Y`-item (`Shadow Boomerang` or `Dark Bow & Arrows`). |
| `X` (`K`) | Open/close the context-sensitive **Spatial World Map Overlay** (`Supertile 0x00` 4-Quadrant Map indoors; `8 × 8` Mode 7 Field Map outdoors). |
| `A` (`E` or `Space`) | Advance cutscene/NPC dialogs, interact with pedestals, or break adjacent pots. |
| `START` | Open Sub-Screen Inventory (React) or recenter player in room (JS/Experimental). |
| `SELECT` | Open System & Debug Settings Modal (`DEBUG MODE: ON/OFF`). |

---

## Testing & Verification

Run syntax checks, TypeScript validation, and headless Chromium Playwright verification:

```bash
# Verify JavaScript syntax
node --check Engines/JS/main.js
node --check src/lib/lib_js/lib_bejson_Gaming_cutscene_vm.js
node --check src/lib/lib_js/lib_bejson_Gaming_cutscene_renderer.js
node --check src/lib/lib_js/lib_bejson_Gaming_spatial_world_engine.js

# Verify TypeScript compilation
npm run lint

# Execute Playwright E2E verification suite
python3 dev/test_engines_playwright.py
```

---

## License & Attribution

- **Author**: Elton Boehnen
- **Email**: boehnenelton2024@gmail.com
- **Web**: [boehnenelton2024.pages.dev](https://boehnenelton2024.pages.dev)
- **GitHub**: [github.com/boehnenelton](https://github.com/boehnenelton)
- **License**: **PolyForm Noncommercial License 1.0.0** (`PolyForm-Noncommercial-1.0.0`)
