/**
 * Library:         GameViewport.tsx
 * Module Purpose:  Top-Down Pixel-Art Engine with AABB Bounding Box Physics, Vector Knockback, Y-Sorted Depth & In-Canvas HUD
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com
 * Relational_ID:   105a0003-2026-1025-9999-000000000112
 * Version:         200113
 */

import React, { useEffect, useRef, useCallback, useState } from 'react';
import { bejsonEngine, GameEventData } from '../engine/bejsonEngine';
import { shadowEngine } from '../lib/lib_bejson_Gaming_shadow_engine';
import { bejsonGaming } from '../lib/lib_bejson_Gaming_engine';
import { projectilePhysics, DroppedItem, ObjectCollisionBox } from '../lib/lib_bejson_Gaming_projectile_physics';
import { soundEngine } from '../engine/soundEngine';
import { physicsEngine, KnockbackState } from '../engine/physicsEngine';
import { screenEffects } from '../lib/lib_bejson_Gaming_screen_effects';
import { spatialWorldEngine } from '../lib/lib_bejson_Gaming_spatial_world_engine';
import { vfxEngine } from '../lib/lib_bejson_Gaming_vfx_library';
import { CutsceneRuntimeBridge } from '../lib/lib_bejson_Gaming_cutscene_vm';
import { ActiveDialogSnapshot } from '../lib/lib_bejson_Gaming_dialog_engine';
import { combatEngine, CombatAffinity, ChargeAttackMode } from '../lib/lib_bejson_Gaming_combat_engine';
import {
  DestructibleProp,
  EnemyState,
  FloatingCombatText,
  OtherProjectile,
  SectorBannerState,
  SlashAnimState,
  SpinAnimState
} from '../engine/viewportTypes';
import { renderTerrainPass } from '../engine/viewportTerrainRenderer';
import { renderEntityAndOverheadPasses } from '../engine/viewportEntityRenderer';
import { renderHudAndAtmospherePasses } from '../engine/viewportHudRenderer';
import { GamepadDeck } from './GamepadDeck';
import { DialogueOverlay } from './DialogueOverlay';

interface Props {
  onTriggerDialogue: (event: GameEventData) => void;
  crtEnabled: boolean;
  onOpenInventory: () => void;
  onOpenSettings: () => void;
  onOpenWorldMap: () => void;
  isDebugMode?: boolean;
  isModalOpen?: boolean;
  debugResetNonce?: number;
  activeDialogue?: GameEventData | null;
  schemaDialog?: ActiveDialogSnapshot | null;
  onAdvanceDialog?: () => void;
  onSelectChoice?: (idx: number) => void;
  onCloseDialogue?: () => void;
}

