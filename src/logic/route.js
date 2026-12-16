// Route search on the sea, counting the wind of every round.
//
// Unguided it is Dijkstra: it spreads in every direction, up to the first target.
// Guided it is A*: the distance still to go leads it towards the targets.

import { distance } from './hex.js';
import { isLand, landings } from './sea.js';

/** Order of the queue: priority, then cost, then the cell, so that ties are always the same. */
function before(a, b) {
  return a.priority - b.priority || a.cost - b.cost || a.cell.q - b.cell.q
    || a.cell.r - b.cell.r || a.rocks - b.rocks;
}

function push(queue, entry) {
  let hole = queue.length;
  queue.push(entry);
  while (hole > 0) {
    const parent = (hole - 1) >> 1;
    if (before(queue[parent], entry) <= 0) break;
    queue[hole] = queue[parent];
    hole = parent;
  }
  queue[hole] = entry;
}

function pop(queue) {
  const top = queue[0];
  const last = queue.pop();
  if (queue.length === 0) return top;
  let hole = 0;
  for (;;) {
    let child = 2 * hole + 1;
    if (child >= queue.length) break;
    if (child + 1 < queue.length && before(queue[child + 1], queue[child]) < 0) child += 1;
    if (before(last, queue[child]) <= 0) break;
    queue[hole] = queue[child];
    hole = child;
  }
  queue[hole] = last;
  return top;
}

function search(sea, wind, { from, round, targets, guided, rocksAllowed, rockPenalty }) {
  const layers = rocksAllowed + 1;
  const costs = new Float64Array(sea.cells.length * layers).fill(Infinity);
  const arrivals = new Int32Array(sea.cells.length * layers).fill(-1);
  const previous = new Int32Array(sea.cells.length * layers).fill(-1);
  const explored = [];
  const goals = new Set(targets);

  const toGo = guided
    ? (cell) => targets.reduce((least, target) => Math.min(least, distance(cell, target)), Infinity)
    : () => 0;

  const start = from.index * layers;
  costs[start] = 0;
  arrivals[start] = round;
  const queue = [{ priority: toGo(from), cost: 0, cell: from, rocks: 0 }];
  let reached = -1;

  while (queue.length > 0) {
    const { cost, cell, rocks } = pop(queue);
    const here = cell.index * layers + rocks;
    if (cost > costs[here]) continue;
    if (goals.has(cell)) {
      reached = here;
      break;
    }
    explored.push(cell);
    for (let direction = 0; direction < 6; direction += 1) {
      const next = cell.neighbors[direction];
      if (!next || isLand(next)) continue;
      const crossing = next.terrain === 'rock' ? 1 : 0;
      if (rocks + crossing > rocksAllowed) continue;
      const arrival = wind.departure(arrivals[here], direction) + 1;
      const total = cost + arrival - arrivals[here] + crossing * rockPenalty;
      const there = next.index * layers + rocks + crossing;
      if (total < costs[there] || (total === costs[there] && arrival < arrivals[there])) {
        costs[there] = total;
        arrivals[there] = arrival;
        previous[there] = here;
        push(queue, {
          priority: total + toGo(next), cost: total, cell: next, rocks: rocks + crossing,
        });
      }
    }
  }

  return { arrivals, costs, previous, explored, reached, layers };
}

/**
 * Best route to the first reachable target.
 * `path` lists every cell with the round of arrival; `explored` the cells looked at, in order.
 * Costs are in rounds: crossing a rock adds `rockPenalty`. Null when no target can be reached.
 */
export function findRoute(sea, wind, {
  from, round, targets, guided = false, rocksAllowed = 0, rockPenalty = 0,
}) {
  const found = search(sea, wind, { from, round, targets, guided, rocksAllowed, rockPenalty });
  if (found.reached < 0) return null;

  const path = [];
  for (let state = found.reached; state >= 0; state = found.previous[state]) {
    path.unshift({ cell: sea.cells[Math.floor(state / found.layers)], round: found.arrivals[state] });
  }
  return {
    path,
    arrival: found.arrivals[found.reached],
    rounds: found.arrivals[found.reached] - round,
    rocks: found.reached % found.layers,
    explored: found.explored,
  };
}

/** A single Dijkstra search across the shores of all the Islands. */
export function findFirstIsland(sea, wind, { from, round }) {
  const shores = new Map();
  for (const island of sea.islands.keys()) {
    for (const cell of landings(sea, island)) {
      if (!shores.has(cell)) shores.set(cell, island);
    }
  }
  const route = findRoute(sea, wind, { from, round, targets: [...shores.keys()] });
  if (!route) return null;
  return { island: shores.get(route.path.at(-1).cell), route };
}

/** Earliest round of arrival at every cell, by cell index; -1 where the Ship cannot go. */
export function earliestArrivals(sea, wind, { from, round }) {
  return search(sea, wind, {
    from, round, targets: [], guided: false, rocksAllowed: 0, rockPenalty: 0,
  }).arrivals;
}
