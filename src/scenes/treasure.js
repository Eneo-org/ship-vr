// The end of the match: our Ship declares on the best cell, and the Treasure is there.

import { createChest } from '../props/chest.js';
import { settle } from '../stage/script.js';
import { inWaves, sendMove, showMatch } from './common.js';

/** The chest comes out larger than life, above the Ship. */
const SIZE = 1.7;

let chest = null;

export default {
  id: 'treasure',

  enter(stage, state) {
    showMatch(stage, state);
    stage.ships.place('ours', state.ship, state.sea.at(state.ship.q, state.ship.r - 1));
    stage.zoom([state.ship], 4);
    chest = createChest();
    chest.object.visible = false;
    stage.add(chest.object);
  },

  steps: {
    found(stage, { sea, ship, possible, round }, script) {
      sendMove(stage, script, 0.1, ship);
      script.at(1, () => {
        stage.signpost.set(0, 'Round', round + 1);
        stage.signpost.set(1, 'Cells', 1);
        for (const cell of possible) if (cell !== ship) stage.cells.exclude(cell);
      });
      script.each(1, 1.8, inWaves(sea.cells, ship), (cell) => stage.cells.ripple(cell, 0.008));
      const { x, z } = stage.above(ship);
      const low = stage.above(ship, 0.05).y;
      script.tween(1.1, 1.3, (u) => {
        chest.object.visible = true;
        chest.object.position.set(x, low + 0.05 * settle(u), z);
        chest.object.scale.setScalar(Math.max(0.001, SIZE * settle(u)));
      });
      script.tween(2.2, 0.9, (u) => chest.open(settle(u)));
    },
  },

  update(dt) {
    chest.update(dt);
  },

  exit() {
    chest.dispose();
    chest = null;
  },
};
