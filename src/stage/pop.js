// Things on the table appear and disappear by growing and shrinking.

export class Pop {
  constructor(object) {
    this.object = object;
    this.wanted = false;
    this.size = 0;
    object.visible = false;
  }

  show() {
    this.wanted = true;
  }

  hide() {
    this.wanted = false;
  }

  /** Starts growing again from nothing, for things that change place. */
  restart() {
    this.size = 0;
    this.wanted = true;
  }

  update(dt) {
    const goal = this.wanted ? 1 : 0;
    if (this.size === goal) return;
    this.size += (goal - this.size) * (1 - Math.exp(-dt * 11));
    if (Math.abs(goal - this.size) < 0.004) this.size = goal;
    this.object.visible = this.size > 0;
    this.object.scale.setScalar(Math.max(this.size, 1e-4));
  }
}
