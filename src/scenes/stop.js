// When to stop collecting Clues: the cost of another Clue against the cost of trying the cells.

import { isLand } from '../logic/sea.js';
import { findRoute } from '../logic/route.js';
import {
  nextClue, RACE_THRESHOLD, THRESHOLD, tryCells,
} from '../logic/stopping.js';
import { createBalance } from '../props/balance.js';
import { settle, smooth } from '../stage/script.js';
import { cellsOf, showMatch } from './common.js';

let balance = null;

/** Puts coins on a pan, one round each, over a stretch of time. */
function pour(script, time, length, pan, from, to) {
  script.tween(time, length, (u) => balance.load(pan, Math.round(from + (to - from) * u)));
}

export default {
  id: 'stop',

  plan({
    sea, wind, ship, round, visited, possible, weights, rival,
  }) {
    const clue = nextClue(sea, wind, { from: ship, round, visited });
    const search = tryCells(sea, wind, { from: ship, round, cells: possible, weights });
    const beside = sea.treasure.neighbors.filter((cell) => cell && !isLand(cell) && cell.terrain !== 'rock');
    return {
      clue,
      order: search.order,
      raid: rival ? cellsOf(findRoute(sea, wind, { from: sea.at(...rival), round, targets: beside })) : [],
      numbers: {
        clue: clue.rounds,
        trying: Math.round(search.rounds),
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
    balance = createBalance();
    stage.put(balance.object, 'balance');
    stage.add(balance.object);
    const { clue, order } = state.plan;
    stage.lines.route('clue', cellsOf(clue.route), { reach: 0 });
    stage.lines.route('search', [state.ship, ...order], { color: 'gold', reach: 0, dotted: true });
  },

  steps: {
    /** The cells to try are what matters: our Ship, still far, stays out of the view. */
    compare(stage, { possible, plan: { numbers } }, script) {
      stage.zoom(possible);
      balance.names('Next Clue', 'Search');
      script.tween(0.3, 0.9, (u) => stage.lines.reach('clue', settle(u)));
      pour(script, 0.4, 1, 'clue', 0, numbers.clue);
      script.tween(1.8, 2.4, (u) => stage.lines.reach('search', u));
      pour(script, 1.8, 2.4, 'search', 0, numbers.trying);
    },

    rule(stage, { plan: { numbers } }, script) {
      script.at(0.2, () => balance.names(`${numbers.threshold} Clues`, 'Search'));
      pour(script, 0.5, 1.6, 'clue', numbers.clue, numbers.limit);
      script.tween(2.6, 0.6, (u) => stage.lines.reach('search', 1 - u));
    },

    /** A rival shows up next to the Treasure and goes for it; the place is made up, like the race. */
    rival(stage, { sea, plan: { numbers, raid } }, script) {
      stage.lines.reach('clue', 0);
      stage.zoom([sea.treasure, ...raid]);
      stage.ships.place('red', raid[0], raid[1]);
      stage.lines.route('raid', [...raid, sea.treasure], { color: 'red', dotted: true, reach: 0 });
      script.tween(0.6, 0.8, (u) => stage.lines.reach('raid', u));
      for (let i = 1; i < raid.length; i += 1) {
        script.tween(1.2 + i * 0.5, 0.5, (u) => stage.ships.sail('red', raid[i - 1], raid[i], smooth(u)));
      }
      const there = 1.7 + (raid.length - 1) * 0.5;
      script.at(there, () => stage.markers.alert('first', raid[raid.length - 1]));
      script.at(there + 0.3, () => balance.names(`${numbers.race} Clues`, 'Search'));
      pour(script, there + 0.3, 1.5, 'clue', numbers.limit, numbers.raceLimit);
      script.tween(there + 2, 1.4, (u) => stage.lines.reach('search', u));
    },

    decide(stage, { ship, possible, plan: { numbers } }, script) {
      stage.zoom([ship, ...possible]);
      balance.names(`${numbers.threshold} Clues`, 'Search');
      pour(script, 0.3, 1.2, 'clue', 0, numbers.limit);
      pour(script, 1.7, 0.8, 'search', 0, numbers.trying);
      script.tween(2.5, 1.2, (u) => stage.lines.reach('search', u));
    },
  },

  update(dt) {
    balance.update(dt);
  },

  exit() {
    balance.dispose();
    balance = null;
  },
};
