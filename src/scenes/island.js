// At the start of the match, the Ship searches for the first Island it can reach.

import { findFirstIsland } from '../logic/route.js';
import { exploreRoute, showMatch } from './common.js';

export default {
  id: 'island',

  plan({ sea, wind, ship, round }) {
    const { route } = findFirstIsland(sea, wind, { from: ship, round });
    return { route, numbers: { spread: route.explored.length } };
  },

  enter(stage, state) {
    showMatch(stage, state);
    stage.signpost.set(0, 'Explored', 0);
    stage.signpost.set(1, '', null);
  },

  steps: {
    search(stage, { plan: { route } }, script) {
      exploreRoute(stage, script, 0.1, 2.8, route, true);
    },
  },
};
