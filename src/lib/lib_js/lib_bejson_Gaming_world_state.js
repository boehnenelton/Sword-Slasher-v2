/**
 * Library:         lib_bejson_Gaming_world_state.js
 * Family:          Gaming
 * Module Purpose:  JavaScript Mirror - BEJSON 105a World State, Bitflag/Storyline Registry, Quest Progression & Condition AST Evaluator
 * Architecture:    SNES-inspired Monotonic Storyline Counter + Bit-Packed Global Flags + 16-bit Room/Sector Masks + Schema Quests
 * Version:         1.0.0
 * Release_Version: 300
 * Date:            2026-12-12
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com · boehnenelton2024.pages.dev · github.com/boehnenelton
 * Format_Creator:  Elton Boehnen
 * RELATIONAL_ID:   7b41c92a-3f55-4b78-9d21-105a00000102
 */

import { bejsonCore } from './lib_bejson_Gaming_core_adapter.js';
import {
  E_GAMING_CONDITION_EVAL_ERROR,
  E_GAMING_QUEST_NOT_FOUND,
  E_GAMING_WORLD_STATE_INVALID
} from './lib_bejson_Gaming_bejson_errors.js';

const STORAGE_KEY = 'ss2_bejson_world_state_v3';

export class WorldStateManager {
  constructor() {
    this.varDefs = new Map();
    this.questDefs = new Map();
    this.storylineStep = 0;
    this.flags = new Map();
    this.masks = new Map();
    this.vars = new Map();
    this.questStates = new Map();
    this.trackedQuestSlug = null;
    this.callbacks = {};
    this.stateVersion = 0;
  }

  setCallbacks(cb) {
    this.callbacks = cb || {};
  }

  getStateVersion() {
    return this.stateVersion;
  }

