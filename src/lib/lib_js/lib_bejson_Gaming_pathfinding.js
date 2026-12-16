/**
 * Library:         lib_bejson_Gaming_pathfinding.js
 * Family:          Gaming
 * Module Purpose:  JavaScript Mirror - A* Grid Pathfinding Engine for Cutscene Actor Choreography & World Navigation
 * Architecture:    BEJSON 105 Decoupled Grid Navigation (4/8-way corner-safe A*, bounded node budget, waypoint smoothing)
 * Version:         1.0.0
 * Release_Version: 300
 * Date:            2026-12-12
 * Author:          Elton Boehnen · boehnenelton2024@gmail.com · boehnenelton2024.pages.dev · github.com/boehnenelton
 * Format_Creator:  Elton Boehnen
 * RELATIONAL_ID:   7b41c92a-3f55-4b78-9d21-105a00000101
 */

import { E_GAMING_PATHFIND_UNREACHABLE } from './lib_bejson_Gaming_bejson_errors.js';

export class GridPathfinder {
  static findPath(startCol, startRow, goalCol, goalRow, isTileWalkable, options = {}) {
    const allowDiagonal = options.allowDiagonal ?? false;
    const maxIterations = options.maxIterations ?? 1200;
    const tileSizePx = options.tileSizePx ?? 16;
    const simplifyCollinear = options.simplifyCollinear ?? true;
    const fallbackNearest = options.fallbackNearestWalkable ?? true;

    const sCol = Math.floor(startCol);
    const sRow = Math.floor(startRow);
    let gCol = Math.floor(goalCol);
    let gRow = Math.floor(goalRow);

    if (sCol === gCol && sRow === gRow) {
      const sameTile = [{ col: gCol, row: gRow }];
      return {
        reachable: true,
        tiles: sameTile,
        waypoints: this.toWorldWaypoints(sameTile, tileSizePx),
        nodesExpanded: 0
      };
    }

    if (!isTileWalkable(gCol, gRow) && fallbackNearest) {
      const alt = this.findNearestWalkable(gCol, gRow, isTileWalkable, 3);
      if (alt) {
        gCol = alt.col;
        gRow = alt.row;
      } else {
        return {
          reachable: false,
          errorCode: E_GAMING_PATHFIND_UNREACHABLE,
          tiles: [],
          waypoints: [],
          nodesExpanded: 0
        };
      }
    }

    const keyOf = (c, r) => `${c},${r}`;
    const heuristic = (c, r) => {
      const dx = Math.abs(c - gCol);
      const dy = Math.abs(r - gRow);
      if (!allowDiagonal) return dx + dy;
      return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
    };

    const startKey = keyOf(sCol, sRow);
    const goalKey = keyOf(gCol, gRow);

    const openMap = new Map();
    const closedMap = new Map();
    const startH = heuristic(sCol, sRow);
    openMap.set(startKey, { col: sCol, row: sRow, g: 0, h: startH, f: startH, parentKey: null });

    const cardinalDirs = [
      [0, -1, 1],
      [1, 0, 1],
      [0, 1, 1],
      [-1, 0, 1]
    ];
    const diagonalDirs = [
      [1, -1, Math.SQRT2],
      [1, 1, Math.SQRT2],
      [-1, 1, Math.SQRT2],
      [-1, -1, Math.SQRT2]
    ];

    let iterations = 0;
    let bestFallbackNode = null;

    while (openMap.size > 0 && iterations < maxIterations) {
      iterations++;

      let currentKey = '';
      let current = null;
      for (const [k, node] of openMap.entries()) {
        if (!current || node.f < current.f || (node.f === current.f && node.h < current.h)) {
          current = node;
          currentKey = k;
        }
      }

      if (!current) break;

      if (!bestFallbackNode || current.h < bestFallbackNode.h) {
        bestFallbackNode = current;
      }

      if (currentKey === goalKey) {
        closedMap.set(currentKey, current);
        const rawTiles = this.reconstructTiles(current, closedMap);
        const finalTiles = simplifyCollinear ? this.compressCollinear(rawTiles) : rawTiles;
        return {
          reachable: true,
          tiles: finalTiles,
          waypoints: this.toWorldWaypoints(finalTiles, tileSizePx),
          nodesExpanded: iterations
        };
      }

      openMap.delete(currentKey);
      closedMap.set(currentKey, current);

      const neighbors = allowDiagonal ? [...cardinalDirs, ...diagonalDirs] : cardinalDirs;

      for (const [dc, dr, stepCost] of neighbors) {
        const nc = current.col + dc;
        const nr = current.row + dr;
        const nKey = keyOf(nc, nr);

        if (closedMap.has(nKey)) continue;
        if (!(nc === gCol && nr === gRow) && !isTileWalkable(nc, nr)) continue;

        if (dc !== 0 && dr !== 0) {
          if (!isTileWalkable(current.col + dc, current.row) || !isTileWalkable(current.col, current.row + dr)) {
            continue;
          }
        }

        const tentativeG = current.g + stepCost;
        const existing = openMap.get(nKey);
        if (!existing || tentativeG < existing.g) {
          const h = heuristic(nc, nr);
          openMap.set(nKey, {
            col: nc,
            row: nr,
            g: tentativeG,
            h,
            f: tentativeG + h,
            parentKey: currentKey
          });
        }
      }
    }

    if (bestFallbackNode && (bestFallbackNode.col !== sCol || bestFallbackNode.row !== sRow)) {
      const partial = this.reconstructTiles(bestFallbackNode, closedMap);
      const finalTiles = simplifyCollinear ? this.compressCollinear(partial) : partial;
      return {
        reachable: false,
        errorCode: E_GAMING_PATHFIND_UNREACHABLE,
        tiles: finalTiles,
        waypoints: this.toWorldWaypoints(finalTiles, tileSizePx),
        nodesExpanded: iterations
      };
    }

    return {
      reachable: false,
      errorCode: E_GAMING_PATHFIND_UNREACHABLE,
      tiles: [],
      waypoints: [],
      nodesExpanded: iterations
    };
  }

