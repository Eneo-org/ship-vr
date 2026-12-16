// A stretch of the match between two topics: our Ship sails, moors, waits for a Clue.

import { findRoute } from '../logic/route.js';
import { landings } from '../logic/sea.js';
import { momentOf } from '../logic/match.js';
import { STAY, STAY_ROUNDS } from '../logic/stopping.js';
import {
  cellsOf, sailRoute, send, showMatch,
} from './common.js';

export default {
  id: 'voyage',
  topic: false,

  /** The whole route is planned; the scene may stop on the way, at `until`. */
  plan({ sea, wind, ship, round, island, to, until }) {
    const targets = to ? [sea.at(...to)] : landings(sea, island);
    const route = findRoute(sea, wind, { from: ship, round, targets });
    const stop = until ? route.path.findIndex(({ cell }) => cell === sea.at(...until)) : route.path.length - 1;
    if (stop < 0) throw new Error(`The route never passes by (${until})`);
    const path = route.path.slice(0, stop + 1);
    const last = path[stop];
    return {
      route, path, last, numbers: { start: round, arrival: last.round, answer: last.round + STAY_ROUNDS },
    };
  },

  /** What the voyage changes in the match: the round, the place and the Islands visited. */
  after(state) {
    const { last, numbers } = state.plan;
    return momentOf(state, {
      round: state.moor ? numbers.answer : last.round,
      ship: [last.cell.q, last.cell.r],
      visited: state.moor ? [...state.visited, state.island] : state.visited,
    });
  },

  enter(stage, state) {
    const { path } = state.plan;
    showMatch(stage, state);
    stage.cells.mark(state.sea.treasure, null);
    if (path.length > 1) stage.ships.place('ours', state.ship, path[1].cell);
    stage.wind.show(state.wind.at(state.round));
  },

  steps: {
    sail(stage, { plan, wind }, script) {
      stage.lines.route('plan', cellsOf(plan.route), { reach: 0 });
      script.tween(0.3, 0.7, (u) => stage.lines.reach('plan', u));
      const arrival = sailRoute(stage, script, {
        path: plan.path,
        wind,
        time: 1.2,
        onRound: (round) => stage.signpost.set(0, 'Round', round),
      });
      if (plan.last === plan.route.path[plan.route.path.length - 1]) {
        script.at(arrival + 0.4, () => stage.lines.erase('plan'));
      }
    },

    moor(stage, { plan, island, wind }, script) {
      const { cell, round } = plan.last;
      const shore = cell.neighbors.find((next) => next && next.island === island);
      const pace = 0.5;
      for (let i = 1; i <= STAY_ROUNDS; i += 1) {
        script.at(i * pace, () => {
          stage.signpost.set(0, 'Round', round + i);
          stage.wind.show(wind.at(round + i));
        });
      }
      for (const before of [STAY.moor, STAY.moor + STAY.ask + STAY.wait]) {
        send(stage, script, {
          kind: 'move',
          time: before * pace,
          length: pace,
          from: () => stage.above(cell, 0.04),
          to: () => stage.above(shore, 0.02),
          flight: { arc: 0.04, spin: 0.4 },
        });
      }
      send(stage, script, {
        kind: 'bottle',
        time: STAY_ROUNDS * pace,
        length: 1,
        from: () => stage.above(shore, 0.02),
        to: () => stage.above(cell, 0.03),
        flight: { arc: 0.08 },
      });
      script.each(STAY_ROUNDS * pace, 0.6, cell.neighbors.filter(Boolean), (next) => stage.cells.ripple(next));
    },
  },
};
