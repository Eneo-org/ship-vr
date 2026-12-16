// A Clue is plain data: { within, of: [q, r] } for a distance, { fromRow } for "r is at least".

import { distance } from './hex.js';

export function holds(clue, cell) {
  if (clue.fromRow !== undefined) return cell.r >= clue.fromRow;
  return distance(cell, { q: clue.of[0], r: clue.of[1] }) <= clue.within;
}