  loadFromDocuments(worldStateDoc, questsDoc) {
    this.varDefs.clear();
    this.questDefs.clear();
    this.flags.clear();
    this.masks.clear();
    this.vars.clear();
    this.questStates.clear();
    this.storylineStep = 0;
    this.trackedQuestSlug = null;

    if (worldStateDoc && Array.isArray(worldStateDoc.Values)) {
      bejsonCore.buildFieldMapCache('world_state', worldStateDoc.Fields);
      for (const row of worldStateDoc.Values) {
        const keySlug = String(bejsonCore.getFieldValue('world_state', row, 'ws_key_slug') || '').trim();
        if (!keySlug) continue;
        const scope = String(bejsonCore.getFieldValue('world_state', row, 'ws_scope_type') || 'GLOBAL_FLAG');
        const valueType = String(bejsonCore.getFieldValue('world_state', row, 'ws_value_type') || 'BOOLEAN');
        const rawDefault = bejsonCore.getFieldValue('world_state', row, 'ws_default_value_json');
        let parsedDefault = false;
        try {
          parsedDefault = rawDefault !== null && rawDefault !== undefined ? JSON.parse(String(rawDefault)) : false;
        } catch (err) {
          console.warn(`[WorldState JS] Using raw default for '${keySlug}':`, err);
          parsedDefault = rawDefault;
        }
        const rawBit = bejsonCore.getFieldValue('world_state', row, 'ws_bit_index');
        this.varDefs.set(keySlug, {
          uuid: String(bejsonCore.getFieldValue('world_state', row, 'ws_uuid') || ''),
          scope,
          keySlug,
          valueType,
          bitIndex: rawBit !== null && rawBit !== undefined && rawBit !== '' ? Number(rawBit) : null,
          defaultValue: parsedDefault,
          persist: Boolean(bejsonCore.getFieldValue('world_state', row, 'ws_persist_flag')),
          description: String(bejsonCore.getFieldValue('world_state', row, 'ws_description_text') || '')
        });

        if (scope === 'STORYLINE_COUNTER') {
          this.storylineStep = Number(parsedDefault) || 0;
        } else if (scope === 'GLOBAL_FLAG') {
          this.flags.set(keySlug, Boolean(parsedDefault));
        } else if (scope === 'SECTOR_MASK' || scope === 'ROOM_MASK') {
          this.masks.set(keySlug, Number(parsedDefault) & 0xffff);
        } else {
          this.vars.set(keySlug, parsedDefault);
        }
      }
    }

    if (questsDoc && Array.isArray(questsDoc.Values)) {
      bejsonCore.buildFieldMapCache('quests', questsDoc.Fields);
      for (const row of questsDoc.Values) {
        const slug = String(bejsonCore.getFieldValue('quests', row, 'qst_slug_code') || '').trim();
        if (!slug) continue;

        let unlockCond = null;
        try {
          const rawCond = bejsonCore.getFieldValue('quests', row, 'qst_unlock_condition_json');
          unlockCond = rawCond ? JSON.parse(String(rawCond)) : null;
        } catch (err) {
          console.warn(`[WorldState JS] Failed parsing qst_unlock_condition_json for '${slug}':`, err);
        }

        let stages = [];
        try {
          const rawStages = bejsonCore.getFieldValue('quests', row, 'qst_stages_json');
          stages = rawStages ? JSON.parse(String(rawStages)) : [];
        } catch (err) {
          console.warn(`[WorldState JS] Failed parsing qst_stages_json for '${slug}':`, err);
        }

        let rewardPayload = {};
        try {
          const rawReward = bejsonCore.getFieldValue('quests', row, 'qst_reward_payload_json');
          rewardPayload = rawReward ? JSON.parse(String(rawReward)) : {};
        } catch (err) {
          console.warn(`[WorldState JS] Failed parsing qst_reward_payload_json for '${slug}':`, err);
        }

        const trackedDefault = Boolean(bejsonCore.getFieldValue('quests', row, 'qst_is_tracked_default_flag'));
        const qDef = {
          uuid: String(bejsonCore.getFieldValue('quests', row, 'qst_uuid') || ''),
          category: String(bejsonCore.getFieldValue('quests', row, 'qst_category_type') || 'MAIN_PROPHECY'),
          slug,
          title: String(bejsonCore.getFieldValue('quests', row, 'qst_display_title') || slug),
          summary: String(bejsonCore.getFieldValue('quests', row, 'qst_summary_text') || ''),
          minStorylineStep: Number(bejsonCore.getFieldValue('quests', row, 'qst_min_storyline_step') || 0),
          unlockCondition: unlockCond,
          stages: stages.sort((a, b) => a.order - b.order),
          rewardPayload,
          trackedByDefault: trackedDefault
        };

        this.questDefs.set(slug, qDef);
        this.questStates.set(slug, {
          slug,
          status: 'LOCKED',
          currentStageIndex: 0,
          completedStageIds: []
        });
        if (trackedDefault && !this.trackedQuestSlug) {
          this.trackedQuestSlug = slug;
        }
      }
    }

    this.restoreFromLocalStorage();
    this.stateVersion++;
  }

  getStorylineStep() {
    return this.storylineStep;
  }

  setStorylineStep(step) {
    const next = Math.max(0, Math.floor(step));
    if (this.storylineStep !== next) {
      this.storylineStep = next;
      this.onMutated();
    }
  }

  advanceStoryline(minStep) {
    if (minStep > this.storylineStep) {
      this.storylineStep = Math.floor(minStep);
      this.onMutated();
    }
  }

  getFlag(slug) {
    return this.flags.get(slug) === true;
  }

  setFlag(slug, value = true) {
    const prev = this.flags.get(slug) === true;
    if (prev !== value) {
      this.flags.set(slug, value);
      this.onMutated();
    }
  }

  getAllFlags() {
    const out = {};
    for (const [k, v] of this.flags.entries()) out[k] = v;
    return out;
  }

  getRoomBit(scope, bit) {
    const mask = this.masks.get(scope) ?? 0;
    return (mask & (1 << (bit & 15))) !== 0;
  }

