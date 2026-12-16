// Route planning: the same trip searched in two ways, then the place where the wind matters.

import { findRoute } from '../logic/route.js';
import { landings } from '../logic/sea.js';
import { settle } from '../stage/script.js';
import { cellsOf, sailRound, showWind } from './common.js';

/** Rounds played one by one around the turn. */
const TURN_ROUNDS = 2;

/** Shows a search cell by cell, with its counter, and then the route it found. */
function explore(stage, script, time, length, route) {
  const count = route.explored.length;
  script.each(time, length, route.explored, (cell, i) => {
    stage.cells.explore(cell);
    stage.cells.ripple(cell, 0.005);
    if (i % 6 === 0 || i === count - 1) stage.signpost.set(0, 'Explored', i + 1);
  });
  script.at(time + length + 0.2, () => {
    stage.lines.route('route', cellsOf(route), { reach: 0 });
    stage.signpost.set(1, 'Rounds', route.rounds);
  });
  script.tween(time + length + 0.3, 1.1, (u) => stage.lines.reach('route', settle(u)));
}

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
    const query = { from: sea.at(...from), round: start, targets: landings(sea, to) };
    const spread = findRoute(sea, wind, query);
    const guided = findRoute(sea, wind, { ...query, guided: true });
    const turn = firstTurn(guided, wind);
    return {
      spread,
      guided,
      turn,
      presses: { turn: TURN_ROUNDS },
      numbers: {
        spread: spread.explored.length, guided: guided.explored.length, rounds: guided.rounds, turn: guided.path[turn].round,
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
    dijkstra(stage, { plan: { spread } }, script) {
      explore(stage, script, 0.8, 4.2, spread);
    },

    astar(stage, { plan: { spread, guided } }, script) {
      script.at(0.1, () => {
        forget(stage, spread);
        stage.signpost.set(0, 'Explored', 0);
        stage.signpost.set(1, 'Rounds', null);
      });
      explore(stage, script, 1, 1.8, guided);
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
