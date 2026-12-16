// The part of the sea on the table. A scene can ask for a few cells: they grow until they fill
// the tray, and the others slide out of it. Positions here are in cell radii.

/** Seconds to go from one view to another. */
const LENGTH = 0.95;

/** How far from the middle of the tray a cell can be: whole inside, gone outside. */
const INSIDE = 18.6;
const OUTSIDE = 19.4;
/** The same for thin things, which can lie on the far side of the last cells. */
const EDGE = 19.75;

/** Distance from the middle of the tray, measured on its six sides. */
function reach(x, z) {
  const slant = Math.abs(x) * 0.8660254 + Math.abs(z) * 0.5;
  return Math.max(Math.abs(z), slant);
}

export class Frame {
  constructor(sea) {
    this.full = sea.radius + 0.5;
    this.whole = { center: null, x: 0, z: 0, scale: 1 };
    this.goal = this.whole;
    this.start = this.whole;
    this.time = LENGTH;
    this.x = 0;
    this.z = 0;
    this.scale = 1;
    /** True while the view is changing, and for the first drawing. */
    this.moving = true;
    this.fresh = true;
    this.pending = false;
  }

  /** Shows the cells up to `radius` around a centre; null shows the whole sea. */
  show(view) {
    const goal = view ? {
      center: view.center,
      radius: view.radius,
      x: view.center.x,
      z: view.center.z,
      scale: this.full / (view.radius + 0.5),
    } : this.whole;
    if (goal.center === this.goal.center && goal.scale === this.goal.scale) return;
    this.goal = goal;
    this.pending = true;
  }

  /** Seconds before the view asked for is there. */
  get left() {
    if (this.pending) return this.#arrived() ? 0 : LENGTH;
    return LENGTH - this.time;
  }

  #arrived() {
    const { goal } = this;
    return Math.abs(this.scale - goal.scale) < 1e-6 && Math.abs(this.x - goal.x) < 1e-6 && Math.abs(this.z - goal.z) < 1e-6;
  }

  update(dt) {
    if (this.pending) {
      this.pending = false;
      this.time = this.#arrived() ? LENGTH : 0;
      this.start = { x: this.x, z: this.z, scale: this.scale };
    }
    const changing = this.time < LENGTH;
    this.moving = changing || this.fresh;
    this.fresh = false;
    if (!changing) return;

    this.time = Math.min(LENGTH, this.time + dt);
    const t = this.time / LENGTH;
    const u = t * t * (3 - 2 * t);
    const { start, goal } = this;
    // Equal steps of the scale look like equal steps of the distance.
    this.scale = start.scale * (goal.scale / start.scale) ** u;
    this.x = start.x + (goal.x - start.x) * u;
    this.z = start.z + (goal.z - start.z) * u;
  }

  /** How much of something standing there is in the tray, from 0 to 1. */
  presence(x, z) {
    const away = reach(x - this.x, z - this.z) * this.scale;
    if (away <= INSIDE) return 1;
    return away >= OUTSIDE ? 0 : (OUTSIDE - away) / (OUTSIDE - INSIDE);
  }

  covers(x, z) {
    return reach(x - this.x, z - this.z) * this.scale <= EDGE;
  }

  snapshot() {
    const { center, radius } = this.goal;
    return center ? `${center.q},${center.r} up to ${radius}` : 'whole';
  }
}
