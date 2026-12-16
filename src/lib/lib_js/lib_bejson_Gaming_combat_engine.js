/**
 * Library:         lib_bejson_Gaming_combat_engine.js
 * Family:          Gaming
 * Module Purpose:  JavaScript Mirror - 100% BEJSON-Driven Sword Slasher 2 Combat Formula, Equipment Registry & Quarter-Heart Engine
 * Architecture:    BEJSON 105 / 105a O(1) Field Map Cache evaluation over items, actor_stats & weapons_combat_registry
 * Version:         1.0.0
 * Release_Version: 300
 * Date:            2026-12-12
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com · boehnenelton2024.pages.dev · github.com/boehnenelton
 * Format_Creator:  Elton Boehnen
 * RELATIONAL_ID:   e8a9c421-3f7b-4d19-9c24-7b1e6f03d518
 */

import { bejsonCore } from './lib_bejson_Gaming_core_adapter.js';

export class BejsonCombatEngine {
  constructor() {
    this.swords = new Map();
    this.tunics = new Map();
    this.shields = new Map();
    this.actorStats = new Map();
    this.loaded = false;

    this.rules = {
      hpPerHeart: 4,
      heartContainerIncrementHp: 4,
      defaultMaxHp: 120,
      minUnblockedDamage: 1,
      affinityAdvantageMult: 1.3,
      affinityNeutralMult: 1.0,
      chargeNormalMult: 1.0,
      charge2sMult: 1.4,
      charge2sHoldFrames: 120,
      chargeSpinMult: 1.8,
      perfectBlockAbsorption: 1.0,
      perfectBlockWindowMs: 180,
      perfectBlockStaggerChance: 0.3,
      perfectBlockStaggerFrames: 45,
      actorAffinities: {
        player: 'DARK',
        ganon: 'DARK',
        slime: 'NEUTRAL',
        guard: 'HOLY',
        zelda: 'HOLY',
        villager: 'NEUTRAL'
      }
    };
  }

  isLoaded() {
    return this.loaded;
  }

