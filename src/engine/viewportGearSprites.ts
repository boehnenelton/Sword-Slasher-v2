/**
 * Library:         viewportGearSprites.ts
 * Module Purpose:  Procedural Canvas Renderers for 4-Tier Swords (Red Jagged T4), Armors & Shields (HUD + World Drops)
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com
 * Release_Version: 300
 */

export function drawHudGearSlot(
  ctx: CanvasRenderingContext2D,
  category: 'SWORD' | 'TUNIC' | 'SHIELD',
  tierOrder: number,
  x: number,
  y: number,
  size: number = 28
): void {
  const tier = Math.max(1, Math.min(4, Math.round(tierOrder || 1)));
  const borderCol =
    tier === 4 ? '#DE2626' : tier === 3 ? '#f97316' : tier === 2 ? '#3b82f6' : '#52525b';

  ctx.save();
  ctx.fillStyle = '#000000';
  ctx.fillRect(x, y, size, size);
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = tier === 4 ? 1.8 : 1.2;
  ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);

  drawGearGlyph(ctx, category, tier, x + size / 2, y + size / 2 - 1, size * 0.72);

  // Subtle corner tier pip badge (T1..T4)
  ctx.fillStyle = tier === 4 ? '#DE2626' : '#18181b';
  ctx.fillRect(x + size - 10, y + size - 8, 9, 7);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 6.5px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`T${tier}`, x + size - 5.5, y + size - 2);
  ctx.restore();
}

