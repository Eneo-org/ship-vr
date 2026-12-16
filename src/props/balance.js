// A pair of scales next to the sea: the rounds of a few more Clues against the rounds
// of trying the cells. One coin is one round.

import {
  DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial,
} from '../three.js';
import { Board, label, plank } from '../stage/board.js';
import { COLORS } from '../stage/look.js';
import { Shape } from '../stage/shape.js';
import { shipGeometry } from '../stage/ships.js';
import { discard } from '../stage/discard.js';

const ARM = 0.15;
const HEIGHT = 0.31;
const HANG = 0.15;
const PAN = 0.066;
const COIN = { radius: 0.0135, thick: 0.0034, perStack: 14 };
/** Difference in rounds that tips the beam all the way. */
const FULL_TILT = 17;

function columnGeometry() {
  const shape = new Shape();
  shape.column(12, 0.085, 0.07, 0.016, COLORS.woodDark, { cap: COLORS.wood });
  shape.at([0, 0.016, 0], (s) => s.column(12, 0.04, 0.02, 0.03, COLORS.brass));
  shape.at([0, 0.04, 0], (s) => s.column(8, 0.009, 0.007, HEIGHT - 0.03, COLORS.brass));
  shape.at([0, HEIGHT + 0.02, 0], (s) => s.ball(0.015, COLORS.brass));
  return shape.geometry();
}

function beamGeometry() {
  const shape = new Shape();
  shape.bar([-ARM, 0, 0], [ARM, 0, 0], 0.011, COLORS.brass);
  for (const x of [-ARM, 0, ARM]) shape.at([x, 0, 0], (s) => s.ball(0.0095, '#B98325'));
  return shape.geometry();
}

function panGeometry() {
  const shape = new Shape();
  shape.at([0, -HANG, 0], (s) => {
    s.column(14, PAN * 0.6, PAN, 0.012, COLORS.brass, { cap: '#C48F2E', floor: true });
  });
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI * 2 + Math.PI / 2;
    shape.bar([Math.cos(angle) * PAN * 0.95, -HANG + 0.012, Math.sin(angle) * PAN * 0.95], [0, 0, 0], 0.0026, COLORS.rope);
  }
  return shape.geometry();
}

/** A pile of at most `perStack` coins in every stack: a stack of the left pan is one Clue. */
function coinPlace(i, matrix) {
  const stack = Math.floor(i / COIN.perStack);
  const angle = (stack / 5) * Math.PI * 2 + 0.3;
  const reach = PAN * 0.58;
  const wobble = ((i * 37) % 7) / 7 - 0.5;
  return matrix.makeTranslation(
    Math.cos(angle) * reach + wobble * 0.0012,
    -HANG + 0.012 + (i % COIN.perStack) * COIN.thick,
    Math.sin(angle) * reach + wobble * 0.0014,
  );
}

export function createBalance() {
  const object = new Group();

  const material = new MeshLambertMaterial({ vertexColors: true });
  const beam = new Mesh(beamGeometry(), material);
  beam.position.y = HEIGHT;
  object.add(new Mesh(columnGeometry(), material), beam);

  const coin = new Shape().column(10, COIN.radius, COIN.radius, COIN.thick * 0.86, '#D8D8D8', { cap: '#FFFFFF' }).geometry();
  const pans = {};
  const matrix = new Matrix4();
  // Green like the bottles the Clues travel in, gold like the Treasure.
  for (const [name, side, color] of [['clue', -1, '#5FAF82'], ['search', 1, '#F0B93F']]) {
    const group = new Group();
    const coins = new InstancedMesh(coin, new MeshLambertMaterial({ vertexColors: true, color }), 5 * COIN.perStack);
    coins.instanceMatrix.setUsage(DynamicDrawUsage);
    for (let i = 0; i < coins.instanceMatrix.count; i += 1) coins.setMatrixAt(i, coinPlace(i, matrix));
    coins.count = 0;
    coins.frustumCulled = false;
    group.add(new Mesh(panGeometry(), material), coins);
    object.add(group);
    pans[name] = { side, group, coins, name: '' };
  }

  const board = new Board({ width: 0.34, height: 0.1, units: 680 });
  board.object.position.set(0, 0.062, 0.115);
  board.object.rotation.x = -0.35;
  object.add(board.object);

  // The race: a rival sails towards its flag while the threshold goes up.
  const race = new Group();
  const track = new Shape();
  track.box([0.3, 0.004, 0.034], COLORS.paperEdge);
  for (let i = 0; i < 9; i += 1) track.at([-0.12 + i * 0.03, 0.004, 0], (s) => s.box([0.014, 0.0008, 0.0035], COLORS.red));
  track.at([-0.138, 0.004, 0], (s) => {
    s.column(6, 0.0016, 0.0013, 0.06, COLORS.woodDark);
    s.triangle([0, 0.06, 0], [0, 0.038, 0], [0.03, 0.049, 0], COLORS.red);
    s.triangle([0.03, 0.049, 0], [0, 0.038, 0], [0, 0.06, 0], COLORS.red);
  });
  const rival = new Mesh(shipGeometry('red'), material);
  rival.rotation.y = Math.PI;
  rival.position.set(0.125, 0.004, 0);
  race.add(new Mesh(track.geometry(), material), rival);
  race.position.set(0, 0, 0.2);
  race.visible = false;
  object.add(race);

  const both = [pans.clue, pans.search];
  let tilt = 0;
  let stale = true;

  return {
    object,

    names(clue, search) {
      pans.clue.name = clue;
      pans.search.name = search;
      stale = true;
    },

    /** How many coins, that is rounds, are on a pan: "clue" or "search". */
    load(name, coins) {
      if (pans[name].coins.count === coins) return;
      pans[name].coins.count = coins;
      stale = true;
    },

    /** How close the rival is to winning, from 0 to 1. */
    rival(u) {
      race.visible = true;
      rival.position.x = 0.125 - 0.2 * u;
    },

    update(dt) {
      const difference = pans.clue.coins.count - pans.search.coins.count;
      const goal = Math.max(-1, Math.min(1, difference / FULL_TILT)) * 0.3;
      tilt += (goal - tilt) * (1 - Math.exp(-dt * 4));
      beam.rotation.z = tilt;
      for (const pan of both) {
        pan.group.position.set(pan.side * ARM * Math.cos(tilt), HEIGHT + pan.side * ARM * Math.sin(tilt), 0);
      }
      if (!stale) return;
      stale = false;
      board.draw((context, width, height) => {
        plank(context, width, height);
        context.fillStyle = COLORS.brass;
        context.fillRect(width / 2 - 2, 24, 4, height - 48);
        for (const { side, name, coins } of both) {
          const x = width / 2 + (side * width) / 4;
          label(context, name, x, 62, 44, '#F3DFB4');
          label(context, String(coins.count), x, 136, 88, '#FFFFFF');
        }
      });
    },

    dispose() {
      discard(object);
    },
  };
}
