/**
 * Library:         lib_bejson_Gaming_cutscene_renderer.ts
 * Family:          Gaming
 * Module Purpose:  SNES PPU Cutscene Canvas Renderer (Pentagram Sigil, Dynamic Lighting Mask, Bed Illusion, Spectral Echo, Eyelid Wipe, Mosaic, Color Math, HDMA Wave, Iris & Letterbox)
 * Architecture:    Pure rendering layer extracted from CutsceneVM for strict separation of bytecode execution and 2D canvas drawing.
 * Version:         1.0.0
 * Release_Version: 300
 * Date:            2026-12-12
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com · boehnenelton2024.pages.dev · github.com/boehnenelton
 * Format_Creator:  Elton Boehnen
 * RELATIONAL_ID:   7b41c92a-3f55-4b78-9d21-105a00000109
 */

import type { CutscenePPUState } from './lib_bejson_Gaming_cutscene_vm';

export interface DynamicLightSource {
  x: number;
  y: number;
  radius: number;
  colorHex?: string;
}

export class CutscenePpuRenderer {
  private mosaicScratchCanvas: HTMLCanvasElement | null = null;
  private lightingScratchCanvas: HTMLCanvasElement | null = null;

  /**
   * Computes the 5 ritual vertex positions of a floor pentagram centered at (cx, cy).
   */
  public getPentagramVertices(cx: number, cy: number, radius: number): Array<{ x: number; y: number }> {
    const verts: Array<{ x: number; y: number }> = [];
    // Inverted 5-pointed star orientation (top two points flank north, bottom point faces south)
    for (let i = 0; i < 5; i++) {
      const angle = Math.PI / 2 + (i * 2 * Math.PI) / 5;
      verts.push({
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius
      });
    }
    return verts;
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
    const verts = this.getPentagramVertices(cx, cy, radius);
    const pulse = 0.78 + Math.sin(tick * 0.09) * 0.22;
    const effectiveGlow = Math.max(0.08, glow);

    ctx.save();

    // 1. Dark Scorched Stone Medallion Base
    ctx.fillStyle = 'rgba(7, 4, 8, 0.72)';
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 7, 0, Math.PI * 2);
    ctx.fill();

