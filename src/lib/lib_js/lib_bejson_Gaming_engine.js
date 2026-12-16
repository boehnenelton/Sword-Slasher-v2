/**
 * Library:         lib_bejson_Gaming_engine.js
 * Family:          Gaming
 * Module Purpose:  JavaScript Mirror - BEJSON Gaming Specification Engine & Field Map Cache Provider
 * Architecture:    BEJSON 105 game data layout, O(1) column resolution, string sanitization, archetype lookups
 * Version:         3.1.0
 * Release_Version: 300
 * Date:            2026-12-12
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com · boehnenelton2024.pages.dev · github.com/boehnenelton
 * Format_Creator:  Elton Boehnen
 * RELATIONAL_ID:   fbb31187-7f51-4d63-85fe-320b9c179a56
 */

import { bejsonCore } from './lib_bejson_Gaming_core_adapter.js';
import {
  E_GAMING_LEVEL_NOT_FOUND,
  E_GAMING_ITEM_DEFINITION_MISSING
} from './lib_bejson_Gaming_bejson_errors.js';

export class BejsonGamingEngine {
  constructor() {
    this.documents = new Map();
    this.svgSpriteCache = new Map();
    this.spriteMetaCache = new Map();
    this.failedSprites = new Set();
    this.worldObjectsCache = new Map();
    this.shadowCaveChunkCache = null;
    this.ganonsTowerChunkCache = null;
    this.overworldSector38Cache = null;
    this.overworldSectorMapCaches = new Map();
  }

  registerDocument(docKey, doc) {
    if (!doc || typeof doc !== 'object') {
      console.error(`[BEJSON Gaming Engine JS] Rejected null/non-object document '${docKey}'.`);
      return false;
    }
    const sanitization = bejsonCore.validateDocument(doc);
    if (!sanitization.valid) {
      console.error(`[BEJSON Gaming Engine JS] Rejected invalid BEJSON document '${docKey}':`, sanitization.errors);
      return false;
    }
    this.documents.set(docKey, doc);
    bejsonCore.buildFieldMapCache(docKey, doc.Fields);
    if (docKey === 'objects' || docKey === 'levels') this.worldObjectsCache.clear();
    if (docKey === 'chunk' || docKey === 'cave_chunk') this.shadowCaveChunkCache = null;
    if (docKey === 'ganons_tower_chunk') this.ganonsTowerChunkCache = null;
    if (docKey.startsWith('overworld_chunk_')) this.overworldSector38Cache = null;
    if (docKey === 'overworld_sw_sectors' || docKey.startsWith('dim_')) this.overworldSectorMapCaches.clear();
    return true;
  }

  preloadSvgSpriteCache() {
    if (typeof Image === 'undefined') return 0;
    const doc = this.documents.get('sprites');
    if (!doc || !Array.isArray(doc.Values)) return 0;
    let queuedCount = 0;
    for (const row of doc.Values) {
      const slug = String(bejsonCore.getFieldValue('sprites', row, 'spr_slug_code') || '').trim();
      const uri = String(bejsonCore.getFieldValue('sprites', row, 'spr_image_source_data_uri') || '').trim();
      if (!slug || !uri) continue;
      if (this.svgSpriteCache.has(slug)) continue;
      const frameWidth = Number(bejsonCore.getFieldValue('sprites', row, 'spr_frame_width_px')) || 32;
      const frameHeight = Number(bejsonCore.getFieldValue('sprites', row, 'spr_frame_height_px')) || 32;
      const totalFrames = Number(bejsonCore.getFieldValue('sprites', row, 'spr_total_frames_count')) || 1;
      const walkMs = Number(bejsonCore.getFieldValue('sprites', row, 'spr_walk_frame_duration_ms_metric')) || 120;
      const sheetType = String(bejsonCore.getFieldValue('sprites', row, 'spr_animation_sheet_type') || 'STATIC_SINGLE').trim();
      this.spriteMetaCache.set(slug, { slug, frameWidth, frameHeight, totalFrames, walkMs, sheetType });
      const img = new Image();
      img.decoding = 'async';
      img.onerror = (ev) => {
        this.failedSprites.add(slug);
        console.error(`[BEJSON Gaming Engine JS] Sprite texture decode failed for '${slug}':`, ev);
      };
      img.src = uri;
      this.svgSpriteCache.set(slug, img);
      queuedCount++;
    }
    return queuedCount;
  }

