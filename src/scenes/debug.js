// Debug mode: our Ship checks the Archipelago that hosts it, and reports what does not add up.

import { holds } from '../logic/clues.js';
import { obstacle } from '../logic/sight.js';
import { settle } from '../stage/script.js';

const fleetOf = ({ sea, ours, hidden, seen }) => [ours, hidden, seen].map((cell) => sea.at(...cell));

export default {
  id: 'debug',

  /** Where the Island stops the ray: at its shore, about one cell radius before its centre. */
  plan(state) {
    const [from, to] = fleetOf(state);
    const { along } = obstacle(state.sea, from, to);
    return { shore: along - 1.12 / Math.hypot(to.x - from.x, to.z - from.z) };
  },

  enter(stage, state) {
    const [us, red, dark] = fleetOf(state);
    const { sea } = state;
    state.possible.forEach((cell) => stage.cells.weigh(cell, 1));
    stage.ships.place('ours', us, dark);
    // Along the shore: a Ship is longer than its cell.
    stage.ships.place('red', red, sea.at(red.q, red.r + 1));
    stage.ships.place('dark', dark, sea.at(dark.q - 1, dark.r + 1));
    stage.zoom([us, red, dark], 2);
  },

  steps: {
    sight(stage, state, script) {
      const [us, red, dark] = fleetOf(state);
      const { shore } = state.plan;
      stage.lines.ray('seen', us, dark, { start: 0.1, end: 0.88, reach: 0 });
      stage.lines.ray('hidden', us, red, { color: 'red', start: 0.1, end: shore, reach: 0 });
      script.tween(0.3, 0.8, (u) => stage.lines.reach('seen', settle(u)));
      script.tween(1.4, 0.6, (u) => stage.lines.reach('hidden', settle(u)));
      script.at(2, () => stage.lines.barrier('stop', us, red, shore));
    },

    leak(stage, state, script) {
      const [us, red] = fleetOf(state);
      stage.lines.leap('leak', us, red, { reach: 0 });
      script.tween(0.3, 1, (u) => stage.lines.reach('leak', u));
      script.at(1.3, () => stage.markers.alert('first', red));
      stage.suggestView(us, red);
    },

    hull(stage, state, script) {
      const [, , dark] = fleetOf(state);
      for (const name of ['seen', 'hidden', 'stop', 'leak']) stage.lines.erase(name);
      stage.markers.calm('first');
      stage.ships.hull('dark', 1);
      script.at(1.4, () => stage.ships.hull('dark', 0.6));
      script.at(2.1, () => stage.markers.alert('second', dark, 0.092));
    },

    islands(stage, { sea, possible, clues, crossed }, script) {
      const [first, second] = crossed.map((id) => clues[id]);
      let left = possible.length;
      const count = () => stage.signpost.set(1, 'Cells', left);
      const sink = (cells) => (cell, i) => {
        stage.cells.exclude(cell);
        left -= 1;
        if (i % 8 === 0 || i === cells.length - 1) count();
      };
      const inFirst = possible.filter((cell) => holds(first, cell));
      const outside = possible.filter((cell) => !holds(first, cell));

      // The two Clues reach every side of the sea.
      stage.zoom();
      stage.ships.hull('dark', null);
      stage.markers.calm('second');
      for (const team of ['ours', 'red', 'dark']) stage.ships.hide(team);
      count();
      stage.lines.border('one', sea.cells.filter((cell) => holds(first, cell)), { reach: 0 });
      stage.lines.border('two', sea.cells.filter((cell) => holds(second, cell)), { color: 'ink', reach: 0 });

      script.tween(0.3, 1, (u) => stage.lines.reach('one', u));
      script.each(1.4, 0.9, outside, sink(outside));
      script.tween(2.7, 1.2, (u) => stage.lines.reach('two', u));
      script.each(4, 0.7, inFirst, sink(inFirst));
      script.at(4.9, () => stage.markers.alert('first', sea.at(0, 0), 0.05));
    },
  },
};
