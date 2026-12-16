// The place: the deck of a ship at sea, around the table. Nothing here moves except the gulls,
// and nothing here belongs to a scene. One geometry, with the light already in its colours.

import {
  Color, Group, Mesh, MeshBasicMaterial,
} from '../three.js';
import { COLORS } from './look.js';
import { mix, randomizer, shade, Shape } from './shape.js';

const DECK = { side: 2.5, front: -4.4, back: 2.7 };
const WATER = -1.75;

function deck(shape, random) {
  const width = 0.2;
  const { side, front, back } = DECK;
  shape.quad([-side, -0.01, back], [side, -0.01, back], [side, -0.01, front], [-side, -0.01, front], '#3B2617');
  for (let x = -side; x < side - 0.01; x += width) {
    let z = front;
    while (z < back) {
      const end = Math.min(back, z + random(1.1, 2.6));
      const color = shade('#A8743F', random(-0.16, 0.12));
      shape.quad([x + 0.006, 0, end - 0.006], [x + width - 0.006, 0, end - 0.006],
        [x + width - 0.006, 0, z + 0.006], [x + 0.006, 0, z + 0.006], color);
      z = end;
    }
  }
}

function bulwark(shape, random) {
  const { side, front, back } = DECK;
  const length = back - front;
  const middle = (back + front) / 2;

  for (const x of [-side, side]) {
    for (let i = 0; i < 3; i += 1) {
      shape.at([x, 0.02 + i * 0.19, middle], (s) => s.box([0.07, 0.18, length], shade(COLORS.wood, random(-0.12, 0.06))));
    }
    for (let z = front; z <= back; z += 0.888) {
      shape.at([x, 0, z], (s) => s.box([0.11, 0.98, 0.11], COLORS.woodDark));
    }
    shape.at([x, 0.96, middle], (s) => s.box([0.2, 0.07, length + 0.1], COLORS.woodLight));
  }

  for (let i = 0; i < 3; i += 1) {
    shape.at([0, 0.02 + i * 0.19, front], (s) => s.box([side * 2, 0.18, 0.07], shade(COLORS.wood, random(-0.12, 0.06))));
  }
  for (let x = -side; x <= side + 0.01; x += side / 3) {
    shape.at([x, 0, front], (s) => s.box([0.11, 0.98, 0.11], COLORS.woodDark));
  }
  shape.at([0, 0.96, front], (s) => s.box([side * 2 + 0.2, 0.07, 0.2], COLORS.woodLight));
}

/** The cabin behind the viewer, so that turning around is worth it. */
function cabin(shape, random) {
  const z = DECK.back;
  const width = DECK.side * 2;
  for (let i = 0; i < 12; i += 1) {
    const x = -DECK.side + (i + 0.5) * (width / 12);
    shape.at([x, 0, z], (s) => s.box([width / 12 - 0.012, 2.5, 0.08], shade(COLORS.wood, random(-0.14, 0.08))));
  }
  shape.at([0, 2.5, z + 0.1], (s) => s.box([width + 0.3, 0.12, 0.7], COLORS.woodDark, { floor: true }));
  shape.at([0, 0, z - 0.05], (s) => {
    s.box([1.02, 2.08, 0.05], COLORS.woodDark);
    s.at([0, 0.02, -0.02], (d) => d.box([0.86, 1.98, 0.05], '#A3362B'));
    s.at([-0.32, 1, -0.07], (d) => d.ball(0.045, COLORS.brass));
  });
  for (const x of [-1.6, 1.6]) {
    shape.at([x, 1.12, z - 0.06], (s) => {
      s.box([0.94, 0.86, 0.05], COLORS.brass);
      s.at([0, 0.07, -0.02], (d) => d.box([0.8, 0.72, 0.05], '#7FC4D8', { glow: 1 }));
      s.at([0, 0.07, -0.05], (d) => d.box([0.05, 0.72, 0.03], COLORS.brass));
      s.at([0, 0.4, -0.05], (d) => d.box([0.8, 0.05, 0.03], COLORS.brass));
    });
  }
}

