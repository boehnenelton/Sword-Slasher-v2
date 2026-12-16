/**
 * Library:         main.js
 * Family:          Vanilla JS Mirror Application
 * Module Purpose:  Standalone Vanilla JS Game Engine Client for BEJSON 105 (Absolute Parity Edition) - Engines/JS
 * Architecture:    BEJSON 105 Pure Data Engine, Web Audio Synthesis, AABB Physics & 2.5D Canvas Renderer Mirror
 * Version:         3.3.2
 * Release_Version: 300
 * Date:            2026-11-15
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com · boehnenelton2024.pages.dev · github.com/boehnenelton
 * Format_Creator:  Elton Boehnen
 * RELATIONAL_ID:   fbb31187-7f51-4d63-85fe-320b9c179a56
 */

import { bejsonCore } from '../../src/lib/lib_js/lib_bejson_Gaming_core_adapter.js';
import { bejsonGaming } from '../../src/lib/lib_js/lib_bejson_Gaming_engine.js';
import { combatEngine } from '../../src/lib/lib_js/lib_bejson_Gaming_combat_engine.js';
import { worldState } from '../../src/lib/lib_js/lib_bejson_Gaming_world_state.js';
import { dialogEngine } from '../../src/lib/lib_js/lib_bejson_Gaming_dialog_engine.js';
import { shadowEngine } from '../../src/lib/lib_js/lib_bejson_Gaming_shadow_engine.js';
import { BEJSONGamingScreenEffects } from '../../src/lib/lib_js/lib_bejson_Gaming_screen_effects.js';
import { physicsEngine } from '../../src/lib/lib_js/lib_bejson_Gaming_physics_engine.js';
import { projectilePhysics } from '../../src/lib/lib_js/lib_bejson_Gaming_projectile_physics.js';
import { ancillaEngine, itemRegistry, inventoryState } from '../../src/lib/lib_js/lib_bejson_Gaming_ancilla_item_engine.js';
import { spatialWorldEngine, SpatialCoordinateMath, SPATIAL_CONSTANTS } from '../../src/lib/lib_js/lib_bejson_Gaming_spatial_world_engine.js';
import { CutsceneDirectorVM } from '../../src/lib/lib_js/lib_bejson_Gaming_cutscene_vm.js';

console.log("initializing...");

const screenEffects = new BEJSONGamingScreenEffects();
const cutsceneVM = new CutsceneDirectorVM(); // BEJSON 105a cutscene director + ON_MAP_LOAD/TOUCH/INTERACT triggers (React parity)
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Map World & Viewport Scale Constants (100% Identical to React GameViewport)
let tilesW = 64;
let tilesH = 64;
const tileUnitPx = 16;
let mapWorldWidth = tilesW * tileUnitPx;   // 1024px
let mapWorldHeight = tilesH * tileUnitPx; // 1024px
const zoomScale = 1.25;

let assetLoadErrors = [];

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Web Audio Retro Synthesizer Engine
let audioCtx = null;
function initAudio() {
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) audioCtx = new AudioCtx();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}

function playSfxTone(freq, endFreq, dur, type = 'sawtooth', volume = 0.3) {
  initAudio();
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq && endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), now + dur);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + dur);
}

const sfx = {
  slash: () => playSfxTone(520, 90, 0.14, 'sawtooth', 0.4),
  spin: () => playSfxTone(220, 110, 0.35, 'square', 0.5),
  potBreak: () => playSfxTone(1400, 300, 0.12, 'sawtooth', 0.3),
  bushCut: () => playSfxTone(900, 400, 0.1, 'triangle', 0.25),
  hit: () => playSfxTone(140, 35, 0.12, 'sawtooth', 0.5),
  enemyDeath: () => playSfxTone(300, 40, 0.28, 'square', 0.5),
  playerHurt: () => playSfxTone(180, 50, 0.18, 'square', 0.5),
  rupee: () => playSfxTone(880, 1320, 0.14, 'triangle', 0.4),
  heart: () => playSfxTone(659.25, 783.99, 0.14, 'triangle', 0.4),
  boomerang: () => playSfxTone(350, 300, 0.16, 'triangle', 0.3),
  chime: () => playSfxTone(523.25, 659.25, 0.15, 'triangle', 0.35),
  // Cutscene-director SFX names referenced by BEJSON cutscene opcodes (PLAY_SFX)
  dark_aura: () => { playSfxTone(55, 90, 0.9, 'sawtooth', 0.35); playSfxTone(110, 70, 0.7, 'triangle', 0.25); },
  ganon_call: () => { playSfxTone(70, 45, 1.1, 'sawtooth', 0.4); playSfxTone(140, 60, 0.9, 'square', 0.18); },
  heartbeat: () => { playSfxTone(60, 40, 0.14, 'sine', 0.5); setTimeout(() => playSfxTone(55, 38, 0.16, 'sine', 0.45), 170); },
  torch_ignite: () => playSfxTone(300, 900, 0.25, 'sawtooth', 0.22),
  illusion_shatter: () => { playSfxTone(1800, 200, 0.4, 'sawtooth', 0.35); playSfxTone(900, 120, 0.5, 'square', 0.2); }
};

let currentAmbientDroneHz = 0;
let ambientOsc = null;
let ambientGain = null;
let ambientFilter = null;

function updateAmbientBiomeDrone(audioProfile) {
  initAudio();
  if (!audioCtx) return;
  if (audioCtx.state === 'suspended') audioCtx.resume();

  if (currentAmbientDroneHz === audioProfile.ambientDroneHz && ambientOsc) return;

  const now = audioCtx.currentTime;

  if (!ambientOsc) {
    ambientOsc = audioCtx.createOscillator();
    ambientGain = audioCtx.createGain();
    ambientFilter = audioCtx.createBiquadFilter();

    ambientOsc.type = audioProfile.ambientWaveform || 'sine';
    ambientOsc.frequency.setValueAtTime(audioProfile.ambientDroneHz || 65, now);

    ambientFilter.type = 'lowpass';
    ambientFilter.frequency.setValueAtTime(audioProfile.filterCutoff || 900, now);

    ambientGain.gain.setValueAtTime(0.01, now);
    ambientGain.gain.linearRampToValueAtTime(0.08, now + 1.0);

    ambientOsc.connect(ambientFilter);
    ambientFilter.connect(ambientGain);
    ambientGain.connect(audioCtx.destination);

    ambientOsc.start(now);
  } else if (ambientOsc && ambientGain && ambientFilter) {
    ambientOsc.frequency.linearRampToValueAtTime(audioProfile.ambientDroneHz || 65, now + 0.5);
    ambientFilter.frequency.linearRampToValueAtTime(audioProfile.filterCutoff || 900, now + 0.5);
  }

  currentAmbientDroneHz = audioProfile.ambientDroneHz || 65;
}

function playBiomeFootstep(audioProfile) {
  initAudio();
  if (!audioCtx) return;

  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  const filter = audioCtx.createBiquadFilter();

  osc.type = audioProfile.ambientWaveform === 'sawtooth' ? 'sawtooth' : 'triangle';
  osc.frequency.setValueAtTime(audioProfile.footstepFreq || 220, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, (audioProfile.footstepFreq || 220) * 0.4), now + 0.08);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(audioProfile.filterCutoff || 900, now);

  gain.gain.setValueAtTime(0.2, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + (0.06 * (audioProfile.reverbDecay || 0.8)));

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start(now);
  osc.stop(now + (0.06 * (audioProfile.reverbDecay || 0.8)));
}

// Player Entity State
let px = 320;
let py = 300;
let playerFacing = 'DOWN';
let playerHp = 120;
let playerMaxHp = 120;
let magicPoints = 100;
let maxMagicPoints = 100;
let isGodMode = false;
let isGameOver = false;
let playerHurtTime = 0;
let playerKnockback = { vx: 0, vy: 0 };

let isMoving = false;
let isSheathed = false;
let bHeldTime = 0;
let isCharging = false;
let swordCooldown = 0;
let bowCooldown = 0;
let swordVariation = 0;
let slashAnim = null;
let spinAnim = null;
let tickCount = 0;

// Destructible Props
let props = [
  { id: 'p1', x: 300, y: 400, type: 'pot', destroyed: false },
  { id: 'p2', x: 340, y: 400, type: 'bush', destroyed: false },
  { id: 'p3', x: 600, y: 450, type: 'pot', destroyed: false },
  { id: 'p4', x: 640, y: 450, type: 'bush', destroyed: false },
  { id: 'p5', x: 512, y: 600, type: 'pot', destroyed: false },
  { id: 'p6', x: 200, y: 700, type: 'bush', destroyed: false },
  { id: 'p7', x: 800, y: 700, type: 'pot', destroyed: false },
  { id: 'p8', x: 450, y: 300, type: 'bush', destroyed: false },
  { id: 'p9', x: 550, y: 300, type: 'pot', destroyed: false }
];

// Active Enemy Mobs
let enemies = []; // Populated from actor_stats.105.bejson in setDebugRoom()

// Register items through decoupled Item System Interface (ALttP Subsystem Parity)
itemRegistry.registerItem({
  id: 'shadow_boomerang',
  name: 'Shadow Boomerang',
  icon: '🪃',
  category: 'Y_ITEM',
  quota: 1, // ALttP: Only 1 active boomerang allowed in front slots (Slots 0-4)
  cooldownFrames: 16,
  useAnimationFrames: 12,
  onExecute: (ctx, engine) => {
    if (engine.getActiveQuotaCount('shadow_boomerang') > 0) return false;
    sfx.boomerang();
    const speed = 6.0;
    let vx = 0, vy = 0;
    if (ctx.playerFacing === 'UP') vy = -speed;
    else if (ctx.playerFacing === 'DOWN') vy = speed;
    else if (ctx.playerFacing === 'LEFT') vx = -speed;
    else if (ctx.playerFacing === 'RIGHT') vx = speed;

    return engine.spawnAncilla({
      type: 'boomerang',
      itemId: 'shadow_boomerang',
      category: 'primary',
      x: ctx.px,
      y: ctx.py,
      vx,
      vy,
      angle: Math.atan2(vy, vx),
      timer: 100,
      state: { outwardTimer: 25 },
      onUpdate: (slot, c) => {
        if (slot.state.outwardTimer > 0) {
          slot.state.outwardTimer--;
        } else {
          const dx = c.px - slot.x;
          const dy = c.py - slot.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 18) return false; // Return completed
          const returnSpeed = 7.0;
          slot.vx = (dx / dist) * returnSpeed;
          slot.vy = (dy / dist) * returnSpeed;
        }
        slot.angle += 0.3;
        if (typeof c.onBoomerangStep === 'function') {
          c.onBoomerangStep(slot);
        }
        return true;
      },
      onRender: (slot, renderCtx) => {
        renderCtx.save();
        renderCtx.translate(slot.x, slot.y);
        renderCtx.rotate(slot.angle);
        renderCtx.font = '16px monospace';
        renderCtx.textAlign = 'center';
        renderCtx.textBaseline = 'middle';
        renderCtx.fillText('🪃', 0, 0);
        renderCtx.restore();
      }
    });
  }
});

itemRegistry.registerItem({
  id: 'dark_bow',
  name: 'Dark Bow & Arrows',
  icon: '🏹',
  category: 'Y_ITEM',
  quota: 2, // ALttP: Quota of 2 active arrow projectiles in front slots (Slots 0-4)
  cooldownFrames: 24,
  useAnimationFrames: 14,
  ammoType: 'arrows',
  ammoCost: 1,
  onExecute: (ctx, engine) => {
    sfx.slash();
    let vx = 0, vy = 0;
    const arrowSpeed = 5.2;
    if (ctx.playerFacing === 'UP') vy = -arrowSpeed;
    else if (ctx.playerFacing === 'DOWN') vy = arrowSpeed;
    else if (ctx.playerFacing === 'LEFT') vx = -arrowSpeed;
    else if (ctx.playerFacing === 'RIGHT') vx = arrowSpeed;

    const slotIdx = engine.spawnAncilla({
      type: 'arrow',
      itemId: 'dark_bow',
      category: 'primary',
      x: ctx.px,
      y: ctx.py,
      vx,
      vy,
      angle: Math.atan2(vy, vx),
      timer: 55,
      onUpdate: (slot, c) => {
        if (typeof c.onArrowStep === 'function') {
          const hit = c.onArrowStep(slot);
          if (hit) return false;
        }
        return true;
      },
      onRender: (slot, renderCtx) => {
        renderCtx.save();
        renderCtx.translate(slot.x, slot.y);
        renderCtx.rotate(slot.angle);
        const arrowImg = bejsonGaming.getSvgSpriteImage('shadow_arrow_flight_32x32');
        if (arrowImg) {
          const meta = bejsonGaming.getSpriteMeta('shadow_arrow_flight_32x32');
          const fw = meta ? meta.frameWidth : 32;
          const fh = meta ? meta.frameHeight : 32;
          const frames = Math.max(1, Math.floor((arrowImg.naturalWidth || fw) / fw));
          const fIdx = Math.floor(tickCount / 4) % frames;
          renderCtx.drawImage(arrowImg, fIdx * fw, 0, fw, fh, -12, -12, 24, 24);
        } else {
          renderCtx.strokeStyle = '#38bdf8';
          renderCtx.lineWidth = 2;
          renderCtx.beginPath();
          renderCtx.moveTo(-8, 0);
          renderCtx.lineTo(8, 0);
          renderCtx.stroke();
        }
        renderCtx.restore();
      }
    });

    // Spawn back-slot visual particle in slots 5-9
    engine.spawnAncilla({
      type: 'particle',
      itemId: 'dark_bow',
      category: 'particle',
      x: ctx.px + (Math.random() - 0.5) * 6,
      y: ctx.py + (Math.random() - 0.5) * 6,
      vx: (Math.random() - 0.5) * 1.5,
      vy: (Math.random() - 0.5) * 1.5,
      timer: 16,
      evictable: true,
      onRender: (slot, renderCtx) => {
        renderCtx.fillStyle = 'rgba(56, 189, 248, 0.6)';
        renderCtx.fillRect(slot.x - 2, slot.y - 2, 4, 4);
      }
    });

    return slotIdx;
  }
});

itemRegistry.registerItem({
  id: 'shadow_crossbow',
  name: 'Shadow Crossbow',
  icon: '🎯',
  category: 'Y_ITEM',
  quota: 2,
  cooldownFrames: 38,
  useAnimationFrames: 18,
  ammoType: 'arrows',
  ammoCost: 1,
  onExecute: (ctx, engine) => {
    sfx.slash();
    let vx = 0, vy = 0;
    const boltSpeed = 6.2;
    if (ctx.playerFacing === 'UP') vy = -boltSpeed;
    else if (ctx.playerFacing === 'DOWN') vy = boltSpeed;
    else if (ctx.playerFacing === 'LEFT') vx = -boltSpeed;
    else if (ctx.playerFacing === 'RIGHT') vx = boltSpeed;

    return engine.spawnAncilla({
      type: 'bolt',
      itemId: 'shadow_crossbow',
      category: 'primary',
      damage: 35,
      knockbackForce: 12.0,
      x: ctx.px,
      y: ctx.py,
      vx,
      vy,
      angle: Math.atan2(vy, vx),
      timer: 65,
      onUpdate: (slot, c) => {
        if (typeof c.onArrowStep === 'function') {
          const hit = c.onArrowStep(slot);
          if (hit) return false;
        }
        return true;
      },
      onRender: (slot, renderCtx) => {
        renderCtx.save();
        renderCtx.translate(slot.x, slot.y);
        renderCtx.rotate(slot.angle);
        renderCtx.strokeStyle = '#DE2626';
        renderCtx.lineWidth = 3;
        renderCtx.beginPath();
        renderCtx.moveTo(-10, 0);
        renderCtx.lineTo(10, 0);
        renderCtx.stroke();
        renderCtx.fillStyle = '#ffffff';
        renderCtx.fillRect(6, -2, 4, 4);
        renderCtx.restore();
      }
    });
  }
});

// 24-slot inventory initialization ($7EF340+ SRAM parity)
inventoryState.setSlot(0, { itemId: 'shadow_boomerang', unlocked: true, tier: 1 });
inventoryState.setSlot(1, { itemId: 'dark_bow', unlocked: true, tier: 1 });
inventoryState.setSlot(2, { itemId: 'shadow_crossbow', unlocked: true, tier: 1 });
inventoryState.setEquippedYItem('shadow_boomerang');
let activeYItem = inventoryState.equippedYItemId || 'shadow_boomerang';

let otherProjectiles = [];
let droppedItems = [];

let isDebugMode = false;
let realWorldLevelSlug = 'shadow_cave';
let currentLevelSlug = realWorldLevelSlug;

function setDebugRoom(rawSlug, customSpawnX = null, customSpawnY = null) {
  ancillaEngine.clearAll();
  // Normalize legacy button aliases to canonical Shadow Cave / Overworld / Ganon's Tower architecture
  let slug = rawSlug;
  if (rawSlug === 'ganon_sanctuary') slug = 'ganons_tower';
  else if (rawSlug === 'forgotten_cavern' || rawSlug === 'castle_courtyard') slug = 'overworld_grid';

  // Enforce BEJSON disabled-dimension gating (4 new dimension worlds remain locked until enabled)
  if (bejsonGaming.getDocument('levels') && !bejsonGaming.isLevelEnabled(slug) && slug !== 'debug_chamber') {
    console.warn(`[SPATIAL ENGINE] Blocked entry into disabled dimension '${slug}'.`);
    sfx.hit();
    return;
  }

  currentLevelSlug = slug;
  if (slug !== 'debug_chamber') {
    realWorldLevelSlug = slug;
  }

  // O(1) Field Map Cache lookup via bejsonGaming.getLevels()
  const matchedLevel = bejsonGaming.getLevels().find(l => l.slug === slug);
  const dataTilesW = matchedLevel ? matchedLevel.width : null;
  const dataTilesH = matchedLevel ? matchedLevel.height : null;

  if (slug === 'overworld_grid') {
    tilesW = dataTilesW || 256;
    tilesH = dataTilesH || 256;
    spatialWorldEngine.activeDomain = 'OVERWORLD';
  } else if (slug === 'shadow_cave' || slug === 'ganons_tower') {
    tilesW = dataTilesW || 32;
    tilesH = dataTilesH || 32;
    spatialWorldEngine.activeDomain = 'UNDERWORLD';
  } else {
    tilesW = dataTilesW || 64;
    tilesH = dataTilesH || 64;
    spatialWorldEngine.activeDomain = 'DEBUG';
  }
  mapWorldWidth = tilesW * tileUnitPx;
  mapWorldHeight = tilesH * tileUnitPx;

  if (customSpawnX !== null && customSpawnY !== null) {
    px = customSpawnX;
    py = customSpawnY;
  } else if (slug === 'overworld_grid') {
    px = SPATIAL_CONSTANTS.HOME_THRESHOLD_WORLD_X;
    py = SPATIAL_CONSTANTS.HOME_THRESHOLD_WORLD_Y;
  } else if (slug === 'ganons_tower') {
    px = 256;
    py = 408;
  } else if (slug === 'shadow_cave') {
    px = 256;
    py = 256;
  } else {
    px = mapWorldWidth / 2;
    py = mapWorldHeight / 2 + 40;
  }

  if (slug === 'debug_chamber') {
    props = [
      { id: 'ped_boomerang', x: px - 120, y: py - 160, type: 'pedestal', destroyed: false, itemId: 'shadow_boomerang', icon: '🪃', title: 'BOOMERANG' },
      { id: 'ped_bow', x: px - 40, y: py - 160, type: 'pedestal', destroyed: false, itemId: 'dark_bow', icon: '🏹', title: 'DARK BOW' },
      { id: 'p1', x: px - 160, y: py - 60, type: 'pot', destroyed: false },
      { id: 'p2', x: px - 200, y: py - 60, type: 'bush', destroyed: false },
      { id: 'p3', x: px + 160, y: py - 60, type: 'pot', destroyed: false },
      { id: 'p4', x: px + 200, y: py - 60, type: 'bush', destroyed: false }
    ];
    // O(1) Field Map Cache read via bejsonGaming.getLevelWorldObjects()
    const levelObjs = bejsonGaming.getLevelWorldObjects('debug_chamber');
    for (const obj of levelObjs) {
      if (obj.slug === 'ped_crossbow' || String(obj.slug).startsWith('chest_tunic_')) {
        props.push({
          id: obj.slug,
          x: (obj.tileX || 32) * tileUnitPx,
          y: (obj.tileY || 24) * tileUnitPx,
          type: obj.slug === 'ped_crossbow' ? 'pedestal' : 'chest',
          destroyed: false,
          itemId: obj.slug === 'ped_crossbow' ? 'shadow_crossbow' : obj.slug,
          title: obj.name || obj.slug
        });
      }
    }
    const gStat = combatEngine.getActorStats('guard') || { maxHp: 60, baseAttack: 15 };
    const sStat = combatEngine.getActorStats('slime') || { maxHp: 35, baseAttack: 10 };
    enemies = [
      { id: 'e1', name: 'Guard Knight', type: 'guard', x: px - 120, y: py - 120, hp: gStat.maxHp, maxHp: gStat.maxHp, attack: gStat.baseAttack, hurtTime: 0, knockback: { vx: 0, vy: 0 } },
      { id: 'e2', name: 'Green Slime', type: 'slime', x: px + 120, y: py - 120, hp: sStat.maxHp, maxHp: sStat.maxHp, attack: sStat.baseAttack, hurtTime: 0, knockback: { vx: 0, vy: 0 } }
    ];
  } else if (slug === 'shadow_cave') {
    props = [
      { id: 'sc_pot_nw', x: 144, y: 160, type: 'pot', destroyed: false },
      { id: 'sc_pot_ne', x: 368, y: 160, type: 'pot', destroyed: false },
      { id: 'sc_pot_sw', x: 144, y: 352, type: 'pot', destroyed: false },
      { id: 'sc_pot_se', x: 368, y: 352, type: 'pot', destroyed: false }
    ];
    enemies = [];
  } else if (slug === 'ganons_tower') {
    // Ganon's Tower — Chamber of Rifts & Throne Room (Home World Hub, 0 hostile enemies)
    props = [];
    enemies = [];
  } else {
    // Corrupted Hyrule Home World — Dark & ominous domain with zero opposition
    props = [];
    enemies = [];
  }

  sfx.chime();
  screenEffects.triggerFlash('#DE2626', 0.25, 0.15);
  ['debug', 'sanctuary', 'cavern', 'courtyard'].forEach(name => {
    const btn = document.getElementById('btn-room-' + name);
    if (btn) {
      btn.style.background = '#27272a';
      btn.style.borderColor = '#3f3f46';
    }
  });
  const activeBtnId = slug === 'debug_chamber' ? 'btn-room-debug'
    : (slug === 'shadow_cave' ? 'btn-room-sanctuary' : (slug === 'ganons_tower' ? 'btn-room-courtyard' : 'btn-room-cavern'));
  const activeBtn = document.getElementById(activeBtnId);
  if (activeBtn) {
    activeBtn.style.background = '#DE2626';
    activeBtn.style.borderColor = '#f87171';
  }
  cutsceneVM.notifyLevelChanged(slug);
  console.log(`[SPATIAL ENGINE] Switched to level: ${slug} (${tilesW}x${tilesH} tiles, ${mapWorldWidth}x${mapWorldHeight}px)`);
}


