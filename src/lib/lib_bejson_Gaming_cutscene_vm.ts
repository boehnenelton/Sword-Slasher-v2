/**
 * Library:         lib_bejson_Gaming_cutscene_vm.ts
 * Family:          Gaming
 * Module Purpose:  Cooperative Per-Frame Cutscene Bytecode VM, 3-Phase Conditional Trigger Dispatcher & A* Actor Director
 * Architecture:    SNES FF6/Chrono Trigger/SMRPG/ALttP hybrid — 100% BEJSON 105a Schema Driven, Zero Hardcoded Story Data
 * Version:         1.0.0
 * Release_Version: 300
 * Date:            2026-12-04
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com · boehnenelton2024.pages.dev · github.com/boehnenelton
 * Format_Creator:  Elton Boehnen
 * RELATIONAL_ID:   7b41c92a-3f55-4b78-9d21-105a00000104
 */

import { bejsonCore, BejsonDocument } from './lib_bejson_Gaming_core_adapter';
import {
  E_GAMING_CUTSCENE_NOT_FOUND,
  E_GAMING_TRIGGER_INVALID
} from './lib_bejson_Gaming_bejson_errors';
import { GridPathfinder, WorldWaypoint } from './lib_bejson_Gaming_pathfinding';
import {
  ConditionAST,
  ConditionEvalContext,
  StateEffectOp,
  WorldStateManager
} from './lib_bejson_Gaming_world_state';
import { BejsonDialogEngine } from './lib_bejson_Gaming_dialog_engine';
import { CutscenePpuRenderer } from './lib_bejson_Gaming_cutscene_renderer';

export type TriggerHookType = 'ON_MAP_LOAD' | 'ON_TOUCH' | 'ON_INTERACT' | 'ON_STATE_CHANGE';

export interface TriggerBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ConditionalTriggerDef {
  uuid: string;
  hookType: TriggerHookType;
  slug: string;
  levelSlug: string;
  priority: number;
  bounds: TriggerBounds | null;
  condition: ConditionAST | null;
  actionType: 'RUN_CUTSCENE' | 'OPEN_DIALOG' | 'MUTATE_STATE' | 'WARP_LEVEL' | 'TRIGGER_VFX' | 'CLEAR_VFX';
  targetSlug: string;
  onceFlagKey: string | null;
  cooldownFrames: number;
  enabled: boolean;
}

export interface CutsceneActorCastDef {
  actor_id: string;
  display_name: string;
  archetype: 'guard' | 'slime' | 'shadow' | 'herald';
  spawn_tile_x: number;
  spawn_tile_y: number;
  facing: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
  color_hex?: string;
  despawn_on_end?: boolean;
}

export interface CutsceneOpcode {
  op: string;
  [key: string]: any;
}

export interface CutsceneDef {
  uuid: string;
  mode: 'LOCKING_CINEMATIC' | 'AMBIENT_PARALLEL' | 'MAP_INTRO';
  slug: string;
  title: string;
  levelSlug: string;
  skippable: boolean;
  letterbox: boolean;
  actorCast: CutsceneActorCastDef[];
  opcodes: CutsceneOpcode[];
}

export interface CutsceneActorInstance {
  actorId: string;
  displayName: string;
  archetype: string;
  x: number;
  y: number;
  facing: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
  colorHex: string;
  despawnOnEnd: boolean;
  pathQueue: WorldWaypoint[];
  moveSpeedPx: number;
  emote: string | null;
  emoteTimer: number;
  isMoving: boolean;
  lastComputedPath: WorldWaypoint[];
}

export interface CutscenePPUState {
  fadeAlpha: number;
  fadeStartAlpha: number;
  fadeTargetAlpha: number;
  fadeColorHex: string;
  fadeFrame: number;
  fadeDuration: number;
  letterboxProgress: number; // 0..1
  irisActive: boolean;
  irisMode: 'OPEN' | 'CLOSE';
  irisProgress: number; // 0..1
  irisCenterX: number;
  irisCenterY: number;
  irisFrame: number;
  irisDuration: number;
  // SNES MOSAIC ($2106) block pixelation pulse (1..16)
  mosaicActive: boolean;
  mosaicBlockSize: number;
  mosaicMaxBlock: number;
  mosaicFrame: number;
  mosaicDuration: number;
  // SNES CGADSUB ($2131) Color Math atmospheric tint + drifting fog bands
  colorMathActive: boolean;
  colorMathColorHex: string;
  colorMathAlpha: number;
  colorMathStartAlpha: number;
  colorMathTargetAlpha: number;
  colorMathFrame: number;
  colorMathDuration: number;
  colorMathFogBands: boolean;
  // SNES HDMA scanline shimmer wave
  hdmaWaveActive: boolean;
  hdmaWaveAmplitude: number;
  hdmaWaveColorHex: string;
  hdmaWaveFrame: number;
  hdmaWaveDuration: number;
  // Curved Eyelid Awakening Wipe (0 = shut pitch black, 1 = fully open)
  eyelidOpen: number;
  eyelidStartOpen: number;
  eyelidTargetOpen: number;
  eyelidFrame: number;
  eyelidDuration: number;
  eyelidGlowEyes: boolean;
  // Dynamic World Ambient Darkness & Radial Point-Light Fade-In (0 = lit, 1 = pitch black)
  ambientDarkness: number;
  ambientStartDarkness: number;
  ambientTargetDarkness: number;
  ambientFrame: number;
  ambientDuration: number;
  ambientLitLights: number;
  ambientLightRadiusScale: number;
  // Full-Canvas Dream / Vision Overlay (e.g. BED_ILLUSION)
  sceneOverlayMode: 'NONE' | 'BED_ILLUSION';
  sceneOverlayAlpha: number;
  sceneOverlayStartAlpha: number;
  sceneOverlayTargetAlpha: number;
  sceneOverlayGlitch: number;
  sceneOverlayStartGlitch: number;
  sceneOverlayTargetGlitch: number;
  sceneOverlayFrame: number;
  sceneOverlayDuration: number;
  // World-Space Floor Ritual Sigil (e.g. PENTAGRAM)
  floorSigilStyle: 'NONE' | 'PENTAGRAM';
  floorSigilX: number;
  floorSigilY: number;
  floorSigilRadius: number;
  floorSigilGlow: number;
  floorSigilStartGlow: number;
  floorSigilTargetGlow: number;
  floorSigilFrame: number;
  floorSigilDuration: number;
  floorSigilLitCandles: number;
  floorSigilColorHex: string;
  // Spectral Voice Echo Presence (hovering crimson eyes / dark mist)
  echoAlpha: number;
  echoStartAlpha: number;
  echoTargetAlpha: number;
  echoColorHex: string;
  echoFrame: number;
  echoDuration: number;
  // Scripted Player Posture Override
  playerPose: 'STANDING' | 'SITTING_RITUAL' | 'RISING' | 'SLEEPING';
  banner: {
    title: string;
    subtitle: string;
    timer: number;
    maxTimer: number;
  } | null;
}

export interface CutsceneCameraOverride {
  active: boolean;
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  frame: number;
  duration: number;
  returningToPlayer: boolean;
}

export interface CutsceneRuntimeBridge {
  getLevelSlug: () => string;
  getPlayerPos: () => { x: number; y: number };
  setPlayerPos: (x: number, y: number) => void;
  getPlayerFacing: () => 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
  setPlayerFacing: (dir: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT') => void;
  getTileSizePx: () => number;
  isTileWalkable: (col: number, row: number) => boolean;
  getEvalContext: () => ConditionEvalContext;
  playSfx: (sfxName: string) => void;
  triggerShake: (intensity: number, durationSec: number) => void;
  triggerFlash: (colorHex: string, alpha: number, durationSec: number) => void;
  unlockItem?: (itemSlug: string) => void;
  warpLevel?: (levelSlug: string, spawnX: number, spawnY: number) => void;
  triggerVfx?: (vfxSlug: string, durationSec?: number) => void;
  clearVfx?: () => void;
}

export class CutsceneDirectorVM {
  private cutscenes: Map<string, CutsceneDef> = new Map();
  private triggers: ConditionalTriggerDef[] = [];
  private triggerCooldowns: Map<string, number> = new Map();