  async preloadSvgSpriteCacheAsync(timeoutMs = 4000) {
    const queued = this.preloadSvgSpriteCache();
    if (queued === 0 && this.svgSpriteCache.size === 0) {
      return { queued: 0, loaded: 0, failed: 0 };
    }
    const waits = [];
    for (const [slug, img] of this.svgSpriteCache.entries()) {
      if (img.complete) continue;
      waits.push(new Promise((resolve) => {
        let settled = false;
        const done = () => { if (!settled) { settled = true; resolve(); } };
        const prevLoad = img.onload;
        const prevErr = img.onerror;
        img.onload = (ev) => { if (typeof prevLoad === 'function') prevLoad(ev); done(); };
        img.onerror = (ev) => { if (typeof prevErr === 'function') prevErr(ev); done(); };
        setTimeout(done, timeoutMs);
      }));
    }
    if (waits.length > 0) await Promise.all(waits);
    let loaded = 0;
    let failed = 0;
    for (const [slug, img] of this.svgSpriteCache.entries()) {
      if (img.complete && img.naturalWidth > 0) loaded++;
      else {
        failed++;
        this.failedSprites.add(slug);
      }
    }
    return { queued, loaded, failed };
  }

  getSpriteMeta(slug) {
    return this.spriteMetaCache.get(slug) || null;
  }

  getSvgSpriteImage(slug) {
    const img = this.svgSpriteCache.get(slug);
    if (!img || !img.complete || img.naturalWidth === 0) return null;
    return img;
  }

  isDebugChamberPillarTile(col, row) {
    const pillars = [
      [38, 22],
      [41, 22],
      [41, 25],
      [44, 22]
    ];
    for (const [pillarCol, pillarRow] of pillars) {
      if (col >= pillarCol && col <= pillarCol + 1 && row >= pillarRow && row <= pillarRow + 1) {
        return true;
      }
    }
    return false;
  }

  getShadowCaveTile(col, row) {
    if (col < 0 || col >= 32 || row < 0 || row >= 32) return null;
    if (!this.shadowCaveChunkCache) {
      const ground = Array.from({ length: 32 }, () => Array(32).fill(1));
      const decor = Array.from({ length: 32 }, () => Array(32).fill(0));
      const collision = Array.from({ length: 32 }, () => Array(32).fill(0));
      const docKey = this.documents.has('cave_chunk') ? 'cave_chunk' : 'chunk';
      const doc = this.documents.get(docKey);
      if (doc && Array.isArray(doc.Values) && doc.Values.length > 0) {
        const row0 = doc.Values[0];
        try {
          const gRaw = bejsonCore.getFieldValue(docKey, row0, 'chk_ground_layer_matrix_json');
          const dRaw = bejsonCore.getFieldValue(docKey, row0, 'chk_decor_layer_matrix_json');
          const cRaw = bejsonCore.getFieldValue(docKey, row0, 'chk_collision_bitmask_matrix_json');
          const gMat = gRaw ? JSON.parse(String(gRaw)) : [];
          const dMat = dRaw ? JSON.parse(String(dRaw)) : [];
          const cMat = cRaw ? JSON.parse(String(cRaw)) : [];
          for (let r = 0; r < 32; r++) {
            for (let c = 0; c < 32; c++) {
              ground[r][c] = gMat?.[r]?.[c] ?? 1;
              decor[r][c] = dMat?.[r]?.[c] ?? 0;
              collision[r][c] = cMat?.[r]?.[c] ?? 0;
            }
          }
        } catch (err) {
          console.warn('[BEJSON Gaming Engine JS] Failed parsing shadow cave chunk:', err);
        }
      }
      this.shadowCaveChunkCache = { ground, decor, collision };
    }
    return {
      ground: this.shadowCaveChunkCache.ground[row][col],
      decor: this.shadowCaveChunkCache.decor[row][col],
      solid: this.shadowCaveChunkCache.collision[row][col] === 1
    };
  }

