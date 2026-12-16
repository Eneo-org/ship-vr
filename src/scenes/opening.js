// The start: an untouched sea, our Ship in its corner.

import { inWaves, showMatch } from './common.js';

export default {
  id: 'opening',
  topic: false,

  enter(stage, state) {
    showMatch(stage, state);
  },

  steps: {
    welcome(stage, { sea, ship }, script) {
      script.each(0.7, 2.6, inWaves(sea.cells, ship), (cell) => stage.cells.ripple(cell, 0.008));
    },
  },
};
