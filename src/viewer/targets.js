// What can be pressed: the buttons of the console and the rows of the menu on the parchment.
// From afar with a ray (a controller, a pinch, a click, a tap), up close with a fingertip.
// It runs at every frame, so it allocates nothing.

import {
  Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3,
} from '../three.js';
import { PRESS_DEPTH } from '../stage/console.js';
import { COLORS } from '../stage/look.js';

/** How far above a button a fingertip is already about to press it. */
const HOVER = 0.05;
/** Height of the top of a button that nobody is pressing. */
const TOP = 0.017;

/** What a fingertip is doing: the button it came down on, and the one it has pressed. */
export class Fingertip {
  constructor() {
    this.position = new Vector3();
    this.over = null;
    this.pressed = null;
    /** Close enough to the console for the ray to step aside. */
    this.near = false;
  }
}

export class Targets {
  constructor({ console, parchment }) {
    this.console = console;
    this.parchment = parchment;
    this.inverse = new Matrix4();
    this.origin = new Vector3();
    this.direction = new Vector3();
    /** Last thing a ray found: a button, or an area of the parchment, and how far it is. */
    this.button = null;
    this.area = null;
    this.distance = Infinity;
    /** Extra room around a button, for fingers on a small screen. */
    this.slack = 0.004;

    this.glow = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({
      color: COLORS.brass, transparent: true, opacity: 0.32, depthWrite: false,
    }));
    this.glow.visible = false;
    this.glow.position.z = 0.012;
    parchment.face.add(this.glow);
  }

  /** Looks along a ray given in the space of the scene. True when it meets something. */
  find(origin, direction) {
    this.button = null;
    this.area = null;
    this.distance = Infinity;

    const { buttons } = this.console;
    for (let i = 0; i < buttons.length; i += 1) {
      const button = buttons[i];
      this.#into(button.object, origin, direction);
      const away = (TOP - this.origin.y) / this.direction.y;
      if (!(away > 0) || away >= this.distance) continue;
      const x = Math.abs(this.origin.x + this.direction.x * away);
      const z = Math.abs(this.origin.z + this.direction.z * away);
      if (x > button.width / 2 + this.slack || z > button.depth / 2 + this.slack) continue;
      this.button = button;
      this.distance = away;
    }

    const { parchment } = this;
    if (parchment.areas.length > 0 && parchment.object.visible) {
      this.#into(parchment.face, origin, direction);
      const away = -this.origin.z / this.direction.z;
      if (away > 0 && away * parchment.scale < this.distance) {
        const scale = parchment.units / parchment.width;
        const x = (this.origin.x + this.direction.x * away + parchment.width / 2) * scale;
        const y = -(this.origin.y + this.direction.y * away) * scale;
        for (let i = 0; i < parchment.areas.length; i += 1) {
          const area = parchment.areas[i];
          if (x < area.x || y < area.y || x > area.x + area.width || y > area.y + area.height) continue;
          this.button = null;
          this.area = area;
          this.distance = away * parchment.scale;
        }
      }
    }
    return this.button !== null || this.area !== null;
  }

  /** Takes the ray into the space of an object; lengths there are those of the object. */
  #into(object, origin, direction) {
    this.inverse.copy(object.matrixWorld).invert();
    this.origin.copy(origin).applyMatrix4(this.inverse);
    this.direction.copy(direction).transformDirection(this.inverse);
  }

  /** Marks what the last ray found; call `dim` first, once per frame. */
  light() {
    if (this.button) this.button.hovered = true;
    this.glow.visible = this.area !== null;
    if (!this.area) return;
    const size = this.parchment.width / this.parchment.units;
    const { area } = this;
    this.glow.scale.set(area.width * size, area.height * size, 1);
    this.glow.position.x = (area.x + area.width / 2) * size - this.parchment.width / 2;
    this.glow.position.y = -(area.y + area.height / 2) * size;
  }

  dim() {
    this.glow.visible = false;
    const { buttons } = this.console;
    for (let i = 0; i < buttons.length; i += 1) buttons[i].hovered = false;
  }

  /**
   * Follows a fingertip over the console. A button goes down with it and acts once, when it is
   * pushed from above: a hand passing through the table from below presses nothing.
   */
  touch(tip) {
    tip.near = false;
    const { buttons } = this.console;
    let over = null;
    for (let i = 0; i < buttons.length; i += 1) {
      const button = buttons[i];
      this.inverse.copy(button.object.matrixWorld).invert();
      this.origin.copy(tip.position).applyMatrix4(this.inverse);
      const { x, y, z } = this.origin;
      if (Math.abs(y - TOP) < 0.12 && Math.abs(x) < button.width / 2 + 0.06 && Math.abs(z) < button.depth / 2 + 0.06) {
        tip.near = true;
      }
      if (Math.abs(x) > button.width / 2 + 0.004 || Math.abs(z) > button.depth / 2 + 0.004) continue;
      const depth = TOP - y;
      if (depth > 0.06 || depth < -HOVER) continue;
      over = button;
      if (depth <= 0) {
        // Above it: ready to press, or ready again after the last time.
        tip.over = button;
        if (depth < -0.003) tip.pressed = null;
        button.hovered = true;
      } else if (tip.over === button || tip.pressed === button) {
        button.finger = Math.max(button.finger, depth);
        button.hovered = true;
        if (depth > PRESS_DEPTH && tip.pressed !== button) {
          tip.pressed = button;
          tip.over = null;
          button.press();
        }
      }
    }
    if (!over) {
      tip.over = null;
      tip.pressed = null;
    }
  }
}