  loadFromDocuments(registryDoc, itemsDoc, actorStatsDoc) {
    this.swords.clear();
    this.tunics.clear();
    this.shields.clear();
    this.actorStats.clear();

    const itemsBySlug = new Map();
    if (itemsDoc && Array.isArray(itemsDoc.Values)) {
      bejsonCore.buildFieldMapCache('items', itemsDoc.Fields);
      for (const row of itemsDoc.Values) {
        const slug = String(bejsonCore.getFieldValue('items', row, 'item_slug_code') || '').trim();
        if (!slug) continue;
        itemsBySlug.set(slug, {
          displayName: String(bejsonCore.getFieldValue('items', row, 'item_display_name') || slug).trim(),
          attackBonus: Number(bejsonCore.getFieldValue('items', row, 'item_attack_bonus_metric') || 0),
          defenseBonus: Number(bejsonCore.getFieldValue('items', row, 'item_defense_bonus_metric') || 0),
          colorHex: String(bejsonCore.getFieldValue('items', row, 'item_color_badge_hex') || '#FFFFFF').trim(),
          description: String(bejsonCore.getFieldValue('items', row, 'item_description_text') || '').trim(),
          tier: String(bejsonCore.getFieldValue('items', row, 'item_rarity_tier_type') || 'COMMON').trim()
        });
      }
    }

    if (registryDoc && Array.isArray(registryDoc.Values)) {
      bejsonCore.buildFieldMapCache('weapons_combat_registry', registryDoc.Fields);

      for (const row of registryDoc.Values) {
        const eqClass = String(bejsonCore.getFieldValue('weapons_combat_registry', row, 'wcr_equipment_class_type') || '').trim();
        if (eqClass !== 'COMBAT_RULES') continue;
        const rawJson = String(bejsonCore.getFieldValue('weapons_combat_registry', row, 'wcr_rules_config_json') || '{}').trim();
        try {
          const parsed = JSON.parse(rawJson);
          this.rules = {
            hpPerHeart: Number(parsed.hp_per_heart ?? 4),
            heartContainerIncrementHp: Number(parsed.heart_container_increment_hp ?? 4),
            defaultMaxHp: Number(parsed.default_max_hp ?? 120),
            minUnblockedDamage: Number(parsed.min_unblocked_damage ?? 1),
            affinityAdvantageMult: Number(parsed.affinity_advantage_mult ?? 1.3),
            affinityNeutralMult: Number(parsed.affinity_neutral_mult ?? 1.0),
            chargeNormalMult: Number(parsed.charge_normal_mult ?? 1.0),
            charge2sMult: Number(parsed.charge_2s_mult ?? 1.4),
            charge2sHoldFrames: Number(parsed.charge_2s_hold_frames ?? 120),
            chargeSpinMult: Number(parsed.charge_spin_mult ?? 1.8),
            perfectBlockAbsorption: Number(parsed.perfect_block_absorption ?? 1.0),
            perfectBlockWindowMs: Number(parsed.perfect_block_window_ms ?? 180),
            perfectBlockStaggerChance: Number(parsed.perfect_block_stagger_chance ?? 0.3),
            perfectBlockStaggerFrames: Number(parsed.perfect_block_stagger_frames ?? 45),
            actorAffinities: parsed.actor_affinities || this.rules.actorAffinities
          };
        } catch (err) {
          console.warn('[CombatEngine JS] Failed parsing wcr_rules_config_json:', err);
        }
      }

      for (const row of registryDoc.Values) {
        const eqClass = String(bejsonCore.getFieldValue('weapons_combat_registry', row, 'wcr_equipment_class_type') || '').trim();
        const slug = String(bejsonCore.getFieldValue('weapons_combat_registry', row, 'wcr_item_slug_code') || '').trim();
        if (!slug || eqClass === 'COMBAT_RULES') continue;

        const itemMeta = itemsBySlug.get(slug);
        const tier = String(bejsonCore.getFieldValue('weapons_combat_registry', row, 'wcr_tier_rank_type') || itemMeta?.tier || 'COMMON').trim();
        const sortOrder = Number(bejsonCore.getFieldValue('weapons_combat_registry', row, 'wcr_sort_order_index') || 0);
        const isDefaultStart = Boolean(bejsonCore.getFieldValue('weapons_combat_registry', row, 'wcr_is_default_start_flag'));
        const affinity = String(bejsonCore.getFieldValue('weapons_combat_registry', row, 'wcr_affinity_element_type') || 'NEUTRAL').trim();
        const notes = String(bejsonCore.getFieldValue('weapons_combat_registry', row, 'wcr_notes_text') || '').trim();

        if (eqClass === 'SWORD') {
          this.swords.set(slug, {
            slug,
            displayName: itemMeta?.displayName || slug,
            tier,
            sortOrder,
            isDefaultStart,
            attackBonus: itemMeta?.attackBonus ?? 0,
            swingCadenceMs: Number(bejsonCore.getFieldValue('weapons_combat_registry', row, 'wcr_swing_cadence_ms') || 320),
            reachPx: Number(bejsonCore.getFieldValue('weapons_combat_registry', row, 'wcr_reach_px') || 22),
            affinity,
            colorHex: itemMeta?.colorHex || '#FFFFFF',
            description: itemMeta?.description || notes,
            notes
          });
        } else if (eqClass === 'TUNIC') {
          this.tunics.set(slug, {
            slug,
            displayName: itemMeta?.displayName || slug,
            tier,
            sortOrder,
            isDefaultStart,
            defenseBonus: itemMeta?.defenseBonus ?? 0,
            affinity,
            colorHex: itemMeta?.colorHex || '#111111',
            description: itemMeta?.description || notes,
            notes
          });
        } else if (eqClass === 'SHIELD') {
          this.shields.set(slug, {
            slug,
            displayName: itemMeta?.displayName || slug,
            tier,
            sortOrder,
            isDefaultStart,
            blockAbsorptionPct: Number(bejsonCore.getFieldValue('weapons_combat_registry', row, 'block_absorption_pct') || 0),
            knockbackResistPct: Number(bejsonCore.getFieldValue('weapons_combat_registry', row, 'wcr_knockback_resist_pct') || 0),
            affinity,
            colorHex: itemMeta?.colorHex || '#52525b',
            description: itemMeta?.description || notes,
            notes
          });
        }
      }
    }

    if (actorStatsDoc && Array.isArray(actorStatsDoc.Values)) {
      bejsonCore.buildFieldMapCache('actor_stats', actorStatsDoc.Fields);
      for (const row of actorStatsDoc.Values) {
        const slug = String(bejsonCore.getFieldValue('actor_stats', row, 'stat_archetype_slug_code') || '').trim();
        if (!slug) continue;
        this.actorStats.set(slug, {
          archetypeSlug: slug,
          displayRoleTitle: String(bejsonCore.getFieldValue('actor_stats', row, 'stat_display_role_title') || slug).trim(),
          maxHp: Number(bejsonCore.getFieldValue('actor_stats', row, 'stat_max_health_points_count') || 100),
          baseAttack: Number(bejsonCore.getFieldValue('actor_stats', row, 'stat_base_attack_power_metric') || 10),
          baseDefense: Number(bejsonCore.getFieldValue('actor_stats', row, 'stat_base_defense_rating_metric') || 0),
          affinity: this.rules.actorAffinities[slug] || 'NEUTRAL'
        });
      }
    }

    this.loaded = true;
  }

  getRules() {
    return this.rules;
  }

