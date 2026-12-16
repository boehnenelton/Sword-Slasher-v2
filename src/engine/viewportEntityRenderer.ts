/**
 * Library:         viewportEntityRenderer.ts
 * Module Purpose:  Pass 2 (Y-Sorted Entities, Player, Enemies, Props, Ganon) & Pass 3 (BG2 Overhead Occlusion + Combat Popups)
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com
 * Release_Version: 300
 */

import { bejsonEngine } from './bejsonEngine';
import { physicsEngine } from './physicsEngine';
import { projectilePhysics } from '../lib/lib_bejson_Gaming_projectile_physics';
import { spritePerspectiveEngine } from '../lib/lib_bejson_Viewport_sprites';
import { combatEngine } from '../lib/lib_bejson_Gaming_combat_engine';
import type { CutsceneRuntimeBridge } from '../lib/lib_bejson_Gaming_cutscene_vm';
import type {
  DestructibleProp,
  EnemyState,
  FloatingCombatText,
  OtherProjectile,
  RenderableEntity,
  SlashAnimState,
  SpinAnimState,
  WorldObjectEntry
} from './viewportTypes';

export interface EntityRenderParams {
  ctx: CanvasRenderingContext2D;
  px: number;
  py: number;
  camX: number;
  camY: number;
  viewportWorldW: number;
  viewportWorldH: number;
  tileUnitPx: number;
  tick: number;
  isShadowCave: boolean;
  isGanonsTower: boolean;
  isGothicInterior: boolean;
  isOverworld: boolean;
  isMoving: boolean;
  isSheathed: boolean;
  isShieldBlocking: boolean;
  perfectBlockTimer: number;
  playerHurtTimer: number;
  isCharging: boolean;
  bHeldTime: number;
  slashAnim: SlashAnimState | null;
  spinAnim: SpinAnimState | null;
  equippedTunicColor?: string;
  equippedShieldColor?: string;
  shadowCaveWorldObjs: WorldObjectEntry[];
  ganonsTowerWorldObjs: WorldObjectEntry[];
  overworldWorldObjs: WorldObjectEntry[];
  props: DestructibleProp[];
  enemies: EnemyState[];
  otherProjectiles: OtherProjectile[];
  combatPopups: FloatingCombatText[];
  cutsceneBridge: CutsceneRuntimeBridge;
}

