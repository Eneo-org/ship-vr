import './canvas.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sea, wind } from './world.js';
import { Director } from '../src/director.js';
import { Stage } from '../src/stage/stage.js';
import { STORY } from '../src/story.js';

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
  line.steps.map((name, step) => ({ index, step, name: `${line.texts.title}, ${name}` }))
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
    const index = director.lines.findIndex((line) => line.scene.id === scene && line.steps.includes(name));
    director.goTo(index, director.lines[index].steps.indexOf(name));
    return director.stage.snapshot().parchment.lines.join(' ').replace(/\*\*|__/g, '');
  };
  assert.match(words('stop', 'compare'), /costs 14 rounds, trying the 51 cells 59/);
  assert.match(words('stop', 'rule'), /59 is more than 3 × 14 = 42/);
  assert.match(words('stop', 'rival'), /59 is less than 5 × 14 = 70/);
  assert.match(words('stop', 'decide'), /9 cells left costs about 13 rounds/);
  assert.match(words('route', 'dijkstra'), /355/);
  assert.match(words('route', 'astar'), /68 cells. Same arrival: 23 rounds/);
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