const keys = {};
let joystickVector = { x: 0, y: 0 };

function initGamepadDeck() {
  const joyEl = document.getElementById('joystick');
  const knobEl = document.getElementById('joystick-knob');
  if (!joyEl || !knobEl) return;

  let activePointerId = null;

  function updateJoystickFromCoords(clientX, clientY) {
    const rect = joyEl.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    let dx = clientX - centerX;
    let dy = clientY - centerY;
    const maxRadius = 44;
    const dist = Math.hypot(dx, dy);

    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }

    knobEl.style.transform = `translate(${dx}px, ${dy}px)`;

    if (dist < 6) {
      joystickVector = { x: 0, y: 0 };
    } else {
      joystickVector = { x: dx / maxRadius, y: dy / maxRadius };
    }
  }

  function resetJoystick() {
    activePointerId = null;
    joyEl.classList.remove('active');
    knobEl.classList.remove('active');
    knobEl.style.transform = 'translate(0px, 0px)';
    joystickVector = { x: 0, y: 0 };
  }

  joyEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    initAudio();
    activePointerId = e.pointerId;
    joyEl.classList.add('active');
    knobEl.classList.add('active');
    try {
      joyEl.setPointerCapture(e.pointerId);
    } catch (err) {
      console.warn('[Gamepad JS] setPointerCapture skipped:', err);
    }
    updateJoystickFromCoords(e.clientX, e.clientY);
  });

  joyEl.addEventListener('pointermove', (e) => {
    if (activePointerId === e.pointerId) {
      e.preventDefault();
      e.stopPropagation();
      updateJoystickFromCoords(e.clientX, e.clientY);
    }
  });

  joyEl.addEventListener('pointerup', (e) => {
    if (activePointerId === e.pointerId) {
      e.preventDefault();
      e.stopPropagation();
      try {
        joyEl.releasePointerCapture(e.pointerId);
      } catch (err) {
        console.warn('[Gamepad JS] releasePointerCapture skipped on pointerup:', err);
      }
      resetJoystick();
    }
  });

  joyEl.addEventListener('pointercancel', (e) => {
    if (activePointerId === e.pointerId) {
      try {
        joyEl.releasePointerCapture(e.pointerId);
      } catch (err) {
        console.warn('[Gamepad JS] releasePointerCapture skipped on pointercancel:', err);
      }
      resetJoystick();
    }
  });

  // Touch event fallbacks to prevent scroll and pinch
  joyEl.addEventListener('touchstart', (e) => { e.preventDefault(); }, { passive: false });
  joyEl.addEventListener('touchmove', (e) => { e.preventDefault(); }, { passive: false });

  // B Button: Tap to slash, hold to charge spin attack
  const btnB = document.getElementById('btn-b');
  if (btnB) {
    btnB.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      initAudio();
      btnB.classList.add('active');
      keys['b'] = true;
      executeSwordSlash();
    });
    btnB.addEventListener('pointerup', (e) => {
      e.preventDefault();
      e.stopPropagation();
      btnB.classList.remove('active');
      keys['b'] = false;
    });
    btnB.addEventListener('pointercancel', () => {
      btnB.classList.remove('active');
      keys['b'] = false;
    });
  }

  // Y Button: Fire active item (boomerang / dark bow)
  const btnY = document.getElementById('btn-y');
  if (btnY) {
    btnY.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      initAudio();
      btnY.classList.add('active');
      executeYItem();
    });
    btnY.addEventListener('pointerup', () => btnY.classList.remove('active'));
    btnY.addEventListener('pointercancel', () => btnY.classList.remove('active'));
  }

  // A Button: Main interaction / prop break
  const btnA = document.getElementById('btn-a');
  if (btnA) {
    btnA.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      initAudio();
      btnA.classList.add('active');
      executeInteract();
    });
    btnA.addEventListener('pointerup', () => btnA.classList.remove('active'));
    btnA.addEventListener('pointercancel', () => btnA.classList.remove('active'));
  }

  // X Button: Open Context-Sensitive Spatial World Map Overlay (8x8 Overworld Mode 7 & Supertile 0x00 4-Quadrant Map)
  const btnX = document.getElementById('btn-x');
  if (btnX) {
    btnX.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      initAudio();
      btnX.classList.add('active');
      toggleSpatialMapOverlay();
    });
    btnX.addEventListener('pointerup', () => btnX.classList.remove('active'));
    btnX.addEventListener('pointercancel', () => btnX.classList.remove('active'));
  }

  // SELECT: Open System & Debug Mode Overlay Menu
  document.getElementById('btn-select')?.addEventListener('pointerdown', handleSelect);
  document.getElementById('row-select')?.addEventListener('pointerdown', handleSelect);

  // START: Open/close Inventory Sub-Screen (or respawn on Game Over)
  const handleStart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    initAudio();
    document.getElementById('btn-start')?.classList.add('active');
    document.getElementById('row-start')?.classList.add('active');
    if (isGameOver) {
      playerHp = playerMaxHp;
      magicPoints = maxMagicPoints;
      isGameOver = false;
      px = mapWorldWidth / 2;
      py = mapWorldHeight / 2 + 40;
      sfx.heart();
      screenEffects.triggerFlash('#FFFFFF', 0.3, 0.2);
    } else {
      toggleSubScreenOverlay();
    }
    setTimeout(() => {
      document.getElementById('btn-start')?.classList.remove('active');
      document.getElementById('row-start')?.classList.remove('active');
    }, 150);
  };
  document.getElementById('btn-start')?.addEventListener('pointerdown', handleStart);
  document.getElementById('row-start')?.addEventListener('pointerdown', handleStart);
}

let subScreenTab = 'yItems';

function renderSubScreenOverlay() {
  const countersEl = document.getElementById('subscreen-counters');
  const bodyEl = document.getElementById('subscreen-body');
  const tabY = document.getElementById('tab-subscreen-yitems');
  const tabG = document.getElementById('tab-subscreen-gear');
  if (tabY && tabG) {
    tabY.style.background = subScreenTab === 'yItems' ? '#DE2626' : '#18181b';
    tabY.style.color = subScreenTab === 'yItems' ? '#ffffff' : '#a1a1aa';
    tabY.style.borderColor = subScreenTab === 'yItems' ? '#DE2626' : '#3f3f46';
    tabG.style.background = subScreenTab === 'gear' ? '#DE2626' : '#18181b';
    tabG.style.color = subScreenTab === 'gear' ? '#ffffff' : '#a1a1aa';
    tabG.style.borderColor = subScreenTab === 'gear' ? '#DE2626' : '#3f3f46';
  }
  if (countersEl) {
    countersEl.innerHTML =
      `<span>💎 ${shadowEngine.rupees}</span>` +
      `<span>💣 ${shadowEngine.bombs}</span>` +
      `<span>🏹 ${shadowEngine.arrows}</span>` +
      `<span>🔑 ${shadowEngine.smallKeys}</span>` +
      `<span>❤️ ${shadowEngine.heartPieces}/4</span>`;
  }
  if (!bodyEl) return;
  if (subScreenTab === 'yItems') {
    bodyEl.innerHTML = shadowEngine.yItems.map(item => {
      const selected = item.id === activeYItem;
      const border = selected ? '#DE2626' : '#27272a';
      const bg = selected ? '#18181b' : '#09090b';
      return `<button data-yitem="${escapeHtml(item.id)}" style="text-align:left;background:${bg};border:2px solid ${border};border-radius:6px;padding:8px 10px;color:#ffffff;cursor:pointer;font-family:monospace;">
        <div style="font-size:12px;font-weight:bold;">${escapeHtml(item.icon)} ${escapeHtml(item.name)} ${selected ? '[EQUIPPED]' : ''}</div>
        <div style="font-size:10px;color:#a1a1aa;margin-top:2px;">${escapeHtml(item.description)}</div>
      </button>`;
    }).join('');
    bodyEl.querySelectorAll('button[data-yitem]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-yitem');
        if (!id) return;
        inventoryState.setEquippedYItem(id);
        activeYItem = inventoryState.equippedYItemId || id;
        shadowEngine.setSelectedYItem(activeYItem);
        sfx.chime();
        renderSubScreenOverlay();
      });
    });
  } else {
    const swordSpec = combatEngine.getSwordSpec(shadowEngine.equippedSwordSlug);
    const tunicSpec = combatEngine.getTunicSpec(shadowEngine.equippedTunicSlug);
    const shieldSpec = combatEngine.getShieldSpec(shadowEngine.equippedShieldSlug);
    const gear = [
      { icon: '🗡️', name: swordSpec?.displayName || 'Shadow Short Sword', status: 'EQUIPPED' },
      { icon: '🧥', name: tunicSpec?.displayName || 'Shadow Tunic', status: 'EQUIPPED' },
      { icon: '🛡️', name: shieldSpec?.displayName || 'Shadow Shield', status: 'EQUIPPED' },
      { icon: '🧤', name: 'Power Glove', status: 'LOCKED' },
      { icon: '👢', name: 'Pegasus Boots', status: 'LOCKED' }
    ];
    bodyEl.innerHTML = gear.map(g =>
      `<div style="background:#09090b;border:1px solid #27272a;border-radius:6px;padding:8px 10px;display:flex;justify-content:space-between;font-size:11px;">
        <span>${escapeHtml(g.icon)} ${escapeHtml(g.name)}</span><span style="color:${g.status === 'EQUIPPED' ? '#34d399' : '#71717a'};">${escapeHtml(g.status)}</span>
      </div>`
    ).join('');
  }
}

function toggleSubScreenOverlay(forceClose = false) {
  const overlay = document.getElementById('subscreen-overlay');
  if (!overlay) return;
  const isVisible = overlay.style.display === 'flex';
  if (forceClose || isVisible) {
    overlay.style.display = 'none';
  } else {
    renderSubScreenOverlay();
    overlay.style.display = 'flex';
    sfx.chime();
  }
}

function getOverworldSector38Tile(col, row) {
  return bejsonGaming.getOverworldSector38Tile(col, row);
}

let spatialMapViewMode = 'UNDERWORLD';
let spatialMapPerspectiveTilt = true;

function renderSpatialMapOverlay() {
  const isOverworldNow = currentLevelSlug === 'overworld_grid';
  const curPx = Math.round(px);
  const curPy = Math.round(py);
  const activeSecId = isOverworldNow
    ? SpatialCoordinateMath.toOverworldSectorId(curPx, curPy)
    : SPATIAL_CONSTANTS.HOME_OVERWORLD_SECTOR_ID;
  const activeQuadId = !isOverworldNow
    ? SpatialCoordinateMath.toSupertileQuadrant(curPx, curPy)
    : 0;
  const mode7 = SpatialCoordinateMath.projectToMode7MapSpace(
    isOverworldNow ? curPx : SPATIAL_CONSTANTS.HOME_THRESHOLD_WORLD_X,
    isOverworldNow ? curPy : SPATIAL_CONSTANTS.HOME_THRESHOLD_WORLD_Y
  );

  const badgeEl = document.getElementById('spatial-map-badge');
  const subEl = document.getElementById('spatial-map-subtitle');
  const toggleDomainBtn = document.getElementById('btn-spatial-toggle-domain');
  const toggleTiltBtn = document.getElementById('btn-spatial-toggle-tilt');
  const statsEl = document.getElementById('spatial-map-stats');
  const bodyEl = document.getElementById('spatial-map-body');
  const footerCoordsEl = document.getElementById('spatial-map-footer-coords');

  if (footerCoordsEl) {
    footerCoordsEl.textContent = `WORLD POS: (${curPx}, ${curPy}) · METATILE: (${curPx >> 4}, ${curPy >> 4})`;
  }

  if (spatialMapViewMode === 'OVERWORLD') {
    if (badgeEl) badgeEl.textContent = 'FIELD MAP (8x8)';
    if (subEl) subEl.textContent = '4096x4096 PX · 64 SECTORS (0x00..0x3F)';
    if (toggleDomainBtn) toggleDomainBtn.textContent = 'VIEW HOME CAVE (0x00)';
    if (toggleTiltBtn) {
      toggleTiltBtn.style.display = 'inline-block';
      toggleTiltBtn.textContent = spatialMapPerspectiveTilt ? 'PERSPECTIVE: MODE 7 TILT' : 'PERSPECTIVE: 2D ORTHO';
    }
    const secHex = activeSecId.toString(16).toUpperCase().padStart(2, '0');
    if (statsEl) {
      statsEl.innerHTML = `<span>ACTIVE SECTOR: <strong style="color:#34d399;">0x${secHex} (${activeSecId & 7},${(activeSecId >> 3) & 7})</strong></span>` +
        `<span>MODE 7 (1:4): <strong style="color:#fbbf24;">(${mode7.mapX}, ${mode7.mapY})</strong></span>`;
    }
    if (bodyEl) {
      const tiltStyle = spatialMapPerspectiveTilt ? 'transform: perspective(620px) rotateX(22deg) scale(0.95);' : '';
      let gridHtml = `<div style="display:grid; grid-template-columns:repeat(8,1fr); gap:4px; width:100%; max-width:440px; transition:transform 0.3s; ${tiltStyle}">`;
      for (let i = 0; i < 64; i++) {
        const sec = spatialWorldEngine.overworldSectors[i];
        const isHere = isOverworldNow && sec.sectorId === activeSecId;
        const isHome = sec.sectorId === SPATIAL_CONSTANTS.HOME_OVERWORLD_SECTOR_ID;
        const isCastle = sec.sectorId === 0x38;
        const isVis = spatialWorldEngine.isOverworldSectorVisited(sec.sectorId);
        const hId = sec.sectorId.toString(16).toUpperCase().padStart(2, '0');
        let cellStyle = 'background:rgba(9,9,11,0.7); border:1px solid #27272a; opacity:0.65;';
        if (isHere) cellStyle = 'background:rgba(222,38,38,0.30); border:1px solid #DE2626; box-shadow:0 0 8px rgba(222,38,38,0.6); opacity:1;';
        else if (isHome) cellStyle = 'background:rgba(120,53,15,0.40); border:1px solid rgba(245,158,11,0.8); opacity:1;';
        else if (isCastle) cellStyle = 'background:rgba(24,24,27,0.9); border:1px solid rgba(222,38,38,0.8); opacity:1;';
        else if (isVis) cellStyle = 'background:rgba(6,78,59,0.30); border:1px solid rgba(16,185,129,0.5); opacity:1;';
        const marker = isHere ? '<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#fff;border:2px solid #DE2626;"></span>'
          : (isHome ? '<span style="color:#fbbf24;font-size:10px;">⌂</span>' : (isCastle ? '<span style="color:#DE2626;font-size:9px;">🏰</span>' : ''));
        gridHtml += `<div style="height:42px; border-radius:4px; padding:3px; display:flex; flex-direction:column; align-items:center; justify-content:space-between; font-size:8px; ${cellStyle}">` +
          `<div style="width:100%;display:flex;justify-content:space-between;font-size:7px;color:#a1a1aa;"><span>${hId}</span><span>${sec.col},${sec.row}</span></div>` +
          `<div>${marker}</div>` +
          `<div style="font-size:6px;color:#a1a1aa;text-align:center;width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${isHome ? 'SHADOW CAVE' : (isCastle ? 'CASTLE EXT.' : 'EMPTY')}</div>` +
          `</div>`;
      }
      gridHtml += `</div>`;
      bodyEl.innerHTML = gridHtml;
    }
  } else {
    if (badgeEl) badgeEl.textContent = 'SUPERTILE MAP';
    if (subEl) subEl.textContent = 'SUPERTILE 0x00 · SHADOW CAVE (HOME BASE)';
    if (toggleDomainBtn) toggleDomainBtn.textContent = 'VIEW 8x8 OVERWORLD';
    if (toggleTiltBtn) toggleTiltBtn.style.display = 'none';
    const qLabels = ['NW (Q0)', 'NE (Q1)', 'SW (Q2)', 'SE (Q3)'];
    if (statsEl) {
      statsEl.innerHTML = `<span>SUPERTILE: <strong style="color:#fbbf24;">0x00 (SHADOW CAVE · HOME BASE)</strong></span>` +
        `<span>FLOOR: <strong style="color:#34d399;">1F (FULL_4Q · 512x512 PX)</strong></span>` +
        `<span>QUADRANT: <strong style="color:#fff;">${qLabels[activeQuadId]}</strong></span>`;
    }
    if (bodyEl) {
      let quadHtml = `<div style="display:grid; grid-template-columns:repeat(2,1fr); gap:8px; width:240px; height:240px; padding:8px; background:#09090b; border:2px solid rgba(245,158,11,0.8); border-radius:8px;">`;
      qLabels.forEach((ql, qIdx) => {
        const isAct = !isOverworldNow && activeQuadId === qIdx;
        const qStyle = isAct
          ? 'background:rgba(222,38,38,0.25); border:1px dashed #DE2626;'
          : 'background:rgba(24,24,27,0.6); border:1px dashed #3f3f46;';
        const mid = isAct
          ? '<div style="display:flex;flex-direction:column;align-items:center;gap:2px;"><span style="color:#DE2626;font-size:14px;">▼</span><span style="font-size:8px;color:#fff;font-weight:bold;">SHADOW LINK</span></div>'
          : '<span style="font-size:8px;color:#71717a;">256x256 PX</span>';
        quadHtml += `<div style="border-radius:4px; padding:8px; display:flex; flex-direction:column; align-items:center; justify-content:space-between; ${qStyle}">` +
          `<span style="font-size:9px;font-weight:bold;color:#d4d4d8;">${ql}</span>` +
          mid +
          `<span style="font-size:7px;color:#71717a;">16x16 METATILES</span>` +
          `</div>`;
      });
      quadHtml += `</div>` +
        `<div style="margin-top:10px;font-size:10px;color:#fbbf24;font-weight:bold;">SOUTH EXIT DOORWAY (TILE 16,30) ➔ OVERWORLD SECTOR 0x1B (1792, 1808)</div>`;
      bodyEl.innerHTML = quadHtml;
    }
  }
}

function toggleSpatialMapOverlay(forceClose = false) {
  const overlay = document.getElementById('spatial-map-overlay');
  if (!overlay) return;
  const isVisible = overlay.style.display === 'flex';
  if (forceClose || isVisible) {
    overlay.style.display = 'none';
    sfx.chime();
    return;
  }
  spatialMapViewMode = currentLevelSlug === 'overworld_grid' ? 'OVERWORLD' : 'UNDERWORLD';
  renderSpatialMapOverlay();
  overlay.style.display = 'flex';
  sfx.chime();
}

function handleSelect(e) {
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  initAudio();
  document.getElementById('btn-select')?.classList.add('active');
  document.getElementById('row-select')?.classList.add('active');
  const overlay = document.getElementById('select-menu-overlay');
  if (overlay) {
    const isVisible = overlay.style.display === 'flex';
    overlay.style.display = isVisible ? 'none' : 'flex';
    sfx.chime();
  }
  setTimeout(() => {
    document.getElementById('btn-select')?.classList.remove('active');
    document.getElementById('row-select')?.classList.remove('active');
  }, 150);
}

