// Hexagonal grid in axial coordinates (q, r).

/** The six steps, in turning order: the opposite of a direction is three places further. */
export const DIRECTIONS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

export const opposite = (direction) => (direction + 3) % 6;

export function directionOf(dq, dr) {
  return DIRECTIONS.findIndex(([q, r]) => q === dq && r === dr);
}

const SQRT3 = Math.sqrt(3);

/**
 * Where a cell lies on the table, in cell radii. The map is turned half a circle from the slides,
 * so that the corners where the Ships set out are the two next to the viewer.
 */
export function plane(q, r) {
  return { x: -SQRT3 * (q + r / 2), z: -1.5 * r };
}

export function distance(a, b) {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr));
}
