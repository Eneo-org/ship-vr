// The wind rose on the table: the blue arrow is where the wind blows, the red side is closed.

import {
  Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry,
} from '../three.js';
import { DIRECTIONS, opposite } from '../logic/hex.js';
import { Panel, TEXT_FONT } from './canvas.js';
import { COLORS } from './look.js';
import { Pop } from './pop.js';
import { Shape } from './shape.js';

const RADIUS = 0.105;

function drawRose(context) {
  const middle = 256;
  context.translate(middle, middle);
  context.fillStyle = COLORS.paper;
  context.beginPath();
  context.arc(0, 0, 250, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = COLORS.title;
  context.lineWidth = 9;
  context.beginPath();
  context.arc(0, 0, 236, 0, Math.PI * 2);
  context.stroke();
  context.lineWidth = 4;
  context.beginPath();
  context.arc(0, 0, 208, 0, Math.PI * 2);
  context.stroke();
  for (let i = 0; i < 6; i += 1) {
    context.save();
    context.rotate((i * Math.PI) / 3);
    context.fillStyle = '#CDB282';
    context.beginPath();
    context.moveTo(196, 0);
    context.lineTo(40, 26);
    context.lineTo(40, -26);
    context.fill();
    context.restore();
  }
  context.fillStyle = COLORS.title;
  context.font = `54px ${TEXT_FONT}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('Wind', 0, 128);
}

export class WindRose {
  constructor() {
    const base = new Shape();
    base.column(20, RADIUS + 0.008, RADIUS + 0.004, 0.012, COLORS.brass, { cap: COLORS.woodDark });
    this.panel = new Panel(512, 512);
    this.panel.draw(drawRose);
    const face = new Mesh(new PlaneGeometry(RADIUS * 2, RADIUS * 2), new MeshBasicMaterial({
      map: this.panel.texture, transparent: true,
    }));
    face.rotation.x = -Math.PI / 2;
    face.position.y = 0.0126;

    const needle = new Shape();
    needle.at([0, 0.002, 0], (s) => {
      s.at([-0.004, 0, 0], (d) => d.box([0.088, 0.007, 0.014], COLORS.blue));
      const [a, b, c] = [[0.084, 0, 0], [0.036, 0, 0.026], [0.036, 0, -0.026]];
      const up = (p) => [p[0], 0.009, p[2]];
      s.triangle(up(a), up(c), up(b), COLORS.blue);
      s.quad(b, a, up(a), up(b), COLORS.blue).quad(a, c, up(c), up(a), COLORS.blue).quad(c, b, up(b), up(c), COLORS.blue);
      s.column(10, 0.012, 0.01, 0.016, COLORS.brass);
      // The closed side: a red bar across, right opposite the arrow.
      s.at([-0.072, 0, 0], (d) => d.box([0.015, 0.013, 0.062], COLORS.red));
    });
    this.needle = new Mesh(needle.geometry(), new MeshLambertMaterial({ vertexColors: true }));
    this.needle.position.y = 0.0126;

    this.object = new Group();
    this.object.add(new Mesh(base.geometry({ baked: true }), new MeshBasicMaterial({ vertexColors: true })), face, this.needle);
    this.pop = new Pop(this.object);
    this.direction = null;
    this.turn = 0;
  }

  /** Direction the wind blows towards, as an index of DIRECTIONS. */
  show(direction) {
    this.direction = direction;
    const [dq, dr] = DIRECTIONS[direction];
    this.turn = Math.atan2(-1.5 * dr, Math.sqrt(3) * (dq + dr / 2));
    this.pop.show();
  }

  hide() {
    this.direction = null;
    this.pop.hide();
  }

  reset() {
    this.hide();
  }

  update(dt) {
    this.pop.update(dt);
    let gap = (this.turn - this.needle.rotation.y) % (Math.PI * 2);
    if (gap > Math.PI) gap -= Math.PI * 2;
    if (gap < -Math.PI) gap += Math.PI * 2;
    this.needle.rotation.y += gap * (1 - Math.exp(-dt * 10));
  }

  snapshot() {
    return this.direction === null ? null : [this.direction, opposite(this.direction)];
  }
}
