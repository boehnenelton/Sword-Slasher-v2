/**
 * Library:         SubScreenOverlay.tsx
 * Module Purpose:  2-Tab Spatial Equipment & Inventory Overlay (Tab 1: 4x3 Tools Matrix, Combat Gear & Hearts · Tab 2: Context Actions, Realm Rifts & Quest Log)
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com · boehnenelton2024.pages.dev · github.com/boehnenelton
 * Relational_ID:   bb62575c-3aad-4d9b-8b31-82c56d97bc9e
 * Release_Version: 300
 * Version:         200600
 */

import React, { useEffect, useState, useCallback, useRef, useId } from 'react';
import { shadowEngine } from '../lib/lib_bejson_Gaming_shadow_engine';
import { combatEngine } from '../lib/lib_bejson_Gaming_combat_engine';
import { bejsonEngine } from '../engine/bejsonEngine';
import { soundEngine } from '../engine/soundEngine';
import { EquipmentSpriteSvg } from './EquipmentSpriteSvg';
import { X, Key, Gem, Compass, Sword, Shield } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onExitToTitle?: () => void;
  onWarpToDebug?: () => void;
  isDebugMode?: boolean;
}

const TOTAL_TOOL_SLOTS = 12; // Fixed 4x3 spatial coordinate matrix (extra row of slots)
const GRID_COLS = 4;

/**
 * 4-Quadrant Quartered Heart Piece Assembler SVG
 * Fills clockwise TL -> TR -> BR -> BL in #DE2626 crimson.
 */