  setRoomBit(scope, bit, value = true) {
    const mask = this.masks.get(scope) ?? 0;
    const bitMask = 1 << (bit & 15);
    const next = value ? (mask | bitMask) & 0xffff : (mask & ~bitMask) & 0xffff;
    if (next !== mask) {
      this.masks.set(scope, next);
      this.onMutated();
    }
  }

  getRoomMask(scope) {
    return this.masks.get(scope) ?? 0;
  }

  getAllMasks() {
    const out = {};
    for (const [k, v] of this.masks.entries()) out[k] = v;
    return out;
  }

  getVar(key, fallback) {
    return this.vars.has(key) ? this.vars.get(key) : fallback;
  }

  setVar(key, value) {
    this.vars.set(key, value);
    this.onMutated();
  }

  checkNumeric(actual, cmp) {
    if (cmp.eq !== undefined && actual !== cmp.eq) return false;
    if (cmp.neq !== undefined && actual === cmp.neq) return false;
    if (cmp.gt !== undefined && !(actual > cmp.gt)) return false;
    if (cmp.gte !== undefined && !(actual >= cmp.gte)) return false;
    if (cmp.lt !== undefined && !(actual < cmp.lt)) return false;
    if (cmp.lte !== undefined && !(actual <= cmp.lte)) return false;
    return true;
  }

  evaluateCondition(cond, ctx) {
    if (!cond) return true;
    try {
      if (cond.all) {
        for (const sub of cond.all) {
          if (!this.evaluateCondition(sub, ctx)) return false;
        }
      }
      if (cond.any) {
        if (!cond.any.some(sub => this.evaluateCondition(sub, ctx))) return false;
      }
      if (cond.not) {
        if (this.evaluateCondition(cond.not, ctx)) return false;
      }
      if (cond.flag !== undefined) {
        const expected = cond.eq !== undefined ? Boolean(cond.eq) : true;
        if (this.getFlag(cond.flag) !== expected) return false;
      }
      if (cond.storyline) {
        if (!this.checkNumeric(this.storylineStep, cond.storyline)) return false;
      }
      if (cond.room_bit) {
        if (this.getRoomBit(cond.room_bit.scope, cond.room_bit.bit) !== cond.room_bit.eq) return false;
      }
      if (cond.quest) {
        const qs = this.questStates.get(cond.quest);
        if (!qs) return false;
        if (cond.status && qs.status !== cond.status) return false;
        if (cond.stage_eq !== undefined && qs.currentStageIndex !== cond.stage_eq) return false;
      }
      if (cond.has_item) {
        if (!ctx.inventorySlugs.includes(cond.has_item)) return false;
      }
      if (cond.rupees) {
        if (!this.checkNumeric(ctx.rupees, cond.rupees)) return false;
      }
      if (cond.level && ctx.levelSlug !== cond.level) {
        return false;
      }
      if (cond.player_facing && ctx.playerFacing !== cond.player_facing) {
        return false;
      }
      return true;
    } catch (err) {
      console.warn(`[${E_GAMING_CONDITION_EVAL_ERROR}] Condition evaluation failed:`, err, cond);
      return false;
    }
  }