  getGanonsTowerTile(col, row) {
    if (col < 0 || col >= 32 || row < 0 || row >= 32) return null;
    if (!this.ganonsTowerChunkCache) {
      const ground = Array.from({ length: 32 }, () => Array(32).fill(1));
      const decor = Array.from({ length: 32 }, () => Array(32).fill(0));
      const collision = Array.from({ length: 32 }, () => Array(32).fill(0));
      const doc = this.documents.get('ganons_tower_chunk');
      if (doc && Array.isArray(doc.Values) && doc.Values.length > 0) {
        const row0 = doc.Values[0];
        try {
          const gRaw = bejsonCore.getFieldValue('ganons_tower_chunk', row0, 'chk_ground_layer_matrix_json');
          const dRaw = bejsonCore.getFieldValue('ganons_tower_chunk', row0, 'chk_decor_layer_matrix_json');
          const cRaw = bejsonCore.getFieldValue('ganons_tower_chunk', row0, 'chk_collision_bitmask_matrix_json');
          const gMat = gRaw ? JSON.parse(String(gRaw)) : [];
          const dMat = dRaw ? JSON.parse(String(dRaw)) : [];
          const cMat = cRaw ? JSON.parse(String(cRaw)) : [];
          for (let r = 0; r < 32; r++) {
            for (let c = 0; c < 32; c++) {
              ground[r][c] = gMat?.[r]?.[c] ?? 1;
              decor[r][c] = dMat?.[r]?.[c] ?? 0;
              collision[r][c] = cMat?.[r]?.[c] ?? 0;
            }
          }
        } catch (err) {
          console.warn('[BEJSON Gaming Engine JS] Failed parsing ganons_tower_chunk:', err);
        }
      }
      this.ganonsTowerChunkCache = { ground, decor, collision };
    }
    return {
      ground: this.ganonsTowerChunkCache.ground[row][col],
      decor: this.ganonsTowerChunkCache.decor[row][col],
      solid: this.ganonsTowerChunkCache.collision[row][col] === 1
    };
  }

  getOverworldSector38Tile(col, row) {
    if (col < 0 || col >= 32 || row < 224 || row >= 256) return null;
    if (!this.overworldSector38Cache) {
      const ground = Array.from({ length: 32 }, () => Array(32).fill(10));
      const decor = Array.from({ length: 32 }, () => Array(32).fill(0));
      const collision = Array.from({ length: 32 }, () => Array(32).fill(0));
      const quads = [
        { key: 'overworld_chunk_0_2', ox: 0, oy: 0 },
        { key: 'overworld_chunk_1_2', ox: 16, oy: 0 },
        { key: 'overworld_chunk_0_3', ox: 0, oy: 16 },
        { key: 'overworld_chunk_1_3', ox: 16, oy: 16 }
      ];
      for (const quad of quads) {
        const doc = this.documents.get(quad.key);
        if (!doc || !Array.isArray(doc.Values) || !doc.Values.length) continue;
        const row0 = doc.Values[0];
        try {
          const gMat = JSON.parse(String(bejsonCore.getFieldValue(quad.key, row0, 'chk_ground_layer_matrix_json') || '[]'));
          const dMat = JSON.parse(String(bejsonCore.getFieldValue(quad.key, row0, 'chk_decor_layer_matrix_json') || '[]'));
          const cMat = JSON.parse(String(bejsonCore.getFieldValue(quad.key, row0, 'chk_collision_bitmask_matrix_json') || '[]'));
          for (let ly = 0; ly < 16; ly++) {
            for (let lx = 0; lx < 16; lx++) {
              ground[quad.oy + ly][quad.ox + lx] = gMat?.[ly]?.[lx] ?? 10;
              decor[quad.oy + ly][quad.ox + lx] = dMat?.[ly]?.[lx] ?? 0;
              collision[quad.oy + ly][quad.ox + lx] = cMat?.[ly]?.[lx] ?? 0;
            }
          }
        } catch (err) {
          console.warn('[BEJSON Gaming Engine JS] Failed parsing Overworld 0x38 chunk:', quad.key, err);
        }
      }
      this.overworldSector38Cache = { ground, decor, collision };
    }
    const localRow = row - 224;
    return {
      ground: this.overworldSector38Cache.ground[localRow][col],
      decor: this.overworldSector38Cache.decor[localRow][col],
      solid: this.overworldSector38Cache.collision[localRow][col] === 1
    };
  }

