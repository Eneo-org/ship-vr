// A stretch of the match between two topics: our Ship sails, one press for every round, then
// moors and gets its Clue.

import { findFirstIsland, findRoute } from '../logic/route.js';
import { landings } from '../logic/sea.js';
import { momentOf } from '../logic/match.js';
import { STAY_ROUNDS } from '../logic/stopping.js';
import { settle } from '../stage/script.js';
import {
  cellsOf, sailRound, send, showMatch, showWind,
} from './common.js';

export default {
  id: 'voyage',
  topic: false,
  byRound: ['sail', 'moor'],

  /** The whole route is planned; the scene may stop on the way, at `until`. */
  plan({
    sea, wind, ship, round, island, to, until,
  }) {
    const start = { from: ship, round };
    const destination = !to && island === undefined ? findFirstIsland(sea, wind, start) : null;
    const route = destination?.route ?? findRoute(sea, wind, {
      ...start, targets: to ? [sea.at(...to)] : landings(sea, island),
    });
    const stop = until ? route.path.findIndex(({ cell }) => cell === sea.at(...until)) : route.path.length - 1;
    if (stop < 0) throw new Error(`The route never passes by (${until})`);
    const path = route.path.slice(0, stop + 1);
    const last = path[stop];
    return {
      island: destination?.island ?? island,
      route,
      path,
      last,
      presses: { sail: last.round - round },
      numbers: { start: round, arrival: last.round, answer: last.round + STAY_ROUNDS },
    };
  },

  /** What the voyage changes in the match: the round, the place and the Islands visited. */
  after(state) {
    const { last, numbers } = state.plan;
    return momentOf(state, {
      round: state.moor ? numbers.answer : last.round,
      ship: [last.cell.q, last.cell.r],
      visited: state.moor ? [...state.visited, state.plan.island] : state.visited,
    });
  },

  enter(stage, state) {
    const { plan, sea } = state;
    showMatch(stage, state);
    if (plan.path.length > 1) stage.ships.place('ours', state.ship, plan.path[1].cell);
    showWind(stage, { path: plan.path, wind: state.wind }, state.round);
    stage.zoom([...cellsOf(plan.route), ...(sea.islands.get(plan.island) ?? [])]);
  },

  steps: {
    /** Where the Ship is and where it goes; no round passes yet. */
    plan(stage, { plan }, script) {
      stage.lines.route('plan', cellsOf(plan.route), { reach: 0 });
      script.tween(0.2, 0.9, (u) => stage.lines.reach('plan', settle(u)));
    },

    sail(stage, { plan, wind, round }, script, part) {
      sailRound(stage, script, { path: plan.path, wind }, round + part);
      if (plan.last === plan.route.path[plan.route.path.length - 1] && round + part + 1 === plan.last.round) {
        script.at(1.1, () => stage.lines.erase('plan'));
      }
    },

    moor(stage, { plan, wind }, script) {
      const { cell } = plan.last;
      const shore = cell.neighbors.find((next) => next && next.island === plan.island);
      send(stage, script, {
        kind: 'move', time: 0.2, length: 0.7, from: () => stage.above(cell, 0.04), to: () => stage.above(shore, 0.02), flight: { arc: 0.07, spin: 0.4 },
      });
      script.at(1.1, () => {
        stage.signpost.set(0, 'Round', plan.numbers.answer);
        showWind(stage, { path: plan.path, wind }, plan.numbers.answer);
      });
      send(stage, script, {
        kind: 'bottle', time: 1.2, length: 1, from: () => stage.above(shore, 0.02), to: () => stage.above(cell, 0.03), flight: { arc: 0.12 },
      });
      script.each(2, 0.5, cell.neighbors.filter(Boolean), (next) => stage.cells.ripple(next));
    },
  },
};