  // Active VM Execution State
  private activeCutscene: CutsceneDef | null = null;
  private pc: number = 0;
  private labels: Map<string, number> = new Map();
  private waitFrames: number = 0;
  private waitingMode:
    | 'NONE'
    | 'DIALOG'
    | 'ACTORS'
    | 'CAMERA'
    | 'FADE'
    | 'IRIS'
    | 'BANNER'
    | 'MOSAIC'
    | 'COLOR_MATH'
    | 'HDMA_WAVE'
    | 'EYELID'
    | 'AMBIENT_LIGHT'
    | 'SCENE_OVERLAY'
    | 'FLOOR_SIGIL'
    | 'ECHO' = 'NONE';
  private waitingActorId: string | null = null;
  private elapsedCutsceneFrames: number = 0;
  private playbackSpeed: 1 | 2 | 4 = 1;
  private queuedCutsceneSlug: string | null = null;
  private readonly ppuRenderer: CutscenePpuRenderer = new CutscenePpuRenderer();

  // Dynamic Cutscene Actor Packets & Player Path Queue
  private cutsceneActors: Map<string, CutsceneActorInstance> = new Map();
  private playerPathQueue: WorldWaypoint[] = [];
  private playerPathSpeed: number = 2.0;

  // Camera Override & SNES PPU State
  public camera: CutsceneCameraOverride = {
    active: false,
    x: 0,
    y: 0,
    startX: 0,
    startY: 0,
    targetX: 0,
    targetY: 0,
    frame: 0,
    duration: 0,
    returningToPlayer: false
  };

  public ppu: CutscenePPUState = {
    fadeAlpha: 0,
    fadeStartAlpha: 0,
    fadeTargetAlpha: 0,
    fadeColorHex: '#000000',
    fadeFrame: 0,
    fadeDuration: 0,
    letterboxProgress: 0,
    irisActive: false,
    irisMode: 'OPEN',
    irisProgress: 1,
    irisCenterX: 0,
    irisCenterY: 0,
    irisFrame: 0,
    irisDuration: 0,
    mosaicActive: false,
    mosaicBlockSize: 1,
    mosaicMaxBlock: 12,
    mosaicFrame: 0,
    mosaicDuration: 0,
    colorMathActive: false,
    colorMathColorHex: '#DE2626',
    colorMathAlpha: 0,
    colorMathStartAlpha: 0,
    colorMathTargetAlpha: 0,
    colorMathFrame: 0,
    colorMathDuration: 0,
    colorMathFogBands: false,
    hdmaWaveActive: false,
    hdmaWaveAmplitude: 4,
    hdmaWaveColorHex: '#38bdf8',
    hdmaWaveFrame: 0,
    hdmaWaveDuration: 0,
    eyelidOpen: 1,
    eyelidStartOpen: 1,
    eyelidTargetOpen: 1,
    eyelidFrame: 0,
    eyelidDuration: 0,
    eyelidGlowEyes: false,
    ambientDarkness: 0,
    ambientStartDarkness: 0,
    ambientTargetDarkness: 0,
    ambientFrame: 0,
    ambientDuration: 0,
    ambientLitLights: 9,
    ambientLightRadiusScale: 1,
    sceneOverlayMode: 'NONE',
    sceneOverlayAlpha: 0,
    sceneOverlayStartAlpha: 0,
    sceneOverlayTargetAlpha: 0,
    sceneOverlayGlitch: 0,
    sceneOverlayStartGlitch: 0,
    sceneOverlayTargetGlitch: 0,
    sceneOverlayFrame: 0,
    sceneOverlayDuration: 0,
    floorSigilStyle: 'NONE',
    floorSigilX: 256,
    floorSigilY: 256,
    floorSigilRadius: 52,
    floorSigilGlow: 0,
    floorSigilStartGlow: 0,
    floorSigilTargetGlow: 0,
    floorSigilFrame: 0,
    floorSigilDuration: 0,
    floorSigilLitCandles: 0,
    floorSigilColorHex: '#DE2626',
    echoAlpha: 0,
    echoStartAlpha: 0,
    echoTargetAlpha: 0,
    echoColorHex: '#DE2626',
    echoFrame: 0,
    echoDuration: 0,
    playerPose: 'STANDING',
    banner: null
  };

  private lastMapLoadLevel: string | null = null;

  public queueCutscene(slug: string): void {
    this.queuedCutsceneSlug = slug;
  }

  public getPlaybackSpeed(): 1 | 2 | 4 {
    return this.playbackSpeed;
  }

  public cyclePlaybackSpeed(): 1 | 2 | 4 {
    this.playbackSpeed = this.playbackSpeed === 1 ? 2 : this.playbackSpeed === 2 ? 4 : 1;
    return this.playbackSpeed;
  }

  public getDebugTelemetry(): {
    slug: string;
    title: string;
    pc: number;
    totalOps: number;
    activeOp: string;
    elapsedFrames: number;
    waitingMode: string;
    speed: 1 | 2 | 4;
    actorCount: number;
  } | null {
    if (!this.activeCutscene) return null;
    const opIdx = Math.max(0, Math.min(this.activeCutscene.opcodes.length - 1, this.pc - 1));
    return {
      slug: this.activeCutscene.slug,
      title: this.activeCutscene.title,
      pc: this.pc,
      totalOps: this.activeCutscene.opcodes.length,
      activeOp: this.activeCutscene.opcodes[opIdx]?.op || 'IDLE',
      elapsedFrames: this.elapsedCutsceneFrames,
      waitingMode: this.waitingMode,
      speed: this.playbackSpeed,
      actorCount: this.cutsceneActors.size
    };
  }

  /**
   * Load cutscenes and triggers BEJSON 105a documents using O(1) Field Map Cache.
   */
  public loadFromDocuments(cutscenesDoc?: BejsonDocument, triggersDoc?: BejsonDocument): void {
    this.cutscenes.clear();
    this.triggers = [];
    this.triggerCooldowns.clear();

    if (cutscenesDoc && cutscenesDoc.Values) {
      for (const row of cutscenesDoc.Values) {
        const slug = String(bejsonCore.getFieldValue('cutscenes', row, 'cs_slug_code') || '').trim();
        if (!slug) continue;

        let cast: CutsceneActorCastDef[] = [];
        try {
          const rawCast = bejsonCore.getFieldValue('cutscenes', row, 'cs_actor_cast_json');
          cast = rawCast ? JSON.parse(String(rawCast)) : [];
        } catch (err) {
          console.warn(`[CutsceneVM] Invalid cs_actor_cast_json for cutscene "${slug}":`, err);
        }

        let opcodes: CutsceneOpcode[] = [];
        try {
          const rawOps = bejsonCore.getFieldValue('cutscenes', row, 'cs_script_opcodes_json');
          opcodes = rawOps ? JSON.parse(String(rawOps)) : [];
        } catch (err) {
          console.warn(`[CutsceneVM] Invalid cs_script_opcodes_json for cutscene "${slug}":`, err);
        }

        this.cutscenes.set(slug, {
          uuid: String(bejsonCore.getFieldValue('cutscenes', row, 'cs_uuid') || ''),
          mode: String(bejsonCore.getFieldValue('cutscenes', row, 'cs_mode_type') || 'LOCKING_CINEMATIC') as CutsceneDef['mode'],
          slug,
          title: String(bejsonCore.getFieldValue('cutscenes', row, 'cs_display_title') || slug),
          levelSlug: String(bejsonCore.getFieldValue('cutscenes', row, 'cs_lvl_slug_code') || ''),
          skippable: Boolean(bejsonCore.getFieldValue('cutscenes', row, 'cs_skippable_flag')),
          letterbox: Boolean(bejsonCore.getFieldValue('cutscenes', row, 'cs_letterbox_flag')),
          actorCast: cast,
          opcodes
        });
      }
    }

    if (triggersDoc && triggersDoc.Values) {
      for (const row of triggersDoc.Values) {
        const slug = String(bejsonCore.getFieldValue('triggers', row, 'trg_slug_code') || '').trim();
        if (!slug) continue;

        let bounds: TriggerBounds | null = null;
        try {
          const rawB = bejsonCore.getFieldValue('triggers', row, 'trg_bounds_json');
          bounds = rawB ? JSON.parse(String(rawB)) : null;
        } catch (err) {
          console.warn(`[CutsceneVM] Invalid trg_bounds_json for trigger "${slug}":`, err);
        }

        let condition: ConditionAST | null = null;
        try {
          const rawC = bejsonCore.getFieldValue('triggers', row, 'trg_condition_json');
          condition = rawC ? JSON.parse(String(rawC)) : null;
        } catch (err) {
          console.warn(`[CutsceneVM] Invalid trg_condition_json for trigger "${slug}":`, err);
        }

        const rawOnce = bejsonCore.getFieldValue('triggers', row, 'trg_once_flag_key');

        this.triggers.push({
          uuid: String(bejsonCore.getFieldValue('triggers', row, 'trg_uuid') || ''),
          hookType: String(bejsonCore.getFieldValue('triggers', row, 'trg_hook_type') || 'ON_TOUCH') as TriggerHookType,
          slug,
          levelSlug: String(bejsonCore.getFieldValue('triggers', row, 'trg_lvl_slug_code') || ''),
          priority: Number(bejsonCore.getFieldValue('triggers', row, 'trg_priority_int') || 0),
          bounds,
          condition,
          actionType: String(bejsonCore.getFieldValue('triggers', row, 'trg_action_type') || 'RUN_CUTSCENE') as ConditionalTriggerDef['actionType'],
          targetSlug: String(bejsonCore.getFieldValue('triggers', row, 'trg_target_slug_code') || ''),
          onceFlagKey: rawOnce ? String(rawOnce).trim() : null,
          cooldownFrames: Number(bejsonCore.getFieldValue('triggers', row, 'trg_cooldown_frames') || 0),
          enabled: Boolean(bejsonCore.getFieldValue('triggers', row, 'trg_is_enabled_flag'))
        });
      }
      // Sort descending by priority so high-priority story triggers evaluate first
      this.triggers.sort((a, b) => b.priority - a.priority);
    }
  }