  ensureOverworldSectorMapCache(levelSlug = 'overworld_grid') {
    const existing = this.overworldSectorMapCaches.get(levelSlug);
    if (existing) return existing;
    const sectorMap = new Map();
    const keyMap = {
      overworld_grid: 'overworld_sw_sectors',
      dim_oot_overworld: 'dim_oot_sectors',
      dim_ww_overworld: 'dim_ww_sectors',
      dim_alttp_overworld: 'dim_alttp_sectors',
      dim_tp_overworld: 'dim_tp_sectors'
    };
    const chunkDocKey = keyMap[levelSlug];
    const doc = chunkDocKey ? this.documents.get(chunkDocKey) : undefined;
    if (doc && Array.isArray(doc.Values)) {
      for (const row of doc.Values) {
        try {
          const secCol = Number(bejsonCore.getFieldValue(chunkDocKey, row, 'chk_grid_coord_x_index'));
          const secRow = Number(bejsonCore.getFieldValue(chunkDocKey, row, 'chk_grid_coord_y_index'));
          if (Number.isNaN(secCol) || Number.isNaN(secRow)) continue;
          const sectorId = (secRow << 3) | secCol;
          const biomeSlug = String(bejsonCore.getFieldValue(chunkDocKey, row, 'chk_biome_slug_code') || 'dark_grass').trim();
          const title = String(bejsonCore.getFieldValue(chunkDocKey, row, 'chk_sector_display_title') || `Sector 0x${sectorId.toString(16).toUpperCase()}`).trim();
          const gRaw = bejsonCore.getFieldValue(chunkDocKey, row, 'chk_ground_layer_matrix_json');
          const dRaw = bejsonCore.getFieldValue(chunkDocKey, row, 'chk_decor_layer_matrix_json');
          const cRaw = bejsonCore.getFieldValue(chunkDocKey, row, 'chk_collision_bitmask_matrix_json');
          sectorMap.set(sectorId, {
            sectorId,
            col: secCol,
            row: secRow,
            biomeSlug,
            title,
            ground: gRaw ? JSON.parse(String(gRaw)) : [],
            decor: dRaw ? JSON.parse(String(dRaw)) : [],
            collision: cRaw ? JSON.parse(String(cRaw)) : []
          });
        } catch (err) {
          console.warn(`[BEJSON Gaming Engine JS] Failed parsing sector row for ${levelSlug}:`, err);
        }
      }
    }
    this.overworldSectorMapCaches.set(levelSlug, sectorMap);
    return sectorMap;
  }

  getOverworldTile(col, row, levelSlug = 'overworld_grid') {
    if (col < 0 || col >= 256 || row < 0 || row >= 256) return null;
    const secCol = col >> 5;
    const secRow = row >> 5;
    const sectorId = (secRow << 3) | secCol;
    if (levelSlug === 'overworld_grid' && sectorId === 0x38) {
      const s38 = this.getOverworldSector38Tile(col, row);
      return s38 ? { ...s38, biomeSlug: 'citadel_grounds' } : null;
    }
    const cache = this.ensureOverworldSectorMapCache(levelSlug);
    const sec = cache.get(sectorId);
    if (!sec) return null;
    const localCol = col & 31;
    const localRow = row & 31;
    return {
      ground: sec.ground?.[localRow]?.[localCol] ?? 10,
      decor: sec.decor?.[localRow]?.[localCol] ?? 0,
      solid: (sec.collision?.[localRow]?.[localCol] ?? 0) === 1,
      biomeSlug: sec.biomeSlug
    };
  }

  getDocument(docKey) {
    return this.documents.get(docKey);
  }

