// The end of the match: our Ship declares on the best cell, and the Treasure is there.

import { createChest } from '../props/chest.js';
import { settle } from '../stage/script.js';
import { inWaves, sendMove, showMatch } from './common.js';

let chest = null;
let stageInUse = null;

export default {
  id: 'treasure',

  enter(stage, state) {
    showMatch(stage, state);
    stageInUse = stage;
    chest = createChest();
    chest.object.visible = false;
    stage.add(chest.object);
  },

  steps: {
    found(stage, { sea, ship, possible, round }, script) {
      sendMove(stage, script, 0.4);
      script.at(1.4, () => {
        stage.signpost.set(0, 'Round', round + 1);
        stage.signpost.set(1, 'Cells', 1);
        for (const cell of possible) if (cell !== ship) stage.cells.exclude(cell);
      });
      script.each(1.4, 1.8, inWaves(sea.cells, ship), (cell) => stage.cells.ripple(cell, 0.01));
      const place = stage.above(ship);
      script.tween(1.5, 1.3, (u) => {
        chest.object.visible = true;
        chest.object.position.set(place.x, 0.089 + 0.03 * settle(u), place.z);
        chest.object.scale.setScalar(Math.max(0.001, settle(u)));
      });
      script.tween(2.6, 0.9, (u) => chest.open(settle(u)));
    },
  },

  update(dt) {
    chest.update(dt);
  },

  exit() {
    stageInUse.remove(chest.object);
    chest.dispose();
    chest = null;
  },
};
