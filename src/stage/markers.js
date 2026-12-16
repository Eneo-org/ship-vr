// Small signs standing on the cells: flags, the red cross on the Treasure, the alert.

import { Group, Mesh, MeshLambertMaterial } from '../three.js';
import { CELL, COLORS } from './look.js';
import { Pop } from './pop.js';
import { Shape } from './shape.js';

function flagShape() {
  const shape = new Shape();
  shape.column(6, 0.0014, 0.0012, 0.056, '#6B4A2B');
  shape.at([0, 0.057, 0], (s) => s.ball(0.0026, COLORS.brass));
  const [a, b, c] = [[0, 0.055, 0], [0, 0.034, 0], [0.031, 0.0445, 0]];
  shape.triangle(a, b, c, COLORS.red).triangle(c, b, a, COLORS.red);
  return shape.geometry();
}

function crossShape() {
  const shape = new Shape();
  for (const turn of [Math.PI / 4, -Math.PI / 4]) {
    shape.at([0, 0.0006, 0], (s) => s.box([CELL * 1.45, 0.0035, CELL * 0.3], COLORS.red), { turn });
  }
  return shape.geometry();
}

function alertShape() {
  const shape = new Shape();
  const gold = '#FFF3D6';
  for (const [size, color, z] of [[1.4, COLORS.red, 0], [0.9, gold, 0.003]]) {
    shape.at([0, 0, z], (s) => {
      s.at([0, 0.006, 0], (d) => d.ball(0.0048 * size, color), { scale: [1, 1, 0.7] });
      s.at([0, 0.0155 + (1.4 - size) * 0.005, 0], (d) => d.column(6, 0.0026 * size, 0.0066 * size, 0.0215 * size + 0.0035, color), { scale: [1, 1, 0.7] });
    });
  }
  return shape.geometry();
}

/** A few copies of one shape, each planted on a cell under a name. */
class Planted {
  constructor(geometry, material, names) {
    this.object = new Group();
    this.items = {};
    for (const name of names) {
      const mesh = new Mesh(geometry, material);
      this.object.add(mesh);
      this.items[name] = {
        mesh, pop: new Pop(mesh), cell: null, last: null, lift: 0,
      };
    }
    this.all = Object.values(this.items);
  }

  plant(name, cell, lift = 0) {
    const item = this.items[name];
    if (item.cell !== cell) item.pop.restart();
    item.pop.show();
    item.cell = cell;
    item.last = cell;
    item.lift = lift;
  }

  pull(name) {
    this.items[name].pop.hide();
    this.items[name].cell = null;
  }

  reset() {
    for (const name of Object.keys(this.items)) this.pull(name);
  }

  /** `growth` says how much of an enlargement of the sea they follow. */
  update(dt, { cells, frame }, sway, growth) {
    const size = frame.scale ** (growth - 1);
    for (const item of this.all) {
      item.pop.update(dt);
      const cell = item.last;
      if (!cell) continue;
      item.mesh.position.set(cell.x * CELL, cells.levelOf(cell) + item.lift + sway * size, cell.z * CELL);
      item.mesh.scale.setScalar(Math.max(1e-4, item.pop.size * size * frame.presence(cell.x, cell.z)));
    }
  }

  snapshot() {
    return Object.entries(this.items)
      .filter(([, { cell }]) => cell)
      .map(([name, { cell }]) => `${name} ${cell.q},${cell.r}`);
  }
}

export class Markers {
  constructor(cells, frame) {
    this.cells = cells;
    this.frame = frame;
    this.time = 0;
    const material = new MeshLambertMaterial({ vertexColors: true });
    this.flags = new Planted(flagShape(), material, ['place', 'goal']);
    this.alerts = new Planted(alertShape(), material, ['first', 'second']);
    this.crosses = new Planted(crossShape(), material, ['treasure']);
    this.object = new Group();
    this.object.add(this.flags.object, this.alerts.object, this.crosses.object);
  }

  /** A red flag: where a calculation stopped ("place") or where a route goes ("goal"). */
  flag(name, cell) {
    this.flags.plant(name, cell);
  }

  unflag(name) {
    this.flags.pull(name);
  }

  /** Something our Ship reports, floating above a cell. */
  alert(name, cell, lift = 0.066) {
    this.alerts.plant(name, cell, lift);
  }

  calm(name) {
    this.alerts.pull(name);
  }

  /** The red cross of the slides: we know where the Treasure is, the Ship does not. */
  cross(cell) {
    this.crosses.plant('treasure', cell);
  }

  reset() {
    this.flags.reset();
    this.alerts.reset();
    this.crosses.reset();
  }

  update(dt) {
    this.time += dt;
    this.flags.update(dt, this, 0, 0.55);
    // The cross lies on its cell and grows with it.
    this.crosses.update(dt, this, 0, 1);
    this.alerts.update(dt, this, 0.003 * Math.sin(this.time * 4), 0.6);
  }

  snapshot() {
    return [...this.flags.snapshot(), ...this.alerts.snapshot(), ...this.crosses.snapshot()];
  }
}
