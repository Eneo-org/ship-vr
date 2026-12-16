// The sea of data/mappa.json. Every cell is one shared object, so cells compare with ===.

import { DIRECTIONS } from './hex.js';

const SQRT3 = Math.sqrt(3);

export function createSea({ radius, terrain, treasure, candidateOrder }) {
  const span = 2 * radius + 1;
  const grid = new Array(span * span).fill(null);
  const cells = [];

  for (let r = -radius; r <= radius; r += 1) {
    for (let q = Math.max(-radius, -radius - r); q <= Math.min(radius, radius - r); q += 1) {
      const cell = {
        index: cells.length,
        q,
        r,
        x: SQRT3 * (q + r / 2),
        z: 1.5 * r,
        terrain: 'water',
        island: null,
        neighbors: null,
      };
      cells.push(cell);
      grid[(q + radius) * span + r + radius] = cell;
    }
  }

  function at(q, r) {
    if (Math.abs(q) > radius || Math.abs(r) > radius) return null;
    return grid[(q + radius) * span + r + radius];
  }

  for (const cell of cells) {
    cell.neighbors = DIRECTIONS.map(([dq, dr]) => at(cell.q + dq, cell.r + dr));
  }

  const list = (pairs) => pairs.map(([q, r]) => at(q, r));

  const islands = new Map();
  for (const [id, pairs] of Object.entries(terrain.islands)) {
    const land = list(pairs);
    for (const cell of land) {
      cell.terrain = 'island';
      cell.island = Number(id);
    }
    islands.set(Number(id), land);
  }
  for (const cell of list(terrain.cliffs)) cell.terrain = 'cliff';
  for (const cell of list(terrain.rocks)) cell.terrain = 'rock';

  return {
    radius,
    cells,
    islands,
    at,
    list,
    /** Cells where the Treasure can be before any Clue, in the order they are checked. */
    candidates: list(candidateOrder),
    treasure: at(...treasure),
  };
}

export const isLand = (cell) => cell.terrain === 'island' || cell.terrain === 'cliff';

/** The water around an Island, where a Ship can moor. */
export function landings(sea, island) {
  const around = new Set();
  for (const land of sea.islands.get(island)) {
    for (const cell of land.neighbors) {
      if (cell && !isLand(cell)) around.add(cell);
    }
  }
  return sea.cells.filter((cell) => around.has(cell));
}