  applyEffect(effect, ctx) {
    switch (effect.op) {
      case 'SET_FLAG':
        if (effect.flag) this.setFlag(effect.flag, effect.value !== undefined ? Boolean(effect.value) : true);
        break;
      case 'CLEAR_FLAG':
        if (effect.flag) this.setFlag(effect.flag, false);
        break;
      case 'SET_STORYLINE':
        if (effect.step !== undefined) this.setStorylineStep(effect.step);
        break;
      case 'ADVANCE_STORYLINE':
        if (effect.min_step !== undefined) this.advanceStoryline(effect.min_step);
        break;
      case 'SET_ROOM_BIT':
        if (effect.scope && effect.bit !== undefined) this.setRoomBit(effect.scope, effect.bit, true);
        break;
      case 'CLEAR_ROOM_BIT':
        if (effect.scope && effect.bit !== undefined) this.setRoomBit(effect.scope, effect.bit, false);
        break;
      case 'SET_VAR':
        if (effect.key) this.setVar(effect.key, effect.value);
        break;
      case 'GRANT_RUPEES':
        if (effect.amount && this.callbacks.onGrantRupees) this.callbacks.onGrantRupees(effect.amount);
        break;
      case 'START_QUEST':
        if (effect.quest_slug) this.startQuest(effect.quest_slug);
        break;
      case 'COMPLETE_QUEST':
        if (effect.quest_slug) this.completeQuest(effect.quest_slug);
        break;
      case 'RUN_CUTSCENE':
        if (effect.cutscene_slug && this.callbacks.onRunCutscene) this.callbacks.onRunCutscene(effect.cutscene_slug);
        break;
      case 'UNLOCK_ITEM':
        if (effect.item_slug && this.callbacks.onUnlockItem) this.callbacks.onUnlockItem(effect.item_slug);
        break;
      case 'RESET_DEBUG_TRIALS':
        if (this.callbacks.onResetDebugTrials) this.callbacks.onResetDebugTrials();
        break;
      case 'TRIGGER_VFX':
        if (effect.vfx_slug && this.callbacks.onTriggerVfx) {
          this.callbacks.onTriggerVfx(effect.vfx_slug, effect.duration_sec);
        }
        break;
      case 'CLEAR_VFX':
        if (this.callbacks.onClearVfx) this.callbacks.onClearVfx();
        break;
    }
    if (ctx) {
      this.reconcileQuests(ctx);
    }
  }

  applyEffects(effects, ctx) {
    if (!effects || effects.length === 0) return;
    for (const ef of effects) {
      this.applyEffect(ef);
    }
    if (ctx) {
      this.reconcileQuests(ctx);
    }
  }

  startQuest(slug) {
    const def = this.questDefs.get(slug);
    const st = this.questStates.get(slug);
    if (!def || !st) {
      console.warn(`[${E_GAMING_QUEST_NOT_FOUND}] Quest '${slug}' not registered`);
      return;
    }
    if (st.status === 'LOCKED') {
      st.status = 'ACTIVE';
      st.currentStageIndex = 0;
      if (!this.trackedQuestSlug) this.trackedQuestSlug = slug;
      this.onMutated();
      if (this.callbacks.onQuestUpdated) this.callbacks.onQuestUpdated(def, { ...st }, 'UNLOCKED');
    }
  }

  completeQuest(slug) {
    const def = this.questDefs.get(slug);
    const st = this.questStates.get(slug);
    if (!def || !st || st.status === 'COMPLETED') return;
    st.status = 'COMPLETED';
    st.currentStageIndex = def.stages.length;
    st.completedStageIds = def.stages.map(s => s.stage_id);

    if (def.rewardPayload.rupees && this.callbacks.onGrantRupees) {
      this.callbacks.onGrantRupees(def.rewardPayload.rupees);
    }
    if (def.rewardPayload.set_flags) {
      for (const [fk, fv] of Object.entries(def.rewardPayload.set_flags)) {
        this.flags.set(fk, Boolean(fv));
      }
    }
    if (def.rewardPayload.advance_storyline !== undefined) {
      if (def.rewardPayload.advance_storyline > this.storylineStep) {
        this.storylineStep = def.rewardPayload.advance_storyline;
      }
    }
    this.onMutated();
    if (this.callbacks.onQuestUpdated) this.callbacks.onQuestUpdated(def, { ...st }, 'COMPLETED');
  }

