// Puts the pieces together: data, stage, director, and the ways of looking at them.
//
// Options in the address, for trials: ?scale=1.2 changes the resolution in the headset (1 is the
// normal one), ?foveation=0 the blur at the edges (0 to 1).

import { WebGLRenderer } from './three.js';
import { Director } from './director.js';
import { createSea } from './logic/sea.js';
import { createWind } from './logic/wind.js';
import { NARROW } from './stage/look.js';
import { Stage } from './stage/stage.js';
import { Headset, supportsVR } from './viewer/headset.js';
import { Meter } from './viewer/meter.js';
import { Page } from './viewer/page.js';
import { ScreenView } from './viewer/screen.js';
import { Targets } from './viewer/targets.js';

const options = new URLSearchParams(window.location.search);
const option = (name, normal) => (options.has(name) ? Number(options.get(name)) : normal);

/** Words are sharper on a screen; in the headset they cannot get that close. */
const SHARPNESS = { screen: 1.45, headset: 1 };

/** How much one press of the small arrows raises or lowers the table, in metres. */
const TABLE_STEP = 0.04;

async function start() {
  const canvas = document.getElementById('view');
  const [data] = await Promise.all([
    fetch('data/mappa.json').then((response) => response.json()),
    document.fonts.load('48px "Bree Serif"'),
    document.fonts.load('48px "Amarante"'),
  ]);

  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.xr.enabled = true;
  renderer.xr.setFoveation(option('foveation', 0.5));
  renderer.xr.setFramebufferScaleFactor(option('scale', 1));

  const sea = createSea(data);
  const wind = createWind(data.windTowards);
  const stage = new Stage(sea);
  stage.parchment.resize(SHARPNESS.screen);
  const director = await Director.create({ stage, sea, wind });
  for (const issue of director.issues) console.warn(`Chapters out of order. ${issue}`);

  const targets = new Targets(stage);
  const screen = new ScreenView({ canvas, stage, targets });
  const page = new Page(director);
  // On a phone the page shows the menu; on a larger screen the camera goes to the parchment.
  director.onMenu = () => {
    if (renderer.xr.isPresenting) return false;
    if (page.compact.matches) return page.openMenu();
    screen.readParchment();
    return false;
  };
  const headset = new Headset({
    renderer, stage, targets, director,
  });

  director.onPage = (words) => {
    page.show(words);
    screen.comeBack();
  };
  stage.console.connect({
    back: () => director.back(),
    menu: () => director.toggleMenu(),
    next: () => director.next(),
    lift: (way) => stage.lift(way * TABLE_STEP),
  });
  stage.onView = (from, towards) => screen.lookAlong(from, towards);
  screen.onTap = () => director.next();
  screen.onArea = (area) => director.choose(area);
  screen.onBack = () => director.back();

  const enter = document.getElementById('vr');
  if (await supportsVR()) {
    enter.hidden = false;
    enter.onclick = () => headset.enter().catch((error) => {
      console.error(error);
      enter.textContent = 'VR did not start: try again';
    });
  }
  headset.onStart = () => {
    document.body.classList.add('in-vr');
    stage.arrange('headset');
    stage.parchment.resize(SHARPNESS.headset);
  };
  headset.onEnd = () => {
    document.body.classList.remove('in-vr');
    stage.parchment.resize(SHARPNESS.screen);
    fit();
  };

  function fit() {
    if (renderer.xr.isPresenting) return;
    const { clientWidth: width, clientHeight: height } = canvas.parentElement;
    const compact = page.compact.matches;
    renderer.setSize(width, height);
    stage.arrange(compact ? 'phone' : 'screen', compact && width / height < NARROW);
    screen.resize(width, height, compact);
  }
  new ResizeObserver(fit).observe(canvas.parentElement);
  fit();
  Object.assign(screen.shown, screen.goal);

  const meter = new Meter(renderer, stage);
  const measures = {
    text: 'Performance: off',
    act: () => {
      meter.show(!meter.visible);
      measures.text = `Performance: ${meter.visible ? 'on' : 'off'}`;
      director.refreshMenu();
    },
  };
  director.extra = measures;

  let last = performance.now();
  renderer.setAnimationLoop((time, frame) => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (renderer.xr.isPresenting) headset.update(dt, frame);
    else screen.update(dt);
    director.update(dt);
    stage.update(dt, screen.camera.position);
    renderer.render(stage.scene, screen.camera);
    meter.update(dt);
  });

  director.goTo(0, 0);
  document.body.classList.add('ready');

  // For trying things from the console.
  window.ship = {
    renderer, stage, director, screen, headset, targets,
  };
}

start().catch((error) => {
  console.error(error);
  document.getElementById('loading').textContent = 'This browser could not open the sea. It needs WebGL.';
});