  getAllSwords() {
    return Array.from(this.swords.values()).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  getAllTunics() {
    return Array.from(this.tunics.values()).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  getAllShields() {
    return Array.from(this.shields.values()).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  getDefaultSwordSlug() {
    const def = this.getAllSwords().find(s => s.isDefaultStart);
    return def?.slug || 'shadow_short_sword';
  }

  getDefaultTunicSlug() {
    const def = this.getAllTunics().find(t => t.isDefaultStart);
    return def?.slug || 'shadow_tunic';
  }

  getDefaultShieldSlug() {
    const def = this.getAllShields().find(s => s.isDefaultStart);
    return def?.slug || 'shadow_shield';
  }

  getSwordSpec(slug) {
    return this.swords.get(slug) || this.swords.get(this.getDefaultSwordSlug());
  }

  getTunicSpec(slug) {
    return this.tunics.get(slug) || this.tunics.get(this.getDefaultTunicSlug());
  }

  getShieldSpec(slug) {
    return this.shields.get(slug) || this.shields.get(this.getDefaultShieldSlug());
  }

  getActorStats(archetypeSlug) {
    return this.actorStats.get(archetypeSlug);
  }

  getAffinityMultiplier(attacker, defender) {
    if ((attacker === 'DARK' && defender === 'HOLY') || (attacker === 'HOLY' && defender === 'DARK')) {
      return this.rules.affinityAdvantageMult;
    }
    return this.rules.affinityNeutralMult;
  }

  getChargeMultiplier(mode) {
    if (mode === 'SPIN') return this.rules.chargeSpinMult;
    if (mode === 'HELD_2S') return this.rules.charge2sMult;
    return this.rules.chargeNormalMult;
  }

  calculateCombatHit(input) {
    const swordBonus = input.swordBonus ?? 0;
    const tunicDefense = input.tunicDefense ?? 0;
    const chargeMode = input.chargeMode ?? 'NORMAL';

    const affinityMult = this.getAffinityMultiplier(input.attackerAffinity, input.defenderAffinity);
    const chargeMult = this.getChargeMultiplier(chargeMode);

    const rawDamage = (input.attackerBaseAttack + swordBonus) * affinityMult * chargeMult;

    const isPerfectBlock = Boolean(input.isPerfectBlock);
    const wasBlocked = Boolean(input.shieldBlocking || isPerfectBlock);
    const rawAbsorption = isPerfectBlock
      ? this.rules.perfectBlockAbsorption
      : wasBlocked
      ? Math.max(0, Math.min(1, input.shieldAbsorptionPct ?? 0))
      : 0;

    const blockedDamage = rawDamage * (1 - rawAbsorption);

    let finalDamage = 0;
    if (rawAbsorption >= 1.0) {
      finalDamage = 0;
    } else {
      const reduced = blockedDamage - (input.targetBaseDefense + tunicDefense);
      finalDamage = Math.max(this.rules.minUnblockedDamage, Math.round(reduced));
    }

    const hpPerHeart = Math.max(1, this.rules.hpPerHeart);
    const heartsLost = finalDamage / hpPerHeart;

    let didStagger = false;
    if (isPerfectBlock) {
      const roll = typeof input.staggerRoll === 'number' ? input.staggerRoll : Math.random();
      didStagger = roll < this.rules.perfectBlockStaggerChance;
    }

    return {
      rawDamage,
      blockedDamage,
      finalDamage,
      heartsLost,
      affinityMult,
      chargeMult,
      effectiveAbsorption: rawAbsorption,
      isPerfectBlock,
      wasBlocked,
      didStagger,
      staggerFrames: didStagger ? this.rules.perfectBlockStaggerFrames : 0
    };
  }

  getSwingCooldownFrames(swordSlug) {
    const spec = this.getSwordSpec(swordSlug);
    const ms = spec?.swingCadenceMs ?? 260;
    return Math.max(8, Math.round((ms / 1000) * 60));
  }

  getPerfectBlockWindowFrames() {
    return Math.max(4, Math.round((this.rules.perfectBlockWindowMs / 1000) * 60));
  }

  hpToHeartBreakdown(hp, maxHp) {
    const hpPerHeart = Math.max(1, this.rules.hpPerHeart);
    const clampedHp = Math.max(0, Math.min(maxHp, hp));
    const totalHearts = Math.ceil(maxHp / hpPerHeart);
    const fullHearts = Math.floor(clampedHp / hpPerHeart);
    const quarterRemainder = Math.floor(((clampedHp % hpPerHeart) / hpPerHeart) * 4);
    return {
      hp: clampedHp,
      maxHp,
      hpPerHeart,
      totalHearts,
      fullHearts,
      quarterRemainder,
      exactHearts: clampedHp / hpPerHeart
    };
  }
}

export const combatEngine = new BejsonCombatEngine();
export default combatEngine;
