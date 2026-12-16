// Route planning: the same trip searched in two ways, then sailed with the wind of every round.

import { findRoute } from '../logic/route.js';
import { landings } from '../logic/sea.js';
import { settle } from '../stage/script.js';
import { cellsOf, sailRoute } from './common.js';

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

export default {
  id: 'route',

  plan({ sea, wind, from, start, to }) {
    const query = { from: sea.at(...from), round: start, targets: landings(sea, to) };
    const spread = findRoute(sea, wind, query);
    const guided = findRoute(sea, wind, { ...query, guided: true });
    return {
      spread,
      guided,
      numbers: { spread: spread.explored.length, guided: guided.explored.length, rounds: guided.rounds },
    };
  },

  enter(stage, { plan: { guided }, wind, start }) {
    const path = cellsOf(guided);
    stage.ships.place('ours', path[0], path[1]);
    stage.markers.flag('goal', path[path.length - 1]);
    stage.wind.show(wind.at(start));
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

    wind(stage, { plan: { guided }, wind, start }, script) {
      script.at(0.1, () => {
        forget(stage, guided);
        stage.lines.route('route', cellsOf(guided));
      });
      sailRoute(stage, script, {
        path: guided.path,
        wind,
        time: 0.8,
        pace: 0.36,
        onRound: (round) => {
          stage.signpost.set(0, 'Rounds', round - start);
          stage.signpost.set(1, '', null);
        },
      });
    },
  },
};
