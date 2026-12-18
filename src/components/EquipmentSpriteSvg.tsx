/**
 * Library:         EquipmentSpriteSvg.tsx
 * Module Purpose:  Crisp Escalating SVG Gear Sprites (4 Swords, 4 Armors, 4 Shields)
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com
 * Release_Version: 300
 */

import React from 'react';

interface EquipmentSpriteSvgProps {
  category: 'SWORD' | 'TUNIC' | 'SHIELD';
  tierOrder: number;
  locked?: boolean;
  size?: number;
}

export const EquipmentSpriteSvg: React.FC<EquipmentSpriteSvgProps> = ({
  category,
  tierOrder,
  locked = false,
  size = 24
}) => {
  const tier = Math.max(1, Math.min(4, Math.round(tierOrder || 1)));
  const opacity = locked ? 0.42 : 1;

  if (category === 'SWORD') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" style={{ opacity }} className="shrink-0">
        {tier === 1 && (
          <g>
            {/* T1: Modest Short Sword */}
            <polygon points="16,4 19,5 18,8 10,16 8,14" fill="#d4d4d8" stroke="#18181b" strokeWidth="1" />
            <line x1="16" y1="6" x2="10" y2="14" stroke="#71717a" strokeWidth="0.9" />
            <rect x="6" y="13.5" width="5.5" height="2" transform="rotate(-45 8.5 14.5)" fill="#52525b" stroke="#ffffff" strokeWidth="0.5" />
            <line x1="7.5" y1="16.5" x2="4.5" y2="19.5" stroke="#78350f" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="4.2" cy="19.8" r="1.3" fill="#a1a1aa" />
          </g>
        )}
        {tier === 2 && (
          <g>
            {/* T2: Shadow Broadsword (Indigo Edge) */}
            <polygon points="19.5,2.5 21,4 19,7.5 10.5,16 8,13.5 16.5,5" fill="#e4e4e7" stroke="#09090b" strokeWidth="1" />
            <polygon points="18.5,4.2 19.6,5.3 10.2,14.8 9.2,13.8" fill="#6366f1" />
            <path d="M5.5,11.5 L8.5,14.5 L12.5,18.5 L10.8,19 L8,16 L5,13.2 Z" fill="#18181b" stroke="#818cf8" strokeWidth="0.8" />
            <line x1="7.5" y1="16.5" x2="4" y2="20" stroke="#312e81" strokeWidth="2.4" strokeLinecap="round" />
            <polygon points="3,21 5,19 5.8,20.2 3.8,21.8" fill="#818cf8" />
          </g>
        )}
        {tier === 3 && (
          <g>
            {/* T3: Obsidian Greatsword (Ember Fuller) */}
            <polygon points="21,2 22,5 12,15.5 8.5,12 18.5,2.5" fill="#27272a" stroke="#f97316" strokeWidth="1.1" />
            <line x1="19.5" y1="4" x2="10.5" y2="13.5" stroke="#fb923c" strokeWidth="1.4" />
            <polygon points="5,10 8.5,13.5 10.5,15.5 14,19 11.5,19.5 8.5,16.5 5.5,13.5" fill="#09090b" stroke="#fdba74" strokeWidth="0.8" />
            <circle cx="9.2" cy="14.8" r="1.4" fill="#f97316" />
            <line x1="7.5" y1="16.5" x2="3.5" y2="20.5" stroke="#18181b" strokeWidth="2.8" strokeLinecap="round" />
            <polygon points="2.2,21.8 4.4,19.2 5,20.8 3.2,22" fill="#f97316" />
          </g>
        )}
        {tier === 4 && (
          <g>
            {/* T4: Red Jagged Ganon Doom Blade */}
            <polygon
              points="21.5,1.5 22.5,4 19.5,5.2 20.5,7 17,8 18,9.8 14.5,10.8 15.5,12.5 11.5,15.5 8.5,12.5 11,9 12.8,9.5 13.8,6.2 15.6,6.8 16.6,3.5 18.5,4.2"
              fill="#DE2626"
              stroke="#ffffff"
              strokeWidth="0.7"
            />
            <polygon points="20.5,3 11,13 9.8,11.8 19.2,2.8" fill="#18181b" />
            <line x1="19.5" y1="4" x2="10.8" y2="12.7" stroke="#fca5a5" strokeWidth="0.9" />
            {/* Horned Demon Guard */}
            <path d="M4,9.5 L8.5,12.5 L11.5,15.5 L14.5,20 L11.2,18.2 L9,16 L5.8,12.8 Z" fill="#09090b" stroke="#DE2626" strokeWidth="1" />
            <circle cx="9.6" cy="14.4" r="1.5" fill="#DE2626" stroke="#ffffff" strokeWidth="0.5" />
            <line x1="8" y1="16" x2="3.5" y2="20.5" stroke="#450a0a" strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="3" cy="21" r="1.7" fill="#DE2626" stroke="#ffffff" strokeWidth="0.6" />
          </g>
        )}
      </svg>
    );
  }

  if (category === 'TUNIC') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" style={{ opacity }} className="shrink-0">
        {tier === 1 && (
          <g>
            {/* T1: Light Shadow Tunic */}
            <path d="M7,4 L10,3 L12,5 L14,3 L17,4 L20,8 L17.5,10 L16.5,8.5 L16.5,20 L7.5,20 L7.5,8.5 L6.5,10 L4,8 Z" fill="#18181b" stroke="#71717a" strokeWidth="1" />
            <rect x="7.5" y="13" width="9" height="2" fill="#3f3f46" />
            <rect x="10.5" y="12.6" width="3" height="2.8" fill="#a1a1aa" />
          </g>
        )}
        {tier === 2 && (
          <g>
            {/* T2: Cobalt Chainmail Tunic */}
            <path d="M6.5,4 L10,3 L12,5.2 L14,3 L17.5,4 L21,8 L18,10.5 L17,9 L17,20.5 L7,20.5 L7,9 L6,10.5 L3,8 Z" fill="#1d4ed8" stroke="#93c5fd" strokeWidth="1" />
            <line x1="8.5" y1="8" x2="15.5" y2="8" stroke="#60a5fa" strokeWidth="0.8" strokeDasharray="1.5 1.5" />
            <line x1="8.5" y1="10.5" x2="15.5" y2="10.5" stroke="#60a5fa" strokeWidth="0.8" strokeDasharray="1.5 1.5" />
            <rect x="5" y="4.5" width="3.5" height="3" rx="1" fill="#475569" stroke="#e2e8f0" strokeWidth="0.7" />
            <rect x="15.5" y="4.5" width="3.5" height="3" rx="1" fill="#475569" stroke="#e2e8f0" strokeWidth="0.7" />
            <rect x="7" y="13.5" width="10" height="2.2" fill="#0f172a" />
            <polygon points="12,12.5 13.8,14.6 12,16.7 10.2,14.6" fill="#e2e8f0" />
          </g>
        )}
        {tier === 3 && (
          <g>
            {/* T3: Crimson Blood Plate Mail */}
            <path d="M6,4 L10,2.8 L12,5.5 L14,2.8 L18,4 L21.5,8 L18.5,11 L17,9.5 L17.5,21 L6.5,21 L7,9.5 L5.5,11 L2.5,8 Z" fill="#991b1b" stroke="#DE2626" strokeWidth="1.1" />
            <polygon points="4,4 8.5,4.8 7.5,8.5 3,7.5" fill="#18181b" stroke="#f87171" strokeWidth="0.8" />
            <polygon points="20,4 15.5,4.8 16.5,8.5 21,7.5" fill="#18181b" stroke="#f87171" strokeWidth="0.8" />
            <polygon points="9,6.5 15,6.5 14,12 12,13.5 10,12" fill="#27272a" stroke="#fca5a5" strokeWidth="0.7" />
            <rect x="6.5" y="14" width="11" height="2.4" fill="#09090b" />
            <rect x="10" y="13.5" width="4" height="3.2" fill="#DE2626" stroke="#ffffff" strokeWidth="0.5" />
          </g>
        )}
        {tier === 4 && (
          <g>
            {/* T4: Void Sovereign Spiked Armor */}
            <path d="M5.5,4.5 L9.5,2.5 L12,5.5 L14.5,2.5 L18.5,4.5 L21.5,7.5 L18.5,11 L17.5,10 L18.5,21.5 L14,20.5 L12,22 L10,20.5 L5.5,21.5 L6.5,10 L5.5,11 L2.5,7.5 Z" fill="#2e1065" stroke="#a78bfa" strokeWidth="1" />
            {/* Spiked Demon Pauldrons */}
            <polygon points="1.5,6.5 4.5,3 9,5.2 7.5,9 3,9" fill="#09090b" stroke="#DE2626" strokeWidth="0.9" />
            <polygon points="22.5,6.5 19.5,3 15,5.2 16.5,9 21,9" fill="#09090b" stroke="#DE2626" strokeWidth="0.9" />
            {/* Ribbed Plate & Malice Core */}
            <polygon points="8.5,6.2 15.5,6.2 14.2,13 12,14.5 9.8,13" fill="#09090b" stroke="#DE2626" strokeWidth="0.8" />
            <polygon points="12,7.5 13.6,10 12,12.2 10.4,10" fill="#DE2626" stroke="#ffffff" strokeWidth="0.5" />
            <rect x="6.2" y="14.5" width="11.6" height="2.4" fill="#09090b" stroke="#DE2626" strokeWidth="0.6" />
          </g>
        )}
      </svg>
    );
  }

  // SHIELD
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ opacity }} className="shrink-0">
      {tier === 1 && (
        <g>
          {/* T1: Dark Iron Buckler */}
          <circle cx="12" cy="12" r="8" fill="#18181b" stroke="#71717a" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="5" fill="#27272a" stroke="#52525b" strokeWidth="0.8" />
          <circle cx="12" cy="12" r="2.2" fill="#a1a1aa" stroke="#ffffff" strokeWidth="0.5" />
        </g>
      )}
      {tier === 2 && (
        <g>
          {/* T2: Royal Cobalt Kite Shield */}
          <path d="M5,4 L19,4 L19,13 C19,17.5 12,21 12,21 C12,21 5,17.5 5,13 Z" fill="#1d4ed8" stroke="#e2e8f0" strokeWidth="1.4" />
          <path d="M7.5,6.5 L16.5,6.5 L16.5,12.5 C16.5,15.5 12,18 12,18 C12,18 7.5,15.5 7.5,12.5 Z" fill="#1e3a8a" />
          <polygon points="12,7.8 14.5,11.5 12,15.5 9.5,11.5" fill="#ffffff" />
        </g>
      )}
      {tier === 3 && (
        <g>
          {/* T3: Spiked Obsidian Tower Shield */}
          <polygon points="4,6 6,3.5 12,5 18,3.5 20,6 19,14.5 12,21.5 5,14.5" fill="#09090b" stroke="#a855f7" strokeWidth="1.4" />
          <polygon points="3,10 5,8.5 5,12" fill="#d4d4d8" />
          <polygon points="21,10 19,8.5 19,12" fill="#d4d4d8" />
          <polygon points="12,7 16,11.5 12,17.5 8,11.5" fill="#7e22ce" stroke="#e9d5ff" strokeWidth="0.7" />
          <polygon points="12,9.5 13.8,12 12,15 10.2,12" fill="#ffffff" />
        </g>
      )}
      {tier === 4 && (
        <g>
          {/* T4: Horned Crimson Sovereign Aegis */}
          <polygon points="3.5,2.5 7.5,5 12,3.5 16.5,5 20.5,2.5 21,9 19,15.5 12,22 5,15.5 3,9" fill="#09090b" stroke="#DE2626" strokeWidth="1.5" />
          <polygon points="1.8,9.5 4.2,7.5 4.5,12.5" fill="#DE2626" />
          <polygon points="22.2,9.5 19.8,7.5 19.5,12.5" fill="#DE2626" />
          <polygon points="12,6 17,10.5 12,18.5 7,10.5" fill="#7f1d1d" stroke="#fca5a5" strokeWidth="0.8" />
          <polygon points="12,8.5 14.5,11.5 12,15.5 9.5,11.5" fill="#DE2626" stroke="#ffffff" strokeWidth="0.6" />
        </g>
      )}
    </svg>
  );
};
