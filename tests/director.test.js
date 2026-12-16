import './canvas.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sea, wind } from './world.js';
import { Director } from '../src/director.js';
import { Stage } from '../src/stage/stage.js';
import { holds } from '../src/logic/clues.js';
import { CLUES, STORY } from '../src/story.js';

const EYE = { x: 0, y: 1.6, z: 0 };

const create = async (story = STORY, load) => Director.create({
  stage: new Stage(sea), sea, wind, story, load,
});

/** Lets the current step play to its end, and tells what is on stage. */
function watch(director, seconds = 16) {
  for (let t = 0; t < seconds; t += 1 / 20) {
    director.update(1 / 20);
    director.stage.update(1 / 20, EYE);
  }
  return director.stage.snapshot();
}

const places = (director) => director.lines.flatMap((line, index) => (
  line.steps.map(({ name, part }, step) => ({ index, step, name: `${line.texts.title}, ${name} ${part + 1}` }))
));

test('every step looks the same from the one before, from the menu, from the one after and in a hurry', async () => {
  const director = await create();
  const all = places(director);

  const forward = [];
  director.goTo(0, 0);
  for (let i = 0; i < all.length; i += 1) {
    assert.deepEqual(director.place, { index: all[i].index, step: all[i].step });
    forward.push(watch(director));
    if (i + 1 < all.length) director.next();
  }

  // Backwards, one step at a time.
  for (let i = all.length - 2; i >= 0; i -= 1) {
    director.back();
    assert.deepEqual(watch(director), forward[i], `back to ${all[i].name}`);
  }

  // From the menu, jumping around.
  all.forEach((_, i) => {
    const k = (i * 13 + 5) % all.length;
    director.goTo(all[k].index, all[k].step);
    assert.deepEqual(watch(director), forward[k], `jump to ${all[k].name}`);
  });

  // Without waiting for any animation.
  director.goTo(0, 0);
  for (let i = 1; i < all.length; i += 1) director.next();
  assert.deepEqual(watch(director), forward[all.length - 1], 'in a hurry to the end');
});

test('the story tells one match, with no breaks', async () => {
  const director = await create();
  assert.deepEqual(director.issues, []);
});

test('after debug mode, the match starts with a search that stops at the first shore', async () => {
  const director = await create();
  const debug = director.lines.findIndex((line) => line.scene.id === 'debug');
  director.goTo(debug, director.lines[debug].steps.length - 1);
  director.next();
  const search = director.lines[director.place.index];
  assert.equal(search.scene.id, 'island');
  assert.match(director.stage.snapshot().parchment.lines[0], /^The game begins\./);
  const { route } = search.plan;
  const { cell: shore } = route.path.at(-1);
  const goal = `goal ${shore.q},${shore.r}`;
  const explored = (view) => view.cells.filter((cell) => cell === 'explored/explored').length;

  const searching = watch(director, 1);
  assert.ok(explored(searching) > 0 && explored(searching) < route.explored.length);
  assert.ok(!searching.markers.includes(goal));

  const finished = watch(director, 5);
  assert.equal(explored(finished), route.explored.length);
  assert.ok(finished.markers.includes(goal));
  assert.equal(finished.lines.length, 1);
  assert.deepEqual(watch(director, 2), finished);

  director.next();
  const voyage = director.lines[director.place.index];
  assert.equal(voyage.scene.id, 'voyage');
  assert.deepEqual(voyage.plan.route.path, route.path);
});

test('two lines can be swapped with no other change, and the check says what no longer fits', async () => {
  for (let i = 0; i + 1 < STORY.length; i += 1) {
    const story = [...STORY];
    [story[i], story[i + 1]] = [story[i + 1], story[i]];
    const director = await create(story);
    for (const { index, step } of places(director)) director.goTo(index, step);
    const apart = STORY[i].example || STORY[i + 1].example || STORY[i].at === STORY[i + 1].at;
    if (!apart) assert.ok(director.issues.length > 0, `${STORY[i].scene} and ${STORY[i + 1].scene}`);
  }
});

test('a scene is added with one line', async () => {
  const story = [...STORY];
  story.splice(2, 0, { chapter: 'Setting out', scene: 'extra', text: 'debug', at: 'corner', steps: ['sight'] });
  let entered = 0;
  const extra = { id: 'extra', enter() { entered += 1; }, steps: { sight() {} } };
  const load = async (name) => (
    name === 'extra' ? extra : (await import(`../src/scenes/${name}.js`)).default
  );
  const director = await create(story, load);
  director.goTo(2, 0);
  assert.equal(entered, 1);
  assert.deepEqual(director.issues, []);
});

