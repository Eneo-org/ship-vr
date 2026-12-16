// Looking at the stage in VR, with controllers or with bare hands. The viewer is never moved.
//
// From afar: the trigger, or a pinch, goes on, or presses what the ray points at; B or Y goes
// back, A or X opens the menu, the stick raises the table.
// Up close: the tip of the controller, or the index finger, pushes the buttons of the table.

import {
  DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Vector3,
} from '../three.js';
import { Board, label, plank } from '../stage/board.js';
import { COLORS, TABLE } from '../stage/look.js';
import { Shape } from '../stage/shape.js';
import { Fingertip } from './targets.js';

/** Places of the buttons in the standard layout of VR controllers. */
const BUTTONS = { menu: 4, back: 5 };
const STICK = 3;
const RAY = 1.6;
/** Metres per second of the table while the stick is pushed. */
const LIFT = 0.28;
/** Two pulls of the trigger closer than this are one: visitors often pull twice. */
const PAUSE = 0.22;
const JOINTS = 25;

export async function supportsVR() {
  try {
    return Boolean(await navigator.xr?.isSessionSupported('immersive-vr'));
  } catch {
    return false;
  }
}

function wand() {
  const handle = new Shape();
  handle.at([0, 0, 0.012], (s) => {
    s.column(8, 0.011, 0.014, 0.1, COLORS.wood, { floor: true });
    s.at([0, -0.014, 0], (d) => d.column(8, 0.0035, 0.0115, 0.015, COLORS.brass, { floor: true }));
  }, { lean: Math.PI / 2 });
  const material = new MeshBasicMaterial({ vertexColors: true });

  // Unit long towards -z, stretched up to what it points at.
  const ray = new Shape();
  ray.at([0, 0, 0], (s) => s.column(5, 0.0016, 0.0009, 1, '#FFFFFF', { cap: null, glow: 1 }), { lean: -Math.PI / 2 });

  const help = new Board({ width: 0.104, height: 0.064, units: 480, thickness: 0.002 });
  help.draw((context, width, height) => {
    plank(context, width, height);
    [['Trigger', 'next'], ['B  Y', 'back'], ['A  X', 'chapters'], ['Stick', 'table height']].forEach(([key, does], i) => {
      const y = height * (0.17 + i * 0.22);
      label(context, key, 30, y, 42, '#F0C558', 'left');
      label(context, does, width - 30, y, 42, '#FFFFFF', 'right');
    });
  });
  help.object.position.set(0, 0.048, 0.055);
  help.object.rotation.x = -0.5;

  const group = new Group();
  group.add(new Mesh(handle.geometry({ baked: true }), material), help.object);
  return { group, help: help.object, beam: new Mesh(ray.geometry({ baked: true }), material) };
}

