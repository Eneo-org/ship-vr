// What stands on the fixed cells: hills and palms on the Islands, spikes on the cliffs,
// stones in the water. The shapes tell them apart even without colours.

import { Mesh, MeshBasicMaterial } from '../three.js';
import { CELL, COLORS, HEIGHTS } from './look.js';
import { randomizer, shade, Shape } from './shape.js';

const HEX = Math.PI / 6;

function palm(shape, height, random) {
  const top = [random(-0.2, 0.2) * height, height, random(-0.2, 0.1) * height];
  shape.bar([0, 0, 0], top, 0.0026, '#8B633A');
  shape.at(top, (s) => {
    for (let i = 0; i < 5; i += 1) {
      s.at([0, 0, 0], (leaf) => leaf.sheet(
        [0, 0, 0], [0.005, 0.0022, 0.0024], [0.0105, -0.0022, 0], [0.005, 0.0022, -0.0024],
        shade(COLORS.leaf, i % 2 ? 0.15 : -0.05),
      ), { turn: (i / 5) * Math.PI * 2 + random(-0.2, 0.2) });
    }
  });
}

function hut(shape) {
  shape.box([0.011, 0.008, 0.01], COLORS.sand);
  shape.at([0, 0.008, 0], (s) => s.column(4, 0.0105, 0.0012, 0.0085, COLORS.red, { phase: Math.PI / 4 }));
}

function island(shape, kind, random) {
  shape.column(6, CELL * 0.8, CELL * 0.72, 0.0022, COLORS.sand, { phase: HEX });
  shape.at([0, 0.002, 0], (s) => {
    if (kind === 0) {
      s.column(6, CELL * 0.66, CELL * 0.2, 0.021, COLORS.green, { phase: HEX + 0.3 });
      s.at([0, 0.019, 0], (d) => palm(d, 0.011, random));
    } else if (kind === 1) {
      s.column(6, CELL * 0.6, CELL * 0.36, 0.009, shade(COLORS.green, 0.08), { phase: HEX });
      s.at([-0.003, 0.0085, -0.003], (d) => palm(d, 0.017, random));
      s.at([0.006, 0.0085, 0.001], (d) => palm(d, 0.013, random), { turn: 2 });
    } else {
      s.column(6, CELL * 0.62, CELL * 0.42, 0.007, COLORS.green, { phase: HEX });
      s.at([-0.002, 0.0065, 0], hut, { turn: 0.5 });
      s.at([0.0085, 0.006, -0.004], (d) => palm(d, 0.015, random));
    }
  });
}

function cliff(shape, random) {
  for (let i = 0; i < 3; i += 1) {
    const angle = i * 2.1 + random(0, 1);
    const reach = CELL * 0.4;
    const height = random(0.011, 0.024) * (i === 0 ? 1.1 : 0.75);
    shape.at([Math.cos(angle) * reach, 0, Math.sin(angle) * reach], (s) => {
      s.column(5, CELL * random(0.36, 0.48), CELL * 0.07, height, shade('#8F7F68', random(-0.15, 0.12)), { phase: random(0, 1) });
    });
  }
}

function rock(shape, random) {
  shape.at([0, 0.0008, 0], (s) => s.ring(9, CELL * 0.5, CELL * 0.68, 0, COLORS.foam, { glow: 1 }));
  for (const [x, z, size] of [[-0.22, 0.05, 1], [0.24, -0.14, 0.72], [0.12, 0.3, 0.5]]) {
    shape.at([x * CELL, 0, z * CELL], (s) => {
      s.column(5, CELL * 0.36 * size, CELL * 0.13 * size, 0.017 * size, shade(COLORS.stone, random(-0.2, 0.05)), { phase: random(0, 1) });
    });
  }
}

export function createLand(sea) {
  const random = randomizer(11);
  const shape = new Shape();
  let count = 0;
  for (const cell of sea.cells) {
    const place = (height, draw) => shape.at([cell.x * CELL, height, cell.z * CELL], draw);
    if (cell.terrain === 'island') {
      place(HEIGHTS.land, (s) => island(s, count % 3, random));
      count += 1;
    } else if (cell.terrain === 'cliff') {
      place(HEIGHTS.land, (s) => cliff(s, random));
    } else if (cell.terrain === 'rock') {
      place(HEIGHTS.excluded, (s) => rock(s, random));
    }
  }
  const mesh = new Mesh(shape.geometry({ baked: true }), new MeshBasicMaterial({ vertexColors: true }));
  mesh.frustumCulled = false;
  return mesh;
}