const HeartPieceAssemblerSvg: React.FC<{ pieces: number; size?: number }> = ({ pieces, size = 32 }) => {
  const clipId = useId();
  const filledCount = Math.max(0, Math.min(4, Math.floor(pieces)));
  const heartPath =
    'M 18 32 C 18 32 4 23 4 12.5 C 4 7.5 8 4 12.5 4 C 15.2 4 17.1 5.4 18 7.2 C 18.9 5.4 20.8 4 23.5 4 C 28 4 32 7.5 32 12.5 C 32 23 18 32 18 32 Z';

  return (
    <svg width={size} height={size} viewBox="0 0 36 36" className="shrink-0" aria-label={`${filledCount} of 4 heart pieces`}>
      <defs>
        <clipPath id={clipId}>
          <path d={heartPath} />
        </clipPath>
      </defs>

      {/* Dark recessed container base */}
      <path d={heartPath} fill="#121216" />

      {/* 4 Clockwise Quadrants clipped strictly inside heart silhouette */}
      <g clipPath={`url(#${clipId})`}>
        {/* Q1 Top-Left */}
        <rect x="0" y="0" width="18" height="17" fill={filledCount >= 1 ? '#DE2626' : '#18181b'} />
        {filledCount >= 1 && <rect x="6" y="6" width="4" height="3" rx="1" fill="#fca5a5" opacity="0.6" />}

        {/* Q2 Top-Right */}
        <rect x="18" y="0" width="18" height="17" fill={filledCount >= 2 ? '#DE2626' : '#18181b'} />

        {/* Q3 Bottom-Right */}
        <rect x="18" y="17" width="18" height="19" fill={filledCount >= 3 ? '#DE2626' : '#18181b'} />

        {/* Q4 Bottom-Left */}
        <rect x="0" y="17" width="18" height="19" fill={filledCount >= 4 ? '#DE2626' : '#18181b'} />

        {/* Quarter Seam Dividers */}
        <line x1="18" y1="3" x2="18" y2="33" stroke="#09090b" strokeWidth="1.4" />
        <line x1="3" y1="17" x2="33" y2="17" stroke="#09090b" strokeWidth="1.4" />
      </g>

      {/* Crisp Outer Rim */}
      <path
        d={heartPath}
        fill="none"
        stroke={filledCount > 0 ? '#ffffff' : '#52525b'}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
};

/**
 * Dimensional Rift Crest Silhouette Icon (OoT, WW, ALttP, TP)
 */
const RiftSealSilhouetteSvg: React.FC<{ dimensionIndex: number; active: boolean }> = ({
  dimensionIndex,
  active
}) => {
  const stroke = active ? '#f59e0b' : '#3f3f46';
  const fill = active ? '#DE2626' : 'none';
  const dash = active ? undefined : '2 1.5';

  return (
    <svg width={22} height={22} viewBox="0 0 24 24" className="shrink-0">
      {dimensionIndex === 1 && (
        <g>
          <polygon points="12,3 14,13 12,15 10,13" fill={fill} stroke={stroke} strokeWidth="1.4" strokeDasharray={dash} />
          <line x1="7" y1="13" x2="17" y2="13" stroke={stroke} strokeWidth="1.6" />
          <rect x="8" y="17" width="8" height="3.5" fill={active ? '#f59e0b' : 'none'} stroke={stroke} strokeWidth="1.2" strokeDasharray={dash} />
        </g>
      )}
      {dimensionIndex === 2 && (
        <g>
          <polygon points="12,3 17,10 12,14 7,10" fill={fill} stroke={stroke} strokeWidth="1.4" strokeDasharray={dash} />
          <path d="M4,18 Q8,15 12,18 T20,18" fill="none" stroke={stroke} strokeWidth="1.6" strokeDasharray={dash} />
        </g>
      )}
      {dimensionIndex === 3 && (
        <g>
          <polygon points="12,4 16,11 8,11" fill={fill} stroke={stroke} strokeWidth="1.3" strokeDasharray={dash} />
          <polygon points="8,12 12,19 4,19" fill={fill} stroke={stroke} strokeWidth="1.3" strokeDasharray={dash} />
          <polygon points="16,12 20,19 12,19" fill={fill} stroke={stroke} strokeWidth="1.3" strokeDasharray={dash} />
        </g>
      )}
      {dimensionIndex === 4 && (
        <g>
          <polygon points="12,2.5 19,12 12,21.5 5,12" fill={fill} stroke={stroke} strokeWidth="1.4" strokeDasharray={dash} />
          <line x1="12" y1="5" x2="12" y2="19" stroke={active ? '#ffffff' : '#52525b'} strokeWidth="1.2" />
        </g>
      )}
    </svg>
  );
};

export const SubScreenOverlay: React.FC<Props> = ({
  isOpen,
  onClose,
  onExitToTitle,
  onWarpToDebug,
  isDebugMode = false
}) => {
  const [activeTab, setActiveTab] = useState<'inventory' | 'context'>('inventory');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selectedGearSlot, setSelectedGearSlot] = useState<'SWORD' | 'TUNIC' | 'SHIELD' | null>(null);
  const [, setTick] = useState(0);
  const openedAtRef = useRef<number>(0);

  const safeClose = useCallback(() => {
    if (Date.now() - openedAtRef.current < 260) return;
    soundEngine.playChimeSFX();
    onClose();
  }, [onClose]);

  useEffect(() => {
    return shadowEngine.subscribe(() => setTick(t => t + 1));
  }, []);

  const items = shadowEngine.yItems;
  const gridSlots = Array.from({ length: TOTAL_TOOL_SLOTS }).map((_, idx) => {
    if (idx < items.length) {
      return { ...items[idx], isItem: true as const };
    }
    return {
      id: `vacant_${idx}`,
      name: 'Empty Socket',
      icon: '',
      isItem: false as const,
      unlocked: false,
      ammo: undefined as number | undefined,
      maxAmmo: undefined as number | undefined,
      description: 'Reserved active tool coordinate.'
    };
  });

  useEffect(() => {
    if (isOpen) {
      openedAtRef.current = Date.now();
      const equippedIdx = items.findIndex(i => i.id === shadowEngine.activeYItemSlug && i.unlocked);
      const firstUnlockedIdx = items.findIndex(i => i.unlocked);
      setActiveTab('inventory');
      setSelectedIndex(equippedIdx >= 0 ? equippedIdx : firstUnlockedIdx >= 0 ? firstUnlockedIdx : 0);
      setSelectedGearSlot(null);
    }
  }, [isOpen, items]);

  const handleSelectItem = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= items.length) return;
      setSelectedIndex(idx);
      if (items[idx].unlocked) {
        soundEngine.playChimeSFX();
        shadowEngine.setSelectedYItem(items[idx].id);
      } else {
        soundEngine.playTextBeepSFX();
      }
    },
    [items]
  );

  // Keyboard navigation: Q/E/Tab switches tabs; WASD/Arrows navigate tools on Inventory tab
  useEffect(() => {
    if (!isOpen) return;

    const moveFocus = (deltaRow: number, deltaCol: number) => {
      if (items.length === 0) return;
      const curRow = Math.floor(selectedIndex / GRID_COLS);
      const curCol = selectedIndex % GRID_COLS;
      let nextIdx = selectedIndex;

      if (deltaCol !== 0) {
        nextIdx = (selectedIndex + deltaCol + items.length) % items.length;
      } else if (deltaRow !== 0) {
        const candidate = (curRow + deltaRow) * GRID_COLS + curCol;
        if (candidate >= 0 && candidate < items.length) {
          nextIdx = candidate;
        } else {
          nextIdx = deltaRow > 0 ? Math.min(items.length - 1, selectedIndex) : Math.max(0, selectedIndex % GRID_COLS);
        }
      }
      handleSelectItem(nextIdx);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const k = e.key;
      if (k === 'q' || k === 'Q' || k === 'e' || k === 'E' || k === 'Tab' || k === 'PageUp' || k === 'PageDown') {
        e.preventDefault();
        soundEngine.playChimeSFX();
        setActiveTab(prev => (prev === 'inventory' ? 'context' : 'inventory'));
      } else if (activeTab === 'inventory' && (k === 'ArrowRight' || k === 'd' || k === 'D')) {
        e.preventDefault();
        moveFocus(0, 1);
      } else if (activeTab === 'inventory' && (k === 'ArrowLeft' || k === 'a' || k === 'A')) {
        e.preventDefault();
        moveFocus(0, -1);
      } else if (activeTab === 'inventory' && (k === 'ArrowDown' || k === 's' || k === 'S')) {
        e.preventDefault();
        moveFocus(1, 0);
      } else if (activeTab === 'inventory' && (k === 'ArrowUp' || k === 'w' || k === 'W')) {
        e.preventDefault();
        moveFocus(-1, 0);
      } else if (k === 'Enter' || k === ' ' || k === 'Escape') {
        e.preventDefault();
        safeClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, activeTab, selectedIndex, items.length, handleSelectItem, safeClose]);

  if (!isOpen) return null;

  const activeYItem = shadowEngine.getActiveYItem();
  const focusedSlot = gridSlots[selectedIndex] || gridSlots[0];
  const unlockedToolCount = items.filter(i => i.unlocked).length;

  const allSwords = combatEngine.getAllSwords();
  const allTunics = combatEngine.getAllTunics();
  const allShields = combatEngine.getAllShields();
  const equippedSword = combatEngine.getSwordSpec(shadowEngine.equippedSwordSlug);
  const equippedTunic = combatEngine.getTunicSpec(shadowEngine.equippedTunicSlug);
  const equippedShield = combatEngine.getShieldSpec(shadowEngine.equippedShieldSlug);

  const playerStat = combatEngine.getActorStats('player');
  const totalAtk = (playerStat?.baseAttack ?? 20) + (equippedSword?.attackBonus ?? 15);
  const totalDef = (playerStat?.baseDefense ?? 8) + (equippedTunic?.defenseBonus ?? 5);
  const blockPct = Math.round((equippedShield?.blockAbsorptionPct ?? 0.6) * 100);
  const hearts = combatEngine.hpToHeartBreakdown(bejsonEngine.playerHp, bejsonEngine.playerMaxHp);

  const dimensionWorlds = bejsonEngine.getOverworldMapList().filter(m => m.dimensionIndex > 0);
  const enabledRealmsCount = dimensionWorlds.filter(w => w.enabled).length;
  const trackedQuest = bejsonEngine.worldState.getTrackedQuestSummary(bejsonEngine.currentLevelSlug);
  const allQuests = bejsonEngine.worldState
    .getAllQuestsWithState()
    .filter(({ def }) => isDebugMode || bejsonEngine.currentLevelSlug === 'debug_chamber' || def.category !== 'DEBUG_TRIAL');

  return (
    <div
      onClick={safeClose}
      className="fixed inset-0 z-50 w-full h-[100dvh] bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-1 sm:p-2 font-mono text-white select-none overflow-hidden"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#060608] border-2 border-[#DE2626] rounded-lg max-w-3xl w-full max-h-[96dvh] shadow-[0_0_32px_rgba(222,38,38,0.5)] flex flex-col overflow-hidden"
      >
        {/* TOP HEADER: Tab Switcher + Live Resource Counters */}
        <div className="shrink-0 bg-black border-b border-zinc-800 px-2 py-1 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="px-1.5 py-0.5 bg-[#DE2626] text-white font-['Press_Start_2P'] text-[8px] uppercase rounded-sm shrink-0 hidden sm:inline-block">
              PACK
            </span>
            <div className="flex bg-zinc-950 rounded p-0.5 border border-zinc-800 gap-0.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playChimeSFX();
                  setActiveTab('inventory');
                }}
                className={`px-2 py-0.5 text-[8px] font-['Press_Start_2P'] uppercase rounded cursor-pointer transition-colors whitespace-nowrap ${
                  activeTab === 'inventory'
                    ? 'bg-[#DE2626] text-white font-bold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                INVENTORY
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playChimeSFX();
                  setActiveTab('context');
                }}
                className={`px-2 py-0.5 text-[8px] font-['Press_Start_2P'] uppercase rounded cursor-pointer transition-colors whitespace-nowrap ${
                  activeTab === 'context'
                    ? 'bg-[#DE2626] text-white font-bold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                CONTEXT
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 text-[11px] font-bold tabular-nums shrink-0">
            <span className="text-emerald-400 flex items-center gap-1" title="Rupees">
              <Gem className="w-3.5 h-3.5" />
              {shadowEngine.rupees}
            </span>
            <span className="text-zinc-200 flex items-center gap-1" title="Bombs">
              <span className="text-zinc-400 text-[9px]">BMB</span>
              {shadowEngine.bombs}
            </span>
            <span className="text-zinc-200 flex items-center gap-1" title="Arrows">
              <span className="text-zinc-400 text-[9px]">ARW</span>
              {shadowEngine.arrows}
            </span>
            <span className="text-amber-400 flex items-center gap-1" title="Small Keys">
              <Key className="w-3.5 h-3.5" />
              {shadowEngine.smallKeys}
            </span>
            <button
              type="button"
              onClick={safeClose}
              aria-label="Close equipment menu"
              className="p-1 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white rounded border border-zinc-700 cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* BODY CONTENT: Single-Screen Vertical Fit */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y p-1.5">
          {activeTab === 'inventory' ? (
            /* TAB 1: 4x3 ACTIVE TOOLS MATRIX + INSPECTOR + COMPACT COMBAT GEAR & HEARTS */
            <div className="grid grid-cols-1 md:grid-cols-12 gap-1.5 items-stretch">
              {/* LEFT COLUMN: [Y] ITEM MATRIX (4x3 with Extra Row Space) + INSPECTOR */}
              <div className="md:col-span-7 flex flex-col">
                <section className="bg-zinc-950 border border-emerald-500/80 rounded p-1.5 flex flex-col justify-between gap-1.5 flex-1">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="px-1 py-0.5 bg-emerald-500 text-black font-['Press_Start_2P'] text-[7px] font-bold rounded-sm leading-none">
                          Y
                        </span>
                        <h2 className="text-[9px] font-bold text-white uppercase tracking-wider leading-none">
                          ACTIVE TOOLS
                        </h2>
                      </div>
                      <span className="text-[8px] text-emerald-400 font-bold tabular-nums leading-none">
                        {unlockedToolCount}/{items.length} FOUND
                      </span>
                    </div>

                    {/* Fixed-Coordinate 4x3 Spatial Matrix (Extra Row of 4 Slots) */}
                    <div className="grid grid-cols-4 gap-1">
                      {gridSlots.map((slot, idx) => {
                        const isFocused = idx === selectedIndex && slot.isItem;
                        const isEquipped = Boolean(slot.isItem && slot.unlocked && slot.id === activeYItem?.id);
                        const isUnlocked = Boolean(slot.isItem && slot.unlocked);

                        return (
                          <button
                            key={slot.id}
                            type="button"
                            disabled={!slot.isItem}
                            onClick={() => slot.isItem && handleSelectItem(idx)}
                            className={`relative h-10 sm:h-11 rounded border flex flex-col items-center justify-center transition-colors ${
                              slot.isItem
                                ? isUnlocked
                                  ? isEquipped
                                    ? 'bg-emerald-950/50 border-emerald-400 cursor-pointer'
                                    : 'bg-black border-zinc-700 hover:border-emerald-400 cursor-pointer'
                                  : isFocused
                                  ? 'bg-zinc-900/90 border-zinc-500 cursor-pointer'
                                  : 'bg-black/70 border-zinc-800 cursor-pointer'
                                : 'bg-black/35 border-zinc-900 cursor-default'
                            }`}
                          >
                            {isFocused && (
                              <>
                                <span className="absolute top-0.5 left-0.5 w-1.5 h-1.5 border-t-2 border-l-2 border-white pointer-events-none" />
                                <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 border-t-2 border-r-2 border-white pointer-events-none" />
                                <span className="absolute bottom-0.5 left-0.5 w-1.5 h-1.5 border-b-2 border-l-2 border-white pointer-events-none" />
                                <span className="absolute bottom-0.5 right-0.5 w-1.5 h-1.5 border-b-2 border-r-2 border-white pointer-events-none" />
                              </>
                            )}

                            {slot.isItem ? (
                              isUnlocked ? (
                                <>
                                  <span className="text-lg leading-none">{slot.icon}</span>
                                  {isEquipped && (
                                    <span className="absolute top-0.5 left-0.5 px-1 bg-emerald-500 text-black text-[6.5px] font-extrabold uppercase leading-tight rounded-[2px]">
                                      EQP
                                    </span>
                                  )}
                                  {slot.ammo !== undefined && (
                                    <span className="absolute bottom-0.5 right-1 text-[7.5px] font-bold text-emerald-300 tabular-nums leading-none">
                                      {slot.ammo}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="text-[11px] font-bold text-zinc-700 select-none">?</span>
                              )
                            ) : (
                              <span className="text-[9px] text-zinc-800 select-none">·</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Live Item Inspector */}
                  <div className="bg-black border border-emerald-900/70 rounded px-1.5 py-1 flex items-center gap-1.5 min-h-[38px]">
                    <div className="w-7 h-7 bg-zinc-950 border border-emerald-500/50 rounded flex items-center justify-center shrink-0">
                      {focusedSlot.isItem && focusedSlot.unlocked ? (
                        <span className="text-base leading-none">{focusedSlot.icon}</span>
                      ) : (
                        <span className="text-[10px] font-bold text-zinc-700">?</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[9px] font-bold text-white uppercase truncate leading-tight">
                          {focusedSlot.isItem && focusedSlot.unlocked ? focusedSlot.name : 'UNDISCOVERED TOOL'}
                        </span>
                        {focusedSlot.isItem && focusedSlot.unlocked && (
                          <span className="text-[7.5px] font-bold text-emerald-400 uppercase shrink-0 tabular-nums leading-tight">
                            {focusedSlot.ammo !== undefined
                              ? `AMMO ${focusedSlot.ammo}/${focusedSlot.maxAmmo}`
                              : focusedSlot.id === activeYItem?.id
                              ? 'SET ON [Y]'
                              : 'READY'}
                          </span>
                        )}
                      </div>
                      <p className="text-[8px] text-zinc-400 leading-tight line-clamp-2 mt-0.5">
                        {focusedSlot.isItem && focusedSlot.unlocked
                          ? focusedSlot.description
                          : 'An empty slot awaits a Shadow Arsenal relic.'}
                      </p>
                    </div>
                  </div>
                </section>
              </div>

              {/* RIGHT COLUMN: COMPACT SINGLE-ROW COMBAT GEAR TRIAD & QUARTERED HEART PIECE ASSEMBLER */}
              <div className="md:col-span-5 flex flex-col">
                <section className="bg-zinc-950 border border-zinc-700 rounded p-1.5 flex flex-col justify-between gap-1.5 flex-1">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <Sword className="w-2.5 h-2.5 text-[#DE2626]" />
                        <h2 className="text-[9px] font-bold text-white uppercase tracking-wider leading-none">
                          COMBAT GEAR
                        </h2>
                      </div>
                      <div className="flex items-center gap-1.5 text-[8.5px] font-bold tabular-nums leading-none">
                        <span className="text-red-400">ATK {totalAtk}</span>
                        <span className="text-emerald-400">DEF {totalDef}</span>
                        <span className="text-sky-400 flex items-center gap-0.5">
                          <Shield className="w-2.5 h-2.5" />
                          {blockPct}%
                        </span>
                      </div>
                    </div>

                    {/* Single-Row 3-Slot Gear Strip (Zero Excess Padding) */}
                    <div className="grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playChimeSFX();
                          setSelectedGearSlot(prev => (prev === 'SWORD' ? null : 'SWORD'));
                        }}
                        className={`relative h-12 rounded border flex flex-col items-center justify-center cursor-pointer transition-colors ${
                          selectedGearSlot === 'SWORD'
                            ? 'bg-[#DE2626]/20 border-[#DE2626] ring-1 ring-white'
                            : 'bg-black border-zinc-800 hover:border-zinc-500'
                        }`}
                        title={`${equippedSword?.displayName ?? 'Short Sword'} (LV.${equippedSword?.sortOrder ?? 1})`}
                      >
                        <span className="absolute top-0.5 right-0.5 px-1 bg-[#DE2626] text-white text-[6.5px] font-extrabold uppercase rounded-[2px] leading-tight tabular-nums">
                          LV.{equippedSword?.sortOrder ?? 1}
                        </span>
                        <EquipmentSpriteSvg category="SWORD" tierOrder={equippedSword?.sortOrder ?? 1} size={24} />
                        <span className="text-[6.5px] font-bold text-zinc-400 uppercase leading-none mt-0.5">SWORD</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playChimeSFX();
                          setSelectedGearSlot(prev => (prev === 'TUNIC' ? null : 'TUNIC'));
                        }}
                        className={`relative h-12 rounded border flex flex-col items-center justify-center cursor-pointer transition-colors ${
                          selectedGearSlot === 'TUNIC'
                            ? 'bg-emerald-950/50 border-emerald-500 ring-1 ring-white'
                            : 'bg-black border-zinc-800 hover:border-zinc-500'
                        }`}
                        title={`${equippedTunic?.displayName ?? 'Shadow Tunic'} (LV.${equippedTunic?.sortOrder ?? 1})`}
                      >
                        <span className="absolute top-0.5 right-0.5 px-1 bg-emerald-600 text-white text-[6.5px] font-extrabold uppercase rounded-[2px] leading-tight tabular-nums">
                          LV.{equippedTunic?.sortOrder ?? 1}
                        </span>
                        <EquipmentSpriteSvg category="TUNIC" tierOrder={equippedTunic?.sortOrder ?? 1} size={24} />
                        <span className="text-[6.5px] font-bold text-zinc-400 uppercase leading-none mt-0.5">ARMOR</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playChimeSFX();
                          setSelectedGearSlot(prev => (prev === 'SHIELD' ? null : 'SHIELD'));
                        }}
                        className={`relative h-12 rounded border flex flex-col items-center justify-center cursor-pointer transition-colors ${
                          selectedGearSlot === 'SHIELD'
                            ? 'bg-sky-950/50 border-sky-500 ring-1 ring-white'
                            : 'bg-black border-zinc-800 hover:border-zinc-500'
                        }`}
                        title={`${equippedShield?.displayName ?? 'Shadow Shield'} (LV.${equippedShield?.sortOrder ?? 1})`}
                      >
                        <span className="absolute top-0.5 right-0.5 px-1 bg-sky-600 text-white text-[6.5px] font-extrabold uppercase rounded-[2px] leading-tight tabular-nums">
                          LV.{equippedShield?.sortOrder ?? 1}
                        </span>
                        <EquipmentSpriteSvg category="SHIELD" tierOrder={equippedShield?.sortOrder ?? 1} size={24} />
                        <span className="text-[6.5px] font-bold text-zinc-400 uppercase leading-none mt-0.5">SHIELD</span>
                      </button>
                    </div>

                    {/* Selected Gear Info & Tier Switcher (only shown when Sword, Armor, or Shield is tapped) */}
                    {selectedGearSlot && (() => {
                      const isSword = selectedGearSlot === 'SWORD';
                      const isTunic = selectedGearSlot === 'TUNIC';
                      const spec = isSword ? equippedSword : isTunic ? equippedTunic : equippedShield;
                      const allSpecs = isSword ? allSwords : isTunic ? allTunics : allShields;
                      const unlockedSpecs = allSpecs.filter(item =>
                        isSword
                          ? shadowEngine.isSwordUnlocked(item.slug)
                          : isTunic
                          ? shadowEngine.isTunicUnlocked(item.slug)
                          : shadowEngine.isShieldUnlocked(item.slug)
                      );
                      const equipBySlug = (slug: string) => {
                        const ok = isSword
                          ? shadowEngine.equipSword(slug)
                          : isTunic
                          ? shadowEngine.equipTunic(slug)
                          : shadowEngine.equipShield(slug);
                        if (ok) soundEngine.playChimeSFX();
                      };

                      const statSummary = isSword && equippedSword
                        ? `+${equippedSword.attackBonus} ATK · ${equippedSword.swingCadenceMs}ms · ${equippedSword.reachPx}px`
                        : isTunic && equippedTunic
                        ? `+${equippedTunic.defenseBonus} DEF · ${equippedTunic.tier}`
                        : equippedShield
                        ? `${Math.round(equippedShield.blockAbsorptionPct * 100)}% BLK · ${Math.round(equippedShield.knockbackResistPct * 100)}% KB`
                        : '';

                      return (
                        <div className="bg-black border border-zinc-700 rounded px-1.5 py-1 space-y-1">
                          <div className="flex items-start justify-between gap-1.5">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1">
                                <span className="text-[9px] font-bold text-white uppercase truncate leading-tight">
                                  {spec?.displayName}
                                </span>
                                <span className="text-[7.5px] font-bold text-amber-400 tabular-nums leading-tight">
                                  {statSummary}
                                </span>
                              </div>
                              <p className="text-[7.5px] text-zinc-400 leading-tight mt-0.5">
                                {spec?.description}
                              </p>
                            </div>
                            <button
                              type="button"
                              aria-label="Close gear info"
                              onClick={() => setSelectedGearSlot(null)}
                              className="text-zinc-500 hover:text-white cursor-pointer shrink-0"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>

                          {unlockedSpecs.length > 1 && (
                            <div className="flex flex-wrap items-center gap-1 pt-0.5 border-t border-zinc-800/80">
                              {unlockedSpecs.map(item => {
                                const isActive = item.slug === spec?.slug;
                                return (
                                  <button
                                    key={item.slug}
                                    type="button"
                                    onClick={() => equipBySlug(item.slug)}
                                    className={`px-1.5 py-0.5 rounded text-[7.5px] font-bold uppercase border cursor-pointer transition-colors leading-none ${
                                      isActive
                                        ? 'bg-[#DE2626] border-[#DE2626] text-white'
                                        : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-zinc-400'
                                    }`}
                                  >
                                    LV.{item.sortOrder}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Quartered Heart Piece Assembler & Life Summary (Zero Excess Padding) */}
                  <div className="bg-black border border-[#DE2626]/60 rounded px-1.5 py-1 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <HeartPieceAssemblerSvg pieces={shadowEngine.heartPieces} size={26} />
                      <div className="min-w-0">
                        <div className="text-[7.5px] font-bold text-zinc-400 uppercase leading-none">HEART PIECES</div>
                        <div className="text-[10px] font-bold text-white tabular-nums leading-tight mt-0.5">
                          {shadowEngine.heartPieces}/4 VESSEL
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-[7.5px] font-bold text-zinc-400 uppercase leading-none">VITALITY</div>
                      <div className="text-[10px] font-bold text-[#DE2626] leading-tight mt-0.5">
                        {hearts.exactHearts.toFixed(2).replace(/\.00$/, '')}/{hearts.totalHearts} ♥
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          ) : (
            /* TAB 2: CONTEXT ACTIONS + SACRED REALM RIFTS + PROPHECY QUEST LOG */
            <div className="flex flex-col gap-1.5">
              {/* [A] CONTEXT "DO" ACTIONS & COMBAT ARTS (Crimson #DE2626 Framed) */}
              <section className="bg-zinc-950 border border-[#DE2626] rounded p-1.5 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="px-1 py-0.5 bg-[#DE2626] text-white font-['Press_Start_2P'] text-[7px] font-bold rounded-sm leading-none">
                      A
                    </span>
                    <h2 className="text-[9px] font-bold text-white uppercase tracking-wider leading-none">
                      CONTEXT ACTIONS &amp; COMBAT ARTS
                    </h2>
                  </div>
                  <span className="text-[8.5px] font-bold text-red-400 uppercase truncate max-w-[160px] leading-none">
                    {shadowEngine.doActionName}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 text-[8.5px]">
                  <div className="bg-black border border-zinc-800 rounded px-1.5 py-1">
                    <div className="font-bold text-[#DE2626] leading-tight">[A / E] ACT</div>
                    <div className="text-zinc-200 font-bold truncate leading-tight">OPEN · READ · PULL</div>
                  </div>
                  <div className="bg-black border border-zinc-800 rounded px-1.5 py-1">
                    <div className="font-bold text-white leading-tight">[B / J] SLASH</div>
                    <div className="text-zinc-300 font-bold truncate leading-tight">
                      {equippedSword?.swingCadenceMs ?? 260}ms · {equippedSword?.reachPx ?? 22}px
                    </div>
                  </div>
                  <div className="bg-black border border-zinc-800 rounded px-1.5 py-1">
                    <div className="font-bold text-amber-400 leading-tight">[HOLD B] SPIN</div>
                    <div className="text-zinc-300 font-bold truncate leading-tight">1.8× WHIRL BLADE</div>
                  </div>
                  <div className="bg-black border border-zinc-800 rounded px-1.5 py-1">
                    <div className="font-bold text-sky-400 leading-tight">[SHIFT / L] GUARD</div>
                    <div className="text-zinc-300 font-bold truncate leading-tight">{blockPct}% SHIELD WARD</div>
                  </div>
                </div>
              </section>

              {/* REALM RIFTS + FULL QUEST LOG */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-1.5 items-stretch">
                {/* SACRED REALM RIFTS (Amber Telemetry Frame) */}
                <section className="md:col-span-5 bg-zinc-950 border border-amber-500/75 rounded p-1.5 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[9px] font-bold text-amber-400 uppercase tracking-wider leading-none">
                      SACRED REALM RIFTS
                    </h2>
                    <span className="text-[8px] font-bold text-zinc-300 tabular-nums leading-none">
                      {enabledRealmsCount}/{dimensionWorlds.length} OPEN
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1 flex-1">
                    {dimensionWorlds.map(dim => (
                      <div
                        key={dim.slug}
                        title={dim.title}
                        className={`rounded border flex flex-col items-center justify-center p-1 gap-0.5 ${
                          dim.enabled
                            ? 'bg-amber-950/25 border-amber-500/70'
                            : 'bg-black/60 border-zinc-800'
                        }`}
                      >
                        <RiftSealSilhouetteSvg dimensionIndex={dim.dimensionIndex} active={dim.enabled} />
                        <span className={`text-[7.5px] font-bold uppercase leading-none ${dim.enabled ? 'text-amber-300' : 'text-zinc-600'}`}>
                          {dim.shortLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                {/* QUEST LOG */}
                <section className="md:col-span-7 bg-zinc-950 border border-zinc-700 rounded p-1.5 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[9px] font-bold text-white uppercase tracking-wider leading-none">
                      QUESTS &amp; PROPHECY LOG
                    </h2>
                    <span className="text-[8px] text-amber-400 font-bold uppercase truncate max-w-[150px] leading-none">
                      {trackedQuest ? trackedQuest.title : 'ACTIVE'}
                    </span>
                  </div>

                  <div className="space-y-1 max-h-28 overflow-y-auto pr-0.5">
                    {allQuests.length > 0 ? (
                      allQuests.map(({ def, state }) => {
                        const stage = def.stages[Math.min(state.currentStageIndex, Math.max(0, def.stages.length - 1))];
                        return (
                          <div key={def.slug} className="bg-black border border-zinc-800 rounded px-1.5 py-1 flex items-center justify-between gap-2 text-[8.5px]">
                            <div className="min-w-0">
                              <div className="font-bold text-white truncate leading-tight">{def.title}</div>
                              <div className="text-zinc-400 truncate leading-tight mt-0.5">
                                {state.status === 'COMPLETED' ? 'Completed' : stage?.objective_text || def.summary}
                              </div>
                            </div>
                            <span
                              className={`px-1 py-0.5 rounded text-[6.5px] font-bold uppercase shrink-0 leading-none ${
                                state.status === 'COMPLETED'
                                  ? 'bg-emerald-700 text-white'
                                  : state.status === 'ACTIVE'
                                  ? 'bg-[#DE2626] text-white'
                                  : 'bg-zinc-800 text-zinc-400'
                              }`}
                            >
                              {state.status}
                            </span>
                          </div>
                        );
                      })
                    ) : (
                      <div className="bg-black border border-zinc-800 rounded px-1.5 py-1 text-[8.5px] text-zinc-400">
                        Await Ganon’s decree inside the Chamber of Rifts.
                      </div>
                    )}
                  </div>
                </section>
              </div>
            </div>
          )}
        </div>

        {/* SINGLE-ROW FOOTER CONTROLS & SYSTEM ACTIONS */}
        <div className="shrink-0 bg-black border-t border-zinc-800 px-2 py-1 flex items-center justify-between gap-1.5 text-[8.5px] text-zinc-400">
          <span className="truncate hidden sm:inline">
            [Q/E] TAB · [WASD] SELECT · [ESC] RESUME
          </span>
          <div className="flex items-center gap-1 ml-auto shrink-0">
            {isDebugMode && (
              <button
                type="button"
                onClick={() => {
                  shadowEngine.unlockAllCombatGear();
                  soundEngine.playChimeSFX();
                }}
                className="px-2 py-0.5 bg-zinc-900 hover:bg-zinc-800 text-emerald-400 border border-emerald-700/70 text-[8.5px] font-bold uppercase rounded cursor-pointer whitespace-nowrap"
              >
                UNLOCK GEAR
              </button>
            )}
            {onWarpToDebug && isDebugMode && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playChimeSFX();
                  onWarpToDebug();
                }}
                className="px-2 py-0.5 bg-zinc-950 hover:bg-zinc-800 text-amber-400 border border-amber-600/60 text-[8.5px] font-bold uppercase rounded cursor-pointer flex items-center gap-1 whitespace-nowrap"
              >
                <Compass className="w-2.5 h-2.5" /> DEBUG AREA
              </button>
            )}
            {onExitToTitle && (
              <button
                type="button"
                onClick={onExitToTitle}
                className="px-2 py-0.5 bg-zinc-950 hover:bg-zinc-800 text-white border border-[#DE2626] text-[8.5px] font-bold uppercase rounded cursor-pointer whitespace-nowrap"
              >
                EXIT
              </button>
            )}
            <button
              type="button"
              onClick={safeClose}
              className="px-2.5 py-0.5 bg-[#DE2626] hover:bg-red-700 text-white text-[8.5px] font-bold uppercase rounded cursor-pointer whitespace-nowrap"
            >
              RESUME
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