function handleToggleDebug(e) {
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  initAudio();
  isDebugMode = !isDebugMode;
  const btn = document.getElementById('btn-toggle-debug');
  const realmLabel = document.getElementById('label-active-realm');
  const controlsBar = document.getElementById('controls-bar');
  const debugBadge = document.getElementById('debug-mode-badge');

  if (isDebugMode) {
    setDebugRoom('debug_chamber');
    if (btn) {
      btn.textContent = 'DEBUG: ON';
      btn.style.background = '#d97706';
      btn.style.borderColor = '#f59e0b';
      btn.style.color = '#ffffff';
    }
    if (realmLabel) {
      realmLabel.textContent = '🔧 [DEBUG DOMAIN] TEST CHAMBER';
      realmLabel.style.color = '#fbbf24';
    }
    if (controlsBar) controlsBar.style.display = 'flex';
    if (debugBadge) debugBadge.style.display = 'block';
  } else {
    setDebugRoom(realWorldLevelSlug || 'ganon_sanctuary');
    if (btn) {
      btn.textContent = 'DEBUG: OFF';
      btn.style.background = '#27272a';
      btn.style.borderColor = '#52525b';
      btn.style.color = '#e4e4e7';
    }
    if (realmLabel) {
      realmLabel.textContent = '🗡️ [GAME WORLD 1]';
      realmLabel.style.color = '#34d399';
    }
    if (controlsBar) controlsBar.style.display = 'none';
    if (debugBadge) debugBadge.style.display = 'none';
  }
  sfx.chime();
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  initAudio();

  if (k === '1') {
    if (isDebugMode) setDebugRoom('debug_chamber');
  }
  if (k === '2') setDebugRoom('shadow_cave');
  if (k === '3') setDebugRoom('overworld_grid');
  if (k === '4') setDebugRoom('ganons_tower');
  if (k === 'escape') {
    const o = document.getElementById('select-menu-overlay');
    if (o) o.style.display = 'none';
    const sub = document.getElementById('subscreen-overlay');
    if (sub) sub.style.display = 'none';
    toggleSpatialMapOverlay(true);
  }

  if (k === 'w' || k === 'a' || k === 's' || k === 'd' || k.startsWith('arrow')) {
    document.getElementById('joystick')?.classList.add('active');
    document.getElementById('joystick-knob')?.classList.add('active');
  }

  if (k === 'q' || k === 'tab') {
    e.preventDefault();
    const yOrder = ['shadow_boomerang', 'dark_bow', 'shadow_crossbow'];
    const curIdx = yOrder.indexOf(activeYItem);
    const nextItem = yOrder[(curIdx + 1) % yOrder.length];
    inventoryState.setEquippedYItem(nextItem);
    activeYItem = inventoryState.equippedYItemId || nextItem;
    shadowEngine.setSelectedYItem(activeYItem);
    sfx.chime();
  }

  if (k === 'j' || k === 'z' || k === 'b') {
    document.getElementById('btn-b')?.classList.add('active');
    executeSwordSlash();
  }
  if (k === 'y' || k === 'i') {
    document.getElementById('btn-y')?.classList.add('active');
    executeYItem();
  }
  if (k === 'e' || e.key === ' ') {
    document.getElementById('btn-a')?.classList.add('active');
    executeInteract();
  }
  if (k === 'x' || k === 'k') {
    document.getElementById('btn-x')?.classList.add('active');
    toggleSpatialMapOverlay();
  }
});

window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  keys[k] = false;
  if (!keys['w'] && !keys['a'] && !keys['s'] && !keys['d'] && !keys['arrowup'] && !keys['arrowdown'] && !keys['arrowleft'] && !keys['arrowright']) {
    if (Math.hypot(joystickVector.x, joystickVector.y) < 0.1) {
      document.getElementById('joystick')?.classList.remove('active');
      document.getElementById('joystick-knob')?.classList.remove('active');
    }
  }
  if (k === 'j' || k === 'z' || k === 'b') document.getElementById('btn-b')?.classList.remove('active');
  if (k === 'y' || k === 'i') document.getElementById('btn-y')?.classList.remove('active');
  if (k === 'e' || e.key === ' ') document.getElementById('btn-a')?.classList.remove('active');
  if (k === 'x' || k === 'k') document.getElementById('btn-x')?.classList.remove('active');
});

function initControlsAndDeck() {
  document.getElementById('btn-room-debug')?.addEventListener('click', () => {
    if (isDebugMode) setDebugRoom('debug_chamber');
  });
  document.getElementById('btn-room-sanctuary')?.addEventListener('click', () => setDebugRoom('shadow_cave'));
  document.getElementById('btn-room-cavern')?.addEventListener('click', () => setDebugRoom('overworld_grid'));
  document.getElementById('btn-room-courtyard')?.addEventListener('click', () => setDebugRoom('ganons_tower'));
  document.getElementById('btn-toggle-debug')?.addEventListener('click', handleToggleDebug);
  document.getElementById('btn-close-select-menu')?.addEventListener('click', () => {
    const o = document.getElementById('select-menu-overlay');
    if (o) o.style.display = 'none';
  });
  document.getElementById('btn-resume-game')?.addEventListener('click', () => {
    const o = document.getElementById('select-menu-overlay');
    if (o) o.style.display = 'none';
  });

  // Unified Debug Menu Parity Handlers
  const setDebugMsg = (msg) => {
    const el = document.getElementById('debug-status-msg');
    if (el) {
      el.textContent = msg;
      el.style.display = 'block';
    }
  };
  document.getElementById('btn-toggle-god')?.addEventListener('click', () => {
    isGodMode = !isGodMode;
    const btn = document.getElementById('btn-toggle-god');
    if (btn) {
      btn.textContent = isGodMode ? 'GOD: ON' : 'GOD: OFF';
      btn.style.background = isGodMode ? '#DE2626' : '#09090b';
      btn.style.borderColor = isGodMode ? '#DE2626' : '#3f3f46';
    }
    setDebugMsg(isGodMode ? 'GOD MODE ENABLED' : 'GOD MODE DISABLED');
    sfx.chime();
  });
  document.getElementById('btn-debug-heal')?.addEventListener('click', () => {
    playerHp = playerMaxHp;
    magicPoints = maxMagicPoints;
    isGameOver = false;
    setDebugMsg('HP 120/120 · MP 100/100 RESTORED');
    sfx.heart();
  });
  document.getElementById('btn-debug-refill')?.addEventListener('click', () => {
    if (typeof shadowEngine.refillAll === 'function') shadowEngine.refillAll();
    else { shadowEngine.arrows = shadowEngine.maxArrows; shadowEngine.bombs = shadowEngine.maxBombs; }
    setDebugMsg('AMMO, BOMBS & RUPEES REFILLED');
    sfx.chime();
  });
  document.getElementById('btn-warp-debug')?.addEventListener('click', () => {
    if (!isDebugMode) { setDebugMsg('ENABLE DEBUG MODE TO WARP'); return; }
    setDebugRoom('debug_chamber');
    setDebugMsg('WARPED -> DEBUG CHAMBER');
  });
  document.getElementById('btn-warp-cave')?.addEventListener('click', () => {
    if (!isDebugMode) { setDebugMsg('ENABLE DEBUG MODE TO WARP'); return; }
    setDebugRoom('shadow_cave', 256, 256);
    setDebugMsg('WARPED -> SHADOW CAVE');
  });
  document.getElementById('btn-warp-overworld')?.addEventListener('click', () => {
    if (!isDebugMode) { setDebugMsg('ENABLE DEBUG MODE TO WARP'); return; }
    setDebugRoom('overworld_grid', 1792, 1808);
    setDebugMsg('WARPED -> CORRUPTED HYRULE');
  });
  document.getElementById('btn-warp-castle')?.addEventListener('click', () => {
    if (!isDebugMode) { setDebugMsg('ENABLE DEBUG MODE TO WARP'); return; }
    setDebugRoom('ganons_tower', 256, 408);
    setDebugMsg('WARPED -> GANON\'S TOWER');
  });

  // Inventory Sub-Screen Listeners
  document.getElementById('btn-close-subscreen')?.addEventListener('click', () => toggleSubScreenOverlay(true));
  document.getElementById('btn-close-subscreen-bottom')?.addEventListener('click', () => toggleSubScreenOverlay(true));
  document.getElementById('tab-subscreen-yitems')?.addEventListener('click', () => {
    subScreenTab = 'yItems';
    renderSubScreenOverlay();
  });
  document.getElementById('tab-subscreen-gear')?.addEventListener('click', () => {
    subScreenTab = 'gear';
    renderSubScreenOverlay();
  });
  document.getElementById('btn-spatial-close-top')?.addEventListener('click', () => toggleSpatialMapOverlay(true));
  document.getElementById('btn-spatial-close-bottom')?.addEventListener('click', () => toggleSpatialMapOverlay(true));
  document.getElementById('btn-spatial-toggle-domain')?.addEventListener('click', () => {
    spatialMapViewMode = spatialMapViewMode === 'OVERWORLD' ? 'UNDERWORLD' : 'OVERWORLD';
    sfx.chime();
    renderSpatialMapOverlay();
  });
  document.getElementById('btn-spatial-toggle-tilt')?.addEventListener('click', () => {
    spatialMapPerspectiveTilt = !spatialMapPerspectiveTilt;
    sfx.chime();
    renderSpatialMapOverlay();
  });
  document.getElementById('btn-spatial-warp-home')?.addEventListener('click', () => {
    if (!isDebugMode) return;
    setDebugRoom('shadow_cave', 256, 256);
    toggleSpatialMapOverlay(true);
  });
  initGamepadDeck();
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', initControlsAndDeck);
} else {
  initControlsAndDeck();
}

window.addEventListener('blur', () => {
  for (const k of Object.keys(keys)) keys[k] = false;
  joystickVector = { x: 0, y: 0 };
  document.getElementById('joystick')?.classList.remove('active');
  document.getElementById('joystick-knob')?.classList.remove('active');
});

function spawnDropItem(x, y) {
  const rand = Math.random();
  let type = 'rupee';
  if (rand < 0.45) type = 'heart';
  else if (rand < 0.7) type = 'rupee';
  else if (rand < 0.85) type = 'bomb';
  else type = 'arrow';
  droppedItems.push({ x, y, type, timer: 300 });
}

// Sword Slash Execution (Identical to React Engine)
const TUNIC_CHEST_MAP = Object.freeze({
  chest_tunic_t1: 'shadow_tunic',
  chest_tunic_t2: 'cobalt_mail_tunic',
  chest_tunic_t3: 'crimson_blood_mail',
  chest_tunic_t4: 'void_sovereign_mail',
});

function openChestProp(prop) {
  const tunicSlug = TUNIC_CHEST_MAP[prop.itemId || prop.id];
  if (tunicSlug && typeof shadowEngine?.unlockTunic === 'function') {
    shadowEngine.unlockTunic(tunicSlug, true);
  }
  sfx.chime();
  screenEffects.triggerFlash('#FFFFFF', 0.3, 0.2);
  return { ...prop, opened: true };
}

function executeSwordSlash() {
  if (cutsceneVM.isInputLocked() || dialogEngine.isOpen()) return;
  if (isGameOver) return;
  if (isSheathed) {
    isSheathed = false;
    bHeldTime = 0;
    sfx.chime();
    return;
  }

  if (swordCooldown > 0 || (slashAnim && slashAnim.timer > 0)) return;

  sfx.slash();
  const varIdx = swordVariation % 3;
  swordVariation = (swordVariation + 1) % 3;

  // 18-frame (~0.3s) attack animation commit & delay
  slashAnim = { x: px, y: py, dir: playerFacing, timer: 18, maxTimer: 18, variation: varIdx };
  swordCooldown = 20;

  let hitX = px;
  let hitY = py;
  const reach = 48; // Extended sword reach (from 35 -> 48px)
  if (playerFacing === 'UP') hitY -= reach;
  if (playerFacing === 'DOWN') hitY += reach;
  if (playerFacing === 'LEFT') hitX -= reach;
  if (playerFacing === 'RIGHT') hitX += reach;

  // Cut bushes / break pots / activate pedestals with extended AABB
  props = props.map(prop => {
    if (!prop.destroyed && physicsEngine.checkAABBRaw(hitX - 20, hitY - 20, 40, 40, prop.x - 10, prop.y - 10, 20, 20)) {
      if (prop.type === 'chest') {
        if (!prop.opened) {
          return openChestProp(prop);
        }
        return prop;
      }
      if (prop.type === 'pedestal') {
        if (prop.itemId) {
          inventoryState.setEquippedYItem(prop.itemId);
          activeYItem = inventoryState.equippedYItemId || prop.itemId;
          shadowEngine.setSelectedYItem(activeYItem);
          sfx.chime();
          screenEffects.triggerFlash('#FFFFFF', 0.3, 0.2);
        }
        return prop;
      }
      if (prop.type === 'pot') sfx.potBreak();
      else sfx.bushCut();
      spawnDropItem(prop.x, prop.y);
      return { ...prop, destroyed: true };
    }
    return prop;
  });

  // Damage enemies with 2D Vector Knockback (10.5 force) & 18f (~0.3s) Stun Physics
  enemies = enemies.map(enemy => {
    if (enemy.hp <= 0) return enemy;
    const isHit = physicsEngine.checkAABBRaw(hitX - 22, hitY - 22, 44, 44, enemy.x - 12, enemy.y - 12, 24, 24);
    if (isHit) {
      screenEffects.triggerShake(7, 0.25);
      const newHp = Math.max(0, enemy.hp - 25);
      if (newHp === 0) {
        sfx.enemyDeath();
        spawnDropItem(enemy.x, enemy.y);
      } else {
        sfx.hit();
      }
      const kb = physicsEngine.calculateKnockbackVector(px, py, enemy.x, enemy.y, 10.5);
      return { ...enemy, hp: newHp, hurtTime: 18, knockback: kb };
    }
    return enemy;
  });
}

// Whirling Spin Attack Execution (Identical 360° Radial Impulse)
function executeWhirlingBlade() {
  if (isGameOver) return;
  sfx.spin();
  screenEffects.triggerShake(12, 0.4);
  screenEffects.triggerFlash('#DE2626', 0.35, 0.2);

  spinAnim = { x: px, y: py, timer: 20, maxTimer: 20 };

  enemies = enemies.map(enemy => {
    if (enemy.hp <= 0) return enemy;
    const isHit = physicsEngine.checkAABBRaw(px - 38, py - 38, 76, 76, enemy.x - 12, enemy.y - 12, 24, 24);
    if (isHit) {
      const newHp = Math.max(0, enemy.hp - 40);
      if (newHp === 0) {
        sfx.enemyDeath();
        spawnDropItem(enemy.x, enemy.y);
      } else {
        sfx.hit();
      }
      const kb = physicsEngine.calculateKnockbackVector(px, py, enemy.x, enemy.y, 15.0);
      return { ...enemy, hp: newHp, hurtTime: 20, knockback: kb };
    }
    return enemy;
  });

  props = props.map(prop => {
    if (!prop.destroyed && prop.type !== 'pedestal' && prop.type !== 'chest' && physicsEngine.checkAABBRaw(px - 32, py - 32, 64, 64, prop.x - 10, prop.y - 10, 20, 20)) {
      if (prop.type === 'pot') sfx.potBreak();
      else sfx.bushCut();
      spawnDropItem(prop.x, prop.y);
      return { ...prop, destroyed: true };
    }
    return prop;
  });
}

function executeYItem() {
  if (cutsceneVM.isInputLocked() || dialogEngine.isOpen()) return;
  if (isGameOver) return;
  isSheathed = false;

  // Enforce Miyamoto's Sword Mandate ($3C lockout): charging/holding/swinging sword locks out Y items
  const isSwordBusy = bHeldTime > 0 || isCharging || (slashAnim && slashAnim.timer > 0) || swordCooldown > 0;
  inventoryState.setSwordLockout(isSwordBusy);

  const context = {
    px,
    py,
    playerFacing,
    getAmmo: (type) => (type === 'arrows' ? shadowEngine.arrows : 0),
    consumeAmmo: (type, amount) => {
      if (type === 'arrows') shadowEngine.arrows = Math.max(0, shadowEngine.arrows - amount);
    },
    onBoomerangStep: (bSlot) => {
      props = props.map(prop => {
        if (!prop.destroyed && prop.type !== 'pedestal' && prop.type !== 'chest' && physicsEngine.checkAABBRaw(bSlot.x - 8, bSlot.y - 8, 16, 16, prop.x - 10, prop.y - 10, 20, 20)) {
          if (prop.type === 'pot') sfx.potBreak();
          else sfx.bushCut();
          spawnDropItem(prop.x, prop.y);
          return { ...prop, destroyed: true };
        }
        return prop;
      });
      droppedItems.forEach(item => {
        if (Math.hypot(item.x - bSlot.x, item.y - bSlot.y) < 24) {
          if (item.type === 'rupee') { sfx.rupee(); shadowEngine.rupees += 5; }
          else if (item.type === 'heart') { sfx.heart(); playerHp = Math.min(playerMaxHp, playerHp + 20); }
          item.timer = 0;
        }
      });
    },
    onArrowStep: (aSlot) => {
      let hit = false;
      enemies = enemies.map(e => {
        if (e.hp > 0 && physicsEngine.checkAABBRaw(aSlot.x - 4, aSlot.y - 4, 8, 8, e.x - 10, e.y - 10, 20, 20)) {
          hit = true;
          sfx.hit();
          const dmg = aSlot.damage || 20;
          const kbForce = aSlot.knockbackForce || 8.0;
          const newHp = Math.max(0, e.hp - dmg);
          if (newHp === 0) spawnDropItem(e.x, e.y);
          const kb = physicsEngine.calculateKnockbackVector(aSlot.x, aSlot.y, e.x, e.y, kbForce);
          return { ...e, hp: newHp, hurtTime: 10, knockback: kb };
        }
        return e;
      });
      return hit;
    }
  };

  const res = inventoryState.executeEquippedYItem(context, ancillaEngine);
  if (!res.success) {
    return;
  }
}

function executeInteract() {
  if (isGameOver) return;
  // A-button advances an open schema dialog; ignored while a locking cutscene owns the actors
  if (dialogEngine.isOpen()) { advanceSchemaDialog(); return; }
  if (cutsceneVM.isInputLocked()) return;
  // BEJSON 105a ON_INTERACT triggers (cave altar, castle door, debug pads)
  if (cutsceneVM.evaluateInteractTriggers(worldState, dialogEngine, cutsceneBridge)) {
    sfx.chime();
    return;
  }
  sfx.chime();
  screenEffects.triggerFlash('#FFFFFF', 0.2, 0.15);
  props = props.map(prop => {
    if (!prop.destroyed && physicsEngine.checkAABBRaw(px - 18, py - 18, 36, 36, prop.x - 12, prop.y - 12, 24, 24)) {
      if (prop.type === 'chest') {
        if (!prop.opened) {
          return openChestProp(prop);
        }
        return prop;
      }
      if (prop.type === 'pedestal') {
        if (prop.itemId) {
          inventoryState.setEquippedYItem(prop.itemId);
          activeYItem = inventoryState.equippedYItemId || prop.itemId;
          shadowEngine.setSelectedYItem(activeYItem);
        }
        return prop;
      }
      spawnDropItem(prop.x, prop.y);
      return { ...prop, destroyed: true };
    }
    return prop;
  });
}

// Boot and load BEJSON datasets
// ---------------------------------------------------------------------------
// BEJSON 105a Cutscene Director wiring (1:1 with React GameViewport / bejsonEngine)
// ---------------------------------------------------------------------------
function isCutsceneTileWalkable(col, row) {
  const lvl = bejsonGaming.getLevels().find(l => l.slug === currentLevelSlug);
  const w = (lvl && lvl.width) || tilesW || 64;
  const h = (lvl && lvl.height) || tilesH || 64;
  if (col <= 0 || row <= 0 || col >= w - 1 || row >= h - 1) return false;
  if (currentLevelSlug === 'overworld_grid') {
    const t = bejsonGaming.getOverworldTile(col, row, currentLevelSlug);
    if (t) return !t.solid;
  } else if (currentLevelSlug === 'shadow_cave') {
    const t = bejsonGaming.getShadowCaveTile(col, row);
    if (t) return !t.solid;
  } else if (currentLevelSlug === 'ganons_tower') {
    const t = bejsonGaming.getGanonsTowerTile(col, row);
    if (t) return !t.solid;
  } else if (currentLevelSlug === 'debug_chamber') {
    if (bejsonGaming.isDebugChamberPillarTile(col, row)) return false;
  }
  return true;
}

const cutsceneBridge = {
  getLevelSlug: () => currentLevelSlug,
  getPlayerPos: () => ({ x: px, y: py }),
  setPlayerPos: (x, y) => { px = x; py = y; },
  getPlayerFacing: () => playerFacing,
  setPlayerFacing: (dir) => { playerFacing = dir; },
  getTileSizePx: () => tileUnitPx,
  isTileWalkable: (col, row) => isCutsceneTileWalkable(col, row),
  getEvalContext: () => ({
    levelSlug: currentLevelSlug,
    playerFacing,
    rupees: shadowEngine.rupees,
    inventorySlugs: []
  }),
  playSfx: (name) => {
    const fn = sfx[name];
    if (typeof fn === 'function') fn();
    else sfx.chime();
  },
  triggerShake: (intensity, durationSec) => screenEffects.triggerShake(intensity, durationSec),
  triggerFlash: (colorHex, alpha, durationSec) => screenEffects.triggerFlash(colorHex, alpha, durationSec),
  unlockItem: (itemSlug) => {
    shadowEngine.unlockYItem(itemSlug, true);
    sfx.chime();
  },
  warpLevel: (levelSlug, spawnX, spawnY) => setDebugRoom(levelSlug, spawnX, spawnY)
};

// ---- Schema dialog overlay (DOM) driven by BejsonDialogEngine snapshots ----
let schemaDialogSnap = null;
let schemaDialogShown = 0;
let schemaDialogEls = null;

function ensureSchemaDialogOverlay() {
  if (schemaDialogEls) return schemaDialogEls;
  const host = document.getElementById('viewport-container');
  if (!host) return null;
  const box = document.createElement('div');
  box.id = 'schema-dialog';
  box.style.cssText = 'display:none;position:absolute;left:8px;right:8px;bottom:34px;z-index:40;background:rgba(5,2,4,0.94);' +
    'border:2px solid #DE2626;border-radius:6px;padding:10px 12px;font-family:monospace;color:#fff;box-shadow:0 0 18px rgba(222,38,38,0.5);cursor:pointer;';
  const speaker = document.createElement('div');
  speaker.style.cssText = 'font-size:10px;font-weight:bold;letter-spacing:0.12em;text-transform:uppercase;margin-bottom:6px;';
  const text = document.createElement('div');
  text.style.cssText = 'font-size:12px;line-height:1.5;min-height:54px;white-space:pre-wrap;';
  const choices = document.createElement('div');
  choices.style.cssText = 'display:flex;flex-direction:column;gap:4px;margin-top:6px;';
  const hint = document.createElement('div');
  hint.style.cssText = 'font-size:9px;color:#a1a1aa;text-align:right;margin-top:4px;';
  box.append(speaker, text, choices, hint);
  host.appendChild(box);
  box.addEventListener('pointerdown', (ev) => {
    if (ev.target && ev.target.closest && ev.target.closest('[data-choice]')) return;
    ev.preventDefault();
    advanceSchemaDialog();
  });

  const skip = document.createElement('button');
  skip.id = 'cutscene-skip';
  skip.textContent = 'SKIP \u23E9';
  skip.style.cssText = 'display:none;position:absolute;top:44px;right:8px;z-index:41;background:rgba(0,0,0,0.75);color:#fff;' +
    'border:1px solid #DE2626;border-radius:4px;font:bold 10px monospace;padding:3px 8px;cursor:pointer;';
  skip.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    cutsceneVM.skipActiveCutscene(worldState, dialogEngine, cutsceneBridge);
    sfx.chime();
  });
  host.appendChild(skip);

  schemaDialogEls = { box, speaker, text, choices, hint, skip };
  return schemaDialogEls;
}

