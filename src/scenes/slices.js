// Never out of time, and the candidate set: a new Clue is checked a slice of cells per round.

import { holds } from '../logic/clues.js';
import { momentOf } from '../logic/match.js';
import { sendMove, showMatch } from './common.js';

/** A wave over one slice; every cell gets its tick and none goes down. */
function check(stage, script, time, cells) {
  script.each(time, cells.length / 42, cells, (cell) => {
    stage.cells.mark(cell, 'checked');
    stage.cells.ripple(cell, 0.006);
  });
  return time + cells.length / 42;
}

export default {
  id: 'slices',

  plan({ clues, clue, possible, perRound }) {
    const slices = [];
    for (let i = 0; i < possible.length; i += perRound) slices.push(possible.slice(i, i + perRound));
    const left = possible.filter((cell) => holds(clues[clue], cell));
    return {
      slices, left, numbers: { slice: perRound, before: possible.length, after: left.length },
    };
  },

  after: (state) => momentOf(state, { facts: [...state.facts, state.clue] }),

  enter(stage, state) {
    showMatch(stage, state);
    const { sea, clues, clue } = state;
    stage.lines.border('clue', sea.cells.filter((cell) => holds(clues[clue], cell)), { reach: 0 });
  },

  steps: {
    first(stage, { ship, plan: { slices: [slice] } }, script) {
      script.tween(0.4, 1.1, (u) => stage.lines.reach('clue', u));
      const stop = check(stage, script, 1.7, slice);
      script.at(stop + 0.1, () => stage.markers.flag('place', slice[slice.length - 1]));
      sendMove(stage, script, stop + 0.6, ship);
    },

    second(stage, { ship, plan: { slices: [, slice] } }, script) {
      script.at(0.3, () => stage.markers.unflag('place'));
      const stop = check(stage, script, 0.5, slice);
      script.at(stop + 0.1, () => stage.markers.flag('place', slice[slice.length - 1]));
      sendMove(stage, script, stop + 0.6, ship);
    },

    third(stage, { ship, plan: { slices: [, , slice], left }, possible }, script) {
      script.at(0.3, () => stage.markers.unflag('place'));
      const stop = check(stage, script, 0.5, slice);
      script.at(stop + 0.6, () => {
        for (const cell of possible) {
          stage.cells.mark(cell, null);
          if (!left.includes(cell)) stage.cells.exclude(cell);
        }
        stage.signpost.set(1, 'Cells', left.length);
      });
      sendMove(stage, script, stop + 1.4, ship);
    },

    pace(stage, { plan: { left } }, script) {
      stage.zoom(left);
      script.each(0.3, 1.4, left, (cell) => stage.cells.ripple(cell, 0.007));
      script.each(2, 0.7, left, (cell) => stage.cells.ripple(cell, 0.007));
    },
  },
};
