/**
 * Library:         viewportHudRenderer.ts
 * Module Purpose:  Pass 4 (Dynamic Lighting & Atmosphere) & Pass 5 (BG3 Canvas HUD, Quarter-Hearts, Telemetry & PPU Overlays)
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com
 * Release_Version: 300
 */

import { bejsonEngine } from './bejsonEngine';
import { shadowEngine } from '../lib/lib_bejson_Gaming_shadow_engine';
import { combatEngine } from '../lib/lib_bejson_Gaming_combat_engine';
import { screenEffects } from '../lib/lib_bejson_Gaming_screen_effects';
import { spatialWorldEngine } from '../lib/lib_bejson_Gaming_spatial_world_engine';
import { vfxEngine } from '../lib/lib_bejson_Gaming_vfx_library';
import { drawHudGearSlot } from './viewportGearSprites';
import type { SectorBannerState, WorldObjectEntry } from './viewportTypes';

export interface HudAndAtmosphereParams {
  ctx: CanvasRenderingContext2D;
  canvasW: number;
  canvasH: number;
  px: number;
  py: number;
  camX: number;
  camY: number;
  zoomScale: number;
  tileUnitPx: number;
  tick: number;
  isShadowCave: boolean;
  isGanonsTower: boolean;
  isGothicInterior: boolean;
  shadowCaveWorldObjs: WorldObjectEntry[];
  ganonsTowerWorldObjs: WorldObjectEntry[];
  lastOverworldSectorRef: { current: number };
  sectorBannerRef: { current: SectorBannerState | null };
}

