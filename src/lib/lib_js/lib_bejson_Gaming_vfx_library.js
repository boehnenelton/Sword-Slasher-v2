/**
 * Library:         lib_bejson_Gaming_vfx_library.js
 * Family:          Gaming
 * Module Purpose:  JavaScript Mirror - Reusable BEJSON 105a-Driven Weather, Storm, Lightning & Dialog/Event Cinematic VFX Library
 * Architecture:    Data-Agnostic Pre-Allocated Particle/Lightning/Shockwave Pool + Smooth Atmospheric Veil Engine
 * Version:         1.0.0
 * Release_Version: 300
 * Date:            2026-12-18
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com · boehnenelton2024.pages.dev · github.com/boehnenelton
 * Format_Creator:  Elton Boehnen
 * RELATIONAL_ID:   a83f41d2-9c74-4b3e-8d19-105a00000416
 */

import { bejsonCore } from './lib_bejson_Gaming_core_adapter.js';
import { E_GAMING_VFX_PRESET_MISSING } from './lib_bejson_Gaming_bejson_errors.js';

const MAX_PARTICLES = 220;
const MAX_SPLASHES = 56;
const MAX_SHOCKWAVES = 8;
const MAX_LIGHTNING = 4;

export class BejsonVfxLibrary {
  constructor() {
    this.presets = new Map();
    this.activePreset = null;
    this.remainingSec = -1;
    this.elapsedSec = 0;

    this.callbacks = {};

    this.currentTintAlpha = 0;
    this.currentTintHex = '#020617';
    this.currentVignetteAlpha = 0;
    this.vignetteSpikeAlpha = 0;
    this.lightningCooldownSec = 0;
    this.totalLightningCount = 0;
    this.lastCanvasW = 448;
    this.lastCanvasH = 448;

    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      len: 10,
      speed: 300,
      alpha: 0.5,
      radius: 1.5,
      phase: 0
    }));

    this.splashes = Array.from({ length: MAX_SPLASHES }, () => ({
      active: false,
      x: 0,
      y: 0,
      age: 0,
      maxAge: 0.25
    }));

    this.shockwaves = Array.from({ length: MAX_SHOCKWAVES }, () => ({
      active: false,
      cx: 0,
      cy: 0,
      radius: 0,
      maxRadius: 160,
      age: 0,
      maxAge: 0.65,
      colorHex: '#DE2626',
      lineWidth: 3
    }));

    this.lightningBolts = [];
  }

  setHostCallbacks(cb) {
    this.callbacks = cb || {};
  }

  loadFromDocument(doc) {
    this.presets.clear();
    if (!doc || !Array.isArray(doc.Values)) return;
    if (Array.isArray(doc.Fields)) {
      bejsonCore.buildFieldMapCache('vfx_presets', doc.Fields);
    }

    for (const row of doc.Values) {
      const slug = String(bejsonCore.getFieldValue('vfx_presets', row, 'vfx_slug_code') || '').trim();
      if (!slug) continue;
      const preset = {
        uuid: String(bejsonCore.getFieldValue('vfx_presets', row, 'vfx_uuid') || '').trim(),
        domainCategory: String(bejsonCore.getFieldValue('vfx_presets', row, 'vfx_domain_category') || 'SYSTEM').trim(),
        slug,
        displayName: String(bejsonCore.getFieldValue('vfx_presets', row, 'vfx_display_name') || slug).trim(),
        weatherMode: String(bejsonCore.getFieldValue('vfx_presets', row, 'vfx_weather_mode') || 'NONE').trim(),
        rainDensity: Math.max(0, Math.min(MAX_PARTICLES, Number(bejsonCore.getFieldValue('vfx_presets', row, 'vfx_rain_density') || 0))),
        windAngleRad: Number(bejsonCore.getFieldValue('vfx_presets', row, 'vfx_wind_angle_rad') || 0),
        rainSpeedPx: Math.max(0, Number(bejsonCore.getFieldValue('vfx_presets', row, 'vfx_rain_speed_px') || 0)),
        primaryColorHex: String(bejsonCore.getFieldValue('vfx_presets', row, 'vfx_primary_color_hex') || '#FFFFFF').trim(),
        secondaryColorHex: String(bejsonCore.getFieldValue('vfx_presets', row, 'vfx_secondary_color_hex') || '#DE2626').trim(),
        tintAlpha: Math.max(0, Math.min(0.85, Number(bejsonCore.getFieldValue('vfx_presets', row, 'vfx_tint_alpha') || 0))),
        lightningEnabled: Boolean(bejsonCore.getFieldValue('vfx_presets', row, 'vfx_lightning_enabled')),
        lightningIntervalMinSec: Math.max(0.4, Number(bejsonCore.getFieldValue('vfx_presets', row, 'vfx_lightning_interval_min_sec') || 2.0)),
        lightningIntervalMaxSec: Math.max(0.8, Number(bejsonCore.getFieldValue('vfx_presets', row, 'vfx_lightning_interval_max_sec') || 5.0)),
        shockwaveEnabled: Boolean(bejsonCore.getFieldValue('vfx_presets', row, 'vfx_shockwave_enabled')),
        shockwaveRadiusPx: Math.max(24, Number(bejsonCore.getFieldValue('vfx_presets', row, 'vfx_shockwave_radius_px') || 160)),
        vignettePulseAlpha: Math.max(0, Math.min(0.9, Number(bejsonCore.getFieldValue('vfx_presets', row, 'vfx_vignette_pulse_alpha') || 0))),
        shakeIntensity: Math.max(0, Number(bejsonCore.getFieldValue('vfx_presets', row, 'vfx_shake_intensity') || 0)),
        flashAlpha: Math.max(0, Math.min(0.95, Number(bejsonCore.getFieldValue('vfx_presets', row, 'vfx_flash_alpha') || 0))),
        defaultDurationSec: Number(bejsonCore.getFieldValue('vfx_presets', row, 'vfx_default_duration_sec') ?? -1)
      };
      this.presets.set(slug, preset);
    }
  }

  getPreset(slug) {
    return this.presets.get(slug);
  }

  getAllPresets() {
    return Array.from(this.presets.values());
  }

  playPreset(slug, overrideDurationSec) {
    const cleanSlug = String(slug || '').trim();
    if (!cleanSlug || cleanSlug === 'vfx_clear') {
      this.clearAll();
      return true;
    }

    const preset = this.presets.get(cleanSlug);
    if (!preset) {
      console.warn(`[${E_GAMING_VFX_PRESET_MISSING}] VFX preset '${cleanSlug}' not found in vfx_presets.105a.bejson`);
      return false;
    }

    this.activePreset = preset;
    const dur = overrideDurationSec !== undefined ? overrideDurationSec : preset.defaultDurationSec;
    this.remainingSec = dur > 0 ? dur : -1;
    this.elapsedSec = 0;

    this.seedParticlesForPreset(preset, this.lastCanvasW, this.lastCanvasH);

    if (preset.vignettePulseAlpha > 0) {
      this.vignetteSpikeAlpha = preset.vignettePulseAlpha;
    }
    if (preset.shakeIntensity > 0 && this.callbacks.onTriggerShake) {
      this.callbacks.onTriggerShake(preset.shakeIntensity, 0.35);
    }
    if (preset.flashAlpha > 0 && this.callbacks.onTriggerFlash) {
      this.callbacks.onTriggerFlash(preset.secondaryColorHex, preset.flashAlpha * 0.65, 0.24);
    }
    if (preset.shockwaveEnabled) {
      this.triggerShockwave(
        this.lastCanvasW * 0.5,
        this.lastCanvasH * 0.5,
        preset.shockwaveRadiusPx,
        preset.secondaryColorHex
      );
    }
    if (preset.lightningEnabled) {
      this.triggerLightningStrike(this.lastCanvasW, this.lastCanvasH, preset);
      this.lightningCooldownSec = this.randomRange(
        preset.lightningIntervalMinSec,
        Math.max(preset.lightningIntervalMinSec, preset.lightningIntervalMaxSec)
      );
    }

    return true;
  }

  clearAll() {
    this.activePreset = null;
    this.remainingSec = -1;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles[i].active = false;
    }
    for (let i = 0; i < MAX_SPLASHES; i++) {
      this.splashes[i].active = false;
    }
    this.lightningBolts = [];
  }

  triggerShockwave(cx, cy, maxRadius = 180, colorHex = '#DE2626') {
    const slot = this.shockwaves.find(s => !s.active) || this.shockwaves[0];
    slot.active = true;
    slot.cx = cx;
    slot.cy = cy;
    slot.radius = 10;
    slot.maxRadius = maxRadius;
    slot.age = 0;
    slot.maxAge = 0.65;
    slot.colorHex = colorHex;
    slot.lineWidth = 3.5;
    if (this.callbacks.onPlayShockwaveSfx) {
      this.callbacks.onPlayShockwaveSfx();
    }
  }

  triggerLightningStrike(canvasW, canvasH, presetOverride) {
    const preset = presetOverride || this.activePreset;
    const isBlood = preset?.weatherMode === 'BLOOD_STORM';
    const coreColor = isBlood ? '#fecaca' : '#ffffff';
    const glowColor = preset?.secondaryColorHex || (isBlood ? '#DE2626' : '#38bdf8');

    const startX = canvasW * (0.18 + Math.random() * 0.64);
    const targetY = canvasH * (0.58 + Math.random() * 0.34);
    const steps = 9;
    const segments = [];

    let curX = startX;
    let curY = 0;
    const stepY = targetY / steps;

    for (let i = 0; i < steps; i++) {
      const nextY = curY + stepY;
      const jitterX = (Math.random() - 0.5) * 34;
      const nextX = Math.max(16, Math.min(canvasW - 16, curX + jitterX));
      segments.push({ x1: curX, y1: curY, x2: nextX, y2: nextY, branch: false });

      if (i >= 2 && i <= steps - 3 && Math.random() < 0.55) {
        let bx = nextX;
        let by = nextY;
        const dir = Math.random() < 0.5 ? -1 : 1;
        for (let b = 0; b < 3; b++) {
          const nbx = bx + dir * (12 + Math.random() * 16);
          const nby = by + stepY * (0.65 + Math.random() * 0.4);
          segments.push({ x1: bx, y1: by, x2: nbx, y2: nby, branch: true });
          bx = nbx;
          by = nby;
        }
      }

      curX = nextX;
      curY = nextY;
    }

    if (this.lightningBolts.length >= MAX_LIGHTNING) {
      this.lightningBolts.shift();
    }
    this.lightningBolts.push({
      segments,
      age: 0,
      maxAge: 0.34,
      colorHex: coreColor,
      secondaryHex: glowColor
    });
    this.totalLightningCount++;

    const flashAlpha = preset?.flashAlpha && preset.flashAlpha > 0 ? preset.flashAlpha : 0.48;
    const shakeMag = preset?.shakeIntensity && preset.shakeIntensity > 0 ? preset.shakeIntensity : 5.0;
    if (this.callbacks.onTriggerFlash) {
      this.callbacks.onTriggerFlash(isBlood ? '#DE2626' : '#e0f2fe', flashAlpha, 0.22);
    }
    if (this.callbacks.onTriggerShake) {
      this.callbacks.onTriggerShake(shakeMag, 0.32);
    }
    if (this.callbacks.onPlayThunderSfx) {
      this.callbacks.onPlayThunderSfx();
    }
  }

  update(dtSec, canvasW, canvasH) {
    const dt = Math.min(0.05, Math.max(0.001, dtSec));
    this.lastCanvasW = canvasW;
    this.lastCanvasH = canvasH;
    this.elapsedSec += dt;

    if (this.activePreset && this.remainingSec > 0) {
      this.remainingSec -= dt;
      if (this.remainingSec <= 0) {
        this.clearAll();
      }
    }

    const targetTint = this.activePreset ? this.activePreset.tintAlpha : 0;
    if (this.activePreset) {
      this.currentTintHex = this.activePreset.weatherMode === 'BLOOD_STORM' ? '#1c0508' : '#020617';
    }
    this.currentTintAlpha += (targetTint - this.currentTintAlpha) * Math.min(1, dt * 4.5);

    const baseVig = this.activePreset ? this.activePreset.vignettePulseAlpha : 0;
    this.vignetteSpikeAlpha = Math.max(0, this.vignetteSpikeAlpha - dt * 0.45);
    const wave = baseVig > 0 ? baseVig * (0.75 + 0.25 * Math.sin(this.elapsedSec * 3.1)) : 0;
    const targetVig = Math.max(wave, this.vignetteSpikeAlpha);
    this.currentVignetteAlpha += (targetVig - this.currentVignetteAlpha) * Math.min(1, dt * 6);

    if (this.activePreset && this.activePreset.lightningEnabled) {
      this.lightningCooldownSec -= dt;
      if (this.lightningCooldownSec <= 0) {
        this.triggerLightningStrike(canvasW, canvasH, this.activePreset);
        this.lightningCooldownSec = this.randomRange(
          this.activePreset.lightningIntervalMinSec,
          Math.max(this.activePreset.lightningIntervalMinSec, this.activePreset.lightningIntervalMaxSec)
        );
      }
    }

    for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
      this.lightningBolts[i].age += dt;
      if (this.lightningBolts[i].age >= this.lightningBolts[i].maxAge) {
        this.lightningBolts.splice(i, 1);
      }
    }

    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const s = this.shockwaves[i];
      if (!s.active) continue;
      s.age += dt;
      const t = Math.min(1, s.age / s.maxAge);
      const eased = 1 - Math.pow(1 - t, 3);
      s.radius = 10 + (s.maxRadius - 10) * eased;
      if (s.age >= s.maxAge) s.active = false;
    }

    for (let i = 0; i < MAX_SPLASHES; i++) {
      const sp = this.splashes[i];
      if (!sp.active) continue;
      sp.age += dt;
      if (sp.age >= sp.maxAge) sp.active = false;
    }

    if (!this.activePreset || this.activePreset.weatherMode === 'NONE') return;
    const mode = this.activePreset.weatherMode;
    const windSin = Math.sin(this.activePreset.windAngleRad);
    const windCos = Math.cos(this.activePreset.windAngleRad);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      if (mode === 'RAIN_LIGHT' || mode === 'RAIN_STORM' || mode === 'BLOOD_STORM') {
        p.x += windSin * p.speed * dt;
        p.y += windCos * p.speed * dt;
        if (p.y > canvasH + 24 || p.x < -40 || p.x > canvasW + 40) {
          if (Math.random() < 0.28) {
            this.spawnSplash(Math.random() * canvasW, canvasH * (0.2 + Math.random() * 0.78));
          }
          p.x = Math.random() * (canvasW + 120) - 60;
          p.y = -12 - Math.random() * 48;
        }
      } else if (mode === 'EMBER_ASH') {
        p.x += (windSin * p.speed + Math.sin(this.elapsedSec * 2.4 + p.phase) * 18) * dt;
        p.y -= p.speed * dt;
        if (p.y < -12) {
          p.y = canvasH + 10 + Math.random() * 20;
          p.x = Math.random() * canvasW;
        }
      } else if (mode === 'MIST_DRIFT') {
        p.x += (p.speed * (this.activePreset.windAngleRad >= 0 ? 1 : -1)) * dt;
        p.y += Math.sin(this.elapsedSec * 0.9 + p.phase) * 6 * dt;
        if (p.x > canvasW + 70) p.x = -70;
        if (p.x < -70) p.x = canvasW + 70;
      }
    }
  }

  render(ctx, canvasW, canvasH) {
    const hasParticles = this.activePreset !== null && this.activePreset.weatherMode !== 'NONE';
    const hasShockwaves = this.shockwaves.some(s => s.active);
    const hasBolts = this.lightningBolts.length > 0;
    if (
      !hasParticles &&
      !hasShockwaves &&
      !hasBolts &&
      this.currentTintAlpha <= 0.005 &&
      this.currentVignetteAlpha <= 0.005
    ) {
      return;
    }

    ctx.save();

    if (this.currentTintAlpha > 0.005) {
      ctx.fillStyle = this.currentTintHex;
      ctx.globalAlpha = this.currentTintAlpha;
      ctx.fillRect(0, 0, canvasW, canvasH);
    }

    if (hasParticles && this.activePreset) {
      const mode = this.activePreset.weatherMode;
      const windSin = Math.sin(this.activePreset.windAngleRad);
      const windCos = Math.cos(this.activePreset.windAngleRad);

      if (mode === 'RAIN_LIGHT' || mode === 'RAIN_STORM' || mode === 'BLOOD_STORM') {
        ctx.strokeStyle = this.activePreset.primaryColorHex;
        ctx.lineWidth = 1;
        for (let i = 0; i < MAX_SPLASHES; i++) {
          const sp = this.splashes[i];
          if (!sp.active) continue;
          const t = sp.age / sp.maxAge;
          ctx.globalAlpha = (1 - t) * 0.45;
          const rx = 2 + t * 6;
          const ry = 1 + t * 2.5;
          ctx.beginPath();
          ctx.ellipse(sp.x, sp.y, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.lineCap = 'round';
        for (let i = 0; i < MAX_PARTICLES; i++) {
          const p = this.particles[i];
          if (!p.active) continue;
          ctx.strokeStyle = i % 4 === 0 ? this.activePreset.secondaryColorHex : this.activePreset.primaryColorHex;
          ctx.globalAlpha = p.alpha;
          ctx.lineWidth = p.radius;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - windSin * p.len, p.y - windCos * p.len);
          ctx.stroke();
        }
      } else if (mode === 'MIST_DRIFT') {
        for (let i = 0; i < MAX_PARTICLES; i++) {
          const p = this.particles[i];
          if (!p.active) continue;
          if (i % 4 === 0) {
            const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.len);
            grad.addColorStop(0, this.activePreset.primaryColorHex);
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.globalAlpha = p.alpha * 0.35;
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.len, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.globalAlpha = p.alpha * (0.5 + 0.5 * Math.sin(this.elapsedSec * 2.6 + p.phase));
            ctx.fillStyle = i % 2 === 0 ? this.activePreset.secondaryColorHex : this.activePreset.primaryColorHex;
            ctx.fillRect(Math.round(p.x), Math.round(p.y), p.radius, p.radius);
          }
        }
      } else if (mode === 'EMBER_ASH') {
        for (let i = 0; i < MAX_PARTICLES; i++) {
          const p = this.particles[i];
          if (!p.active) continue;
          ctx.globalAlpha = p.alpha * (0.65 + 0.35 * Math.sin(this.elapsedSec * 5 + p.phase));
          ctx.fillStyle = i % 3 === 0 ? this.activePreset.secondaryColorHex : this.activePreset.primaryColorHex;
          ctx.fillRect(Math.round(p.x), Math.round(p.y), p.radius, p.radius);
        }
      }
    }

    for (const bolt of this.lightningBolts) {
      const fade = Math.max(0, 1 - bolt.age / bolt.maxAge);
      ctx.strokeStyle = bolt.secondaryHex;
      ctx.globalAlpha = fade * 0.55;
      for (const seg of bolt.segments) {
        ctx.lineWidth = seg.branch ? 3 : 5;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
      }
      ctx.strokeStyle = bolt.colorHex;
      ctx.globalAlpha = Math.min(1, fade * 1.15);
      for (const seg of bolt.segments) {
        ctx.lineWidth = seg.branch ? 1 : 2;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
      }
    }

    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const s = this.shockwaves[i];
      if (!s.active) continue;
      const t = s.age / s.maxAge;
      const alpha = Math.max(0, 1 - t);
      ctx.strokeStyle = s.colorHex;
      ctx.lineWidth = Math.max(1, s.lineWidth * (1 - t * 0.6));
      ctx.globalAlpha = alpha * 0.9;
      ctx.beginPath();
      ctx.arc(s.cx, s.cy, s.radius, 0, Math.PI * 2);
      ctx.stroke();

      if (s.radius > 16) {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1;
        ctx.globalAlpha = alpha * 0.5;
        ctx.beginPath();
        ctx.arc(s.cx, s.cy, s.radius * 0.72, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    if (this.currentVignetteAlpha > 0.005) {
      const grad = ctx.createRadialGradient(
        canvasW * 0.5,
        canvasH * 0.5,
        canvasH * 0.24,
        canvasW * 0.5,
        canvasH * 0.5,
        canvasW * 0.75
      );
      grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      const vigRgb = this.activePreset?.weatherMode === 'BLOOD_STORM' || this.activePreset?.weatherMode === 'EMBER_ASH'
        ? '127, 29, 29'
        : '2, 6, 23';
      grad.addColorStop(1, `rgba(${vigRgb}, ${this.currentVignetteAlpha.toFixed(3)})`);
      ctx.globalAlpha = 1;
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvasW, canvasH);
    }

    ctx.restore();
  }

  getActiveTelemetry() {
    if (!this.activePreset) {
      return {
        activeSlug: null,
        displayName: 'Clear',
        weatherMode: 'NONE',
        isStorming: false,
        lightningCount: this.totalLightningCount,
        remainingSec: -1
      };
    }
    return {
      activeSlug: this.activePreset.slug,
      displayName: this.activePreset.displayName,
      weatherMode: this.activePreset.weatherMode,
      isStorming: this.activePreset.weatherMode === 'RAIN_STORM' || this.activePreset.weatherMode === 'BLOOD_STORM',
      lightningCount: this.totalLightningCount,
      remainingSec: this.remainingSec
    };
  }

  seedParticlesForPreset(preset, canvasW, canvasH) {
    const count = Math.min(MAX_PARTICLES, preset.rainDensity);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (i >= count || preset.weatherMode === 'NONE') {
        p.active = false;
        continue;
      }
      p.active = true;
      p.x = Math.random() * (canvasW + 80) - 40;
      p.y = Math.random() * canvasH;
      p.phase = Math.random() * Math.PI * 2;
      if (preset.weatherMode === 'RAIN_LIGHT' || preset.weatherMode === 'RAIN_STORM' || preset.weatherMode === 'BLOOD_STORM') {
        const depth = 0.72 + Math.random() * 0.56;
        p.speed = preset.rainSpeedPx * depth;
        p.len = (preset.weatherMode === 'RAIN_LIGHT' ? 9 : 14) * depth;
        p.alpha = (preset.weatherMode === 'RAIN_LIGHT' ? 0.36 : 0.58) * depth;
        p.radius = depth > 1.08 ? 1.5 : 1.0;
      } else if (preset.weatherMode === 'MIST_DRIFT') {
        p.speed = Math.max(12, preset.rainSpeedPx * (0.4 + Math.random() * 0.7));
        p.len = 26 + Math.random() * 34;
        p.alpha = 0.42 + Math.random() * 0.35;
        p.radius = 2;
      } else {
        p.speed = Math.max(24, preset.rainSpeedPx * (0.6 + Math.random() * 0.9));
        p.len = 3;
        p.alpha = 0.55 + Math.random() * 0.4;
        p.radius = Math.random() < 0.3 ? 2.5 : 1.5;
      }
    }
  }

  spawnSplash(x, y) {
    const slot = this.splashes.find(s => !s.active);
    if (!slot) return;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.age = 0;
    slot.maxAge = 0.18 + Math.random() * 0.14;
  }

  randomRange(min, max) {
    return min + Math.random() * Math.max(0.05, max - min);
  }
}

export const vfxEngine = new BejsonVfxLibrary();
export default vfxEngine;