  public isInputLocked(): boolean {
    return this.activeCutscene !== null && this.activeCutscene.mode !== 'AMBIENT_PARALLEL';
  }

  public isCutsceneActive(): boolean {
    return this.activeCutscene !== null;
  }

  public getActiveCutsceneInfo(): { slug: string; title: string; skippable: boolean } | null {
    if (!this.activeCutscene) return null;
    return {
      slug: this.activeCutscene.slug,
      title: this.activeCutscene.title,
      skippable: this.activeCutscene.skippable
    };
  }

  public getCutsceneActors(): CutsceneActorInstance[] {
    return Array.from(this.cutsceneActors.values());
  }

  public getTriggersForLevel(levelSlug: string): ConditionalTriggerDef[] {
    return this.triggers.filter(t => t.enabled && t.levelSlug === levelSlug);
  }

  public notifyLevelChanged(levelSlug: string): void {
    if (this.lastMapLoadLevel !== levelSlug) {
      this.lastMapLoadLevel = null;
    }
  }

  public resetSession(): void {
    this.activeCutscene = null;
    this.pc = 0;
    this.waitFrames = 0;
    this.waitingMode = 'NONE';
    this.waitingActorId = null;
    this.cutsceneActors.clear();
    this.playerPathQueue = [];
    this.camera.active = false;
    this.ppu.fadeAlpha = 0;
    this.ppu.fadeDuration = 0;
    this.ppu.letterboxProgress = 0;
    this.ppu.irisActive = false;
    this.ppu.mosaicActive = false;
    this.ppu.mosaicBlockSize = 1;
    this.ppu.colorMathActive = false;
    this.ppu.colorMathAlpha = 0;
    this.ppu.hdmaWaveActive = false;
    this.ppu.eyelidOpen = 1;
    this.ppu.eyelidDuration = 0;
    this.ppu.eyelidGlowEyes = false;
    this.ppu.ambientDarkness = 0;
    this.ppu.ambientDuration = 0;
    this.ppu.ambientLitLights = 9;
    this.ppu.ambientLightRadiusScale = 1;
    this.ppu.sceneOverlayMode = 'NONE';
    this.ppu.sceneOverlayAlpha = 0;
    this.ppu.sceneOverlayGlitch = 0;
    this.ppu.sceneOverlayDuration = 0;
    this.ppu.floorSigilStyle = 'NONE';
    this.ppu.floorSigilGlow = 0;
    this.ppu.floorSigilDuration = 0;
    this.ppu.floorSigilLitCandles = 0;
    this.ppu.echoAlpha = 0;
    this.ppu.echoDuration = 0;
    this.ppu.playerPose = 'STANDING';
    this.ppu.banner = null;
    this.queuedCutsceneSlug = null;
    this.elapsedCutsceneFrames = 0;
    this.playbackSpeed = 1;
    this.triggerCooldowns.clear();
    this.lastMapLoadLevel = null;
  }

  // ---- 3-Phase Trigger Evaluation (Startup / Touch / Interact) ----

  public evaluateMapLoadTriggers(
    worldState: WorldStateManager,
    dialogEngine: BejsonDialogEngine,
    bridge: CutsceneRuntimeBridge
  ): boolean {
    const levelSlug = bridge.getLevelSlug();
    if (this.lastMapLoadLevel === levelSlug) return false;
    this.lastMapLoadLevel = levelSlug;

    if (this.activeCutscene || dialogEngine.isOpen()) return false;
    const ctx = bridge.getEvalContext();
    worldState.reconcileQuests(ctx);

    for (const trg of this.triggers) {
      if (!trg.enabled || trg.hookType !== 'ON_MAP_LOAD' || trg.levelSlug !== levelSlug) continue;
      if (!this.canFireTrigger(trg, worldState, ctx)) continue;
      this.fireTrigger(trg, worldState, dialogEngine, bridge);
      return true;
    }
    return false;
  }

  public evaluateTouchTriggers(
    worldState: WorldStateManager,
    dialogEngine: BejsonDialogEngine,
    bridge: CutsceneRuntimeBridge
  ): boolean {
    if (this.activeCutscene || dialogEngine.isOpen()) return false;
    const levelSlug = bridge.getLevelSlug();
    const { x: px, y: py } = bridge.getPlayerPos();
    const ctx = bridge.getEvalContext();

    for (const trg of this.triggers) {
      if (!trg.enabled || trg.hookType !== 'ON_TOUCH' || trg.levelSlug !== levelSlug) continue;
      if (!trg.bounds) continue;
      if (!this.pointInBounds(px, py, trg.bounds)) continue;
      if (!this.canFireTrigger(trg, worldState, ctx)) continue;
      this.fireTrigger(trg, worldState, dialogEngine, bridge);
      return true;
    }
    return false;
  }

  public evaluateInteractTriggers(
    worldState: WorldStateManager,
    dialogEngine: BejsonDialogEngine,
    bridge: CutsceneRuntimeBridge
  ): boolean {
    if (this.activeCutscene || dialogEngine.isOpen()) return false;
    const levelSlug = bridge.getLevelSlug();
    const { x: px, y: py } = bridge.getPlayerPos();
    const facing = bridge.getPlayerFacing();
    const ctx = bridge.getEvalContext();

    // Probe point 14px in front of player + player center
    const probeX = px + (facing === 'RIGHT' ? 14 : facing === 'LEFT' ? -14 : 0);
    const probeY = py + (facing === 'DOWN' ? 14 : facing === 'UP' ? -14 : 0);

    for (const trg of this.triggers) {
      if (!trg.enabled || trg.hookType !== 'ON_INTERACT' || trg.levelSlug !== levelSlug) continue;
      if (!trg.bounds) continue;
      if (!this.pointInBounds(px, py, trg.bounds) && !this.pointInBounds(probeX, probeY, trg.bounds)) continue;
      if (!this.canFireTrigger(trg, worldState, ctx)) continue;
      this.fireTrigger(trg, worldState, dialogEngine, bridge);
      return true;
    }
    return false;
  }

  /**
   * Returns an active nearby ON_INTERACT trigger so the viewport can draw an unobtrusive [A/E] prompt.
   */
  public getNearbyInteractTrigger(
    worldState: WorldStateManager,
    bridge: CutsceneRuntimeBridge
  ): ConditionalTriggerDef | null {
    if (this.activeCutscene) return null;
    const levelSlug = bridge.getLevelSlug();
    const { x: px, y: py } = bridge.getPlayerPos();
    const facing = bridge.getPlayerFacing();
    const ctx = bridge.getEvalContext();
    const probeX = px + (facing === 'RIGHT' ? 14 : facing === 'LEFT' ? -14 : 0);
    const probeY = py + (facing === 'DOWN' ? 14 : facing === 'UP' ? -14 : 0);

    for (const trg of this.triggers) {
      if (!trg.enabled || trg.hookType !== 'ON_INTERACT' || trg.levelSlug !== levelSlug) continue;
      if (!trg.bounds) continue;
      if (!this.pointInBounds(px, py, trg.bounds) && !this.pointInBounds(probeX, probeY, trg.bounds)) continue;
      if (!this.canFireTrigger(trg, worldState, ctx)) continue;
      return trg;
    }
    return null;
  }