export function drawGearGlyph(
  ctx: CanvasRenderingContext2D,
  category: 'SWORD' | 'TUNIC' | 'SHIELD',
  tierOrder: number,
  cx: number,
  cy: number,
  scalePx: number = 20
): void {
  const tier = Math.max(1, Math.min(4, Math.round(tierOrder || 1)));
  const r = scalePx * 0.45;
  ctx.save();
  ctx.translate(cx, cy);

  if (category === 'SWORD') {
    ctx.rotate(-Math.PI / 4);
    if (tier === 1) {
      // T1: Short steel blade
      ctx.fillStyle = '#d4d4d8';
      ctx.fillRect(-r * 0.14, -r * 0.75, r * 0.28, r * 1.15);
      ctx.beginPath();
      ctx.moveTo(-r * 0.14, -r * 0.75);
      ctx.lineTo(0, -r * 0.98);
      ctx.lineTo(r * 0.14, -r * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#71717a';
      ctx.fillRect(-r * 0.45, r * 0.35, r * 0.9, r * 0.18);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-r * 0.1, r * 0.53, r * 0.2, r * 0.38);
    } else if (tier === 2) {
      // T2: Shadow Broadsword (Indigo Edge)
      ctx.fillStyle = '#e4e4e7';
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.08);
      ctx.lineTo(r * 0.2, -r * 0.78);
      ctx.lineTo(r * 0.18, r * 0.38);
      ctx.lineTo(-r * 0.18, r * 0.38);
      ctx.lineTo(-r * 0.2, -r * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6366f1';
      ctx.fillRect(-r * 0.06, -r * 0.72, r * 0.12, r * 1.02);
      ctx.fillStyle = '#312e81';
      ctx.fillRect(-r * 0.56, r * 0.35, r * 1.12, r * 0.2);
      ctx.fillStyle = '#818cf8';
      ctx.fillRect(-r * 0.12, r * 0.55, r * 0.24, r * 0.38);
    } else if (tier === 3) {
      // T3: Obsidian Greatsword (Ember Fuller)
      ctx.fillStyle = '#27272a';
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.12);
      ctx.lineTo(r * 0.28, -r * 0.76);
      ctx.lineTo(r * 0.24, r * 0.38);
      ctx.lineTo(-r * 0.24, r * 0.38);
      ctx.lineTo(-r * 0.28, -r * 0.76);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(-r * 0.06, -r * 0.78, r * 0.12, r * 1.08);
      ctx.fillStyle = '#09090b';
      ctx.fillRect(-r * 0.68, r * 0.32, r * 1.36, r * 0.24);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(-r * 0.14, r * 0.36, r * 0.28, r * 0.18);
      ctx.fillRect(-r * 0.12, r * 0.56, r * 0.24, r * 0.42);
    } else {
      // T4: RED JAGGED Ganon Doom Blade
      ctx.fillStyle = '#DE2626';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.18);
      ctx.lineTo(r * 0.34, -r * 0.84);
      ctx.lineTo(r * 0.18, -r * 0.62);
      ctx.lineTo(r * 0.38, -r * 0.4);
      ctx.lineTo(r * 0.18, -r * 0.18);
      ctx.lineTo(r * 0.36, r * 0.04);
      ctx.lineTo(r * 0.22, r * 0.36);
      ctx.lineTo(-r * 0.22, r * 0.36);
      ctx.lineTo(-r * 0.36, r * 0.04);
      ctx.lineTo(-r * 0.18, -r * 0.18);
      ctx.lineTo(-r * 0.38, -r * 0.4);
      ctx.lineTo(-r * 0.18, -r * 0.62);
      ctx.lineTo(-r * 0.34, -r * 0.84);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#18181b';
      ctx.fillRect(-r * 0.08, -r * 0.85, r * 0.16, r * 1.15);
      // Horned Demon Guard
      ctx.fillStyle = '#09090b';
      ctx.strokeStyle = '#DE2626';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.78, r * 0.2);
      ctx.lineTo(0, r * 0.42);
      ctx.lineTo(r * 0.78, r * 0.2);
      ctx.lineTo(r * 0.52, r * 0.54);
      ctx.lineTo(-r * 0.52, r * 0.54);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#DE2626';
      ctx.fillRect(-r * 0.14, r * 0.54, r * 0.28, r * 0.42);
    }
  } else if (category === 'TUNIC') {
    const bodyCol =
      tier === 1 ? '#18181b' : tier === 2 ? '#1d4ed8' : tier === 3 ? '#991b1b' : '#2e1065';
    const trimCol =
      tier === 1 ? '#71717a' : tier === 2 ? '#93c5fd' : tier === 3 ? '#DE2626' : '#a78bfa';

    // Tunic silhouette
    ctx.fillStyle = bodyCol;
    ctx.strokeStyle = trimCol;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-r * 0.52, -r * 0.82);
    ctx.lineTo(0, -r * 0.62);
    ctx.lineTo(r * 0.52, -r * 0.82);
    ctx.lineTo(r * 0.92, -r * 0.35);
    ctx.lineTo(r * 0.65, -r * 0.1);
    ctx.lineTo(r * 0.58, r * 0.85);
    ctx.lineTo(-r * 0.58, r * 0.85);
    ctx.lineTo(-r * 0.65, -r * 0.1);
    ctx.lineTo(-r * 0.92, -r * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pauldrons for T2+
    if (tier >= 2) {
      ctx.fillStyle = tier === 4 ? '#09090b' : tier === 3 ? '#18181b' : '#475569';
      ctx.strokeStyle = tier >= 3 ? '#DE2626' : '#e2e8f0';
      ctx.lineWidth = 0.9;
      ctx.fillRect(-r * 0.95, -r * 0.78, r * 0.44, r * 0.38);
      ctx.strokeRect(-r * 0.95, -r * 0.78, r * 0.44, r * 0.38);
      ctx.fillRect(r * 0.51, -r * 0.78, r * 0.44, r * 0.38);
      ctx.strokeRect(r * 0.51, -r * 0.78, r * 0.44, r * 0.38);
    }

    // Chestplate / Core emblem for T3/T4
    if (tier >= 3) {
      ctx.fillStyle = '#09090b';
      ctx.fillRect(-r * 0.34, -r * 0.42, r * 0.68, r * 0.55);
      ctx.fillStyle = tier === 4 ? '#DE2626' : '#fca5a5';
      ctx.fillRect(-r * 0.12, -r * 0.3, r * 0.24, r * 0.3);
    }

    // Belt + Clasp
    ctx.fillStyle = '#09090b';
    ctx.fillRect(-r * 0.58, r * 0.22, r * 1.16, r * 0.22);
    ctx.fillStyle = tier >= 3 ? '#DE2626' : '#d4d4d8';
    ctx.fillRect(-r * 0.16, r * 0.18, r * 0.32, r * 0.3);
  } else {
    // SHIELD
    if (tier === 1) {
      ctx.fillStyle = '#18181b';
      ctx.strokeStyle = '#71717a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#a1a1aa';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    } else if (tier === 2) {
      ctx.fillStyle = '#1d4ed8';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.82);
      ctx.lineTo(r * 0.72, -r * 0.82);
      ctx.lineTo(r * 0.72, r * 0.15);
      ctx.lineTo(0, r * 0.92);
      ctx.lineTo(-r * 0.72, r * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.45);
      ctx.lineTo(r * 0.3, 0);
      ctx.lineTo(0, r * 0.48);
      ctx.lineTo(-r * 0.3, 0);
      ctx.closePath();
      ctx.fill();
    } else if (tier === 3) {
      ctx.fillStyle = '#09090b';
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.84, -r * 0.65);
      ctx.lineTo(0, -r * 0.82);
      ctx.lineTo(r * 0.84, -r * 0.65);
      ctx.lineTo(r * 0.78, r * 0.25);
      ctx.lineTo(0, r * 0.96);
      ctx.lineTo(-r * 0.78, r * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#9333ea';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.46);
      ctx.lineTo(r * 0.38, r * 0.05);
      ctx.lineTo(0, r * 0.56);
      ctx.lineTo(-r * 0.38, r * 0.05);
      ctx.closePath();
      ctx.fill();
    } else {
      // T4: Horned Crimson Sovereign Aegis
      ctx.fillStyle = '#09090b';
      ctx.strokeStyle = '#DE2626';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-r * 0.92, -r * 0.95);
      ctx.lineTo(-r * 0.38, -r * 0.68);
      ctx.lineTo(0, -r * 0.85);
      ctx.lineTo(r * 0.38, -r * 0.68);
      ctx.lineTo(r * 0.92, -r * 0.95);
      ctx.lineTo(r * 0.86, r * 0.22);
      ctx.lineTo(0, r * 1.02);
      ctx.lineTo(-r * 0.86, r * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#DE2626';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.42);
      ctx.lineTo(r * 0.42, r * 0.06);
      ctx.lineTo(0, r * 0.62);
      ctx.lineTo(-r * 0.42, r * 0.06);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-r * 0.1, -r * 0.04, r * 0.2, r * 0.2);
    }
  }
  ctx.restore();
}
