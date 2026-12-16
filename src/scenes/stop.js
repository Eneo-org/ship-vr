// When to stop collecting Clues: the cost of another Clue against the cost of trying the cells.

import {
  nextClue, RACE_THRESHOLD, THRESHOLD, tryCells,
} from '../logic/stopping.js';
import { createBalance } from '../props/balance.js';
import { settle, smooth } from '../stage/script.js';
import { cellsOf, showMatch } from './common.js';

let balance = null;
let stageInUse = null;

/** Puts coins on a pan, one round each, over a stretch of time. */
function pour(script, time, length, pan, from, to) {
  script.tween(time, length, (u) => balance.load(pan, Math.round(from + (to - from) * u)));
}

export default {
  id: 'stop',

  plan({
    sea, wind, ship, round, visited, possible, weights,
  }) {
    const clue = nextClue(sea, wind, { from: ship, round, visited });
    const search = tryCells(sea, wind, { from: ship, round, cells: possible, weights });
    const trying = Math.round(search.rounds);
    return {
      clue,
      order: search.order,
      numbers: {
        clue: clue.rounds,
        trying,
        cells: possible.length,
        threshold: THRESHOLD,
        race: RACE_THRESHOLD,
        limit: THRESHOLD * clue.rounds,
        raceLimit: RACE_THRESHOLD * clue.rounds,
      },
    };
  },

  enter(stage, state) {
    showMatch(stage, state);
    stageInUse = stage;
    balance = createBalance();
    stage.put(balance.object, 'balance');
    stage.add(balance.object);
    const { clue, order } = state.plan;
    stage.lines.route('clue', cellsOf(clue.route), { reach: 0 });
    stage.lines.route('search', [state.ship, ...order], { color: 'gold', reach: 0, dotted: true });
  },

  steps: {
    compare(stage, { plan: { numbers } }, script) {
      balance.names('Next Clue', 'Search');
      script.tween(0.5, 0.9, (u) => stage.lines.reach('clue', settle(u)));
      pour(script, 0.6, 1, 'clue', 0, numbers.clue);
      script.tween(2, 2.4, (u) => stage.lines.reach('search', u));
      pour(script, 2, 2.4, 'search', 0, numbers.trying);
    },

    rule(stage, { plan: { numbers } }, script) {
      script.at(0.2, () => balance.names(`${numbers.threshold} Clues`, 'Search'));
      pour(script, 0.5, 1.6, 'clue', numbers.clue, numbers.limit);
      script.tween(2.6, 0.6, (u) => stage.lines.reach('search', 1 - u));
    },

    rival(stage, { plan: { numbers } }, script) {
      script.tween(0.3, 2.2, (u) => balance.rival(smooth(u)));
      pour(script, 1, 1.9, 'clue', numbers.limit, numbers.raceLimit);
      script.at(1.8, () => balance.names(`${numbers.race} Clues`, 'Search'));
      script.tween(3.2, 0.5, (u) => stage.lines.reach('clue', 1 - u));
      script.tween(3.4, 1.4, (u) => stage.lines.reach('search', u));
    },

    decide(stage, { plan: { numbers } }, script) {
      balance.names(`${numbers.threshold} Clues`, 'Search');
      pour(script, 0.4, 1.2, 'clue', 0, numbers.limit);
      pour(script, 1.8, 0.8, 'search', 0, numbers.trying);
      script.tween(2.6, 1.2, (u) => stage.lines.reach('search', u));
    },
  },

  update(dt) {
    balance.update(dt);
  },

  exit() {
    stageInUse.remove(balance.object);
    balance.dispose();
    balance = null;
  },
};