  private pointInBounds(x: number, y: number, b: TriggerBounds): boolean {
    return x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height;
  }

  private canFireTrigger(
    trg: ConditionalTriggerDef,
    worldState: WorldStateManager,
    ctx: ConditionEvalContext
  ): boolean {
    const cd = this.triggerCooldowns.get(trg.slug) || 0;
    if (cd > 0) return false;
    if (trg.onceFlagKey && worldState.getFlag(trg.onceFlagKey)) return false;
    return worldState.evaluateCondition(trg.condition, ctx);
  }

  private fireTrigger(
    trg: ConditionalTriggerDef,
    worldState: WorldStateManager,
    dialogEngine: BejsonDialogEngine,
    bridge: CutsceneRuntimeBridge
  ): void {
    if (trg.cooldownFrames > 0) {
      this.triggerCooldowns.set(trg.slug, trg.cooldownFrames);
    }

    const ctx = bridge.getEvalContext();
    if (trg.actionType === 'RUN_CUTSCENE') {
      const ok = this.startCutscene(trg.targetSlug, bridge);
      if (ok && trg.onceFlagKey) {
        // Also ensure flag is marked when cutscene finishes or skips; pre-mark only if cutscene itself doesn't set it
      }
    } else if (trg.actionType === 'OPEN_DIALOG') {
      if (trg.onceFlagKey) worldState.setFlag(trg.onceFlagKey, true);
      dialogEngine.openDialog(trg.targetSlug, worldState, ctx);
    } else if (trg.actionType === 'TRIGGER_VFX') {
      if (trg.onceFlagKey) worldState.setFlag(trg.onceFlagKey, true);
      bridge.triggerVfx?.(trg.targetSlug);
    } else if (trg.actionType === 'CLEAR_VFX') {
      if (trg.onceFlagKey) worldState.setFlag(trg.onceFlagKey, true);
      bridge.clearVfx?.();
    } else {
      console.warn(`[${E_GAMING_TRIGGER_INVALID}] Unsupported trigger action '${trg.actionType}'`);
    }
  }

  // ---- Cutscene Lifecycle ----

  public startCutscene(slug: string, bridge: CutsceneRuntimeBridge): boolean {
    const def = this.cutscenes.get(slug);
    if (!def) {
      console.warn(`[${E_GAMING_CUTSCENE_NOT_FOUND}] Cutscene '${slug}' not found`);
      return false;
    }

    this.activeCutscene = def;
    this.pc = 0;
    this.waitFrames = 0;
    this.waitingMode = 'NONE';
    this.waitingActorId = null;
    this.playerPathQueue = [];
    this.cutsceneActors.clear();
    this.labels.clear();

    // Index LABEL opcodes for O(1) BRANCH_IF / JUMP
    def.opcodes.forEach((op, idx) => {
      if (op.op === 'LABEL' && op.name) {
        this.labels.set(String(op.name), idx);
      }
    });

    // Spawn dynamic cutscene actor packets (SMRPG style)
    const tilePx = bridge.getTileSizePx();
    for (const cast of def.actorCast) {
      this.cutsceneActors.set(cast.actor_id, {
        actorId: cast.actor_id,
        displayName: cast.display_name,
        archetype: cast.archetype,
        x: cast.spawn_tile_x * tilePx + tilePx / 2,
        y: cast.spawn_tile_y * tilePx + tilePx / 2,
        facing: cast.facing || 'DOWN',
        colorHex: cast.color_hex || '#2563eb',
        despawnOnEnd: cast.despawn_on_end !== false,
        pathQueue: [],
        moveSpeedPx: 1.6,
        emote: null,
        emoteTimer: 0,
        isMoving: false,
        lastComputedPath: []
      });
    }

    return true;
  }

  /**
   * Safely skips an active skippable cutscene by executing only pure state-mutation opcodes
   * (SET_FLAG, CLEAR_FLAG, SET_STORYLINE, ADVANCE_STORYLINE, SET_ROOM_BIT, START_QUEST, COMPLETE_QUEST)
   * so quests and triggers can NEVER softlock.
   */
  public skipActiveCutscene(
    worldState: WorldStateManager,
    dialogEngine: BejsonDialogEngine,
    bridge: CutsceneRuntimeBridge
  ): void {
    if (!this.activeCutscene || !this.activeCutscene.skippable) return;
    const ctx = bridge.getEvalContext();
    const stateOps = new Set([
      'SET_FLAG',
      'CLEAR_FLAG',
      'SET_STORYLINE',
      'ADVANCE_STORYLINE',
      'SET_ROOM_BIT',
      'CLEAR_ROOM_BIT',
      'START_QUEST',
      'COMPLETE_QUEST'
    ]);

    for (let i = this.pc; i < this.activeCutscene.opcodes.length; i++) {
      const op = this.activeCutscene.opcodes[i];
      if (stateOps.has(op.op)) {
        worldState.applyEffect(op as StateEffectOp, ctx);
      }
    }

    dialogEngine.close();
    this.finishCutscene(worldState, ctx);
  }

  private finishCutscene(worldState: WorldStateManager, ctx: ConditionEvalContext): void {
    for (const [id, act] of this.cutsceneActors.entries()) {
      if (act.despawnOnEnd) {
        this.cutsceneActors.delete(id);
      }
    }
    this.activeCutscene = null;
    this.pc = 0;
    this.waitFrames = 0;
    this.waitingMode = 'NONE';
    this.waitingActorId = null;
    this.elapsedCutsceneFrames = 0;
    this.playbackSpeed = 1;
    this.playerPathQueue = [];
    this.camera.active = false;
    this.ppu.fadeAlpha = 0;
    this.ppu.fadeDuration = 0;
    this.ppu.irisActive = false;
    this.ppu.mosaicActive = false;
    this.ppu.mosaicBlockSize = 1;
    this.ppu.colorMathActive = false;
    this.ppu.colorMathAlpha = 0;
    this.ppu.hdmaWaveActive = false;
    this.ppu.eyelidOpen = 1;
    this.ppu.eyelidDuration = 0;
    this.ppu.eyelidGlowEyes = false;
    this.ppu.ambientDarkness = 0;
    this.ppu.ambientDuration = 0;
    this.ppu.ambientLitLights = 9;
    this.ppu.ambientLightRadiusScale = 1;
    this.ppu.sceneOverlayMode = 'NONE';
    this.ppu.sceneOverlayAlpha = 0;
    this.ppu.sceneOverlayGlitch = 0;
    this.ppu.sceneOverlayDuration = 0;
    this.ppu.floorSigilStyle = 'NONE';
    this.ppu.floorSigilDuration = 0;
    this.ppu.echoAlpha = 0;
    this.ppu.echoDuration = 0;
    this.ppu.playerPose = 'STANDING';
    worldState.reconcileQuests(ctx);
  }

  // ---- Per-Frame Cooperative Tick ----

  public tick(
    worldState: WorldStateManager,
    dialogEngine: BejsonDialogEngine,
    bridge: CutsceneRuntimeBridge
  ): void {
    // Launch any cutscene queued by a branching dialog choice once dialog closes
    if (!this.activeCutscene && this.queuedCutsceneSlug && !dialogEngine.isOpen()) {
      const nextSlug = this.queuedCutsceneSlug;
      this.queuedCutsceneSlug = null;
      this.elapsedCutsceneFrames = 0;
      this.startCutscene(nextSlug, bridge);
    }

    const steps = this.activeCutscene && this.waitingMode !== 'DIALOG' ? this.playbackSpeed : 1;
    for (let s = 0; s < steps; s++) {
      this.tickSingleFrame(worldState, dialogEngine, bridge);
      if (!this.activeCutscene || this.waitingMode === 'DIALOG') break;
    }
  }

