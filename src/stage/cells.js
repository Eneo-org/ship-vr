// The 469 cells: one instanced mesh, moved up and down and tinted cell by cell.
// Scenes say what a cell means; this file decides height and colour, always in the same way.

import {
  Color, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh,
  BufferGeometry, Mesh, MeshBasicMaterial,
} from '../three.js';
import { isLand } from '../logic/sea.js';
import { Panel, TEXT_FONT } from './canvas.js';
import { CELL, COLORS, HEIGHTS } from './look.js';
import { Shape } from './shape.js';

const BEVEL = 0.0017;
/** Enough to hide the foot of the land behind the lowest cell. */
const DEPTH = 0.034;
const MARK = CELL * 0.74;

/** How the spring under each cell behaves: quick, with a hint of bounce. */
const STIFFNESS = 130;
const DAMPING = 15;
const RIPPLE = 0.55;

const LOOKS = {
  excluded: { height: HEIGHTS.excluded, color: COLORS.excluded },
  explored: { height: HEIGHTS.excluded, color: COLORS.explored },
  island: { height: HEIGHTS.land, color: COLORS.land },
  cliff: { height: HEIGHTS.land, color: COLORS.cliff },
  1: { height: HEIGHTS.possible[1], color: COLORS.possible[1] },
  8: { height: HEIGHTS.possible[8], color: COLORS.possible[8] },
  64: { height: HEIGHTS.possible[64], color: COLORS.possible[64] },
};
for (const look of Object.values(LOOKS)) look.rgb = new Color(look.color).toArray();

/** Signs that can be written on a cell, all in one texture. */
const MARKS = ['1', '8', '64', 'checked', 'declared', 'explored', 'closed', 'goal'];

function columnGeometry() {
  const shape = new Shape();
  const phase = Math.PI / 6;
  const white = '#FFFFFF';
  shape.disc(6, CELL * 0.9, white, { phase, glow: 1 });
  shape.at([0, -BEVEL, 0], (s) => s.column(6, CELL * 0.968, CELL * 0.9, BEVEL, white, { phase, cap: null }));
  shape.at([0, -BEVEL - DEPTH, 0], (s) => s.column(6, CELL * 0.968, CELL * 0.968, DEPTH, '#C9C9C9', { phase, cap: null }));
  return shape.geometry({ baked: true });
}

