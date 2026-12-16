// Safe Clues: every message is checked before it reaches the brain, and one that does harm
// all the same is put aside while the history is applied again without it.

import { createGate } from '../props/gate.js';
import { randomizer } from '../stage/shape.js';
import { settle, smooth } from '../stage/script.js';
import {
  inWaves, send, SENDER, showMatch,
} from './common.js';

/** How many cells of the sea the harmful message spoils. */
const SPOILED = 70;

let gate = null;
let stageInUse = null;

/** A bottle between two fixed points of the table. */
function carry(script, time, length, from, to, ease, flight) {
  send(stageInUse, script, {
    kind: 'bottle', time, length, from: () => from, to: () => to, ease, flight,
  });
}

export default {
  id: 'safe',

  plan({ sea, possible }) {
    const random = randomizer(9);
    const spoiled = sea.candidates
      .map((cell) => ({ cell, key: random() }))
      .sort((a, b) => a.key - b.key)
      .slice(0, SPOILED)
      .map(({ cell }) => cell);
    return { spoiled, lost: sea.candidates.filter((cell) => !possible.includes(cell)) };
  },

  enter(stage, state) {
    showMatch(stage, state);
    stageInUse = stage;
    gate = createGate();
    stage.add(gate.object);
  },

  steps: {
    absurd(stage, { sea }, script) {
      stage.suggestCloser(sea.at(-sea.radius, 0));
      const { front } = gate.points;
      carry(script, 0.6, 1.3, SENDER, front, settle, { stay: true });
      stage.lines.beam('far', front, { ux: -0.62, uz: -0.78, length: 85 }, { reach: 0 });
      script.tween(2, 0.9, (u) => stage.lines.reach('far', u));
      script.at(3, () => gate.verdict('refused'));
      carry(script, 3.5, 1.1, front, SENDER, smooth, { arc: 0.16, spin: -2 });
      script.tween(3.5, 0.6, (u) => stage.lines.reach('far', 1 - u));
      script.at(4.2, () => stage.lines.erase('far'));
    },

    numbers(stage, { sea }) {
      stage.suggestCloser(sea.at(-sea.radius, 0));
      gate.verdict('refused');
      gate.rain(true);
    },

    quarantine(stage, { sea, plan }, script) {
      const { front, crate } = gate.points;
      const centre = stage.above(sea.at(0, 0), 0.06);
      gate.rain(false);
      gate.verdict('waiting');
      carry(script, 0.5, 1, SENDER, front, settle, { stay: true });
      script.at(1.6, () => gate.verdict('accepted'));
      carry(script, 2, 1.2, front, centre, smooth, { stay: true });
      script.each(3.2, 0.7, inWaves(plan.spoiled, sea.at(0, 0)), (cell, i) => {
        if (i % 3 === 0) stage.cells.exclude(cell);
        else stage.cells.weigh(cell, i % 3 === 1 ? 8 : 64);
        stage.cells.ripple(cell, 0.014);
      });
      script.at(3.6, () => stage.markers.alert('first', sea.at(0, 0), 0.09));
      script.at(4.1, () => gate.openCrate(true));
      carry(script, 4.3, 1.3, centre, crate, smooth, { arc: 0.15 });
      script.at(5.7, () => {
        gate.openCrate(false);
        gate.verdict('waiting');
      });
    },

    rebuild(stage, { sea, possible, weights, plan }, script) {
      script.at(0.3, () => {
        stage.markers.calm('first');
        for (const cell of sea.candidates) stage.cells.weigh(cell, 1);
        stage.signpost.set(1, 'Cells', sea.candidates.length);
      });
      script.each(1.9, 1, plan.lost, (cell) => {
        stage.cells.exclude(cell);
        stage.cells.ripple(cell, 0.004);
      });
      script.at(2.9, () => {
        possible.forEach((cell, i) => stage.cells.weigh(cell, weights[i]));
        stage.signpost.set(1, 'Cells', possible.length);
      });
    },
  },

  update(dt) {
    gate.update(dt);
  },

  exit() {
    stageInUse.remove(gate.object);
    gate.dispose();
    gate = null;
  },
};
