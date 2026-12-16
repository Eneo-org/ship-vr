// Runs the story: next, back, menu, and the starting state of every scene.
//
// A step is always reached in the same way, whoever asks for it: the scene starts again from
// the state of its line, the steps before are played at once, the chosen one with its animation.
// So coming from the menu, from before or from after gives the same picture.

import { continuityIssues } from './logic/continuity.js';
import { stateAt } from './logic/match.js';
import { Script } from './stage/script.js';
import { CLUES, MOMENTS, STORY } from './story.js';
import { TEXTS } from './texts.js';

const loadScene = async (name) => (await import(`./scenes/${name}.js`)).default;

const fill = (text, numbers) => text.replace(/\{(\w+)\}/g, (_, name) => numbers[name]);

export class Director {
  static async create({ stage, sea, wind, story = STORY, load = loadScene }) {
    const names = [...new Set(story.map((line) => line.scene))];
    const scenes = new Map(await Promise.all(names.map(async (name) => [name, await load(name)])));
    return new Director({ stage, world: { sea, wind, clues: CLUES }, story, scenes });
  }

  constructor({ stage, world, story, scenes }) {
    this.stage = stage;
    this.world = world;
    this.lines = story.map((line) => this.#prepare(line, scenes.get(line.scene)));
    this.chapters = this.#chapters();
    this.issues = continuityIssues(this.lines.map((line) => ({
      name: `${line.chapter}, ${line.texts.title}`,
      example: line.example,
      start: this.#state(line),
      end: line.scene.after
        ? stateAt(line.scene.after(this.#state(line)), world)
        : this.#state(line),
    })));
    this.place = null;
    this.script = new Script();
    this.menuOpen = false;
    /** Called with the words of every new step, for the page around the canvas. */
    this.onPage = () => {};
    /** The page can show the menu in its own way, where the parchment is too small: then it returns true. */
    this.onMenu = () => false;
  }

  #prepare(line, scene) {
    const {
      chapter, scene: id, text = id, steps = Object.keys(scene.steps), at, example = false, ...options
    } = line;
    const prepared = {
      chapter, scene, texts: TEXTS[text], steps, example, options: { ...options, steps }, moment: MOMENTS[at],
    };
    // Routes and costs are worked out once, while the page loads.
    prepared.plan = scene.plan?.(this.#state(prepared)) ?? {};
    return prepared;
  }

  /** A fresh copy every time: no scene finds what another one left. */
  #state({ moment, options, plan }) {
    return { ...stateAt(moment, this.world), ...options, plan };
  }

  #page(line, step) {
    const { texts, plan, steps } = line;
    const entry = texts[steps[step]];
    const { title = texts.title, lines = [], figures = [], stamp } = Array.isArray(entry) ? { lines: entry } : entry;
    return {
      title,
      figures,
      stamp: line.example ? 'Example' : stamp,
      lines: lines.map((text) => fill(text, plan.numbers ?? {})),
    };
  }

  /** The menu: every chapter with the topics it contains. */
  #chapters() {
    const chapters = [];
    this.lines.forEach((line, index) => {
      let chapter = chapters.find((one) => one.title === line.chapter);
      if (!chapter) {
        chapter = { title: line.chapter, stop: [index, 0], topics: [] };
        chapters.push(chapter);
      }
      line.chapterNumber = chapters.indexOf(chapter) + 1;
      if (line.scene.topic === false) return;
      line.steps.forEach((_, step) => {
        const { title } = this.#page(line, step);
        if (title === line.chapter || chapter.topics.some((topic) => topic.title === title)) return;
        chapter.topics.push({ title, stop: [index, step] });
      });
    });
    return chapters;
  }

  /** Shows a step: `index` is the line of the story. */
  goTo(index, step) {
    const line = this.lines[index];
    const onward = this.place && this.place.index === index && this.place.step === step - 1;
    if (onward) {
      this.script.finish();
    } else {
      if (this.place) this.lines[this.place.index].scene.exit?.();
      this.stage.reset();
      this.state = this.#state(line);
      line.scene.enter(this.stage, this.state);
      for (let i = 0; i < step; i += 1) this.#play(line, i).finish();
    }
    this.place = { index, step };
    this.stage.console.suggest(null);
    this.script = this.#play(line, step);
    this.menuOpen = false;
    this.#show();
  }

  #play(line, step) {
    const script = new Script();
    line.scene.steps[line.steps[step]](this.stage, this.state, script);
    return script;
  }

  #show() {
    const { index, step } = this.place;
    const line = this.lines[index];
    const page = {
      ...this.#page(line, step),
      chapter: `${line.chapterNumber} · ${line.chapter}`,
      step,
      steps: line.steps.length,
    };
    this.stage.console.menu.set({ lit: false });
    this.stage.console.back.set({ enabled: index > 0 || step > 0 });
    this.stage.parchment.write(page);
    this.onPage(page);
  }

  next() {
    if (this.menuOpen) return this.closeMenu();
    const { index, step } = this.place;
    if (step + 1 < this.lines[index].steps.length) return this.goTo(index, step + 1);
    if (index + 1 < this.lines.length) return this.goTo(index + 1, 0);
    return this.openMenu();
  }

  back() {
    if (this.menuOpen) return this.closeMenu();
    const { index, step } = this.place;
    if (step > 0) return this.goTo(index, step - 1);
    if (index > 0) return this.goTo(index - 1, this.lines[index - 1].steps.length - 1);
    return undefined;
  }

  menu() {
    const here = this.place && this.lines[this.place.index].chapter;
    return {
      title: TEXTS.menu.title,
      note: this.issues.length > 0
        ? `Chapters out of order: ${this.issues[0]}`
        : TEXTS.menu.note,
      chapters: this.chapters.map((chapter) => ({ ...chapter, current: chapter.title === here })),
    };
  }

  openMenu() {
    if (this.onMenu()) return;
    this.menuOpen = true;
    this.stage.console.menu.set({ lit: true });
    this.stage.parchment.showMenu(this.menu());
  }

  closeMenu() {
    this.menuOpen = false;
    this.#show();
  }

  toggleMenu() {
    if (this.menuOpen) this.closeMenu();
    else this.openMenu();
  }

  update(dt) {
    if (!this.place) return;
    this.script.update(dt);
    this.lines[this.place.index].scene.update?.(dt);
  }
}
