// The Treasure: a chest that opens above the cell where it was hidden.

import { Group, Mesh, MeshLambertMaterial } from '../three.js';
import { COLORS } from '../stage/look.js';
import { randomizer, shade, Shape } from '../stage/shape.js';
import { discard } from '../stage/discard.js';

const [W, H, D] = [0.094, 0.044, 0.06];

function bodyGeometry() {
  const shape = new Shape();
  const random = randomizer(2);
  shape.box([W, H, D], COLORS.wood, { top: '#5A3B22', floor: true });
  for (const x of [-0.4, 0, 0.4]) shape.at([x * W, 0, 0], (s) => s.box([0.009, H * 1.02, D * 1.04], COLORS.brass, { floor: true }));
  shape.at([0, H * 0.55, D / 2], (s) => s.box([0.018, 0.018, 0.005], '#F4D58D'));
  for (let i = 0; i < 46; i += 1) {
    const x = random(-0.42, 0.42) * W;
    const z = random(-0.4, 0.4) * D;
    const y = H + 0.011 * Math.cos((x / W) * Math.PI) * Math.cos((z / D) * Math.PI);
    shape.at([x, y, z], (s) => s.column(7, 0.0075, 0.0075, 0.0022, '#E9B949', { cap: shade('#F8D77E', random(-0.1, 0.1)) }), {
      lean: random(-0.6, 0.6), roll: random(-0.6, 0.6),
    });
  }
  return shape.geometry();
}

/** The curved lid, hinged at its back edge. */
function lidGeometry() {
  const shape = new Shape();
  const sides = 6;
  const point = (i, x) => {
    const angle = (i / sides) * Math.PI;
    return [x, Math.sin(angle) * D * 0.42, D / 2 - Math.cos(angle) * (D / 2)];
  };
  for (let i = 0; i < sides; i += 1) {
    const [l, r] = [-W / 2, W / 2];
    const away = [0, 0, D / 2];
    shape.quad(point(i, l), point(i, r), point(i + 1, r), point(i + 1, l), shade(COLORS.wood, 0.1), { away });
    shape.triangle([l, 0, D / 2], point(i, l), point(i + 1, l), COLORS.woodDark, { away: [0, 0.01, D / 2] });
    shape.triangle([r, 0, D / 2], point(i, r), point(i + 1, r), COLORS.woodDark, { away: [0, 0.01, D / 2] });
    for (const x of [-0.4, 0, 0.4]) {
      const lift = (p) => [p[0], p[1] * 1.04 + 0.0008, D / 2 + (p[2] - D / 2) * 1.04];
      const [a, b] = [x * W - 0.0045, x * W + 0.0045];
      shape.quad(lift(point(i, a)), lift(point(i, b)), lift(point(i + 1, b)), lift(point(i + 1, a)), COLORS.brass, { away });
    }
  }
  shape.quad([-W / 2, 0, 0], [W / 2, 0, 0], [W / 2, 0, D], [-W / 2, 0, D], '#3E2817', { away: [0, 0.02, D / 2] });
  return shape.geometry();
}

export function createChest() {
  const object = new Group();
  const material = new MeshLambertMaterial({ vertexColors: true });
  const lid = new Mesh(lidGeometry(), material);
  lid.position.set(0, H, -D / 2);
  const turning = new Group();
  turning.add(new Mesh(bodyGeometry(), material), lid);
  object.add(turning);
  let time = 0;

  return {
    object,

    /** From 0, closed, to 1. */
    open(u) {
      lid.rotation.x = -u * 1.75;
    },

    update(dt) {
      time += dt;
      turning.position.y = Math.sin(time * 1.8) * 0.004;
      turning.rotation.y = Math.sin(time * 0.7) * 0.35;
    },

    dispose() {
      object.removeFromParent();
      discard(object);
    },
  };
}