  reconcileQuests(ctx) {
    let changed = true;
    let safety = 0;
    while (changed && safety < 8) {
      changed = false;
      safety++;
      for (const [slug, def] of this.questDefs.entries()) {
        const st = this.questStates.get(slug);
        if (!st || st.status === 'COMPLETED') continue;

        if (st.status === 'LOCKED') {
          if (this.storylineStep >= def.minStorylineStep && this.evaluateCondition(def.unlockCondition, ctx)) {
            st.status = 'ACTIVE';
            st.currentStageIndex = 0;
            if (!this.trackedQuestSlug || this.questStates.get(this.trackedQuestSlug)?.status === 'COMPLETED') {
              this.trackedQuestSlug = slug;
            }
            changed = true;
            this.onMutated();
            if (this.callbacks.onQuestUpdated) this.callbacks.onQuestUpdated(def, { ...st }, 'UNLOCKED');
          }
        }

        if (st.status === 'ACTIVE') {
          while (st.currentStageIndex < def.stages.length) {
            const stage = def.stages[st.currentStageIndex];
            if (!stage.complete_condition || !this.evaluateCondition(stage.complete_condition, ctx)) {
              break;
            }
            if (!st.completedStageIds.includes(stage.stage_id)) {
              st.completedStageIds.push(stage.stage_id);
            }
            st.currentStageIndex++;
            if (stage.on_complete_effects) {
              for (const ef of stage.on_complete_effects) {
                this.applyEffect(ef);
              }
            }
            changed = true;
            this.onMutated();
            if (st.currentStageIndex >= def.stages.length) {
              this.completeQuest(slug);
              break;
            } else if (this.callbacks.onQuestUpdated) {
              this.callbacks.onQuestUpdated(def, { ...st }, 'STAGE_ADVANCED');
            }
          }
        }
      }
    }
  }

  getTrackedQuestSummary(levelSlug) {
    const isDebugLevel = levelSlug === 'debug_chamber';
    const matchingDefs = Array.from(this.questDefs.values()).filter(d => {
      if (!levelSlug) return true;
      const isDebugQuest = d.category === 'DEBUG_TRIAL' || d.slug.startsWith('dbg_');
      return isDebugLevel ? isDebugQuest : !isDebugQuest;
    });

    if (matchingDefs.length === 0) return null;

    let candidateSlug;
    if (this.trackedQuestSlug && matchingDefs.some(d => d.slug === this.trackedQuestSlug)) {
      candidateSlug = this.trackedQuestSlug;
    }
    if (!candidateSlug) {
      candidateSlug = matchingDefs.find(d => this.questStates.get(d.slug)?.status === 'ACTIVE')?.slug;
    }
    if (!candidateSlug) {
      candidateSlug = matchingDefs[0]?.slug;
    }
    if (!candidateSlug) return null;
    const def = this.questDefs.get(candidateSlug);
    const st = this.questStates.get(candidateSlug);
    if (!def || !st) return null;
    const stage = def.stages[Math.min(st.currentStageIndex, Math.max(0, def.stages.length - 1))];
    return {
      slug: def.slug,
      title: def.title,
      status: st.status,
      stageTitle: st.status === 'COMPLETED' ? 'Quest Complete' : (stage?.title || def.title),
      objectiveText: st.status === 'COMPLETED' ? def.summary : (stage?.objective_text || def.summary),
      stageNum: Math.min(st.currentStageIndex + 1, def.stages.length),
      stageTotal: def.stages.length
    };
  }

  getAllQuestsWithState() {
    return Array.from(this.questDefs.values()).map(def => ({
      def,
      state: this.questStates.get(def.slug) || {
        slug: def.slug,
        status: 'LOCKED',
        currentStageIndex: 0,
        completedStageIds: []
      }
    }));
  }

