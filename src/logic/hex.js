// Hexagonal grid in axial coordinates (q, r).

/** The six steps, in turning order: the opposite of a direction is three places further. */
export const DIRECTIONS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

export const opposite = (direction) => (direction + 3) % 6;

export function directionOf(dq, dr) {
  return DIRECTIONS.findIndex(([q, r]) => q === dq && r === dr);
}

export function distance(a, b) {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr));
}
