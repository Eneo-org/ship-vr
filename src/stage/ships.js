// The three Ships: ours in blue, a rival in red, another in dark brown.

import { Group, Mesh, MeshLambertMaterial } from '../three.js';
import { CELL, COLORS } from './look.js';
import { Pop } from './pop.js';
import { shade, Shape } from './shape.js';

const LENGTH = 0.071;

const TEAMS = {
  ours: { hull: '#2A6C96', sail: '#2F7FB0', flag: COLORS.sail },
  red: { hull: '#C22D22', sail: '#D2453A', flag: COLORS.sail },
  dark: { hull: '#46371E', sail: '#6A5636', flag: COLORS.brass },
};

const SECTIONS = [
  { x: -0.5, deck: 0.235, wide: 0.115, low: 0.055 },
  { x: -0.3, deck: 0.185, wide: 0.165, low: 0.1 },
  { x: 0, deck: 0.16, wide: 0.18, low: 0.115 },
  { x: 0.27, deck: 0.175, wide: 0.14, low: 0.07 },
  { x: 0.5, deck: 0.225, wide: 0.008, low: 0.004 },
];

function hull(shape, team) {
  const outline = ({ x, deck, wide, low }, side) => [
    [x * 0.9, 0, side * low], [x, deck * 0.5, side * wide * 0.94], [x, deck, side * wide],
  ];
  for (let i = 0; i < SECTIONS.length - 1; i += 1) {
    const back = SECTIONS[i];
    const front = SECTIONS[i + 1];
    const away = [(back.x + front.x) / 2, 0.08, 0];
    for (const side of [-1, 1]) {
      const a = outline(back, side);
      const b = outline(front, side);
      shape.quad(a[0], b[0], b[1], a[1], '#5A3B22', { away });
      shape.quad(a[1], b[1], b[2], a[2], team.hull, { away });
    }
    const y = [back.deck - 0.025, front.deck - 0.025];
    shape.quad([back.x, y[0], back.wide * 0.95], [front.x, y[1], front.wide * 0.95],
      [front.x, y[1], -front.wide * 0.95], [back.x, y[0], -back.wide * 0.95], '#D0A46A');
  }
  const stern = [outline(SECTIONS[0], -1), outline(SECTIONS[0], 1)];
  shape.quad(stern[0][0], stern[1][0], stern[1][1], stern[0][1], '#5A3B22', { away: [0, 0.1, 0] });
  shape.quad(stern[0][1], stern[1][1], stern[1][2], stern[0][2], team.hull, { away: [0, 0.1, 0] });
  shape.at([-0.39, 0.18, 0], (s) => s.box([0.2, 0.12, 0.23], team.hull, { top: '#D0A46A' }));
}

function sail(shape, { x, low, high, wide, narrow, belly, color }) {
  const columns = 4;
  const rows = 2;
  const point = (i, j) => {
    const u = (i / columns) * 2 - 1;
    const v = j / rows;
    const round = belly * (1 - u * u) * Math.sin((0.2 + v * 0.75) * Math.PI);
    return [x + 0.02 + round, low + (high - low) * v, u * (wide + (narrow - wide) * v)];
  };
  for (let i = 0; i < columns; i += 1) {
    for (let j = 0; j < rows; j += 1) {
      shape.sheet(point(i, j), point(i, j + 1), point(i + 1, j + 1), point(i + 1, j), shade(color, j ? 0.06 : -0.02));
    }
  }
}

/** A Ship one unit long, with the bow towards x. */
function shipGeometry(team) {
  const colors = TEAMS[team];
  const shape = new Shape();
  shape.at([0, 0, 0], (model) => {
    hull(model, colors);
    model.bar([-0.05, 0.12, 0], [-0.05, 0.84, 0], 0.028, '#6B4A2B');
    model.bar([0.26, 0.12, 0], [0.26, 0.64, 0], 0.024, '#6B4A2B');
    model.bar([0.44, 0.2, 0], [0.66, 0.3, 0], 0.022, '#6B4A2B');
    sail(model, { x: -0.05, low: 0.31, high: 0.71, wide: 0.23, narrow: 0.17, belly: 0.11, color: colors.sail });
    sail(model, { x: 0.26, low: 0.29, high: 0.55, wide: 0.16, narrow: 0.12, belly: 0.08, color: colors.sail });
    model.triangle([-0.05, 0.84, 0], [-0.22, 0.79, 0], [-0.05, 0.75, 0], colors.flag);
    model.triangle([-0.05, 0.75, 0], [-0.22, 0.79, 0], [-0.05, 0.84, 0], colors.flag);
    model.at([-0.01, 0.012, 0], (s) => s.ring(14, 0.5, 0.62, 0, '#FFFFFF'), { scale: [1, 1, 0.42] });
  }, { scale: LENGTH });
  return shape.geometry();
}

function hullBar(material) {
  const group = new Group();
  const part = (size, color) => {
    const shape = new Shape().box(size, color);
    const mesh = new Mesh(shape.geometry(), material);
    group.add(mesh);
    return mesh;
  };
  part([0.05, 0.0082, 0.005], COLORS.ink).position.y = -0.0041;
  const left = part([0.046, 0.0056, 0.0066], '#5FAE6B');
  const lost = part([0.046, 0.0056, 0.0062], COLORS.red);
  left.position.y = -0.0028;
  lost.position.y = -0.0028;
  return { group, left, lost };
}

