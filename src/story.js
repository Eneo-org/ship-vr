// The whole presentation, in order. Moving, removing or adding a scene means changing
// one line of STORY: nothing else in the project knows the order.
//
//   chapter   heading in the menu; lines with the same heading belong together
//   scene     file in scenes/
//   text      entry of texts.js, when it is not the one with the name of the scene
//   steps     steps to show, when not all of them
//   at        moment of the match it starts from, from MOMENTS
//   example   an aside with its own positions: after it the match resumes
//   ...       everything else goes to the scene as it is

/** Every Clue of the match. Distances are from a cell; `fromRow: 1` means r ≥ 1. */
export const CLUES = {
  near: { within: 5, of: [6, -1] },
  lie: { within: 4, of: [9, -4] },
  west: { within: 5, of: [-2, 4] },
  south: { fromRow: 1 },
};

/** The match, moment by moment. Possible cells and weights are worked out from the Clues. */
export const MOMENTS = {
  corner: { round: 1, ship: [12, -12], visited: [], facts: [], uncertain: [], wrong: [] },
  answered: { round: 10, ship: [10, -9], visited: [0], facts: [], uncertain: [], wrong: [] },
  firstClue: { round: 10, ship: [10, -9], visited: [0], facts: ['near'], uncertain: [], wrong: [] },
  passing: { round: 12, ship: [8, -7], visited: [0], facts: ['near'], uncertain: [], wrong: [] },
  harbour: { round: 16, ship: [7, -3], visited: [0], facts: ['near'], uncertain: [], wrong: [] },
  mail: { round: 16, ship: [7, -3], visited: [0], facts: ['near'], uncertain: ['lie', 'west', 'south'], wrong: [] },
  confirmed: { round: 22, ship: [7, -3], visited: [0, 5], facts: ['near'], uncertain: ['lie', 'west', 'south'], wrong: [] },
  nineLeft: { round: 22, ship: [7, -3], visited: [0, 5], facts: ['near', 'south'], uncertain: ['west', 'south'], wrong: [[1, 2], [2, 4]] },
  bestCell: { round: 26, ship: [3, 1], visited: [0, 5], facts: ['near', 'south'], uncertain: ['west', 'south'], wrong: [[1, 2], [2, 4]] },
};

/**
 * Other Ships appear where the story needs them: their places ("rival", "giver", "sunk") and the
 * cell of the check ("post") are made up, everything else is worked out or comes from the map.
 */
export const STORY = [
  { chapter: 'Setting out', scene: 'opening', at: 'corner' },
  { chapter: 'Setting out', scene: 'debug', at: 'corner', example: true, ours: [-6, 2], hidden: [-2, 0], seen: [-4, 4], crossed: ['lie', 'south'] },
  { chapter: 'The first Island', scene: 'island', text: 'firstIsland', at: 'corner' },
  { chapter: 'The first Island', scene: 'voyage', text: 'firstIsland', at: 'corner', moor: true },
  { chapter: 'The first Island', scene: 'slices', at: 'answered', clue: 'near', perRound: 100 },
  { chapter: 'Collect or search?', scene: 'stop', at: 'firstClue', steps: ['compare', 'rule', 'rival'], rival: [-1, 1] },
  { chapter: 'Towards the second Island', scene: 'route', at: 'firstClue', example: true, from: [0, -12], start: 1, to: 7 },
  { chapter: 'Towards the second Island', scene: 'voyage', text: 'leaving', at: 'firstClue', island: 5, until: [8, -7], steps: ['plan', 'sail'] },
  { chapter: 'Towards the second Island', scene: 'rocks', at: 'passing', example: true, from: [8, -8], start: 1, to: [6, -10] },
  { chapter: 'Towards the second Island', scene: 'voyage', text: 'arriving', at: 'passing', island: 5, steps: ['plan', 'sail'] },
  { chapter: 'Clues from other Ships', scene: 'safe', at: 'harbour', giver: [11, -7], sunk: [10, -4], post: [9, -5] },
  { chapter: 'Clues from other Ships', scene: 'odds', at: 'harbour', steps: ['even', 'lie', 'west', 'south'], giver: [8, -7] },
  { chapter: 'The second Island', scene: 'voyage', text: 'answer', at: 'mail', island: 5, moor: true, steps: ['moor'] },
  { chapter: 'The second Island', scene: 'odds', text: 'facts', at: 'confirmed', steps: ['confirmed', 'declared', 'order'], confirmed: 'south', discarded: 'lie', declared: [[1, 2], [2, 4]] },
  { chapter: 'The search', scene: 'stop', text: 'search', at: 'nineLeft', steps: ['decide'] },
  { chapter: 'The search', scene: 'voyage', text: 'lastLeg', at: 'nineLeft', to: [3, 1], steps: ['plan', 'sail'] },
  { chapter: 'The search', scene: 'treasure', at: 'bestCell' },
];
