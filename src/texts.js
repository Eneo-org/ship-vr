// Every word on the parchment. A step has at most two short sentences.
//
//   **blue** and __red__ stand out; {name} is a number worked out by the scene.
//   A step is a list of sentences, or { title, stamp, lines, figures } to change more.

export const TEXTS = {
  opening: {
    title: 'Ship',
    welcome: [
      'One match on this sea, from the corner to the Treasure.',
      'At every stop, a problem and how our Ship solves it.',
    ],
  },

  debug: {
    title: 'Debug mode',
    sight: [
      'It finds the errors that give no error.',
      'It retraces every line of sight: an Island hides the __red__ Ship.',
    ],
    leak: [
      'The view we received shows it anyway: a __leak__, and our Ship reports it.',
      'Get down to sea level and see for yourself.',
    ],
    hull: [
      'Every change of hull needs a cause: a shot, a rock.',
      'This drop has none: __reported__.',
    ],
    islands: [
      'It crosses the Clues of all the Islands.',
      'No cell fits these two, so one Island is wrong: __reported__.',
    ],
  },

  firstIsland: {
    title: 'The first Island',
    sail: ['Round 1: the Ship leaves its corner for the closest Island.'],
    moor: ['It moors, asks and waits: the first Clue comes at round **{answer}**.'],
  },

  slices: {
    title: 'Never out of time',
    first: [
      'Every calculation can stop at any moment and resume in the next round.',
      '**{slice}** cells checked: the flag keeps the place, and a move leaves anyway.',
    ],
    second: [
      'The next round starts from the flag.',
      'No cell is ruled out yet: the set is larger than needed, never wrong.',
    ],
    third: {
      title: 'Candidate set',
      lines: [
        'Done: the cells go all at once, the same result as without stops.',
        'From {before} possible cells to **{after}**.',
      ],
    },
    pace: ['We count operations, not milliseconds: **same moves** on slow and fast laptops.'],
  },

  stop: {
    title: 'When to stop collecting Clues',
    compare: [
      'Another Clue, or start searching?',
      'The next Clue costs **{clue}** rounds, trying the {cells} cells **{trying}** on average.',
    ],
    rule: [
      'The search starts only when it costs less than {threshold} more Clues.',
      '**{trying}** is more than {threshold} × {clue} = **{limit}**: it keeps collecting.',
    ],
    rival: {
      stamp: 'What if',
      lines: [
        'A rival gets close to winning, and the threshold rises to {race}.',
        '**{trying}** is less than {race} × {clue} = **{raceLimit}**: it would start searching.',
      ],
    },
  },

  route: {
    title: 'Route planning',
    dijkstra: [
      'Two search strategies, both time-aware for the wind.',
      'Dijkstra spreads in every direction, up to the first target: **{spread}** cells.',
    ],
    astar: [
      'A* goes straight to a known destination: **{guided}** cells.',
      'Same arrival: **{rounds}** rounds.',
    ],
    wind: [
      'The plan already knows the wind of every round.',
      'The __red__ side is closed: the Ship waits or turns only where it pays.',
    ],
  },

  leaving: {
    title: 'Towards the second Island',
    sail: ['Back to the match: at round **{start}** the Ship goes for another Clue.'],
  },

  rocks: {
    title: 'Brain and path',
    ways: [
      'Not the shortest path: the best trade-off.',
      'Around the rock **{around}** rounds, across it **{across}**, but the hull pays.',
    ],
    penalty: [
      'Choose what a rock costs: below {gain} rounds the Ship crosses, above it goes around.',
      'With no rocks allowed, it always goes around.',
    ],
  },

  arriving: {
    title: 'Towards the second Island',
    sail: ['Back to the match: at round **{arrival}** the Ship reaches the second Island.'],
  },

  safe: {
    title: 'Safe Clues',
    absurd: [
      'A whole component dedicated to sanitizing the input.',
      'This Clue is centred billions of cells away: __turned back__, and the sea does not move.',
    ],
    numbers: {
      figures: [
        { value: '7,749', label: 'extreme Clues thrown at it', color: 'blue' },
        { value: '4,608', label: 'would crash a Ship that trusts them', color: 'red' },
        { value: '0', label: 'crash ours', color: 'blue' },
      ],
    },
    quarantine: [
      'If a message does harm all the same, it goes into __quarantine__.',
    ],
    rebuild: [
      'The sea goes back to the start, and the earlier Clues are applied again without it.',
    ],
  },

  odds: {
    title: 'Playing the odds',
    even: [
      'Every possible cell starts with weight **1**.',
      'The Treasure, under the __red cross__, is at **{even}**.',
    ],
    lie: [
      'An uncertain Clue multiplies by **8** the cells it points to.',
      'This one is __false__: the Treasure drops to **{lie}**.',
    ],
    west: [
      'A true one lifts its own cells to 8, a tie.',
      'The Treasure rises to **{west}**.',
    ],
    south: [
      'Another true one: where they agree, 8 × 8 = **64**.',
      'The Treasure rises to **{south}**.',
    ],
  },

  answer: {
    title: 'The second Island',
    moor: ['Round **{answer}**: the Island answers, and confirms the last uncertain Clue.'],
  },

  facts: {
    title: 'Facts and opinions',
    confirmed: [
      'Confirmed by an Island, a Clue is a fact: **{confirmed}** cells left.',
      'Contradicted, it is thrown away: the __false__ one fits none of them.',
    ],
    declared: [
      'Two wrong declarations by the rivals rule out 2 more: **{declared}** left.',
      'Facts rule cells out, opinions only change the order in which we try them.',
    ],
  },

  search: {
    title: 'The search',
    decide: [
      'Trying the {cells} cells left costs about **{trying}** rounds.',
      'That is less than {threshold} × {clue} = **{limit}**: the search starts.',
    ],
  },

  lastLeg: {
    title: 'The search',
    sail: ['The best cell first: the most likely for the rounds it takes.'],
  },

  treasure: {
    title: 'Treasure!',
    found: [
      'The Ship declares, and the Treasure is there.',
      'Press Chapters to see any topic again.',
    ],
  },

  menu: {
    title: 'Chapters',
    note: 'Examples prepared on our map, not recorded matches.',
  },
};
