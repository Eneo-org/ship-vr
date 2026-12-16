// Line of sight between two cells: the same rule, in whole numbers, as the class's geometry.

import { distance } from './hex.js';
import { isLand } from './sea.js';

/** The one or two cells closest to the point (qn / n, rn / n). */
function closest(sea, qn, rn, n) {
  const q0 = Math.floor(qn / n);
  const r0 = Math.floor(rn / n);
  let best = Infinity;
  let found = [];
  for (const q of qn % n === 0 ? [q0] : [q0, q0 + 1]) {
    for (const r of rn % n === 0 ? [r0] : [r0, r0 + 1]) {
      const dq = q * n - qn;
      const dr = r * n - rn;
      const gap = dq * dq + dr * dr + (dq + dr) * (dq + dr);
      if (gap < best) {
        best = gap;
        found = [sea.at(q, r)];
      } else if (gap === best) {
        found.push(sea.at(q, r));
      }
    }
  }
  return found;
}

/**
 * Where the line from one cell to the other meets land, as a fraction of its length,
 * or null when nothing is in the way. A line grazing water on one side still passes.
 */
export function obstacle(sea, from, to) {
  const n = distance(from, to);
  for (let k = 1; k < n; k += 1) {
    const crossed = closest(sea, (n - k) * from.q + k * to.q, (n - k) * from.r + k * to.r, n);
    if (crossed.every((cell) => cell && isLand(cell))) return { cell: crossed[0], along: k / n };
  }
  return null;
}

export const sees = (sea, from, to) => obstacle(sea, from, to) === null;
