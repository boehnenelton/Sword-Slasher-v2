# Audit: Why the starting scene doesn't run in the JS engine (but does in React)

**Scope:** `src/` (React/TS) vs `Engines/JS/` (Vanilla JS). `Engines/PY/` and `Engines/Experimental/` ignored per instruction.
**Date:** 2026-12-15

## Verdict (root cause)

**The JS engine has no cutscene director at all.** The "starting scene" is not hard-coded in either engine. It is pure BEJSON data, and the React engine has the runtime to execute it. The JS engine loads the data and then never does anything with it.

### How the starting scene works in React

1. Boot sets `currentLevelSlug = 'shadow_cave'`.
2. `triggers.105a.bejson` row `trg_shadow_cave_awakening` is an `ON_MAP_LOAD` trigger for `shadow_cave`, guarded by flag `intro_cave_awakening_done == false` and `storyline == 0`. It runs `RUN_CUTSCENE -> cs_shadow_awakening`.
3. `GameViewport.tsx` calls `bejsonEngine.cutsceneVM.notifyLevelChanged(levelSlug)` on level entry. That evaluates the `ON_MAP_LOAD` triggers and starts the cutscene.
4. `CutsceneDirectorVM.tick()` runs every frame and executes the 55 opcodes of `cs_shadow_awakening` (`SET_PLAYER_POSE`, `EYELID_WIPE`, `AMBIENT_LIGHT`, `FLOOR_SIGIL`, `SCENE_OVERLAY`, `SHOW_ECHO`, `OPEN_DIALOG` x3, `SCREEN_FLASH/SHAKE`, `MOSAIC_PULSE`, `HDMA_WAVE`, `SHOW_BANNER`, `SET_FLAG`, `ADVANCE_STORYLINE`, ...).
5. `CutscenePpuRenderer` draws the eyelid, darkness mask, pentagram, echo and banner. Input is locked via `isInputLocked()` until the cutscene ends.

### What the JS engine does instead

| Step | React | JS (`Engines/JS/main.js`) |
|---|---|---|
| Fetch `cutscenes.105a.bejson` / `triggers.105a.bejson` | yes | **yes** (lines ~1437-1438), registered in `bejsonGaming` |
| Hydrate a cutscene VM from them (`loadFromDocuments`) | `bejsonEngine.ts` L166 | **never** |
| Evaluate `ON_MAP_LOAD` on level entry | `notifyLevelChanged` | **never** (`setDebugRoom` just swaps level and position) |
| Per-frame `cutsceneVM.tick()` | `GameViewport.tsx` L927 | **absent** |
| Input lock during cutscene | `isInputLocked()` | **absent** |
| PPU overlay rendering (eyelid, darkness, sigil, echo, banner) | `CutscenePpuRenderer` | **absent** |
| `RUN_CUTSCENE` world-state effect | wired to `queueCutscene` | `worldState` callback `onRunCutscene` **never bound** |

Evidence: `grep -i cutscene Engines/JS/main.js` matches only the two data-URL lines. `src/lib/lib_js/` contains no `lib_bejson_Gaming_cutscene_vm.js` or `..._cutscene_renderer.js`; they exist only as `.ts` under `src/lib/`. The JS engine drops you straight into `shadow_cave` at (256,256) with the player standing, input live, lighting at full brightness, and the flag `intro_cave_awakening_done` never set.

### Secondary effects of the same gap
- `ADVANCE_STORYLINE` / `SET_FLAG` never fire, so storyline stays 0 and everything gated on it is wrong downstream.
- Cutscene dialogs (`dlg_awakening_01_dark`, `_02_bed`, `_03_pentagram`) are never opened.
- Triggers on other levels (`ON_TOUCH` castle bridge, `ON_INTERACT` altar, debug chamber intro) are also dead in JS.

## Fix applied

Per AGENTS.md ("mirrors are generated, not hand-edited"), the JS mirrors are produced by transpiling the TS sources rather than rewriting them by hand:

1. Generate `src/lib/lib_js/lib_bejson_Gaming_cutscene_vm.js` and `lib_bejson_Gaming_cutscene_renderer.js` from the TS originals (type-strip only, ESM imports re-pointed to the existing `lib_js` mirrors).
2. In `Engines/JS/main.js`: hydrate the VM after the data loads, bind `worldState` callbacks (`onRunCutscene`, etc.), call `notifyLevelChanged` on every level entry including first boot, tick the VM each frame, gate input on `isInputLocked()`, bridge SFX/shake/flash/dialog/pose calls, and draw the PPU layers.

See the "Fix log" section below for what was actually changed and verified.

## Fix log

**Status: fixed and verified.**

| File | Change |
|---|---|
| `src/lib/lib_js/lib_bejson_Gaming_cutscene_vm.js` | **New.** Generated from `src/lib/lib_bejson_Gaming_cutscene_vm.ts` (type-strip only, `.js` import paths). |
| `src/lib/lib_js/lib_bejson_Gaming_cutscene_renderer.js` | **New.** Generated from the TS renderer the same way. |
| `Engines/JS/main.js` | Boot hydration, callbacks, per-frame tick, input lock, dialogs, rendering (details below). |
| `dev/change-log.md` | Entry added. Version fields not bumped. |

### What changed in `main.js`
- Hydrates `CutsceneDirectorVM` from the already-fetched `cutscenes` + `triggers` docs and binds the `worldState` callbacks (`onRunCutscene`, `onUnlockItem`, `onGrantRupees`, `onResetDebugTrials`, `onQuestUpdated`).
- `notifyLevelChanged()` on every `setDebugRoom()`; `cutsceneVM.tick()` every frame. The VM itself then evaluates `ON_MAP_LOAD` and `ON_TOUCH` triggers.
- Movement, sword, Y-item frozen while a cutscene or dialog is active. A / E / Space / tap advances the dialog, otherwise runs `ON_INTERACT` triggers.
- Added the schema-dialog overlay (typewriter text, choice buttons) and a SKIP button. The JS engine had no UI for `BejsonDialogEngine` at all.
- Added cutscene SFX names the opcodes use, camera override, cutscene actors, `SITTING_RITUAL` / `RISING` player poses, the animated floor pentagram, and the PPU overlay (eyelid, echo, banner, HDMA, mosaic, letterbox). HUD hides when React hides it.
- **Extra parity gap found and closed:** the JS engine had no dynamic darkness / candlelight veil, so the Shadow Cave and Ganon's Tower rendered fully lit. Ported from React's PASS 4.

### Verification (Playwright, real Chromium, `Engines/JS/index.html` served from repo root)
- t=0.6s: `cs_shadow_awakening` active, eyelid 0, darkness 0.98, pose `SITTING_RITUAL`, input locked.
- All 6 dialog beats appeared (Ganon's Voice x4, Ganon's Echo x2) and advanced with `E`.
- End state: cutscene finished, `intro_cave_awakening_done = true`, storyline 10, pose `STANDING`, eyelid 1, input unlocked, player moves with `D`.
- 0 page errors, 0 console errors, 0 failed or 4xx requests.
- Screenshots: `Images/JS_Engine/` (satisfies AGENTS.md Task 3).

### Not verified / caveats
- Only the starting scene was exercised. `ON_TOUCH` (castle bridge) and `ON_INTERACT` (altar, castle door) are wired through the same VM but not run in-browser.
- The eval context passes an empty `inventorySlugs`. No trigger, dialog, quest or cutscene data currently references inventory, so behavior matches React today. Wire it if inventory-gated conditions are added later.
- Cutscene SFX are simple synth tones in the JS client, not a port of React's `soundEngine` voices, so the audio won't sound identical.
- The generated JS mirrors must be regenerated whenever the TS VM/renderer change. A small `esbuild` one-liner does it.
- Version numbers were not bumped; that is your release call.
