// Low-poly shapes out of plain triangles. Everything drawn on one Shape becomes a single
// geometry, so a whole scenery costs one draw call.

import {
  BufferGeometry, Color, Euler, Float32BufferAttribute, Matrix4, Quaternion, Vector3,
} from '../three.js';

/** Where the light comes from: over the left shoulder of the viewer. */
export const SUN = new Vector3(-0.42, 0.78, 0.46).normalize();

const ICOSAHEDRON = (() => {
  const t = (1 + Math.sqrt(5)) / 2;
  const points = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t],
    [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map((p) => p.map((v) => v / Math.hypot(1, t)));
  const faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4],
    [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8],
    [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  return { points, faces };
})();

const colorCache = new Map();

function rgb(color) {
  if (typeof color !== 'string') return color;
  if (!colorCache.has(color)) colorCache.set(color, new Color(color));
  return colorCache.get(color);
}

/** The colour a little lighter or darker, for planks, leaves and waves. */
export function shade(color, amount) {
  const { r, g, b } = rgb(color);
  const k = 1 + amount;
  return new Color(r * k, g * k, b * k);
}

export function mix(from, to, amount) {
  return new Color().copy(rgb(from)).lerp(rgb(to), amount);
}

/** Repeatable random numbers: the scenery is the same at every visit. */
export function randomizer(seed) {
  let state = seed;
  return (low = 0, high = 1) => {
    state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return low + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (high - low);
  };
}

/** How bright a face is, for shapes that carry their light in the colours. */
function brightness(normal) {
  return 0.46 + 0.56 * Math.max(0, normal.dot(SUN)) + 0.07 * normal.y;
}

