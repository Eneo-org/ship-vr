// The wind, known in advance for every round. A Ship cannot move straight against it.

import { directionOf, opposite } from './hex.js';

export function createWind(towards) {
  const directions = towards.map(([dq, dr]) => directionOf(dq, dr));

  /** Direction the wind blows towards in a round. */
  const at = (round) => directions[round % directions.length];
  /** The one direction a Ship cannot take in a round. */
  const closed = (round) => opposite(at(round));

  /** First round, from the given one, in which the Ship can leave in a direction. */
  function departure(round, direction) {
    let leaving = round;
    while (closed(leaving) === direction) leaving += 1;
    return leaving;
  }

  return { at, closed, departure };
}