  getAllDocuments() {
    return this.documents;
  }

  getLevels() {
    const doc = this.documents.get('levels');
    if (!doc || !Array.isArray(doc.Values)) return [];
    return doc.Values.map(row => ({
      uuid: bejsonCore.getFieldValue('levels', row, 'lvl_uuid'),
      slug: bejsonCore.getFieldValue('levels', row, 'lvl_slug_code'),
      title: bejsonCore.getFieldValue('levels', row, 'lvl_display_title'),
      mapSizeTier: bejsonCore.getFieldValue('levels', row, 'lvl_map_size_tier_type') || 'MEDIUM_64X64',
      width: Number(bejsonCore.getFieldValue('levels', row, 'lvl_width_tiles_count')),
      height: Number(bejsonCore.getFieldValue('levels', row, 'lvl_height_tiles_count')),
      tileSize: Number(bejsonCore.getFieldValue('levels', row, 'lvl_tile_unit_size_px')) || 16,
      biomeUuid: bejsonCore.getFieldValue('levels', row, 'lvl_biome_uuid_fk'),
      bgmTrack: bejsonCore.getFieldValue('levels', row, 'lvl_bgm_track_slug_code') || 'ganon_theme',
      victoryType: bejsonCore.getFieldValue('levels', row, 'lvl_victory_condition_type'),
      isEnabled: bejsonCore.getFieldValue('levels', row, 'lvl_is_enabled_flag') !== false
    }));
  }

  isLevelEnabled(slug) {
    const lvl = this.getLevels().find(l => l.slug === slug);
    if (!lvl) return false;
    return lvl.isEnabled !== false && lvl.victoryType !== 'DIMENSION_DISABLED';
  }

  getLevelBySlug(slug) {
    const lvl = this.getLevels().find(l => l.slug === slug);
    if (!lvl) {
      throw new Error(`${E_GAMING_LEVEL_NOT_FOUND}: Level slug '${slug}' not found in BEJSON dataset`);
    }
    return lvl;
  }

  getLevelWorldObjects(levelSlug) {
    if (this.worldObjectsCache.has(levelSlug)) {
      return this.worldObjectsCache.get(levelSlug);
    }
    const doc = this.documents.get('objects');
    const lvl = this.getLevels().find(l => l.slug === levelSlug);
    if (!doc || !lvl || !Array.isArray(doc.Values)) return [];

    const result = doc.Values
      .filter(row => String(bejsonCore.getFieldValue('objects', row, 'obj_lvl_uuid_fk') || '').trim() === lvl.uuid)
      .map(row => {
        const category = String(bejsonCore.getFieldValue('objects', row, 'obj_prop_category_type') || '').trim();
        const displayName = String(bejsonCore.getFieldValue('objects', row, 'obj_display_name') || '').trim();
        return {
          uuid: String(bejsonCore.getFieldValue('objects', row, 'obj_uuid') || ''),
          category,
          type: category,
          slug: String(bejsonCore.getFieldValue('objects', row, 'obj_slug_code') || '').trim(),
          displayName,
          name: displayName,
          tileX: Number(bejsonCore.getFieldValue('objects', row, 'obj_tile_coord_x_index')) || 0,
          tileY: Number(bejsonCore.getFieldValue('objects', row, 'obj_tile_coord_y_index')) || 0,
          solid: Boolean(bejsonCore.getFieldValue('objects', row, 'obj_is_solid_blocking_flag')),
          interactable: Boolean(bejsonCore.getFieldValue('objects', row, 'obj_interaction_evt_uuid_fk'))
        };
      });
    this.worldObjectsCache.set(levelSlug, result);
    return result;
  }