    // 2. Crimson Outer Energy Halo when glowing
    if (glow > 0.05) {
      const auraGrad = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius + 16);
      auraGrad.addColorStop(0, `rgba(222, 38, 38, ${(0.28 * glow * pulse).toFixed(3)})`);
      auraGrad.addColorStop(0.65, `rgba(153, 27, 27, ${(0.18 * glow * pulse).toFixed(3)})`);
      auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 16, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Double Concentric Engraved Circles
    ctx.strokeStyle = glow > 0.12 ? colorHex : '#450a0a';
    ctx.globalAlpha = Math.min(1, 0.25 + effectiveGlow * 0.75 * pulse);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 6, 0, Math.PI * 2);
    ctx.stroke();

    // 4. Orbiting Runic Glyph Marks between concentric rings
    const runeCount = 10;
    const runeSpin = tick * 0.008 * (glow > 0.4 ? 1.5 : 0.4);
    ctx.fillStyle = glow > 0.4 ? '#fca5a5' : '#991b1b';
    for (let r = 0; r < runeCount; r++) {
      const a = runeSpin + (r * Math.PI * 2) / runeCount;
      const rx = cx + Math.cos(a) * (radius - 3);
      const ry = cy + Math.sin(a) * (radius - 3);
      ctx.fillRect(Math.round(rx - 1), Math.round(ry - 1), 2, 2);
    }

    // 5. Crisp 5-Pointed Star Geometry (vertices 0 -> 2 -> 4 -> 1 -> 3 -> 0)
    const starOrder = [0, 2, 4, 1, 3, 0];
    if (glow > 0.05) {
      ctx.strokeStyle = colorHex;
      ctx.globalAlpha = Math.min(0.65, glow * 0.6 * pulse);
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      starOrder.forEach((vIdx, idx) => {
        const pt = verts[vIdx];
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
    }

    // Sharp engraved star lines
    ctx.strokeStyle = glow > 0.55 ? '#ffffff' : glow > 0.15 ? colorHex : '#521010';
    ctx.globalAlpha = Math.min(1, 0.35 + glow * 0.65);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    starOrder.forEach((vIdx, idx) => {
      const pt = verts[vIdx];
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();

    // 6. Rising Crimson Ritual Embers when intensely lit
    if (glow > 0.35) {
      ctx.globalAlpha = Math.min(0.85, glow);
      for (let e = 0; e < 8; e++) {
        const phase = ((tick * 0.9 + e * 13) % 40) / 40;
        const ang = e * 1.15 + tick * 0.02;
        const dist = (radius * 0.25) + (e % 3) * (radius * 0.24);
        const ex = cx + Math.cos(ang) * dist;
        const ey = cy + Math.sin(ang) * dist - phase * 18;
        ctx.fillStyle = e % 2 === 0 ? '#DE2626' : '#fde047';
        ctx.fillRect(Math.round(ex), Math.round(ey), 2, 2);
      }
    }

    ctx.globalAlpha = 1;

    // 7. 5 Vertex Ritual Candles (Unlit wax vs Ignited flickering flames)
    verts.forEach((pt, idx) => {
      const isLit = idx < litCandles;
      ctx.fillStyle = '#18181b';
      ctx.fillRect(Math.round(pt.x - 4), Math.round(pt.y - 1), 8, 5);
      ctx.fillStyle = isLit ? '#fef3c7' : '#71717a';
      ctx.fillRect(Math.round(pt.x - 2), Math.round(pt.y - 7), 4, 7);
      ctx.fillStyle = '#DE2626';
      ctx.fillRect(Math.round(pt.x - 2), Math.round(pt.y - 5), 1, 3);

      if (isLit) {
        const flick = (tick + idx * 5) % 10 < 5;
        const cGrad = ctx.createRadialGradient(pt.x, pt.y - 8, 1, pt.x, pt.y - 8, 18);
        cGrad.addColorStop(0, 'rgba(253, 224, 71, 0.45)');
        cGrad.addColorStop(0.5, 'rgba(222, 38, 38, 0.22)');
        cGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y - 8, 18, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#DE2626';
        ctx.fillRect(Math.round(pt.x - 2), Math.round(pt.y - (flick ? 13 : 12)), 4, 5);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(Math.round(pt.x - 1.5), Math.round(pt.y - (flick ? 12 : 11)), 3, 4);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(Math.round(pt.x - 1), Math.round(pt.y - 10), 2, 2);
      }
    });

    ctx.restore();
  }

  /**
   * Renders dynamic darkness veil with radial light cutouts centered on world point-lights.
   */
  public renderDynamicLightingMask(
    ppu: CutscenePPUState,
    ctx: CanvasRenderingContext2D,
    canvasW: number,
    canvasH: number,
    camX: number,
    camY: number,
    zoomScale: number,
    lights: DynamicLightSource[],
    playerWorldPos: { x: number; y: number },
    tick: number,
    overrideDarkness?: number
  ): void {
    const darkness = overrideDarkness !== undefined ? overrideDarkness : ppu.ambientDarkness;
    if (darkness <= 0.01 || typeof document === 'undefined') return;

    if (!this.lightingScratchCanvas) {
      this.lightingScratchCanvas = document.createElement('canvas');
    }
    if (this.lightingScratchCanvas.width !== canvasW || this.lightingScratchCanvas.height !== canvasH) {
      this.lightingScratchCanvas.width = canvasW;
      this.lightingScratchCanvas.height = canvasH;
    }
    const lctx = this.lightingScratchCanvas.getContext('2d');
    if (!lctx) return;

    lctx.clearRect(0, 0, canvasW, canvasH);
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgba(2, 1, 4, ${darkness.toFixed(3)})`;
    lctx.fillRect(0, 0, canvasW, canvasH);

    // Punch warm flickering radial light cutouts out of the darkness mask
    lctx.globalCompositeOperation = 'destination-out';
    const scale = ppu.ambientLightRadiusScale;
    lights.forEach((lt, idx) => {
      const sx = (lt.x - camX) * zoomScale;
      const sy = (lt.y - camY) * zoomScale;
      const flicker = 1 + Math.sin(tick * 0.16 + idx * 1.7) * 0.05;
      const r = Math.max(12, lt.radius * zoomScale * scale * flicker);
      const grad = lctx.createRadialGradient(sx, sy, r * 0.12, sx, sy, r);
      grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
      grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.65)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.arc(sx, sy, r, 0, Math.PI * 2);
      lctx.fill();
    });

    ctx.save();
    ctx.drawImage(this.lightingScratchCanvas, 0, 0);

    // Subtle warm additive glow halos around active torches in low light
    ctx.globalCompositeOperation = 'screen';
    lights.forEach((lt, idx) => {
      const sx = (lt.x - camX) * zoomScale;
      const sy = (lt.y - camY) * zoomScale;
      const flicker = 1 + Math.sin(tick * 0.16 + idx * 1.7) * 0.05;
      const r = Math.max(10, lt.radius * 0.65 * zoomScale * scale * flicker);
      const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
      grad.addColorStop(0, `rgba(249, 115, 22, ${(0.22 * darkness).toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(222, 38, 38, ${(0.14 * darkness).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    if (darkness > 0.45 && ppu.sceneOverlayAlpha < 0.35 && ppu.eyelidOpen > 0.35) {
      const psx = (playerWorldPos.x - camX) * zoomScale;
      const psy = (playerWorldPos.y - camY) * zoomScale;
      const eyeGlow = Math.min(1, (darkness - 0.35) * 1.6);
      ctx.save();
      ctx.globalAlpha = eyeGlow;
      ctx.fillStyle = '#DE2626';
      ctx.fillRect(Math.round(psx - 7), Math.round(psy - 8), 5, 3);
      ctx.fillRect(Math.round(psx + 2), Math.round(psy - 8), 5, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(psx - 6), Math.round(psy - 7), 2, 1);
      ctx.fillRect(Math.round(psx + 3), Math.round(psy - 7), 2, 1);
      ctx.restore();
    }
  }

  private renderBedIllusionOverlay(
    ppu: CutscenePPUState,
    ctx: CanvasRenderingContext2D,
    canvasW: number,
    canvasH: number
  ): void {
    const alpha = ppu.sceneOverlayAlpha;
    if (alpha <= 0.01) return;
    const glitch = ppu.sceneOverlayGlitch;
    const nowTick = Math.floor(Date.now() / 45);
    const cx = Math.floor(canvasW / 2);
    const cy = Math.floor(canvasH / 2);

    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. Cozy Timber Cottage Floorboards
    ctx.fillStyle = '#2b1b12';
    ctx.fillRect(0, 0, canvasW, canvasH);
    for (let y = 84; y < canvasH; y += 20) {
      ctx.fillStyle = (y / 20) % 2 === 0 ? '#4a2e1b' : '#3f2616';
      ctx.fillRect(0, y, canvasW, 19);
      ctx.fillStyle = '#24140b';
      ctx.fillRect(0, y + 19, canvasW, 1);
      for (let x = ((y * 3) % 64); x < canvasW; x += 64) {
        ctx.fillRect(x, y, 2, 19);
      }
    }

    // 2. North Timber Cabin Wall & Beam
    ctx.fillStyle = '#26170f';
    ctx.fillRect(0, 0, canvasW, 86);
    ctx.fillStyle = '#3b2416';
    ctx.fillRect(0, 20, canvasW, 56);
    ctx.fillStyle = '#1a0f09';
    ctx.fillRect(0, 76, canvasW, 10);

    // 3. Shuttered Cottage Window casting cool moonlight beam onto floorboards
    const wx = cx - 120;
    const wy = 24;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(wx, wy, 52, 40);
    ctx.fillStyle = '#38bdf8';
    ctx.globalAlpha = alpha * 0.38;
    ctx.fillRect(wx + 4, wy + 4, 20, 32);
    ctx.fillRect(wx + 28, wy + 4, 20, 32);
    ctx.beginPath();
    ctx.moveTo(wx + 2, wy + 40);
    ctx.lineTo(wx + 50, wy + 40);
    ctx.lineTo(wx + 88, wy + 132);
    ctx.lineTo(wx + 12, wy + 132);
    ctx.closePath();
    ctx.fillStyle = 'rgba(147, 197, 253, 0.14)';
    ctx.fill();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#18100a';
    ctx.lineWidth = 3;
    ctx.strokeRect(wx, wy, 52, 40);

    // 4. Woven Green & Gold Floor Rug beneath the bed
    ctx.fillStyle = '#14532d';
    ctx.fillRect(cx - 88, cy - 58, 176, 138);
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - 82, cy - 52, 164, 126);

    // 5. Nightstand & Warm Flickering Bedside Lantern
    const nx = cx + 64;
    const ny = cy - 44;
    ctx.fillStyle = '#5c341d';
    ctx.fillRect(nx, ny, 34, 34);
    ctx.strokeStyle = '#29150a';
    ctx.lineWidth = 2;
    ctx.strokeRect(nx, ny, 34, 34);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(nx + 10, ny + 8, 14, 16);
    const lFlick = nowTick % 6 < 3;
    ctx.fillStyle = lFlick ? '#fde047' : '#f59e0b';
    ctx.fillRect(nx + 13, ny + 11, 8, 10);
    const lGrad = ctx.createRadialGradient(nx + 17, ny + 16, 4, nx + 17, ny + 16, 86);
    lGrad.addColorStop(0, 'rgba(253, 224, 71, 0.34)');
    lGrad.addColorStop(0.5, 'rgba(245, 158, 11, 0.14)');
    lGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lGrad;
    ctx.beginPath();
    ctx.arc(nx + 17, ny + 16, 86, 0, Math.PI * 2);
    ctx.fill();

    // 6. Classic Wooden Cottage Bed
    const bx = cx - 44;
    const by = cy - 54;
    const bw = 88;
    const bh = 116;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.fillRect(bx + 6, by + 8, bw, bh);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(bx + 3, by + 3, bw - 6, 16);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(bx - 3, by - 4, 10, 14);
    ctx.fillRect(bx + bw - 7, by - 4, 10, 14);
    ctx.fillRect(bx - 3, by + bh - 10, 10, 12);
    ctx.fillRect(bx + bw - 7, by + bh - 10, 10, 12);

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(bx + 8, by + 20, bw - 16, 30);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(bx + 14, by + 23, bw - 28, 22);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx + 14, by + 23, bw - 28, 22);

    // 7. Link Lying in Bed (Flickers into Shadow Link as glitch rises)
    const shadowFlicker = glitch > 0.15 && ((nowTick % 4 === 0) || glitch > 0.58);
    ctx.fillStyle = shadowFlicker ? '#000000' : '#15803d';
    ctx.fillRect(cx - 16, by + 22, 32, 14);
    ctx.fillStyle = shadowFlicker ? '#DE2626' : '#22c55e';
    ctx.fillRect(cx - 24, by + 26, 12, 8);
    ctx.fillStyle = shadowFlicker ? '#000000' : '#fed7aa';
    ctx.fillRect(cx - 12, by + 32, 24, 16);
    if (shadowFlicker) {
      ctx.fillStyle = '#DE2626';
      ctx.fillRect(cx - 8, by + 38, 5, 4);
      ctx.fillRect(cx + 3, by + 38, 5, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 7, by + 39, 2, 1.5);
      ctx.fillRect(cx + 4, by + 39, 2, 1.5);
    } else {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(cx - 7, by + 38, 4, 4);
      ctx.fillRect(cx + 3, by + 38, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 6, by + 38, 1.5, 1.5);
      ctx.fillRect(cx + 4, by + 38, 1.5, 1.5);
    }

    ctx.fillStyle = shadowFlicker ? '#450a0a' : '#16a34a';
    ctx.fillRect(bx + 8, by + 48, bw - 16, bh - 56);
    ctx.fillStyle = shadowFlicker ? '#DE2626' : '#facc15';
    ctx.fillRect(bx + 8, by + 48, bw - 16, 6);
    ctx.strokeStyle = shadowFlicker ? '#7f1d1d' : '#14532d';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx + 14, by + 58, bw - 28, bh - 72);

    // 8. Glitch Fracture Effect
    if (glitch > 0.05) {
      ctx.save();
      ctx.globalAlpha = alpha * Math.min(0.85, glitch * 0.95);
      this.renderFloorPentagram(ctx, cx, cy + 4, 72, glitch, 0, '#DE2626', nowTick);
      ctx.restore();

      const tearCount = Math.floor(glitch * 14);
      for (let i = 0; i < tearCount; i++) {
        const ty = ((nowTick * 37 + i * 43) % canvasH);
        const th = 2 + (i % 5);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(222, 38, 38, 0.5)' : 'rgba(0, 0, 0, 0.78)';
        ctx.fillRect(0, ty, canvasW, th);
      }
    }

    const vig = ctx.createRadialGradient(cx, cy, canvasW * 0.25, cx, cy, canvasW * 0.65);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.78)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, canvasW, canvasH);

    ctx.restore();
  }

  private renderSpectralEchoOverlay(
    ppu: CutscenePPUState,
    ctx: CanvasRenderingContext2D,
    canvasW: number,
    canvasH: number
  ): void {
    const alpha = ppu.echoAlpha;
    if (alpha <= 0.01) return;
    const t = Date.now() * 0.004;
    const cx = canvasW / 2;
    const cy = Math.round(canvasH * 0.23);

    ctx.save();
    const haze = ctx.createRadialGradient(cx, cy, 8, cx, cy, 98);
    haze.addColorStop(0, `rgba(222, 38, 38, ${(0.36 * alpha).toFixed(3)})`);
    haze.addColorStop(0.55, `rgba(88, 12, 24, ${(0.24 * alpha).toFixed(3)})`);
    haze.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = haze;
    ctx.beginPath();
    ctx.arc(cx, cy, 98, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = alpha * 0.55;
    ctx.fillStyle = '#090205';
    ctx.beginPath();
    ctx.moveTo(cx - 46, cy + 16);
    ctx.lineTo(cx - 32, cy - 26 + Math.sin(t) * 2);
    ctx.lineTo(cx - 18, cy - 8);
    ctx.lineTo(cx + 18, cy - 8);
    ctx.lineTo(cx + 32, cy - 26 + Math.cos(t) * 2);
    ctx.lineTo(cx + 46, cy + 16);
    ctx.closePath();
    ctx.fill();

    const eyePulse = 0.8 + Math.sin(t * 2.2) * 0.2;
    ctx.globalAlpha = Math.min(1, alpha * 1.15 * eyePulse);
    ctx.fillStyle = ppu.echoColorHex || '#DE2626';
    ctx.beginPath();
    ctx.moveTo(cx - 26, cy - 5);
    ctx.lineTo(cx - 8, cy + 1);
    ctx.lineTo(cx - 12, cy + 8);
    ctx.lineTo(cx - 24, cy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 26, cy - 5);
    ctx.lineTo(cx + 8, cy + 1);
    ctx.lineTo(cx + 12, cy + 8);
    ctx.lineTo(cx + 24, cy + 4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 18, cy + 1, 4, 2);
    ctx.fillRect(cx + 14, cy + 1, 4, 2);

    ctx.restore();
  }

  private renderEyelidWipeOverlay(
    ppu: CutscenePPUState,
    ctx: CanvasRenderingContext2D,
    canvasW: number,
    canvasH: number
  ): void {
    const open = ppu.eyelidOpen;
    if (open >= 0.995) return;

    const halfH = canvasH / 2;
    const gapHalf = halfH * open * 1.15;
    const curveLift = Math.min(48, (1 - open) * 44 + 14);

    ctx.save();
    ctx.fillStyle = '#000000';

    if (open <= 0.01) {
      ctx.fillRect(0, 0, canvasW, canvasH);
    } else {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(canvasW, 0);
      ctx.lineTo(canvasW, halfH - gapHalf + curveLift);
      ctx.quadraticCurveTo(canvasW / 2, halfH - gapHalf - curveLift, 0, halfH - gapHalf + curveLift);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, canvasH);
      ctx.lineTo(canvasW, canvasH);
      ctx.lineTo(canvasW, halfH + gapHalf - curveLift);
      ctx.quadraticCurveTo(canvasW / 2, halfH + gapHalf + curveLift, 0, halfH + gapHalf - curveLift);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(0, halfH - gapHalf + curveLift);
      ctx.quadraticCurveTo(canvasW / 2, halfH - gapHalf - curveLift, canvasW, halfH - gapHalf + curveLift);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, halfH + gapHalf - curveLift);
      ctx.quadraticCurveTo(canvasW / 2, halfH + gapHalf + curveLift, canvasW, halfH + gapHalf - curveLift);
      ctx.stroke();
    }

    if (ppu.eyelidGlowEyes && open < 0.25) {
      const pulse = 0.6 + Math.sin(Date.now() * 0.008) * 0.35;
      const cx = canvasW / 2;
      const cy = canvasH / 2;
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#DE2626';
      ctx.fillRect(cx - 26, cy - 3, 14, 5);
      ctx.fillRect(cx + 12, cy - 3, 14, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 22, cy - 2, 5, 2);
      ctx.fillRect(cx + 16, cy - 2, 5, 2);
    }

    ctx.restore();
  }

  /**
   * Render SNES-style Cutscene PPU Layer.
   */
  public renderPPUOverlay(
    ppu: CutscenePPUState,
    ctx: CanvasRenderingContext2D,
    canvasW: number,
    canvasH: number
  ): void {
    // -1. Full-Canvas Dream / Vision Scene Overlay
    if (ppu.sceneOverlayMode === 'BED_ILLUSION' && ppu.sceneOverlayAlpha > 0.01) {
      this.renderBedIllusionOverlay(ppu, ctx, canvasW, canvasH);
    }

    // 0. SNES MOSAIC ($2106) Block Pixelation Quantization
    if (ppu.mosaicActive && ppu.mosaicBlockSize > 1 && typeof document !== 'undefined') {
      const blk = ppu.mosaicBlockSize;
      const smallW = Math.max(8, Math.floor(canvasW / blk));
      const smallH = Math.max(8, Math.floor(canvasH / blk));
      if (!this.mosaicScratchCanvas) {
        this.mosaicScratchCanvas = document.createElement('canvas');
      }
      this.mosaicScratchCanvas.width = smallW;
      this.mosaicScratchCanvas.height = smallH;
      const sctx = this.mosaicScratchCanvas.getContext('2d');
      if (sctx) {
        sctx.imageSmoothingEnabled = false;
        sctx.drawImage(ctx.canvas, 0, 0, canvasW, canvasH, 0, 0, smallW, smallH);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this.mosaicScratchCanvas, 0, 0, smallW, smallH, 0, 0, canvasW, canvasH);
        ctx.restore();
      }
    }

    // 0b. SNES CGADSUB ($2131) Color Math Atmospheric Tint & Drifting BG3 Fog Bands
    if (ppu.colorMathActive && ppu.colorMathAlpha > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = ppu.colorMathAlpha;
      ctx.fillStyle = ppu.colorMathColorHex;
      ctx.fillRect(0, 0, canvasW, canvasH);

      if (ppu.colorMathFogBands) {
        const shift = (Date.now() * 0.06) % canvasW;
        ctx.globalAlpha = Math.min(0.42, ppu.colorMathAlpha * 1.15);
        for (let row = 0; row < 7; row++) {
          const bandY = Math.round((row / 7) * canvasH + Math.sin(shift * 0.02 + row) * 10);
          const bandH = 26 + (row % 3) * 12;
          const xOff = ((shift * (row % 2 === 0 ? 1 : -0.75)) % canvasW + canvasW) % canvasW;
          ctx.fillStyle = row % 2 === 0 ? '#ffffff' : ppu.colorMathColorHex;
          ctx.fillRect(xOff - canvasW, bandY, canvasW * 0.65, bandH);
          ctx.fillRect(xOff, bandY, canvasW * 0.65, bandH);
        }
      }
      ctx.restore();
    }

    // 0c. SNES HDMA Scanline Shimmer Wave
    if (ppu.hdmaWaveActive) {
      const phase = ppu.hdmaWaveFrame * 0.35;
      const amp = ppu.hdmaWaveAmplitude;
      ctx.save();
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = ppu.hdmaWaveColorHex;
      for (let y = 0; y < canvasH; y += 6) {
        const shift = Math.sin(phase + y * 0.08) * amp;
        ctx.fillRect(shift, y, canvasW, 2);
      }
      ctx.restore();
    }

    // 1. 16-Step Quantized INIDISP Screen Fade
    if (ppu.fadeAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = ppu.fadeAlpha;
      ctx.fillStyle = ppu.fadeColorHex;
      ctx.fillRect(0, 0, canvasW, canvasH);
      ctx.restore();
    }

    // 1b. Curved Eyelid Awakening Wipe
    this.renderEyelidWipeOverlay(ppu, ctx, canvasW, canvasH);

    // 1c. Spectral Voice Echo Presence
    if (ppu.echoAlpha > 0.01) {
      this.renderSpectralEchoOverlay(ppu, ctx, canvasW, canvasH);
    }

    // 2. SNES HDMA Window Iris Wipe
    if (ppu.irisActive) {
      const maxRad = Math.hypot(canvasW, canvasH) * 0.65;
      const radius = Math.max(0, maxRad * ppu.irisProgress);
      ctx.save();
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.rect(0, 0, canvasW, canvasH);
      ctx.arc(canvasW / 2, canvasH / 2, radius, 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.restore();
    }

    // 3. Cinematic Letterbox Bars
    if (ppu.letterboxProgress > 0.01) {
      const barH = Math.round(22 * ppu.letterboxProgress);
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, canvasW, barH);
      ctx.fillRect(0, canvasH - barH, canvasW, barH);
      ctx.fillStyle = '#DE2626';
      ctx.fillRect(0, barH - 1, canvasW, 1);
      ctx.fillRect(0, canvasH - barH, canvasW, 1);
    }

    // 4. Cinematic Story / Location Banner
    if (ppu.banner) {
      const b = ppu.banner;
      const fadeIn = Math.min(1, (b.maxTimer - b.timer) / 12);
      const fadeOut = Math.min(1, b.timer / 15);
      const alpha = Math.min(fadeIn, fadeOut);
      ctx.save();
      ctx.globalAlpha = alpha;
      const boxW = Math.min(canvasW - 24, 240);
      const boxH = 38;
      const bx = Math.round((canvasW - boxW) / 2);
      const by = 46;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = '#DE2626';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, boxW, boxH);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(b.title, canvasW / 2, by + 17);
      ctx.fillStyle = '#a1a1aa';
      ctx.font = '8px monospace';
      ctx.fillText(b.subtitle, canvasW / 2, by + 30);
      ctx.textAlign = 'left';
      ctx.restore();
    }
  }
}
