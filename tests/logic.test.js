import { test } from 'node:test';
import assert from 'node:assert/strict';
import { data, sea, wind } from './world.js';
import { CLUES, MOMENTS } from '../src/story.js';
import { holds } from '../src/logic/clues.js';
import { framing } from '../src/logic/framing.js';
import { distance, opposite } from '../src/logic/hex.js';
import { chance, percent, weigh } from '../src/logic/odds.js';
import { findFirstIsland, findRoute } from '../src/logic/route.js';
import { landings } from '../src/logic/sea.js';
import { obstacle, sees } from '../src/logic/sight.js';
import {
  nextClue, RACE_THRESHOLD, startsSearching, THRESHOLD, tryCells,
} from '../src/logic/stopping.js';

const names = (cells) => cells.map((cell) => `${cell.q},${cell.r}`);
const afterFirstClue = sea.candidates.filter((cell) => holds(CLUES.near, cell));

test('the sea has 469 cells and 256 candidates', () => {
  assert.equal(sea.cells.length, 469);
  assert.equal(sea.candidates.length, 256);
  assert.ok(sea.candidates.every((cell) => cell.terrain === 'water'));
});

test('256 cells become 51 with the first Clue and 48 with the wrong declarations', () => {
  assert.deepEqual(names(afterFirstClue), names(sea.list(data.candidatesAfterClue)));
  assert.equal(afterFirstClue.length, 51);

  const wrong = sea.list(data.wrongDeclarations);
  const left = afterFirstClue.filter((cell) => !wrong.includes(cell));
  assert.deepEqual(names(left), names(sea.list(data.factsAfterWrongDeclarations)));
  assert.equal(left.length, 48);
});

test('the Treasure goes from 2% to 0.5%, 2.4% and 7.1%, with the weights of the file', () => {
  const steps = [
    { clues: [], expected: '2%' },
    { clues: [CLUES.lie], expected: '0.5%', file: data.weights.afterFalseClue },
    { clues: [CLUES.lie, CLUES.west], expected: '2.4%', file: data.weights.afterFirstTrueClue },
    { clues: [CLUES.lie, CLUES.west, CLUES.south], expected: '7.1%', file: data.weights.afterSecondTrueClue },
  ];
  for (const { clues, expected, file } of steps) {
    const weights = weigh(afterFirstClue, clues);
    assert.equal(percent(chance(afterFirstClue, weights, sea.treasure)), expected);
    if (!file) continue;
    const written = new Map(file.map(([q, r, weight]) => [`${q},${r}`, weight]));
    afterFirstClue.forEach((cell, i) => {
      assert.equal(weights[i], written.get(`${cell.q},${cell.r}`));
    });
  }
});

test('an Island hides the red Ship and the dark one is in sight', () => {
  const ours = sea.at(-6, 2);
  const block = obstacle(sea, ours, sea.at(-2, 0));
  assert.equal(block.cell, sea.at(-4, 1));
  assert.equal(block.cell.terrain, 'island');
  assert.ok(sees(sea, ours, sea.at(-4, 4)));
});

test('Dijkstra and A* arrive together, and A* looks at far fewer cells', () => {
  const query = { from: sea.at(0, -12), round: 1, targets: landings(sea, 7) };
  const spread = findRoute(sea, wind, query);
  const guided = findRoute(sea, wind, { ...query, guided: true });
  assert.equal(spread.rounds, 23);
  assert.equal(guided.rounds, 23);
  assert.equal(spread.explored.length, 355);
  assert.equal(guided.explored.length, 68);
});

test('no move goes straight against the wind, and none skips a cell', () => {
  const route = findRoute(sea, wind, { from: sea.at(0, -12), round: 1, targets: landings(sea, 7) });
  for (let i = 1; i < route.path.length; i += 1) {
    const { cell, round } = route.path[i];
    const before = route.path[i - 1];
    assert.equal(distance(before.cell, cell), 1);
    assert.ok(round > before.round);
    const direction = before.cell.neighbors.indexOf(cell);
    assert.notEqual(direction, opposite(wind.at(round - 1)));
  }
});