  private tickSingleFrame(
    worldState: WorldStateManager,
    dialogEngine: BejsonDialogEngine,
    bridge: CutsceneRuntimeBridge
  ): void {
    // 1. Decay trigger cooldowns
    for (const [slug, cd] of this.triggerCooldowns.entries()) {
      if (cd > 1) this.triggerCooldowns.set(slug, cd - 1);
      else this.triggerCooldowns.delete(slug);
    }

    // 2. Step SNES PPU visual effects (fade, iris, mosaic, color math, hdma wave, letterbox, banner)
    this.stepPPU(bridge);

    // 3. Step dynamic cutscene actors & player scripted path queues
    this.stepActorQueues(bridge);

    // 4. Step camera pan/return interpolation
    this.stepCamera(bridge);

    // 5. Evaluate startup & touch triggers if idle
    if (!this.activeCutscene) {
      this.evaluateMapLoadTriggers(worldState, dialogEngine, bridge);
      if (!this.activeCutscene) {
        this.evaluateTouchTriggers(worldState, dialogEngine, bridge);
      }
      return;
    }

    this.elapsedCutsceneFrames++;

    // 6. Cooperative Bytecode VM step
    if (this.waitFrames > 0) {
      this.waitFrames--;
      return;
    }

    if (this.waitingMode !== 'NONE') {
      if (!this.checkWaitSatisfied(dialogEngine)) return;
      this.waitingMode = 'NONE';
      this.waitingActorId = null;
    }

    let opGuard = 0;
    const ctx = bridge.getEvalContext();
    while (this.activeCutscene && this.pc < this.activeCutscene.opcodes.length && opGuard < 32) {
      opGuard++;
      const cmd = this.activeCutscene.opcodes[this.pc];
      this.pc++;
      const yielded = this.dispatchOpcode(cmd, worldState, dialogEngine, bridge, ctx);
      if (yielded) return;
    }

    if (this.activeCutscene && this.pc >= this.activeCutscene.opcodes.length) {
      this.finishCutscene(worldState, ctx);
    }
  }

  private checkWaitSatisfied(dialogEngine: BejsonDialogEngine): boolean {
    switch (this.waitingMode) {
      case 'DIALOG':
        return !dialogEngine.isOpen();
      case 'ACTORS':
        if (this.waitingActorId === 'player') {
          return this.playerPathQueue.length === 0;
        }
        if (this.waitingActorId) {
          const act = this.cutsceneActors.get(this.waitingActorId);
          return !act || act.pathQueue.length === 0;
        }
        if (this.playerPathQueue.length > 0) return false;
        for (const act of this.cutsceneActors.values()) {
          if (act.pathQueue.length > 0) return false;
        }
        return true;
      case 'CAMERA':
        return !this.camera.active || this.camera.frame >= this.camera.duration;
      case 'FADE':
        return this.ppu.fadeDuration === 0 || this.ppu.fadeFrame >= this.ppu.fadeDuration;
      case 'IRIS':
        return !this.ppu.irisActive || this.ppu.irisFrame >= this.ppu.irisDuration;
      case 'MOSAIC':
        return !this.ppu.mosaicActive || this.ppu.mosaicFrame >= this.ppu.mosaicDuration;
      case 'COLOR_MATH':
        return this.ppu.colorMathDuration === 0 || this.ppu.colorMathFrame >= this.ppu.colorMathDuration;
      case 'HDMA_WAVE':
        return !this.ppu.hdmaWaveActive || this.ppu.hdmaWaveFrame >= this.ppu.hdmaWaveDuration;
      case 'EYELID':
        return this.ppu.eyelidDuration === 0 || this.ppu.eyelidFrame >= this.ppu.eyelidDuration;
      case 'AMBIENT_LIGHT':
        return this.ppu.ambientDuration === 0 || this.ppu.ambientFrame >= this.ppu.ambientDuration;
      case 'SCENE_OVERLAY':
        return this.ppu.sceneOverlayDuration === 0 || this.ppu.sceneOverlayFrame >= this.ppu.sceneOverlayDuration;
      case 'FLOOR_SIGIL':
        return this.ppu.floorSigilDuration === 0 || this.ppu.floorSigilFrame >= this.ppu.floorSigilDuration;
      case 'ECHO':
        return this.ppu.echoDuration === 0 || this.ppu.echoFrame >= this.ppu.echoDuration;
      case 'BANNER':
        return this.ppu.banner === null;
      default:
        return true;
    }
  }