/** Both hands as little balls on their joints: one draw call, and no model to download. */
function createKnuckles() {
  const ball = new Shape().ball(1, '#F0D2AE').geometry({ baked: true });
  const mesh = new InstancedMesh(ball, new MeshBasicMaterial({ vertexColors: true }), 2 * JOINTS);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

export class Headset {
  constructor({ renderer, stage, targets, director }) {
    this.renderer = renderer;
    this.stage = stage;
    this.targets = targets;
    this.director = director;
    this.session = null;
    this.onStart = () => {};
    this.onEnd = () => {};
    this.origin = new Vector3();
    this.direction = new Vector3();
    this.matrix = new Matrix4();
    this.size = new Vector3();
    this.sincePress = 1;

    this.knuckles = createKnuckles();
    stage.scene.add(this.knuckles);
    this.hands = [0, 1].map((index) => {
      const controller = renderer.xr.getController(index);
      const joints = renderer.xr.getHand(index);
      const { group, help, beam } = wand();
      const hand = {
        controller, joints, help, beam, source: null, held: 0, tip: new Fingertip(),
      };
      controller.add(group, beam);
      controller.visible = false;
      controller.addEventListener('connected', (event) => {
        hand.source = event.data;
        group.visible = !event.data.hand;
      });
      controller.addEventListener('disconnected', () => { hand.source = null; });
      controller.addEventListener('selectstart', () => this.#pull(hand));
      stage.scene.add(controller, joints);
      return hand;
    });
  }

  async enter() {
    const session = await navigator.xr.requestSession('immersive-vr', {
      optionalFeatures: ['local-floor', 'hand-tracking', 'layers'],
    });
    const { xr } = this.renderer;
    let space;
    this.floor = true;
    try {
      space = await session.requestReferenceSpace('local-floor');
    } catch {
      // Without a floor the origin is at the eyes.
      this.floor = false;
      space = await session.requestReferenceSpace('local');
    }
    xr.setReferenceSpaceType(this.floor ? 'local-floor' : 'local');
    // The space of an earlier session would leave the viewer nowhere.
    xr.setReferenceSpace(null);
    await xr.setSession(session);

    this.session = session;
    this.space = space;
    this.placed = false;
    space.addEventListener('reset', () => { this.placed = false; });
    session.addEventListener('end', () => this.#leave());
    this.stage.console.inHeadset = true;
    this.onStart();
  }

  #leave() {
    this.session = null;
    this.targets.dim();
    this.knuckles.count = 0;
    this.stage.console.inHeadset = false;
    this.stage.height = TABLE.standing;
    for (const hand of this.hands) hand.controller.visible = false;
    this.onEnd();
  }

  /**
   * Once, when the session starts or the viewer recentres the headset: the table comes in
   * front of where they are looking, at a height that suits who stands and who sits.
   */
  #place(frame) {
    const pose = frame.getViewerPose(this.space);
    if (!pose) return;
    const { position, orientation: q } = pose.transform;
    if (this.floor && position.y < 0.4) return;
    const forwardX = -2 * (q.x * q.z + q.w * q.y);
    const forwardZ = -(1 - 2 * (q.x * q.x + q.y * q.y));
    const turn = Math.atan2(-forwardX, -forwardZ);
    const eyes = this.floor ? position.y : 1.6;
    this.renderer.xr.setReferenceSpace(this.space.getOffsetReferenceSpace(new XRRigidTransform(
      { x: position.x, y: this.floor ? 0 : position.y - eyes, z: position.z },
      { x: 0, y: Math.sin(turn / 2), z: 0, w: Math.cos(turn / 2) },
    )));
    this.stage.height = eyes - TABLE.belowEyes;
    this.placed = true;
  }

  /** The trigger, or a pinch. Near the buttons only the finger counts. */
  #pull(hand) {
    if (this.sincePress < PAUSE) return;
    this.#aim(hand);
    const { button, area } = this.targets;
    if (!button && !area && hand.tip.near) return;
    this.sincePress = 0;
    if (button) button.press();
    else if (area) this.director.goTo(...area.stop);
    else this.director.next();
  }

  #aim({ controller }) {
    this.origin.setFromMatrixPosition(controller.matrixWorld);
    this.direction.set(0, 0, -1).transformDirection(controller.matrixWorld);
    this.targets.find(this.origin, this.direction);
  }

  update(dt, frame) {
    if (!this.session || !frame) return;
    if (!this.placed) this.#place(frame);
    this.sincePress += dt;
    this.targets.dim();
    this.knuckles.count = 0;
    // The reminder of the buttons is for who has just arrived, and for who opens the menu.
    const reminding = this.director.place.index === 0 || this.director.menuOpen;

    for (let i = 0; i < this.hands.length; i += 1) {
      const hand = this.hands[i];
      if (!hand.source) continue;
      hand.help.visible = reminding;
      if (this.#follow(hand)) this.targets.touch(hand.tip);
      const found = hand.controller.visible && !hand.tip.near;
      hand.beam.visible = found;
      if (found) {
        this.#aim(hand);
        hand.beam.scale.z = Math.min(RAY, this.targets.distance);
        if (this.targets.button || this.targets.area) this.targets.light();
      }
      this.#read(hand, dt);
    }
    this.knuckles.instanceMatrix.needsUpdate = true;
  }

  /** Finds the fingertip: the end of the index finger, or the brass tip of the controller. */
  #follow({ source, controller, joints, tip }) {
    if (!source.hand) {
      tip.position.setFromMatrixPosition(controller.matrixWorld);
      return controller.visible;
    }
    let seen = false;
    for (const name in joints.joints) {
      const joint = joints.joints[name];
      if (!joint.visible) continue;
      const radius = joint.jointRadius || 0.008;
      this.matrix.makeScale(radius, radius, radius).setPosition(joint.position);
      this.knuckles.setMatrixAt(this.knuckles.count, this.matrix);
      this.knuckles.count += 1;
      if (name !== 'index-finger-tip') continue;
      tip.position.copy(joint.position);
      seen = true;
    }
    return seen;
  }

  /** Buttons act when they go down; bare hands have none. */
  #read(hand, dt) {
    const pad = hand.source.gamepad;
    if (!pad || hand.source.hand) return;
    const down = (i) => (pad.buttons[i] && pad.buttons[i].pressed ? 1 : 0);
    const held = down(BUTTONS.menu) | (down(BUTTONS.back) << 1);
    const fresh = held & ~hand.held;
    hand.held = held;
    if (fresh & 1) this.director.toggleMenu();
    if (fresh & 2) this.director.back();
    const push = pad.axes[STICK] || 0;
    if (Math.abs(push) > 0.25) this.stage.height -= push * LIFT * dt;
  }
}
