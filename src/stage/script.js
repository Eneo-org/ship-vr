// The timeline of one step. Cues run at their time, or all at once when the step is skipped:
// both ways leave the stage in the same state.

export class Script {
  constructor() {
    this.time = 0;
    this.cues = [];
    this.sorted = true;
  }

  /** Calls `act(1)` once, at a time in seconds. */
  at(start, act) {
    return this.tween(start, 0, act);
  }

  /** Calls `act(u)` at every frame while u goes from 0 to 1. */
  tween(start, length, act) {
    this.cues.push({ start, end: start + length, act, done: false });
    this.sorted = false;
    return this;
  }

  /** Spreads one call per item over a stretch of time, in order. */
  each(start, length, items, act) {
    let next = 0;
    return this.tween(start, length, (u) => {
      const due = Math.round(u * items.length);
      for (; next < due; next += 1) act(items[next], next);
    });
  }

  /** The last call of every cue comes at its end, so that is the order they run in. */
  #run() {
    if (!this.sorted) {
      this.cues.sort((a, b) => a.end - b.end);
      this.sorted = true;
    }
    for (const cue of this.cues) {
      if (cue.done || this.time < cue.start) continue;
      const length = cue.end - cue.start;
      const u = length > 0 ? Math.min(1, (this.time - cue.start) / length) : 1;
      cue.done = u >= 1;
      cue.act(u);
    }
  }

  update(dt) {
    this.time += dt;
    this.#run();
  }

  /** Starts later: every cue moves by the same time. */
  wait(seconds) {
    this.time = -seconds;
  }

  finish() {
    this.time = Infinity;
    for (const cue of this.cues) cue.end = Math.min(cue.end, Number.MAX_VALUE);
    this.#run();
  }
}

/** Slow at both ends. */
export const smooth = (u) => u * u * (3 - 2 * u);

/** Fast, then gently to the end. */
export const settle = (u) => 1 - (1 - u) ** 3;