export function renderHudAndAtmospherePasses(params: HudAndAtmosphereParams): void {
  const {
    ctx,
    canvasW: cW,
    canvasH: cH,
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
  } = params;

  // PASS 4: DYNAMIC DARKNESS & CANDLELIGHT VEIL
  if (isGothicInterior || bejsonEngine.cutsceneVM.ppu.ambientDarkness > 0.01) {
    const csActive = bejsonEngine.cutsceneVM.isCutsceneActive();
    const litLights: Array<{ x: number; y: number; radius: number; colorHex?: string }> = [];
    if (isShadowCave) {
      const verts = bejsonEngine.cutsceneVM.getPentagramVertices(256, 256, 62);
      const litCandles = csActive ? bejsonEngine.cutsceneVM.ppu.floorSigilLitCandles : 5;
      verts.forEach((v, idx) => {
        if (idx < litCandles) {
          litLights.push({ x: v.x, y: v.y - 6, radius: 58, colorHex: '#DE2626' });
        }
      });
      let lightPropIdx = 0;
      for (const obj of shadowCaveWorldObjs) {
        if (obj.category !== 'LIGHT_SOURCE') continue;
        const isLit = !csActive || (lightPropIdx + 5) < bejsonEngine.cutsceneVM.ppu.ambientLitLights;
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
      if (!csActive) {
        litLights.push({ x: px, y: py, radius: 74, colorHex: '#DE2626' });
      }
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
    const darknessAlpha =
      csActive && bejsonEngine.cutsceneVM.ppu.ambientDarkness > 0.01
        ? bejsonEngine.cutsceneVM.ppu.ambientDarkness
        : isGanonsTower
        ? 0.36
        : isShadowCave
        ? 0.44
        : 0;
    bejsonEngine.cutsceneVM.renderDynamicLightingMask(
      ctx,
      cW,
      cH,
      camX,
      camY,
      zoomScale,
      litLights,
      { x: px, y: py },
      tick,
      darknessAlpha
    );
  }

  // Corrupted Hyrule Home World Atmosphere & Sector Banner
  const hideHud = bejsonEngine.cutsceneVM.shouldHideHud();
  const spatialSnap = spatialWorldEngine.getTelemetrySnapshot(Math.round(px), Math.round(py));
  const activeSectorMeta =
    spatialSnap.domain === 'OVERWORLD' ? bejsonEngine.getOverworldSectorMeta(spatialSnap.sectorId) : null;

  if (spatialSnap.domain === 'OVERWORLD') {
    if (activeSectorMeta && lastOverworldSectorRef.current !== spatialSnap.sectorId) {
      lastOverworldSectorRef.current = spatialSnap.sectorId;
      sectorBannerRef.current = {
        title: activeSectorMeta.title.toUpperCase(),
        subtitle: `SECTOR ${spatialSnap.sectorHex} · ${activeSectorMeta.biomeSlug.replace(/_/g, ' ').toUpperCase()}`,
        timer: 165,
        maxTimer: 165
      };
    }

    if (bejsonEngine.currentLevelSlug === 'overworld_grid') {
      ctx.save();
      const isTowerSpire = activeSectorMeta?.biomeSlug === 'ganons_tower_spire';
      const darkVig = ctx.createRadialGradient(cW / 2, cH / 2, cH * 0.22, cW / 2, cH / 2, cW * 0.78);
      darkVig.addColorStop(0, isTowerSpire ? 'rgba(30, 4, 8, 0.06)' : 'rgba(12, 4, 14, 0.05)');
      darkVig.addColorStop(0.68, isTowerSpire ? 'rgba(58, 6, 12, 0.28)' : 'rgba(26, 6, 16, 0.24)');
      darkVig.addColorStop(1, isTowerSpire ? 'rgba(20, 0, 4, 0.56)' : 'rgba(6, 2, 10, 0.48)');
      ctx.fillStyle = darkVig;
      ctx.fillRect(0, 0, cW, cH);

      const emberCount = isTowerSpire ? 18 : 12;
      for (let i = 0; i < emberCount; i++) {
        const ex = ((i * 73 + tick * (0.28 + (i % 3) * 0.12)) % (cW + 20)) - 10;
        const ey = cH - (((i * 47 + tick * (0.35 + (i % 4) * 0.1)) % (cH + 20)) - 10);
        const ePulse = 0.35 + 0.55 * Math.abs(Math.sin(tick * 0.05 + i * 1.7));
        ctx.fillStyle =
          i % 3 === 0
            ? `rgba(222, 38, 38, ${ePulse.toFixed(2)})`
            : `rgba(244, 244, 245, ${(ePulse * 0.42).toFixed(2)})`;
        ctx.fillRect(Math.round(ex), Math.round(ey), i % 4 === 0 ? 2 : 1.5, i % 4 === 0 ? 2 : 1.5);
      }

      if (activeSectorMeta?.biomeSlug === 'weeping_marsh') {
        const fogX = ((tick * 0.45) % (cW + 180)) - 90;
        const fogGrad = ctx.createRadialGradient(fogX, cH * 0.55, 10, fogX, cH * 0.55, 160);
        fogGrad.addColorStop(0, 'rgba(139, 92, 246, 0.10)');
        fogGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = fogGrad;
        ctx.fillRect(0, 0, cW, cH);
      } else if (isTowerSpire) {
        const spirePulse = 0.08 + 0.06 * Math.sin(tick * 0.06);
        ctx.fillStyle = `rgba(222, 38, 38, ${spirePulse.toFixed(2)})`;
        ctx.fillRect(0, 0, cW, cH);
      }
      ctx.restore();
    }
  } else {
    lastOverworldSectorRef.current = -1;
  }

  // PASS 4.5: WEATHER, STORM LIGHTNING, MIST & REUSABLE CINEMATIC VFX OVERLAY
  vfxEngine.render(ctx, cW, cH);

  // PASS 5 (BG3): OVERLAID CANVAS HUD & SPATIAL COORDINATE TELEMETRY
  if (!hideHud) {
    if (sectorBannerRef.current && sectorBannerRef.current.timer > 0) {
      sectorBannerRef.current.timer--;
      const b = sectorBannerRef.current;
      const fadeIn = Math.min(1, (b.maxTimer - b.timer) / 18);
      const fadeOut = Math.min(1, b.timer / 26);
      const alpha = Math.min(fadeIn, fadeOut);
      ctx.save();
      ctx.globalAlpha = alpha;
      const bw = Math.min(cW - 24, 240);
      const bx = Math.round((cW - bw) / 2);
      const by = 46;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.86)';
      ctx.fillRect(bx, by, bw, 34);
      ctx.strokeStyle = '#DE2626';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, 33);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(b.title, cW / 2, by + 14);
      ctx.fillStyle = '#fca5a5';
      ctx.font = 'bold 7.5px monospace';
      ctx.fillText(b.subtitle, cW / 2, by + 26);
      ctx.textAlign = 'left';
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(9, 9, 11, 0.85)';
    ctx.fillRect(8, cH - 26, 304, 20);
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 1;
    ctx.strokeRect(8, cH - 26, 304, 20);
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 9px monospace';
    if (spatialSnap.domain === 'OVERWORLD') {
      const dimMeta = bejsonEngine.getOverworldMapList().find(m => m.slug === bejsonEngine.currentLevelSlug);
      const areaTag = activeSectorMeta
        ? activeSectorMeta.title.toUpperCase()
        : `${dimMeta?.shortLabel || 'WORLD'} · EMPTY`;
      ctx.fillText(`${areaTag} [${spatialSnap.sectorHex}] · XY(${Math.round(px)},${Math.round(py)})`, 14, cH - 13);
    } else if (spatialSnap.domain === 'UNDERWORLD') {
      const interiorTitle = isGanonsTower
        ? "GANON'S TOWER · CHAMBER OF RIFTS"
        : `SHADOW CAVE [ST ${spatialSnap.supertileHex} · Q:${spatialSnap.quadrantLabel}]`;
      ctx.fillText(`${interiorTitle} · XY(${Math.round(px)},${Math.round(py)})`, 14, cH - 13);
    } else {
      ctx.fillText(`DEBUG DOMAIN · XY(${Math.round(px)},${Math.round(py)})`, 14, cH - 13);
    }

    ctx.fillStyle = 'rgba(9, 9, 11, 0.88)';
    ctx.fillRect(0, 0, cW, 38);
    ctx.strokeStyle = '#27272a';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0, 0, cW, 38);

    const activeItem = shadowEngine.getActiveYItem();
    ctx.fillStyle = '#000000';
    ctx.fillRect(8, 4, 30, 30);
    ctx.strokeStyle = activeItem ? '#f59e0b' : '#52525b';
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 4, 30, 30);

    if (activeItem) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '16px monospace';
      ctx.fillText(activeItem.icon, 13, 25);
    } else {
      ctx.fillStyle = '#71717a';
      ctx.font = 'bold 8px monospace';
      ctx.fillText('Y:--', 12, 22);
    }

    ctx.fillStyle = '#000000';
    ctx.fillRect(44, 4, 8, 30);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 1;
    ctx.strokeRect(44, 4, 8, 30);

    const magicFillRatio = bejsonEngine.magicPoints / bejsonEngine.maxMagicPoints;
    const fillH = Math.max(0, Math.floor(28 * magicFillRatio));
    ctx.fillStyle = '#10b981';
    ctx.fillRect(45, 33 - fillH, 6, fillH);

    ctx.font = '9px Press Start 2P, monospace';
    ctx.fillStyle = '#10b981';
    ctx.fillText(`💎${shadowEngine.rupees}`, 58, 16);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`💣${shadowEngine.bombs}`, 120, 16);
    ctx.fillStyle = '#f59e0b';
    ctx.fillText(`🏹${shadowEngine.arrows}`, 58, 30);
    ctx.fillStyle = '#eab308';
    ctx.fillText(`🔑${shadowEngine.smallKeys}`, 120, 30);

    // Equipped Sword / Armor / Shield Tier Sprites
    const eqSwordTier = combatEngine.getSwordSpec(shadowEngine.equippedSwordSlug)?.sortOrder ?? 1;
    const eqTunicTier = combatEngine.getTunicSpec(shadowEngine.equippedTunicSlug)?.sortOrder ?? 1;
    const eqShieldTier = combatEngine.getShieldSpec(shadowEngine.equippedShieldSlug)?.sortOrder ?? 1;
    drawHudGearSlot(ctx, 'SWORD', eqSwordTier, 174, 5, 28);
    drawHudGearSlot(ctx, 'TUNIC', eqTunicTier, 206, 5, 28);
    drawHudGearSlot(ctx, 'SHIELD', eqShieldTier, 238, 5, 28);

    const hearts = combatEngine.hpToHeartBreakdown(bejsonEngine.playerHp, bejsonEngine.playerMaxHp);
    const quarterSym =
      hearts.quarterRemainder === 1 ? '¼' : hearts.quarterRemainder === 2 ? '½' : hearts.quarterRemainder === 3 ? '¾' : '';

    ctx.fillStyle = '#DE2626';
    ctx.font = 'bold 8px Press Start 2P, monospace';
    ctx.fillText(`-LIFE- ${hearts.fullHearts}${quarterSym}/${hearts.totalHearts}`, cW - 156, 11);

    const heartStartX = cW - 156;
    const heartStartY = 14;
    const heartsPerRow = 15;
    const hPitchX = 10;
    const hPitchY = 10;

    const drawQuarterHeart = (hx: number, hy: number, quarters: number) => {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(hx + 1, hy, 2, 1);
      ctx.fillRect(hx + 5, hy, 2, 1);
      ctx.fillRect(hx, hy + 1, 8, 3);
      ctx.fillRect(hx + 1, hy + 4, 6, 1);
      ctx.fillRect(hx + 2, hy + 5, 4, 1);
      ctx.fillRect(hx + 3, hy + 6, 2, 1);

      if (quarters <= 0) {
        ctx.fillStyle = '#450a0a';
        ctx.fillRect(hx + 1, hy + 1, 6, 2);
        ctx.fillRect(hx + 2, hy + 3, 4, 2);
        return;
      }

      ctx.fillStyle = '#DE2626';
      if (quarters >= 4) {
        ctx.fillRect(hx + 1, hy, 2, 1);
        ctx.fillRect(hx + 5, hy, 2, 1);
        ctx.fillRect(hx, hy + 1, 8, 3);
        ctx.fillRect(hx + 1, hy + 4, 6, 1);
        ctx.fillRect(hx + 2, hy + 5, 4, 1);
        ctx.fillRect(hx + 3, hy + 6, 2, 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(hx + 1, hy + 1, 1, 1);
      } else if (quarters === 3) {
        ctx.fillRect(hx + 1, hy, 2, 1);
        ctx.fillRect(hx, hy + 1, 4, 3);
        ctx.fillRect(hx + 1, hy + 4, 6, 1);
        ctx.fillRect(hx + 4, hy + 3, 4, 1);
        ctx.fillRect(hx + 2, hy + 5, 4, 1);
        ctx.fillRect(hx + 3, hy + 6, 2, 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(hx + 1, hy + 1, 1, 1);
      } else if (quarters === 2) {
        ctx.fillRect(hx + 1, hy, 2, 1);
        ctx.fillRect(hx, hy + 1, 4, 3);
        ctx.fillRect(hx + 1, hy + 4, 3, 1);
        ctx.fillRect(hx + 2, hy + 5, 2, 1);
        ctx.fillRect(hx + 3, hy + 6, 1, 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(hx + 1, hy + 1, 1, 1);
      } else {
        ctx.fillRect(hx, hy + 3, 4, 1);
        ctx.fillRect(hx + 1, hy + 4, 3, 1);
        ctx.fillRect(hx + 2, hy + 5, 2, 1);
        ctx.fillRect(hx + 3, hy + 6, 1, 1);
      }
    };

    const maxVisibleHearts = Math.min(hearts.totalHearts, 30);
    for (let i = 0; i < maxVisibleHearts; i++) {
      const hX = heartStartX + (i % heartsPerRow) * hPitchX;
      const hY = heartStartY + Math.floor(i / heartsPerRow) * hPitchY;
      const quarters = i < hearts.fullHearts ? 4 : i === hearts.fullHearts ? hearts.quarterRemainder : 0;
      drawQuarterHeart(hX, hY, quarters);
    }
  }

  if (bejsonEngine.isGameOver) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
    ctx.fillRect(0, 0, cW, cH);
    ctx.fillStyle = '#DE2626';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER', cW / 2, cH / 2 - 14);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '12px monospace';
    ctx.fillText('PRESS START OR SELECT -> FULL HEAL TO RESPAWN', cW / 2, cH / 2 + 16);
    ctx.textAlign = 'left';
  }

  const trackedQuest = bejsonEngine.worldState.getTrackedQuestSummary(bejsonEngine.currentLevelSlug);
  if (
    trackedQuest &&
    bejsonEngine.currentLevelSlug === 'debug_chamber' &&
    !bejsonEngine.cutsceneVM.isCutsceneActive() &&
    !bejsonEngine.isGameOver
  ) {
    const qText =
      trackedQuest.status === 'COMPLETED'
        ? `★ ${trackedQuest.title.toUpperCase()} [COMPLETE]`
        : `◆ ${trackedQuest.stageTitle.toUpperCase()} (${trackedQuest.stageNum}/${trackedQuest.stageTotal})`;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.86)';
    ctx.fillRect(8, cH - 46, Math.min(cW - 16, 290), 16);
    ctx.strokeStyle = trackedQuest.status === 'COMPLETED' ? '#34d399' : '#DE2626';
    ctx.lineWidth = 1;
    ctx.strokeRect(8, cH - 46, Math.min(cW - 16, 290), 16);
    ctx.fillStyle = trackedQuest.status === 'COMPLETED' ? '#34d399' : '#ffffff';
    ctx.font = 'bold 8px monospace';
    ctx.fillText(qText, 14, cH - 35);
  }

  const csTelem = bejsonEngine.currentLevelSlug === 'debug_chamber' ? bejsonEngine.cutsceneVM.getDebugTelemetry() : null;
  if (csTelem) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.88)';
    ctx.fillRect(8, 42, cW - 16, 15);
    ctx.strokeStyle = '#DE2626';
    ctx.lineWidth = 1;
    ctx.strokeRect(8, 42, cW - 16, 15);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 8px monospace';
    ctx.fillText(
      `VM ${csTelem.speed}x · F:${csTelem.elapsedFrames} · PC:${csTelem.pc}/${csTelem.totalOps} · ${csTelem.activeOp} · WAIT:${csTelem.waitingMode}`,
      13,
      52
    );
  }

  const vfxTelem = bejsonEngine.currentLevelSlug === 'debug_chamber' ? vfxEngine.getActiveTelemetry() : null;
  if (vfxTelem && vfxTelem.activeSlug && !csTelem) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.88)';
    ctx.fillRect(8, 42, Math.min(cW - 16, 280), 15);
    ctx.strokeStyle = vfxTelem.isStorming ? '#38bdf8' : '#f59e0b';
    ctx.lineWidth = 1;
    ctx.strokeRect(8, 42, Math.min(cW - 16, 280), 15);
    ctx.fillStyle = vfxTelem.isStorming ? '#7dd3fc' : '#fde047';
    ctx.font = 'bold 8px monospace';
    const remTag = vfxTelem.remainingSec > 0 ? ` (${vfxTelem.remainingSec.toFixed(1)}s)` : ' (LOOP)';
    ctx.fillText(
      `VFX: ${vfxTelem.displayName.toUpperCase()}${remTag} · ⚡${vfxTelem.lightningCount}`,
      13,
      52
    );
  }

  bejsonEngine.cutsceneVM.renderPPUOverlay(ctx, cW, cH);
  screenEffects.renderCanvasOverlay(ctx, cW, cH);
}