export const GameViewport: React.FC<Props> = ({
  onTriggerDialogue,
  crtEnabled,
  onOpenInventory,
  onOpenSettings,
  onOpenWorldMap,
  isDebugMode = false,
  isModalOpen = false,
  debugResetNonce = 0,
  activeDialogue = null,
  schemaDialog = null,
  onAdvanceDialog,
  onSelectChoice,
  onCloseDialogue
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const keysRef = useRef<{ [key: string]: boolean }>({});
  const joystickVectorRef = useRef({ x: 0, y: 0 });
  const isModalOpenRef = useRef<boolean>(isModalOpen);

  useEffect(() => {
    isModalOpenRef.current = isModalOpen;
    if (isModalOpen) {
      keysRef.current = {};
      joystickVectorRef.current = { x: 0, y: 0 };
      isShieldBlockingRef.current = false;
      isChargingRef.current = false;
      bHeldTimeRef.current = 0;
      perfectBlockTimerRef.current = 0;
    }
  }, [isModalOpen]);

  // Player Knockback Vector & Invincibility State
  const playerKnockbackRef = useRef<KnockbackState>({ vx: 0, vy: 0 });
  const playerHurtRef = useRef<number>(0);

  // Sword Charge State (Holding B / J / Z Button)
  const bHeldTimeRef = useRef<number>(0);
  const isChargingRef = useRef<boolean>(false);

  // Active Non-Boomerang Projectiles & Props
  const otherProjectilesRef = useRef<OtherProjectile[]>([]);
  const propsRef = useRef<DestructibleProp[]>([
    { id: 'sc_pot_nw', x: 144, y: 160, type: 'pot', destroyed: false },
    { id: 'sc_pot_ne', x: 368, y: 160, type: 'pot', destroyed: false },
    { id: 'sc_pot_sw', x: 144, y: 352, type: 'pot', destroyed: false },
    { id: 'sc_pot_se', x: 368, y: 352, type: 'pot', destroyed: false }
  ]);

  // Dynamic Level Enemy States & Combat Animation State
  const enemiesRef = useRef<EnemyState[]>([]);
  const combatPopupsRef = useRef<FloatingCombatText[]>([]);
  const slashAnimRef = useRef<SlashAnimState | null>(null);
  const swordVariationRef = useRef<number>(0);
  const spinAnimRef = useRef<SpinAnimState | null>(null);
  const swordCooldownRef = useRef<number>(0);
  const bowCooldownRef = useRef<number>(0);
  const isSheathedRef = useRef<boolean>(false);
  const isShieldBlockingRef = useRef<boolean>(false);
  const perfectBlockTimerRef = useRef<number>(0);
  const openingTriggeredRef = useRef(false);
  const [activeCutsceneSkip, setActiveCutsceneSkip] = useState<{ title: string; skippable: boolean } | null>(null);
  const [cutsceneSpeed, setCutsceneSpeed] = useState<1 | 2 | 4>(1);
  const lastCutsceneSlugRef = useRef<string | null>(null);
  const lastOverworldSectorRef = useRef<number>(-1);
  const lastSyncedLevelSlugRef = useRef<string>('');
  const sectorBannerRef = useRef<SectorBannerState | null>(null);

  const pushCombatPopup = useCallback((x: number, y: number, text: string, color: string = '#ffffff', duration: number = 42) => {
    combatPopupsRef.current.push({ x, y, text, color, timer: duration, maxTimer: duration });
    if (combatPopupsRef.current.length > 24) {
      combatPopupsRef.current.shift();
    }
  }, []);

  const buildCutsceneBridge = useCallback((): CutsceneRuntimeBridge => ({
    getLevelSlug: () => bejsonEngine.currentLevelSlug,
    getPlayerPos: () => ({ x: bejsonEngine.playerX, y: bejsonEngine.playerY }),
    setPlayerPos: (x, y) => {
      bejsonEngine.playerX = x;
      bejsonEngine.playerY = y;
    },
    getPlayerFacing: () => bejsonEngine.playerFacing,
    setPlayerFacing: (dir) => {
      bejsonEngine.playerFacing = dir;
    },
    getTileSizePx: () => 16,
    isTileWalkable: (col, row) => bejsonEngine.isTileWalkable(col, row),
    getEvalContext: () => bejsonEngine.getEvalContext(shadowEngine.rupees),
    playSfx: (sfxName) => {
      if (sfxName === 'dark_aura') soundEngine.playDarkAuraSFX();
      else if (sfxName === 'ganon_call') soundEngine.playGanonCallSFX();
      else if (sfxName === 'heartbeat') soundEngine.playHeartbeatSFX();
      else if (sfxName === 'torch_ignite') soundEngine.playTorchIgniteSFX();
      else if (sfxName === 'illusion_shatter') soundEngine.playIllusionShatterSFX();
      else if (sfxName === 'thunder') soundEngine.playThunderCrackSFX();
      else if (sfxName === 'shockwave') soundEngine.playShockwavePulseSFX();
      else if (sfxName === 'hit') soundEngine.playHitSFX();
      else if (sfxName === 'rupee') soundEngine.playRupeePickupSFX();
      else if (sfxName === 'heart') soundEngine.playHeartPickupSFX();
      else soundEngine.playChimeSFX();
    },
    triggerShake: (intensity, durationSec) => screenEffects.triggerShake(intensity, durationSec),
    triggerFlash: (colorHex, alpha, durationSec) => screenEffects.triggerFlash(colorHex, alpha, durationSec),
    unlockItem: (itemSlug) => {
      shadowEngine.unlockYItem(itemSlug, true);
      soundEngine.playChimeSFX();
    },
    warpLevel: (levelSlug, spawnX, spawnY) => {
      bejsonEngine.currentLevelSlug = levelSlug;
      bejsonEngine.playerX = spawnX;
      bejsonEngine.playerY = spawnY;
      bejsonEngine.cutsceneVM.notifyLevelChanged(levelSlug);
    },
    triggerVfx: (vfxSlug, durationSec) => {
      vfxEngine.playPreset(vfxSlug, durationSec);
    },
    clearVfx: () => {
      vfxEngine.clearAll();
    }
  }), []);

  // Item pickup handler callback
  const handleItemPickup = useCallback((item: DroppedItem) => {
    if (item.type === 'rupee') {
      soundEngine.playRupeePickupSFX();
      shadowEngine.rupees = Math.min(shadowEngine.maxRupees, shadowEngine.rupees + item.value);
    } else if (item.type === 'heart') {
      soundEngine.playHeartPickupSFX();
      bejsonEngine.playerHp = Math.min(bejsonEngine.playerMaxHp, bejsonEngine.playerHp + item.value);
    } else if (item.type === 'bomb') {
      soundEngine.playChimeSFX();
      shadowEngine.bombs = Math.min(shadowEngine.maxBombs, shadowEngine.bombs + item.value);
    } else if (item.type === 'arrow') {
      soundEngine.playChimeSFX();
      shadowEngine.arrows = Math.min(shadowEngine.maxArrows, shadowEngine.arrows + item.value);
    } else {
      soundEngine.playChimeSFX();
    }
  }, []);

  // Initialize level actors strictly from BEJSON actor_stats & actors tables
  const syncEnemiesForLevel = useCallback((levelSlug: string) => {
    const actorInstances = bejsonEngine.getActorsForLevel(levelSlug);
    const enemyList: EnemyState[] = actorInstances
      .filter(a => a.role === 'ENEMY_MOB')
      .map(a => {
        const stat = combatEngine.getActorStats(a.archetypeSlug);
        const maxHp = stat?.maxHp ?? (a.hp || 35);
        return {
          id: a.uuid,
          name: a.displayName,
          type: a.archetypeSlug === 'guard' ? 'guard' : 'slime',
          x: a.x,
          y: a.y,
          hp: a.hp || maxHp,
          maxHp,
          attack: a.attack || stat?.baseAttack || 10,
          defense: stat?.baseDefense ?? a.defense ?? 2,
          affinity: stat?.affinity ?? 'NEUTRAL',
          facing: 'DOWN',
          hurtTime: 0,
          staggerTimer: 0,
          knockback: { vx: 0, vy: 0 }
        };
      });
    enemiesRef.current = enemyList;
  }, []);

  const openChestProp = useCallback((prop: DestructibleProp): DestructibleProp => {
    if (prop.opened || (prop.cooldownTimer && prop.cooldownTimer > 0)) return prop;
    soundEngine.playChimeSFX();
    screenEffects.triggerFlash('#FFFFFF', 0.35, 0.22);

    let unlockedLabel = prop.title || 'TREASURE';
    let subtitle = 'EQUIPPED TO [Y] SLOT · PRESS [Y] TO USE';
    let stayReopenable = false;
    let grantedTier = prop.upgradeTier;
    let nextTitle = prop.title;

    if (prop.upgradeKind) {
      if (prop.upgradeKind === 'SWORD') {
        const all = combatEngine.getAllSwords();
        const nextSpec = all.find(s => !shadowEngine.isSwordUnlocked(s.slug));
        if (nextSpec) {
          shadowEngine.unlockSword(nextSpec.slug, true);
          grantedTier = nextSpec.sortOrder;
          unlockedLabel = `${nextSpec.displayName.toUpperCase()} (T${nextSpec.sortOrder}/4)`;
          const hasMore = all.some(s => !shadowEngine.isSwordUnlocked(s.slug));
          stayReopenable = hasMore;
          subtitle = hasMore
            ? `+${nextSpec.attackBonus} ATK · OPEN AGAIN FOR NEXT TIER`
            : `+${nextSpec.attackBonus} ATK · MAX JAGGED CRIMSON BLADE!`;
          nextTitle = 'SWORD UPGRADE';
        }
      } else if (prop.upgradeKind === 'ARMOR') {
        const all = combatEngine.getAllTunics();
        const nextSpec = all.find(t => !shadowEngine.isTunicUnlocked(t.slug));
        if (nextSpec) {
          shadowEngine.unlockTunic(nextSpec.slug, true);
          grantedTier = nextSpec.sortOrder;
          unlockedLabel = `${nextSpec.displayName.toUpperCase()} (T${nextSpec.sortOrder}/4)`;
          const hasMore = all.some(t => !shadowEngine.isTunicUnlocked(t.slug));
          stayReopenable = hasMore;
          subtitle = hasMore
            ? `+${nextSpec.defenseBonus} DEF · OPEN AGAIN FOR NEXT TIER`
            : `+${nextSpec.defenseBonus} DEF · MAX SOVEREIGN ARMOR!`;
          nextTitle = 'ARMOR UPGRADE';
        }
      } else if (prop.upgradeKind === 'SHIELD') {
        const all = combatEngine.getAllShields();
        const nextSpec = all.find(sh => !shadowEngine.isShieldUnlocked(sh.slug));
        if (nextSpec) {
          shadowEngine.unlockShield(nextSpec.slug, true);
          grantedTier = nextSpec.sortOrder;
          unlockedLabel = `${nextSpec.displayName.toUpperCase()} (T${nextSpec.sortOrder}/4)`;
          const hasMore = all.some(sh => !shadowEngine.isShieldUnlocked(sh.slug));
          stayReopenable = hasMore;
          subtitle = hasMore
            ? `${Math.round(nextSpec.blockAbsorptionPct * 100)}% BLK · OPEN AGAIN FOR NEXT TIER`
            : `${Math.round(nextSpec.blockAbsorptionPct * 100)}% BLK · MAX MALICE AEGIS!`;
          nextTitle = 'SHIELD UPGRADE';
        }
      }
    } else {
      const tunicChestMap: Record<string, string> = {
        chest_tunic_t1: 'shadow_tunic',
        chest_tunic_t2: 'cobalt_mail_tunic',
        chest_tunic_t3: 'crimson_blood_mail',
        chest_tunic_t4: 'void_sovereign_mail'
      };

      if (prop.itemId && (prop.itemId === 'shadow_boomerang' || prop.itemId === 'shadow_crossbow' || prop.itemId === 'dark_bow')) {
        const item = shadowEngine.unlockYItem(prop.itemId, true);
        if (item) unlockedLabel = item.name.toUpperCase();
      } else if (prop.itemId && tunicChestMap[prop.itemId]) {
        const tunicSlug = tunicChestMap[prop.itemId];
        shadowEngine.unlockTunic(tunicSlug, true);
        const spec = combatEngine.getTunicSpec(tunicSlug);
        unlockedLabel = (spec?.displayName || tunicSlug).toUpperCase();
        subtitle = `+${spec?.defenseBonus ?? 0} DEF · EQUIPPED IN PACK -> GEAR`;
      } else if (prop.itemId === 'chest_debug_weapons') {
        shadowEngine.unlockAllCombatGear();
        unlockedLabel = 'FULL COMBAT ARSENAL';
        subtitle = 'ALL 4 SWORDS, 4 ARMORS & 4 SHIELDS UNLOCKED IN GEAR';
      }
    }

    if (prop.worldFlag) {
      bejsonEngine.worldState.setFlag(prop.worldFlag, true);
      bejsonEngine.worldState.reconcileQuests(bejsonEngine.getEvalContext(shadowEngine.rupees));
    }

    bejsonEngine.cutsceneVM.ppu.banner = {
      title: `GOT ${unlockedLabel}!`,
      subtitle,
      timer: 85,
      maxTimer: 85
    };

    return {
      ...prop,
      opened: !stayReopenable,
      openAnimTimer: 55,
      cooldownTimer: 32,
      upgradeTier: grantedTier,
      title: nextTitle
    };
  }, []);

  const syncPropsForLevel = useCallback((levelSlug: string) => {
    if (levelSlug === 'debug_chamber') {
      const cx = 512;
      const cy = 512;
      const loadedProps: DestructibleProp[] = [
        // NW Arsenal Pedestal (Dark Bow) & Breakable Combat Targets
        { id: 'ped_bow', x: 320, y: 384, type: 'pedestal', destroyed: false, itemId: 'dark_bow', icon: '🏹', title: 'DARK BOW' },
        { id: 'p1', x: cx - 180, y: cy - 60, type: 'pot', destroyed: false },
        { id: 'p2', x: cx - 220, y: cy - 60, type: 'bush', destroyed: false },
        { id: 'p3', x: cx - 140, y: cy - 60, type: 'pot', destroyed: false },
        { id: 'p4', x: cx - 260, y: cy - 60, type: 'bush', destroyed: false }
      ];
      let hasBoomerangChest = false;
      let hasCrossbowChest = false;

      const debugWorldObjects = bejsonEngine.getLevelWorldObjects(levelSlug);
      for (const obj of debugWorldObjects) {
        const oSlug = obj.slug;
        if (oSlug === 'chest_boomerang') {
          hasBoomerangChest = true;
          loadedProps.push({
            id: oSlug,
            x: (obj.tileX || 24) * 16,
            y: (obj.tileY || 24) * 16,
            type: 'chest',
            destroyed: false,
            opened: shadowEngine.isYItemUnlocked('shadow_boomerang'),
            itemId: 'shadow_boomerang',
            worldFlag: 'dbg_chest_boomerang_opened',
            icon: '🪃',
            title: 'BOOMERANG'
          });
        } else if (oSlug === 'chest_crossbow') {
          hasCrossbowChest = true;
          loadedProps.push({
            id: oSlug,
            x: (obj.tileX || 28) * 16,
            y: (obj.tileY || 24) * 16,
            type: 'chest',
            destroyed: false,
            opened: shadowEngine.isYItemUnlocked('shadow_crossbow'),
            itemId: 'shadow_crossbow',
            worldFlag: 'dbg_chest_crossbow_opened',
            icon: '🎯',
            title: 'CROSSBOW'
          });
        } else if (oSlug === 'chest_debug_weapons') {
          loadedProps.push({
            id: oSlug,
            x: (obj.tileX || 6) * 16,
            y: (obj.tileY || 6) * 16,
            type: 'chest',
            destroyed: false,
            opened: shadowEngine.isSwordUnlocked('ganon_doom_blade') && shadowEngine.isShieldUnlocked('malice_aegis_shield'),
            itemId: 'chest_debug_weapons',
            icon: '⚔️',
            title: 'ARSENAL CHEST'
          });
        } else if (oSlug === 'chest_upgrade_sword') {
          const allSwords = combatEngine.getAllSwords();
          const hasLocked = allSwords.some(s => !shadowEngine.isSwordUnlocked(s.slug));
          const curTier = combatEngine.getSwordSpec(shadowEngine.equippedSwordSlug)?.sortOrder ?? 1;
          loadedProps.push({
            id: oSlug,
            x: (obj.tileX || 17) * 16,
            y: (obj.tileY || 17) * 16,
            type: 'chest',
            destroyed: false,
            opened: !hasLocked,
            upgradeKind: 'SWORD',
            upgradeTier: curTier,
            icon: '⚔️',
            title: 'SWORD UPGRADE'
          });
        } else if (oSlug === 'chest_upgrade_armor') {
          const allTunics = combatEngine.getAllTunics();
          const hasLocked = allTunics.some(t => !shadowEngine.isTunicUnlocked(t.slug));
          const curTier = combatEngine.getTunicSpec(shadowEngine.equippedTunicSlug)?.sortOrder ?? 1;
          loadedProps.push({
            id: oSlug,
            x: (obj.tileX || 20) * 16,
            y: (obj.tileY || 17) * 16,
            type: 'chest',
            destroyed: false,
            opened: !hasLocked,
            upgradeKind: 'ARMOR',
            upgradeTier: curTier,
            icon: '🛡️',
            title: 'ARMOR UPGRADE'
          });
        } else if (oSlug === 'chest_upgrade_shield') {
          const allShields = combatEngine.getAllShields();
          const hasLocked = allShields.some(sh => !shadowEngine.isShieldUnlocked(sh.slug));
          const curTier = combatEngine.getShieldSpec(shadowEngine.equippedShieldSlug)?.sortOrder ?? 1;
          loadedProps.push({
            id: oSlug,
            x: (obj.tileX || 23) * 16,
            y: (obj.tileY || 17) * 16,
            type: 'chest',
            destroyed: false,
            opened: !hasLocked,
            upgradeKind: 'SHIELD',
            upgradeTier: curTier,
            icon: '🔰',
            title: 'SHIELD UPGRADE'
          });
        } else if (oSlug.startsWith('chest_tunic_')) {
          loadedProps.push({
            id: oSlug,
            x: (obj.tileX || 26) * 16,
            y: (obj.tileY || 26) * 16,
            type: 'chest',
            destroyed: false,
            opened: false,
            itemId: oSlug,
            icon: '🛡️',
            title: (obj.displayName || oSlug).replace(' Chest', '')
          });
        }
      }

      if (!hasBoomerangChest) {
        loadedProps.push({
          id: 'chest_boomerang',
          x: 384,
          y: 384,
          type: 'chest',
          destroyed: false,
          opened: shadowEngine.isYItemUnlocked('shadow_boomerang'),
          itemId: 'shadow_boomerang',
          worldFlag: 'dbg_chest_boomerang_opened',
          icon: '🪃',
          title: 'BOOMERANG'
        });
      }
      if (!hasCrossbowChest) {
        loadedProps.push({
          id: 'chest_crossbow',
          x: 448,
          y: 384,
          type: 'chest',
          destroyed: false,
          opened: shadowEngine.isYItemUnlocked('shadow_crossbow'),
          itemId: 'shadow_crossbow',
          worldFlag: 'dbg_chest_crossbow_opened',
          icon: '🎯',
          title: 'CROSSBOW'
        });
      }
      propsRef.current = loadedProps;
    } else if (levelSlug === 'shadow_cave') {
      // Shadow Cave Alcove Supply Urns (tucked neatly into West/East Ritual Alcoves)
      propsRef.current = [
        { id: 'sc_pot_nw', x: 88, y: 220, type: 'pot', destroyed: false },
        { id: 'sc_pot_ne', x: 424, y: 220, type: 'pot', destroyed: false },
        { id: 'sc_pot_sw', x: 88, y: 292, type: 'pot', destroyed: false },
        { id: 'sc_pot_se', x: 424, y: 292, type: 'pot', destroyed: false }
      ];
    } else {
      // Empty 8x8 Overworld Grid has 0 pre-populated location props
      propsRef.current = [];
    }
  }, []);

  useEffect(() => {
    syncEnemiesForLevel(bejsonEngine.currentLevelSlug);
    syncPropsForLevel(bejsonEngine.currentLevelSlug);
  }, [syncEnemiesForLevel, syncPropsForLevel, isDebugMode, debugResetNonce]);

  // Execute Sword Slash (BEJSON-Driven Swing Cadence, Reach, Attack Bonus, Affinity & Charge Multipliers)
  const executeSwordSlash = useCallback(
    (chargeMode: ChargeAttackMode = 'NORMAL') => {
      if (bejsonEngine.cutsceneVM.isInputLocked() || bejsonEngine.dialogEngine.isOpen()) return;
      if (isSheathedRef.current) {
        isSheathedRef.current = false;
        soundEngine.playChimeSFX();
        bHeldTimeRef.current = 0;
        return;
      }

      if (chargeMode === 'NORMAL' && (swordCooldownRef.current > 0 || (slashAnimRef.current && slashAnimRef.current.timer > 0))) {
        return;
      }

      const swordSpec = combatEngine.getSwordSpec(shadowEngine.equippedSwordSlug);
      const playerStat = combatEngine.getActorStats('player');
      const cooldownFrames = combatEngine.getSwingCooldownFrames(shadowEngine.equippedSwordSlug);
      const swingFrames = Math.max(12, Math.min(24, Math.round(cooldownFrames * 0.8)));
      const reach = swordSpec?.reachPx ?? 22;
      const bladeColor = swordSpec?.colorHex ?? '#DE2626';
      const swordTier = swordSpec?.sortOrder ?? 1;

      soundEngine.playSlashSFX(swordTier);
      if (chargeMode === 'HELD_2S') {
        screenEffects.triggerFlash('#FFFFFF', 0.25, 0.14);
      }
      const px = bejsonEngine.playerX;
      const py = bejsonEngine.playerY;
      const dir = bejsonEngine.playerFacing;

      const varIdx = swordVariationRef.current % 3;
      swordVariationRef.current = (swordVariationRef.current + 1) % 3;

      slashAnimRef.current = {
        x: px,
        y: py,
        dir,
        timer: swingFrames,
        maxTimer: swingFrames,
        variation: varIdx,
        reachPx: reach,
        colorHex: bladeColor,
        chargeMode,
        swordTier
      };
      swordCooldownRef.current = chargeMode === 'HELD_2S' ? cooldownFrames + 6 : cooldownFrames;

      let hitX = px;
      let hitY = py;
      const strikeDist = reach + 8;
      if (dir === 'UP') hitY -= strikeDist;
      if (dir === 'DOWN') hitY += strikeDist;
      if (dir === 'LEFT') hitX -= strikeDist;
      if (dir === 'RIGHT') hitX += strikeDist;

      const boxHalf = Math.round(14 + reach * 0.25);

      // Cut bushes / break pots / open chests / activate pedestals with AABB check
      propsRef.current = propsRef.current.map(prop => {
        if (!prop.destroyed && physicsEngine.checkAABBRaw(hitX - boxHalf, hitY - boxHalf, boxHalf * 2, boxHalf * 2, prop.x - 10, prop.y - 10, 20, 20)) {
          if (prop.type === 'chest') {
            return openChestProp(prop);
          }
          if (prop.type === 'pedestal') {
            if (prop.itemId) {
              shadowEngine.unlockYItem(prop.itemId, true);
              soundEngine.playChimeSFX();
              screenEffects.triggerFlash('#FFFFFF', 0.3, 0.2);
            }
            return prop;
          }
          if (prop.type === 'pot') {
            soundEngine.playPotBreakSFX();
          } else {
            soundEngine.playBushCutSFX();
          }
          projectilePhysics.spawnDrop(prop.x, prop.y);
          return { ...prop, destroyed: true };
        }
        return prop;
      });

      // Evaluate BEJSON Combat Damage Formula & Vector Knockback against Enemies
      const attackerBase = playerStat?.baseAttack ?? 20;
      const swordBonus = swordSpec?.attackBonus ?? 15;
      const attackerAffinity: CombatAffinity = swordSpec?.affinity ?? playerStat?.affinity ?? 'DARK';

      enemiesRef.current = enemiesRef.current.map(enemy => {
        if (enemy.hp <= 0) return enemy;
        const isHit = physicsEngine.checkAABBRaw(
          hitX - boxHalf - 2,
          hitY - boxHalf - 2,
          (boxHalf + 2) * 2,
          (boxHalf + 2) * 2,
          enemy.x - 12,
          enemy.y - 12,
          24,
          24
        );
        if (isHit) {
          const hit = combatEngine.calculateCombatHit({
            attackerBaseAttack: attackerBase,
            swordBonus,
            attackerAffinity,
            defenderAffinity: enemy.affinity,
            chargeMode,
            targetBaseDefense: enemy.defense,
            tunicDefense: 0,
            shieldBlocking: false
          });

          screenEffects.triggerShake(chargeMode === 'HELD_2S' ? 8 : 6, 0.22);
          const newHp = Math.max(0, enemy.hp - hit.finalDamage);
          const tag =
            chargeMode === 'HELD_2S'
              ? `-${hit.finalDamage} CHG!`
              : hit.affinityMult > 1
              ? `-${hit.finalDamage} ★`
              : `-${hit.finalDamage}`;
          pushCombatPopup(enemy.x, enemy.y - 16, tag, hit.affinityMult > 1 ? '#fde047' : '#ffffff');

          if (newHp === 0) {
            soundEngine.playEnemyDeathSFX();
            projectilePhysics.spawnDrop(enemy.x, enemy.y);
          } else {
            soundEngine.playHitSFX();
          }

          const kbForce = chargeMode === 'HELD_2S' ? 11.5 : 8.5;
          const kb = physicsEngine.calculateKnockbackVector(px, py, enemy.x, enemy.y, kbForce);
          return {
            ...enemy,
            hp: newHp,
            hurtTime: 14,
            knockback: kb
          };
        }
        return enemy;
      });
    },
    [openChestProp, pushCombatPopup]
  );

  // Whirling Blade (Full 360° Spin Attack — BEJSON ChargeMult 1.80x + High-Risk Recovery)
  const executeWhirlingBlade = useCallback(() => {
    if (bejsonEngine.cutsceneVM.isInputLocked() || bejsonEngine.dialogEngine.isOpen()) return;
    const swordSpec = combatEngine.getSwordSpec(shadowEngine.equippedSwordSlug);
    const playerStat = combatEngine.getActorStats('player');
    const reach = swordSpec?.reachPx ?? 22;
    const bladeColor = swordSpec?.colorHex ?? '#DE2626';
    const swordTier = swordSpec?.sortOrder ?? 1;
    const spinRadius = reach + 18;

    soundEngine.playSpinAttackSFX(swordTier);
    screenEffects.triggerShake(12, 0.4);
    screenEffects.triggerFlash('#DE2626', 0.35, 0.2);
    const px = bejsonEngine.playerX;
    const py = bejsonEngine.playerY;

    spinAnimRef.current = { x: px, y: py, timer: 22, maxTimer: 22, reachPx: reach, colorHex: bladeColor, swordTier };
    // High-risk / high-reward spin recovery window scaled from weapon cadence
    swordCooldownRef.current = combatEngine.getSwingCooldownFrames(shadowEngine.equippedSwordSlug) + 16;

    const attackerBase = playerStat?.baseAttack ?? 20;
    const swordBonus = swordSpec?.attackBonus ?? 15;
    const attackerAffinity: CombatAffinity = swordSpec?.affinity ?? playerStat?.affinity ?? 'DARK';

    // Damage surrounding enemies with 360° Vector Knockback using BEJSON 1.80x Spin Multiplier
    enemiesRef.current = enemiesRef.current.map(enemy => {
      if (enemy.hp <= 0) return enemy;
      const isHit = physicsEngine.checkAABBRaw(
        px - spinRadius,
        py - spinRadius,
        spinRadius * 2,
        spinRadius * 2,
        enemy.x - 12,
        enemy.y - 12,
        24,
        24
      );
      if (isHit) {
        const hit = combatEngine.calculateCombatHit({
          attackerBaseAttack: attackerBase,
          swordBonus,
          attackerAffinity,
          defenderAffinity: enemy.affinity,
          chargeMode: 'SPIN',
          targetBaseDefense: enemy.defense,
          tunicDefense: 0,
          shieldBlocking: false
        });
        const newHp = Math.max(0, enemy.hp - hit.finalDamage);
        pushCombatPopup(enemy.x, enemy.y - 18, `-${hit.finalDamage} SPIN!`, '#DE2626', 50);

        if (newHp === 0) {
          soundEngine.playEnemyDeathSFX();
          projectilePhysics.spawnDrop(enemy.x, enemy.y);
        } else {
          soundEngine.playHitSFX();
        }

        const kb = physicsEngine.calculateKnockbackVector(px, py, enemy.x, enemy.y, 14.0);
        return {
          ...enemy,
          hp: newHp,
          hurtTime: 16,
          knockback: kb
        };
      }
      return enemy;
    });

    // Cut all surrounding bushes & pots
    propsRef.current = propsRef.current.map(prop => {
      if (!prop.destroyed && physicsEngine.checkAABBRaw(px - spinRadius, py - spinRadius, spinRadius * 2, spinRadius * 2, prop.x - 10, prop.y - 10, 20, 20)) {
        if (prop.type === 'pot') {
          soundEngine.playPotBreakSFX();
        } else {
          soundEngine.playBushCutSFX();
        }
        projectilePhysics.spawnDrop(prop.x, prop.y);
        return { ...prop, destroyed: true };
      }
      return prop;
    });
  }, [pushCombatPopup]);

  // Activate Currently Selected Y-Button Item
  const executeYItem = useCallback(() => {
    if (bejsonEngine.cutsceneVM.isInputLocked() || bejsonEngine.dialogEngine.isOpen()) return;
    isSheathedRef.current = false;
    const activeItem = shadowEngine.getActiveYItem();
    if (!activeItem || !activeItem.unlocked) return;

    const px = bejsonEngine.playerX;
    const py = bejsonEngine.playerY;
    const dir = bejsonEngine.playerFacing;

    if (activeItem.id === 'shadow_boomerang') {
      if (projectilePhysics.boomerangs.length > 0) return;
      soundEngine.playBoomerangSFX();
      projectilePhysics.spawnBoomerang(px, py, dir, 0);
    } else if (activeItem.id === 'dark_bow') {
      if (bowCooldownRef.current > 0) return; // Controlled reciprocation speed limit!
      if (shadowEngine.arrows <= 0) return;
      shadowEngine.arrows--;
      bowCooldownRef.current = 26; // ~0.43s reloading cooldown between shots

      soundEngine.playSlashSFX();

      let vx = 0;
      let vy = 0;
      const arrowSpeed = 5.2; // Controlled, realistic arrow velocity
      if (dir === 'UP') vy = -arrowSpeed;
      if (dir === 'DOWN') vy = arrowSpeed;
      if (dir === 'LEFT') vx = -arrowSpeed;
      if (dir === 'RIGHT') vx = arrowSpeed;

      otherProjectilesRef.current.push({ x: px, y: py, vx, vy, type: 'arrow', timer: 55 });
    } else if (activeItem.id === 'shadow_crossbow') {
      if (bowCooldownRef.current > 0) return;
      if (shadowEngine.arrows <= 0) return;
      shadowEngine.arrows--;
      bowCooldownRef.current = 38;
      soundEngine.playSlashSFX();
      let vx = 0;
      let vy = 0;
      const boltSpeed = 6.2;
      if (dir === 'UP') vy = -boltSpeed;
      if (dir === 'DOWN') vy = boltSpeed;
      if (dir === 'LEFT') vx = -boltSpeed;
      if (dir === 'RIGHT') vx = boltSpeed;
      otherProjectilesRef.current.push({ x: px, y: py, vx, vy, type: 'bolt', timer: 65 });
    } else if (activeItem.id === 'dark_bombs') {
      if (shadowEngine.bombs <= 0) return;
      shadowEngine.bombs--;
      soundEngine.playDarkAuraSFX();

      otherProjectilesRef.current.push({ x: px, y: py, vx: 0, vy: 0, type: 'bomb', timer: 60 });
    } else if (activeItem.id === 'dark_elixir') {
      if (bejsonEngine.playerHp < bejsonEngine.playerMaxHp) {
        bejsonEngine.playerHp = Math.min(bejsonEngine.playerMaxHp, bejsonEngine.playerHp + 50);
        bejsonEngine.magicPoints = Math.min(bejsonEngine.maxMagicPoints, bejsonEngine.magicPoints + 50);
        soundEngine.playChimeSFX();
      }
    }
  }, []);

  // Context Action A-Button (DO Window + BEJSON 105a Conditional ON_INTERACT Triggers)
  const executeInteract = useCallback(() => {
    // 1. If a BEJSON dialog graph is open, A/E advances it seamlessly on mobile & desktop
    if (bejsonEngine.dialogEngine.isOpen()) {
      bejsonEngine.dialogEngine.advance(
        bejsonEngine.worldState,
        bejsonEngine.getEvalContext(shadowEngine.rupees)
      );
      soundEngine.playChimeSFX();
      return;
    }

    // 2. Ignore world interaction while a locking cutscene controls actors
    if (bejsonEngine.cutsceneVM.isInputLocked()) return;

    // 3. Evaluate BEJSON 105a Conditional ON_INTERACT Triggers (e.g., Castle Door, Cave Altar)
    const bridge = buildCutsceneBridge();
    if (
      bejsonEngine.cutsceneVM.evaluateInteractTriggers(
        bejsonEngine.worldState,
        bejsonEngine.dialogEngine,
        bridge
      )
    ) {
      soundEngine.playChimeSFX();
      return;
    }

    const px = bejsonEngine.playerX;
    const py = bejsonEngine.playerY;

    let interactedProp = false;
    propsRef.current = propsRef.current.map(prop => {
      if (!prop.destroyed && physicsEngine.checkAABBRaw(px - 22, py - 22, 44, 44, prop.x - 12, prop.y - 12, 24, 24)) {
        if (prop.type === 'chest') {
          interactedProp = true;
          if (!prop.opened) {
            return openChestProp(prop);
          }
          soundEngine.playTextBeepSFX();
          return prop;
        }
        if (prop.type === 'pedestal') {
          if (prop.itemId) {
            shadowEngine.unlockYItem(prop.itemId, true);
            soundEngine.playChimeSFX();
            screenEffects.triggerFlash('#FFFFFF', 0.3, 0.2);
            bejsonEngine.cutsceneVM.ppu.banner = {
              title: `EQUIPPED ${prop.title || 'ITEM'}`,
              subtitle: 'PRESS [Y] TO USE',
              timer: 65,
              maxTimer: 65
            };
            interactedProp = true;
          }
          return prop;
        }
        soundEngine.playChimeSFX();
        interactedProp = true;
        projectilePhysics.spawnDrop(prop.x, prop.y);
        return { ...prop, destroyed: true };
      }
      return prop;
    });

    if (interactedProp) return;

    // Ganon interaction in Ganon Sanctuary
    if (bejsonEngine.currentLevelSlug === 'ganon_sanctuary' && Math.hypot(px - 512, py - 200) < 60) {
      const evt = bejsonEngine.triggerOpeningCutscene();
      if (evt) {
        soundEngine.playDarkAuraSFX();
        onTriggerDialogue(evt);
        openingTriggeredRef.current = true;
      }
    }

    // Princess Zelda interaction in Princess Tower
    if (bejsonEngine.currentLevelSlug === 'princess_tower' && Math.hypot(px - 256, py - 180) < 50) {
      const evt = bejsonEngine.getEventByUuid('994b1b9c-42b1-415f-8d21-6233d9672392');
      if (evt) {
        soundEngine.playChimeSFX();
        onTriggerDialogue(evt);
      }
    }
  }, [onTriggerDialogue, buildCutsceneBridge, openChestProp]);

  const handleJoystickMove = useCallback((x: number, y: number) => {
    joystickVectorRef.current = { x, y };
  }, []);

  // Keyboard Listeners (including Shield Guard / Perfect Block on Shift/L and Sheath on F)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isModalOpenRef.current) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      const key = e.key.toLowerCase();
      const wasDown = Boolean(keysRef.current[key]);
      keysRef.current[key] = true;

      if ((key === 'shift' || key === 'l') && !wasDown) {
        if (!isSheathedRef.current) {
          isShieldBlockingRef.current = true;
          perfectBlockTimerRef.current = combatEngine.getPerfectBlockWindowFrames();
        }
      }
      if (key === 'f' && !wasDown) {
        isSheathedRef.current = !isSheathedRef.current;
        if (isSheathedRef.current) isShieldBlockingRef.current = false;
        soundEngine.playChimeSFX();
      }
      if ((key === 'j' || key === 'z' || key === 'b') && !wasDown) {
        executeSwordSlash('NORMAL');
      }
      if (key === 'k' || key === 'x') {
        if (bejsonEngine.cutsceneVM.isInputLocked() || bejsonEngine.dialogEngine.isOpen()) return;
        soundEngine.playChimeSFX();
        onOpenWorldMap();
      }
      if (key === 'y' || key === 'i') {
        executeYItem();
      }
      if (key === 'e' || key === 'a' || e.key === ' ') {
        executeInteract();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      keysRef.current[key] = false;
      if (key === 'shift' || key === 'l') {
        if (!keysRef.current['shift'] && !keysRef.current['l']) {
          isShieldBlockingRef.current = false;
          perfectBlockTimerRef.current = 0;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [executeSwordSlash, executeYItem, executeInteract, onOpenWorldMap]);

  // Main Render & AABB Physics Game Loop (60 FPS)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let tick = 0;

    const gameLoop = () => {
      tick++;

      // Current Level Map Specs
      const currentLvl = bejsonEngine.getCurrentLevelData();
      const tilesW = currentLvl?.width || 64;
      const tilesH = currentLvl?.height || 64;
      const tileUnitPx = 16;
      const mapWorldWidth = tilesW * tileUnitPx;
      const mapWorldHeight = tilesH * tileUnitPx;

      // Update Player Input & Velocity
      const speed = 2.8;
      let dx = 0;
      let dy = 0;

      if (keysRef.current['w'] || keysRef.current['arrowup']) {
        dy -= speed;
        bejsonEngine.playerFacing = 'UP';
      }
      if (keysRef.current['s'] || keysRef.current['arrowdown']) {
        dy += speed;
        bejsonEngine.playerFacing = 'DOWN';
      }
      if (keysRef.current['a'] || keysRef.current['arrowleft']) {
        dx -= speed;
        bejsonEngine.playerFacing = 'LEFT';
      }
      if (keysRef.current['d'] || keysRef.current['arrowright']) {
        dx += speed;
        bejsonEngine.playerFacing = 'RIGHT';
      }

      // Analog Joystick Input
      const jx = joystickVectorRef.current.x;
      const jy = joystickVectorRef.current.y;
      if (Math.hypot(jx, jy) > 0.15) {
        dx = jx * speed;
        dy = jy * speed;
        if (Math.abs(jx) > Math.abs(jy)) {
          bejsonEngine.playerFacing = jx > 0 ? 'RIGHT' : 'LEFT';
        } else {
          bejsonEngine.playerFacing = jy > 0 ? 'DOWN' : 'UP';
        }
      }

      const isMoving = Math.hypot(dx, dy) > 0.1;

      // Keep enemies & destructible props strictly synced across any map/menu/portal warp
      if (lastSyncedLevelSlugRef.current !== bejsonEngine.currentLevelSlug) {
        lastSyncedLevelSlugRef.current = bejsonEngine.currentLevelSlug;
        syncEnemiesForLevel(bejsonEngine.currentLevelSlug);
        syncPropsForLevel(bejsonEngine.currentLevelSlug);
      }

      // Active Biome Audio Profile Calculation & Environmental Synth Dispatch
      let activeBiomeSlug = 'dark_grass';
      if (currentLvl?.slug === 'debug_chamber') {
        const pTileX = Math.floor(bejsonEngine.playerX / tileUnitPx);
        const pTileY = Math.floor(bejsonEngine.playerY / tileUnitPx);
        if (pTileX < 32 && pTileY < 32) activeBiomeSlug = 'dark_grass';
        else if (pTileX >= 32 && pTileY < 32) activeBiomeSlug = 'sanctuary_obsidian';
        else if (pTileX < 32 && pTileY >= 32) activeBiomeSlug = 'subterranean_cave';
        else activeBiomeSlug = 'desert_sand';
      } else if (currentLvl?.slug === 'ganon_sanctuary' || currentLvl?.slug === 'ganons_tower') {
        activeBiomeSlug = 'sanctuary_obsidian';
      } else if (currentLvl?.slug === 'forgotten_cavern' || currentLvl?.slug === 'shadow_cave') {
        activeBiomeSlug = 'subterranean_cave';
      }

      const activeAudioProf = bejsonGaming.getAudioProfileForBiome(activeBiomeSlug);

      if (isMoving && tick % 16 === 0) {
        soundEngine.playBiomeFootstep(activeAudioProf);
      }

      if (tick % 30 === 0) {
        soundEngine.updateAmbientBiomeDrone(activeAudioProf);
      }

      // Sword B Button Charging (Monotonic: Held 2s [120f] = 1.40x Heavy Charge Slash; Full Charge [160f] = 1.80x Spin Attack)
      const hold2sFrames = combatEngine.getRules().charge2sHoldFrames || 120;
      const fullSpinFrames = hold2sFrames + 40;
      if (keysRef.current['b'] || keysRef.current['j'] || keysRef.current['z']) {
        bHeldTimeRef.current++;
        if (bHeldTimeRef.current > 25 && !isSheathedRef.current) {
          isChargingRef.current = true;
          if (bHeldTimeRef.current === hold2sFrames || bHeldTimeRef.current === fullSpinFrames) {
            soundEngine.playChimeSFX();
          }
        }
      } else {
        if (isChargingRef.current && !isSheathedRef.current) {
          if (bHeldTimeRef.current >= fullSpinFrames) {
            executeWhirlingBlade();
          } else if (bHeldTimeRef.current >= hold2sFrames) {
            executeSwordSlash('HELD_2S');
          }
        }
        bHeldTimeRef.current = 0;
        isChargingRef.current = false;
      }

      if (perfectBlockTimerRef.current > 0) {
        perfectBlockTimerRef.current--;
      }

      // Apply Player Knockback Physics & Friction Decay
      const pKb = playerKnockbackRef.current;
      dx += pKb.vx;
      dy += pKb.vy;
      physicsEngine.applyFriction(pKb, 0.82);

      if (swordCooldownRef.current > 0) swordCooldownRef.current--;
      if (bowCooldownRef.current > 0) bowCooldownRef.current--;

      if (playerHurtRef.current > 0) {
        playerHurtRef.current--;
      }

      // Step BEJSON 105a Cooperative Cutscene VM & 3-Phase Conditional Triggers
      const cutsceneBridge = buildCutsceneBridge();
      bejsonEngine.cutsceneVM.tick(bejsonEngine.worldState, bejsonEngine.dialogEngine, cutsceneBridge);

      const activeCsInfo = bejsonEngine.cutsceneVM.getActiveCutsceneInfo();
      const activeCsSlug = activeCsInfo ? activeCsInfo.slug : null;
      if (activeCsSlug !== lastCutsceneSlugRef.current) {
        lastCutsceneSlugRef.current = activeCsSlug;
        setActiveCutsceneSkip(activeCsInfo ? { title: activeCsInfo.title, skippable: activeCsInfo.skippable } : null);
        setCutsceneSpeed(bejsonEngine.cutsceneVM.getPlaybackSpeed());
      }

      // Freeze player movement when Game Over, Locking Cutscene, or Branching Dialog is active
      if (bejsonEngine.isGameOver || bejsonEngine.cutsceneVM.isInputLocked() || bejsonEngine.dialogEngine.isOpen()) {
        dx = 0;
        dy = 0;
      }

      // BEJSON-Driven Solid Tile Collision Check (Shadow Cave Lair + Ganon's Tower + All Crafted Overworld Sectors + Debug Chamber NE A* Pillars)
      const shadowCaveWorldObjs = bejsonEngine.currentLevelSlug === 'shadow_cave'
        ? bejsonEngine.getLevelWorldObjects('shadow_cave')
        : [];
      const ganonsTowerWorldObjs = bejsonEngine.currentLevelSlug === 'ganons_tower'
        ? bejsonEngine.getLevelWorldObjects('ganons_tower')
        : [];
      const isOverworld = bejsonEngine.isOverworldLevel(bejsonEngine.currentLevelSlug);
      const overworldWorldObjs = isOverworld
        ? bejsonEngine.getLevelWorldObjects(bejsonEngine.currentLevelSlug)
        : [];
      const isOverworldSolidAt = (testX: number, testY: number, halfW = 6, topOff = 2, botOff = 7): boolean => {
        const lvlSlug = bejsonEngine.currentLevelSlug;
        const lvlIsOverworld = bejsonEngine.isOverworldLevel(lvlSlug);
        if (!lvlIsOverworld && lvlSlug !== 'debug_chamber' && lvlSlug !== 'shadow_cave' && lvlSlug !== 'ganons_tower') return false;
        const minC = Math.floor((testX - halfW) / tileUnitPx);
        const maxC = Math.floor((testX + halfW) / tileUnitPx);
        const minR = Math.floor((testY - topOff) / tileUnitPx);
        const maxR = Math.floor((testY + botOff) / tileUnitPx);
        for (let rr = minR; rr <= maxR; rr++) {
          for (let cc = minC; cc <= maxC; cc++) {
            if (lvlIsOverworld) {
              const tile = bejsonEngine.getOverworldTile(cc, rr, lvlSlug);
              if (tile && tile.solid) return true;
            } else if (lvlSlug === 'shadow_cave') {
              const sc = bejsonEngine.getShadowCaveTile(cc, rr);
              if (sc && sc.solid) return true;
            } else if (lvlSlug === 'ganons_tower') {
              const gt = bejsonEngine.getGanonsTowerTile(cc, rr);
              if (gt && gt.solid) return true;
            } else if (lvlSlug === 'debug_chamber') {
              if (bejsonEngine.isDebugChamberPillarTile(cc, rr)) return true;
            }
          }
        }
        // Solid BEJSON WorldObject footprints in Shadow Cave, Ganon's Tower & Overworld Landmarks
        const activeObjs =
          lvlSlug === 'shadow_cave'
            ? shadowCaveWorldObjs
            : lvlSlug === 'ganons_tower'
            ? ganonsTowerWorldObjs
            : lvlIsOverworld
            ? overworldWorldObjs
            : [];
        if (activeObjs.length > 0) {
          for (const obj of activeObjs) {
            if (!obj.solid) continue;
            const ox = obj.slug === 'svg_ganon_throne' ? 256 : obj.tileX * tileUnitPx + 8;
            const oy = obj.tileY * tileUnitPx + 8;
            const radX =
              obj.slug === 'svg_ganon_throne'
                ? 36
                : obj.slug === 'svg_obsidian_throne_altar'
                ? 26
                : obj.slug === 'svg_rift_pedestal'
                ? 12
                : obj.slug === 'svg_ow_harbor_beacon'
                ? 11
                : 8;
            const radY =
              obj.slug === 'svg_ganon_throne'
                ? 18
                : obj.slug === 'svg_obsidian_throne_altar'
                ? 14
                : obj.slug === 'svg_rift_pedestal'
                ? 10
                : 8;
            if (
              testX + halfW > ox - radX &&
              testX - halfW < ox + radX &&
              testY + botOff > oy - radY &&
              testY - topOff < oy + radY
            ) {
              return true;
            }
          }
        }
        return false;
      };

      // AABB Bounding Box Collision Check for Player against Map Boundaries, Solid BEJSON Tiles & Props
      const moveSteps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 4));
      const stepDx = dx / moveSteps;
      const stepDy = dy / moveSteps;
      let nextPx = bejsonEngine.playerX;
      let nextPy = bejsonEngine.playerY;

      for (let s = 0; s < moveSteps; s++) {
        // Axis-separated X resolution
        const candX = Math.max(24, Math.min(mapWorldWidth - 24, nextPx + stepDx));
        let blockedX = isOverworldSolidAt(candX, nextPy);
        if (!blockedX) {
          for (const pr of propsRef.current) {
            if (!pr.destroyed && physicsEngine.checkAABBRaw(candX - 8, nextPy - 8, 16, 16, pr.x - 9, pr.y - 9, 18, 18)) {
              blockedX = true;
              break;
            }
          }
        }
        if (!blockedX) nextPx = candX;

        // Axis-separated Y resolution
        const candY = Math.max(24, Math.min(mapWorldHeight - 24, nextPy + stepDy));
        let blockedY = isOverworldSolidAt(nextPx, candY);
        if (!blockedY) {
          for (const pr of propsRef.current) {
            if (!pr.destroyed && physicsEngine.checkAABBRaw(nextPx - 8, candY - 8, 16, 16, pr.x - 9, pr.y - 9, 18, 18)) {
              blockedY = true;
              break;
            }
          }
        }
        if (!blockedY) nextPy = candY;
      }

      bejsonEngine.playerX = nextPx;
      bejsonEngine.playerY = nextPy;

      const px = bejsonEngine.playerX;
      const py = bejsonEngine.playerY;

      screenEffects.update(1 / 60);
      vfxEngine.update(1 / 60, canvas.width, canvas.height);

      // Dynamic Camera Viewport Follow System with $0600 Sector / Supertile Clamping
      const zoomScale = 1.25;
      const viewportWorldW = canvas.width / zoomScale;
      const viewportWorldH = canvas.height / zoomScale;

      if (isOverworld) {
        spatialWorldEngine.activeDomain = 'OVERWORLD';
        spatialWorldEngine.updateOverworldCameraClamps(px, py);
      } else if (bejsonEngine.currentLevelSlug === 'shadow_cave' || bejsonEngine.currentLevelSlug === 'ganons_tower') {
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

      const focusX = bejsonEngine.cutsceneVM.camera.active ? bejsonEngine.cutsceneVM.camera.x : px;
      const focusY = bejsonEngine.cutsceneVM.camera.active ? bejsonEngine.cutsceneVM.camera.y : py;

      let camX = focusX - viewportWorldW / 2 + screenEffects.shake.offsetX;
      let camY = focusY - viewportWorldH / 2 + screenEffects.shake.offsetY;

      camX = Math.max(clampMinX, Math.min(clampMaxX, camX));
      camY = Math.max(clampMinY, Math.min(clampMaxY, camY));

      // Frustum Culling bounds
      const minCol = Math.max(0, Math.floor(camX / tileUnitPx) - 1);
      const maxCol = Math.min(tilesW - 1, Math.ceil((camX + viewportWorldW) / tileUnitPx) + 1);
      const minRow = Math.max(0, Math.floor(camY / tileUnitPx) - 1);
      const maxRow = Math.min(tilesH - 1, Math.ceil((camY + viewportWorldH) / tileUnitPx) + 1);

      // Update Projectiles & Pickups
      projectilePhysics.updateBoomerangs(px, py, handleItemPickup);
      projectilePhysics.updateDroppedItems(px, py, handleItemPickup);

      // Build active object collision boxes (Props & World Wall Boundaries)
      const activeObjectCollisionBoxes: ObjectCollisionBox[] = [
        ...propsRef.current
          .filter(pr => !pr.destroyed)
          .map(pr => ({
            id: pr.id,
            x: pr.x,
            y: pr.y,
            width: 18,
            height: 18,
            isSolid: true,
            isBreakable: true,
            causesBoomerangReturn: false,
            boomerangCrushThrough: true
          })),
        {
          id: 'bound_top',
          x: mapWorldWidth / 2,
          y: 12,
          width: mapWorldWidth,
          height: 24,
          isSolid: true,
          isBreakable: false,
          causesBoomerangReturn: true,
          boomerangCrushThrough: false
        },
        {
          id: 'bound_bottom',
          x: mapWorldWidth / 2,
          y: mapWorldHeight - 12,
          width: mapWorldWidth,
          height: 24,
          isSolid: true,
          isBreakable: false,
          causesBoomerangReturn: true,
          boomerangCrushThrough: false
        },
        {
          id: 'bound_left',
          x: 12,
          y: mapWorldHeight / 2,
          width: 24,
          height: mapWorldHeight,
          isSolid: true,
          isBreakable: false,
          causesBoomerangReturn: true,
          boomerangCrushThrough: false
        },
        {
          id: 'bound_right',
          x: mapWorldWidth - 12,
          y: mapWorldHeight / 2,
          width: 24,
          height: mapWorldHeight,
          isSolid: true,
          isBreakable: false,
          causesBoomerangReturn: true,
          boomerangCrushThrough: false
        }
      ];

      // Check Boomerang collision with world objects & solid walls
      projectilePhysics.checkBoomerangObjectCollisions(
        activeObjectCollisionBoxes,
        (hitObj) => {
          // Breakable object hit: crush through & destroy prop, spawn drop
          const hitProp = propsRef.current.find(pr => pr.id === hitObj.id);
          if (hitProp && !hitProp.destroyed) {
            hitProp.destroyed = true;
            soundEngine.playHitSFX();
            screenEffects.triggerShake(4, 0.15);
            projectilePhysics.spawnDrop(hitProp.x, hitProp.y);
          }
        },
        (_b) => {
          // Solid non-breakable obstacle or boundary wall hit: bounce & return early!
          soundEngine.playHitSFX();
          screenEffects.triggerShake(3, 0.1);
        }
      );

      // Boomerang collision against solid BEJSON terrain tiles (castle walls, towers, moat)
      projectilePhysics.boomerangs.forEach(b => {
        if (b.outwardTimer > 0 && isOverworldSolidAt(b.x, b.y, 4, 4, 4)) {
          b.outwardTimer = 0;
          soundEngine.playHitSFX();
          screenEffects.triggerShake(3, 0.1);
        }
      });

      // Check Boomerang hit against enemies
      projectilePhysics.boomerangs.forEach(b => {
        enemiesRef.current = enemiesRef.current.map(e => {
          if (e.hp > 0 && physicsEngine.checkAABBRaw(b.x - 8, b.y - 8, 16, 16, e.x - 10, e.y - 10, 20, 20)) {
            soundEngine.playHitSFX();
            const newHp = Math.max(0, e.hp - 15);
            if (newHp === 0) projectilePhysics.spawnDrop(e.x, e.y);
            const kb = physicsEngine.calculateKnockbackVector(b.x, b.y, e.x, e.y, 6.0);
            return { ...e, hp: newHp, hurtTime: 10, knockback: kb };
          }
          return e;
        });
      });

      // Auto-trigger opening dialogue when walking up to Ganon
      if (
        bejsonEngine.currentLevelSlug === 'ganon_sanctuary' &&
        !openingTriggeredRef.current &&
        bejsonEngine.playerY <= 300
      ) {
        openingTriggeredRef.current = true;
        const evt = bejsonEngine.triggerOpeningCutscene();
        if (evt) {
          soundEngine.playDarkAuraSFX();
          onTriggerDialogue(evt);
        }
      }

      // Check level transition portals (Shadow Cave <-> Empty 8x8 Overworld Grid)
      const portals = bejsonEngine.getPortalsForLevel(bejsonEngine.currentLevelSlug);
      portals.forEach(port => {
        const portPxX = port.sourceX * tileUnitPx;
        const portPxY = port.sourceY * tileUnitPx;
        if (physicsEngine.checkAABBRaw(px - 10, py - 10, 20, 20, portPxX - 14, portPxY - 14, 28, 28)) {
          if (bejsonEngine.currentLevelSlug === 'overworld_grid') {
            spatialWorldEngine.enterShadowCaveFromOverworld(px, py);
          } else if (bejsonEngine.currentLevelSlug === 'shadow_cave') {
            spatialWorldEngine.exitShadowCaveToOverworld();
          } else if (bejsonEngine.currentLevelSlug === 'ganons_tower') {
            spatialWorldEngine.activeDomain = 'OVERWORLD';
          }
          bejsonEngine.switchLevelByUuid(port.targetLvlUuid, port.targetX, port.targetY);
          bejsonEngine.cutsceneVM.notifyLevelChanged(bejsonEngine.currentLevelSlug);
          syncEnemiesForLevel(bejsonEngine.currentLevelSlug);
          syncPropsForLevel(bejsonEngine.currentLevelSlug);
          soundEngine.playChimeSFX();
        }
      });

      // Update Other Projectiles
      otherProjectilesRef.current = otherProjectilesRef.current
        .map(p => {
          const nx = p.x + p.vx;
          const ny = p.y + p.vy;
          const nt = p.timer - 1;

          if (p.type === 'bomb' && nt === 0) {
            soundEngine.playHitSFX();
            enemiesRef.current = enemiesRef.current.map(e => {
              if (physicsEngine.checkAABBRaw(p.x - 30, p.y - 30, 60, 60, e.x - 10, e.y - 10, 20, 20)) {
                const newHp = Math.max(0, e.hp - 50);
                if (newHp === 0) projectilePhysics.spawnDrop(e.x, e.y);
                const kb = physicsEngine.calculateKnockbackVector(p.x, p.y, e.x, e.y, 16.0);
                return { ...e, hp: newHp, hurtTime: 15, knockback: kb };
              }
              return e;
            });
            propsRef.current = propsRef.current.map(pr => {
              if (physicsEngine.checkAABBRaw(p.x - 30, p.y - 30, 60, 60, pr.x - 10, pr.y - 10, 20, 20)) {
                projectilePhysics.spawnDrop(pr.x, pr.y);
                return { ...pr, destroyed: true };
              }
              return pr;
            });
          }

          if (p.type === 'arrow' || p.type === 'bolt') {
            if (isOverworldSolidAt(nx, ny, 3, 3, 3)) {
              soundEngine.playHitSFX();
              return { ...p, x: nx, y: ny, timer: 0 };
            }
            const isBolt = p.type === 'bolt';
            const dmg = isBolt ? 35 : 20;
            const kbForce = isBolt ? 12.0 : 8.0;
            enemiesRef.current = enemiesRef.current.map(e => {
              if (e.hp > 0 && physicsEngine.checkAABBRaw(nx - 4, ny - 4, 8, 8, e.x - 10, e.y - 10, 20, 20)) {
                soundEngine.playHitSFX();
                const newHp = Math.max(0, e.hp - dmg);
                if (newHp === 0) projectilePhysics.spawnDrop(e.x, e.y);
                const kb = physicsEngine.calculateKnockbackVector(p.x, p.y, e.x, e.y, kbForce);
                return { ...e, hp: newHp, hurtTime: isBolt ? 16 : 10, knockback: kb };
              }
              return e;
            });
          }

          return { ...p, x: nx, y: ny, timer: nt };
        })
        .filter(p => p.timer > 0);

      // Update Enemy AI, Stagger States & BEJSON Combat Contact Resolution (frozen on Game Over)
      const isSwingingNow = Boolean((slashAnimRef.current && slashAnimRef.current.timer > 0) || (spinAnimRef.current && spinAnimRef.current.timer > 0));
      const equippedTunicSpec = combatEngine.getTunicSpec(shadowEngine.equippedTunicSlug);
      const equippedShieldSpec = combatEngine.getShieldSpec(shadowEngine.equippedShieldSlug);
      const playerBaseStat = combatEngine.getActorStats('player');

      enemiesRef.current = bejsonEngine.isGameOver ? enemiesRef.current : enemiesRef.current.map(e => {
        if (e.hp <= 0) return e;

        // Apply Enemy Knockback & Friction
        let targetEx = e.x + e.knockback.vx;
        let targetEy = e.y + e.knockback.vy;
        physicsEngine.applyFriction(e.knockback, 0.82);

        const nextStagger = Math.max(0, e.staggerTimer - 1);

        // AI Chasing logic when not heavily knocked back and not staggered
        const dist = Math.hypot(bejsonEngine.playerX - targetEx, bejsonEngine.playerY - targetEy);
        if (nextStagger <= 0 && Math.hypot(e.knockback.vx, e.knockback.vy) < 0.5 && dist < 180 && dist > 18) {
          const eSpeed = e.type === 'guard' ? 1.4 : 0.9;
          targetEx += ((bejsonEngine.playerX - targetEx) / dist) * eSpeed;
          targetEy += ((bejsonEngine.playerY - targetEy) / dist) * eSpeed;
        }

        // Axis-separated BEJSON solid tile collision for enemies
        let ex = e.x;
        let ey = e.y;
        const clampedEx = Math.max(20, Math.min(mapWorldWidth - 20, targetEx));
        if (!isOverworldSolidAt(clampedEx, ey, 7, 4, 7)) ex = clampedEx;
        const clampedEy = Math.max(20, Math.min(mapWorldHeight - 20, targetEy));
        if (!isOverworldSolidAt(ex, clampedEy, 7, 4, 7)) ey = clampedEy;

        let updatedStagger = nextStagger;
        let updatedKnockback = e.knockback;

        // Check AABB collision with player (skipped while enemy is staggered)
        const hitPlayer = updatedStagger <= 0 && physicsEngine.checkAABBRaw(ex - 8, ey - 8, 16, 16, px - 8, py - 8, 16, 16);
        if (hitPlayer && playerHurtRef.current <= 0 && !bejsonEngine.isGameOver) {
          const relX = ex - px;
          const relY = ey - py;
          const facingDir = bejsonEngine.playerFacing;
          const isFacingEnemy =
            (facingDir === 'UP' && relY <= 4) ||
            (facingDir === 'DOWN' && relY >= -4) ||
            (facingDir === 'LEFT' && relX <= 4) ||
            (facingDir === 'RIGHT' && relX >= -4);

          const isActiveGuard = isShieldBlockingRef.current && !isSheathedRef.current;
          const isFrontalShield = !isSheathedRef.current && !isSwingingNow && isFacingEnemy;
          const shieldBlocking = isActiveGuard || isFrontalShield;
          const isPerfectBlock = isActiveGuard && perfectBlockTimerRef.current > 0;

          const hit = combatEngine.calculateCombatHit({
            attackerBaseAttack: e.attack,
            swordBonus: 0,
            attackerAffinity: e.affinity,
            defenderAffinity: playerBaseStat?.affinity ?? 'DARK',
            chargeMode: 'NORMAL',
            targetBaseDefense: playerBaseStat?.baseDefense ?? 8,
            tunicDefense: equippedTunicSpec?.defenseBonus ?? 5,
            shieldBlocking,
            shieldAbsorptionPct: equippedShieldSpec?.blockAbsorptionPct ?? 0.6,
            isPerfectBlock
          });

          if (!bejsonEngine.isGodMode && hit.finalDamage > 0) {
            bejsonEngine.playerHp = Math.max(0, bejsonEngine.playerHp - hit.finalDamage);
            if (bejsonEngine.playerHp <= 0) {
              bejsonEngine.isGameOver = true;
            }
          }

          if (hit.isPerfectBlock) {
            soundEngine.playShieldBlockSFX(true);
            screenEffects.triggerFlash('#FFFFFF', 0.42, 0.16);
            screenEffects.triggerShake(4, 0.12);
            pushCombatPopup(px, py - 24, 'PERFECT BLOCK!', '#fde047', 48);
            if (hit.didStagger) {
              updatedStagger = hit.staggerFrames;
              updatedKnockback = physicsEngine.calculateKnockbackVector(px, py, ex, ey, 9.5);
              pushCombatPopup(ex, ey - 22, 'STAGGERED!', '#38bdf8', 52);
            }
          } else if (hit.wasBlocked) {
            soundEngine.playShieldBlockSFX(false);
            screenEffects.triggerShake(4, 0.16);
            screenEffects.triggerFlash('#94a3b8', 0.22, 0.12);
            pushCombatPopup(
              px,
              py - 22,
              hit.finalDamage === 0 ? 'BLOCKED!' : `BLK -${hit.finalDamage}`,
              hit.finalDamage === 0 ? '#34d399' : '#e2e8f0',
              42
            );
          } else {
            soundEngine.playArmorImpactSFX(equippedTunicSpec?.sortOrder ?? 1);
            screenEffects.triggerShake(10, 0.35);
            screenEffects.triggerFlash('#DE2626', 0.55, 0.25);
            pushCombatPopup(px, py - 22, `-${hit.finalDamage} HP`, '#DE2626', 44);
          }

          playerHurtRef.current = 24; // Invincibility frames

          // Knockback resistance from equipped BEJSON shield when blocking
          const kbResist = shieldBlocking ? equippedShieldSpec?.knockbackResistPct ?? 0 : 0;
          const kbForce = 9.0 * (1 - kbResist);
          playerKnockbackRef.current = physicsEngine.calculateKnockbackVector(ex, ey, px, py, kbForce);
        }

        return {
          ...e,
          x: ex,
          y: ey,
          hurtTime: Math.max(0, e.hurtTime - 1),
          staggerTimer: updatedStagger,
          knockback: updatedKnockback
        };
      });

      // Update floating combat popups
      combatPopupsRef.current = combatPopupsRef.current
        .map(pop => ({ ...pop, y: pop.y - 0.35, timer: pop.timer - 1 }))
        .filter(pop => pop.timer > 0);

      // Clear Canvas Background
      ctx.fillStyle = '#050505';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // BEGIN WORLD TRANSFORM (CAMERA VIEWPORT CONTEXT)
      ctx.save();
      ctx.scale(zoomScale, zoomScale);
      ctx.translate(-camX, -camY);

      const isShadowCave = bejsonEngine.currentLevelSlug === 'shadow_cave';
      const isGanonsTower = bejsonEngine.currentLevelSlug === 'ganons_tower';
      const isGothicInterior = isShadowCave || isGanonsTower;

      // PASS 1 (BG1): Terrain grid & floor decals
      renderTerrainPass({
        ctx,
        minCol,
        maxCol,
        minRow,
        maxRow,
        tilesW,
        tilesH,
        tileUnitPx,
        camX,
        camY,
        viewportWorldW,
        viewportWorldH,
        tick,
        isShadowCave,
        isGanonsTower,
        isGothicInterior,
        shadowCaveWorldObjs,
        ganonsTowerWorldObjs
      });

      // PASS 2 & 3: Y-sorted entities, player, enemies, props, BG2 overhead arches & combat popups
      renderEntityAndOverheadPasses({
        ctx,
        px,
        py,
        camX,
        camY,
        viewportWorldW,
        viewportWorldH,
        tileUnitPx,
        tick,
        isShadowCave,
        isGanonsTower,
        isGothicInterior,
        isOverworld,
        isMoving,
        isSheathed: isSheathedRef.current,
        isShieldBlocking: isShieldBlockingRef.current,
        perfectBlockTimer: perfectBlockTimerRef.current,
        playerHurtTimer: playerHurtRef.current,
        isCharging: isChargingRef.current,
        bHeldTime: bHeldTimeRef.current,
        slashAnim: slashAnimRef.current,
        spinAnim: spinAnimRef.current,
        equippedTunicColor: equippedTunicSpec?.colorHex,
        equippedShieldColor: equippedShieldSpec?.colorHex,
        equippedSwordTier: combatEngine.getSwordSpec(shadowEngine.equippedSwordSlug)?.sortOrder ?? 1,
        equippedTunicTier: equippedTunicSpec?.sortOrder ?? 1,
        equippedShieldTier: equippedShieldSpec?.sortOrder ?? 1,
        shadowCaveWorldObjs,
        ganonsTowerWorldObjs,
        overworldWorldObjs,
        props: propsRef.current,
        enemies: enemiesRef.current,
        otherProjectiles: otherProjectilesRef.current,
        combatPopups: combatPopupsRef.current,
        cutsceneBridge
      });

      ctx.restore(); // END WORLD TRANSFORM

      // PASS 4 & 5: Dynamic darkness, Blood-Moon atmosphere, BG3 Canvas HUD, PPU & Screen Effects
      renderHudAndAtmospherePasses({
        ctx,
        canvasW: canvas.width,
        canvasH: canvas.height,
        px,
        py,
        camX,
        camY,
        zoomScale,
        tileUnitPx,
        tick,
        isShadowCave,
        isGanonsTower,
        isGothicInterior,
        shadowCaveWorldObjs,
        ganonsTowerWorldObjs,
        lastOverworldSectorRef,
        sectorBannerRef
      });

      animId = requestAnimationFrame(gameLoop);
    };

    gameLoop();

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [syncEnemiesForLevel, onTriggerDialogue, executeSwordSlash, executeWhirlingBlade, handleItemPickup, buildCutsceneBridge, pushCombatPopup]);

  const hasDialogOpen = Boolean(schemaDialog || activeDialogue);

  return (
    <div className="relative w-full h-full bg-zinc-950 flex flex-col items-center justify-center p-2 overflow-y-auto">
      {/* HTML5 Pixel Canvas with Overlaid HUD - Maximized Viewport */}
      <div className="relative border-4 border-zinc-800 rounded-lg overflow-hidden shadow-[0_0_30px_rgba(222,38,38,0.4)] bg-black w-full max-w-[min(100%,62vh,36rem)] aspect-square flex items-center justify-center max-h-[62vh]">
        <canvas
          ref={canvasRef}
          width={448}
          height={448}
          className="w-full h-full image-rendering-pixelated cursor-crosshair"
        />

        {/* CRT Scanline Overlay */}
        {crtEnabled && (
          <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,_rgba(0,0,0,0.25)_50%)] bg-[length:100%_4px]" />
        )}

        {/* Debug Domain Indicator Badge */}
        {isDebugMode && (
          <div className="absolute top-2 left-2 pointer-events-none bg-amber-500/20 border border-amber-500/60 text-amber-300 text-[9px] font-mono font-bold px-2 py-0.5 rounded shadow-lg backdrop-blur-sm flex items-center gap-1.5 z-20">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
            DEBUG DOMAIN
          </div>
        )}

        {/* Cutscene Fast-Forward (1x/2x/4x) & Skip Controls */}
        {activeCutsceneSkip?.skippable && (
          <div className="absolute top-2 right-2 z-30 flex items-center gap-1">
            <button
              onClick={() => {
                const next = bejsonEngine.cutsceneVM.cyclePlaybackSpeed();
                setCutsceneSpeed(next);
                soundEngine.playTextBeepSFX();
              }}
              className="px-2 py-1 bg-black/90 hover:bg-zinc-800 text-white text-[9px] font-mono font-bold uppercase border border-white/40 rounded cursor-pointer transition-colors"
              title="Fast-Forward Cutscene Speed"
            >
              {cutsceneSpeed}x ⏩
            </button>
            <button
              onClick={() => {
                bejsonEngine.cutsceneVM.skipActiveCutscene(
                  bejsonEngine.worldState,
                  bejsonEngine.dialogEngine,
                  buildCutsceneBridge()
                );
                soundEngine.playChimeSFX();
              }}
              className="px-2 py-1 bg-black/90 hover:bg-[#DE2626] text-white text-[9px] font-mono font-bold uppercase border border-[#DE2626] rounded cursor-pointer transition-colors"
            >
              SKIP ⏭
            </button>
          </div>
        )}
      </div>

      {/* Retro Gamepad Deck + Input-Overlaying Dialogue Box (Matched Width to Canvas, Centered!) */}
      <div className="relative w-full max-w-[min(100%,62vh,36rem)] mx-auto">
        <GamepadDeck
          onJoystickMove={handleJoystickMove}
          onButtonPressA={executeInteract}
          onButtonPressB={() => executeSwordSlash('NORMAL')}
          onButtonDownB={() => {
            keysRef.current['b'] = true;
            executeSwordSlash('NORMAL');
          }}
          onButtonUpB={() => {
            keysRef.current['b'] = false;
          }}
          onButtonPressY={executeYItem}
          onButtonPressX={onOpenWorldMap}
          onStartPress={onOpenInventory}
          onSelectPress={onOpenSettings}
        />

        {hasDialogOpen && (
          <div className="absolute inset-x-0 top-2 bottom-1 z-40">
            <DialogueOverlay
              event={activeDialogue}
              dialogSnapshot={schemaDialog}
              onAdvanceDialog={onAdvanceDialog}
              onSelectChoice={onSelectChoice}
              onClose={() => onCloseDialogue?.()}
            />
          </div>
        )}
      </div>
    </div>
  );
};