const turnBetween = (from, to) => Math.atan2(-(to.z - from.z), to.x - from.x);

export class Ships {
  constructor(cells, frame) {
    this.cells = cells;
    this.frame = frame;
    this.object = new Group();
    this.material = new MeshLambertMaterial({ vertexColors: true });
    this.fleet = {};
    this.time = 0;
    /** The Ship a screen is looking from: it is hidden, or it would cover the view. */
    this.aboard = null;
    Object.keys(TEAMS).forEach((team, i) => {
      const body = new Group();
      const mesh = new Mesh(shipGeometry(team), this.material);
      body.add(mesh);
      this.object.add(body);
      this.fleet[team] = {
        body, mesh, pop: new Pop(body), cell: null, from: null, to: null, along: 1, turn: 0, hull: null, sunk: 0, phase: i * 2,
      };
    });

    this.bar = hullBar(this.material);
    this.bar.pop = new Pop(this.bar.group);
    this.bar.shown = 1;
    this.object.add(this.bar.group);
  }

  /** Puts a Ship on a cell, looking towards another one. */
  place(team, cell, towards) {
    const ship = this.fleet[team];
    if (ship.cell !== cell || ship.along < 1) {
      const near = ship.body.visible && Math.hypot(
        ship.body.position.x - cell.x * CELL, ship.body.position.z - cell.z * CELL,
      ) < CELL * 0.2;
      if (near) ship.pop.show();
      else ship.pop.restart();
    }
    ship.pop.show();
    ship.sunk = 0;
    ship.cell = cell;
    ship.from = cell;
    ship.to = cell;
    ship.along = 1;
    ship.turn = turnBetween(cell, towards);
  }

  /** Moves a Ship between two neighbours; u goes from 0 to 1. */
  sail(team, from, to, u) {
    const ship = this.fleet[team];
    ship.pop.show();
    ship.from = from;
    ship.to = to;
    ship.along = u;
    ship.cell = u < 0.5 ? from : to;
    if (from !== to) ship.turn = turnBetween(from, to);
  }

  /** Sends a Ship down, bow last; at 1 it is gone. */
  sink(team, u) {
    const ship = this.fleet[team];
    ship.sunk = u;
    if (u >= 1) this.hide(team);
  }

  hide(team) {
    this.fleet[team].pop.hide();
    this.fleet[team].hull = null;
    this.fleet[team].cell = null;
  }

  /** Shows how much hull a Ship has left, from 0 to 1; null hides it. */
  hull(team, amount) {
    for (const ship of Object.values(this.fleet)) ship.hull = null;
    this.fleet[team].hull = amount;
    if (amount === null) return;
    if (!this.bar.pop.wanted) this.bar.shown = amount;
    this.bar.goal = amount;
    this.bar.team = team;
  }

  reset() {
    for (const [team, ship] of Object.entries(this.fleet)) {
      this.hide(team);
      ship.hull = null;
    }
  }

  update(dt) {
    this.time += dt;
    let barred = null;
    for (const team in this.fleet) {
      const ship = this.fleet[team];
      ship.pop.update(dt);
      ship.mesh.visible = this.aboard !== team;
      if (!ship.from) continue;
      const { body, mesh, from, to, along } = ship;
      const level = this.cells.levelOf(from) + (this.cells.levelOf(to) - this.cells.levelOf(from)) * along;
      const bob = Math.sin(this.time * 2.1 + ship.phase);
      const x = from.x + (to.x - from.x) * along;
      const z = from.z + (to.z - from.z) * along;
      body.position.set(x * CELL, level - 0.001 + bob * 0.0005 - ship.sunk * 0.062, z * CELL);
      body.scale.setScalar(Math.max(1e-4, ship.pop.size * this.frame.presence(x, z)));
      let gap = (ship.turn - mesh.rotation.y) % (Math.PI * 2);
      if (gap > Math.PI) gap -= Math.PI * 2;
      if (gap < -Math.PI) gap += Math.PI * 2;
      mesh.rotation.y += gap * (1 - Math.exp(-dt * 9));
      mesh.rotation.x = Math.sin(this.time * 1.6 + ship.phase) * 0.045;
      mesh.rotation.z = ship.sunk * 0.85;
      if (ship.hull !== null) barred = ship;
    }

    const { bar } = this;
    if (barred) bar.pop.show();
    else bar.pop.hide();
    bar.pop.update(dt);
    if (barred) {
      bar.group.position.copy(barred.body.position);
      bar.group.position.y += LENGTH * 0.84 + 0.016;
      bar.shown += (bar.goal - bar.shown) * (1 - Math.exp(-dt * 7));
      const left = Math.max(0.001, bar.shown);
      const gone = Math.max(0.001, 1 - left);
      bar.left.scale.x = left;
      bar.left.position.x = -0.023 * (1 - left);
      bar.lost.scale.x = gone;
      bar.lost.position.x = 0.023 * (1 - gone);
    }
  }

  snapshot() {
    const seen = {};
    for (const [team, { pop, cell, turn, hull: amount }] of Object.entries(this.fleet)) {
      if (pop.wanted) seen[team] = [cell.q, cell.r, Math.round(turn * 100) / 100, amount];
    }
    return seen;
  }
}
