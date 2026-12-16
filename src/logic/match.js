// What the Ship knows at one moment of the match, worked out from the Clues it holds.

import { holds } from './clues.js';
import { weigh } from './odds.js';

/**
 * Turns a moment of story.js into the state a scene starts from:
 * the cells still possible, their weights, and cells instead of coordinates.
 */
export function stateAt(moment, { sea, wind, clues }) {
  const wrong = sea.list(moment.wrong);
  const possible = sea.candidates.filter((cell) => (
    moment.facts.every((id) => holds(clues[id], cell)) && !wrong.includes(cell)
  ));
  return {
    sea,
    wind,
    clues,
    round: moment.round,
    ship: sea.at(...moment.ship),
    visited: [...moment.visited],
    facts: [...moment.facts],
    uncertain: [...moment.uncertain],
    wrong,
    possible,
    weights: weigh(possible, moment.uncertain.map((id) => clues[id])),
  };
}

/** Back from a state to a moment, for the scenes that change the match. */
export function momentOf(state, changes = {}) {
  return {
    round: state.round,
    ship: [state.ship.q, state.ship.r],
    visited: state.visited,
    facts: state.facts,
    uncertain: state.uncertain,
    wrong: state.wrong.map((cell) => [cell.q, cell.r]),
    ...changes,
  };
}