  getPortalsForLevel(levelSlug) {
    const doc = this.documents.get('portals');
    const lvl = this.getLevels().find(l => l.slug === levelSlug);
    if (!doc || !lvl || !Array.isArray(doc.Values)) return [];

    return doc.Values
      .filter(row => {
        const srcUuid = bejsonCore.getFieldValue('portals', row, 'prtl_source_lvl_uuid_fk');
        const activeFlag = bejsonCore.getFieldValue('portals', row, 'prtl_is_active_flag');
        return srcUuid === lvl.uuid && activeFlag !== false;
      })
      .map(row => ({
        uuid: bejsonCore.getFieldValue('portals', row, 'prtl_uuid'),
        slug: bejsonCore.getFieldValue('portals', row, 'prtl_slug_code'),
        sourceTileX: Number(bejsonCore.getFieldValue('portals', row, 'prtl_source_tile_x_index')) || 0,
        sourceTileY: Number(bejsonCore.getFieldValue('portals', row, 'prtl_source_tile_y_index')) || 0,
        targetLevelUuid: bejsonCore.getFieldValue('portals', row, 'prtl_target_lvl_uuid_fk'),
        targetSpawnX: Number(bejsonCore.getFieldValue('portals', row, 'prtl_target_spawn_tile_x_index')) || 0,
        targetSpawnY: Number(bejsonCore.getFieldValue('portals', row, 'prtl_target_spawn_tile_y_index')) || 0,
        isActive: bejsonCore.getFieldValue('portals', row, 'prtl_is_active_flag') !== false
      }));
  }

  getActorsForLevel(levelSlug) {
    const doc = this.documents.get('actors');
    const lvlDoc = this.getLevels().find(l => l.slug === levelSlug);
    if (!doc || !lvlDoc || !Array.isArray(doc.Values)) return [];

    return doc.Values
      .filter(row => bejsonCore.getFieldValue('actors', row, 'actor_lvl_uuid_fk') === lvlDoc.uuid)
      .map(row => {
        let inv = [];
        try {
          const invJson = bejsonCore.getFieldValue('actors', row, 'actor_inventory_item_uuids_json');
          inv = invJson ? JSON.parse(invJson) : [];
        } catch (err) {
          console.warn('[BEJSON Gaming Engine JS] Failed parsing actor inventory JSON:', err);
        }

        return {
          uuid: bejsonCore.getFieldValue('actors', row, 'actor_uuid'),
          role: bejsonCore.getFieldValue('actors', row, 'actor_entity_role_type'),
          state: bejsonCore.getFieldValue('actors', row, 'actor_fsm_lifecycle_state_type'),
          levelUuid: bejsonCore.getFieldValue('actors', row, 'actor_lvl_uuid_fk'),
          statUuid: bejsonCore.getFieldValue('actors', row, 'actor_stat_uuid_fk'),
          archetypeSlug: bejsonCore.getFieldValue('actors', row, 'actor_archetype_slug_code'),
          displayName: bejsonCore.getFieldValue('actors', row, 'actor_display_name'),
          x: Number(bejsonCore.getFieldValue('actors', row, 'actor_current_position_x_px')),
          y: Number(bejsonCore.getFieldValue('actors', row, 'actor_current_position_y_px')),
          facing: bejsonCore.getFieldValue('actors', row, 'actor_facing_direction_type') || 'DOWN',
          hp: Number(bejsonCore.getFieldValue('actors', row, 'actor_current_health_points_count')),
          maxHp: 100,
          attack: Number(bejsonCore.getFieldValue('actors', row, 'actor_override_attack_power_metric')),
          defense: Number(bejsonCore.getFieldValue('actors', row, 'actor_override_defense_rating_metric')),
          inventory: inv
        };
      });
  }

  getItemBySlug(slug) {
    const doc = this.documents.get('items');
    if (!doc) {
      throw new Error(`${E_GAMING_ITEM_DEFINITION_MISSING}: Items document not loaded`);
    }
    const row = doc.Values.find(r => bejsonCore.getFieldValue('items', r, 'item_slug_code') === slug);
    if (!row) {
      throw new Error(`${E_GAMING_ITEM_DEFINITION_MISSING}: Item slug '${slug}' missing from BEJSON items table`);
    }
    return {
      uuid: bejsonCore.getFieldValue('items', row, 'item_uuid'),
      category: bejsonCore.getFieldValue('items', row, 'item_category_type'),
      slug: bejsonCore.getFieldValue('items', row, 'item_slug_code'),
      displayName: bejsonCore.getFieldValue('items', row, 'item_display_name'),
      attackBonus: Number(bejsonCore.getFieldValue('items', row, 'item_attack_bonus_metric')),
      defenseBonus: Number(bejsonCore.getFieldValue('items', row, 'item_defense_bonus_metric')),
      healPotency: Number(bejsonCore.getFieldValue('items', row, 'item_heal_potency_count')),
      colorHex: bejsonCore.getFieldValue('items', row, 'item_color_badge_hex'),
      description: bejsonCore.getFieldValue('items', row, 'item_description_text')
    };
  }