function renderSchemaDialog() {
  const els = ensureSchemaDialogOverlay();
  if (!els) return;
  const snap = schemaDialogSnap;
  if (!snap) {
    els.box.style.display = 'none';
    return;
  }
  els.box.style.display = 'block';
  els.speaker.textContent = snap.speaker || '';
  els.speaker.style.color = snap.speakerBadgeHex || '#DE2626';
  els.choices.innerHTML = '';
  updateSchemaDialogText();
}

function updateSchemaDialogText() {
  const els = schemaDialogEls;
  const snap = schemaDialogSnap;
  if (!els || !snap) return;
  const full = String(snap.fullText || '');
  const n = Math.min(full.length, Math.floor(schemaDialogShown));
  els.text.textContent = full.slice(0, n);
  const done = n >= full.length;
  if (done && snap.choices.length > 0 && els.choices.childElementCount === 0) {
    snap.choices.forEach((ch) => {
      const b = document.createElement('button');
      b.setAttribute('data-choice', String(ch.index));
      b.textContent = `\u25B8 ${ch.label}`;
      b.style.cssText = 'text-align:left;background:#18181b;color:#fff;border:1px solid #DE2626;border-radius:4px;font:11px monospace;padding:5px 8px;cursor:pointer;';
      b.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        sfx.chime();
        dialogEngine.selectChoice(ch.index, worldState, cutsceneBridge.getEvalContext());
      });
      els.choices.appendChild(b);
    });
  }
  els.hint.textContent = !done ? '\u25BC' : (snap.choices.length > 0 ? 'SELECT' : (snap.hasNextNode ? 'A / TAP \u25B6' : 'A / TAP \u2716'));
}

function tickSchemaDialogTypewriter() {
  const snap = schemaDialogSnap;
  if (snap) {
    const full = String(snap.fullText || '');
    if (schemaDialogShown < full.length) {
      schemaDialogShown = Math.min(full.length, schemaDialogShown + 16.7 / Math.max(6, snap.speedMs || 22));
      updateSchemaDialogText();
    }
  }
  const els = schemaDialogEls;
  if (els) {
    const info = cutsceneVM.getActiveCutsceneInfo();
    els.skip.style.display = info && info.skippable ? 'block' : 'none';
  }
}

function advanceSchemaDialog() {
  const snap = schemaDialogSnap;
  if (!snap) return;
  const full = String(snap.fullText || '');
  if (schemaDialogShown < full.length) {
    schemaDialogShown = full.length;
    updateSchemaDialogText();
    return;
  }
  if (snap.choices.length > 0) return;
  sfx.chime();
  dialogEngine.advance(worldState, cutsceneBridge.getEvalContext());
}

function drawCutsceneActor(act, tick) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(act.x, act.y + 9, 8, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const bob = act.isMoving ? Math.sin(tick * 0.45) * 1.5 : 0;
  const ay = act.y + bob;
  ctx.fillStyle = '#18181b';
  ctx.fillRect(act.x - 8, ay - 9, 16, 18);
  ctx.fillStyle = act.colorHex || '#2563eb';
  ctx.fillRect(act.x - 7, ay - 6, 14, 13);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(act.x - 7, ay - 1, 14, 2);
  ctx.fillStyle = '#a1a1aa';
  ctx.fillRect(act.x - 6, ay - 12, 12, 7);
  ctx.fillStyle = '#DE2626';
  ctx.fillRect(act.x - 2, ay - 15, 4, 4);
  ctx.fillStyle = '#ffffff';
  if (act.facing === 'DOWN') {
    ctx.fillRect(act.x - 4, ay - 8, 2, 2);
    ctx.fillRect(act.x + 2, ay - 8, 2, 2);
  } else if (act.facing === 'LEFT') {
    ctx.fillRect(act.x - 5, ay - 8, 2, 2);
  } else if (act.facing === 'RIGHT') {
    ctx.fillRect(act.x + 3, ay - 8, 2, 2);
  }
  if (act.emote) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(act.x - 6, ay - 28, 12, 11);
    ctx.strokeStyle = '#DE2626';
    ctx.lineWidth = 1;
    ctx.strokeRect(act.x - 6, ay - 28, 12, 11);
    ctx.fillStyle = '#DE2626';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(act.emote, act.x, ay - 19);
    ctx.textAlign = 'left';
  }
}

