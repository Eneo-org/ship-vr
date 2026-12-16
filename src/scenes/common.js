// Gestures that more than one scene makes. Scenes use these, never each other.

import { smooth } from '../stage/script.js';

/** Where the mail comes from, and where the moves of our Ship go: points of the table. */
export const SENDER = { x: -0.86, y: 0.3, z: 0.3 };
const HOST = { x: 0.1, y: 0.42, z: -0.62 };

/** The sea as our Ship knows it, with the Ship on it and the signpost telling the moment. */
export function showMatch(stage, state) {
  state.possible.forEach((cell, i) => stage.cells.weigh(cell, state.weights[i]));
  stage.ships.place('ours', state.ship, state.sea.treasure);
  stage.markers.cross(state.sea.treasure);
  stage.signpost.set(0, 'Round', state.round);
  stage.signpost.set(1, 'Cells', state.possible.length);
}

/**
 * Sends the "bottle" or the "move" from one point to another. `from` and `to` are functions,
 * called once, when it leaves: by then the cells may have changed height.
 */
export function send(stage, script, {
  kind, time, length, from, to, ease = (u) => u, flight,
}) {
  let start = null;
  let end = null;
  script.tween(time, length, (u) => {
    start ??= from();
    end ??= to();
    stage.courier.fly(kind, start, end, ease(u), flight);
  });
}

/** A move leaves the Ship: it happens every round, whatever the calculations are doing. */
export function sendMove(stage, script, time) {
  send(stage, script, {
    kind: 'move',
    time,
    length: 0.9,
    from: () => {
      const { x, y, z } = stage.ships.positionOf('ours');
      return { x, y: y + 0.03, z };
    },
    to: () => HOST,
    flight: { arc: 0.09, spin: 0.6 },
  });
}

/**
 * Sails a route round by round: the wind turns, the closed side is marked next to the Ship,
 * and a round in which that side is the way to go is spent waiting.
 * Returns the time at which the Ship arrives.
 */
export function sailRoute(stage, script, {
  path, wind, time = 0, pace = 0.62, onRound = () => {}, onCell = () => {},
}) {
  const start = path[0].round;
  const end = path[path.length - 1].round;
  const at = (round) => time + (round - start) * pace;
  let marked = null;

  const markClosed = (cell) => {
    if (marked) stage.cells.mark(marked, null);
    marked = cell && cell.terrain === 'water' ? cell : null;
    if (marked) stage.cells.mark(marked, 'closed');
  };

  let leg = 0;
  for (let round = start; round <= end; round += 1) {
    if (leg + 1 < path.length && path[leg + 1].round === round) leg += 1;
    const here = path[leg].cell;
    script.at(at(round), () => {
      onRound(round);
      stage.wind.show(wind.at(round));
      markClosed(round < end ? here.neighbors[wind.closed(round)] : null);
    });
  }
  for (let i = 1; i < path.length; i += 1) {
    const [from, to] = [path[i - 1], path[i]];
    script.tween(at(to.round - 1), pace * 0.92, (u) => stage.ships.sail('ours', from.cell, to.cell, smooth(u)));
    script.at(at(to.round), () => onCell(to.cell));
  }
  return at(end);
}

/** The route a plan needs, as plain cells for drawing. */
export const cellsOf = (route) => route.path.map(({ cell }) => cell);

/** Cells of a group in the order a wave from one of them would meet them. */
export function inWaves(cells, origin) {
  return [...cells].sort((a, b) => (
    Math.hypot(a.x - origin.x, a.z - origin.z) - Math.hypot(b.x - origin.x, b.z - origin.z)
  ));
}
