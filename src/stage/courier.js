// What flies over the sea: bottles with a Clue inside, the scroll of a move, a cannonball.

import { Group, Mesh, MeshLambertMaterial } from '../three.js';
import { COLORS } from './look.js';
import { Shape } from './shape.js';

/** A bottle lying along x, centred on the origin. `band` is the colour of its label. */
export function bottleGeometry(band = '#FFF6DC') {
  const shape = new Shape();
  const glass = '#3F8F6B';
  shape.at([-0.023, 0, 0], (s) => {
    s.column(8, 0.0092, 0.0092, 0.026, glass, { floor: true });
    s.at([0, 0.026, 0], (d) => d.column(8, 0.0092, 0.0038, 0.0075, glass, { cap: null }));
    s.at([0, 0.0335, 0], (d) => d.column(8, 0.0038, 0.0036, 0.009, glass));
    s.at([0, 0.0425, 0], (d) => d.column(6, 0.0036, 0.004, 0.005, '#B98A55'));
    s.at([0, 0.0065, 0], (d) => d.column(8, 0.0096, 0.0096, 0.0135, band, { cap: null }));
  }, { roll: -Math.PI / 2 });
  return shape.geometry();
}

function scrollGeometry() {
  const shape = new Shape();
  shape.at([-0.018, 0, 0], (s) => {
    s.column(8, 0.0062, 0.0062, 0.036, COLORS.paper, { floor: true });
    s.at([0, 0.015, 0], (d) => d.column(8, 0.0069, 0.0069, 0.006, COLORS.blue, { cap: null }));
  }, { roll: -Math.PI / 2 });
  return shape.geometry();
}

const STRAIGHT = {};

export class Courier {
  constructor(frame) {
    this.frame = frame;
    this.object = new Group();
    const material = new MeshLambertMaterial({ vertexColors: true });
    this.items = {
      bottle: new Mesh(bottleGeometry(), material),
      move: new Mesh(scrollGeometry(), material),
      ball: new Mesh(new Shape().ball(0.009, '#3A3632').geometry(), material),
    };
    for (const mesh of Object.values(this.items)) {
      mesh.visible = false;
      this.object.add(mesh);
    }
  }

  /**
   * Moves one of the items along an arc between two points of the table.
   * At the end it is gone, unless `stay` is set.
   */
  fly(kind, from, to, u, { arc = 0.12, stay = false, spin = 1 } = STRAIGHT) {
    const mesh = this.items[kind];
    mesh.visible = stay || u < 1;
    mesh.position.set(
      from.x + (to.x - from.x) * u,
      from.y + (to.y - from.y) * u + arc * 4 * u * (1 - u),
      from.z + (to.z - from.z) * u,
    );
    const grow = Math.min(1, u * 8);
    const shrink = stay ? 1 : Math.min(1, (1 - u) * 8);
    // Larger when the sea is enlarged, but not as much.
    mesh.scale.setScalar(Math.max(1e-3, Math.min(grow, shrink)) * this.frame.scale ** 0.55);
    mesh.rotation.set(0, -0.5 + u * spin * 1.4, Math.sin(u * Math.PI * 2 * spin) * 0.5);
  }

  hide(kind) {
    this.items[kind].visible = false;
  }

  reset() {
    for (const kind of Object.keys(this.items)) this.hide(kind);
  }

  snapshot() {
    return Object.entries(this.items)
      .filter(([, mesh]) => mesh.visible)
      .map(([kind, { position }]) => `${kind} ${position.toArray().map((v) => v.toFixed(3))}`);
  }
}