function drawMarks(context) {
  const size = 128;
  const middle = size / 2;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineCap = 'round';
  const slot = (i, draw) => {
    context.save();
    context.translate((i % 4) * size, Math.floor(i / 4) * size);
    draw();
    context.restore();
  };
  const number = (text, fontSize, color) => () => {
    context.fillStyle = color;
    context.font = `${fontSize}px ${TEXT_FONT}`;
    context.fillText(text, middle, middle + 5);
  };
  slot(0, number('1', 92, COLORS.ink));
  slot(1, number('8', 100, '#FFFFFF'));
  slot(2, number('64', 88, '#FFFFFF'));
  slot(3, () => {
    context.strokeStyle = COLORS.blue;
    context.lineWidth = 17;
    context.beginPath();
    context.moveTo(34, 68);
    context.lineTo(56, 90);
    context.lineTo(96, 40);
    context.stroke();
  });
  slot(4, () => {
    context.fillStyle = '#FFFFFF';
    context.strokeStyle = COLORS.ink;
    context.lineWidth = 12;
    context.beginPath();
    context.arc(middle, middle, 42, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.beginPath();
    context.moveTo(middle - 29, middle + 29);
    context.lineTo(middle + 29, middle - 29);
    context.stroke();
  });
  slot(5, () => {
    context.fillStyle = '#7A5A1E';
    context.beginPath();
    context.arc(middle, middle, 17, 0, Math.PI * 2);
    context.fill();
  });
  slot(6, () => {
    context.strokeStyle = COLORS.red;
    context.lineWidth = 22;
    context.beginPath();
    context.moveTo(34, 34);
    context.lineTo(94, 94);
    context.moveTo(94, 34);
    context.lineTo(34, 94);
    context.stroke();
  });
  slot(7, () => {
    context.strokeStyle = COLORS.blue;
    context.lineWidth = 15;
    context.beginPath();
    context.arc(middle, middle, 36, 0, Math.PI * 2);
    context.stroke();
  });
}

export class Cells {
  constructor(sea, frame) {
    const count = sea.cells.length;
    this.sea = sea;
    this.frame = frame;
    this.looks = new Array(count).fill('');
    this.marks = new Array(count).fill(null);
    this.goal = new Float32Array(count);
    this.level = new Float32Array(count).fill(HEIGHTS.excluded);
    this.speed = new Float32Array(count);
    this.swell = new Float32Array(count);
    this.swellTime = new Float32Array(count).fill(RIPPLE);
    this.tones = new Float32Array(count * 3);

    this.columnMaterial = new MeshBasicMaterial({ vertexColors: true });
    this.columns = new InstancedMesh(columnGeometry(), this.columnMaterial, count);
    this.columns.frustumCulled = false;
    this.columns.instanceMatrix.setUsage(DynamicDrawUsage);
    this.columns.instanceColor = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
    this.columns.instanceColor.setUsage(DynamicDrawUsage);

    const matrices = this.columns.instanceMatrix.array;
    matrices.fill(0);
    sea.cells.forEach((cell, i) => {
      matrices[i * 16] = 1;
      matrices[i * 16 + 5] = 1;
      matrices[i * 16 + 10] = 1;
      matrices[i * 16 + 12] = cell.x * CELL;
      matrices[i * 16 + 13] = this.level[i];
      matrices[i * 16 + 14] = cell.z * CELL;
      matrices[i * 16 + 15] = 1;
    });

    this.atlas = new Panel(512, 256);
    this.atlas.draw(drawMarks);
    this.signs = new Mesh(this.#signGeometry(), new MeshBasicMaterial({
      map: this.atlas.texture, transparent: true, depthWrite: false,
    }));
    this.signs.frustumCulled = false;
    this.signs.renderOrder = 1;

    this.object = new Group();
    this.object.add(this.columns, this.signs);
    this.reset();
    this.settle();
  }

  #signGeometry() {
    const geometry = new BufferGeometry();
    const count = this.sea.cells.length;
    const index = [];
    for (let i = 0; i < count; i += 1) {
      const v = i * 4;
      index.push(v, v + 1, v + 2, v, v + 2, v + 3);
    }
    geometry.setIndex(index);
    geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(count * 12), 3).setUsage(DynamicDrawUsage));
    geometry.setAttribute('uv', new Float32BufferAttribute(new Float32Array(count * 8), 2).setUsage(DynamicDrawUsage));
    return geometry;
  }

  #set(cell, look) {
    const i = cell.index;
    if (this.looks[i] === look) return;
    this.looks[i] = look;
    this.goal[i] = LOOKS[look].height;
    this.tones.set(LOOKS[look].rgb, i * 3);
    this.restless = true;
  }

  /** A fact ruled it out: low and light. */
  exclude(cell) {
    if (!isLand(cell)) this.#set(cell, 'excluded');
  }

  /** Still possible: the higher and darker, the more likely. Weight is 1, 8 or 64. */
  weigh(cell, weight) {
    if (!isLand(cell)) this.#set(cell, String(weight));
  }

  /** Looked at by a route search: low, but tinted and dotted. */
  explore(cell) {
    if (isLand(cell)) return;
    this.#set(cell, 'explored');
    this.mark(cell, 'explored');
  }

  /** Writes one of MARKS on a cell, or cleans it with null. */
  mark(cell, name) {
    const i = cell.index;
    if (this.marks[i] === name) return;
    this.marks[i] = name;
    this.marksChanged = true;
    this.restless = true;
  }

  /** Cleans every cell with that mark. */
  clear(name) {
    for (const cell of this.sea.cells) if (this.marks[cell.index] === name) this.mark(cell, null);
  }

  /** A passing wave: only for the eye, the cell goes back where it was. */
  ripple(cell, amount = 0.006) {
    this.swell[cell.index] = amount;
    this.swellTime[cell.index] = 0;
    this.restless = true;
  }

  /** Current height of the top of a cell, for whatever stands on it. */
  levelOf(cell) {
    return this.level[cell.index];
  }

  reset() {
    for (const cell of this.sea.cells) {
      this.#set(cell, isLand(cell) ? cell.terrain : 'excluded');
      this.mark(cell, null);
    }
  }

  /** Jumps to the final heights and colours, with no animation. */
  settle() {
    this.level.set(this.goal);
    this.speed.fill(0);
    this.swellTime.fill(RIPPLE);
    this.columns.instanceColor.array.set(this.tones);
    this.restless = true;
    this.update(0);
  }

  update(dt) {
    if (!this.restless && !this.frame.moving) return;
    const matrices = this.columns.instanceMatrix.array;
    const shown = this.columns.instanceColor.array;
    const step = Math.min(dt, 1 / 30);
    const fade = 1 - Math.exp(-dt * 9);
    let moving = false;
    let tinting = false;

    for (let i = 0; i < this.level.length; i += 1) {
      const gap = this.goal[i] - this.level[i];
      if (Math.abs(gap) > 2e-5 || Math.abs(this.speed[i]) > 2e-4) {
        this.speed[i] += (gap * STIFFNESS - this.speed[i] * DAMPING) * step;
        this.level[i] += this.speed[i] * step;
        moving = true;
      } else {
        this.level[i] = this.goal[i];
        this.speed[i] = 0;
      }
      let bump = 0;
      if (this.swellTime[i] < RIPPLE) {
        this.swellTime[i] += dt;
        bump = this.swell[i] * Math.sin(Math.PI * Math.min(1, this.swellTime[i] / RIPPLE));
        moving = true;
      }
      const { x, z } = this.sea.cells[i];
      const size = this.frame.presence(x, z);
      matrices[i * 16] = size;
      matrices[i * 16 + 10] = size;
      // A cell on its way out of the tray goes down while it shrinks.
      matrices[i * 16 + 13] = this.level[i] + bump - (1 - size) * 0.02;

      for (let k = i * 3; k < i * 3 + 3; k += 1) {
        const change = this.tones[k] - shown[k];
        if (Math.abs(change) > 0.002) {
          shown[k] += change * fade;
          tinting = true;
        } else {
          shown[k] = this.tones[k];
        }
      }
    }

    this.columns.instanceMatrix.needsUpdate = true;
    this.columns.instanceColor.needsUpdate = true;
    this.#placeSigns(matrices);
    this.restless = moving || tinting;
  }

  #placeSigns(matrices) {
    const { position, uv } = this.signs.geometry.attributes;
    for (let i = 0; i < this.marks.length; i += 1) {
      const size = this.marks[i] === null ? 0 : MARK * matrices[i * 16];
      const { x, z } = this.sea.cells[i];
      const y = matrices[i * 16 + 13] + 0.0007;
      const at = i * 12;
      const p = position.array;
      p[at] = x * CELL - size; p[at + 1] = y; p[at + 2] = z * CELL + size;
      p[at + 3] = x * CELL + size; p[at + 4] = y; p[at + 5] = z * CELL + size;
      p[at + 6] = x * CELL + size; p[at + 7] = y; p[at + 8] = z * CELL - size;
      p[at + 9] = x * CELL - size; p[at + 10] = y; p[at + 11] = z * CELL - size;
    }
    position.needsUpdate = true;

    if (!this.marksChanged) return;
    for (let i = 0; i < this.marks.length; i += 1) {
      const slot = Math.max(0, MARKS.indexOf(this.marks[i]));
      const u = (slot % 4) / 4;
      const v = 1 - Math.floor(slot / 4) / 2;
      uv.array.set([u, v - 0.5, u + 0.25, v - 0.5, u + 0.25, v, u, v], i * 8);
    }
    uv.needsUpdate = true;
    this.marksChanged = false;
  }

  /** What the cells mean now, for the tests: no animation, no pixels. */
  snapshot() {
    return this.looks.map((look, i) => (this.marks[i] ? `${look}/${this.marks[i]}` : look));
  }
}
