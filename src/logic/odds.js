// How uncertain Clues become odds: each one multiplies the cells it points to.

import { holds } from './clues.js';

/** What one uncertain Clue is worth. */
const BOOST = 8;

/** Weight of each cell, in the order given: 1, 8, 64... by how many Clues point to it. */
export function weigh(cells, clues) {
  return cells.map((cell) => clues.reduce((weight, clue) => (
    holds(clue, cell) ? weight * BOOST : weight
  ), 1));
}

/** Chance, from 0 to 1, that the Treasure is in a cell. */
export function chance(cells, weights, cell) {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return weights[cells.indexOf(cell)] / total;
}

/** A chance as written on the slides: 2%, 0.5%, 7.1%. */
export function percent(value) {
  return `${Math.round(value * 1000) / 10}%`;
}