test('every step has its words: at most two short sentences, with every number in place', async () => {
  const director = await create();
  for (const { index, step, name } of places(director)) {
    director.goTo(index, step);
    const { title, lines, figures } = director.stage.snapshot().parchment;
    assert.ok(title, name);
    assert.ok(lines.length + figures.length > 0, name);
    assert.ok(lines.length <= 2, name);
    for (const line of lines) {
      assert.ok(line.length <= 95, `${name}: ${line.length} letters`);
      assert.doesNotMatch(line, /\{|undefined|NaN/, name);
    }
  }
});

test('the numbers on the parchment are the ones worked out for this match', async () => {
  const director = await create();
  const words = (scene, name) => {
    const index = director.lines.findIndex((line) => line.scene.id === scene && line.steps.some((step) => step.name === name));
    director.goTo(index, director.lines[index].steps.findIndex((step) => step.name === name));
    return director.stage.snapshot().parchment.lines.join(' ').replace(/\*\*|__/g, '');
  };
  assert.match(words('stop', 'compare'), /costs 12 rounds, trying the 51 cells 58/);
  assert.match(words('stop', 'rule'), /58 is more than 3 × 12 = 36/);
  assert.match(words('stop', 'rival'), /58 is less than 5 × 12 = 60/);
  assert.match(words('stop', 'decide'), /9 cells left costs about 13 rounds/);
  const route = director.lines.find((line) => line.scene.id === 'route');
  assert.equal(route.steps[0].name, 'astar');
  assert.match(words('route', 'astar'), /68 cells\. The Ship reaches it in 23 rounds/);
  assert.match(words('rocks', 'ways'), /8 rounds, across it 4/);
  assert.match(words('slices', 'third'), /256 possible cells to 51/);
  assert.match(words('odds', 'even'), /2%/);
  assert.match(words('odds', 'lie'), /0.5%/);
  assert.match(words('odds', 'west'), /2.4%/);
  assert.match(words('odds', 'south'), /7.1%/);
  assert.match(words('odds', 'confirmed'), /11 cells left/);
  assert.match(words('odds', 'declared'), /9 left/);
});

test('every scene has the same interface', async () => {
  const director = await create();
  for (const { scene } of director.lines) {
    assert.equal(typeof scene.id, 'string');
    assert.equal(typeof scene.enter, 'function');
    assert.ok(Object.values(scene.steps).every((step) => typeof step === 'function'));
  }
});

test('rounds go by only when Next is pressed, one at a time while the Ship sails', async () => {
  const director = await create();
  const { stage } = director;
  const round = () => stage.signpost.snapshot().find((row) => row.startsWith('Round ')) ?? '';
  for (const { index, step, name } of places(director)) {
    director.goTo(index, step);
    const seen = [round()];
    for (let t = 0; t < 20; t += 1 / 20) {
      director.update(1 / 20);
      stage.update(1 / 20, EYE);
      if (round() !== seen[seen.length - 1]) seen.push(round());
    }
    assert.ok(seen.length <= 2, `${name}: ${seen.join(', ')}`);
    if (seen.length < 2 || director.lines[index].steps[step].name === 'moor') continue;
    const [before, after] = seen.map((text) => Number(text.slice(6)));
    assert.equal(after, before + 1, name);
  }
});

test('the Ships set out from the two corners next to the viewer', async () => {
  const director = await create();
  const near = [...sea.cells].sort((a, b) => b.z - a.z || Math.abs(b.x) - Math.abs(a.x)).slice(0, 2);
  for (const scene of ['opening', 'route']) {
    const index = director.lines.findIndex((line) => line.scene.id === scene);
    director.goTo(index, 0);
    const [q, r] = director.stage.snapshot().ships.ours;
    assert.ok(near.includes(sea.at(q, r)), `${scene} starts in (${q}, ${r})`);
  }
});

test('what happens in a corner fills the tray, what crosses the sea leaves it whole', async () => {
  const director = await create();
  const view = (scene, name) => {
    const index = director.lines.findIndex((line) => line.scene.id === scene && line.steps.some((step) => step.name === name));
    director.goTo(index, director.lines[index].steps.findIndex((step) => step.name === name));
    return director.stage.snapshot().frame;
  };
  for (const [scene, name] of [['opening', 'welcome'], ['debug', 'islands'], ['slices', 'first'], ['route', 'astar'], ['safe', 'rebuild']]) {
    assert.equal(view(scene, name), 'whole', name);
  }
  for (const [scene, name] of [['debug', 'sight'], ['stop', 'rival'], ['route', 'wind'], ['rocks', 'ways'], ['rocks', 'penalty'], ['safe', 'given'], ['treasure', 'found']]) {
    assert.match(view(scene, name), /up to [2345]$/, name);
  }
});

test('the cell with less odds than the others is outside the uncertain Clue, and comes last', async () => {
  const director = await create();
  const line = director.lines.find(({ steps }) => steps.some(({ name }) => name === 'order'));
  const { order } = line.plan;
  const last = order[order.length - 1];
  assert.deepEqual([last.q, last.r], [9, 1]);
  assert.equal(order[0], sea.treasure);
  assert.ok(!holds(CLUES.west, last) && holds(CLUES.south, last));
  assert.ok(order.slice(0, -1).every((cell) => holds(CLUES.west, cell) && holds(CLUES.south, cell)));
});