function mast(shape) {
  const z = -3.15;
  shape.at([0, 0, z], (s) => {
    s.column(10, 0.2, 0.15, 8, COLORS.woodLight, { cap: null });
    for (const y of [0.4, 2.2, 3.4]) s.at([0, y, 0], (d) => d.column(10, 0.215, 0.215, 0.09, COLORS.woodDark));
    s.at([0, 6.6, 0.2], (d) => d.bar([-2.7, 0, 0], [2.7, 0, 0], 0.17, COLORS.woodDark));
  });

  // The sail above the parchment: cream with two broad stripes.
  const columns = 10;
  const rows = 5;
  const point = (i, j) => {
    const u = i / columns - 0.5;
    const v = j / rows;
    const belly = 0.95 * Math.cos(u * Math.PI) * Math.sin(v * Math.PI * 0.86 + 0.14);
    return [u * (4.9 - 0.35 * (1 - v)), 6.5 - v * 3.55 + 0.35 * v * (1 - Math.cos(u * 2.4)), z + 0.28 + belly];
  };
  for (let i = 0; i < columns; i += 1) {
    const color = i === 2 || i === 7 ? '#C3473A' : COLORS.sail;
    for (let j = 0; j < rows; j += 1) {
      shape.sheet(point(i, j + 1), point(i + 1, j + 1), point(i + 1, j), point(i, j), color, { glow: 0.4 });
    }
  }

  // Ropes to the sides.
  for (const side of [-1, 1]) {
    const top = [side * 0.1, 6.4, z];
    const feet = [-0.95, -0.35, 0.25, 0.85].map((dz) => [side * DECK.side, 0.98, z + dz]);
    for (const foot of feet) shape.bar(foot, top, 0.035, COLORS.rope);
    for (let k = 1; k <= 7; k += 1) {
      const t = k / 12;
      const along = (foot) => foot.map((v, axis) => v + (top[axis] - v) * t);
      shape.bar(along(feet[0]), along(feet[3]), 0.028, COLORS.rope);
    }
  }
}

function pennants(shape) {
  const colors = [COLORS.red, COLORS.sail, COLORS.blue, COLORS.brass];
  for (const side of [-1, 1]) {
    const from = [side * 0.2, 3.35, -3.0];
    const to = [side * DECK.side, 2.1, -1.1];
    const count = 11;
    const at = (t) => [
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t - 0.42 * Math.sin(Math.PI * t),
      from[2] + (to[2] - from[2]) * t,
    ];
    for (let i = 0; i < count; i += 1) {
      const a = at(i / count);
      const b = at((i + 0.82) / count);
      const tip = at((i + 0.41) / count);
      tip[1] -= 0.22;
      shape.triangle(a, tip, b, colors[i % 4]).triangle(b, tip, a, colors[i % 4]);
      shape.bar(a, at((i + 1) / count), 0.014, COLORS.rope);
    }
    shape.at([side * DECK.side, 0.98, -1.1], (s) => s.box([0.09, 1.14, 0.09], COLORS.woodDark));
    shape.at([side * DECK.side, 2.12, -1.1], lantern);
  }
}

function lantern(shape) {
  shape.column(6, 0.085, 0.1, 0.04, COLORS.brass);
  shape.at([0, 0.04, 0], (s) => s.column(6, 0.065, 0.075, 0.15, '#FFE29A', { glow: 1 }));
  shape.at([0, 0.19, 0], (s) => s.column(6, 0.11, 0.02, 0.1, COLORS.brass));
}

function barrel(shape) {
  const rings = [[0.17, 0.215, 0.2], [0.215, 0.225, 0.14], [0.225, 0.215, 0.14], [0.215, 0.17, 0.2]];
  let y = 0;
  for (const [bottom, top, height] of rings) {
    shape.at([0, y, 0], (s) => s.column(12, bottom, top, height, COLORS.wood, { cap: COLORS.woodLight }));
    y += height;
  }
  for (const [height, radius] of [[0.1, 0.2], [0.33, 0.232], [0.56, 0.2]]) {
    shape.at([0, height - 0.02, 0], (s) => s.column(12, radius, radius, 0.045, '#4A4F55', { cap: null }));
  }
}

function crate(shape, size) {
  shape.box([size, size, size], COLORS.woodLight);
  const edge = size * 0.12;
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      shape.at([x * (size - edge) / 2, 0, z * (size - edge) / 2], (s) => s.box([edge * 1.15, size * 1.02, edge * 1.15], COLORS.wood));
    }
  }
  for (const y of [0, size - edge]) {
    shape.at([0, y, 0], (s) => s.box([size * 1.02, edge, size * 1.02], COLORS.wood, { top: y ? COLORS.woodLight : COLORS.wood }));
  }
}

