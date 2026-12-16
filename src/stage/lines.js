// Rays and routes float above the cells, borders lie on them; all thin bars, in one draw call.
// Each line has a name; `reach` says how much of it is drawn, from 0 to 1.

import {
  Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, MeshBasicMaterial,
} from '../three.js';
import { DIRECTIONS, plane } from '../logic/hex.js';
import { CELL, COLORS, LINE_HEIGHT } from './look.js';
import { Shape } from './shape.js';

const CAPACITY = 460;

const PAINTS = { blue: COLORS.blue, red: COLORS.red, ink: COLORS.ink, gold: '#C98A1B', white: '#FFFFFF' };

/** Bars of a straight stretch, cut into dashes. */
function stretch(bars, from, to, { y, width, dash, gap }) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const length = Math.hypot(dx, dz);
  const ux = dx / length;
  const uz = dz / length;
  const count = Math.max(1, Math.round(length / (dash + gap)));
  const pitch = length / count;
  for (let i = 0; i < count; i += 1) {
    const middle = (i + 0.5) * pitch;
    bars.push({
      x: from.x + ux * middle, y, z: from.z + uz * middle, ux, uz, length: pitch - gap, width, height: width,
    });
  }
}

const spot = (cell) => ({ x: cell.x * CELL, z: cell.z * CELL });

export class Lines {
  constructor(cells, frame) {
    this.cells = cells;
    this.frame = frame;
    const geometry = new Shape().at([0, -0.5, 0], (s) => s.box([1, 1, 1], '#FFFFFF', { floor: true })).geometry({ baked: true });
    this.object = new InstancedMesh(geometry, new MeshBasicMaterial({ vertexColors: true }), CAPACITY);
    this.object.frustumCulled = false;
    this.object.count = 0;
    this.object.instanceMatrix.setUsage(DynamicDrawUsage);
    this.object.instanceColor = new InstancedBufferAttribute(new Float32Array(CAPACITY * 3), 3);
    this.object.instanceColor.setUsage(DynamicDrawUsage);
    this.lines = new Map();
    /** The same lines as a plain list, for the drawing loop. */
    this.all = [];
    this.paints = Object.fromEntries(Object.entries(PAINTS).map(([name, color]) => [name, new Color(color)]));
  }