export function renderEntityAndOverheadPasses(params: EntityRenderParams): void {
  const {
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
    isSheathed,
    isShieldBlocking,
    perfectBlockTimer,
    playerHurtTimer,
    isCharging,
    bHeldTime,
    slashAnim,
    spinAnim,
    equippedTunicColor,
    equippedShieldColor,
    shadowCaveWorldObjs,
    ganonsTowerWorldObjs,
    overworldWorldObjs,
    props,
    enemies,
    otherProjectiles,
    combatPopups,
    cutsceneBridge
  } = params;

  const renderQueue: RenderableEntity[] = [];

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
      const thisLightIdx = isLight ? lightIdx++ : -1;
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
          lightIndex: thisLightIdx,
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
    if (!pr.destroyed) {
      renderQueue.push({ sortY: pr.y + 6, type: 'prop', data: pr });
    }
  });

  projectilePhysics.droppedItems.forEach(item => {
    renderQueue.push({ sortY: item.y, type: 'item', data: item });
  });

  const levelPortals = bejsonEngine.getPortalsForLevel(bejsonEngine.currentLevelSlug);
  levelPortals.forEach(port => {
    renderQueue.push({ sortY: port.sourceY * tileUnitPx, type: 'portal', data: port });
  });

  enemies.forEach(e => {
    if (e.hp > 0) {
      renderQueue.push({ sortY: e.y + 10, type: 'enemy', data: e });
    }
  });

  bejsonEngine.cutsceneVM.getCutsceneActors().forEach(act => {
    renderQueue.push({ sortY: act.y + 10, type: 'cutscene_actor', data: act });
  });

  otherProjectiles.forEach(p => {
    renderQueue.push({ sortY: p.y, type: 'projectile', data: p });
  });

  renderQueue.push({ sortY: py + 8, type: 'player', data: null });
  renderQueue.sort((a, b) => a.sortY - b.sortY);

  renderQueue.forEach(item => {
    if (item.type === 'prop') {
      const pr = item.data;
      if (pr.x < camX - 48 || pr.x > camX + viewportWorldW + 48 || pr.y < camY - 48 || pr.y > camY + viewportWorldH + 48) return;

      if (pr.type === 'svg_lair_prop') {
        const img = bejsonEngine.getSvgSpriteImage(pr.svgSlug);
        if (img) {
          const w = img.naturalWidth || 32;
          const h = img.naturalHeight || 32;
          ctx.drawImage(img, Math.round(pr.x - w / 2), Math.round(pr.y - h + 10), w, h);
        }
        if (pr.isLight) {
          const csActive = bejsonEngine.cutsceneVM.isCutsceneActive();
          const isLit = !csActive || (pr.lightIndex + 5) < bejsonEngine.cutsceneVM.ppu.ambientLitLights;
          if (isLit) {
            const flick = ((tick + pr.lightIndex * 7) % 10) < 5;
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
        }
      } else if (pr.type === 'chest') {
        const isOpen = Boolean(pr.opened);
        if (pr.openAnimTimer && pr.openAnimTimer > 0) {
          pr.openAnimTimer--;
        }
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(pr.x - 12, pr.y + 5, 24, 5);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(pr.x - 11, pr.y - 6, 22, 13);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(pr.x - 11, pr.y - 6, 22, 13);
        if (isOpen) {
          ctx.fillStyle = '#09090b';
          ctx.fillRect(pr.x - 9, pr.y - 5, 18, 6);
          ctx.fillStyle = '#92400e';
          ctx.fillRect(pr.x - 11, pr.y - 12, 22, 6);
          ctx.strokeStyle = '#f59e0b';
          ctx.strokeRect(pr.x - 11, pr.y - 12, 22, 6);
        } else {
          ctx.fillStyle = '#b45309';
          ctx.fillRect(pr.x - 11, pr.y - 8, 22, 5);
          ctx.fillStyle = '#DE2626';
          ctx.fillRect(pr.x - 3, pr.y - 4, 6, 5);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(pr.x - 1.5, pr.y - 2.5, 3, 2);
        }
        if (pr.openAnimTimer && pr.openAnimTimer > 0) {
          const lift = (55 - pr.openAnimTimer) * 0.35;
          ctx.font = '15px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(pr.icon || '★', pr.x, pr.y - 14 - lift);
        }
        ctx.fillStyle = isOpen ? '#a1a1aa' : '#ffffff';
        ctx.font = 'bold 7px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(isOpen ? `${pr.title || 'CHEST'} [OPEN]` : `${pr.title || 'CHEST'}`, pr.x, pr.y + 16);
        ctx.textAlign = 'left';
      } else if (pr.type === 'pedestal') {
        ctx.fillStyle = '#09090b';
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
        ctx.textAlign = 'left';
      } else if (pr.type === 'pot') {
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y + 1, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.arc(pr.x - 2, pr.y - 1, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#78350f';
        ctx.fillRect(pr.x - 7, pr.y - 7, 14, 3);
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(pr.x - 4, pr.y - 6, 3, 2);
      } else {
        ctx.fillStyle = '#14532d';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y + 2, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(pr.x - 2, pr.y - 1, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(pr.x - 4, pr.y - 3, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(pr.x + 3, pr.y - 2, 2, 2);
        ctx.fillRect(pr.x - 5, pr.y + 3, 2, 2);
      }
    } else if (item.type === 'item') {
      const drop = item.data;
      if (drop.x < camX - 20 || drop.x > camX + viewportWorldW + 20 || drop.y < camY - 20 || drop.y > camY + viewportWorldH + 20) return;

      if (drop.type === 'rupee') {
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.moveTo(drop.x, drop.y - 7);
        ctx.lineTo(drop.x + 5, drop.y);
        ctx.lineTo(drop.x, drop.y + 7);
        ctx.lineTo(drop.x - 5, drop.y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#a7f3d0';
        ctx.fillRect(drop.x - 1, drop.y - 4, 2, 4);
      } else if (drop.type === 'heart') {
        ctx.fillStyle = '#DE2626';
        ctx.beginPath();
        ctx.arc(drop.x - 3, drop.y - 2, 3, 0, Math.PI * 2);
        ctx.arc(drop.x + 3, drop.y - 2, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(drop.x - 6, drop.y - 1);
        ctx.lineTo(drop.x, drop.y + 6);
        ctx.lineTo(drop.x + 6, drop.y - 1);
        ctx.fill();
      } else if (drop.type === 'bomb') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(drop.x, drop.y, 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(drop.x - 2, drop.y - 5, 4, 10);
      }
    } else if (item.type === 'portal') {
      const port = item.data;
      const portPx = port.sourceX * tileUnitPx;
      const portPy = port.sourceY * tileUnitPx;
      ctx.fillStyle = '#DE2626';
      ctx.beginPath();
      ctx.arc(portPx, portPy, 10 + Math.sin(tick * 0.2) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '8px Source Code Pro';
      ctx.fillText('PORTAL', portPx - 18, portPy - 14);
    } else if (item.type === 'ganon') {
      const gx = item.data.x;
      const gy = item.data.y;
      const breath = Math.sin(tick * 0.055) * 1.2;
      const auraPulse = 0.55 + 0.45 * Math.sin(tick * 0.08);

      ctx.save();
      const aura = ctx.createRadialGradient(gx, gy - 6, 4, gx, gy - 6, 42);
      aura.addColorStop(0, `rgba(222, 38, 38, ${(0.28 + auraPulse * 0.16).toFixed(2)})`);
      aura.addColorStop(0.6, 'rgba(127, 29, 29, 0.14)');
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(gx, gy - 6, 42, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(gx - 22, gy - 12 + breath, 44, 30);
      ctx.fillStyle = '#DE2626';
      ctx.fillRect(gx - 19, gy - 10 + breath, 38, 26);

      ctx.fillStyle = '#09090b';
      ctx.fillRect(gx - 14, gy - 10 + breath, 28, 24);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1;
      ctx.strokeRect(gx - 13.5, gy - 9.5 + breath, 27, 23);

      ctx.fillStyle = '#b45309';
      ctx.fillRect(gx - 20, gy - 14 + breath, 9, 9);
      ctx.fillRect(gx + 11, gy - 14 + breath, 9, 9);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(gx - 19, gy - 13 + breath, 7, 4);
      ctx.fillRect(gx + 12, gy - 13 + breath, 7, 4);

      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(gx, gy - 18 + breath, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e4e4e7';
      ctx.fillRect(gx - 15, gy - 26 + breath, 5, 4);
      ctx.fillRect(gx - 17, gy - 30 + breath, 3, 5);
      ctx.fillRect(gx + 10, gy - 26 + breath, 5, 4);
      ctx.fillRect(gx + 14, gy - 30 + breath, 3, 5);

      ctx.fillStyle = '#DE2626';
      ctx.fillRect(gx - 8, gy - 31 + breath, 16, 5);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(gx - 4, gy - 29 + breath, 8, 3);

      ctx.fillStyle = '#27272a';
      ctx.fillRect(gx - 5, gy - 15 + breath, 10, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx - 6, gy - 12 + breath, 2, 3);
      ctx.fillRect(gx + 4, gy - 12 + breath, 2, 3);

      ctx.fillStyle = '#DE2626';
      ctx.fillRect(gx - 7, gy - 21 + breath, 4, 3);
      ctx.fillRect(gx + 3, gy - 21 + breath, 4, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx - 6, gy - 20 + breath, 2, 1.5);
      ctx.fillRect(gx + 4, gy - 20 + breath, 2, 1.5);

      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(gx + 22, gy - 32 + breath, 3, 46);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(gx + 18, gy - 36 + breath, 2, 9);
      ctx.fillRect(gx + 22.5, gy - 40 + breath, 2, 12);
      ctx.fillRect(gx + 27, gy - 36 + breath, 2, 9);
      ctx.fillRect(gx + 18, gy - 29 + breath, 11, 2);

      const triY = gy - 44 + Math.sin(tick * 0.08) * 2;
      ctx.fillStyle = `rgba(245, 158, 11, ${(0.75 + auraPulse * 0.25).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(gx, triY - 7);
      ctx.lineTo(gx - 7, triY + 5);
      ctx.lineTo(gx + 7, triY + 5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    } else if (item.type === 'enemy') {
      const e = item.data;
      if (e.x < camX - 20 || e.x > camX + viewportWorldW + 20 || e.y < camY - 20 || e.y > camY + viewportWorldH + 20) return;

      if (e.type === 'slime') {
        const squish = Math.sin(tick * 0.2) * 2;
        ctx.fillStyle = e.hurtTime > 0 ? '#ffffff' : '#16a34a';
        ctx.beginPath();
        ctx.ellipse(e.x, e.y, 11 + squish, 9 - squish, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#86efac';
        ctx.fillRect(e.x - 4, e.y - 5, 3, 3);
        ctx.fillStyle = '#000000';
        ctx.fillRect(e.x - 5, e.y - 1, 3, 3);
        ctx.fillRect(e.x + 2, e.y - 1, 3, 3);
      } else {
        ctx.fillStyle = e.hurtTime > 0 ? '#ffffff' : '#2563eb';
        ctx.fillRect(e.x - 10, e.y - 10, 20, 20);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(e.x - 8, e.y - 14, 16, 8);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(e.x - 6, e.y - 11, 12, 2);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(e.x + 10, e.y - 16, 2, 28);
      }

      ctx.fillStyle = '#18181b';
      ctx.fillRect(e.x - 12, e.y - 20, 24, 3);
      ctx.fillStyle = '#DE2626';
      ctx.fillRect(e.x - 12, e.y - 20, (e.hp / e.maxHp) * 24, 3);

      if (e.staggerTimer > 0) {
        const orbit = tick * 0.28;
        for (let si = 0; si < 3; si++) {
          const ang = orbit + (si * Math.PI * 2) / 3;
          const sx = e.x + Math.cos(ang) * 9;
          const sy = e.y - 24 + Math.sin(ang) * 3;
          ctx.fillStyle = si % 2 === 0 ? '#fde047' : '#ffffff';
          ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
        }
      }
    } else if (item.type === 'projectile') {
      const p = item.data;
      if (p.type === 'arrow') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(p.x - 2, p.y - 2, 5, 5);
      } else if (p.type === 'bolt') {
        ctx.fillStyle = '#DE2626';
        ctx.fillRect(p.x - 3, p.y - 3, 7, 7);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(p.x - 1, p.y - 1, 3, 3);
      } else if (p.type === 'bomb') {
        ctx.fillStyle = tick % 10 < 5 ? '#DE2626' : '#18181b';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (item.type === 'player') {
      const isSlashing = Boolean(slashAnim && slashAnim.timer > 0);
      const isSpinning = Boolean(spinAnim && spinAnim.timer > 0);
      const isSwordActive = isSlashing || isCharging || isSpinning;
      const facing = bejsonEngine.playerFacing;
      const isSwordOverBody = facing === 'RIGHT' || facing === 'DOWN';

      const renderSwordSlash = () => {
        if (slashAnim && slashAnim.timer > 0) {
          const maxT = slashAnim.maxTimer || 14;
          const progress = 1 - slashAnim.timer / maxT;
          const varIdx = slashAnim.variation ?? 0;

          let baseAngle = Math.PI / 2;
          if (slashAnim.dir === 'UP') baseAngle = -Math.PI / 2;
          if (slashAnim.dir === 'LEFT') baseAngle = Math.PI;
          if (slashAnim.dir === 'RIGHT') baseAngle = 0;

          let sweepSpan = Math.PI * 1.15;
          let extensionBonus = 3;
          if (varIdx === 1) {
            sweepSpan = Math.PI * 0.9;
            extensionBonus = 5;
          } else if (varIdx === 2) {
            sweepSpan = Math.PI * 1.3;
            extensionBonus = 2;
          }

          const startAngle = baseAngle - sweepSpan * 0.5;
          const currentSweep = (progress - 0.5) * sweepSpan;
          const currentBladeAngle = baseAngle + currentSweep;
          const bladeLength = (slashAnim.reachPx || 22) + extensionBonus;
          const bladeX = px + Math.cos(currentBladeAngle) * bladeLength;
          const bladeY = py + Math.sin(currentBladeAngle) * bladeLength;
          const edgeColor = slashAnim.chargeMode === 'HELD_2S' ? '#fde047' : slashAnim.colorHex || '#DE2626';

          const trailStartAngle = Math.max(startAngle, currentBladeAngle - Math.PI * 0.55);
          ctx.fillStyle = slashAnim.chargeMode === 'HELD_2S'
            ? 'rgba(253, 224, 71, 0.48)'
            : varIdx === 1
            ? 'rgba(255, 255, 255, 0.45)'
            : 'rgba(222, 38, 38, 0.4)';
          ctx.beginPath();
          ctx.arc(px, py, bladeLength + 2, trailStartAngle, currentBladeAngle);
          ctx.lineTo(px, py);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(bladeX, bladeY);
          ctx.stroke();

          ctx.strokeStyle = edgeColor;
          ctx.lineWidth = slashAnim.chargeMode === 'HELD_2S' ? 6 : 5;
          ctx.beginPath();
          ctx.moveTo(px + Math.cos(currentBladeAngle) * 5, py + Math.sin(currentBladeAngle) * 5);
          ctx.lineTo(bladeX, bladeY);
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.fillRect(bladeX - 1.5, bladeY - 1.5, 3, 3);
        }
      };

      const renderObsidianShield = () => {
        const shieldAccent = equippedShieldColor || '#52525b';
        const guardOffset = isShieldBlocking && !isSheathed ? 2 : 0;
        if (isSheathed) {
          if (facing === 'UP') {
            const sW = 12;
            const sH = 15;
            const sX = px - 6;
            const sY = py - 8;
            ctx.fillStyle = '#000000';
            ctx.beginPath();
            ctx.moveTo(sX, sY);
            ctx.lineTo(sX + sW, sY);
            ctx.lineTo(sX + sW, sY + sH - 4);
            ctx.lineTo(sX + sW / 2, sY + sH);
            ctx.lineTo(sX, sY + sH - 4);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.fillStyle = shieldAccent;
            ctx.beginPath();
            ctx.moveTo(sX + 2, sY + 3);
            ctx.lineTo(sX + sW - 2, sY + 3);
            ctx.lineTo(sX + sW / 2, sY + sH - 3);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(sX + 4, sY + 5);
            ctx.lineTo(sX + sW - 4, sY + 5);
            ctx.lineTo(sX + sW / 2, sY + sH - 5);
            ctx.closePath();
            ctx.fill();
          } else if (facing === 'LEFT' || facing === 'RIGHT') {
            const sX = facing === 'LEFT' ? px - 10 : px + 2;
            const sY = py - 7;
            ctx.fillStyle = '#000000';
            ctx.fillRect(sX, sY, 4, 14);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(sX, sY, 1.5, 14);
            ctx.fillStyle = shieldAccent;
            ctx.fillRect(sX + 1, sY + 3, 2, 8);
          }
        } else {
          if (facing === 'UP') {
            const sW = 10;
            const sH = 14;
            const sX = px - 14;
            const sY = py - 4 - guardOffset;
            ctx.fillStyle = '#000000';
            ctx.beginPath();
            ctx.moveTo(sX, sY);
            ctx.lineTo(sX + sW, sY);
            ctx.lineTo(sX + sW, sY + sH - 3);
            ctx.lineTo(sX + sW / 2, sY + sH);
            ctx.lineTo(sX, sY + sH - 3);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.fillStyle = '#27272a';
            ctx.fillRect(sX + 2, sY + 3, sW - 4, 3);
            ctx.fillRect(sX + 2, sY + 8, sW - 4, 2);
            ctx.fillStyle = shieldAccent;
            ctx.fillRect(sX + sW / 2 - 1, sY + 3, 2, 3);
          } else if (facing === 'LEFT' || facing === 'RIGHT') {
            const sX = facing === 'LEFT' ? px - 11 - guardOffset : px + 7 + guardOffset;
            const sY = py - 4;
            const sW = 4;
            const sH = 14;
            ctx.fillStyle = '#000000';
            ctx.fillRect(sX, sY, sW, sH);
            ctx.fillStyle = '#ffffff';
            if (facing === 'LEFT') ctx.fillRect(sX, sY, 1.5, sH);
            else ctx.fillRect(sX + sW - 1.5, sY, 1.5, sH);
            ctx.fillStyle = shieldAccent;
            ctx.fillRect(sX + 1, sY + 3, 2, sH - 6);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(sX + 1, sY + 6, 2, 2);
          } else {
            const sW = 12;
            const sH = 15;
            const sX = px - 14;
            const sY = py - 3 + guardOffset;
            ctx.fillStyle = '#000000';
            ctx.beginPath();
            ctx.moveTo(sX, sY);
            ctx.lineTo(sX + sW, sY);
            ctx.lineTo(sX + sW, sY + sH - 4);
            ctx.lineTo(sX + sW / 2, sY + sH);
            ctx.lineTo(sX, sY + sH - 4);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.fillStyle = shieldAccent;
            ctx.beginPath();
            ctx.moveTo(sX + 2, sY + 3);
            ctx.lineTo(sX + sW - 2, sY + 3);
            ctx.lineTo(sX + sW / 2, sY + sH - 3);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(sX + 4, sY + 5);
            ctx.lineTo(sX + sW - 4, sY + 5);
            ctx.lineTo(sX + sW / 2, sY + sH - 5);
            ctx.closePath();
            ctx.fill();
          }
        }
      };

      const shieldSlot = isSheathed ? 'BACK_MOUNT' : 'LEFT_HAND';
      const shieldLayerOrder = spritePerspectiveEngine.determineEquipmentLayer(facing, shieldSlot, isSheathed);
      const activePose = bejsonEngine.cutsceneVM.ppu.playerPose;

      if (activePose === 'SITTING_RITUAL' || activePose === 'RISING') {
        const riseLift = activePose === 'RISING' ? 4 + Math.sin(tick * 0.25) * 2 : 0;
        const pyPose = py - riseLift;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
        ctx.beginPath();
        ctx.ellipse(px, py + 9, 13, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        if (activePose === 'RISING') {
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
        ctx.fillStyle = '#DE2626';
        ctx.fillRect(px - 6, pyPose - 8, 4, 3);
        ctx.fillRect(px + 2, pyPose - 8, 4, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - 5, pyPose - 7, 2, 1);
        ctx.fillRect(px + 3, pyPose - 7, 2, 1);
      } else {
        if (shieldLayerOrder === 'BEHIND_BODY') renderObsidianShield();
        if (!isSwordOverBody) renderSwordSlash();

        const isHurt = playerHurtTimer > 0 && Math.floor(playerHurtTimer / 3) % 2 === 0;
        const legBob = isMoving ? Math.sin(tick * 0.4) * 2.5 : 0;

        ctx.fillStyle = isHurt ? '#ffffff' : '#000000';
        ctx.fillRect(px - 7 + legBob, py + 10, 5, 5);
        ctx.fillRect(px + 2 - legBob, py + 10, 5, 5);

        const tunicColor = equippedTunicColor || '#000000';
        ctx.fillStyle = isHurt ? '#ffffff' : tunicColor === '#111111' ? '#000000' : tunicColor;
        ctx.fillRect(px - 9, py - 10, 18, 20);
        if (tunicColor !== '#111111' && !isHurt) {
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 1;
          ctx.strokeRect(px - 8.5, py - 9.5, 17, 19);
        }

        ctx.fillStyle = '#000000';
        ctx.fillRect(px - 9, py, 18, 4);
        ctx.fillStyle = '#DE2626';
        ctx.fillRect(px - 3, py, 6, 4);

        if (isShieldBlocking && !isSheathed) {
          const inPerfectWindow = perfectBlockTimer > 0;
          ctx.save();
          ctx.strokeStyle = inPerfectWindow ? '#fde047' : equippedShieldColor || '#ffffff';
          ctx.lineWidth = inPerfectWindow ? 2.2 : 1.3;
          ctx.globalAlpha = inPerfectWindow ? 0.92 : 0.55;
          ctx.beginPath();
          ctx.arc(px, py - 1, 15, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        if (!isSwordActive && isSheathed) {
          ctx.fillStyle = '#000000';
          ctx.beginPath();
          if (facing === 'RIGHT') {
            ctx.moveTo(px - 4, py - 18);
            ctx.lineTo(px - 14, py + 4);
            ctx.lineTo(px - 11, py + 5);
            ctx.lineTo(px - 1, py - 17);
          } else {
            ctx.moveTo(px + 4, py - 18);
            ctx.lineTo(px + 14, py + 4);
            ctx.lineTo(px + 11, py + 5);
            ctx.lineTo(px + 1, py - 17);
          }
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#DE2626';
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          if (facing === 'RIGHT') {
            ctx.fillRect(px - 8, py - 22, 6, 3);
            ctx.fillRect(px - 6, py - 25, 2, 4);
            ctx.fillStyle = '#DE2626';
            ctx.fillRect(px - 7, py - 21, 4, 2);
          } else {
            ctx.fillRect(px + 2, py - 22, 6, 3);
            ctx.fillRect(px + 4, py - 25, 2, 4);
            ctx.fillStyle = '#DE2626';
            ctx.fillRect(px + 3, py - 21, 4, 2);
          }
        }

        ctx.fillStyle = isHurt ? '#ffffff' : '#000000';
        ctx.fillRect(px - 10, py - 16, 20, 8);
        ctx.fillStyle = '#DE2626';
        if (facing === 'LEFT') ctx.fillRect(px + 2, py - 18, 8, 4);
        else if (facing === 'RIGHT') ctx.fillRect(px - 10, py - 18, 8, 4);
        else ctx.fillRect(px - 4, py - 19, 8, 4);

        ctx.fillStyle = '#000000';
        ctx.fillRect(px - 8, py - 9, 16, 7);
        ctx.fillStyle = '#DE2626';
        if (facing === 'DOWN') {
          ctx.fillRect(px - 6, py - 7, 4, 3);
          ctx.fillRect(px + 2, py - 7, 4, 3);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px - 5, py - 6, 2, 1);
          ctx.fillRect(px + 3, py - 6, 2, 1);
        } else if (facing === 'LEFT') {
          ctx.fillRect(px - 7, py - 7, 4, 3);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px - 6, py - 6, 2, 1);
        } else if (facing === 'RIGHT') {
          ctx.fillRect(px + 3, py - 7, 4, 3);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px + 4, py - 6, 2, 1);
        }

        if (shieldLayerOrder === 'IN_FRONT_BODY') renderObsidianShield();
        if (isSwordOverBody) renderSwordSlash();
      }

      if (slashAnim && slashAnim.timer > 0) {
        slashAnim.timer--;
      }

      if (spinAnim && spinAnim.timer > 0) {
        const maxT = spinAnim.maxTimer || 22;
        const progress = 1 - spinAnim.timer / maxT;
        const spinAngle = progress * Math.PI * 4;
        const bladeLength = (spinAnim.reachPx || 22) + 8;
        const bladeX = px + Math.cos(spinAngle) * bladeLength;
        const bladeY = py + Math.sin(spinAngle) * bladeLength;

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(bladeX, bladeY);
        ctx.stroke();

        ctx.strokeStyle = spinAnim.colorHex || '#DE2626';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(px, py, bladeLength + 6 + progress * 14, 0, Math.PI * 2);
        ctx.stroke();

        spinAnim.timer--;
      }

      if (isCharging && !isSlashing && !isSpinning) {
        const isFullSpinReady = bHeldTime >= (combatEngine.getRules().charge2sHoldFrames || 120) + 40;
        const is2sReady = bHeldTime >= (combatEngine.getRules().charge2sHoldFrames || 120);
        ctx.fillStyle = isFullSpinReady ? '#fde047' : '#ffffff';
        ctx.fillRect(px + Math.sin(tick * 0.5) * 14, py + Math.cos(tick * 0.5) * 14, 4, 4);
        ctx.fillStyle = is2sReady ? '#fde047' : '#DE2626';
        ctx.fillRect(px - Math.sin(tick * 0.5) * 14, py - Math.cos(tick * 0.5) * 14, 4, 4);
      }
    } else if (item.type === 'cutscene_actor') {
      const act = item.data;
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
  });

  if (bejsonEngine.currentLevelSlug === 'debug_chamber') {
    const dbgTriggers = bejsonEngine.cutsceneVM.getTriggersForLevel('debug_chamber');
    for (const t of dbgTriggers) {
      if (!t.bounds) continue;
      const b = t.bounds;
      const pulse = 0.55 + Math.sin(tick * 0.1) * 0.25;
      const padColor =
        t.slug === 'trg_debug_pathfind_pad'
          ? '#38bdf8'
          : t.slug === 'trg_debug_ppu_console'
          ? '#a855f7'
          : '#DE2626';
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(b.x, b.y, b.width, b.height);
      ctx.strokeStyle = padColor;
      ctx.globalAlpha = pulse;
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x + 2, b.y + 2, b.width - 4, b.height - 4);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      const lbl =
        t.slug === 'trg_debug_pathfind_pad'
          ? 'A* CUTSCENE'
          : t.slug === 'trg_debug_ppu_console'
          ? 'PPU FX LAB'
          : 'QUEST ORACLE';
      ctx.fillText(lbl, b.x + b.width / 2, b.y + b.height / 2 - 2);
      ctx.fillStyle = padColor;
      ctx.fillText('[PRESS A/E]', b.x + b.width / 2, b.y + b.height / 2 + 9);
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(310, 336, 152, 16);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1;
    ctx.strokeRect(310, 336, 152, 16);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('NW: LOOT CHESTS [PRESS A/E]', 386, 347);
    ctx.restore();

    for (const act of bejsonEngine.cutsceneVM.getCutsceneActors()) {
      if (act.lastComputedPath && act.lastComputedPath.length > 1) {
        ctx.save();
        ctx.strokeStyle = act.colorHex || '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        act.lastComputedPath.forEach((wp, idx) => {
          if (idx === 0) ctx.moveTo(wp.x, wp.y);
          else ctx.lineTo(wp.x, wp.y);
        });
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#ffffff';
        act.lastComputedPath.forEach(wp => {
          ctx.fillRect(wp.x - 1.5, wp.y - 1.5, 3, 3);
        });
        ctx.restore();
      }
    }
  }

  if (!bejsonEngine.cutsceneVM.isInputLocked() && !bejsonEngine.dialogEngine.isOpen()) {
    const nearbyInteract = bejsonEngine.cutsceneVM.getNearbyInteractTrigger(bejsonEngine.worldState, cutsceneBridge);
    const nearbyClosedChest = props.find(
      pr =>
        !pr.destroyed &&
        pr.type === 'chest' &&
        !pr.opened &&
        physicsEngine.checkAABBRaw(px - 22, py - 22, 44, 44, pr.x - 12, pr.y - 12, 24, 24)
    );
    if (nearbyInteract || nearbyClosedChest) {
      const pulseY = Math.sin(tick * 0.15) * 1.5;
      const promptTxt = nearbyClosedChest ? 'A: OPEN' : 'A / E';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
      ctx.fillRect(px - 20, py - 29 + pulseY, 40, 12);
      ctx.strokeStyle = nearbyClosedChest ? '#f59e0b' : '#DE2626';
      ctx.lineWidth = 1;
      ctx.strokeRect(px - 20, py - 29 + pulseY, 40, 12);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(promptTxt, px, py - 20 + pulseY);
      ctx.textAlign = 'left';
    }
  }

  projectilePhysics.boomerangs.forEach(b => {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 1.5);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#DE2626';
    ctx.stroke();
    ctx.restore();
  });

  // PASS 3 (BG2): PRIORITY OCCLUSION LAYER
  if (isGothicInterior) {
    const portalArchImg = bejsonEngine.getSvgSpriteImage('svg_dark_mirror_portal');
    if (portalArchImg) {
      ctx.drawImage(portalArchImg, 256 - 24, 444, 48, 56);
    } else {
      ctx.fillStyle = '#09090b';
      ctx.fillRect(256 - 26, 464, 52, 12);
      ctx.strokeStyle = '#DE2626';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(256 - 26, 464, 52, 12);
    }
  } else if (bejsonEngine.currentLevelSlug === 'overworld_grid') {
    for (const obj of overworldWorldObjs) {
      if (obj.slug === 'svg_ow_ruin_archway') {
        const ox = obj.tileX * tileUnitPx + 8;
        const oy = obj.tileY * tileUnitPx + 8;
        const archImg = bejsonEngine.getSvgSpriteImage('svg_ow_ruin_archway');
        if (archImg) {
          ctx.drawImage(archImg, Math.round(ox - 28), Math.round(oy - 32), 56, 44);
        }
      }
    }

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

  // Floating World-Space Combat Popups
  for (const pop of combatPopups) {
    const alpha = Math.min(1, pop.timer / 16);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#000000';
    ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }
}
