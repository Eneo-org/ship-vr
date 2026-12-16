// When to stop collecting Clues: what another Clue costs, against what trying the cells costs.
// Everything is counted in rounds.

import { distance } from './hex.js';
import { landings } from './sea.js';
import { earliestArrivals, findRoute } from './route.js';

/** Rounds at an Island: moor, ask, wait, ask again. */
export const STAY = { moor: 1, ask: 1, wait: 3, askAgain: 1 };
export const STAY_ROUNDS = STAY.moor + STAY.ask + STAY.wait + STAY.askAgain;

/** The search starts when it costs less than this many Clues; more when a rival is about to win. */
export const THRESHOLD = 3;
export const RACE_THRESHOLD = 5;

/** Measured average: sailing with the real wind takes about 9% more than the bare distance. */
const WIND_SLOWDOWN = 70 / 64;

/** The cheapest Clue still to get: which Island, and the rounds until the answer. */
export function nextClue(sea, wind, { from, round, visited }) {
  let best = null;
  for (const island of sea.islands.keys()) {
    if (visited.includes(island)) continue;
    const route = findRoute(sea, wind, { from, round, targets: landings(sea, island) });
    if (!route) continue;
    const rounds = route.rounds + STAY_ROUNDS;
    if (!best || rounds < best.rounds) best = { island, rounds, route };
  }
  return best;
}

const leg = (a, b) => distance(a, b) * WIND_SLOWDOWN + 1;

/**
 * Average rounds to find the Treasure by trying the cells one after the other,
 * and the order to try them in: greedy first, then improved by moving one cell at a time.
 */
export function tryCells(sea, wind, { from, round, cells, weights }) {
  const weightOf = new Map(cells.map((cell, i) => [cell, weights[i]]));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const arrivals = earliestArrivals(sea, wind, { from, round });
  const first = (cell) => arrivals[cell.index] - round + 1;

  function average(order) {
    let elapsed = 0;
    let sum = 0;
    for (let i = 0; i < order.length; i += 1) {
      elapsed += i === 0 ? first(order[0]) : leg(order[i - 1], order[i]);
      sum += weightOf.get(order[i]) * elapsed;
    }
    return sum / total;
  }

  let order = [];
  const left = [...cells].sort((a, b) => a.q - b.q || a.r - b.r);
  while (left.length > 0) {
    const last = order[order.length - 1];
    let pick = 0;
    let bestRate = -Infinity;
    left.forEach((cell, i) => {
      const rate = weightOf.get(cell) / (last ? leg(last, cell) : first(cell));
      if (rate > bestRate) {
        bestRate = rate;
        pick = i;
      }
    });
    order.push(...left.splice(pick, 1));
  }

  let rounds = average(order);
  for (let pass = 0; pass < 4; pass += 1) {
    let improved = false;
    for (let i = 0; i < order.length; i += 1) {
      for (let j = 0; j < order.length; j += 1) {
        const moved = [...order];
        moved.splice(j, 0, ...moved.splice(i, 1));
        const value = average(moved);
        if (value < rounds - 1e-9) {
          order = moved;
          rounds = value;
          improved = true;
        }
      }
    }
    if (!improved) break;
  }
  return { rounds, order };
}

export const startsSearching = (tryingRounds, clueRounds, threshold) => (
  tryingRounds < threshold * clueRounds
);