  private dispatchOpcode(
    cmd: CutsceneOpcode,
    worldState: WorldStateManager,
    dialogEngine: BejsonDialogEngine,
    bridge: CutsceneRuntimeBridge,
    ctx: ConditionEvalContext
  ): boolean {
    switch (cmd.op) {
      case 'LABEL':
        return false;

      case 'JUMP': {
        const target = this.labels.get(String(cmd.target_label));
        if (target !== undefined) this.pc = target;
        return false;
      }

      case 'BRANCH_IF': {
        if (worldState.evaluateCondition(cmd.condition as ConditionAST, ctx)) {
          const target = this.labels.get(String(cmd.target_label));
          if (target !== undefined) this.pc = target;
        }
        return false;
      }

      case 'WAIT_FRAMES':
        this.waitFrames = Math.max(1, Number(cmd.frames) || 1);
        return true;

      case 'WAIT_ALL_ACTORS':
        this.waitingMode = 'ACTORS';
        this.waitingActorId = null;
        return true;

      case 'SET_FLAG':
      case 'CLEAR_FLAG':
      case 'SET_STORYLINE':
      case 'ADVANCE_STORYLINE':
      case 'SET_ROOM_BIT':
      case 'CLEAR_ROOM_BIT':
      case 'SET_VAR':
      case 'GRANT_RUPEES':
      case 'START_QUEST':
      case 'COMPLETE_QUEST':
        worldState.applyEffect(cmd as StateEffectOp, ctx);
        return false;

      case 'OPEN_DIALOG': {
        const opened = dialogEngine.openDialog(String(cmd.dialog_slug || ''), worldState, ctx);
        if (opened && cmd.wait !== false) {
          this.waitingMode = 'DIALOG';
          return true;
        }
        return false;
      }

      case 'FACE_ACTOR': {
        const dir = (cmd.facing || 'DOWN') as 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
        if (cmd.actor_id === 'player') {
          bridge.setPlayerFacing(dir);
        } else {
          const act = this.cutsceneActors.get(String(cmd.actor_id));
          if (act) act.facing = dir;
        }
        return false;
      }

      case 'EMOTE_ACTOR': {
        const act = this.cutsceneActors.get(String(cmd.actor_id));
        if (act) {
          act.emote = String(cmd.emote || '!');
          act.emoteTimer = Number(cmd.frames) || 30;
        }
        return false;
      }

      case 'PATHFIND_MOVE_ACTOR': {
        const tilePx = bridge.getTileSizePx();
        const actorId = String(cmd.actor_id || 'player');
        const speed = Number(cmd.speed_px) || 1.8;
        const allowDiag = Boolean(cmd.allow_diagonal);
        const targetCol = Number(cmd.target_tile_x);
        const targetRow = Number(cmd.target_tile_y);

        let startX = 0;
        let startY = 0;
        if (actorId === 'player') {
          const pos = bridge.getPlayerPos();
          startX = pos.x;
          startY = pos.y;
        } else {
          const act = this.cutsceneActors.get(actorId);
          if (!act) return false;
          startX = act.x;
          startY = act.y;
        }

        const startCol = Math.floor(startX / tilePx);
        const startRow = Math.floor(startY / tilePx);
        const res = GridPathfinder.findPath(
          startCol,
          startRow,
          targetCol,
          targetRow,
          bridge.isTileWalkable,
          { allowDiagonal: allowDiag, tileSizePx: tilePx, simplifyCollinear: true }
        );

        const queue = res.waypoints.slice(1); // Skip starting tile center
        if (actorId === 'player') {
          this.playerPathQueue = queue;
          this.playerPathSpeed = speed;
        } else {
          const act = this.cutsceneActors.get(actorId)!;
          act.pathQueue = queue;
          act.moveSpeedPx = speed;
          act.lastComputedPath = res.waypoints;
        }

        if (cmd.wait !== false && queue.length > 0) {
          this.waitingMode = 'ACTORS';
          this.waitingActorId = actorId;
          return true;
        }
        return false;
      }

      case 'MOVE_ACTOR_STEPS': {
        const actorId = String(cmd.actor_id || 'player');
        const speed = Number(cmd.speed_px) || 1.8;
        const tilePx = bridge.getTileSizePx();
        const wps: WorldWaypoint[] = (cmd.waypoints || []).map((w: any) => ({
          x: Number(w.x),
          y: Number(w.y),
          col: Math.floor(Number(w.x) / tilePx),
          row: Math.floor(Number(w.y) / tilePx)
        }));
        if (actorId === 'player') {
          this.playerPathQueue = wps;
          this.playerPathSpeed = speed;
        } else {
          const act = this.cutsceneActors.get(actorId);
          if (act) {
            act.pathQueue = wps;
            act.moveSpeedPx = speed;
          }
        }
        if (cmd.wait !== false && wps.length > 0) {
          this.waitingMode = 'ACTORS';
          this.waitingActorId = actorId;
          return true;
        }
        return false;
      }

      case 'CAMERA_PAN_TO': {
        const p = bridge.getPlayerPos();
        const startX = this.camera.active ? this.camera.x : p.x;
        const startY = this.camera.active ? this.camera.y : p.y;
        this.camera = {
          active: true,
          x: startX,
          y: startY,
          startX,
          startY,
          targetX: Number(cmd.x),
          targetY: Number(cmd.y),
          frame: 0,
          duration: Math.max(1, Number(cmd.duration_frames) || 30),
          returningToPlayer: false
        };
        if (cmd.wait !== false) {
          this.waitingMode = 'CAMERA';
          return true;
        }
        return false;
      }

      case 'CAMERA_RESET': {
        const p = bridge.getPlayerPos();
        if (!this.camera.active) return false;
        this.camera = {
          active: true,
          x: this.camera.x,
          y: this.camera.y,
          startX: this.camera.x,
          startY: this.camera.y,
          targetX: p.x,
          targetY: p.y,
          frame: 0,
          duration: Math.max(1, Number(cmd.duration_frames) || 20),
          returningToPlayer: true
        };
        if (cmd.wait !== false) {
          this.waitingMode = 'CAMERA';
          return true;
        }
        return false;
      }

      case 'SCREEN_FADE': {
        const dur = Math.max(1, Number(cmd.frames) || 20);
        this.ppu.fadeStartAlpha = this.ppu.fadeAlpha;
        this.ppu.fadeTargetAlpha = Math.max(0, Math.min(1, Number(cmd.target_alpha ?? 0)));
        this.ppu.fadeColorHex = String(cmd.color_hex || '#000000');
        this.ppu.fadeFrame = 0;
        this.ppu.fadeDuration = dur;
        if (dur === 1) {
          this.ppu.fadeAlpha = this.ppu.fadeTargetAlpha;
          this.ppu.fadeFrame = 1;
          return false;
        }
        if (cmd.wait !== false) {
          this.waitingMode = 'FADE';
          return true;
        }
        return false;
      }

      case 'IRIS_WIPE': {
        const p = bridge.getPlayerPos();
        const mode = (cmd.mode === 'CLOSE' ? 'CLOSE' : 'OPEN') as 'OPEN' | 'CLOSE';
        this.ppu.irisActive = true;
        this.ppu.irisMode = mode;
        this.ppu.irisProgress = mode === 'CLOSE' ? 1 : 0;
        this.ppu.irisCenterX = cmd.center_x !== undefined ? Number(cmd.center_x) : p.x;
        this.ppu.irisCenterY = cmd.center_y !== undefined ? Number(cmd.center_y) : p.y;
        this.ppu.irisFrame = 0;
        this.ppu.irisDuration = Math.max(1, Number(cmd.frames) || 30);
        if (cmd.wait !== false) {
          this.waitingMode = 'IRIS';
          return true;
        }
        return false;
      }

      case 'SHOW_BANNER': {
        const frames = Math.max(15, Number(cmd.frames) || 75);
        this.ppu.banner = {
          title: String(cmd.title || ''),
          subtitle: String(cmd.subtitle || ''),
          timer: frames,
          maxTimer: frames
        };
        if (cmd.wait === true) {
          this.waitingMode = 'BANNER';
          return true;
        }
        return false;
      }

      case 'PLAY_SFX':
        bridge.playSfx(String(cmd.sfx || 'chime'));
        return false;

      case 'SCREEN_SHAKE':
        bridge.triggerShake(Number(cmd.intensity) || 6, Number(cmd.duration_sec) || 0.25);
        return false;

      case 'SCREEN_FLASH':
        bridge.triggerFlash(String(cmd.color_hex || '#DE2626'), Number(cmd.alpha) || 0.5, Number(cmd.duration_sec) || 0.2);
        return false;

      case 'MOSAIC_PULSE': {
        this.ppu.mosaicActive = true;
        this.ppu.mosaicMaxBlock = Math.max(2, Math.min(16, Number(cmd.max_block) || 12));
        this.ppu.mosaicBlockSize = 1;
        this.ppu.mosaicFrame = 0;
        this.ppu.mosaicDuration = Math.max(8, Number(cmd.frames) || 40);
        if (cmd.wait !== false) {
          this.waitingMode = 'MOSAIC';
          return true;
        }
        return false;
      }

      case 'COLOR_MATH_TINT': {
        const dur = Math.max(1, Number(cmd.frames) || 24);
        this.ppu.colorMathActive = true;
        this.ppu.colorMathColorHex = String(cmd.color_hex || '#DE2626');
        this.ppu.colorMathStartAlpha = this.ppu.colorMathAlpha;
        this.ppu.colorMathTargetAlpha = Math.max(0, Math.min(0.85, Number(cmd.target_alpha ?? 0)));
        this.ppu.colorMathFrame = 0;
        this.ppu.colorMathDuration = dur;
        this.ppu.colorMathFogBands = cmd.fog_bands !== undefined ? Boolean(cmd.fog_bands) : this.ppu.colorMathTargetAlpha > 0;
        if (dur === 1) {
          this.ppu.colorMathAlpha = this.ppu.colorMathTargetAlpha;
          if (this.ppu.colorMathAlpha <= 0.01) this.ppu.colorMathActive = false;
          return false;
        }
        if (cmd.wait !== false) {
          this.waitingMode = 'COLOR_MATH';
          return true;
        }
        return false;
      }

      case 'HDMA_WAVE': {
        this.ppu.hdmaWaveActive = true;
        this.ppu.hdmaWaveAmplitude = Math.max(2, Math.min(16, Number(cmd.amplitude_px) || 6));
        this.ppu.hdmaWaveColorHex = String(cmd.color_hex || '#DE2626');
        this.ppu.hdmaWaveFrame = 0;
        this.ppu.hdmaWaveDuration = Math.max(10, Number(cmd.frames) || 45);
        if (cmd.wait !== false) {
          this.waitingMode = 'HDMA_WAVE';
          return true;
        }
        return false;
      }

      case 'EYELID_WIPE': {
        const dur = Math.max(1, Number(cmd.frames) || 24);
        this.ppu.eyelidStartOpen = this.ppu.eyelidOpen;
        this.ppu.eyelidTargetOpen = Math.max(0, Math.min(1, Number(cmd.target_open ?? 1)));
        this.ppu.eyelidFrame = 0;
        this.ppu.eyelidDuration = dur;
        if (cmd.glow_eyes !== undefined) {
          this.ppu.eyelidGlowEyes = Boolean(cmd.glow_eyes);
        }
        if (dur === 1) {
          this.ppu.eyelidOpen = this.ppu.eyelidTargetOpen;
          this.ppu.eyelidFrame = 1;
          return false;
        }
        if (cmd.wait !== false) {
          this.waitingMode = 'EYELID';
          return true;
        }
        return false;
      }

      case 'AMBIENT_LIGHT': {
        const dur = Math.max(1, Number(cmd.frames) || 24);
        this.ppu.ambientStartDarkness = this.ppu.ambientDarkness;
        this.ppu.ambientTargetDarkness = Math.max(0, Math.min(1, Number(cmd.target_darkness ?? 0)));
        this.ppu.ambientFrame = 0;
        this.ppu.ambientDuration = dur;
        if (cmd.lit_lights !== undefined) {
          this.ppu.ambientLitLights = Math.max(0, Number(cmd.lit_lights) || 0);
        }
        if (cmd.light_radius_scale !== undefined) {
          this.ppu.ambientLightRadiusScale = Math.max(0.2, Number(cmd.light_radius_scale) || 1);
        }
        if (dur === 1) {
          this.ppu.ambientDarkness = this.ppu.ambientTargetDarkness;
          this.ppu.ambientFrame = 1;
          return false;
        }
        if (cmd.wait !== false) {
          this.waitingMode = 'AMBIENT_LIGHT';
          return true;
        }
        return false;
      }

      case 'SCENE_OVERLAY': {
        const dur = Math.max(1, Number(cmd.frames) || 20);
        const mode = (cmd.mode === 'BED_ILLUSION' ? 'BED_ILLUSION' : 'NONE') as 'NONE' | 'BED_ILLUSION';
        if (mode !== 'NONE') {
          this.ppu.sceneOverlayMode = mode;
        }
        this.ppu.sceneOverlayStartAlpha = this.ppu.sceneOverlayAlpha;
        this.ppu.sceneOverlayTargetAlpha = mode === 'NONE' ? 0 : Math.max(0, Math.min(1, Number(cmd.target_alpha ?? 1)));
        this.ppu.sceneOverlayStartGlitch = this.ppu.sceneOverlayGlitch;
        this.ppu.sceneOverlayTargetGlitch =
          cmd.glitch_intensity !== undefined ? Math.max(0, Math.min(1, Number(cmd.glitch_intensity))) : this.ppu.sceneOverlayGlitch;
        this.ppu.sceneOverlayFrame = 0;
        this.ppu.sceneOverlayDuration = dur;
        if (dur === 1) {
          this.ppu.sceneOverlayAlpha = this.ppu.sceneOverlayTargetAlpha;
          this.ppu.sceneOverlayGlitch = this.ppu.sceneOverlayTargetGlitch;
          this.ppu.sceneOverlayFrame = 1;
          if (mode === 'NONE' || this.ppu.sceneOverlayAlpha <= 0.01) {
            this.ppu.sceneOverlayMode = 'NONE';
          }
          return false;
        }
        if (cmd.wait !== false) {
          this.waitingMode = 'SCENE_OVERLAY';
          return true;
        }
        return false;
      }

      case 'FLOOR_SIGIL': {
        const dur = Math.max(1, Number(cmd.frames) || 24);
        const style = (cmd.style === 'PENTAGRAM' ? 'PENTAGRAM' : 'NONE') as 'NONE' | 'PENTAGRAM';
        this.ppu.floorSigilStyle = style;
        if (cmd.world_x !== undefined) this.ppu.floorSigilX = Number(cmd.world_x);
        if (cmd.world_y !== undefined) this.ppu.floorSigilY = Number(cmd.world_y);
        if (cmd.radius !== undefined) this.ppu.floorSigilRadius = Math.max(16, Number(cmd.radius));
        if (cmd.color_hex) this.ppu.floorSigilColorHex = String(cmd.color_hex);
        if (cmd.lit_candles !== undefined) this.ppu.floorSigilLitCandles = Math.max(0, Math.min(5, Number(cmd.lit_candles)));
        this.ppu.floorSigilStartGlow = this.ppu.floorSigilGlow;
        this.ppu.floorSigilTargetGlow = style === 'NONE' ? 0 : Math.max(0, Math.min(1, Number(cmd.target_glow ?? 1)));
        this.ppu.floorSigilFrame = 0;
        this.ppu.floorSigilDuration = dur;
        if (dur === 1) {
          this.ppu.floorSigilGlow = this.ppu.floorSigilTargetGlow;
          this.ppu.floorSigilFrame = 1;
          return false;
        }
        if (cmd.wait !== false) {
          this.waitingMode = 'FLOOR_SIGIL';
          return true;
        }
        return false;
      }

      case 'SHOW_ECHO': {
        const dur = Math.max(1, Number(cmd.frames) || 20);
        this.ppu.echoStartAlpha = this.ppu.echoAlpha;
        this.ppu.echoTargetAlpha = Math.max(0, Math.min(1, Number(cmd.target_alpha ?? 0)));
        if (cmd.color_hex) this.ppu.echoColorHex = String(cmd.color_hex);
        this.ppu.echoFrame = 0;
        this.ppu.echoDuration = dur;
        if (dur === 1) {
          this.ppu.echoAlpha = this.ppu.echoTargetAlpha;
          this.ppu.echoFrame = 1;
          return false;
        }
        if (cmd.wait === true) {
          this.waitingMode = 'ECHO';
          return true;
        }
        return false;
      }

      case 'SET_PLAYER_POSE': {
        const pose = String(cmd.pose || 'STANDING').toUpperCase();
        if (pose === 'SITTING_RITUAL' || pose === 'RISING' || pose === 'SLEEPING' || pose === 'STANDING') {
          this.ppu.playerPose = pose;
        }
        return false;
      }

      case 'UNLOCK_ITEM':
        if (bridge.unlockItem && cmd.item_slug) {
          bridge.unlockItem(String(cmd.item_slug));
        }
        return false;

      case 'WARP_LEVEL':
        if (bridge.warpLevel && cmd.level_slug) {
          bridge.warpLevel(String(cmd.level_slug), Number(cmd.spawn_x || 256), Number(cmd.spawn_y || 256));
        }
        return false;

      case 'VFX_PLAY':
      case 'TRIGGER_VFX': {
        const slug = String(cmd.vfx_slug || cmd.slug || '');
        const dur = cmd.duration_sec !== undefined ? Number(cmd.duration_sec) : undefined;
        if (slug) bridge.triggerVfx?.(slug, dur);
        return false;
      }

      case 'CLEAR_VFX':
        bridge.clearVfx?.();
        return false;

      default:
        return false;
    }
  }