  exportSnapshotBejson() {
    return {
      Format: 'BEJSON',
      Format_Version: '105a',
      Format_Creator: 'Elton Boehnen',
      Schema_Version: '2.0.0-105',
      Records_Type: ['WorldStateSnapshot'],
      Fields: [
        { name: 'snap_storyline_step', type: 'integer' },
        { name: 'snap_flags_json', type: 'string' },
        { name: 'snap_masks_json', type: 'string' },
        { name: 'snap_vars_json', type: 'string' },
        { name: 'snap_quests_json', type: 'string' },
        { name: 'snap_tracked_quest_slug', type: 'string' },
        { name: 'snap_saved_utc_timestamp', type: 'string' }
      ],
      Values: [
        [
          this.storylineStep,
          JSON.stringify(this.getAllFlags()),
          JSON.stringify(this.getAllMasks()),
          JSON.stringify(Object.fromEntries(this.vars.entries())),
          JSON.stringify(Array.from(this.questStates.values())),
          this.trackedQuestSlug || '',
          new Date().toISOString()
        ]
      ]
    };
  }

  resetToDefaults() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (err) {
      console.warn('[WorldState JS] Failed clearing localStorage snapshot:', err);
    }
    this.storylineStep = 0;
    for (const def of this.varDefs.values()) {
      if (def.scope === 'STORYLINE_COUNTER') this.storylineStep = Number(def.defaultValue) || 0;
      else if (def.scope === 'GLOBAL_FLAG') this.flags.set(def.keySlug, Boolean(def.defaultValue));
      else if (def.scope === 'SECTOR_MASK' || def.scope === 'ROOM_MASK') this.masks.set(def.keySlug, Number(def.defaultValue) & 0xffff);
      else this.vars.set(def.keySlug, def.defaultValue);
    }
    for (const qSlug of this.questStates.keys()) {
      this.questStates.set(qSlug, {
        slug: qSlug,
        status: 'LOCKED',
        currentStageIndex: 0,
        completedStageIds: []
      });
    }
    this.stateVersion++;
  }

  onMutated() {
    this.stateVersion++;
    this.persistToLocalStorage();
  }

  persistToLocalStorage() {
    try {
      const snap = this.exportSnapshotBejson();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snap));
    } catch (err) {
      console.warn('[WorldState JS] Failed persisting snapshot to localStorage:', err);
    }
  }

  restoreFromLocalStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const snap = JSON.parse(raw);
      if (!snap || !Array.isArray(snap.Values) || !snap.Values.length) return;
      bejsonCore.buildFieldMapCache('world_state_snapshot', snap.Fields || []);
      const row = snap.Values[0];
      const step = bejsonCore.getFieldValue('world_state_snapshot', row, 'snap_storyline_step');
      if (typeof step === 'number') this.storylineStep = step;
      const flagsObj = JSON.parse(String(bejsonCore.getFieldValue('world_state_snapshot', row, 'snap_flags_json') || '{}'));
      for (const [k, v] of Object.entries(flagsObj)) this.flags.set(k, Boolean(v));
      const masksObj = JSON.parse(String(bejsonCore.getFieldValue('world_state_snapshot', row, 'snap_masks_json') || '{}'));
      for (const [k, v] of Object.entries(masksObj)) this.masks.set(k, Number(v) & 0xffff);
      const varsObj = JSON.parse(String(bejsonCore.getFieldValue('world_state_snapshot', row, 'snap_vars_json') || '{}'));
      for (const [k, v] of Object.entries(varsObj)) this.vars.set(k, v);
      const qArr = JSON.parse(String(bejsonCore.getFieldValue('world_state_snapshot', row, 'snap_quests_json') || '[]'));
      if (Array.isArray(qArr)) {
        for (const qs of qArr) {
          if (qs && qs.slug && this.questStates.has(qs.slug)) {
            this.questStates.set(qs.slug, qs);
          }
        }
      }
      const tracked = bejsonCore.getFieldValue('world_state_snapshot', row, 'snap_tracked_quest_slug');
      if (tracked && this.questDefs.has(String(tracked))) {
        this.trackedQuestSlug = String(tracked);
      }
    } catch (err) {
      console.warn(`[${E_GAMING_WORLD_STATE_INVALID}] Failed to restore BEJSON world state snapshot:`, err);
    }
  }
}

export const worldState = new WorldStateManager();
export default worldState;
