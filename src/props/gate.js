// The check on incoming Clues, on the side of the sea where the mail arrives: a gate with a
// bar, a light that tells the verdict, and the crate where a harmful message is put aside.

import {
  DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  Quaternion, Vector3, Euler,
} from '../three.js';
import { Board, label, plank } from '../stage/board.js';
import { bottleGeometry } from '../stage/courier.js';
import { COLORS } from '../stage/look.js';
import { randomizer, Shape } from '../stage/shape.js';
import { discard } from '../stage/discard.js';

const GATE = { x: -0.632, z: 0 };
const CRATE = { x: -0.735, z: -0.175 };
const RAIN = 22;

const LIGHTS = { waiting: '#E9C46A', accepted: '#5FAE6B', refused: '#D8342A' };

function archGeometry() {
  const shape = new Shape();
  for (const z of [-0.062, 0.062]) {
    shape.at([0, 0, z], (s) => {
      s.box([0.03, 0.02, 0.03], COLORS.woodDark);
      s.box([0.017, 0.128, 0.017], COLORS.wood);
    });
  }
  shape.at([0, 0.126, 0], (s) => s.box([0.026, 0.018, 0.162], COLORS.woodDark, { floor: true }));
  shape.at([0, 0.144, 0], (s) => s.column(6, 0.034, 0.002, 0.028, COLORS.red));
  return shape.geometry();
}

function barGeometry() {
  const shape = new Shape();
  const stripes = 6;
  for (let i = 0; i < stripes; i += 1) {
    shape.at([0, -0.005, 0.006 + (i + 0.5) * (0.118 / stripes)], (s) => {
      s.box([0.008, 0.01, 0.118 / stripes], i % 2 ? COLORS.sail : COLORS.red, { floor: true });
    });
  }
  return shape.geometry();
}

function crateGeometry() {
  const shape = new Shape();
  const [w, h, t] = [0.088, 0.052, 0.006];
  shape.box([w, t, w], COLORS.woodDark);
  for (const side of [-1, 1]) {
    shape.at([side * (w - t) / 2, 0, 0], (s) => s.box([t, h, w], COLORS.woodLight, { top: COLORS.wood }));
    shape.at([0, 0, side * (w - t) / 2], (s) => s.box([w, h, t], COLORS.woodLight, { top: COLORS.wood }));
    shape.at([side * (w - t) / 2, 0.018, 0], (s) => s.box([t * 1.5, 0.011, w * 1.03], COLORS.red));
    shape.at([0, 0.018, side * (w - t) / 2], (s) => s.box([w * 1.03, 0.011, t * 1.5], COLORS.red));
  }
  return shape.geometry();
}

export function createGate() {
  const object = new Group();
  const material = new MeshLambertMaterial({ vertexColors: true });

  const arch = new Mesh(archGeometry(), material);
  arch.position.set(GATE.x, 0, GATE.z);
  const bar = new Mesh(barGeometry(), material);
  bar.position.set(GATE.x - 0.016, 0.046, GATE.z - 0.066);
  const light = new Mesh(new Shape().ball(0.0145, '#FFFFFF').geometry(), new MeshBasicMaterial({ color: LIGHTS.waiting }));
  light.position.set(GATE.x, 0.184, GATE.z);

  const crate = new Mesh(crateGeometry(), material);
  crate.position.set(CRATE.x, 0, CRATE.z);
  crate.rotation.y = 0.25;
  const lid = new Mesh(new Shape().at([0, 0, 0.044], (s) => s.box([0.09, 0.007, 0.09], COLORS.wood, { floor: true })).geometry(), material);
  lid.position.set(0, 0.0525, -0.044);
  crate.add(lid);
  const board = new Board({ width: 0.112, height: 0.03, units: 448, thickness: 0.002 });
  board.draw((context, width, height) => {
    plank(context, width, height, { fill: COLORS.excluded, edge: COLORS.red });
    label(context, 'Quarantine', width / 2, height / 2 + 4, 74, COLORS.red);
  });
  board.object.position.set(0, 0.018, 0.062);
  board.object.rotation.x = -0.5;
  crate.add(board.object);

  // Extreme Clues thrown at the gate, all bouncing back.
  const random = randomizer(31);
  const rain = new InstancedMesh(bottleGeometry('#F3C9BF'), material, RAIN);
  rain.instanceMatrix.setUsage(DynamicDrawUsage);
  rain.frustumCulled = false;
  rain.visible = false;
  const drops = Array.from({ length: RAIN }, (_, i) => ({
    phase: i / RAIN,
    speed: random(0.42, 0.62),
    from: new Vector3(random(-1.15, -0.85), random(0.2, 0.55), random(-0.25, 0.5)),
    hit: new Vector3(GATE.x - 0.03, random(0.03, 0.11), random(-0.05, 0.05)),
    to: new Vector3(random(-1.2, -0.85), random(-0.1, 0.25), random(-0.3, 0.6)),
    turn: random(0, 6),
  }));
  object.add(arch, bar, light, crate, rain);

  const place = new Vector3();
  const size = new Vector3();
  const spin = new Euler();
  const pose = new Quaternion();
  const matrix = new Matrix4();
  let time = 0;
  let raised = 0;
  let raisedGoal = 0;
  let lifted = 0;
  let liftedGoal = 0;

  return {
    object,

    points: {
      front: { x: GATE.x - 0.055, y: 0.05, z: GATE.z },
      crate: { x: CRATE.x, y: 0.045, z: CRATE.z },
    },

    /** "waiting", "accepted" (the bar goes up) or "refused" (the bar stays down). */
    verdict(name) {
      light.material.color.set(LIGHTS[name]);
      raisedGoal = name === 'accepted' ? 1 : 0;
    },

    openCrate(open) {
      liftedGoal = open ? 1 : 0;
    },

    rain(falling) {
      rain.visible = falling;
    },

    update(dt) {
      time += dt;
      raised += (raisedGoal - raised) * (1 - Math.exp(-dt * 8));
      lifted += (liftedGoal - lifted) * (1 - Math.exp(-dt * 8));
      bar.rotation.x = -raised * 1.35;
      lid.rotation.x = -lifted * 1.9;
      if (!rain.visible) return;
      for (let i = 0; i < RAIN; i += 1) {
        const drop = drops[i];
        const u = (time * drop.speed + drop.phase) % 1;
        const back = u > 0.5;
        const t = back ? (u - 0.5) * 2 : u * 2;
        if (back) place.lerpVectors(drop.hit, drop.to, t);
        else place.lerpVectors(drop.from, drop.hit, t);
        place.y += (back ? 0.5 : 0.14) * t * (1 - t);
        spin.set(0, drop.turn + time, time * (back ? 9 : 2) + drop.turn);
        size.setScalar(Math.max(0.001, Math.min(1, u * 8, (1 - u) * 5) * 0.8));
        rain.setMatrixAt(i, matrix.compose(place, pose.setFromEuler(spin), size));
      }
      rain.instanceMatrix.needsUpdate = true;
    },

    dispose() {
      discard(object);
    },
  };
}
