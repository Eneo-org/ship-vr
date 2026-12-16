// Brain and path: around the rock or across it, according to what a rock is worth.

import { findRoute } from '../logic/route.js';
import { Script, settle } from '../stage/script.js';
import { cellsOf, sailRoute } from './common.js';

/** Crossing a rock takes away half of the hull. */
const HULL_LEFT = 0.5;

let run = null;

/** Sails the way chosen by the current values, from the start. */
function sailChoice(stage, { plan, wind, start }, { penalty, rocks }) {
  const route = plan.ways.find((way) => way.penalty === penalty && way.allowed === rocks).route;
  const path = cellsOf(route);
  stage.lines.route('chosen', path, { color: route.rocks > 0 ? 'red' : 'blue', reach: 0 });
  stage.ships.place('ours', path[0], path[1]);
  stage.ships.hull('ours', 1);
  run = new Script();
  run.tween(0.1, 0.6, (u) => stage.lines.reach('chosen', settle(u)));
  sailRoute(stage, run, {
    path: route.path,
    wind,
    time: 0.8,
    pace: 0.5,
    onRound: (round) => stage.signpost.set(0, 'Rounds', round - start),
    onCell: (cell) => {
      if (cell.terrain !== 'rock') return;
      stage.ships.hull('ours', HULL_LEFT);
      cell.neighbors.filter(Boolean).forEach((next) => stage.cells.ripple(next, 0.008));
    },
  });
}

export default {
  id: 'rocks',

  plan({ sea, wind, from, start, to }) {
    const ways = [];
    for (const allowed of [0, 1]) {
      for (const penalty of [1, 3, 5, 7]) {
        ways.push({
          allowed,
          penalty,
          route: findRoute(sea, wind, {
            from: sea.at(...from), round: start, targets: [sea.at(...to)], guided: true, rocksAllowed: allowed, rockPenalty: penalty,
          }),
        });
      }
    }
    const around = ways.find((way) => way.allowed === 0).route;
    const across = ways.find((way) => way.route.rocks > 0).route;
    return {
      ways,
      around,
      across,
      numbers: { around: around.rounds, across: across.rounds, gain: around.rounds - across.rounds },
    };
  },

  enter(stage, { plan: { around }, wind, start }) {
    const path = cellsOf(around);
    stage.ships.place('ours', path[0], path[1]);
    stage.markers.flag('goal', path[path.length - 1]);
    stage.wind.show(wind.at(start));
  },

  steps: {
    ways(stage, { plan: { around, across } }, script) {
      stage.suggestCloser(around.path[0].cell);
      const [long, short] = [around, across].map(cellsOf);
      stage.lines.route('around', long, { reach: 0, shift: -0.003 });
      stage.lines.route('across', short, { color: 'red', reach: 0, shift: 0.003 });
      script.tween(0.6, 1, (u) => stage.lines.reach('around', settle(u)));
      script.at(1.6, () => stage.tags.show('high', long[2], `${around.rounds} rounds`));
      script.tween(2.2, 0.8, (u) => stage.lines.reach('across', settle(u)));
      script.at(3, () => stage.tags.show('low', short.find((cell) => cell.terrain === 'rock'), `${across.rounds} + rock`, 'red'));
    },

    penalty(stage, state, script) {
      const chosen = { penalty: 3, rocks: 1 };
      for (const name of ['around', 'across']) stage.lines.erase(name);
      for (const name of ['low', 'high']) stage.tags.hide(name);
      stage.console.offer([
        { id: 'penalty', label: 'Rock cost', options: [1, 3, 5, 7], value: chosen.penalty },
        { id: 'rocks', label: 'Rocks allowed', options: [0, 1], value: chosen.rocks },
      ], (id, value) => {
        chosen[id] = value;
        sailChoice(stage, state, chosen);
      });
      script.at(0.2, () => sailChoice(stage, state, chosen));
    },
  },

  update(dt) {
    run?.update(dt);
  },

  exit() {
    run = null;
  },
};