test('the rock is crossed below a penalty of 4 and avoided above it', () => {
  const way = (rocksAllowed, rockPenalty) => findRoute(sea, wind, {
    from: sea.at(8, -8), round: 1, targets: [sea.at(6, -10)], guided: true, rocksAllowed, rockPenalty,
  });
  for (const penalty of [0, 1, 2, 3]) assert.deepEqual([way(1, penalty).rounds, way(1, penalty).rocks], [4, 1]);
  for (const penalty of [5, 6, 7]) assert.deepEqual([way(1, penalty).rounds, way(1, penalty).rocks], [8, 0]);
  for (const penalty of [0, 3, 7]) assert.deepEqual([way(0, penalty).rounds, way(0, penalty).rocks], [8, 0]);
});

test('after the first Clue the Ship collects; it would search with a rival about to win', () => {
  const { ship, round, visited } = MOMENTS.firstClue;
  const from = sea.at(...ship);
  const clue = nextClue(sea, wind, { from, round, visited });
  const trying = tryCells(sea, wind, {
    from, round, cells: afterFirstClue, weights: afterFirstClue.map(() => 1),
  });
  assert.equal(clue.island, 5);
  assert.equal(clue.rounds, 12);
  assert.equal(Math.round(trying.rounds), 58);
  assert.equal(new Set(trying.order).size, 51);
  assert.ok(!startsSearching(trying.rounds, clue.rounds, THRESHOLD));
  assert.ok(startsSearching(trying.rounds, clue.rounds, RACE_THRESHOLD));
});

test('at round 22 the 9 cells left are worth searching, and the Treasure comes first', () => {
  const from = sea.at(7, -3);
  const eleven = afterFirstClue.filter((cell) => holds(CLUES.south, cell));
  assert.equal(eleven.length, 11);
  assert.equal(eleven.filter((cell) => holds(CLUES.lie, cell)).length, 0);

  const wrong = sea.list([[1, 2], [2, 4]]);
  const nine = eleven.filter((cell) => !wrong.includes(cell));
  assert.equal(nine.length, 9);

  const clue = nextClue(sea, wind, { from, round: 22, visited: [0, 5] });
  const trying = tryCells(sea, wind, {
    from, round: 22, cells: nine, weights: weigh(nine, [CLUES.west, CLUES.south]),
  });
  assert.equal(clue.rounds, 14);
  assert.equal(Math.round(trying.rounds), 13);
  assert.equal(trying.order[0], sea.treasure);
  assert.ok(startsSearching(trying.rounds, clue.rounds, THRESHOLD));
});

test('the two Clues crossed in debug mode leave no cell', () => {
  const left = sea.candidates.filter((cell) => holds(CLUES.lie, cell) && holds(CLUES.south, cell));
  assert.equal(left.length, 0);
});

test('Dijkstra from the corner stops at the first Island it can reach', () => {
  const { ship, round, visited } = MOMENTS.corner;
  const query = { from: sea.at(...ship), round };
  const { island, route } = findFirstIsland(sea, wind, query);
  const nearest = nextClue(sea, wind, { ...query, visited });
  assert.equal(island, 0);
  assert.equal(island, nearest.island);
  assert.equal(route.arrival, 4);
  assert.equal(route.arrival, nearest.route.arrival);
  assert.equal(route.explored.length, 12);
  const shores = new Set([...sea.islands.keys()].flatMap((id) => landings(sea, id)));
  assert.ok(route.explored.every((cell) => !shores.has(cell)));
});

test('framing finds the smallest hexagon around some cells, and gives up when they are everywhere', () => {
  const corner = framing(sea, [sea.at(12, -12)]);
  assert.ok(distance(corner.center, sea.at(12, -12)) <= corner.radius);
  assert.ok(distance(corner.center, sea.at(0, 0)) + corner.radius <= sea.radius);

  const few = [sea.at(8, -8), sea.at(6, -10), sea.at(8, -11)];
  const { center, radius } = framing(sea, few);
  assert.ok(few.every((cell) => distance(center, cell) <= radius - 1 || distance(cell, sea.at(0, 0)) === sea.radius));
  assert.ok(radius <= 4);

  assert.equal(framing(sea, [sea.at(12, -12), sea.at(-12, 12)]), null);
});
