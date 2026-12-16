// The signpost with the round and the cells left, and small signs planted on the sea.

import { Group, Mesh, MeshBasicMaterial } from '../three.js';
import { Board, label, plank } from './board.js';
import { CELL, COLORS } from './look.js';
import { Pop } from './pop.js';
import { Shape } from './shape.js';

/** Two rows on one post: a word and a number each. */
export class Signpost {
  constructor() {
    this.board = new Board({ width: 0.25, height: 0.19, units: 400 });
    this.board.object.position.y = 0.175;
    this.board.object.rotation.x = -0.12;
    const post = new Shape();
    post.column(8, 0.011, 0.009, 0.3, COLORS.woodDark);
    post.at([0, 0, 0], (s) => s.column(8, 0.045, 0.035, 0.014, COLORS.woodDark));
    const mesh = new Mesh(post.geometry({ baked: true }), new MeshBasicMaterial({ vertexColors: true }));
    mesh.position.z = -0.022;
    this.object = new Group();
    this.object.add(mesh, this.board.object);
    this.rows = [null, null];
    this.text = '';
  }

  /** `row` is 0 or 1; a null value leaves the row empty. */
  set(row, name, value) {
    this.rows[row] = value === null ? null : { name, value: String(value) };
    this.changed = true;
  }

  reset() {
    this.rows = [null, null];
    this.changed = true;
  }

  update() {
    if (!this.changed) return;
    this.changed = false;
    const text = JSON.stringify(this.rows);
    if (text === this.text) return;
    this.text = text;
    this.board.draw((context, width, height) => {
      plank(context, width, height);
      this.rows.forEach((row, i) => {
        if (!row) return;
        const y = height * (i === 0 ? 0.29 : 0.73);
        label(context, row.name, 34, y, 46, '#F3DFB4', 'left');
        label(context, row.value, width - 34, y, 84, '#FFFFFF', 'right');
      });
      context.fillStyle = COLORS.brass;
      if (this.rows[0] && this.rows[1]) context.fillRect(34, height * 0.5, width - 68, 4);
    });
  }

  snapshot() {
    return this.rows.map((row) => (row ? `${row.name} ${row.value}` : ''));
  }
}

/** Signs by name, with the length of their stick: two of them can stand close together. */
const TAGS = { odds: 0.066, low: 0.066, high: 0.112 };

/** Small boards on a stick, turned towards whoever is looking. */
export class Tags {
  constructor(cells, frame) {
    this.cells = cells;
    this.frame = frame;
    this.object = new Group();
    this.tags = {};
    const material = new MeshBasicMaterial({ vertexColors: true });
    for (const [name, length] of Object.entries(TAGS)) {
      const group = new Group();
      const stick = new Shape().column(6, 0.0015, 0.0013, length, '#6B4A2B').geometry({ baked: true });
      const board = new Board({ width: 0.086, height: 0.034, units: 256, thickness: 0.002 });
      board.object.position.set(0, length + 0.015, 0.002);
      board.object.rotation.x = -0.35;
      group.add(new Mesh(stick, material), board.object);
      this.object.add(group);
      this.tags[name] = {
        group, board, pop: new Pop(group), cell: null, last: null, text: '', color: '',
      };
    }
    this.all = Object.values(this.tags);
  }

  /** Plants a sign on a cell; changing only the words does not move it. */
  show(name, cell, text, color = 'blue') {
    const tag = this.tags[name];
    if (tag.cell !== cell) tag.pop.restart();
    tag.pop.show();
    tag.cell = cell;
    tag.last = cell;
    if (tag.text !== text || tag.color !== color) {
      tag.text = text;
      tag.color = color;
      this.#paint(tag);
    }
  }

  #paint({ board, text, color }) {
    board.draw((context, width, height) => {
      plank(context, width, height, { fill: COLORS.excluded, edge: COLORS[color] });
      label(context, text, width / 2, height / 2 + 4, text.length > 6 ? 46 : 66, COLORS[color]);
    });
  }

  hide(name) {
    this.tags[name].pop.hide();
    this.tags[name].cell = null;
  }

  reset() {
    for (const name of Object.keys(TAGS)) this.hide(name);
  }

  /** `eye` is where the viewer looks from, in the space of the table. */
  update(dt, eye) {
    const { frame } = this;
    // Words need room, not the whole enlargement of the sea.
    const size = frame.scale ** -0.55;
    for (const tag of this.all) {
      tag.pop.update(dt);
      const { group, last: cell } = tag;
      if (!cell) continue;
      group.position.set(cell.x * CELL, this.cells.levelOf(cell), cell.z * CELL);
      group.scale.setScalar(Math.max(1e-4, tag.pop.size * size * frame.presence(cell.x, cell.z)));
      const x = (cell.x - frame.x) * CELL * frame.scale;
      const z = (cell.z - frame.z) * CELL * frame.scale;
      group.rotation.y = Math.atan2(eye.x - x, eye.z - z);
    }
  }

  snapshot() {
    return Object.keys(TAGS).filter((name) => this.tags[name].cell)
      .map((name) => `${name} ${this.tags[name].text} ${this.tags[name].cell.q},${this.tags[name].cell.r}`);
  }
}