  private stepActorQueues(bridge: CutsceneRuntimeBridge): void {
    // Player scripted queue
    if (this.playerPathQueue.length > 0) {
      const target = this.playerPathQueue[0];
      const pos = bridge.getPlayerPos();
      const dx = target.x - pos.x;
      const dy = target.y - pos.y;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) >= Math.abs(dy)) {
        bridge.setPlayerFacing(dx >= 0 ? 'RIGHT' : 'LEFT');
      } else {
        bridge.setPlayerFacing(dy >= 0 ? 'DOWN' : 'UP');
      }
      if (dist <= this.playerPathSpeed) {
        bridge.setPlayerPos(target.x, target.y);
        this.playerPathQueue.shift();
      } else {
        bridge.setPlayerPos(
          pos.x + (dx / dist) * this.playerPathSpeed,
          pos.y + (dy / dist) * this.playerPathSpeed
        );
      }
    }

    // Cutscene actor packet queues
    for (const act of this.cutsceneActors.values()) {
      if (act.emoteTimer > 0) {
        act.emoteTimer--;
        if (act.emoteTimer === 0) act.emote = null;
      }
      if (act.pathQueue.length > 0) {
        act.isMoving = true;
        const target = act.pathQueue[0];
        const dx = target.x - act.x;
        const dy = target.y - act.y;
        const dist = Math.hypot(dx, dy);
        if (Math.abs(dx) >= Math.abs(dy)) {
          act.facing = dx >= 0 ? 'RIGHT' : 'LEFT';
        } else {
          act.facing = dy >= 0 ? 'DOWN' : 'UP';
        }
        if (dist <= act.moveSpeedPx) {
          act.x = target.x;
          act.y = target.y;
          act.pathQueue.shift();
        } else {
          act.x += (dx / dist) * act.moveSpeedPx;
          act.y += (dy / dist) * act.moveSpeedPx;
        }
      } else {
        act.isMoving = false;
      }
    }
  }

  private stepCamera(bridge: CutsceneRuntimeBridge): void {
    if (!this.camera.active) return;
    if (this.camera.returningToPlayer) {
      const p = bridge.getPlayerPos();
      this.camera.targetX = p.x;
      this.camera.targetY = p.y;
    }
    if (this.camera.frame < this.camera.duration) {
      this.camera.frame++;
      const t = this.camera.frame / this.camera.duration;
      // Smoothstep easing for SNES cinematic camera pan
      const eased = t * t * (3 - 2 * t);
      this.camera.x = this.camera.startX + (this.camera.targetX - this.camera.startX) * eased;
      this.camera.y = this.camera.startY + (this.camera.targetY - this.camera.startY) * eased;
    } else if (this.camera.returningToPlayer) {
      this.camera.active = false;
      this.camera.returningToPlayer = false;
    }
  }

  private stepPPU(_bridge: CutsceneRuntimeBridge): void {
    // Letterbox bars glide smoothly in/out
    const wantLetterbox = this.activeCutscene !== null && this.activeCutscene.letterbox;
    if (wantLetterbox && this.ppu.letterboxProgress < 1) {
      this.ppu.letterboxProgress = Math.min(1, this.ppu.letterboxProgress + 0.08);
    } else if (!wantLetterbox && this.ppu.letterboxProgress > 0) {
      this.ppu.letterboxProgress = Math.max(0, this.ppu.letterboxProgress - 0.1);
    }

    // SNES 16-step quantized INIDISP brightness fade
    if (this.ppu.fadeDuration > 0 && this.ppu.fadeFrame < this.ppu.fadeDuration) {
      this.ppu.fadeFrame++;
      const t = this.ppu.fadeFrame / this.ppu.fadeDuration;
      const raw = this.ppu.fadeStartAlpha + (this.ppu.fadeTargetAlpha - this.ppu.fadeStartAlpha) * t;
      this.ppu.fadeAlpha = Math.round(raw * 15) / 15;
    }

    // SNES HDMA iris wipe
    if (this.ppu.irisActive && this.ppu.irisFrame < this.ppu.irisDuration) {
      this.ppu.irisFrame++;
      const t = this.ppu.irisFrame / this.ppu.irisDuration;
      this.ppu.irisProgress = this.ppu.irisMode === 'CLOSE' ? 1 - t : t;
      if (this.ppu.irisFrame >= this.ppu.irisDuration && this.ppu.irisMode === 'OPEN') {
        this.ppu.irisActive = false;
      }
    }

    // SNES MOSAIC ($2106) triangle pulse ramp (1x1 -> maxBlock x maxBlock -> 1x1)
    if (this.ppu.mosaicActive && this.ppu.mosaicFrame < this.ppu.mosaicDuration) {
      this.ppu.mosaicFrame++;
      const t = this.ppu.mosaicFrame / this.ppu.mosaicDuration;
      const tri = t <= 0.5 ? t * 2 : (1 - t) * 2;
      this.ppu.mosaicBlockSize = Math.max(1, Math.round(1 + (this.ppu.mosaicMaxBlock - 1) * tri));
      if (this.ppu.mosaicFrame >= this.ppu.mosaicDuration) {
        this.ppu.mosaicActive = false;
        this.ppu.mosaicBlockSize = 1;
      }
    }

    // SNES CGADSUB ($2131) Color Math atmospheric tint & fog
    if (this.ppu.colorMathActive && this.ppu.colorMathDuration > 0 && this.ppu.colorMathFrame < this.ppu.colorMathDuration) {
      this.ppu.colorMathFrame++;
      const t = this.ppu.colorMathFrame / this.ppu.colorMathDuration;
      this.ppu.colorMathAlpha =
        this.ppu.colorMathStartAlpha + (this.ppu.colorMathTargetAlpha - this.ppu.colorMathStartAlpha) * t;
      if (this.ppu.colorMathFrame >= this.ppu.colorMathDuration && this.ppu.colorMathTargetAlpha <= 0.01) {
        this.ppu.colorMathActive = false;
        this.ppu.colorMathAlpha = 0;
      }
    }

    // SNES HDMA scanline shimmer wave
    if (this.ppu.hdmaWaveActive && this.ppu.hdmaWaveFrame < this.ppu.hdmaWaveDuration) {
      this.ppu.hdmaWaveFrame++;
      if (this.ppu.hdmaWaveFrame >= this.ppu.hdmaWaveDuration) {
        this.ppu.hdmaWaveActive = false;
      }
    }

    // Curved Eyelid Awakening Wipe interpolation
    if (this.ppu.eyelidDuration > 0 && this.ppu.eyelidFrame < this.ppu.eyelidDuration) {
      this.ppu.eyelidFrame++;
      const t = this.ppu.eyelidFrame / this.ppu.eyelidDuration;
      const eased = t * t * (3 - 2 * t);
      this.ppu.eyelidOpen = this.ppu.eyelidStartOpen + (this.ppu.eyelidTargetOpen - this.ppu.eyelidStartOpen) * eased;
    }

    // Dynamic World Ambient Darkness Ramp
    if (this.ppu.ambientDuration > 0 && this.ppu.ambientFrame < this.ppu.ambientDuration) {
      this.ppu.ambientFrame++;
      const t = this.ppu.ambientFrame / this.ppu.ambientDuration;
      const eased = t * t * (3 - 2 * t);
      this.ppu.ambientDarkness =
        this.ppu.ambientStartDarkness + (this.ppu.ambientTargetDarkness - this.ppu.ambientStartDarkness) * eased;
    }

    // Dream / Vision Scene Overlay Ramp
    if (this.ppu.sceneOverlayDuration > 0 && this.ppu.sceneOverlayFrame < this.ppu.sceneOverlayDuration) {
      this.ppu.sceneOverlayFrame++;
      const t = this.ppu.sceneOverlayFrame / this.ppu.sceneOverlayDuration;
      this.ppu.sceneOverlayAlpha =
        this.ppu.sceneOverlayStartAlpha + (this.ppu.sceneOverlayTargetAlpha - this.ppu.sceneOverlayStartAlpha) * t;
      this.ppu.sceneOverlayGlitch =
        this.ppu.sceneOverlayStartGlitch + (this.ppu.sceneOverlayTargetGlitch - this.ppu.sceneOverlayStartGlitch) * t;
      if (this.ppu.sceneOverlayFrame >= this.ppu.sceneOverlayDuration && this.ppu.sceneOverlayTargetAlpha <= 0.01) {
        this.ppu.sceneOverlayMode = 'NONE';
        this.ppu.sceneOverlayAlpha = 0;
      }
    }

    // World Floor Ritual Sigil Glow Ramp
    if (this.ppu.floorSigilDuration > 0 && this.ppu.floorSigilFrame < this.ppu.floorSigilDuration) {
      this.ppu.floorSigilFrame++;
      const t = this.ppu.floorSigilFrame / this.ppu.floorSigilDuration;
      this.ppu.floorSigilGlow =
        this.ppu.floorSigilStartGlow + (this.ppu.floorSigilTargetGlow - this.ppu.floorSigilStartGlow) * t;
    }

    // Spectral Voice Echo Presence Ramp
    if (this.ppu.echoDuration > 0 && this.ppu.echoFrame < this.ppu.echoDuration) {
      this.ppu.echoFrame++;
      const t = this.ppu.echoFrame / this.ppu.echoDuration;
      this.ppu.echoAlpha = this.ppu.echoStartAlpha + (this.ppu.echoTargetAlpha - this.ppu.echoStartAlpha) * t;
    }

    // Location / Story Banner
    if (this.ppu.banner) {
      this.ppu.banner.timer--;
      if (this.ppu.banner.timer <= 0) {
        this.ppu.banner = null;
      }
    }
  }

  /**
   * Returns whether an immersive blackout/dream intro is active (viewport can hide gameplay HUD bars cleanly).
   */
  public shouldHideHud(): boolean {
    return (
      this.ppu.eyelidOpen < 0.96 ||
      this.ppu.sceneOverlayAlpha > 0.04 ||
      this.ppu.ambientDarkness > 0.35
    );
  }

  /**
   * Computes the 5 ritual vertex positions of a floor pentagram centered at (cx, cy).
   */
  public getPentagramVertices(cx: number, cy: number, radius: number): Array<{ x: number; y: number }> {
    return this.ppuRenderer.getPentagramVertices(cx, cy, radius);
  }

  /**
   * Renders an engraved glowing ritual pentagram & vertex candles in World Space (above BG1, below Y-sorted actors).
   */
  public renderFloorPentagram(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    glow: number,
    litCandles: number,
    colorHex: string,
    tick: number
  ): void {
    this.ppuRenderer.renderFloorPentagram(ctx, cx, cy, radius, glow, litCandles, colorHex, tick);
  }

  /**
   * Renders dynamic darkness veil with radial light cutouts centered on world point-lights.
   * Called in Screen Space right after the world camera transform restores.
   */
  public renderDynamicLightingMask(
    ctx: CanvasRenderingContext2D,
    canvasW: number,
    canvasH: number,
    camX: number,
    camY: number,
    zoomScale: number,
    lights: Array<{ x: number; y: number; radius: number; colorHex?: string }>,
    playerWorldPos: { x: number; y: number },
    tick: number,
    overrideDarkness?: number
  ): void {
    this.ppuRenderer.renderDynamicLightingMask(
      this.ppu,
      ctx,
      canvasW,
      canvasH,
      camX,
      camY,
      zoomScale,
      lights,
      playerWorldPos,
      tick,
      overrideDarkness
    );
  }

  /**
   * Render SNES-style Cutscene PPU Layer via CutscenePpuRenderer.
   */
  public renderPPUOverlay(ctx: CanvasRenderingContext2D, canvasW: number, canvasH: number): void {
    this.ppuRenderer.renderPPUOverlay(this.ppu, ctx, canvasW, canvasH);
  }
}