function drawPlayerCutscenePose(pose, tick) {
  const riseLift = pose === 'RISING' ? 4 + Math.sin(tick * 0.25) * 2 : 0;
  const pyPose = py - riseLift;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.beginPath();
  ctx.ellipse(px, py + 9, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (pose === 'RISING') {
    ctx.save();
    ctx.strokeStyle = '#DE2626';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(px, py + 4, 16 + Math.sin(tick * 0.3) * 3, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(px, py - 4, 12, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#000000';
  ctx.fillRect(px - 11, pyPose + 4, 22, 6);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 0.8;
  ctx.strokeRect(px - 11, pyPose + 4, 22, 6);
  ctx.fillStyle = '#000000';
  ctx.fillRect(px - 8, pyPose - 8, 16, 13);
  ctx.fillStyle = '#DE2626';
  ctx.fillRect(px - 8, pyPose + 1, 16, 3);
  ctx.fillStyle = '#000000';
  ctx.fillRect(px - 9, pyPose - 15, 18, 8);
  ctx.fillStyle = '#DE2626';
  ctx.fillRect(px - 4, pyPose - 17, 8, 3);
  ctx.fillRect(px - 6, pyPose - 8, 4, 3);
  ctx.fillRect(px + 2, pyPose - 8, 4, 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px - 5, pyPose - 7, 2, 1);
  ctx.fillRect(px + 3, pyPose - 7, 2, 1);
}

async function bootVanillaEngine() {
  // Data root resolves relative to this module via Engines/JS/config.json (-> root game_data/raw).
  const defaultRawBase = new URL('../../game_data/raw/', import.meta.url);
  let rawRoot = '../../game_data/raw';
  try {
    const cfgResp = await fetch(new URL('./config.json', import.meta.url));
    if (cfgResp.ok) {
      const cfg = await cfgResp.json();
      if (cfg && typeof cfg.raw_data_path === 'string' && cfg.raw_data_path.trim()) {
        rawRoot = cfg.raw_data_path.trim();
      }
    } else {
      console.warn(`[Vanilla Mirror] config.json HTTP ${cfgResp.status}, using default raw_data_path.`);
    }
  } catch (err) {
    console.warn('[Vanilla Mirror] config.json unreadable, using default raw_data_path:', err);
  }
  let rawBase = new URL(rawRoot.endsWith('/') ? rawRoot : rawRoot + '/', import.meta.url);
  if (typeof window !== 'undefined' && window.location && window.location.origin && window.location.origin !== 'null' && rawBase.origin !== window.location.origin) {
    console.error(`[Vanilla Mirror] Blocked cross-origin raw_data_path '${rawBase.href}'. Falling back to same-origin default.`);
    rawBase = defaultRawBase;
  }

  const filesToLoad = [
    { key: 'levels', url: new URL('levels/levels.105.bejson', rawBase).href },
    { key: 'actors', url: new URL('actors/actors.105.bejson', rawBase).href },
    { key: 'actor_stats', url: new URL('actor_stats/actor_stats.105.bejson', rawBase).href },
    { key: 'items', url: new URL('items/items.105.bejson', rawBase).href },
    { key: 'weapons_combat_registry', url: new URL('items/weapons_combat_registry.105a.bejson', rawBase).href },
    { key: 'biomes', url: new URL('biomes/biomes.105.bejson', rawBase).href },
    { key: 'sprites', url: new URL('sprites/sprites_manifest.105a.bejson', rawBase).href },
    { key: 'tiles', url: new URL('tiles/tiles_manifest.105a.bejson', rawBase).href },
    { key: 'audio', url: new URL('audio/audio_manifest.105a.bejson', rawBase).href },
    { key: 'portals', url: new URL('portals/portals.105.bejson', rawBase).href },
    { key: 'events', url: new URL('events/events.105.bejson', rawBase).href },
    { key: 'objects', url: new URL('objects/objects.105.bejson', rawBase).href },
    { key: 'object_rules', url: new URL('object_rules/object_rules.105.bejson', rawBase).href },
    { key: 'dialogs', url: new URL('dialogs/dialogs.105a.bejson', rawBase).href },
    { key: 'quests', url: new URL('quests/quests.105a.bejson', rawBase).href },
    { key: 'world_state', url: new URL('world_state/world_state.105a.bejson', rawBase).href },
    { key: 'triggers', url: new URL('triggers/triggers.105a.bejson', rawBase).href },
    { key: 'cutscenes', url: new URL('cutscenes/cutscenes.105a.bejson', rawBase).href },
    { key: 'chunk', url: new URL('chunks/cave_chunk_0_0.105.bejson', rawBase).href },
    { key: 'ganons_tower_chunk', url: new URL('chunks/ganons_tower_chunk_0_0.105.bejson', rawBase).href },
    { key: 'overworld_sw_sectors', url: new URL('chunks/overworld_sw_sectors.105a.bejson', rawBase).href },
    { key: 'overworld_chunk', url: new URL('chunks/overworld_grid_chunk_0_3.105a.bejson', rawBase).href },
    { key: 'overworld_chunk_0_2', url: new URL('chunks/overworld_grid_chunk_0_2.105a.bejson', rawBase).href },
    { key: 'overworld_chunk_1_2', url: new URL('chunks/overworld_grid_chunk_1_2.105a.bejson', rawBase).href },
    { key: 'overworld_chunk_0_3', url: new URL('chunks/overworld_grid_chunk_0_3.105a.bejson', rawBase).href },
    { key: 'overworld_chunk_1_3', url: new URL('chunks/overworld_grid_chunk_1_3.105a.bejson', rawBase).href },
    { key: 'dim_oot_sectors', url: new URL('chunks/dim_oot_sectors.105a.bejson', rawBase).href },
    { key: 'dim_ww_sectors', url: new URL('chunks/dim_ww_sectors.105a.bejson', rawBase).href },
    { key: 'dim_alttp_sectors', url: new URL('chunks/dim_alttp_sectors.105a.bejson', rawBase).href },
    { key: 'dim_tp_sectors', url: new URL('chunks/dim_tp_sectors.105a.bejson', rawBase).href },
    { key: 'debug_chunk', url: new URL('chunks/debug_chunk_0_0.105.bejson', rawBase).href }
  ];

  assetLoadErrors = [];
  await Promise.all(filesToLoad.map(async (f) => {
    try {
      const resp = await fetch(f.url);
      if (resp.ok) {
        const doc = await resp.json();
        const ok = bejsonGaming.registerDocument(f.key, doc);
        if (!ok) assetLoadErrors.push(`${f.key}: invalid BEJSON document`);
      } else {
        const msg = `${f.key}: HTTP ${resp.status} (${f.url})`;
        assetLoadErrors.push(msg);
        console.error(`[Vanilla Mirror] Failed loading ${msg}`);
      }
    } catch (err) {
      const msg = `${f.key}: ${err && err.message ? err.message : String(err)}`;
      assetLoadErrors.push(msg);
      console.error(`[Vanilla Mirror] Network error loading ${f.url}:`, err);
    }
  }));

  // Hydrate Combat, World State & Dialog engines from BEJSON tables (O(1) Field Map Cache)
  combatEngine.loadFromDocuments(
    bejsonGaming.getDocument('weapons_combat_registry'),
    bejsonGaming.getDocument('items'),
    bejsonGaming.getDocument('actor_stats')
  );
  shadowEngine.syncDefaultsFromCombatEngine();
  worldState.loadFromDocuments(
    bejsonGaming.getDocument('world_state'),
    bejsonGaming.getDocument('quests')
  );
  dialogEngine.loadFromDocument(bejsonGaming.getDocument('dialogs'));
  // Hydrate the BEJSON 105a cutscene director + conditional triggers (was fetched but never used)
  cutsceneVM.loadFromDocuments(
    bejsonGaming.getDocument('cutscenes'),
    bejsonGaming.getDocument('triggers')
  );
  worldState.setCallbacks({
    onGrantRupees: (amt) => {
      shadowEngine.rupees = Math.min(shadowEngine.maxRupees, shadowEngine.rupees + amt);
      sfx.rupee();
    },
    onRunCutscene: (cutsceneSlug) => cutsceneVM.queueCutscene(cutsceneSlug),
    onUnlockItem: (itemSlug) => {
      shadowEngine.unlockYItem(itemSlug, true);
      sfx.chime();
    },
    onResetDebugTrials: () => {
      worldState.resetToDefaults();
      cutsceneVM.resetSession();
      if (typeof shadowEngine.resetUnlockedYItems === 'function') shadowEngine.resetUnlockedYItems();
    },
    onQuestUpdated: (quest, _rt, evtType) => {
      if (evtType === 'COMPLETED' || evtType === 'STAGE_ADVANCED') sfx.chime();
    }
  });
  dialogEngine.setOnChangeListener((snap) => {
    schemaDialogSnap = snap;
    schemaDialogShown = 0;
    renderSchemaDialog();
  });
  ensureSchemaDialogOverlay();
  window.__SS_DEBUG__ = { cutsceneVM, worldState, dialogEngine }; // diagnostics for Playwright/devtools

  // Preload & decode reusable SVG/PNG Sprite Assets from BEJSON sprites_manifest.105a.bejson
  const spriteStats = await bejsonGaming.preloadSvgSpriteCacheAsync();
  console.log(`[Vanilla Mirror] Sprites ready: ${spriteStats.loaded}/${spriteStats.queued} loaded, ${spriteStats.failed} failed.`);
  if (spriteStats.loaded === 0 && assetLoadErrors.length > 0) {
    console.error('[Vanilla Mirror] Zero textures loaded! Serve from repository root via `python3 Engines/JS/launch_js_engine.py`.');
  }

  // Bind frozen BEJSON runtime snapshot for diagnostics
  window.__BEJSON_RUNTIME__ = Object.freeze({
    portals: bejsonGaming.getDocument('portals'),
    events: bejsonGaming.getDocument('events'),
    audio: bejsonGaming.getDocument('audio'),
    sprites: bejsonGaming.getDocument('sprites'),
    svgSpriteCache: bejsonGaming.svgSpriteCache,
    objects: bejsonGaming.getDocument('objects'),
    object_rules: bejsonGaming.getDocument('object_rules'),
    weapons_combat_registry: bejsonGaming.getDocument('weapons_combat_registry'),
    dialogs: bejsonGaming.getDocument('dialogs'),
    quests: bejsonGaming.getDocument('quests'),
    world_state: bejsonGaming.getDocument('world_state'),
    chunks: {
      shadow_cave: bejsonGaming.getDocument('chunk'),
      ganons_tower: bejsonGaming.getDocument('ganons_tower_chunk'),
      overworld_grid: bejsonGaming.getDocument('overworld_chunk'),
      debug_chamber: bejsonGaming.getDocument('debug_chunk')
    }
  });
  setDebugRoom(isDebugMode ? 'debug_chamber' : realWorldLevelSlug);
  requestAnimationFrame(gameLoop);
}

function updatePhysics() {
  if (isGameOver) return;
  tickCount++;
  // Step BEJSON 105a cooperative cutscene VM + ON_MAP_LOAD / ON_TOUCH triggers (React GameViewport parity)
  cutsceneVM.tick(worldState, dialogEngine, cutsceneBridge);
  const inputFrozen = cutsceneVM.isInputLocked() || dialogEngine.isOpen();
  // Balanced movement speed: 2.2 normal walk, 3.2 shift sprint (Zelda ALttP calibrated)
  const speed = keys['shift'] ? 3.2 : 2.2;
  let dx = 0;
  let dy = 0;

  const up = keys['w'] || keys['arrowup'];
  const down = keys['s'] || keys['arrowdown'];
  const left = keys['a'] || keys['arrowleft'];
  const right = keys['d'] || keys['arrowright'];

  if (up) dy -= speed;
  if (down) dy += speed;
  if (left) dx -= speed;
  if (right) dx += speed;

  if (Math.hypot(joystickVector.x, joystickVector.y) > 0.12) {
    dx = joystickVector.x * speed;
    dy = joystickVector.y * speed;
  }

  // Freeze player movement while a locking cutscene or branching dialog is active
  if (inputFrozen) {
    dx = 0;
    dy = 0;
  }

  // 8-directional movement with 4-directional cardinal facing & first-input priority latch
  const isH = Math.abs(dx) > 0.05;
  const isV = Math.abs(dy) > 0.05;
  if (isH && isV) {
    const matchesH = (dx > 0 && playerFacing === 'RIGHT') || (dx < 0 && playerFacing === 'LEFT');
    const matchesV = (dy > 0 && playerFacing === 'DOWN') || (dy < 0 && playerFacing === 'UP');
    if (!matchesH && !matchesV) {
      playerFacing = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'RIGHT' : 'LEFT') : (dy > 0 ? 'DOWN' : 'UP');
    }
  } else if (isH) {
    playerFacing = dx > 0 ? 'RIGHT' : 'LEFT';
  } else if (isV) {
    playerFacing = dy > 0 ? 'DOWN' : 'UP';
  }

  // Hit animation stun delay: attack swing commits player (~0.3s) or player damage stun
  if ((slashAnim && slashAnim.timer > 0) || playerHurtTime > 0) {
    dx = 0;
    dy = 0;
  }

  isMoving = Math.hypot(dx, dy) > 0.1;

  // Active Biome Audio Profile Calculation & Environmental Synth Dispatch
  let activeBiomeSlug = 'dark_grass';
  if (currentLevelSlug === 'debug_chamber') {
    const pTileX = Math.floor(px / tileUnitPx);
    const pTileY = Math.floor(py / tileUnitPx);
    if (pTileX < 32 && pTileY < 32) activeBiomeSlug = 'dark_grass';
    else if (pTileX >= 32 && pTileY < 32) activeBiomeSlug = 'sanctuary_obsidian';
    else if (pTileX < 32 && pTileY >= 32) activeBiomeSlug = 'subterranean_cave';
    else activeBiomeSlug = 'desert_sand';
  } else if (currentLevelSlug === 'ganons_tower') {
    activeBiomeSlug = 'sanctuary_obsidian';
  } else if (currentLevelSlug === 'shadow_cave') {
    activeBiomeSlug = 'subterranean_cave';
  } else if (currentLevelSlug === 'overworld_grid') {
    activeBiomeSlug = 'dark_grass';
  }

  const activeAudioProf = bejsonGaming.getAudioProfileForBiome ? bejsonGaming.getAudioProfileForBiome(activeBiomeSlug) : {
    ambientDroneHz: 65, ambientWaveform: 'triangle', footstepFreq: 220, reverbDecay: 0.8, filterCutoff: 900
  };

  if (isMoving && tickCount % 16 === 0) {
    playBiomeFootstep(activeAudioProf);
  }

  if (tickCount % 30 === 0) {
    updateAmbientBiomeDrone(activeAudioProf);
  }

  // Apply Player Vector Knockback Physics & Friction Decay
  dx += playerKnockback.vx;
  dy += playerKnockback.vy;
  physicsEngine.applyFriction(playerKnockback, 0.85);

  if (swordCooldown > 0) swordCooldown--;
  if (bowCooldown > 0) bowCooldown--;
  if (playerHurtTime > 0) playerHurtTime--;

  // BEJSON-Driven Solid Tile Collision Check (Overworld 64-sector, Shadow Cave, Ganon's Tower & Debug Pillars)
  const isOverworldSolidAt = (testX, testY, halfW = 6, topOff = 2, botOff = 7) => {
    const minC = Math.floor((testX - halfW) / tileUnitPx);
    const maxC = Math.floor((testX + halfW) / tileUnitPx);
    const minR = Math.floor((testY - topOff) / tileUnitPx);
    const maxR = Math.floor((testY + botOff) / tileUnitPx);
    for (let rr = minR; rr <= maxR; rr++) {
      for (let cc = minC; cc <= maxC; cc++) {
        if (currentLevelSlug === 'overworld_grid') {
          const tile = bejsonGaming.getOverworldTile(cc, rr, currentLevelSlug);
          if (tile && tile.solid) return true;
        } else if (currentLevelSlug === 'shadow_cave') {
          const tile = bejsonGaming.getShadowCaveTile(cc, rr);
          if (tile && tile.solid) return true;
        } else if (currentLevelSlug === 'ganons_tower') {
          const tile = bejsonGaming.getGanonsTowerTile(cc, rr);
          if (tile && tile.solid) return true;
        } else if (currentLevelSlug === 'debug_chamber') {
          if (bejsonGaming.isDebugChamberPillarTile(cc, rr)) return true;
        }
      }
    }
    return false;
  };

  // 45° Diagonal Wall-Sliding Vector Math + Solid BEJSON Tile & Prop Collision (sub-stepped)
  const moveSteps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 4));
  const stepDx = dx / moveSteps;
  const stepDy = dy / moveSteps;
  let nextPx = px;
  let nextPy = py;

  for (let s = 0; s < moveSteps; s++) {
    const candX = Math.max(24, Math.min(mapWorldWidth - 24, nextPx + stepDx));
    let blockedX = isOverworldSolidAt(candX, nextPy);
    if (!blockedX) {
      for (const pr of props) {
        if (!pr.destroyed && physicsEngine.checkAABBRaw(candX - 8, nextPy - 8, 16, 16, pr.x - 9, pr.y - 9, 18, 18)) {
          blockedX = true;
          break;
        }
      }
    }
    if (!blockedX) nextPx = candX;

    const candY = Math.max(24, Math.min(mapWorldHeight - 24, nextPy + stepDy));
    let blockedY = isOverworldSolidAt(nextPx, candY);
    if (!blockedY) {
      for (const pr of props) {
        if (!pr.destroyed && physicsEngine.checkAABBRaw(nextPx - 8, candY - 8, 16, 16, pr.x - 9, pr.y - 9, 18, 18)) {
          blockedY = true;
          break;
        }
      }
    }
    if (!blockedY) nextPy = candY;
  }

  px = nextPx;
  py = nextPy;

  // Threshold Doorway Transitions: Shadow Cave <-> Corrupted Hyrule Overworld <-> Ganon's Tower
  if (currentLevelSlug === 'shadow_cave' && py >= 468 && Math.abs(px - 256) < 28) {
    const out = spatialWorldEngine.exitShadowCaveToOverworld();
    setDebugRoom('overworld_grid', out.spawnX, out.spawnY);
  } else if (currentLevelSlug === 'ganons_tower' && py >= 468 && Math.abs(px - 256) < 32) {
    setDebugRoom('overworld_grid', 256, 3912);
  } else if (currentLevelSlug === 'overworld_grid' && Math.abs(px - 1792) < 24 && Math.abs(py - 1784) < 16) {
    const inside = spatialWorldEngine.enterShadowCaveFromOverworld(px, py);
    setDebugRoom('shadow_cave', inside.spawnX, inside.spawnY);
  } else if (currentLevelSlug === 'overworld_grid' && Math.abs(px - 256) < 28 && Math.abs(py - 3792) < 18) {
    setDebugRoom('ganons_tower', 256, 408);
  }

  // Sheathing & Charging Logic
  if (keys['b'] || keys['j'] || keys['z']) {
    bHeldTime++;
    if (!isMoving && bHeldTime >= 120) {
      if (!isSheathed) {
        isSheathed = true;
        sfx.chime();
      }
    } else if (bHeldTime > 25 && !isSheathed) {
      isCharging = true;
    }
  } else {
    if (isCharging && !isSheathed) {
      executeWhirlingBlade();
    }
    bHeldTime = 0;
    isCharging = false;
  }

  // Step inventory lockout timers ($3C sword lockout & $0301 action commit)
  const isSwordBusy = bHeldTime > 0 || isCharging || (slashAnim && slashAnim.timer > 0);
  inventoryState.setSwordLockout(isSwordBusy);
  inventoryState.tickLockouts();

  // Step 10-Slot Ancilla Engine (ALttP $0C4A Parallel Slot Architecture)
  ancillaEngine.updateAll({
    px,
    py,
    onBoomerangStep: (bSlot) => {
      if (bSlot.state && !bSlot.state.returning && isOverworldSolidAt(bSlot.x, bSlot.y, 4, 4, 4)) {
        bSlot.state.returning = true;
        sfx.hit();
      }
      props = props.map(prop => {
        if (!prop.destroyed && prop.type !== 'pedestal' && prop.type !== 'chest' && physicsEngine.checkAABBRaw(bSlot.x - 8, bSlot.y - 8, 16, 16, prop.x - 10, prop.y - 10, 20, 20)) {
          if (prop.type === 'pot') sfx.potBreak();
          else sfx.bushCut();
          spawnDropItem(prop.x, prop.y);
          return { ...prop, destroyed: true };
        }
        return prop;
      });
      droppedItems.forEach(item => {
        if (Math.hypot(item.x - bSlot.x, item.y - bSlot.y) < 24) {
          if (item.type === 'rupee') { sfx.rupee(); shadowEngine.rupees += 5; }
          else if (item.type === 'heart') { sfx.heart(); playerHp = Math.min(playerMaxHp, playerHp + 20); }
          item.timer = 0;
        }
      });
    },
    onArrowStep: (aSlot) => {
      if (isOverworldSolidAt(aSlot.x, aSlot.y, 3, 3, 3)) {
        sfx.hit();
        return true;
      }
      let hit = false;
      const dmg = aSlot.damage || 20;
      const kbForce = aSlot.knockbackForce || 8.0;
      enemies = enemies.map(e => {
        if (e.hp > 0 && physicsEngine.checkAABBRaw(aSlot.x - 4, aSlot.y - 4, 8, 8, e.x - 10, e.y - 10, 20, 20)) {
          hit = true;
          sfx.hit();
          const newHp = Math.max(0, e.hp - dmg);
          if (newHp === 0) spawnDropItem(e.x, e.y);
          const kb = physicsEngine.calculateKnockbackVector(aSlot.x, aSlot.y, e.x, e.y, kbForce);
          return { ...e, hp: newHp, hurtTime: 10, knockback: kb };
        }
        return e;
      });
      return hit;
    }
  });

  // Update Boomerangs (legacy fallback)
  projectilePhysics.updateBoomerangs(px, py, (item) => {
    if (item.type === 'rupee') { sfx.rupee(); shadowEngine.rupees += 5; }
    else if (item.type === 'heart') { sfx.heart(); playerHp = Math.min(playerMaxHp, playerHp + 20); }
  });

  // Update Dropped Item Pickups
  droppedItems = droppedItems.filter(i => {
    i.timer--;
    if (Math.hypot(px - i.x, py - i.y) < 16) {
      if (i.type === 'rupee') { sfx.rupee(); shadowEngine.rupees += 5; }
      else if (i.type === 'heart') { sfx.heart(); playerHp = Math.min(playerMaxHp, playerHp + 20); }
      else sfx.chime();
      return false;
    }
    return i.timer > 0;
  });

  // Update Other Projectiles
  otherProjectiles = otherProjectiles
    .map(p => {
      const nx = p.x + p.vx;
      const ny = p.y + p.vy;
      const nt = p.timer - 1;

      if (p.type === 'bomb' && nt === 0) {
        sfx.hit();
        enemies = enemies.map(e => {
          if (physicsEngine.checkAABBRaw(p.x - 30, p.y - 30, 60, 60, e.x - 10, e.y - 10, 20, 20)) {
            const newHp = Math.max(0, e.hp - 50);
            if (newHp === 0) spawnDropItem(e.x, e.y);
            const kb = physicsEngine.calculateKnockbackVector(p.x, p.y, e.x, e.y, 16.0);
            return { ...e, hp: newHp, hurtTime: 15, knockback: kb };
          }
          return e;
        });
        props = props.map(pr => {
          if (physicsEngine.checkAABBRaw(p.x - 30, p.y - 30, 60, 60, pr.x - 10, pr.y - 10, 20, 20)) {
            spawnDropItem(pr.x, pr.y);
            return { ...pr, destroyed: true };
          }
          return pr;
        });
      }

      if (p.type === 'arrow' || p.type === 'bolt') {
        if (isOverworldSolidAt(nx, ny, 3, 3, 3)) {
          sfx.hit();
          return { ...p, x: nx, y: ny, timer: 0 };
        }
        let hitEnemy = false;
        const dmg = p.damage || 20;
        const kbForce = p.knockbackForce || 8.0;
        enemies = enemies.map(e => {
          if (!hitEnemy && e.hp > 0 && physicsEngine.checkAABBRaw(nx - 4, ny - 4, 8, 8, e.x - 10, e.y - 10, 20, 20)) {
            hitEnemy = true;
            sfx.hit();
            const newHp = Math.max(0, e.hp - dmg);
            if (newHp === 0) spawnDropItem(e.x, e.y);
            const kb = physicsEngine.calculateKnockbackVector(p.x, p.y, e.x, e.y, kbForce);
            return { ...e, hp: newHp, hurtTime: 10, knockback: kb };
          }
          return e;
        });
        if (hitEnemy) return { ...p, x: nx, y: ny, timer: 0 };
      }

      return { ...p, x: nx, y: ny, timer: nt };
    })
    .filter(p => p.timer > 0);

  // Update Enemy AI & Chasing Physics (State-Driven AI Parity: PATROL -> ALERT -> LOCK_ON -> CHARGE -> COOLDOWN)
  enemies = enemies.map(e => {
    if (e.hp <= 0) return e;

    let ex = e.x + e.knockback.vx;
    let ey = e.y + e.knockback.vy;
    physicsEngine.applyFriction(e.knockback, 0.85);

    let state = e.aiState || 'PATROL';
    let timer = e.aiTimer || 0;
    let tx = e.targetX || ex;
    let ty = e.targetY || ey;
    let cvx = e.chargeVx || 0;
    let cvy = e.chargeVy || 0;
    let pvx = e.patrolVx || 0;
    let pvy = e.patrolVy || 0;

    const distToPlayer = Math.hypot(px - ex, py - ey);

    // Taking damage interrupts any active state into HURT knockback stun
    if (e.hurtTime > 0) {
      state = 'HURT';
      timer = e.hurtTime;
    } else if (state === 'HURT') {
      state = 'COOLDOWN';
      timer = 30; // 0.5s recovery post-hurt
    }

    if (state === 'PATROL') {
      // Slow wander pace
      timer--;
      if (timer <= 0) {
        timer = 50 + Math.floor(Math.random() * 40);
        const angle = Math.random() * Math.PI * 2;
        const wanderSpeed = e.type === 'guard' ? 0.6 : 0.4;
        pvx = Math.cos(angle) * wanderSpeed;
        pvy = Math.sin(angle) * wanderSpeed;
      }
      ex += pvx;
      ey += pvy;

      // Stage 1: Awareness detection within 160px
      if (distToPlayer < 160) {
        state = 'ALERT';
        timer = 20; // 20 frames (~0.33s) startled pause with '!'
        pvx = 0; pvy = 0;
      }
    } else if (state === 'ALERT') {
      // Stage 2: Brief stunned awareness pause
      timer--;
      if (timer <= 0) {
        state = 'LOCK_ON';
        timer = 26; // 26 frames (~0.43s) telegraph delay
        // Lock Link's position at start of lock-on
        tx = px;
        ty = py;
      }
    } else if (state === 'LOCK_ON') {
      // Stage 3: Telegraph delay - enemy freezes & aims at locked target position
      // Giving the player ample time to dodge/move!
      timer--;
      if (timer <= 0) {
        state = 'CHARGE';
        timer = 35; // Max blind charge duration (~0.6s)
        const chargeDist = Math.hypot(tx - ex, ty - ey);
        const chargeSpeed = e.type === 'guard' ? 2.6 : 1.8;
        if (chargeDist > 4) {
          cvx = ((tx - ex) / chargeDist) * chargeSpeed;
          cvy = ((ty - ey) / chargeDist) * chargeSpeed;
        } else {
          cvx = 0; cvy = 0;
        }
      }
    } else if (state === 'CHARGE') {
      // Stage 4: Blind straight-line charge (does NOT track player mid-lunge)
      ex += cvx;
      ey += cvy;
      timer--;

      const distToTarget = Math.hypot(tx - ex, ty - ey);
      if (distToTarget < 12 || timer <= 0 || ex < 24 || ex > mapWorldWidth - 24 || ey < 24 || ey > mapWorldHeight - 24) {
        state = 'COOLDOWN';
        timer = 40; // 40 frames (~0.67s) punish opening
        cvx = 0; cvy = 0;
      }

      // Collision with Link during blind charge
      const hitPlayer = physicsEngine.checkAABBRaw(ex - 8, ey - 8, 16, 16, px - 8, py - 8, 16, 16);
      if (hitPlayer && playerHurtTime <= 0 && e.hurtTime <= 0 && !isGameOver) {
        if (!isGodMode) {
          playerHp = Math.max(0, playerHp - (e.attack || (e.type === 'guard' ? 15 : 10)));
          if (playerHp <= 0) {
            isGameOver = true;
          }
        }
        sfx.playerHurt();
        screenEffects.triggerShake(10, 0.35);
        screenEffects.triggerFlash('#DE2626', 0.55, 0.25);
        playerHurtTime = 24; // Invincibility frames (24f parity)
        playerKnockback = physicsEngine.calculateKnockbackVector(ex, ey, px, py, 9.0);
        state = 'COOLDOWN';
        timer = 40;
        cvx = 0; cvy = 0;
      }
    } else if (state === 'COOLDOWN') {
      // Stage 5: Cooldown / exhaustion recovery window (completely vulnerable)
      timer--;
      if (timer <= 0) {
        if (distToPlayer < 140) {
          state = 'ALERT';
          timer = 20;
        } else {
          state = 'PATROL';
          timer = 45;
        }
      }
    }

    // Axis-separated BEJSON solid tile collision for enemies
    let safeEx = e.x;
    let safeEy = e.y;
    const clampedEx = Math.max(20, Math.min(mapWorldWidth - 20, ex));
    if (!isOverworldSolidAt(clampedEx, safeEy, 7, 4, 7)) {
      safeEx = clampedEx;
    } else if (state === 'CHARGE') {
      state = 'COOLDOWN'; timer = 40; cvx = 0; cvy = 0;
    }
    const clampedEy = Math.max(20, Math.min(mapWorldHeight - 20, ey));
    if (!isOverworldSolidAt(safeEx, clampedEy, 7, 4, 7)) {
      safeEy = clampedEy;
    } else if (state === 'CHARGE') {
      state = 'COOLDOWN'; timer = 40; cvx = 0; cvy = 0;
    }

    return {
      ...e,
      x: safeEx,
      y: safeEy,
      aiState: state,
      aiTimer: timer,
      targetX: tx,
      targetY: ty,
      chargeVx: cvx,
      chargeVy: cvy,
      patrolVx: pvx,
      patrolVy: pvy,
      hurtTime: Math.max(0, e.hurtTime - 1)
    };
  });

  screenEffects.update(1 / 60);
}

function render() {
  ctx.fillStyle = '#050204';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const viewportWorldW = canvas.width / zoomScale;
  const viewportWorldH = canvas.height / zoomScale;

  if (currentLevelSlug === 'overworld_grid') {
    spatialWorldEngine.activeDomain = 'OVERWORLD';
    spatialWorldEngine.updateOverworldCameraClamps(px, py);
  } else if (currentLevelSlug === 'shadow_cave') {
    spatialWorldEngine.activeDomain = 'UNDERWORLD';
    spatialWorldEngine.updateUnderworldCameraClamps(px, py);
  } else {
    spatialWorldEngine.activeDomain = 'DEBUG';
    spatialWorldEngine.cameraClamps = {
      minX: 0,
      minY: 0,
      maxX: mapWorldWidth,
      maxY: mapWorldHeight
    };
  }

  const clampMinX = spatialWorldEngine.cameraClamps.minX;
  const clampMinY = spatialWorldEngine.cameraClamps.minY;
  const clampMaxX = Math.max(clampMinX, spatialWorldEngine.cameraClamps.maxX - viewportWorldW);
  const clampMaxY = Math.max(clampMinY, spatialWorldEngine.cameraClamps.maxY - viewportWorldH);

  const camFocusX = cutsceneVM.camera.active ? cutsceneVM.camera.x : px;
  const camFocusY = cutsceneVM.camera.active ? cutsceneVM.camera.y : py;
  let camX = camFocusX - viewportWorldW / 2 + screenEffects.shake.offsetX;
  let camY = camFocusY - viewportWorldH / 2 + screenEffects.shake.offsetY;

  camX = Math.max(clampMinX, Math.min(clampMaxX, camX));
  camY = Math.max(clampMinY, Math.min(clampMaxY, camY));

  ctx.save();
  ctx.scale(zoomScale, zoomScale);
  ctx.translate(-camX, -camY);

  // 1. PASS 1 (BG1): TERRAIN METATILE MATRIX RENDERING (React viewportTerrainRenderer.ts 1:1 Parity)
  const minCol = Math.max(0, Math.floor(camX / tileUnitPx) - 1);
  const maxCol = Math.min(tilesW - 1, Math.ceil((camX + viewportWorldW) / tileUnitPx) + 1);
  const minRow = Math.max(0, Math.floor(camY / tileUnitPx) - 1);
  const maxRow = Math.min(tilesH - 1, Math.ceil((camY + viewportWorldH) / tileUnitPx) + 1);

  const isShadowCave = currentLevelSlug === 'shadow_cave';
  const isGanonsTower = currentLevelSlug === 'ganons_tower';
  const isGothicInterior = isShadowCave || isGanonsTower;
  const isOverworld = currentLevelSlug === 'overworld_grid';
  const shadowCaveWorldObjs = isShadowCave ? bejsonGaming.getLevelWorldObjects('shadow_cave') : [];
  const ganonsTowerWorldObjs = isGanonsTower ? bejsonGaming.getLevelWorldObjects('ganons_tower') : [];
  const overworldWorldObjs = isOverworld ? bejsonGaming.getLevelWorldObjects('overworld_grid') : [];

  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) {
      const tx = c * tileUnitPx;
      const ty = r * tileUnitPx;
      const isBoundary = r === 0 || r === tilesH - 1 || c === 0 || c === tilesW - 1;
      const isSouthExitGap = isGothicInterior && r === tilesH - 1 && c >= 15 && c <= 17;

      if (isBoundary && !isSouthExitGap && !isGothicInterior) {
        ctx.fillStyle = '#1c281e';
        ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
        ctx.fillStyle = '#2d4232';
        ctx.fillRect(tx + 2, ty + 2, tileUnitPx - 4, 12);
        ctx.strokeStyle = '#0f1710';
        ctx.lineWidth = 1;
        ctx.strokeRect(tx, ty, tileUnitPx, tileUnitPx);
      } else if (currentLevelSlug === 'debug_chamber') {
        if (bejsonGaming.isDebugChamberPillarTile(c, r)) {
          ctx.fillStyle = '#52525b';
          ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
          ctx.fillStyle = '#71717a';
          ctx.fillRect(tx + 1, ty + 1, tileUnitPx - 2, 5);
          ctx.fillStyle = '#DE2626';
          ctx.fillRect(tx + 2, ty + 2, tileUnitPx - 4, 2);
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 1;
          ctx.strokeRect(tx + 0.5, ty + 0.5, tileUnitPx - 1, tileUnitPx - 1);
        } else {
          const isHallway = (c >= 30 && c <= 33) || (r >= 30 && r <= 33);
          const alt = (r + c) % 2 === 0;
          if (isHallway) {
            ctx.fillStyle = alt ? '#52525b' : '#3f3f46';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            ctx.strokeStyle = '#27272a';
            ctx.lineWidth = 0.5;
            ctx.strokeRect(tx, ty, tileUnitPx, tileUnitPx);
          } else if (c < 30 && r < 30) {
            ctx.fillStyle = alt ? '#2e7d32' : '#256628';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
          } else if (c > 33 && r < 30) {
            ctx.fillStyle = alt ? '#26262a' : '#1e1e22';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            ctx.strokeStyle = '#333338';
            ctx.lineWidth = 0.5;
            ctx.strokeRect(tx + 1, ty + 1, tileUnitPx - 2, tileUnitPx - 2);
          } else if (c < 30 && r > 33) {
            ctx.fillStyle = alt ? '#3f3f46' : '#27272a';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
          } else {
            ctx.fillStyle = alt ? '#b45309' : '#92400e';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
          }
        }
      } else if (isGothicInterior) {
        const scTile = isGanonsTower
          ? bejsonGaming.getGanonsTowerTile(c, r)
          : bejsonGaming.getShadowCaveTile(c, r);
        const g = scTile ? scTile.ground : 1;
        const alt = (r + c) % 2 === 0;
        if (g === 0) {
          ctx.fillStyle = '#000000';
          ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
          if (((c * 13 + r * 7) % 11) === 0) {
            ctx.fillStyle = '#18181b';
            ctx.fillRect(tx + 4, ty + 6, 4, 1);
          }
        } else if (g === 2) {
          ctx.fillStyle = '#050507';
          ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
          ctx.fillStyle = '#141418';
          ctx.fillRect(tx + 1, ty + 1, tileUnitPx - 2, 11);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
          ctx.fillRect(tx + 1, ty + 1, tileUnitPx - 2, 1.5);
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 1;
          ctx.strokeRect(tx + 0.5, ty + 0.5, tileUnitPx - 1, tileUnitPx - 1);
          if ((c + r * 3) % 5 === 0) {
            const veinPulse = 0.5 + 0.5 * Math.sin(tickCount * 0.05 + c + r);
            ctx.fillStyle = `rgba(222, 38, 38, ${(0.35 + veinPulse * 0.45).toFixed(2)})`;
            ctx.fillRect(tx + 4, ty + 5, 6, 1.5);
            ctx.fillRect(tx + 8, ty + 6, 1.5, 5);
          }
        } else if (g === 3) {
          ctx.fillStyle = alt ? '#15151a' : '#111116';
          ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
          ctx.lineWidth = 0.75;
          ctx.strokeRect(tx + 0.5, ty + 0.5, tileUnitPx - 1, tileUnitPx - 1);
          if ((c === 11 || c === 20 || r === 11 || r === 20) && (c >= 11 && c <= 20 && r >= 11 && r <= 20)) {
            ctx.fillStyle = 'rgba(222, 38, 38, 0.25)';
            ctx.fillRect(tx + 7, ty + 7, 2, 2);
          }
        } else if (g === 4) {
          ctx.fillStyle = '#09090b';
          ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
          ctx.fillStyle = '#991b1b';
          ctx.fillRect(tx + 1, ty, tileUnitPx - 2, tileUnitPx);
          ctx.fillStyle = '#DE2626';
          ctx.fillRect(tx + 3, ty, tileUnitPx - 6, tileUnitPx);
          ctx.fillStyle = '#ffffff';
          if (c === 15) ctx.fillRect(tx + 1, ty, 1.5, tileUnitPx);
          if (c === 16) ctx.fillRect(tx + tileUnitPx - 2.5, ty, 1.5, tileUnitPx);
          if (r % 2 === 0) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
            ctx.fillRect(tx + 4, ty + 7, tileUnitPx - 8, 2);
          }
        } else if (g === 5) {
          ctx.fillStyle = '#0a0a0e';
          ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
          const pulse = 0.55 + 0.45 * Math.sin(tickCount * 0.08 - (Math.abs(c - 16) + Math.abs(r - 16)) * 0.6);
          ctx.fillStyle = `rgba(222, 38, 38, ${(0.45 + pulse * 0.55).toFixed(2)})`;
          ctx.fillRect(tx + 4, ty + 4, 8, 8);
          ctx.fillStyle = `rgba(255, 255, 255, ${(pulse * 0.55).toFixed(2)})`;
          ctx.fillRect(tx + 7, ty + 7, 2, 2);
          ctx.strokeStyle = '#1f1f26';
          ctx.lineWidth = 1;
          ctx.strokeRect(tx + 0.5, ty + 0.5, tileUnitPx - 1, tileUnitPx - 1);
        } else if (g === 6) {
          ctx.fillStyle = '#09090b';
          ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
          ctx.strokeStyle = 'rgba(255,255,255,0.28)';
          ctx.lineWidth = 1;
          ctx.strokeRect(tx + 1.5, ty + 1.5, tileUnitPx - 3, tileUnitPx - 3);
          ctx.fillStyle = '#DE2626';
          ctx.fillRect(tx + 5, ty + 5, 6, 6);
        } else {
          ctx.fillStyle = alt ? '#0d0d11' : '#09090d';
          ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
          ctx.strokeStyle = '#18181f';
          ctx.lineWidth = 0.75;
          ctx.strokeRect(tx + 0.5, ty + 0.5, tileUnitPx - 1, tileUnitPx - 1);
          if (((c * 5 + r * 11) % 13) === 0) {
            ctx.fillStyle = '#1e1e26';
            ctx.fillRect(tx + 3, ty + 4, 5, 2);
          }
        }
      } else {
        // [HOME WORLD] Corrupted Hyrule (Dark World) — 8x8 Overworld Grid (64 Sectors)
        const altGrass = (r + c) % 2 === 0;
        const owTile = bejsonGaming.getOverworldTile(c, r, currentLevelSlug);
        if (owTile) {
          const g = owTile.ground;
          const tileHash = (c * 31 + r * 17) & 15;
          if (g === 1) {
            ctx.fillStyle = altGrass ? '#2b2830' : '#232028';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            ctx.fillStyle = '#383440';
            ctx.fillRect(tx + 1, ty + 1, tileUnitPx - 2, 1);
            ctx.strokeStyle = '#141218';
            ctx.lineWidth = 0.75;
            ctx.strokeRect(tx + 0.5, ty + 0.5, tileUnitPx - 1, tileUnitPx - 1);
            if (tileHash === 3) {
              ctx.fillStyle = 'rgba(222, 38, 38, 0.28)';
              ctx.fillRect(tx + 5, ty + 9, 5, 1);
            }
          } else if (g === 2) {
            ctx.fillStyle = altGrass ? '#2c201c' : '#241a17';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            if (tileHash % 3 === 0) {
              ctx.fillStyle = '#3c2b26';
              ctx.fillRect(tx + 3, ty + 4, 3, 2);
              ctx.fillRect(tx + 10, ty + 11, 2, 2);
            } else if (tileHash % 5 === 0) {
              ctx.fillStyle = '#18100e';
              ctx.fillRect(tx + 6, ty + 8, 3, 2);
            }
          } else if (g === 3) {
            const isMarsh = owTile.biomeSlug === 'weeping_marsh';
            ctx.fillStyle = isMarsh ? '#1c1522' : '#240d14';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            ctx.fillStyle = isMarsh ? '#2c1e34' : '#3d121f';
            ctx.globalAlpha = 0.65;
            ctx.fillRect(tx + 1, ty + 1, tileUnitPx - 2, tileUnitPx - 2);
            ctx.globalAlpha = 1;
            const glint = (Math.floor(tickCount / 24) + c + r) % 4;
            ctx.fillStyle = isMarsh ? '#a78bfa' : '#f87171';
            ctx.globalAlpha = 0.45;
            ctx.fillRect(tx + 2 + glint * 2, ty + 6, 4, 1);
            ctx.globalAlpha = 1;
          } else if (g === 4) {
            const isMarsh = owTile.biomeSlug === 'weeping_marsh';
            ctx.fillStyle = isMarsh ? '#120c18' : '#18070d';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            ctx.fillStyle = isMarsh ? '#1f1428' : '#2b0b15';
            ctx.fillRect(tx, ty + 1, tileUnitPx, tileUnitPx - 2);
            const waveShift = (Math.floor(tickCount / 18) + c + r) % 4;
            ctx.fillStyle = isMarsh ? '#7c3aed' : '#DE2626';
            ctx.globalAlpha = 0.55;
            ctx.fillRect(tx + 2 + waveShift * 2, ty + 4, 5, 1.5);
            ctx.fillRect(tx + ((10 - waveShift * 2) % 10), ty + 11, 5, 1.5);
            ctx.globalAlpha = 1;
          } else if (g === 5) {
            ctx.fillStyle = '#2d2a33';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            ctx.fillStyle = '#403c48';
            ctx.fillRect(tx + 1, ty + 1, tileUnitPx - 2, 3);
            ctx.fillStyle = '#1f1c24';
            ctx.fillRect(tx, ty + 7, tileUnitPx, 1);
            ctx.fillRect(tx, ty + 14, tileUnitPx, 2);
            ctx.strokeStyle = '#09090b';
            ctx.lineWidth = 1;
            ctx.strokeRect(tx + 0.5, ty + 0.5, tileUnitPx - 1, tileUnitPx - 1);
          } else if (g === 6) {
            ctx.fillStyle = '#1f1510';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            ctx.fillStyle = '#33221a';
            ctx.fillRect(tx + 1, ty + 1, tileUnitPx - 2, 4);
            ctx.fillRect(tx + 1, ty + 6, tileUnitPx - 2, 4);
            ctx.fillRect(tx + 1, ty + 11, tileUnitPx - 2, 4);
            ctx.fillStyle = '#120b08';
            ctx.fillRect(tx, ty + 5, tileUnitPx, 1);
            ctx.fillRect(tx, ty + 10, tileUnitPx, 1);
            ctx.fillRect(tx, ty + 15, tileUnitPx, 1);
            ctx.fillStyle = '#71717a';
            ctx.fillRect(tx + 2, ty + 2, 1, 1);
            ctx.fillRect(tx + 13, ty + 7, 1, 1);
            ctx.fillRect(tx + 2, ty + 12, 1, 1);
          } else if (g === 7) {
            ctx.fillStyle = '#5c1111';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            ctx.fillStyle = '#DE2626';
            ctx.fillRect(tx + 2, ty, tileUnitPx - 4, tileUnitPx);
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(tx + 1, ty, 1, tileUnitPx);
            ctx.fillRect(tx + tileUnitPx - 2, ty, 1, tileUnitPx);
          } else if (g === 9) {
            ctx.fillStyle = altGrass ? '#15121a' : '#100e14';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            ctx.fillStyle = '#241f2c';
            ctx.fillRect(tx + 1, ty + 1, tileUnitPx - 2, 1);
            ctx.strokeStyle = '#070609';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(tx + 0.5, ty + 0.5, tileUnitPx - 1, tileUnitPx - 1);
            if (tileHash === 0) {
              ctx.fillStyle = 'rgba(222, 38, 38, 0.45)';
              ctx.fillRect(tx + 6, ty + 7, 4, 1);
            }
          } else if (g === 11) {
            ctx.fillStyle = altGrass ? '#14121b' : '#100e16';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            if (tileHash % 4 === 0) {
              ctx.fillStyle = '#251a28';
              ctx.fillRect(tx + 3, ty + 5, 3, 2);
              ctx.fillRect(tx + 9, ty + 11, 2, 2);
            }
          } else if (g === 12) {
            ctx.fillStyle = altGrass ? '#1d1820' : '#17131a';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            if (tileHash % 3 === 0) {
              ctx.fillStyle = '#2f2432';
              ctx.fillRect(tx + 4, ty + 4, 2, 3);
              ctx.fillRect(tx + 10, ty + 10, 2, 2);
            }
            if (tileHash === 7) {
              ctx.fillStyle = '#991b1b';
              ctx.fillRect(tx + 7, ty + 6, 2, 2);
            }
          } else if (g === 13) {
            ctx.fillStyle = altGrass ? '#17141d' : '#121017';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            if (tileHash % 3 === 0) {
              ctx.fillStyle = '#271a2b';
              ctx.fillRect(tx + 2, ty + 7, 4, 2);
            } else if (tileHash % 5 === 0) {
              ctx.fillStyle = '#0a080e';
              ctx.fillRect(tx + 8, ty + 4, 4, 3);
            }
          } else if (g === 14) {
            ctx.fillStyle = altGrass ? '#1e1b20' : '#18151a';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            if (tileHash % 3 === 0) {
              ctx.fillStyle = '#302a33';
              ctx.fillRect(tx + 4, ty + 5, 2, 1);
              ctx.fillRect(tx + 11, ty + 12, 2, 1);
            }
            if (tileHash === 2) {
              ctx.fillStyle = '#71717a';
              ctx.fillRect(tx + 9, ty + 6, 1, 1);
            }
          } else if (g === 17) {
            ctx.fillStyle = '#110f14';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            ctx.fillStyle = '#231e28';
            ctx.fillRect(tx, ty, tileUnitPx, 4);
            ctx.fillStyle = '#332c3a';
            ctx.fillRect(tx + 1, ty + 4, 6, 5);
            ctx.fillRect(tx + 8, ty + 4, 7, 6);
            ctx.fillStyle = '#1e1922';
            ctx.fillRect(tx + 2, ty + 10, 12, 5);
            ctx.fillStyle = '#070609';
            ctx.fillRect(tx, ty + 14, tileUnitPx, 2);
            ctx.fillRect(tx + 7, ty + 4, 1, 10);
          } else if (g === 18) {
            ctx.fillStyle = '#07050c';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            ctx.fillStyle = '#110a18';
            ctx.fillRect(tx, ty + 2, tileUnitPx, tileUnitPx - 4);
            const surfShift = (Math.floor(tickCount / 16) + c * 2 + r) % 6;
            if ((c + r) % 2 === 0) {
              ctx.fillStyle = 'rgba(222, 38, 38, 0.35)';
              ctx.fillRect(tx + surfShift * 2, ty + 5, 5, 1.5);
            }
            if (tileHash % 4 === 0) {
              ctx.fillStyle = 'rgba(228, 228, 231, 0.25)';
              ctx.fillRect(tx + ((11 - surfShift) % 11), ty + 11, 4, 1);
            }
          } else if (g === 20) {
            ctx.fillStyle = '#1f1d26';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            ctx.fillStyle = '#2e2a36';
            ctx.fillRect(tx + 1, ty + 1, 6, 6);
            ctx.fillRect(tx + 9, ty + 1, 6, 6);
            ctx.fillRect(tx + 1, ty + 9, 10, 6);
            ctx.fillRect(tx + 13, ty + 9, 2, 6);
            ctx.fillStyle = '#474152';
            ctx.fillRect(tx + 1, ty + 1, 6, 1);
            ctx.fillRect(tx + 9, ty + 1, 6, 1);
            ctx.fillRect(tx + 1, ty + 9, 10, 1);
            ctx.fillStyle = '#09090b';
            ctx.fillRect(tx, ty + 7, tileUnitPx, 1);
            ctx.fillRect(tx, ty + 15, tileUnitPx, 1);
            ctx.fillRect(tx + 7, ty, 1, 8);
            ctx.fillRect(tx + 11, ty + 8, 1, 8);
          } else if (g === 21) {
            ctx.fillStyle = '#0c0b10';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            ctx.fillStyle = '#2d2a36';
            ctx.fillRect(tx + 1, ty + 1, 6, 9);
            ctx.fillRect(tx + 9, ty + 1, 6, 9);
            ctx.fillStyle = '#524c5e';
            ctx.fillRect(tx + 1, ty + 1, 6, 2);
            ctx.fillRect(tx + 9, ty + 1, 6, 2);
            ctx.fillStyle = '#1e1b24';
            ctx.fillRect(tx, ty + 10, tileUnitPx, 6);
            ctx.fillStyle = '#DE2626';
            ctx.fillRect(tx, ty + 12, tileUnitPx, 2);
          } else if (g === 22) {
            ctx.fillStyle = '#0c0b10';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            if (owTile.solid) {
              ctx.fillStyle = '#2a0f12';
              ctx.fillRect(tx + 1, ty + 2, tileUnitPx - 2, tileUnitPx - 2);
              ctx.fillStyle = '#140709';
              ctx.fillRect(tx + 5, ty + 2, 1, tileUnitPx - 2);
              ctx.fillRect(tx + 10, ty + 2, 1, tileUnitPx - 2);
              ctx.fillStyle = '#52525b';
              ctx.fillRect(tx + 1, ty + 6, tileUnitPx - 2, 2);
              ctx.fillRect(tx + 1, ty + 12, tileUnitPx - 2, 2);
              ctx.fillStyle = '#DE2626';
              ctx.fillRect(tx, ty, tileUnitPx, 2);
            } else {
              ctx.fillStyle = '#050507';
              ctx.fillRect(tx + 1, ty, tileUnitPx - 2, tileUnitPx);
              ctx.fillStyle = '#991b1b';
              ctx.fillRect(tx + 3, ty + 5, tileUnitPx - 6, tileUnitPx - 5);
              ctx.fillStyle = '#DE2626';
              ctx.fillRect(tx + 5, ty + 8, tileUnitPx - 10, 4);
            }
          } else if (g === 23) {
            ctx.fillStyle = '#110d1a';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            ctx.fillStyle = '#1e172c';
            ctx.fillRect(tx + 1, ty + 1, tileUnitPx - 2, 5);
            ctx.fillRect(tx + 1, ty + 8, tileUnitPx - 2, 5);
            ctx.fillStyle = '#07050c';
            ctx.fillRect(tx, ty + 6, tileUnitPx, 1);
            ctx.fillRect(tx, ty + 14, tileUnitPx, 2);
          } else if (g === 24) {
            ctx.fillStyle = '#1d1b22';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            ctx.fillStyle = '#322d3a';
            ctx.fillRect(tx + 1, ty + 1, 7, 6);
            ctx.fillRect(tx + 10, ty + 2, 5, 5);
            ctx.fillRect(tx + 1, ty + 9, 5, 6);
            ctx.fillRect(tx + 8, ty + 9, 7, 5);
            ctx.fillStyle = '#5c141c';
            ctx.fillRect(tx + 2, ty + 1, 4, 2);
            ctx.fillRect(tx + 9, ty + 8, 5, 2);
            ctx.fillStyle = '#0c0b10';
            ctx.fillRect(tx, ty + 7, tileUnitPx, 1);
            ctx.fillRect(tx, ty + 15, tileUnitPx, 1);
          } else if (g === 25) {
            ctx.fillStyle = altGrass ? '#24212b' : '#1d1a24';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            ctx.strokeStyle = '#121018';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(tx + 1.5, ty + 1.5, tileUnitPx - 3, tileUnitPx - 3);
            if (tileHash % 3 === 0) {
              ctx.fillStyle = '#6b141c';
              ctx.fillRect(tx + 2, ty + 12, 3, 2);
            }
          } else if (g === 26) {
            ctx.fillStyle = altGrass ? '#171219' : '#120e14';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            if (tileHash % 3 === 0) {
              ctx.fillStyle = '#451218';
              ctx.fillRect(tx + 3, ty + 5, 4, 2);
              ctx.fillRect(tx + 9, ty + 11, 3, 2);
            }
            if (tileHash === 4) {
              ctx.fillStyle = '#DE2626';
              ctx.fillRect(tx + 7, ty + 7, 2, 1);
            }
          } else if (g === 27) {
            ctx.fillStyle = altGrass ? '#19141d' : '#141018';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            ctx.fillStyle = '#DE2626';
            ctx.fillRect(tx + 3, ty + 4, 2, 2);
            ctx.fillRect(tx + 11, ty + 10, 2, 2);
            ctx.fillStyle = '#d4d4d8';
            ctx.fillRect(tx + 9, ty + 4, 2, 2);
            if (tileHash % 2 === 0) {
              ctx.fillStyle = '#4c1d24';
              ctx.fillRect(tx + 4, ty + 6, 1, 3);
            }
          } else {
            ctx.fillStyle = altGrass ? '#16121b' : '#120f17';
            ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
            if ((c * 7 + r * 13) % 5 === 0) {
              ctx.fillStyle = '#241a29';
              ctx.fillRect(tx + 4, ty + 6, 2, 2);
              ctx.fillRect(tx + 10, ty + 11, 2, 2);
            }
            if ((c * 11 + r * 19) % 19 === 0) {
              ctx.fillStyle = 'rgba(222, 38, 38, 0.32)';
              ctx.fillRect(tx + 7, ty + 8, 2, 1);
            }
          }

          // Overworld Decor Overlays
          const dec = owTile.decor;
          if (dec === 8) {
            ctx.fillStyle = '#0c0b10';
            ctx.fillRect(tx + 3, ty + 9, 10, 6);
            ctx.fillStyle = '#3f3f46';
            ctx.fillRect(tx + 2, ty + 7, 12, 3);
            const flicker = (tickCount + c * 3) % 10 < 5;
            ctx.fillStyle = '#DE2626';
            ctx.fillRect(tx + 4, ty + (flicker ? 2 : 3), 8, 5);
            ctx.fillStyle = '#f97316';
            ctx.fillRect(tx + 5, ty + (flicker ? 3 : 2), 6, 4);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(tx + 7, ty + 4, 2, 3);
          } else if (dec === 16) {
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.fillRect(tx + 2, ty + 13, 12, 3);
            ctx.fillStyle = '#231618';
            ctx.fillRect(tx + 6, ty + 11, 4, 5);
            ctx.fillStyle = '#14101a';
            ctx.fillRect(tx + 2, ty + 8, 12, 5);
            ctx.fillStyle = '#231828';
            ctx.fillRect(tx + 3, ty + 4, 10, 5);
            ctx.fillStyle = '#381e2c';
            ctx.fillRect(tx + 5, ty + 1, 6, 4);
          } else if (dec === 39) {
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.fillRect(tx + 2, ty + 13, 12, 3);
            ctx.fillStyle = '#1f0e10';
            ctx.fillRect(tx + 6, ty + 11, 4, 5);
            ctx.fillStyle = '#160d14';
            ctx.fillRect(tx + 2, ty + 8, 12, 5);
            ctx.fillStyle = '#451218';
            ctx.fillRect(tx + 3, ty + 4, 10, 5);
            ctx.fillStyle = '#991b1b';
            ctx.fillRect(tx + 5, ty + 1, 6, 4);
            ctx.fillStyle = '#DE2626';
            ctx.fillRect(tx + 7, ty + 1, 2, 2);
          } else if (dec === 15) {
            ctx.fillStyle = '#140f16';
            ctx.fillRect(tx + 2, ty + 3, 12, 11);
            ctx.fillStyle = '#291a26';
            ctx.fillRect(tx + 3, ty + 2, 10, 9);
            ctx.fillStyle = '#7f1d1d';
            ctx.fillRect(tx + 5, ty + 4, 3, 2);
            ctx.fillRect(tx + 9, ty + 6, 2, 2);
          } else if (dec === 19) {
            ctx.fillStyle = '#7f1d1d';
            ctx.fillRect(tx + 5, ty + 5, 6, 6);
            ctx.fillStyle = '#DE2626';
            ctx.fillRect(tx + 6, ty + 4, 4, 8);
            ctx.fillRect(tx + 4, ty + 6, 8, 4);
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(tx + 7, ty + 7, 2, 2);
          } else if (dec === 28) {
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.fillRect(tx + 3, ty + 13, 10, 2);
            ctx.fillStyle = '#1f1d24';
            ctx.fillRect(tx + 6, ty + 5, 4, 10);
            ctx.fillStyle = '#332f3a';
            ctx.fillRect(tx + 3, ty + 3, 4, 2);
            ctx.fillRect(tx + 9, ty + 2, 5, 2);
            ctx.fillRect(tx + 2, ty + 6, 4, 2);
            ctx.fillRect(tx + 10, ty + 6, 3, 2);
          } else if (dec === 29) {
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.fillRect(tx + 3, ty + 13, 10, 3);
            ctx.fillStyle = '#322f3a';
            ctx.fillRect(tx + 4, ty + 3, 8, 12);
            ctx.fillStyle = '#474252';
            ctx.fillRect(tx + 3, ty + 2, 10, 3);
            ctx.fillRect(tx + 3, ty + 12, 10, 3);
            ctx.fillStyle = '#7f1d1d';
            ctx.fillRect(tx + 5, ty + 5, 3, 4);
          } else if (dec === 30) {
            ctx.fillStyle = '#170f14';
            ctx.fillRect(tx + 1, ty + 3, 14, 11);
            ctx.fillStyle = '#331c24';
            ctx.fillRect(tx + 2, ty + 4, 12, 8);
            ctx.fillStyle = '#DE2626';
            ctx.fillRect(tx + 4, ty + 5, 2, 2);
            ctx.fillRect(tx + 10, ty + 8, 2, 2);
            ctx.fillRect(tx + 7, ty + 10, 1, 1);
          } else if (dec === 31) {
            const sway = Math.floor((tickCount + c * 9) / 28) % 2;
            ctx.fillStyle = '#3f2e3b';
            ctx.fillRect(tx + 3 + sway, ty + 5, 1, 9);
            ctx.fillRect(tx + 8, ty + 4, 1, 10);
            ctx.fillRect(tx + 12 - sway, ty + 6, 1, 8);
            ctx.fillStyle = '#7f1d1d';
            ctx.fillRect(tx + 3 + sway, ty + 4, 2, 3);
            ctx.fillRect(tx + 12 - sway, ty + 5, 2, 3);
          } else if (dec === 32) {
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.fillRect(tx + 2, ty + 12, 12, 3);
            ctx.fillStyle = '#27242e';
            ctx.fillRect(tx + 2, ty + 5, 12, 9);
            ctx.fillStyle = '#3c3745';
            ctx.fillRect(tx + 3, ty + 4, 9, 6);
            ctx.fillStyle = '#524b5e';
            ctx.fillRect(tx + 4, ty + 4, 4, 2);
          } else if (dec === 33) {
            ctx.fillStyle = '#18181b';
            ctx.fillRect(tx + 7, ty + 5, 2, 10);
            ctx.fillRect(tx + 5, ty + 13, 6, 2);
            ctx.fillRect(tx + 5, ty + 3, 6, 2);
            const flick = (tickCount + c * 5 + r * 3) % 12 < 6;
            ctx.fillStyle = 'rgba(222, 38, 38, 0.34)';
            ctx.beginPath();
            ctx.arc(tx + 8, ty + 5, flick ? 12 : 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#DE2626';
            ctx.fillRect(tx + 6, ty + 4, 4, 4);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(tx + 7, ty + 5, 2, 2);
          } else if (dec === 34) {
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.fillRect(tx + 3, ty + 13, 10, 3);
            ctx.fillStyle = '#1f1d24';
            ctx.fillRect(tx + 4, ty + 2, 8, 12);
            ctx.fillStyle = '#3f3a47';
            ctx.fillRect(tx + 5, ty + 1, 6, 2);
            const pulse = Math.sin(tickCount * 0.08 + c) > 0;
            ctx.fillStyle = pulse ? '#DE2626' : '#991b1b';
            ctx.fillRect(tx + 7, ty + 4, 2, 7);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(tx + 7, ty + 5, 2, 2);
          } else if (dec === 35) {
            ctx.fillStyle = '#24140e';
            ctx.fillRect(tx + 2, ty + 4, 3, 11);
            ctx.fillRect(tx + 11, ty + 4, 3, 11);
            ctx.fillStyle = '#3d2219';
            ctx.fillRect(tx, ty + 6, tileUnitPx, 2);
            ctx.fillRect(tx, ty + 11, tileUnitPx, 2);
            ctx.fillStyle = '#71717a';
            ctx.fillRect(tx + 3, ty + 6, 1, 2);
            ctx.fillRect(tx + 12, ty + 11, 1, 2);
          } else if (dec === 36) {
            const bob = Math.floor((tickCount + c * 11) / 30) % 2;
            ctx.fillStyle = '#271e2b';
            ctx.fillRect(tx + 3, ty + 5 + bob, 6, 5);
            ctx.fillRect(tx + 9, ty + 9 - bob, 5, 4);
            ctx.fillStyle = '#DE2626';
            ctx.fillRect(tx + 5, ty + 6 + bob, 2, 2);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(tx + 11, ty + 10 - bob, 1, 1);
          } else if (dec === 37) {
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            ctx.fillRect(tx + 3, ty + 12, 10, 3);
            ctx.fillStyle = '#34313c';
            ctx.fillRect(tx + 4, ty + 4, 8, 9);
            ctx.fillStyle = '#4e4959';
            ctx.fillRect(tx + 5, ty + 3, 6, 2);
            ctx.fillStyle = '#18181b';
            ctx.fillRect(tx + 6, ty + 6, 4, 1);
            ctx.fillRect(tx + 6, ty + 9, 3, 1);
          } else if (dec === 38) {
            ctx.fillStyle = '#26140e';
            ctx.fillRect(tx + 7, ty + 6, 2, 9);
            ctx.fillStyle = '#3f2218';
            ctx.fillRect(tx + 2, ty + 3, 12, 5);
            ctx.fillStyle = '#DE2626';
            ctx.fillRect(tx + 4, ty + 5, 8, 1);
          } else if (dec === 40) {
            ctx.fillStyle = 'rgba(222,38,38,0.22)';
            ctx.fillRect(tx + 1, ty + 12, 14, 3);
            ctx.fillStyle = '#100e14';
            ctx.fillRect(tx + 2, ty + 4, 12, 10);
            ctx.fillStyle = '#1e1a24';
            ctx.fillRect(tx + 4, ty + 1, 8, 11);
            ctx.fillStyle = '#3b3446';
            ctx.fillRect(tx + 5, ty + 2, 3, 4);
          }
        } else {
          ctx.fillStyle = altGrass ? '#141019' : '#100d15';
          ctx.fillRect(tx, ty, tileUnitPx, tileUnitPx);
          if (((c * 13 + r * 17) % 17) === 0) {
            ctx.fillStyle = '#1f1724';
            ctx.fillRect(tx + 5, ty + 7, 3, 2);
          }
          if (c % 32 === 0 || r % 32 === 0) {
            ctx.strokeStyle = 'rgba(222, 38, 38, 0.16)';
            ctx.lineWidth = 1;
            ctx.strokeRect(tx, ty, tileUnitPx, tileUnitPx);
          }
        }
      }
    }
  }

  // Render Shadow Cave / Ganon's Tower / Overworld Architectural SVG Floor Decals (React 1:1 Parity)
  if (isShadowCave) {
    const ppuState = cutsceneVM.ppu;
    const inCutsceneSigil = cutsceneVM.isCutsceneActive() && ppuState.floorSigilStyle === 'PENTAGRAM';
    const sigilGlow = inCutsceneSigil ? ppuState.floorSigilGlow : 0.88;
    const sigilCandles = inCutsceneSigil ? ppuState.floorSigilLitCandles : 5;
    for (const obj of shadowCaveWorldObjs) {
      if (obj.slug === 'svg_small_pentagram' || obj.slug === 'svg_crimson_banner' || obj.slug === 'svg_bone_chains') {
        const img = bejsonGaming.getSvgSpriteImage(obj.slug);
        const ox = obj.tileX * tileUnitPx + 8;
        const oy = obj.tileY * tileUnitPx + 8;
        if (img) {
          const w = img.naturalWidth || 32;
          const h = img.naturalHeight || 32;
          ctx.save();
          if (obj.slug === 'svg_small_pentagram') {
            ctx.globalAlpha = Math.max(0.25, sigilGlow * 0.9);
          }
          ctx.drawImage(img, Math.round(ox - w / 2), Math.round(oy - h / 2), w, h);
          ctx.restore();
        }
      }
    }
    const bigPentSvg = bejsonGaming.getSvgSpriteImage('svg_ritual_pentagram');
    if (bigPentSvg && sigilGlow > 0.05) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.85, sigilGlow * 0.78);
      ctx.drawImage(bigPentSvg, 256 - 64, 256 - 64, 128, 128);
      ctx.restore();
    }
    cutsceneVM.renderFloorPentagram(ctx, 256, 256, 62, sigilGlow, sigilCandles, '#DE2626', tickCount);
  } else if (isGanonsTower) {
    for (const obj of ganonsTowerWorldObjs) {
      if (obj.slug === 'svg_crimson_banner' || obj.slug === 'svg_bone_chains') {
        const img = bejsonGaming.getSvgSpriteImage(obj.slug);
        const ox = obj.tileX * tileUnitPx + 8;
        const oy = obj.tileY * tileUnitPx + 8;
        if (img) {
          const w = img.naturalWidth || 24;
          const h = img.naturalHeight || 36;
          ctx.drawImage(img, Math.round(ox - w / 2), Math.round(oy - h / 2), w, h);
        }
      }
    }
    const nexusX = 256;
    const nexusY = 280;
    const pulse = 0.55 + 0.45 * Math.sin(tickCount * 0.06);
    const pedestals = [
      { x: 184, y: 232 },
      { x: 328, y: 232 },
      { x: 184, y: 328 },
      { x: 328, y: 328 }
    ];
    ctx.save();
    for (const ped of pedestals) {
      ctx.strokeStyle = `rgba(222, 38, 38, ${(0.28 + pulse * 0.25).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(nexusX, nexusY);
      ctx.lineTo(ped.x, ped.y);
      ctx.stroke();
    }
    const riftGrad = ctx.createRadialGradient(nexusX, nexusY, 4, nexusX, nexusY, 46);
    riftGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.35 + pulse * 0.25).toFixed(2)})`);
    riftGrad.addColorStop(0.28, `rgba(245, 158, 11, ${(0.45 + pulse * 0.25).toFixed(2)})`);
    riftGrad.addColorStop(0.62, `rgba(222, 38, 38, ${(0.38 + pulse * 0.25).toFixed(2)})`);
    riftGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = riftGrad;
    ctx.beginPath();
    ctx.arc(nexusX, nexusY, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(222, 38, 38, ${(0.6 + pulse * 0.3).toFixed(2)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(nexusX, nexusY, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(245, 158, 11, ${(0.5 + pulse * 0.35).toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(nexusX, nexusY, 22, tickCount * 0.03, tickCount * 0.03 + Math.PI * 1.45);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.arc(nexusX, nexusY, 10, -tickCount * 0.05, -tickCount * 0.05 + Math.PI * 1.2);
    ctx.stroke();
    ctx.restore();
  } else if (isOverworld) {
    const caveX = 112 * tileUnitPx + 8;
    const caveY = 112 * tileUnitPx + 8;
    const caveSvg = bejsonGaming.getSvgSpriteImage('svg_ow_cave_arch');
    if (caveSvg) {
      ctx.drawImage(caveSvg, Math.round(caveX - 36), Math.round(caveY - 38), 72, 52);
    } else {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(caveX - 32, caveY - 28, 64, 40);
      ctx.fillStyle = '#09090b';
      ctx.fillRect(caveX - 14, caveY - 8, 28, 22);
    }

    const twrX = 144 * tileUnitPx + 8;
    const twrY = 111 * tileUnitPx + 8;
    if (twrX > camX - 96 && twrX < camX + viewportWorldW + 96 && twrY > camY - 110 && twrY < camY + viewportWorldH + 96) {
      const towerSvg = bejsonGaming.getSvgSpriteImage('svg_ganons_tower_gate');
      if (towerSvg) {
        ctx.drawImage(towerSvg, Math.round(twrX - 56), Math.round(twrY - 76), 112, 96);
      } else {
        ctx.fillStyle = '#09090b';
        ctx.fillRect(twrX - 44, twrY - 64, 88, 76);
        ctx.strokeStyle = '#DE2626';
        ctx.lineWidth = 2;
        ctx.strokeRect(twrX - 44, twrY - 64, 88, 76);
      }
      const portalPulse = 0.5 + 0.5 * Math.sin(tickCount * 0.08);
      ctx.save();
      const pGrad = ctx.createRadialGradient(twrX, twrY + 12, 2, twrX, twrY + 12, 24);
      pGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.35 + portalPulse * 0.3).toFixed(2)})`);
      pGrad.addColorStop(0.5, `rgba(222, 38, 38, ${(0.45 + portalPulse * 0.3).toFixed(2)})`);
      pGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(twrX, twrY + 12, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 2. CONSTRUCT 2.5D Y-SORTED DRAW QUEUE (TOP-TO-BOTTOM DEPTH SORTING)
  const renderQueue = [];

  if (isShadowCave) {
    let lightIdx = 0;
    for (const obj of shadowCaveWorldObjs) {
      if (
        obj.slug === 'svg_small_pentagram' ||
        obj.slug === 'svg_crimson_banner' ||
        obj.slug === 'svg_bone_chains' ||
        obj.slug === 'svg_dark_mirror_portal'
      ) {
        continue;
      }
      const ox = obj.tileX * tileUnitPx + 8;
      const oy = obj.tileY * tileUnitPx + 8;
      const isLight = obj.category === 'LIGHT_SOURCE';
      renderQueue.push({
        sortY: oy + 6,
        type: 'prop',
        data: {
          id: obj.uuid,
          x: ox,
          y: oy,
          type: 'svg_lair_prop',
          svgSlug: obj.slug,
          isLight,
          lightIndex: isLight ? lightIdx++ : -1,
          destroyed: false
        }
      });
    }
  } else if (isGanonsTower) {
    let towerLightIdx = 0;
    for (const obj of ganonsTowerWorldObjs) {
      if (
        obj.slug === 'svg_crimson_banner' ||
        obj.slug === 'svg_bone_chains' ||
        obj.slug === 'svg_dark_mirror_portal'
      ) {
        continue;
      }
      const ox = obj.slug === 'svg_ganon_throne' ? 256 : obj.tileX * tileUnitPx + 8;
      const oy = obj.tileY * tileUnitPx + 8;
      const isLight = obj.category === 'LIGHT_SOURCE';
      renderQueue.push({
        sortY: obj.slug === 'svg_ganon_throne' ? oy + 4 : oy + 6,
        type: 'prop',
        data: {
          id: obj.uuid,
          x: ox,
          y: oy,
          type: 'svg_lair_prop',
          svgSlug: obj.slug,
          isLight,
          lightIndex: isLight ? towerLightIdx++ : -1,
          destroyed: false
        }
      });
    }
    renderQueue.push({ sortY: 124, type: 'ganon', data: { x: 256, y: 112 } });
  } else if (isOverworld) {
    let owLightIdx = 0;
    for (const obj of overworldWorldObjs) {
      if (
        obj.slug === 'svg_ow_cave_arch' ||
        obj.slug === 'svg_ow_ruin_archway' ||
        obj.slug === 'svg_ganons_tower_gate'
      ) {
        continue;
      }
      const ox = obj.tileX * tileUnitPx + 8;
      const oy = obj.tileY * tileUnitPx + 8;
      if (ox < camX - 64 || ox > camX + viewportWorldW + 64 || oy < camY - 64 || oy > camY + viewportWorldH + 64) {
        continue;
      }
      const isLight = obj.category === 'LIGHT_SOURCE';
      renderQueue.push({
        sortY: oy + 6,
        type: 'prop',
        data: {
          id: obj.uuid,
          x: ox,
          y: oy,
          type: 'svg_lair_prop',
          svgSlug: obj.slug,
          isLight,
          lightIndex: isLight ? owLightIdx++ : -1,
          destroyed: false
        }
      });
    }
  }

  props.forEach(pr => {
    if (!pr.destroyed) renderQueue.push({ sortY: pr.y + 6, type: 'prop', data: pr });
  });

  droppedItems.forEach(item => {
    renderQueue.push({ sortY: item.y, type: 'item', data: item });
  });

  enemies.forEach(e => {
    if (e.hp > 0) renderQueue.push({ sortY: e.y + 10, type: 'enemy', data: e });
  });

  otherProjectiles.forEach(p => {
    renderQueue.push({ sortY: p.y, type: 'projectile', data: p });
  });

  // 10-Slot Parallel Ancilla Engine Entities & Particles (ALttP $0C4A Parity)
  ancillaEngine.getActiveAncillae().forEach(anc => {
    renderQueue.push({ sortY: anc.y, type: 'ancilla', data: anc });
  });

  projectilePhysics.boomerangs.forEach(b => {
    renderQueue.push({ sortY: b.y, type: 'boomerang', data: b });
  });

  cutsceneVM.getCutsceneActors().forEach(act => {
    renderQueue.push({ sortY: act.y + 10, type: 'cutscene_actor', data: act });
  });
  renderQueue.push({ sortY: py + 8, type: 'player', data: null });

  renderQueue.sort((a, b) => a.sortY - b.sortY);

  // 3. EXECUTE Y-SORTED DRAW PASS
  renderQueue.forEach(item => {
    if (item.type === 'cutscene_actor') {
      drawCutsceneActor(item.data, tickCount);
      return;
    }
    if (item.type === 'prop') {
      const pr = item.data;
      if (pr.x < camX - 64 || pr.x > camX + viewportWorldW + 64 || pr.y < camY - 64 || pr.y > camY + viewportWorldH + 64) return;
      if (pr.type === 'svg_lair_prop') {
        const img = bejsonGaming.getSvgSpriteImage(pr.svgSlug);
        if (img) {
          const w = img.naturalWidth || 32;
          const h = img.naturalHeight || 32;
          ctx.drawImage(img, Math.round(pr.x - w / 2), Math.round(pr.y - h + 10), w, h);
        }
        if (pr.isLight) {
          const flick = ((tickCount + pr.lightIndex * 7) % 10) < 5;
          const fy =
            pr.svgSlug === 'svg_ow_harbor_beacon'
              ? pr.y - 34
              : pr.svgSlug === 'svg_crimson_candelabra'
              ? pr.y - 26
              : pr.svgSlug === 'svg_candle_cluster'
              ? pr.y - 10
              : pr.y - 16;
          const haloR = pr.svgSlug === 'svg_ow_harbor_beacon' ? 28 : 18;
          ctx.save();
          const g = ctx.createRadialGradient(pr.x, fy, 1, pr.x, fy, haloR);
          g.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
          g.addColorStop(0.45, 'rgba(222, 38, 38, 0.30)');
          g.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(pr.x, fy, haloR, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#DE2626';
          ctx.fillRect(Math.round(pr.x - 2), Math.round(fy - (flick ? 5 : 4)), 4, 5);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(pr.x - 1), Math.round(fy - (flick ? 3 : 2)), 2, 2);
          ctx.restore();
        }
      } else if (pr.type === 'pedestal') {
        ctx.fillStyle = '#451a03';
        ctx.fillRect(pr.x - 14, pr.y - 2, 28, 12);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(pr.x - 12, pr.y - 12, 24, 10);
        ctx.strokeStyle = '#DE2626';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(pr.x - 12, pr.y - 12, 24, 10);

        ctx.font = '16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pr.icon || '🪃', pr.x, pr.y - 16);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px monospace';
        ctx.fillText(pr.title || 'ITEM', pr.x, pr.y + 18);
      } else if (pr.type === 'chest') {
        ctx.fillStyle = pr.opened ? '#27272a' : '#78350f';
        ctx.fillRect(pr.x - 11, pr.y - 8, 22, 16);
        ctx.fillStyle = pr.opened ? '#52525b' : '#b45309';
        ctx.fillRect(pr.x - 10, pr.y - 7, 20, pr.opened ? 5 : 14);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(pr.x - 11, pr.y - 8, 22, 16);
        ctx.fillStyle = pr.opened ? '#a1a1aa' : '#DE2626';
        ctx.fillRect(pr.x - 2, pr.y - 1, 4, 4);
        if (pr.title) {
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 7px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(String(pr.title).slice(0, 14), pr.x, pr.y + 16);
        }
      } else if (pr.type === 'pot') {
        ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.arc(pr.x, pr.y + 1, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#d97706'; ctx.beginPath(); ctx.arc(pr.x - 2, pr.y - 1, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#78350f'; ctx.fillRect(pr.x - 7, pr.y - 7, 14, 3);
        ctx.fillStyle = '#fef3c7'; ctx.fillRect(pr.x - 4, pr.y - 6, 3, 2);
      } else {
        ctx.fillStyle = '#14532d'; ctx.beginPath(); ctx.arc(pr.x, pr.y + 2, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#15803d'; ctx.beginPath(); ctx.arc(pr.x - 2, pr.y - 1, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(pr.x - 4, pr.y - 3, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ef4444'; ctx.fillRect(pr.x + 3, pr.y - 2, 2, 2); ctx.fillRect(pr.x - 5, pr.y + 3, 2, 2);
      }
    } else if (item.type === 'item') {
      const drop = item.data;
      if (drop.type === 'rupee') {
        ctx.fillStyle = '#10b981'; ctx.beginPath();
        ctx.moveTo(drop.x, drop.y - 7); ctx.lineTo(drop.x + 5, drop.y); ctx.lineTo(drop.x, drop.y + 7); ctx.lineTo(drop.x - 5, drop.y);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#a7f3d0'; ctx.fillRect(drop.x - 1, drop.y - 4, 2, 4);
      } else if (drop.type === 'heart') {
        ctx.fillStyle = '#DE2626'; ctx.beginPath();
        ctx.arc(drop.x - 3, drop.y - 2, 3, 0, Math.PI * 2); ctx.arc(drop.x + 3, drop.y - 2, 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(drop.x - 6, drop.y - 1); ctx.lineTo(drop.x, drop.y + 6); ctx.lineTo(drop.x + 6, drop.y - 1); ctx.fill();
      } else {
        ctx.fillStyle = '#f59e0b'; ctx.fillRect(drop.x - 2, drop.y - 5, 4, 10);
      }
    } else if (item.type === 'ganon') {
      const gx = item.data ? item.data.x : 256;
      const gy = item.data ? item.data.y : 112;
      const ganonImg = bejsonGaming.getSvgSpriteImage('ganon_sheet');
      if (ganonImg) {
        const meta = bejsonGaming.getSpriteMeta('ganon_sheet');
        const fw = meta ? meta.frameWidth : 48;
        const fh = meta ? meta.frameHeight : 48;
        const frames = Math.max(1, meta ? meta.totalFrames : 8);
        const fIdx = Math.floor(tickCount / 12) % frames;
        ctx.drawImage(ganonImg, fIdx * fw, 0, fw, fh, Math.round(gx - fw / 2), Math.round(gy - fh / 2 - 4), fw, fh);
      } else {
        ctx.fillStyle = '#991b1b'; ctx.fillRect(gx - 20, gy - 10, 40, 30);
        ctx.fillStyle = '#312e81'; ctx.fillRect(gx - 14, gy - 8, 28, 24);
        ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.arc(gx, gy - 16, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ef4444'; ctx.fillRect(gx - 7, gy - 19, 4, 3); ctx.fillRect(gx + 3, gy - 19, 4, 3);
      }
    } else if (item.type === 'enemy') {
      const e = item.data;
      const sheetSlug = e.type === 'slime' ? 'slime_sheet' : 'guard_sheet';
      const enemyImg = bejsonGaming.getSvgSpriteImage(sheetSlug);
      if (enemyImg) {
        const meta = bejsonGaming.getSpriteMeta(sheetSlug);
        const fw = meta ? meta.frameWidth : 32;
        const fh = meta ? meta.frameHeight : 32;
        const frames = Math.max(1, meta ? meta.totalFrames : 4);
        const fIdx = Math.floor(tickCount / 10) % frames;
        ctx.save();
        if (e.hurtTime > 0 && Math.floor(e.hurtTime / 2) % 2 === 0) ctx.globalAlpha = 0.45;
        ctx.drawImage(enemyImg, fIdx * fw, 0, fw, fh, Math.round(e.x - fw / 2), Math.round(e.y - fh / 2 - 2), fw, fh);
        ctx.restore();
      } else if (e.type === 'slime') {
        const squish = Math.sin(tickCount * 0.2) * 2;
        ctx.fillStyle = e.hurtTime > 0 ? '#ffffff' : '#16a34a';
        ctx.beginPath(); ctx.ellipse(e.x, e.y, 11 + squish, 9 - squish, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#86efac'; ctx.fillRect(e.x - 4, e.y - 5, 3, 3);
        ctx.fillStyle = '#000000'; ctx.fillRect(e.x - 5, e.y - 1, 3, 3); ctx.fillRect(e.x + 2, e.y - 1, 3, 3);
      } else {
        ctx.fillStyle = e.hurtTime > 0 ? '#ffffff' : '#2563eb';
        ctx.fillRect(e.x - 10, e.y - 10, 20, 20);
        ctx.fillStyle = '#94a3b8'; ctx.fillRect(e.x - 8, e.y - 14, 16, 8);
        ctx.fillStyle = '#0f172a'; ctx.fillRect(e.x - 6, e.y - 11, 12, 2);
        ctx.fillStyle = '#cbd5e1'; ctx.fillRect(e.x + 10, e.y - 16, 2, 28);
      }
      ctx.fillStyle = '#18181b'; ctx.fillRect(e.x - 12, e.y - 20, 24, 3);
      ctx.fillStyle = '#DE2626'; ctx.fillRect(e.x - 12, e.y - 20, (e.hp / e.maxHp) * 24, 3);

      // State Indicators: ALERT (!), LOCK_ON (pulsing ! & crosshair), COOLDOWN (•••)
      if (e.aiState === 'ALERT') {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath(); ctx.arc(e.x, e.y - 26, 7, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#000000'; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = '#000000'; ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('!', e.x, e.y - 26);
      } else if (e.aiState === 'LOCK_ON') {
        const pulse = (tickCount % 6 < 3);
        ctx.fillStyle = pulse ? '#DE2626' : '#f97316';
        ctx.beginPath(); ctx.arc(e.x, e.y - 26, 7, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('!', e.x, e.y - 26);

        // Red target crosshair at locked (targetX, targetY)
        ctx.strokeStyle = '#DE2626'; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(e.targetX, e.targetY, 6, 0, Math.PI * 2);
        ctx.moveTo(e.targetX - 9, e.targetY); ctx.lineTo(e.targetX + 9, e.targetY);
        ctx.moveTo(e.targetX, e.targetY - 9); ctx.lineTo(e.targetX, e.targetY + 9);
        ctx.stroke();
      } else if (e.aiState === 'COOLDOWN') {
        ctx.fillStyle = '#94a3b8'; ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('•••', e.x, e.y - 24);
      }
    } else if (item.type === 'projectile') {
      const p = item.data;
      if (p.type === 'arrow') {
        ctx.fillStyle = '#ffffff'; ctx.fillRect(p.x - 2, p.y - 2, 5, 5);
      } else if (p.type === 'bomb') {
        ctx.fillStyle = tickCount % 10 < 5 ? '#DE2626' : '#18181b'; ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2); ctx.fill();
      }
    } else if (item.type === 'boomerang') {
      const b = item.data;
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, Math.PI * 2); ctx.fill();
    } else if (item.type === 'ancilla') {
      const anc = item.data;
      if (typeof anc.onRender === 'function') {
        anc.onRender(anc, ctx);
      }
    } else if (item.type === 'player') {
      const facing = playerFacing;
      const isSwordOverBody = facing === 'RIGHT' || facing === 'DOWN';
      const isHurt = playerHurtTime > 0 && Math.floor(playerHurtTime / 3) % 2 === 0;
      const activePose = cutsceneVM.ppu.playerPose;
      if (activePose === 'SITTING_RITUAL' || activePose === 'RISING') {
        drawPlayerCutscenePose(activePose, tickCount);
        return;
      }

      const renderSwordSlash = () => {
        if (slashAnim && slashAnim.timer > 0) {
          const maxT = slashAnim.maxTimer || 14;
          const progress = 1 - slashAnim.timer / maxT;
          const varIdx = slashAnim.variation || 0;

          let baseAngle = Math.PI / 2;
          if (facing === 'UP') baseAngle = -Math.PI / 2;
          if (facing === 'LEFT') baseAngle = Math.PI;
          if (facing === 'RIGHT') baseAngle = 0;

          let sweepSpan = Math.PI * 1.15;
          let extensionBonus = 3;
          if (varIdx === 1) { sweepSpan = Math.PI * 0.9; extensionBonus = 5; }
          else if (varIdx === 2) { sweepSpan = Math.PI * 1.3; extensionBonus = 2; }

          const startAngle = baseAngle - sweepSpan * 0.5;
          const currentSweep = (progress - 0.5) * sweepSpan;
          const currentBladeAngle = baseAngle + currentSweep;

          const bladeLength = 40 + extensionBonus;
          const bladeX = px + Math.cos(currentBladeAngle) * bladeLength;
          const bladeY = py + Math.sin(currentBladeAngle) * bladeLength;

          const trailStartAngle = Math.max(startAngle, currentBladeAngle - Math.PI * 0.55);
          ctx.fillStyle = varIdx === 1 ? 'rgba(255, 255, 255, 0.45)' : 'rgba(222, 38, 38, 0.4)';
          ctx.beginPath(); ctx.arc(px, py, bladeLength + 2, trailStartAngle, currentBladeAngle); ctx.lineTo(px, py); ctx.closePath(); ctx.fill();

          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(bladeX, bladeY); ctx.stroke();
          ctx.strokeStyle = '#DE2626'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(px + Math.cos(currentBladeAngle) * 5, py + Math.sin(currentBladeAngle) * 5); ctx.lineTo(bladeX, bladeY); ctx.stroke();
          ctx.fillStyle = '#ffffff'; ctx.fillRect(bladeX - 1.5, bladeY - 1.5, 3, 3);
        }
      };

      const renderObsidianShield = () => {
        if (isSheathed) {
          if (facing === 'UP') {
            const sW = 12, sH = 15, sX = px - 6, sY = py - 8;
            ctx.fillStyle = '#000000'; ctx.beginPath(); ctx.moveTo(sX, sY); ctx.lineTo(sX + sW, sY); ctx.lineTo(sX + sW, sY + sH - 4); ctx.lineTo(sX + sW / 2, sY + sH); ctx.lineTo(sX, sY + sH - 4); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
            ctx.fillStyle = '#DE2626'; ctx.beginPath(); ctx.moveTo(sX + 2, sY + 3); ctx.lineTo(sX + sW - 2, sY + 3); ctx.lineTo(sX + sW / 2, sY + sH - 3); ctx.closePath(); ctx.fill();
          } else if (facing === 'LEFT' || facing === 'RIGHT') {
            const sX = facing === 'LEFT' ? px - 10 : px + 2, sY = py - 7;
            ctx.fillStyle = '#000000'; ctx.fillRect(sX, sY, 4, 14);
            ctx.fillStyle = '#ffffff'; ctx.fillRect(sX, sY, 1.5, 14);
            ctx.fillStyle = '#DE2626'; ctx.fillRect(sX + 1, sY + 3, 2, 8);
          }
        } else {
          if (facing === 'UP') {
            const sW = 10, sH = 14, sX = px - 14, sY = py - 4;
            ctx.fillStyle = '#000000'; ctx.beginPath(); ctx.moveTo(sX, sY); ctx.lineTo(sX + sW, sY); ctx.lineTo(sX + sW, sY + sH - 3); ctx.lineTo(sX + sW / 2, sY + sH); ctx.lineTo(sX, sY + sH - 3); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.stroke();
            ctx.fillStyle = '#27272a'; ctx.fillRect(sX + 2, sY + 3, sW - 4, 3); ctx.fillRect(sX + 2, sY + 8, sW - 4, 2);
            ctx.fillStyle = '#DE2626'; ctx.fillRect(sX + sW / 2 - 1, sY + 3, 2, 3);
          } else if (facing === 'LEFT' || facing === 'RIGHT') {
            const sX = facing === 'LEFT' ? px - 11 : px + 7, sY = py - 4;
            ctx.fillStyle = '#000000'; ctx.fillRect(sX, sY, 4, 14);
            ctx.fillStyle = '#ffffff'; ctx.fillRect(facing === 'LEFT' ? sX : sX + 2.5, sY, 1.5, 14);
            ctx.fillStyle = '#DE2626'; ctx.fillRect(sX + 1, sY + 3, 2, 8);
          } else {
            const sW = 12, sH = 15, sX = px - 14, sY = py - 3;
            ctx.fillStyle = '#000000'; ctx.beginPath(); ctx.moveTo(sX, sY); ctx.lineTo(sX + sW, sY); ctx.lineTo(sX + sW, sY + sH - 4); ctx.lineTo(sX + sW / 2, sY + sH); ctx.lineTo(sX, sY + sH - 4); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
            ctx.fillStyle = '#DE2626'; ctx.beginPath(); ctx.moveTo(sX + 2, sY + 3); ctx.lineTo(sX + sW - 2, sY + 3); ctx.lineTo(sX + sW / 2, sY + sH - 3); ctx.closePath(); ctx.fill();
          }
        }
      };

      if (facing === 'UP') renderObsidianShield();
      if (!isSwordOverBody) renderSwordSlash();

      // Shadow Link Body (BEJSON shadow_link_sheet with procedural fallback)
      const linkSheet = bejsonGaming.getSvgSpriteImage('shadow_link_sheet');
      if (linkSheet) {
        const meta = bejsonGaming.getSpriteMeta('shadow_link_sheet');
        const fw = meta ? meta.frameWidth : 32;
        const fh = meta ? meta.frameHeight : 32;
        const dirBase = facing === 'DOWN' ? 0 : (facing === 'UP' ? 4 : (facing === 'LEFT' ? 8 : 12));
        const walkOff = isMoving ? (Math.floor(tickCount / 8) % 4) : 0;
        const frameIdx = dirBase + walkOff;
        ctx.save();
        if (isHurt) ctx.globalAlpha = 0.45;
        ctx.drawImage(linkSheet, frameIdx * fw, 0, fw, fh, Math.round(px - fw / 2), Math.round(py - fh / 2 - 2), fw, fh);
        ctx.restore();
      } else {
        ctx.fillStyle = isHurt ? '#ffffff' : '#ffffff';
        ctx.fillRect(px - 7, py + 10, 5, 5); ctx.fillRect(px + 2, py + 10, 5, 5);

        ctx.fillStyle = isHurt ? '#ffffff' : '#1e1e2d';
        ctx.fillRect(px - 9, py - 10, 18, 20);
        ctx.strokeStyle = '#3f3f5a'; ctx.lineWidth = 1; ctx.strokeRect(px - 9, py - 10, 18, 20);

        ctx.fillStyle = '#DE2626'; ctx.fillRect(px - 9, py + 1, 18, 3);
        ctx.fillStyle = '#12121a'; ctx.fillRect(px - 7, py - 14, 14, 8);

        ctx.fillStyle = '#f87171';
        if (facing === 'DOWN') { ctx.fillRect(px - 5, py - 7, 3, 3); ctx.fillRect(px + 2, py - 7, 3, 3); }
        else if (facing === 'LEFT') ctx.fillRect(px - 6, py - 7, 3, 3);
        else if (facing === 'RIGHT') ctx.fillRect(px + 3, py - 7, 3, 3);
      }

      if (facing !== 'UP') renderObsidianShield();
      if (isSwordOverBody) renderSwordSlash();

      if (slashAnim && slashAnim.timer > 0) slashAnim.timer--;
      if (spinAnim && spinAnim.timer > 0) spinAnim.timer--;
    }
  });

  // PASS 3 (BG2): PRIORITY OCCLUSION LAYER (Overhead Arches & Lintels — React 1:1 Parity)
  if (isGothicInterior) {
    const portalArchImg = bejsonGaming.getSvgSpriteImage('svg_dark_mirror_portal');
    if (portalArchImg) {
      ctx.drawImage(portalArchImg, 256 - 24, 444, 48, 56);
    } else {
      ctx.fillStyle = '#09090b';
      ctx.fillRect(256 - 26, 464, 52, 12);
      ctx.strokeStyle = '#DE2626';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(256 - 26, 464, 52, 12);
    }
  } else if (isOverworld) {
    for (const obj of overworldWorldObjs) {
      if (obj.slug === 'svg_ow_ruin_archway') {
        const ox = obj.tileX * tileUnitPx + 8;
        const oy = obj.tileY * tileUnitPx + 8;
        const archImg = bejsonGaming.getSvgSpriteImage('svg_ow_ruin_archway');
        if (archImg) {
          ctx.drawImage(archImg, Math.round(ox - 28), Math.round(oy - 32), 56, 44);
        }
      }
    }

    // Overhead Castle Gatehouse Arch in Sector 0x38
    const gateX = 14 * tileUnitPx;
    const gateY = (224 + 13) * tileUnitPx;
    ctx.fillStyle = '#52525b';
    ctx.fillRect(gateX + 10, gateY + 6, 44, 10);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(gateX + 10, gateY + 15, 44, 2);
    ctx.strokeStyle = '#a1a1aa';
    ctx.lineWidth = 1;
    ctx.strokeRect(gateX + 10.5, gateY + 6.5, 43, 9);
    ctx.fillStyle = '#DE2626';
    ctx.fillRect(gateX + 28, gateY + 7, 8, 7);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(gateX + 31, gateY + 9, 2, 3);
  }

  ctx.restore();

  // PASS 4: DYNAMIC DARKNESS & CANDLELIGHT VEIL (React viewportHudRenderer.ts parity)
  if (isGothicInterior || cutsceneVM.ppu.ambientDarkness > 0.01) {
    const csActive = cutsceneVM.isCutsceneActive();
    const litLights = [];
    if (isShadowCave) {
      const verts = cutsceneVM.getPentagramVertices(256, 256, 62);
      const litCandles = csActive ? cutsceneVM.ppu.floorSigilLitCandles : 5;
      verts.forEach((v, idx) => {
        if (idx < litCandles) litLights.push({ x: v.x, y: v.y - 6, radius: 58, colorHex: '#DE2626' });
      });
      let lightPropIdx = 0;
      for (const obj of shadowCaveWorldObjs) {
        if (obj.category !== 'LIGHT_SOURCE') continue;
        const isLit = !csActive || (lightPropIdx + 5) < cutsceneVM.ppu.ambientLitLights;
        lightPropIdx++;
        if (isLit) {
          litLights.push({
            x: obj.tileX * tileUnitPx + 8,
            y: obj.tileY * tileUnitPx - 4,
            radius: obj.slug === 'svg_skull_brazier' ? 86 : 64,
            colorHex: '#DE2626'
          });
        }
      }
      if (!csActive) litLights.push({ x: px, y: py, radius: 74, colorHex: '#DE2626' });
    } else if (isGanonsTower) {
      litLights.push({ x: 256, y: 110, radius: 104, colorHex: '#f59e0b' });
      litLights.push({ x: 256, y: 280, radius: 86, colorHex: '#DE2626' });
      for (const obj of ganonsTowerWorldObjs) {
        if (obj.category !== 'LIGHT_SOURCE') continue;
        litLights.push({
          x: obj.tileX * tileUnitPx + 8,
          y: obj.tileY * tileUnitPx - 4,
          radius: obj.slug === 'svg_skull_brazier' ? 84 : 68,
          colorHex: '#DE2626'
        });
      }
      litLights.push({ x: px, y: py, radius: 78, colorHex: '#DE2626' });
    }
    const darknessAlpha = csActive && cutsceneVM.ppu.ambientDarkness > 0.01
      ? cutsceneVM.ppu.ambientDarkness
      : isGanonsTower ? 0.36 : isShadowCave ? 0.44 : 0;
    cutsceneVM.renderDynamicLightingMask(
      ctx, canvas.width, canvas.height, camX, camY, zoomScale, litLights, { x: px, y: py }, tickCount, darknessAlpha
    );
  }

  screenEffects.renderCanvasOverlay(ctx, canvas.width, canvas.height);

  // In-Canvas Top HUD Overlay (React -LIFE- Heart Containers & Counters Parity)
  const cW = canvas.width;
  if (!cutsceneVM.shouldHideHud()) {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, cW, 38);
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 37, cW, 1);

  const curItem = inventoryState.getEquippedYItem();
  const yIcon = curItem ? curItem.icon : (activeYItem === 'shadow_crossbow' ? '🎯' : (activeYItem === 'dark_bow' ? '🏹' : '🪃'));
  ctx.strokeStyle = '#DE2626';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(8, 5, 28, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = '14px monospace';
  ctx.fillText(yIcon, 14, 24);

  ctx.font = 'bold 10px monospace';
  ctx.fillStyle = '#34d399';
  ctx.fillText(`💎${shadowEngine.rupees}`, 46, 15);
  ctx.fillStyle = '#a1a1aa';
  ctx.fillText(`💣${shadowEngine.bombs}`, 108, 15);
  ctx.fillStyle = '#f59e0b';
  ctx.fillText(`🏹${shadowEngine.arrows}`, 46, 30);
  ctx.fillStyle = '#eab308';
  ctx.fillText(`🔑${shadowEngine.smallKeys}`, 108, 30);

  // -LIFE- Heart Containers (20 HP per full heart, 10 HP half heart)
  ctx.fillStyle = '#DE2626';
  ctx.font = 'bold 9px monospace';
  ctx.fillText('-LIFE-', cW - 150, 13);
  const totalHearts = Math.ceil(playerMaxHp / 20);
  const fullHearts = Math.floor(playerHp / 20);
  const hasHalfHeart = (playerHp % 20) >= 10;
  const heartStartX = cW - 150;
  const heartStartY = 19;
  for (let i = 0; i < totalHearts; i++) {
    const hX = heartStartX + (i % 8) * 18;
    const hY = heartStartY + Math.floor(i / 8) * 12;
    if (i < fullHearts) {
      ctx.fillStyle = '#DE2626';
      ctx.beginPath();
      ctx.arc(hX + 3, hY + 3, 3, 0, Math.PI * 2);
      ctx.arc(hX + 9, hY + 3, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(hX, hY + 4);
      ctx.lineTo(hX + 6, hY + 11);
      ctx.lineTo(hX + 12, hY + 4);
      ctx.fill();
    } else if (i === fullHearts && hasHalfHeart) {
      ctx.fillStyle = '#f87171';
      ctx.fillRect(hX + 2, hY + 2, 8, 8);
    } else {
      ctx.fillStyle = '#27272a';
      ctx.fillRect(hX + 2, hY + 2, 8, 8);
    }
  }

  if (isGameOver) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
    ctx.fillRect(0, 0, cW, canvas.height);
    ctx.fillStyle = '#DE2626';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER', cW / 2, canvas.height / 2 - 14);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '12px monospace';
    ctx.fillText('PRESS START OR SELECT -> FULL HEAL TO RESPAWN', cW / 2, canvas.height / 2 + 16);
    ctx.textAlign = 'left';
  }

  // On-Canvas Asset Load Diagnostic Banner (prevents silent missing-texture failures)
  if (assetLoadErrors.length > 0 && bejsonGaming.svgSpriteCache.size === 0) {
    ctx.fillStyle = 'rgba(127, 29, 29, 0.92)';
    ctx.fillRect(8, 42, cW - 16, 36);
    ctx.strokeStyle = '#DE2626';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(8, 42, cW - 16, 36);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 9px monospace';
    ctx.fillText(`TEXTURE LOAD FAILED (${assetLoadErrors.length} datasets 404/error)`, 16, 56);
    ctx.fillStyle = '#fca5a5';
    ctx.font = '8px monospace';
    ctx.fillText('Run: python3 Engines/JS/launch_js_engine.py (from repo root)', 16, 70);
  }

  // Bottom HUD Status Bar with O(1) Spatial Sector / Supertile Telemetry
  const spatialSnap = spatialWorldEngine.getTelemetrySnapshot(Math.round(px), Math.round(py));
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, canvas.height - 24, canvas.width, 24);
  ctx.fillStyle = '#DE2626';
  ctx.font = '10px monospace';
  if (currentLevelSlug === 'ganons_tower') {
    ctx.fillText(`GANON'S TOWER [CHAMBER OF RIFTS] | XY:(${Math.round(px)},${Math.round(py)})`, 12, canvas.height - 8);
  } else if (spatialSnap.domain === 'OVERWORLD') {
    ctx.fillText(`CORRUPTED HYRULE SEC ${spatialSnap.sectorHex} (${spatialSnap.sectorCol},${spatialSnap.sectorRow}) | XY:(${Math.round(px)},${Math.round(py)})`, 12, canvas.height - 8);
  } else if (spatialSnap.domain === 'UNDERWORLD') {
    ctx.fillText(`SHADOW CAVE [ST ${spatialSnap.supertileHex} · Q:${spatialSnap.quadrantLabel}] | XY:(${Math.round(px)},${Math.round(py)})`, 12, canvas.height - 8);
  } else {
    ctx.fillText(`DEBUG DOMAIN (${tilesW}x${tilesH}) | XY:(${Math.round(px)},${Math.round(py)})`, 12, canvas.height - 8);
  }
  } // end !shouldHideHud

  // SNES PPU overlay: eyelid wipe, letterbox, echo, scene overlay, banner, HDMA/mosaic (React renderPPUOverlay)
  cutsceneVM.renderPPUOverlay(ctx, canvas.width, canvas.height);
}

function gameLoop() {
  tickSchemaDialogTypewriter();
  updatePhysics();
  render();
  requestAnimationFrame(gameLoop);
}

bootVanillaEngine();
