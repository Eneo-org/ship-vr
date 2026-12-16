// Safe Clues: what other Ships give us, and what we inherit from the ones we sink, can hold
// anything. Every such Clue is checked before it reaches the brain, and one that does harm all
// the same is put aside while the history is applied again without it.

import { createCrate, createGate } from '../props/gate.js';
import { CELL } from '../stage/look.js';
import { randomizer } from '../stage/shape.js';
import { settle, smooth } from '../stage/script.js';
import { inWaves, send, showMatch } from './common.js';

/** How many cells of the sea the harmful message spoils. */
const SPOILED = 70;

let gate = null;
let crate = null;

/** A bottle that goes from a place to another, both given as functions. */
function carry(stage, script, time, length, from, to, ease, flight) {
  send(stage, script, {
    kind: 'bottle', time, length, from, to, ease, flight,
  });
}

export default {
  id: 'safe',

  plan({
    sea, possible, giver, sunk, post,
  }) {
    const random = randomizer(9);
    const spoiled = sea.candidates
      .map((cell) => ({ cell, key: random() }))
      .sort((a, b) => a.key - b.key)
      .slice(0, SPOILED)
      .map(({ cell }) => cell);
    return {
      spoiled,
      lost: sea.candidates.filter((cell) => !possible.includes(cell)),
      giver: sea.at(...giver),
      sunk: sea.at(...sunk),
      post: sea.at(...post),
    };
  },

  enter(stage, state) {
    const { giver, sunk, post } = state.plan;
    showMatch(stage, state);
    stage.ships.place('ours', state.ship, post);
    stage.ships.place('dark', giver, state.ship);
    gate = createGate();
    gate.object.position.set(post.x * CELL, 0.008, post.z * CELL);
    gate.face(giver.x - post.x, giver.z - post.z);
    stage.add(gate.object, { onSea: true });
    crate = createCrate();
    stage.put(crate.object, 'crate');
    stage.add(crate.object);
    stage.zoom([state.ship, giver, sunk, post]);
  },

  steps: {
    given(stage, { plan: { giver, post } }, script) {
      const fromGiver = () => stage.above(giver, 0.04);
      const front = () => stage.between(post, giver, 0.16, 0.014);
      carry(stage, script, 0.3, 1.1, fromGiver, front, settle, { stay: true });
      stage.lines.beam('far', post, { ux: 0.55, uz: -0.83, length: 60 }, { reach: 0 });
      script.tween(1.6, 0.9, (u) => stage.lines.reach('far', u));
      script.at(2.6, () => gate.verdict('refused'));
      carry(stage, script, 3, 0.9, front, () => stage.between(post, giver, 0.66, 0), smooth, { arc: 0.14, spin: -2 });
      script.tween(3, 0.5, (u) => stage.lines.reach('far', 1 - u));
      script.at(3.6, () => stage.lines.erase('far'));
    },

    inherited(stage, { ship, plan: { sunk, post } }, script) {
      const front = () => stage.between(post, sunk, 0.2, 0.014);
      gate.verdict('waiting');
      stage.ships.place('red', sunk, ship);
      stage.ships.hull('red', 0.3);
      send(stage, script, {
        kind: 'ball', time: 0.7, length: 0.5, from: () => stage.above(ship, 0.02), to: () => stage.above(sunk, 0.015), flight: { arc: 0.07 },
      });
      script.at(1.2, () => {
        stage.ships.hull('red', 0);
        sunk.neighbors.filter(Boolean).forEach((cell) => stage.cells.ripple(cell, 0.007));
      });
      script.tween(1.6, 1.1, (u) => stage.ships.sink('red', u));
      carry(stage, script, 2.4, 1.1, () => stage.above(sunk, 0), front, smooth, { stay: true, arc: 0.06 });
      script.at(3.7, () => gate.verdict('accepted'));
      carry(stage, script, 4.1, 0.9, front, () => stage.above(ship, 0.02), smooth, { arc: 0.05 });
      script.at(5, () => {
        gate.verdict('waiting');
        ship.neighbors.filter(Boolean).forEach((cell) => stage.cells.ripple(cell, 0.005));
      });
    },

    numbers() {
      gate.verdict('refused');
      gate.rain(true);
    },

    quarantine(stage, { sea, ship, plan }, script) {
      const { giver, post } = plan;
      const front = () => stage.between(post, giver, 0.2, 0.014);
      gate.rain(false);
      gate.verdict('waiting');
      carry(stage, script, 0.3, 0.9, () => stage.above(giver, 0.04), front, settle, { stay: true });
      script.at(1.3, () => gate.verdict('accepted'));
      carry(stage, script, 1.7, 0.9, front, () => stage.above(ship, 0.02), smooth, { arc: 0.05 });
      // The harm spreads, and the view opens to the whole sea.
      script.at(2.7, () => stage.zoom());
      script.each(2.9, 1, inWaves(plan.spoiled, ship), (cell, i) => {
        if (i % 3 === 0) stage.cells.exclude(cell);
        else stage.cells.weigh(cell, i % 3 === 1 ? 8 : 64);
        stage.cells.ripple(cell, 0.014);
      });
      script.at(3.9, () => stage.markers.alert('first', ship));
      script.at(4.2, () => crate.open(true));
      carry(stage, script, 4.5, 1.3, () => stage.above(ship, 0.04), () => {
        const { x, z } = crate.object.position;
        return { x, y: 0.05, z };
      }, smooth, { arc: 0.18 });
      script.at(5.9, () => {
        crate.open(false);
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
    crate.update(dt);
  },

  exit() {
    gate.dispose();
    crate.dispose();
    gate = null;
    crate = null;
  },
};
