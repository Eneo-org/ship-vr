// Facts and opinions, and playing the odds. Uncertain Clues lift the cells they point to;
// facts (an Island that confirms, a wrong declaration) take cells away.

import { holds } from '../logic/clues.js';
import { momentOf } from '../logic/match.js';
import { chance, percent, weigh } from '../logic/odds.js';
import { settle, smooth } from '../stage/script.js';
import {
  inWaves, send, SENDER, showMatch,
} from './common.js';

/** The uncertain Clues of the match, in the order they arrive; each is also a step. */
const MAIL = ['lie', 'west', 'south'];

const area = ({ sea, clues }, id) => sea.cells.filter((cell) => holds(clues[id], cell));

/** The middle of the cells a Clue points to, where its bottle lands. */
function middleOf(cells) {
  const x = cells.reduce((sum, cell) => sum + cell.x, 0) / cells.length;
  const z = cells.reduce((sum, cell) => sum + cell.z, 0) / cells.length;
  return inWaves(cells, { x, z })[0];
}

/** Writes on the sea the weights that the Clues received so far give to every cell. */
function showWeights(stage, { possible, clues }, ids, only = () => true) {
  const weights = weigh(possible, ids.map((id) => clues[id]));
  possible.forEach((cell, i) => {
    if (!only(cell)) return;
    stage.cells.weigh(cell, weights[i]);
    stage.cells.mark(cell, String(weights[i]));
  });
}

/** A step of MAIL: the bottle lands, its border appears, its cells go up. */
function arrival(id) {
  return (stage, state, script) => {
    const received = MAIL.slice(0, MAIL.indexOf(id) + 1);
    const pointed = area(state, id);
    const landing = middleOf(pointed);
    const lifted = inWaves(state.possible.filter((cell) => holds(state.clues[id], cell)), landing);
    if (received.length > 1) stage.lines.erase(received[received.length - 2]);
    stage.lines.border(id, pointed, { color: id === 'lie' ? 'red' : 'blue', reach: 0 });
    send(stage, script, {
      kind: 'bottle', time: 0.3, length: 1.4, from: () => SENDER, to: () => stage.above(landing, 0.02), ease: smooth, flight: { arc: 0.2 },
    });
    script.tween(1.6, 0.9, (u) => stage.lines.reach(id, settle(u)));
    script.each(2.4, 0.8, lifted, (cell) => {
      showWeights(stage, { ...state, possible: [cell] }, received);
      stage.cells.ripple(cell, 0.005);
    });
    script.at(3.5, () => stage.tags.show('odds', state.sea.treasure, state.plan.numbers[id], id === 'lie' ? 'red' : 'blue'));
  };
}

export default {
  id: 'odds',

  plan(state) {
    const { possible, sea, clues } = state;
    const odds = (ids) => percent(chance(possible, weigh(possible, ids.map((id) => clues[id])), sea.treasure));
    const numbers = { even: odds([]) };
    MAIL.forEach((id, i) => { numbers[id] = odds(MAIL.slice(0, i + 1)); });

    if (!state.confirmed) return { numbers };
    const confirmed = possible.filter((cell) => holds(clues[state.confirmed], cell));
    const wrong = sea.list(state.declared);
    return {
      confirmed,
      wrong,
      numbers: { ...numbers, confirmed: confirmed.length, declared: confirmed.filter((cell) => !wrong.includes(cell)).length },
    };
  },

  /** The steps shown decide what the match gains: the mail, or the facts. */
  after(state) {
    if (!state.confirmed) return momentOf(state, { uncertain: MAIL.filter((id) => state.steps.includes(id)) });
    return momentOf(state, {
      facts: [...state.facts, state.confirmed],
      uncertain: state.uncertain.filter((id) => id !== state.discarded),
      wrong: state.declared,
    });
  },

  enter(stage, state) {
    showMatch(stage, state);
    if (state.uncertain.length > 0) showWeights(stage, state, state.uncertain);
  },

  steps: {
    even(stage, state, script) {
      const { possible, sea, ship } = state;
      script.each(0.4, 1.2, inWaves(possible, ship), (cell) => {
        stage.cells.mark(cell, '1');
        stage.cells.ripple(cell, 0.004);
      });
      script.at(1.8, () => stage.tags.show('odds', sea.treasure, state.plan.numbers.even));
    },

    lie: arrival('lie'),
    west: arrival('west'),
    south: arrival('south'),

    confirmed(stage, state, script) {
      const { plan, possible, sea, clues } = state;
      const out = inWaves(possible.filter((cell) => !plan.confirmed.includes(cell)), sea.at(8, -8));
      stage.lines.border('fact', area(state, state.confirmed), { reach: 0 });
      stage.lines.border('discarded', area(state, state.discarded), { color: 'red', reach: 1 });
      script.tween(0.5, 1.1, (u) => stage.lines.reach('fact', u));
      script.each(1.7, 1.4, out, (cell) => {
        stage.cells.exclude(cell);
        stage.cells.mark(cell, null);
      });
      script.at(3.1, () => stage.signpost.set(1, 'Cells', plan.confirmed.length));
      script.tween(3.4, 0.9, (u) => stage.lines.reach('discarded', 1 - u));
      script.at(4.4, () => stage.lines.erase('discarded'));
      // The false Clue fits none of these cells, so their weights stay as they are.
      script.at(4.4, () => showWeights(stage, { possible: plan.confirmed, clues }, state.uncertain));
    },

    declared(stage, { plan }, script) {
      stage.lines.erase('fact');
      script.each(0.6, 1, plan.wrong, (cell) => {
        stage.cells.mark(cell, 'declared');
        stage.cells.ripple(cell, 0.008);
      });
      script.at(2.2, () => {
        plan.wrong.forEach((cell) => stage.cells.exclude(cell));
        stage.signpost.set(1, 'Cells', plan.numbers.declared);
      });
      const left = plan.confirmed.filter((cell) => !plan.wrong.includes(cell));
      script.each(3, 0.8, left, (cell) => stage.cells.ripple(cell, 0.006));
    },
  },
};
