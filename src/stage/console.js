// The buttons on the rim of the table, in front of the sea: Back, Chapters and Next, plus the
// choices a scene offers. They are pressed from afar (ray, click, tap) or touched with a finger.

import {
  BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial,
} from '../three.js';
import { Panel, TEXT_FONT } from './canvas.js';
import { COLORS } from './look.js';
import { Pop } from './pop.js';
import { discard } from './discard.js';
import { Shape } from './shape.js';

/** How far a button goes down, and how deep a finger has to push it. */
const TRAVEL = 0.01;
export const PRESS_DEPTH = 0.006;
const CAP = 0.017;
const SLOPE = 0.2;
/** Drawing units per metre. */
const SHARP = 2200;

const PAINTS = {
  plain: { fill: COLORS.excluded, text: COLORS.ink, edge: '#B79C66' },
  lit: { fill: COLORS.blue, text: '#FFFFFF', edge: '#143C57' },
};

/** A box with its label on top; the sides take the colour of the label's border. */
function capGeometry(width, depth) {
  const positions = [];
  const uvs = [];
  const colors = [];
  const [x, z] = [width / 2, depth / 2];
  const inset = 0.0028;
  const face = (points, corners, light) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      positions.push(...points[i]);
      uvs.push(...corners[i]);
      colors.push(light, light, light);
    }
  };
  const border = [[0.004, 0.02], [0.004, 0.02], [0.004, 0.02], [0.004, 0.02]];
  const [tx, tz] = [x - inset, z - inset];
  face([[-tx, 0, tz], [tx, 0, tz], [tx, 0, -tz], [-tx, 0, -tz]], [[0, 0], [1, 0], [1, 1], [0, 1]], 1);
  const ring = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  const lights = [0.82, 0.55, 0.5, 0.75];
  ring.forEach(([sx, sz], i) => {
    const [ex, ez] = ring[(i + 1) % 4];
    const top = [[sx * x, -inset, sz * z], [ex * x, -inset, ez * z], [ex * tx, 0, ez * tz], [sx * tx, 0, sz * tz]];
    const side = [[sx * x, -CAP, sz * z], [ex * x, -CAP, ez * z], [ex * x, -inset, ez * z], [sx * x, -inset, sz * z]];
    face(top, border, lights[i] + 0.18);
    face(side, border, lights[i]);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}

const ARROWS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

class Button {
  constructor({
    text = '', arrow = null, width, depth = 0.08, lit = false, act,
  }) {
    Object.assign(this, {
      text, arrow, width, depth, lit, act, enabled: true, hovered: false,
    });
    this.panel = new Panel(width * SHARP, depth * SHARP, 1);
    this.cap = new Mesh(capGeometry(width, depth), new MeshBasicMaterial({
      map: this.panel.texture, vertexColors: true,
    }));
    this.object = new Group();
    this.object.add(this.cap);
    this.finger = 0;
    this.punched = 0;
    this.down = 0;
    this.paint();
  }

  paint() {
    this.panel.draw((context) => {
      const { width, height } = this.panel;
      const { fill, text, edge } = PAINTS[this.lit ? 'lit' : 'plain'];
      context.fillStyle = edge;
      context.fillRect(0, 0, width, height);
      context.fillStyle = fill;
      context.fillRect(7, 7, width - 14, height - 14);
      context.globalAlpha = this.enabled ? 1 : 0.32;
      context.fillStyle = text;
      context.textBaseline = 'middle';
      context.textAlign = 'center';
      let size = Math.min(82, height * 0.5);
      context.font = `${size}px ${TEXT_FONT}`;
      const room = width - (this.arrow ? 130 : 48);
      size *= Math.min(1, room / Math.max(1, context.measureText(this.text).width));
      context.font = `${size}px ${TEXT_FONT}`;
      const wide = this.text ? context.measureText(this.text).width : 0;
      const tip = size * 0.36;
      const gap = this.text && this.arrow ? tip * 1.3 : 0;
      const [ax, ay] = ARROWS[this.arrow] ?? [0, 0];
      const shift = ax * (gap + tip) * 0.5;
      context.fillText(this.text, width / 2 - shift, height / 2 + size * 0.05);
      if (this.arrow) {
        context.translate(width / 2 - shift + ax * (wide / 2 + gap) + (this.text ? ax * tip * 0.5 : 0), height / 2);
        context.beginPath();
        context.moveTo(ax * tip, ay * tip);
        context.lineTo(-ax * tip * 0.6 - ay * tip, -ay * tip * 0.6 - ax * tip);
        context.lineTo(-ax * tip * 0.6 + ay * tip, -ay * tip * 0.6 + ax * tip);
        context.fill();
      }
      context.globalAlpha = 1;
    });
  }

  set(changes) {
    const look = () => `${this.text} ${this.lit} ${this.enabled}`;
    const before = look();
    Object.assign(this, changes);
    if (before !== look()) this.paint();
  }

  /** Presses it, from a distance or at the end of the stroke of a finger. */
  press() {
    if (!this.enabled) return;
    this.punched = 1;
    this.act();
  }

  update(dt) {
    this.punched = Math.max(0, this.punched - dt * 4.5);
    const rest = this.lit && this.latches ? 0.5 : 0;
    const goal = Math.max(rest, this.finger / TRAVEL, Math.min(1, this.punched * 1.6));
    this.down += (Math.min(1, goal) - this.down) * (1 - Math.exp(-dt * 26));
    this.cap.position.y = CAP - this.down * TRAVEL;
    this.cap.material.color.setScalar(this.hovered && this.enabled ? 1 : 0.92);
    this.finger = 0;
  }
}

/** A sloping wooden base across the rim, with a dark recess under every button. */
function baseGeometry(width, depth, rise, buttons) {
  const shape = new Shape();
  const [x, z] = [width / 2, depth / 2];
  const back = rise + Math.tan(SLOPE) * depth;
  const wood = COLORS.woodDark;
  shape.quad([-x, rise, z], [x, rise, z], [x, back, -z], [-x, back, -z], COLORS.wood);
  shape.quad([-x, 0, z], [x, 0, z], [x, rise, z], [-x, rise, z], wood);
  shape.quad([x, 0, -z], [-x, 0, -z], [-x, back, -z], [x, back, -z], wood);
  shape.quad([x, 0, z], [x, 0, -z], [x, back, -z], [x, rise, z], wood);
  shape.quad([-x, 0, -z], [-x, 0, z], [-x, rise, z], [-x, back, -z], wood);
  shape.at([0, (rise + back) / 2, 0], (s) => {
    const long = depth / Math.cos(SLOPE);
    s.at([0, 0.0006, 0], (d) => d.quad([-x + 0.006, 0, long / 2 - 0.005], [x - 0.006, 0, long / 2 - 0.005], [x - 0.006, 0, 0.007 - long / 2], [-x + 0.006, 0, 0.007 - long / 2], COLORS.brass));
    s.at([0, 0.0011, 0], (d) => d.quad([-x + 0.009, 0, long / 2 - 0.008], [x - 0.009, 0, long / 2 - 0.008], [x - 0.009, 0, 0.01 - long / 2], [-x + 0.009, 0, 0.01 - long / 2], COLORS.woodDark));
    for (const { object, width: w, depth: d } of buttons) {
      s.at([object.position.x, 0.0016, object.position.z], (r) => r.quad([-w / 2 - 0.004, 0, d / 2 + 0.004], [w / 2 + 0.004, 0, d / 2 + 0.004], [w / 2 + 0.004, 0, -d / 2 - 0.004], [-w / 2 - 0.004, 0, -d / 2 - 0.004], '#24170D', { glow: 1 }));
    }
  }, { lean: SLOPE });
  return shape.geometry({ baked: true });
}

/** A base and its buttons, laid along x. */
class Strip {
  constructor({
    width, depth, rise, z, buttons,
  }) {
    this.object = new Group();
    this.object.position.z = z;
    this.buttons = buttons;
    const surface = new Group();
    surface.position.y = rise + (Math.tan(SLOPE) * depth) / 2;
    surface.rotation.x = SLOPE;
    for (const button of buttons) surface.add(button.object);
    this.surface = surface;
    this.object.add(new Mesh(baseGeometry(width, depth, rise, buttons), new MeshBasicMaterial({ vertexColors: true })), surface);
  }
}

export class Console {
  constructor() {
    this.object = new Group();
    const at = (button, x) => {
      button.object.position.x = x;
      return button;
    };
    const idle = () => {};
    this.back = at(new Button({ text: 'Back', arrow: 'left', width: 0.21, act: idle }), -0.22);
    this.menu = at(new Button({ text: 'Chapters', width: 0.21, act: idle }), 0);
    this.next = at(new Button({ text: 'Next', arrow: 'right', width: 0.21, lit: true, act: idle }), 0.22);
    const main = new Strip({
      width: 0.69, depth: 0.122, rise: 0.008, z: 0.652, buttons: [this.back, this.menu, this.next],
    });
    this.higher = at(new Button({ arrow: 'up', width: 0.062, act: idle }), -0.037);
    this.lower = at(new Button({ arrow: 'down', width: 0.062, act: idle }), 0.037);
    /** The height of the table: only in the headset. */
    this.lifts = new Strip({
      width: 0.17, depth: 0.122, rise: 0.008, z: 0.652, buttons: [this.higher, this.lower],
    });
    this.lifts.object.position.x = 0.475;
    this.object.add(main.object, this.lifts.object);

    this.list = [];
    this.view = null;
    this.extra = null;
    this.fading = null;
    this.immersive = false;
    this.buttons = [];
    this.#gather();
  }

  /** What the main buttons do: { back, menu, next, lift }. */
  connect({ back, menu, next, lift }) {
    this.back.act = back;
    this.menu.act = menu;
    this.next.act = next;
    this.higher.act = () => lift(1);
    this.lower.act = () => lift(-1);
  }

  /** In the headset the table can be raised, and one bends down instead of asking for a view. */
  set inHeadset(value) {
    this.immersive = value;
    this.#build();
    this.#gather();
  }

  /**
   * Values the viewer can change: { id, label, options, value }. `onPick(id, value)` is called
   * when one changes, with the new value already in the list.
   */
  offer(list, onPick) {
    this.list = list;
    this.onPick = onPick;
    this.#build();
  }

  /** A button that brings the camera of a screen somewhere; null takes it away. */
  suggest(text, act) {
    this.view = text ? { text, act } : null;
    this.#build();
  }

  pick(id, value) {
    const choice = this.list.find((one) => one.id === id);
    if (!choice || choice.value === value) return;
    choice.value = value;
    for (const button of this.extra.buttons) {
      if (button.choice === id) button.set({ lit: button.option === value });
    }
    this.onPick(id, value);
  }

  /** Lays out the second strip: groups of options with a name, or the button of the view. */
  #build() {
    const view = this.immersive ? null : this.view;
    const key = JSON.stringify([this.list.map(({ id, options }) => [id, options]), view && view.text]);
    if (key === this.key) {
      for (const button of this.extra?.buttons ?? []) {
        const choice = this.list.find((one) => one.id === button.choice);
        if (choice) button.set({ lit: button.option === choice.value });
      }
      return;
    }
    this.key = key;
    this.#remove();

    const buttons = [];
    const names = [];
    let x = 0;
    for (const choice of this.list) {
      const start = x;
      names.push({ text: choice.label, choice });
      x += 0.15;
      for (const option of choice.options) {
        const button = new Button({
          text: String(option), width: 0.072, depth: 0.066, lit: option === choice.value, act: () => this.pick(choice.id, option),
        });
        button.latches = true;
        button.choice = choice.id;
        button.option = option;
        button.object.position.x = x + 0.036;
        buttons.push(button);
        x += 0.08;
      }
      names[names.length - 1].x = start + 0.072;
      x += 0.035;
    }
    if (view) {
      const button = new Button({ text: view.text, width: 0.36, depth: 0.066, act: view.act });
      button.object.position.x = x + 0.18;
      buttons.push(button);
      x += 0.395;
    }
    if (buttons.length > 0) this.#raise(buttons, names, x - 0.035);
    this.#gather();
  }

  #raise(buttons, names, width) {
    for (const button of buttons) button.object.position.x -= width / 2;
    this.extra = new Strip({
      width: width + 0.03, depth: 0.084, rise: 0.034, z: 0.552, buttons,
    });
    for (const { text, x } of names) {
      const panel = new Panel(0.144 * SHARP, 0.066 * SHARP, 1);
      const plate = new Mesh(capGeometry(0.144, 0.066), new MeshBasicMaterial({ map: panel.texture, vertexColors: true }));
      plate.position.set(x - width / 2, 0.0035, 0);
      const paint = () => panel.draw((context) => {
        context.fillStyle = COLORS.woodDark;
        context.fillRect(0, 0, panel.width, panel.height);
        context.fillStyle = '#F3DFB4';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        const lines = text.split(' ');
        context.font = `${lines.length > 1 ? 54 : 64}px ${TEXT_FONT}`;
        lines.forEach((line, i) => context.fillText(line, panel.width / 2, panel.height / 2 + (i - (lines.length - 1) / 2) * 58 + 4));
      });
      paint();
      this.extra.surface.add(plate);
    }
    this.extra.pop = new Pop(this.extra.object);
    this.extra.pop.show();
    this.object.add(this.extra.object);
  }

  #remove() {
    if (!this.extra) return;
    if (this.fading) this.#drop(this.fading);
    this.fading = this.extra;
    this.fading.pop.hide();
    this.extra = null;
  }

  #drop(strip) {
    this.object.remove(strip.object);
    discard(strip.object);
  }

  /** The buttons that can be pressed now. */
  #gather() {
    this.lifts.object.visible = this.immersive;
    this.buttons = [this.back, this.menu, this.next];
    if (this.immersive) this.buttons.push(this.higher, this.lower);
    if (this.extra) this.buttons.push(...this.extra.buttons);
  }

  reset() {
    this.list = [];
    this.onPick = null;
    this.view = null;
    this.#build();
  }

  update(dt) {
    for (const button of this.buttons) button.update(dt);
    this.extra?.pop.update(dt);
    if (!this.fading) return;
    this.fading.pop.update(dt);
    if (this.fading.pop.size === 0) {
      this.#drop(this.fading);
      this.fading = null;
    }
  }

  snapshot() {
    return this.list.map(({ id, value }) => `${id} ${value}`);
  }
}