  static findNearestWalkable(col, row, isTileWalkable, maxRadius) {
    for (let rad = 1; rad <= maxRadius; rad++) {
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          if (Math.abs(dc) !== rad && Math.abs(dr) !== rad) continue;
          if (isTileWalkable(col + dc, row + dr)) {
            return { col: col + dc, row: row + dr };
          }
        }
      }
    }
    return null;
  }

  static reconstructTiles(endNode, closedMap) {
    const rev = [];
    let cur = endNode;
    while (cur) {
      rev.push({ col: cur.col, row: cur.row });
      cur = cur.parentKey ? closedMap.get(cur.parentKey) : undefined;
    }
    rev.reverse();
    return rev;
  }

  static compressCollinear(tiles) {
    if (tiles.length <= 2) return tiles;
    const out = [tiles[0]];
    for (let i = 1; i < tiles.length - 1; i++) {
      const prev = tiles[i - 1];
      const curr = tiles[i];
      const next = tiles[i + 1];
      const dx1 = curr.col - prev.col;
      const dy1 = curr.row - prev.row;
      const dx2 = next.col - curr.col;
      const dy2 = next.row - curr.row;
      if (dx1 !== dx2 || dy1 !== dy2) {
        out.push(curr);
      }
    }
    out.push(tiles[tiles.length - 1]);
    return out;
  }

  static toWorldWaypoints(tiles, tileSizePx) {
    return tiles.map(t => ({
      col: t.col,
      row: t.row,
      x: t.col * tileSizePx + tileSizePx / 2,
      y: t.row * tileSizePx + tileSizePx / 2
    }));
  }
}

export default GridPathfinder;
