/**
 * Library:         lib_bejson_Gaming_shadow_engine.ts
 * Family:          Gaming
 * Module Purpose:  Shadow Engine 105 Feature Parity & Sub Screen State Manager
 * Architecture:    BEJSON 105 Shadow Engine Sub-Screen & Item Selection Specification
 * Version:         200105
 * Release_Version: 300
 * Date:            2026-10-25
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com · boehnenelton2024.pages.dev · github.com/boehnenelton
 * Format_Creator:  Elton Boehnen
 * RELATIONAL_ID:   fbb31187-7f51-4d63-85fe-320b9c179a56
 */

export interface ShadowItemState {
  id: string;
  name: string;
  icon: string;
  category: 'Y_ITEM' | 'EQUIPMENT' | 'DUNGEON_KEY' | 'PENDANT';
  ammo?: number;
  maxAmmo?: number;
  unlocked: boolean;
  description: string;
}

export class ShadowEngineState {
  public rupees: number = 250;
  public maxRupees: number = 999;
  public bombs: number = 10;
  public maxBombs: number = 10;
  public arrows: number = 30;
  public maxArrows: number = 30;
  public smallKeys: number = 2;
  public heartPieces: number = 3;
  public activeYItemSlug: string = 'shadow_boomerang';
  public doActionName: string = 'LIFT · TALK · PULL · DASH';

  public yItems: ShadowItemState[] = [
    { id: 'shadow_boomerang', name: 'Shadow Boomerang', icon: '🪃', category: 'Y_ITEM', unlocked: true, description: 'Homing boomerang that returns to Shadow Link and crushes props.' },
    { id: 'dark_bow', name: 'Dark Bow & Arrows', icon: '🏹', category: 'Y_ITEM', ammo: 30, maxAmmo: 30, unlocked: true, description: 'Fires shadow piercing arrows across distances.' },
    { id: 'shadow_crossbow', name: 'Shadow Crossbow', icon: '🎯', category: 'Y_ITEM', ammo: 30, maxAmmo: 30, unlocked: true, description: 'Heavy dark crossbow firing high-knockback piercing bolts.' }
  ];

  private listeners: Set<() => void> = new Set();

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  public notify() {
    this.listeners.forEach(fn => fn());
  }

  public setSelectedYItem(slug: string) {
    const item = this.yItems.find(i => i.id === slug && i.unlocked);
    if (item) {
      this.activeYItemSlug = item.id;
      this.notify();
    }
  }

  public getActiveYItem(): ShadowItemState | undefined {
    return this.yItems.find(i => i.id === this.activeYItemSlug);
  }

  public refillAll() {
    this.rupees = Math.max(this.rupees, 250);
    this.bombs = this.maxBombs;
    this.arrows = this.maxArrows;
    this.smallKeys = Math.max(this.smallKeys, 2);
    this.yItems.forEach(item => {
      item.unlocked = true;
      if (typeof item.maxAmmo === 'number') item.ammo = item.maxAmmo;
    });
    this.notify();
  }
}

export const shadowEngine = new ShadowEngineState();