  getBiomes() {
    const doc = this.documents.get('biomes');
    if (!doc || !Array.isArray(doc.Values)) return [];
    return doc.Values.map(row => {
      let audioProf = {
        ambientDroneHz: 65,
        ambientWaveform: 'triangle',
        footstepFreq: 220,
        reverbDecay: 0.8,
        filterCutoff: 900,
        echoIntervalMs: 1200,
        windNoise: 0.15
      };
      try {
        const rawJson = bejsonCore.getFieldValue('biomes', row, 'biome_audio_profile_json');
        if (rawJson) audioProf = JSON.parse(rawJson);
      } catch (err) {
        console.warn('[BEJSON Gaming Engine JS] Failed parsing biome_audio_profile_json:', err);
      }

      let clusterRules = {};
      try {
        const raw = bejsonCore.getFieldValue('biomes', row, 'biome_cluster_rules_json');
        if (raw) clusterRules = JSON.parse(raw);
      } catch (err) {
        console.warn('[BEJSON Gaming Engine JS] Failed parsing biome_cluster_rules_json:', err);
      }

      let scatterRules = {};
      try {
        const raw = bejsonCore.getFieldValue('biomes', row, 'biome_scatter_rules_json');
        if (raw) scatterRules = JSON.parse(raw);
      } catch (err) {
        console.warn('[BEJSON Gaming Engine JS] Failed parsing biome_scatter_rules_json:', err);
      }

      return {
        uuid: bejsonCore.getFieldValue('biomes', row, 'biome_uuid'),
        recordType: bejsonCore.getFieldValue('biomes', row, 'biome_record_type') || 'WorldBiome',
        generationMode: bejsonCore.getFieldValue('biomes', row, 'biome_generation_mode_type') || 'HYBRID',
        climateCategory: bejsonCore.getFieldValue('biomes', row, 'biome_climate_category_type') || 'OVERWORLD',
        slug: bejsonCore.getFieldValue('biomes', row, 'biome_slug_code'),
        displayTitle: bejsonCore.getFieldValue('biomes', row, 'biome_display_title'),
        baseTileUuid: bejsonCore.getFieldValue('biomes', row, 'biome_base_tile_uuid_fk'),
        baseTileSlug: bejsonCore.getFieldValue('biomes', row, 'biome_base_tile_slug_code'),
        clusterRules,
        scatterRules,
        ambientColorHex: bejsonCore.getFieldValue('biomes', row, 'biome_ambient_color_hex') || '#000000',
        audioProfile: audioProf,
        createdUtc: bejsonCore.getFieldValue('biomes', row, 'biome_created_utc_timestamp')
      };
    });
  }

  getBiomeBySlug(slug) {
    const biome = this.getBiomes().find(b => b.slug === slug);
    if (!biome) {
      throw new Error(`Biome slug '${slug}' not found in BEJSON dataset`);
    }
    return biome;
  }

  getAudioProfileForBiome(slug) {
    try {
      return this.getBiomeBySlug(slug).audioProfile;
    } catch (err) {
      console.warn(`[BEJSON Gaming Engine JS] Falling back to default audio profile for biome '${slug}':`, err);
      return {
        ambientDroneHz: 65,
        ambientWaveform: 'triangle',
        footstepFreq: 220,
        reverbDecay: 0.8,
        filterCutoff: 900,
        echoIntervalMs: 1200,
        windNoise: 0.15
      };
    }
  }
}

export const bejsonGaming = new BejsonGamingEngine();
export default bejsonGaming;