  #keep(name, color, reach, bars, { lying = false, free = false } = {}) {
    this.lines.set(name, {
      color, reach, bars, lying, free,
    });
    this.all = [...this.lines.values()];
    this.changed = true;
  }

  /** A straight line between two cells, from one fraction of it to another. */
  ray(name, from, to, { color = 'blue', start = 0, end = 1, dotted = false, reach = 1 } = {}) {
    const a = spot(from);
    const b = spot(to);
    const point = (t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    const bars = [];
    stretch(bars, point(start), point(end), {
      y: LINE_HEIGHT, width: 0.0036, dash: dotted ? 0.005 : 0.0105, gap: dotted ? 0.007 : 0.0005,
    });
    this.#keep(name, color, reach, bars);
  }

  /** Dots that jump over whatever is between two cells. */
  leap(name, from, to, { color = 'red', height = 0.06, reach = 1 } = {}) {
    const a = spot(from);
    const b = spot(to);
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const bars = [];
    const count = 17;
    for (let i = 1; i < count; i += 1) {
      const t = i / count;
      bars.push({
        x: a.x + (b.x - a.x) * t,
        y: LINE_HEIGHT + 0.018 + height * 4 * t * (1 - t),
        z: a.z + (b.z - a.z) * t,
        ux: (b.x - a.x) / length,
        uz: (b.z - a.z) / length,
        length: 0.0052,
        width: 0.0052,
        height: 0.0052,
      });
    }
    this.#keep(name, color, reach, bars);
  }

  /** The bar that stops a ray, across it. */
  barrier(name, from, to, along, { color = 'red', reach = 1 } = {}) {
    const a = spot(from);
    const b = spot(to);
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const middle = { x: a.x + (b.x - a.x) * along, z: a.z + (b.z - a.z) * along };
    const across = { x: (-(b.z - a.z) / length) * 0.014, z: ((b.x - a.x) / length) * 0.014 };
    const bars = [];
    stretch(bars, { x: middle.x - across.x, z: middle.z - across.z }, { x: middle.x + across.x, z: middle.z + across.z }, {
      y: LINE_HEIGHT, width: 0.0058, dash: 1, gap: 0,
    });
    this.#keep(name, color, reach, bars);
  }

  /** A route through neighbouring cells. */
  route(name, cells, { color = 'blue', reach = 1, dotted = false, shift = 0 } = {}) {
    const bars = [];
    for (let i = 1; i < cells.length; i += 1) {
      const a = spot(cells[i - 1]);
      const b = spot(cells[i]);
      a.z += shift;
      b.z += shift;
      stretch(bars, a, b, { y: LINE_HEIGHT - 0.003, width: 0.0034, dash: dotted ? 0.006 : 0.014, gap: 0.006 });
    }
    this.#keep(name, color, reach, bars);
  }

  /** The border of a group of cells, drawn all around it: it goes up and down with them. */
  border(name, cells, { color = 'blue', reach = 1 } = {}) {
    const inside = new Set(cells);
    const bars = [];
    let cx = 0;
    let cz = 0;
    for (const cell of cells) {
      cx += (cell.x * CELL) / cells.length;
      cz += (cell.z * CELL) / cells.length;
    }
    for (const cell of cells) {
      DIRECTIONS.forEach(([dq, dr], i) => {
        if (inside.has(cell.neighbors[i])) return;
        const { x: nx, z: nz } = plane(dq, dr);
        const length = Math.hypot(nx, nz);
        bars.push({
          x: (cell.x + nx * 0.49) * CELL,
          y: 0,
          z: (cell.z + nz * 0.49) * CELL,
          ux: -nz / length,
          uz: nx / length,
          length: CELL * 1.1,
          width: 0.0042,
          height: 0.0052,
          inner: cell,
          outer: cell.neighbors[i],
        });
      });
    }
    bars.sort((a, b) => Math.atan2(a.z - cz, a.x - cx) - Math.atan2(b.z - cz, b.x - cx));
    this.#keep(name, color, reach, bars, { lying: true });
  }

  /** One long bar from a cell to somewhere beyond the horizon, over everything. */
  beam(name, cell, { ux, uz, length }, { color = 'red', reach = 1 } = {}) {
    const from = spot(cell);
    const bars = [];
    const pieces = 24;
    for (let i = 0; i < pieces; i += 1) {
      const near = (i / pieces) ** 3 * length;
      const far = ((i + 1) / pieces) ** 3 * length;
      const size = 0.003 + near * 0.0026;
      bars.push({
        x: from.x + (ux * (near + far)) / 2, y: LINE_HEIGHT, z: from.z + (uz * (near + far)) / 2, ux, uz, length: far - near, width: size, height: size,
      });
    }
    this.#keep(name, color, reach, bars, { free: true });
  }

  reach(name, u) {
    const line = this.lines.get(name);
    if (!line || line.reach === u) return;
    line.reach = u;
    this.changed = true;
  }

  erase(name) {
    if (!this.lines.delete(name)) return;
    this.all = [...this.lines.values()];
    this.changed = true;
  }

  reset() {
    this.lines.clear();
    this.all = [];
    this.changed = true;
  }

  /** Lays a border on the higher of the two cells it runs between. */
  #lay(bars) {
    for (let i = 0; i < bars.length; i += 1) {
      const bar = bars[i];
      const inner = this.cells.levelOf(bar.inner);
      bar.y = (bar.outer ? Math.max(inner, this.cells.levelOf(bar.outer)) : inner) + 0.0015;
    }
  }

  update() {
    if (!this.changed && !this.cells.restless && !this.frame.moving) return;
    this.changed = false;
    const matrices = this.object.instanceMatrix.array;
    const colors = this.object.instanceColor.array;
    // Enlarged with the sea, but less: they stay lines.
    const thin = this.frame.scale ** -0.45;
    let count = 0;
    for (const line of this.all) {
      const { bars } = line;
      if (line.lying) this.#lay(bars);
      const paint = this.paints[line.color];
      const drawn = line.reach * bars.length;
      for (let i = 0; i < drawn && count < CAPACITY; i += 1) {
        const bar = bars[i];
        if (!line.free && !this.frame.covers(bar.x / CELL, bar.z / CELL)) continue;
        const part = Math.min(1, drawn - i);
        const length = bar.length * part;
        const back = (bar.length - length) / 2;
        const m = count * 16;
        matrices[m] = bar.ux * length; matrices[m + 1] = 0; matrices[m + 2] = bar.uz * length; matrices[m + 3] = 0;
        matrices[m + 4] = 0; matrices[m + 5] = bar.height * thin; matrices[m + 6] = 0; matrices[m + 7] = 0;
        matrices[m + 8] = -bar.uz * bar.width * thin; matrices[m + 9] = 0; matrices[m + 10] = bar.ux * bar.width * thin; matrices[m + 11] = 0;
        matrices[m + 12] = bar.x - bar.ux * back; matrices[m + 13] = bar.y; matrices[m + 14] = bar.z - bar.uz * back; matrices[m + 15] = 1;
        colors[count * 3] = paint.r;
        colors[count * 3 + 1] = paint.g;
        colors[count * 3 + 2] = paint.b;
        count += 1;
      }
    }
    this.object.count = count;
    this.object.instanceMatrix.needsUpdate = true;
    this.object.instanceColor.needsUpdate = true;
  }

  snapshot() {
    return [...this.lines].map(([name, { color, reach, bars }]) => `${name} ${color} ${bars.length} ${reach}`).sort();
  }
}