function wheel(shape) {
  shape.box([0.5, 0.1, 0.34], COLORS.woodDark);
  shape.box([0.16, 1, 0.16], COLORS.wood);
  shape.at([0, 1.02, 0.13], (s) => {
    const spokes = 8;
    for (let i = 0; i < spokes; i += 1) {
      const angle = (i / spokes) * Math.PI * 2;
      const next = ((i + 1) / spokes) * Math.PI * 2;
      const tip = (a, r) => [Math.cos(a) * r, Math.sin(a) * r, 0];
      s.bar(tip(angle, 0.05), tip(angle, 0.5), 0.045, COLORS.woodLight);
      s.bar(tip(angle, 0.335), tip(next, 0.335), 0.07, COLORS.wood);
    }
    s.at([0, 0, -0.06], (d) => d.column(8, 0.085, 0.085, 0.12, COLORS.brass), { lean: Math.PI / 2 });
  });
}

function ropeCoil(shape) {
  for (let ring = 0; ring < 3; ring += 1) {
    shape.at([0, ring * 0.05, 0], (s) => s.column(10, 0.24, 0.22, 0.05, shade(COLORS.rope, ring % 2 ? -0.12 : 0), { cap: COLORS.rope }));
  }
  shape.at([0, 0.151, 0], (s) => s.column(10, 0.1, 0.1, 0.002, '#6B4E2C'));
}

function props(shape) {
  const put = (x, z, draw, turn = 0) => shape.at([x, 0, z], draw, { turn });
  put(-1.95, -2.3, barrel);
  put(-2.1, -2.85, barrel);
  put(-1.6, -2.75, barrel);
  put(-2.05, -1.55, ropeCoil);
  put(2, -2.45, (s) => crate(s, 0.55), 0.25);
  put(1.95, -3.15, (s) => crate(s, 0.62), -0.1);
  shape.at([1.98, 0.63, -3.1], (s) => crate(s, 0.36), { turn: 0.5 });
  put(1.95, -1.25, wheel, -0.75);
  put(-2, 1.9, (s) => crate(s, 0.6), 0.2);
  put(2.05, 1.95, barrel);
}

function ocean(shape, random) {
  const rings = [2, 6, 12, 22, 38, 62, 100];
  const sides = 28;
  const point = (i, radius) => {
    const angle = (i / sides) * Math.PI * 2;
    return [Math.cos(angle) * radius, WATER, Math.sin(angle) * radius];
  };
  for (let j = 0; j < rings.length - 1; j += 1) {
    const far = j / (rings.length - 2);
    for (let i = 0; i < sides; i += 1) {
      const tint = () => shade(mix(COLORS.ocean, COLORS.oceanFar, far ** 1.2), random(-0.07, 0.07) * (1 - far));
      const [a, b] = [point(i, rings[j]), point(i + 1, rings[j])];
      const [c, d] = [point(i + 1, rings[j + 1]), point(i, rings[j + 1])];
      shape.triangle(a, b, c, tint(), { glow: 1 }).triangle(a, c, d, tint(), { glow: 1 });
    }
  }
  for (let i = 0; i < 130; i += 1) {
    const angle = random(0, Math.PI * 2);
    const distance = 5 + 45 * random() ** 1.6;
    const length = random(0.35, 0.9) * (1 + distance / 25);
    shape.at([Math.cos(angle) * distance, WATER + 0.02, Math.sin(angle) * distance], (s) => {
      s.quad([-length, 0, 0.05], [0, 0, 0.13], [length, 0, 0.05], [0, 0, 0.02], mix(COLORS.foam, COLORS.oceanFar, distance / 60), { glow: 1 });
    }, { turn: random(-0.3, 0.3), scale: [1, 1, 1 + distance / 12] });
  }
}

function palm(shape, height, random) {
  const lean = random(-0.12, 0.12);
  const top = [height * lean, height, height * random(-0.1, 0.1)];
  shape.bar([0, 0, 0], top, height * 0.07, '#8B633A');
  shape.at(top, (s) => {
    const leaves = 6;
    for (let i = 0; i < leaves; i += 1) {
      s.at([0, 0, 0], (leaf) => {
        const reach = height * 0.5;
        const wide = height * 0.085;
        const color = shade(COLORS.leaf, i % 2 ? 0.12 : -0.08);
        leaf.sheet([0, 0, 0], [reach * 0.5, reach * 0.16, wide], [reach, -reach * 0.22, 0], [reach * 0.5, reach * 0.16, -wide], color);
      }, { turn: (i / leaves) * Math.PI * 2 + random(-0.2, 0.2) });
    }
  });
}

