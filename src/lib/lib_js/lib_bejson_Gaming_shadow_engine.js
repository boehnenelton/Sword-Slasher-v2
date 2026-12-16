/**
 * Library:         lib_bejson_Gaming_shadow_engine.js
 * Family:          Gaming
 * Module Purpose:  JavaScript Mirror - Shadow Engine 105 Feature Parity & Sub Screen State Manager
 * Architecture:    BEJSON 105 Shadow Engine Sub-Screen, Combat Loadout & Item Selection Specification
 * Version:         200106
 * Release_Version: 300
 * Date:            2026-12-12
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com · boehnenelton2024.pages.dev · github.com/boehnenelton
 * Format_Creator:  Elton Boehnen
 * RELATIONAL_ID:   fbb31187-7f51-4d63-85fe-320b9c179a56
 */

import { combatEngine } from './lib_bejson_Gaming_combat_engine.js';

export class ShadowEngineState {
  constructor() {
    this.rupees = 250;
    this.maxRupees = 999;
    this.bombs = 10;
    this.maxBombs = 10;
    this.arrows = 30;
    this.maxArrows = 30;
    this.smallKeys = 2;
    this.heartPieces = 3;
    this.activeYItemSlug = '';
    this.doActionName = 'LIFT · TALK · PULL · DASH';

    this.equippedSwordSlug = 'shadow_short_sword';
    this.equippedTunicSlug = 'shadow_tunic';
    this.equippedShieldSlug = 'shadow_shield';
    this.unlockedSwords = new Set(['shadow_short_sword']);
    this.unlockedTunics = new Set(['shadow_tunic']);
    this.unlockedShields = new Set(['shadow_shield']);

    this.yItems = [
      { id: 'shadow_boomerang', name: 'Shadow Boomerang', icon: '🪃', category: 'Y_ITEM', unlocked: false, description: 'Homing shadow boomerang.' },
      { id: 'shadow_crossbow', name: 'Shadow Crossbow', icon: '🎯', category: 'Y_ITEM', ammo: 30, maxAmmo: 30, unlocked: false, description: 'Heavy piercing shadow crossbow.' },
      { id: 'dark_bow', name: 'Dark Bow & Arrows', icon: '🏹', category: 'Y_ITEM', ammo: 30, maxAmmo: 30, unlocked: false, description: 'Shadow piercing bow & arrows.' }
    ];
    this.listeners = new Set();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    this.listeners.forEach(fn => fn());
  }

  syncDefaultsFromCombatEngine() {
    if (!combatEngine.isLoaded()) return;
    const defSword = combatEngine.getDefaultSwordSlug();
    const defTunic = combatEngine.getDefaultTunicSlug();
    const defShield = combatEngine.getDefaultShieldSlug();
    this.unlockedSwords.add(defSword);
    this.unlockedTunics.add(defTunic);
    this.unlockedShields.add(defShield);
    if (!combatEngine.getSwordSpec(this.equippedSwordSlug)) this.equippedSwordSlug = defSword;
    if (!combatEngine.getTunicSpec(this.equippedTunicSlug)) this.equippedTunicSlug = defTunic;
    if (!combatEngine.getShieldSpec(this.equippedShieldSlug)) this.equippedShieldSlug = defShield;
    this.notify();
  }

  isSwordUnlocked(slug) {
    return this.unlockedSwords.has(slug);
  }

  unlockSword(slug, autoEquip = true) {
    if (!combatEngine.getSwordSpec(slug)) return false;
    this.unlockedSwords.add(slug);
    if (autoEquip) this.equippedSwordSlug = slug;
    this.notify();
    return true;
  }

  equipSword(slug) {
    if (!this.unlockedSwords.has(slug)) return false;
    this.equippedSwordSlug = slug;
    this.notify();
    return true;
  }

  isTunicUnlocked(slug) {
    return this.unlockedTunics.has(slug);
  }

  unlockTunic(slug, autoEquip = true) {
    if (!combatEngine.getTunicSpec(slug)) return false;
    this.unlockedTunics.add(slug);
    if (autoEquip) this.equippedTunicSlug = slug;
    this.notify();
    return true;
  }

  equipTunic(slug) {
    if (!this.unlockedTunics.has(slug)) return false;
    this.equippedTunicSlug = slug;
    this.notify();
    return true;
  }

  isShieldUnlocked(slug) {
    return this.unlockedShields.has(slug);
  }

  unlockShield(slug, autoEquip = true) {
    if (!combatEngine.getShieldSpec(slug)) return false;
    this.unlockedShields.add(slug);
    if (autoEquip) this.equippedShieldSlug = slug;
    this.notify();
    return true;
  }

  equipShield(slug) {
    if (!this.unlockedShields.has(slug)) return false;
    this.equippedShieldSlug = slug;
    this.notify();
    return true;
  }

  unlockAllCombatGear() {
    combatEngine.getAllSwords().forEach(s => this.unlockedSwords.add(s.slug));
    combatEngine.getAllTunics().forEach(t => this.unlockedTunics.add(t.slug));
    combatEngine.getAllShields().forEach(sh => this.unlockedShields.add(sh.slug));
    this.notify();
  }

  resetEquipmentToDefaults() {
    const defSword = combatEngine.getDefaultSwordSlug();
    const defTunic = combatEngine.getDefaultTunicSlug();
    const defShield = combatEngine.getDefaultShieldSlug();
    this.unlockedSwords = new Set([defSword]);
    this.unlockedTunics = new Set([defTunic]);
    this.unlockedShields = new Set([defShield]);
    this.equippedSwordSlug = defSword;
    this.equippedTunicSlug = defTunic;
    this.equippedShieldSlug = defShield;
    this.notify();
  }

  isYItemUnlocked(slug) {
    const item = this.yItems.find(i => i.id === slug);
    return Boolean(item && item.unlocked);
  }

  unlockYItem(slug, autoEquip = true) {
    const item = this.yItems.find(i => i.id === slug);
    if (!item) return undefined;
    item.unlocked = true;
    if (typeof item.maxAmmo === 'number' && (item.ammo ?? 0) <= 0) {
      item.ammo = item.maxAmmo;
    }
    if (autoEquip || !this.activeYItemSlug) {
      this.activeYItemSlug = item.id;
    }
    this.notify();
    return item;
  }

  resetUnlockedYItems() {
    this.yItems.forEach(item => {
      item.unlocked = false;
      if (typeof item.maxAmmo === 'number') item.ammo = item.maxAmmo;
    });
    this.activeYItemSlug = '';
    this.resetEquipmentToDefaults();
  }

  setSelectedYItem(slug) {
    const item = this.yItems.find(i => i.id === slug && i.unlocked);
    if (item) {
      this.activeYItemSlug = item.id;
      this.notify();
    }
  }

  getActiveYItem() {
    if (!this.activeYItemSlug) return undefined;
    const item = this.yItems.find(i => i.id === this.activeYItemSlug);
    return item && item.unlocked ? item : undefined;
  }

  refillAll() {
    this.rupees = Math.max(this.rupees, 250);
    this.bombs = this.maxBombs;
    this.arrows = this.maxArrows;
    this.smallKeys = Math.max(this.smallKeys, 2);
    this.yItems.forEach(item => {
      item.unlocked = true;
      if (typeof item.maxAmmo === 'number') item.ammo = item.maxAmmo;
    });
    if (!this.activeYItemSlug && this.yItems.length > 0) {
      this.activeYItemSlug = this.yItems[0].id;
    }
    this.unlockAllCombatGear();
  }
}

export const shadowEngine = new ShadowEngineState();
export default shadowEngine;
