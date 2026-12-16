// Looking at the stage from a laptop or a phone: drag to go around the sea, wheel or pinch to
// get closer, click or tap on the buttons of the table, or anywhere else to go on.
// Only here the camera moves by itself, never in the headset.

import { PerspectiveCamera, Raycaster, Vector2, Vector3 } from '../three.js';
import {
  CELL, NARROW, PARCHMENT, PARCHMENT_PLACES,
} from '../stage/look.js';

/** Vertical field of view, in degrees. */
const FIELD = 40;
const LIMITS = { low: 0.03, high: 1.45, side: 1.75, near: 0.2, far: 3.4 };
const TAP = { pixels: 9, milliseconds: 600 };
/** Extra room around the buttons, in metres: fingers are wider than a mouse. */
const SLACK = { mouse: 0.004, touch: 0.018 };

export class ScreenView {
  constructor({ canvas, stage, targets }) {
    this.canvas = canvas;
    this.stage = stage;
    this.targets = targets;
    this.camera = new PerspectiveCamera(FIELD, 1, 0.02, 250);
    this.goal = { turn: 0, lean: 0.6, distance: 2, x: 0, y: 0, z: 0 };
    this.shown = { ...this.goal };
    this.pointers = new Map();
    this.target = new Vector3();
    this.caster = new Raycaster();
    this.point = new Vector2();
    /** Called after a click or tap on nothing, on an area of the parchment, and on the right button. */
    this.onTap = () => {};
    this.onArea = () => {};
    this.onBack = () => {};
    this.#listen();
  }

  /** The whole picture: sea and parchment on a wide screen, the sea alone on a narrow one. */
  home(compact = this.compact) {
    this.compact = compact;
    this.visiting = false;
    this.stage.ships.aboard = null;
    const { aspect } = this.camera;
    if (compact) {
      const narrow = aspect < NARROW;
      const distance = Math.min(3.3, Math.max(narrow ? 1.9 : 1.67, 1.65 / aspect - 0.13));
      Object.assign(this.goal, {
        turn: 0, lean: 0.95, distance, x: 0, y: 0, z: narrow ? 0.04 : 0.135,
      });
    } else {
      const distance = Math.max(2.19, 2.8 / aspect);
      Object.assign(this.goal, { turn: 0, lean: 0.8, distance, x: 0, y: 0.197, z: 0 });
    }
  }

  /** Down to sea level, aboard our Ship, looking towards another cell. */
  lookAlong(from, towards) {
    const dx = (towards.x - from.x) * CELL;
    const dz = (towards.z - from.z) * CELL;
    Object.assign(this.goal, {
      turn: Math.atan2(-dx, -dz),
      lean: 0.03,
      distance: Math.hypot(dx, dz) * 0.5,
      x: from.x * CELL + dx * 0.5,
      y: 0.036,
      z: from.z * CELL + dz * 0.5,
    });
    this.stage.ships.aboard = 'ours';
    this.visiting = true;
  }

  /** Closer to one cell, from the usual side. */
  lookAt(cell) {
    Object.assign(this.goal, {
      turn: 0, lean: 0.85, distance: 0.62, x: cell.x * CELL * 0.92, y: 0.03, z: cell.z * CELL * 0.92,
    });
    this.visiting = true;
  }

  /** Close to the parchment, to choose from the menu. */
  readParchment() {
    const { scale, z } = PARCHMENT_PLACES.screen;
    const height = PARCHMENT.height * scale;
    Object.assign(this.goal, {
      turn: 0, lean: 0.1, distance: height * Math.max(1.72, 2.5 / this.camera.aspect), x: 0, y: PARCHMENT.bottom * scale + height * 0.5, z,
    });
    this.visiting = true;
  }

  /** Back to the whole picture after one of the views above. */
  comeBack() {
    if (this.visiting) this.home();
  }

  /** The viewer takes over: our Ship comes back in sight. */
  #disembark() {
    this.stage.ships.aboard = null;
  }

  resize(width, height, compact) {
    // After a VR session the camera still has the field of view of the headset.
    this.camera.fov = FIELD;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.home(compact);
  }

  #listen() {
    const { canvas, pointers } = this;
    let spread = 0;
    let travelled = 0;
    let since = 0;

    const distance = () => {
      const [a, b] = [...pointers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };

    canvas.addEventListener('pointerdown', (event) => {
      canvas.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 1) {
        travelled = 0;
        since = event.timeStamp;
      } else {
        travelled = Infinity;
        spread = distance();
      }
    });

    canvas.addEventListener('pointermove', (event) => {
      const pointer = pointers.get(event.pointerId);
      if (!pointer) {
        this.#hover(event);
        return;
      }
      const dx = event.clientX - pointer.x;
      const dy = event.clientY - pointer.y;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      travelled += Math.hypot(dx, dy);
      if (pointers.size === 2) {
        const now = distance();
        this.#zoom(spread / now);
        spread = now;
      } else if (travelled > TAP.pixels) {
        this.#disembark();
        this.goal.turn = clamp(this.goal.turn - dx * 0.0055, -LIMITS.side, LIMITS.side);
        this.goal.lean = clamp(this.goal.lean + dy * 0.0045, LIMITS.low, LIMITS.high);
      }
    });

    const release = (event) => {
      if (!pointers.delete(event.pointerId) || event.type === 'pointercancel') return;
      const quick = event.timeStamp - since < TAP.milliseconds;
      if (pointers.size > 0 || travelled > TAP.pixels || !quick || event.button !== 0) return;
      this.#tap(event);
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);

    canvas.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      if (event.pointerType !== 'touch') this.onBack();
    });
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.#zoom(Math.exp(event.deltaY * 0.0012));
    }, { passive: false });
  }

  #zoom(factor) {
    this.#disembark();
    this.goal.distance = clamp(this.goal.distance * factor, LIMITS.near, LIMITS.far);
  }

  /** What is under the pointer. */
  #find(event) {
    const box = this.canvas.getBoundingClientRect();
    this.point.set(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      1 - ((event.clientY - box.top) / box.height) * 2,
    );
    this.caster.setFromCamera(this.point, this.camera);
    const { targets, caster } = this;
    targets.slack = SLACK[event.pointerType] ?? SLACK.mouse;
    return targets.find(caster.ray.origin, caster.ray.direction);
  }

  #tap(event) {
    if (!this.#find(event)) this.onTap();
    else if (this.targets.button) this.targets.button.press();
    else this.onArea(this.targets.area);
  }

  #hover(event) {
    if (event.pointerType !== 'mouse') return;
    this.targets.dim();
    if (this.#find(event)) this.targets.light();
  }

  update(dt) {
    const { shown, goal, camera, target } = this;
    const ease = 1 - Math.exp(-dt * 7);
    for (const key in goal) shown[key] += (goal[key] - shown[key]) * ease;
    const base = this.stage.top.position;
    target.set(base.x + shown.x, base.y + shown.y, base.z + shown.z);
    const flat = Math.cos(shown.lean) * shown.distance;
    camera.position.set(
      target.x + Math.sin(shown.turn) * flat,
      target.y + Math.sin(shown.lean) * shown.distance,
      target.z + Math.cos(shown.turn) * flat,
    );
    camera.lookAt(target);
  }
}

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}