function farIslands(shape, random) {
  const islands = [
    { angle: -64, distance: 38, size: 6.5 }, { angle: -41, distance: 66, size: 12 },
    { angle: 37, distance: 58, size: 10 }, { angle: 62, distance: 34, size: 5.5 },
    { angle: 118, distance: 60, size: 11 }, { angle: -128, distance: 52, size: 9 },
  ];
  for (const { angle, distance, size } of islands) {
    const a = (angle * Math.PI) / 180;
    const haze = (color) => mix(color, COLORS.sky, 0.12 + distance / 190);
    shape.at([Math.sin(a) * distance, WATER, -Math.cos(a) * distance], (s) => {
      s.column(10, size * 1.15, size, size * 0.07, haze(COLORS.foam));
      s.at([0, size * 0.05, 0], (d) => d.column(9, size, size * 0.86, size * 0.1, haze(COLORS.sand)));
      s.at([-size * 0.2, size * 0.12, 0], (d) => d.column(7, size * 0.62, size * 0.16, size * 0.62, haze(COLORS.green)));
      s.at([size * 0.36, size * 0.12, size * 0.1], (d) => d.column(6, size * 0.44, size * 0.1, size * 0.36, haze(shade(COLORS.green, -0.12))));
      for (const x of [0.62, 0.8, -0.78]) {
        s.at([x * size, size * 0.13, size * 0.42], (d) => palm(d, size * 0.42, random));
      }
    }, { turn: random(0, 6) });
  }
}

function clouds(shape, random) {
  for (let i = 0; i < 9; i += 1) {
    const angle = (i / 9) * Math.PI * 2 + random(-0.25, 0.25);
    const distance = random(62, 88);
    const size = random(3.4, 6);
    shape.at([Math.sin(angle) * distance, random(13, 25), -Math.cos(angle) * distance], (s) => {
      for (const [x, y, k] of [[-1.5, -0.1, 0.75], [-0.5, 0.25, 1.1], [0.7, 0.1, 0.95], [1.7, -0.1, 0.6]]) {
        s.at([x * size, y * size, random(-0.4, 0.4) * size], (d) => d.ball(size * k, mix('#FFFFFF', COLORS.sky, 0.05), { glow: 0.72 }), { scale: [1.15, 0.52, 0.9], turn: random(0, 3) });
      }
    }, { turn: -angle });
  }
}

function gulls() {
  const shape = new Shape();
  const random = randomizer(5);
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2 + random(-0.4, 0.4);
    const distance = random(16, 26);
    shape.at([Math.cos(angle) * distance, random(5, 9), Math.sin(angle) * distance], (s) => {
      for (const side of [-1, 1]) {
        s.triangle([0, 0, 0.2], [side * 0.5, 0.2, 0], [0, 0, -0.16], '#FFFFFF', { glow: 1 });
        s.triangle([0, 0, -0.16], [side * 0.5, 0.2, 0], [0, 0, 0.2], '#FFFFFF', { glow: 1 });
        s.triangle([side * 0.5, 0.2, 0.06], [side * 1.05, 0.04, -0.14], [side * 0.5, 0.2, -0.1], '#E8EEF0', { glow: 1 });
        s.triangle([side * 0.5, 0.2, -0.1], [side * 1.05, 0.04, -0.14], [side * 0.5, 0.2, 0.06], '#E8EEF0', { glow: 1 });
      }
    }, { turn: -angle });
  }
  return shape.geometry({ baked: true });
}

export function createScenery(scene) {
  const random = randomizer(7);
  const shape = new Shape();
  deck(shape, random);
  bulwark(shape, random);
  cabin(shape, random);
  mast(shape);
  pennants(shape);
  props(shape);
  ocean(shape, random);
  farIslands(shape, random);
  clouds(shape, random);

  const material = new MeshBasicMaterial({ vertexColors: true });
  const world = new Group();
  const still = new Mesh(shape.geometry({ baked: true }), material);
  still.frustumCulled = false;
  const birds = new Mesh(gulls(), material);
  birds.frustumCulled = false;
  // Drawn last, so that what the table already covers is not painted twice.
  still.renderOrder = 5;
  birds.renderOrder = 6;
  world.add(still, birds);

  scene.background = new Color(COLORS.sky);
  scene.add(world);

  return {
    update(dt) {
      birds.rotation.y += dt * 0.06;
    },
  };
}
