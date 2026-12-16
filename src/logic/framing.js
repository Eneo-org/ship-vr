// Which part of the sea to show: the smallest hexagon around a few cells.

import { distance } from './hex.js';

/** Under this many cells of radius a part of the sea is worth enlarging. */
const WORTH_IT = 9;

/**
 * The centre and the radius of the smallest hexagon that lies in the sea and holds the given
 * cells, with `margin` more cells around them. Null when it is nearly the whole sea.
 */
export function framing(sea, cells, margin = 1) {
  const wanted = sea.cells.filter((cell) => cells.some((one) => distance(one, cell) <= margin));
  const middle = {
    x: cells.reduce((sum, cell) => sum + cell.x, 0) / cells.length,
    z: cells.reduce((sum, cell) => sum + cell.z, 0) / cells.length,
  };
  for (let radius = 2; radius < WORTH_IT; radius += 1) {
    let best = null;
    for (const center of sea.cells) {
      if (distance(center, { q: 0, r: 0 }) + radius > sea.radius) continue;
      if (wanted.some((cell) => distance(center, cell) > radius)) continue;
      const away = Math.hypot(center.x - middle.x, center.z - middle.z);
      if (!best || away < best.away - 1e-9) best = { center, away };
    }
    if (best) return { center: best.center, radius };
  }
  return null;
}
