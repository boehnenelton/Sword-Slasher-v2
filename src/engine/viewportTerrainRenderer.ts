/**
 * Library:         viewportTerrainRenderer.ts
 * Module Purpose:  Pass 1 (BG1) Tile Matrix & Landmark Floor Decal Renderer extracted from GameViewport
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com
 * Release_Version: 300
 */

import { bejsonEngine } from './bejsonEngine';
import type { WorldObjectEntry } from './viewportTypes';

export interface TerrainRenderParams {
  ctx: CanvasRenderingContext2D;
  minCol: number;
  maxCol: number;
  minRow: number;
  maxRow: number;
  tilesW: number;
  tilesH: number;
  tileUnitPx: number;
  camX: number;
  camY: number;
  viewportWorldW: number;
  viewportWorldH: number;
  tick: number;
  isShadowCave: boolean;
  isGanonsTower: boolean;
  isGothicInterior: boolean;
  shadowCaveWorldObjs: WorldObjectEntry[];
  ganonsTowerWorldObjs: WorldObjectEntry[];
}

export function renderTerrainPass(params: TerrainRenderParams): void {
  const {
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
  } = params;

  // 1. PASS 1 (BG1): TERRAIN BACKGROUND METATILE GRID RENDERING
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
      } else if (bejsonEngine.currentLevelSlug === 'debug_chamber') {
        if (bejsonEngine.isDebugChamberPillarTile(c, r)) {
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
          ? bejsonEngine.getGanonsTowerTile(c, r)
          : bejsonEngine.getShadowCaveTile(c, r);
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
            const veinPulse = 0.5 + 0.5 * Math.sin(tick * 0.05 + c + r);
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
          const pulse = 0.55 + 0.45 * Math.sin(tick * 0.08 - (Math.abs(c - 16) + Math.abs(r - 16)) * 0.6);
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
        // [HOME WORLD] Corrupted Hyrule (Dark World) — 8x8 Overworld Grid (4096x4096 px)
        const altGrass = (r + c) % 2 === 0;
        const owTile = bejsonEngine.getOverworldTile(c, r);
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
            const glint = (Math.floor(tick / 24) + c + r) % 4;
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
            const waveShift = (Math.floor(tick / 18) + c + r) % 4;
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
            const surfShift = (Math.floor(tick / 16) + c * 2 + r) % 6;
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
            const flicker = (tick + c * 3) % 10 < 5;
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
            const sway = Math.floor((tick + c * 9) / 28) % 2;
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
            const flick = (tick + c * 5 + r * 3) % 12 < 6;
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
            const pulse = Math.sin(tick * 0.08 + c) > 0;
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
            const bob = Math.floor((tick + c * 11) / 30) % 2;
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

  // Render Shadow Cave / Ganon's Tower / Overworld Architectural Floor Decals
  if (isShadowCave) {
    const ppuState = bejsonEngine.cutsceneVM.ppu;
    const inCutsceneSigil = bejsonEngine.cutsceneVM.isCutsceneActive() && ppuState.floorSigilStyle === 'PENTAGRAM';
    const sigilGlow = inCutsceneSigil ? ppuState.floorSigilGlow : 0.88;
    const sigilCandles = inCutsceneSigil ? ppuState.floorSigilLitCandles : 5;

    for (const obj of shadowCaveWorldObjs) {
      if (obj.slug === 'svg_small_pentagram' || obj.slug === 'svg_crimson_banner' || obj.slug === 'svg_bone_chains') {
        const img = bejsonEngine.getSvgSpriteImage(obj.slug);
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

    const bigPentSvg = bejsonEngine.getSvgSpriteImage('svg_ritual_pentagram');
    if (bigPentSvg && sigilGlow > 0.05) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.85, sigilGlow * 0.78);
      ctx.drawImage(bigPentSvg, 256 - 64, 256 - 64, 128, 128);
      ctx.restore();
    }
    bejsonEngine.cutsceneVM.renderFloorPentagram(ctx, 256, 256, 62, sigilGlow, sigilCandles, '#DE2626', tick);
  } else if (isGanonsTower) {
    for (const obj of ganonsTowerWorldObjs) {
      if (obj.slug === 'svg_crimson_banner' || obj.slug === 'svg_bone_chains') {
        const img = bejsonEngine.getSvgSpriteImage(obj.slug);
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
    const pulse = 0.55 + 0.45 * Math.sin(tick * 0.06);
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
    ctx.arc(nexusX, nexusY, 22, tick * 0.03, tick * 0.03 + Math.PI * 1.45);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.arc(nexusX, nexusY, 10, -tick * 0.05, -tick * 0.05 + Math.PI * 1.2);
    ctx.stroke();
    ctx.restore();
  } else if (bejsonEngine.currentLevelSlug === 'overworld_grid') {
    const caveX = 112 * tileUnitPx + 8;
    const caveY = 112 * tileUnitPx + 8;
    const caveSvg = bejsonEngine.getSvgSpriteImage('svg_ow_cave_arch');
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
      const towerSvg = bejsonEngine.getSvgSpriteImage('svg_ganons_tower_gate');
      if (towerSvg) {
        ctx.drawImage(towerSvg, Math.round(twrX - 56), Math.round(twrY - 76), 112, 96);
      } else {
        ctx.fillStyle = '#09090b';
        ctx.fillRect(twrX - 44, twrY - 64, 88, 76);
        ctx.strokeStyle = '#DE2626';
        ctx.lineWidth = 2;
        ctx.strokeRect(twrX - 44, twrY - 64, 88, 76);
      }
      const portalPulse = 0.5 + 0.5 * Math.sin(tick * 0.08);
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
}
