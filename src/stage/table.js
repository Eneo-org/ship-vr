// The captain's table: the top, the legs, and the hexagonal tray that holds the sea.
// Its top is at height 0 of the stage, so raising the stage raises everything on it.

import { Mesh, MeshBasicMaterial } from '../three.js';
import { COLORS, TABLE } from './look.js';
import { randomizer, shade, Shape } from './shape.js';

const TRAY = { inner: 0.532, outer: 0.572, height: 0.02 };

function tabletop(shape, random) {
  const { width, depth, middle } = TABLE;
  const planks = 7;
  // Thick enough to hide the feet of the cells when the sea is enlarged.
  shape.at([0, -0.105, middle], (s) => s.box([width, 0.1, depth], COLORS.woodDark, { floor: true }));
  for (let i = 0; i < planks; i += 1) {
    const z = middle - depth / 2 + (i + 0.5) * (depth / planks);
    shape.at([0, -0.006, z], (s) => s.box([width - 0.02, 0.006, depth / planks - 0.006], shade(COLORS.wood, random(-0.2, 0.02))));
  }
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const at = [x * (width / 2 - 0.12), -0.11, middle + z * (depth / 2 - 0.12)];
      shape.at(at, (s) => {
        // The legs go through the deck, so they still touch it when the table is raised.
        s.at([0, -0.14, 0], (leg) => leg.column(8, 0.045, 0.06, 0.14, COLORS.wood, { cap: null }));
        s.at([0, -0.2, 0], (leg) => leg.column(8, 0.07, 0.07, 0.06, COLORS.woodDark));
        s.at([0, -1.6, 0], (leg) => leg.column(8, 0.045, 0.045, 1.4, COLORS.wood, { cap: null }));
      });
    }
  }
}

function tray(shape) {
  shape.at([0, 0.0015, 0.005], (s) => {
    s.quad([-0.635, 0, 0.535], [0.635, 0, 0.535], [0.635, 0, -0.535], [-0.635, 0, -0.535], '#A98650', { glow: 1 });
    s.at([0, 0.0008, 0], (d) => d.quad([-0.622, 0, 0.522], [0.622, 0, 0.522], [0.622, 0, -0.522], [-0.622, 0, -0.522], '#D9BE88', { glow: 1 }));
  }, { turn: 0.025 });
  shape.at([0, 0.0032, 0], (s) => {
    s.disc(6, TRAY.inner + 0.004, COLORS.depth, { glow: 1 });
    s.ring(6, TRAY.inner, TRAY.outer, TRAY.height, COLORS.woodDark);
    s.at([0, TRAY.height - 0.001, 0], (d) => d.ring(6, TRAY.inner + 0.008, TRAY.outer - 0.02, 0.0015, COLORS.brass));
  });
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2;
    const radius = (TRAY.inner + TRAY.outer) / 2;
    shape.at([Math.cos(angle) * radius, 0.0032, Math.sin(angle) * radius], (s) => {
      s.column(6, 0.027, 0.024, TRAY.height + 0.006, COLORS.brass, { phase: Math.PI / 6 });
    });
  }
}

export function createTable() {
  const random = randomizer(3);
  const shape = new Shape();
  tabletop(shape, random);
  tray(shape);
  const mesh = new Mesh(shape.geometry({ baked: true }), new MeshBasicMaterial({ vertexColors: true }));
  mesh.frustumCulled = false;
  return mesh;
}