export class Shape {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.colors = [];
    this.glows = [];
    this.matrix = new Matrix4();
  }

  /** Draws inside a moved, turned or scaled frame. Angles are in radians. */
  at([x, y, z], draw, { turn = 0, lean = 0, roll = 0, scale = 1 } = {}) {
    const outer = this.matrix;
    const size = typeof scale === 'number' ? new Vector3(scale, scale, scale) : new Vector3(...scale);
    const inner = new Matrix4().compose(
      new Vector3(x, y, z),
      new Quaternion().setFromEuler(new Euler(lean, turn, roll, 'YXZ')),
      size,
    );
    this.matrix = new Matrix4().multiplyMatrices(outer, inner);
    draw(this);
    this.matrix = outer;
    return this;
  }

  /**
   * Counter-clockwise seen from outside; `away` turns the face away from a point inside.
   * `glow` goes from 0, lit by the sun, to 1, always at full colour.
   */
  triangle(a, b, c, color, { away = null, glow = 0 } = {}) {
    let points = [a, b, c].map((p) => new Vector3(...p).applyMatrix4(this.matrix));
    const normal = new Vector3().subVectors(points[1], points[0])
      .cross(new Vector3().subVectors(points[2], points[0])).normalize();
    if (away) {
      const centre = new Vector3(...away).applyMatrix4(this.matrix);
      const middle = new Vector3().add(points[0]).add(points[1]).add(points[2]).divideScalar(3);
      if (middle.sub(centre).dot(normal) < 0) {
        points = [points[0], points[2], points[1]];
        normal.negate();
      }
    }
    const { r, g, b: blue } = rgb(color);
    for (const point of points) {
      this.positions.push(point.x, point.y, point.z);
      this.normals.push(normal.x, normal.y, normal.z);
      this.colors.push(r, g, blue);
      this.glows.push(glow);
    }
    return this;
  }

  quad(a, b, c, d, color, options) {
    return this.triangle(a, b, c, color, options).triangle(a, c, d, color, options);
  }

  /** Visible from both sides: flags, sails, leaves. */
  sheet(a, b, c, d, color, options) {
    return this.quad(a, b, c, d, color, options).quad(d, c, b, a, color, options);
  }

  /** A box standing on y = 0, centred on x and z. */
  box([width, height, depth], color, { top = color, floor = false, glow = 0 } = {}) {
    const x = width / 2;
    const z = depth / 2;
    const y = height;
    const options = { glow };
    this.quad([-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z], top, options);
    this.quad([-x, 0, z], [x, 0, z], [x, y, z], [-x, y, z], color, options);
    this.quad([x, 0, -z], [-x, 0, -z], [-x, y, -z], [x, y, -z], color, options);
    this.quad([x, 0, z], [x, 0, -z], [x, y, -z], [x, y, z], color, options);
    this.quad([-x, 0, -z], [-x, 0, z], [-x, y, z], [-x, y, -z], color, options);
    if (floor) this.quad([-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], color, options);
    return this;
  }

  /** A column of `sides` faces standing on y = 0: posts, barrels, cones, discs. */
  column(sides, bottom, top, height, color, { cap = color, phase = 0, floor = false, glow = 0 } = {}) {
    const options = { glow };
    const ring = (i, radius, y) => {
      const angle = phase + (i / sides) * Math.PI * 2;
      return [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
    };
    for (let i = 0; i < sides; i += 1) {
      const a = ring(i, bottom, 0);
      const b = ring(i + 1, bottom, 0);
      const c = ring(i + 1, top, height);
      const d = ring(i, top, height);
      if (bottom > 0) this.triangle(b, a, d, color, options);
      if (top > 0) {
        this.triangle(b, d, c, color, options);
        if (cap) this.triangle([0, height, 0], c, d, cap, options);
      }
      if (floor) this.triangle([0, 0, 0], a, b, color, options);
    }
    return this;
  }

  /** A flat polygon facing up. */
  disc(sides, radius, color, { phase = 0, glow = 0 } = {}) {
    const corner = (i) => {
      const angle = phase + (i / sides) * Math.PI * 2;
      return [Math.cos(angle) * radius, 0, Math.sin(angle) * radius];
    };
    for (let i = 0; i < sides; i += 1) this.triangle([0, 0, 0], corner(i + 1), corner(i), color, { glow });
    return this;
  }

  /** A flat or raised frame between two radii, like a picture frame around a polygon. */
  ring(sides, inner, outer, height, color, { phase = 0, glow = 0 } = {}) {
    const options = { glow };
    const corner = (i, radius, y) => {
      const angle = phase + (i / sides) * Math.PI * 2;
      return [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
    };
    for (let i = 0; i < sides; i += 1) {
      this.quad(corner(i, inner, height), corner(i + 1, inner, height), corner(i + 1, outer, height), corner(i, outer, height), color, options);
      if (height === 0) continue;
      this.quad(corner(i + 1, outer, 0), corner(i, outer, 0), corner(i, outer, height), corner(i + 1, outer, height), color, options);
      this.quad(corner(i, inner, 0), corner(i + 1, inner, 0), corner(i + 1, inner, height), corner(i, inner, height), color, options);
    }
    return this;
  }

  /** A faceted ball centred on the origin. */
  ball(radius, color, { glow = 0 } = {}) {
    for (const face of ICOSAHEDRON.faces) {
      const [a, b, c] = face.map((i) => ICOSAHEDRON.points[i].map((v) => v * radius));
      this.triangle(a, b, c, color, { away: [0, 0, 0], glow });
    }
    return this;
  }

  /** A straight bar between two points. */
  bar(from, to, thickness, color) {
    const start = new Vector3(...from);
    const along = new Vector3(...to).sub(start);
    const length = along.length();
    const turn = Math.atan2(along.x, along.z);
    const lean = Math.acos(along.y / length);
    return this.at(from, (s) => s.column(4, thickness / 2, thickness / 2, length, color, {
      cap: null, phase: Math.PI / 4,
    }), { turn, lean });
  }

  /**
   * With `baked`, light is already in the colours and the material can ignore lamps;
   * otherwise the normals are kept for a lit material.
   */
  geometry({ baked = false } = {}) {
    const geometry = new BufferGeometry();
    const colors = new Float32Array(this.colors.length);
    const normal = new Vector3();
    for (let i = 0; i < colors.length; i += 3) {
      normal.set(this.normals[i], this.normals[i + 1], this.normals[i + 2]);
      const glow = this.glows[i / 3];
      const light = baked ? glow + (1 - glow) * brightness(normal) : 1;
      colors[i] = this.colors[i] * light;
      colors[i + 1] = this.colors[i + 1] * light;
      colors[i + 2] = this.colors[i + 2] * light;
    }
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    if (!baked) geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    return geometry;
  }
}
