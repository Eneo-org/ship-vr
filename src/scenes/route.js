// Route planning with A*, then the place where the wind matters.

import { findRoute } from '../logic/route.js';
import { landings } from '../logic/sea.js';
import { cellsOf, exploreRoute, sailRound, showWind } from './common.js';

/** Rounds played one by one around the turn. */
const TURN_ROUNDS = 2;

function forget(stage, route) {
  for (const cell of route.explored) {
    stage.cells.exclude(cell);
    stage.cells.mark(cell, null);
  }
  stage.lines.erase('route');
}

/** The first stop of a route where the wind closes the way straight on, and the route turns. */
function firstTurn({ path }, wind) {
  return path.findIndex(({ cell, round }, i) => {
    if (i === 0 || i === path.length - 1) return false;
    const heading = path[i - 1].cell.neighbors.indexOf(cell);
    return heading === wind.closed(round) && cell.neighbors.indexOf(path[i + 1].cell) !== heading;
  });
}

export default {
  id: 'route',
  byRound: ['turn'],

  plan({
    sea, wind, from, start, to,
  }) {
    const guided = findRoute(sea, wind, {
      from: sea.at(...from), round: start, targets: landings(sea, to), guided: true,
    });
    const turn = firstTurn(guided, wind);
    return {
      guided,
      turn,
      presses: { turn: TURN_ROUNDS },
      numbers: {
        guided: guided.explored.length, rounds: guided.rounds, turn: guided.path[turn].round,
      },
    };
  },

  enter(stage, { plan: { guided } }) {
    const path = cellsOf(guided);
    stage.ships.place('ours', path[0], path[1]);
    stage.markers.flag('goal', path[path.length - 1]);
    stage.signpost.set(0, 'Explored', 0);
  },

  steps: {
    astar(stage, { plan: { guided } }, script) {
      exploreRoute(stage, script, 1, 1.8, guided);
    },

    /** Close to the place where the straight way is about to be closed. */
    wind(stage, { plan: { guided, turn }, wind }) {
      const path = cellsOf(guided);
      forget(stage, guided);
      stage.lines.route('route', path);
      stage.zoom(path.slice(turn - 1, turn + 3), 2);
      stage.ships.place('ours', path[turn - 1], path[turn]);
      stage.signpost.set(0, 'Round', guided.path[turn - 1].round);
      stage.signpost.set(1, '', null);
      showWind(stage, { path: guided.path, wind }, guided.path[turn - 1].round);
    },

    turn(stage, { plan: { guided, turn }, wind }, script, part) {
      sailRound(stage, script, { path: guided.path, wind }, guided.path[turn - 1].round + part);
    },
  },
};
