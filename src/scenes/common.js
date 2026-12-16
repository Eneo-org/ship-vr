// Gestures that more than one scene makes. Scenes use these, never each other.

import { settle, smooth } from '../stage/script.js';

/** Where the moves of our Ship go: the side of the parchment, as if the host were there. */
const HOST = { x: 0.1, y: 0.42, z: -0.6 };

/** The sea as our Ship knows it, with the Ship on it and the signpost telling the moment. */
export function showMatch(stage, state) {
  state.possible.forEach((cell, i) => stage.cells.weigh(cell, state.weights[i]));
  stage.ships.place('ours', state.ship, state.sea.treasure);
  stage.markers.cross(state.sea.treasure);
  stage.signpost.set(0, 'Round', state.round);
  stage.signpost.set(1, 'Cells', state.possible.length);
}

/**
 * Sends a "bottle", a "move" or a "ball" from one point of the table to another. `from` and `to`
 * are functions, called once, when it leaves: by then the sea may have been enlarged.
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
export function sendMove(stage, script, time, cell) {
  send(stage, script, {
    kind: 'move', time, length: 0.9, from: () => stage.above(cell, 0.05), to: () => HOST, flight: { arc: 0.09, spin: 0.6 },
  });
}

/** The cell a route has reached by a round. */
function cellAt(path, round) {
  let reached = path[0];
  for (const stop of path) if (stop.round <= round) reached = stop;
  return reached.cell;
}

/** The wind of a round on the rose, and a red mark on the side it closes next to the Ship. */
export function showWind(stage, { path, wind }, round) {
  stage.wind.show(wind.at(round));
  stage.cells.clear('closed');
  const ahead = cellAt(path, round).neighbors[wind.closed(round)];
  if (ahead && ahead.terrain === 'water') stage.cells.mark(ahead, 'closed');
}

/** One round of a route: the Ship moves, or waits for the wind; then comes the next round. */
export function sailRound(stage, script, trip, round) {
  const from = cellAt(trip.path, round);
  const to = cellAt(trip.path, round + 1);
  if (from !== to) script.tween(0.05, 0.75, (u) => stage.ships.sail('ours', from, to, smooth(u)));
  script.at(0.85, () => {
    stage.signpost.set(0, 'Round', round + 1);
    showWind(stage, trip, round + 1);
  });
}

/** The route a plan needs, as plain cells for drawing. */
export const cellsOf = (route) => route.path.map(({ cell }) => cell);

/** Shows a search cell by cell, with its counter, and then the route it found. */
export function exploreRoute(stage, script, start, length, route, revealGoal = false) {
  const count = route.explored.length;
  script.each(start, length, route.explored, (cell, i) => {
    stage.cells.explore(cell);
    stage.cells.ripple(cell, 0.005);
    if (i % 6 === 0 || i === count - 1) stage.signpost.set(0, 'Explored', i + 1);
  });
  const path = cellsOf(route);
  const found = start + length;
  if (revealGoal) script.at(found, () => stage.markers.flag('goal', path.at(-1)));
  script.at(found + 0.2, () => {
    stage.lines.route('route', path, { reach: 0 });
    stage.signpost.set(1, 'Rounds', route.rounds);
  });
  script.tween(found + 0.3, 1.1, (u) => stage.lines.reach('route', settle(u)));
}

/** Cells of a group in the order a wave from one of them would meet them. */
export function inWaves(cells, origin) {
  return [...cells].sort((a, b) => (
    Math.hypot(a.x - origin.x, a.z - origin.z) - Math.hypot(b.x - origin.x, b.z - origin.z)
  ));
}
