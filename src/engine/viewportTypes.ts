/**
 * Library:         viewportTypes.ts
 * Module Purpose:  Shared Strongly-Typed Entity, Prop, Animation & Render-Queue Contracts for GameViewport
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com
 * Release_Version: 300
 */

import type { KnockbackState } from './physicsEngine';
import type { CombatAffinity, ChargeAttackMode } from '../lib/lib_bejson_Gaming_combat_engine';
import type { DroppedItem } from '../lib/lib_bejson_Gaming_projectile_physics';
import type { CutsceneActorInstance } from '../lib/lib_bejson_Gaming_cutscene_vm';

export interface EnemyState {
  id: string;
  name: string;
  type: 'slime' | 'guard';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  affinity: CombatAffinity;
  facing: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
  hurtTime: number;
  staggerTimer: number;
  knockback: KnockbackState;
}

export interface FloatingCombatText {
  x: number;
  y: number;
  text: string;
  color: string;
  timer: number;
  maxTimer: number;
}

export interface OtherProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  type: 'arrow' | 'bolt' | 'bomb';
  timer: number;
}

export interface DestructibleProp {
  id: string;
  x: number;
  y: number;
  type: 'pot' | 'bush' | 'pedestal' | 'chest';
  destroyed: boolean;
  opened?: boolean;
  openAnimTimer?: number;
  cooldownTimer?: number;
  upgradeKind?: 'SWORD' | 'ARMOR' | 'SHIELD';
  upgradeTier?: number;
  worldFlag?: string;
  icon?: string;
  title?: string;
  itemId?: string;
}

export interface SvgLairProp {
  id: string;
  x: number;
  y: number;
  type: 'svg_lair_prop';
  svgSlug: string;
  isLight: boolean;
  lightIndex: number;
  destroyed: false;
}

export interface PortalRenderData {
  sourceX: number;
  sourceY: number;
}

export interface SlashAnimState {
  x: number;
  y: number;
  dir: string;
  timer: number;
  maxTimer: number;
  variation: number;
  reachPx: number;
  colorHex: string;
  chargeMode: ChargeAttackMode;
  swordTier?: number;
}

export interface SpinAnimState {
  x: number;
  y: number;
  timer: number;
  maxTimer: number;
  reachPx: number;
  colorHex: string;
  swordTier?: number;
}

export interface SectorBannerState {
  title: string;
  subtitle: string;
  timer: number;
  maxTimer: number;
}

export interface WorldObjectEntry {
  uuid: string;
  category: string;
  slug: string;
  displayName: string;
  tileX: number;
  tileY: number;
  solid: boolean;
}

export type RenderableEntity =
  | { sortY: number; type: 'prop'; data: DestructibleProp | SvgLairProp }
  | { sortY: number; type: 'item'; data: DroppedItem }
  | { sortY: number; type: 'portal'; data: PortalRenderData }
  | { sortY: number; type: 'ganon'; data: { x: number; y: number } }
  | { sortY: number; type: 'enemy'; data: EnemyState }
  | { sortY: number; type: 'cutscene_actor'; data: CutsceneActorInstance }
  | { sortY: number; type: 'projectile'; data: OtherProjectile }
  | { sortY: number; type: 'player'; data: null };
