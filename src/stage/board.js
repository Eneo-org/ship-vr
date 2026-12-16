// Wooden boards with writing on them, and boards whose areas can be pointed at.

import {
  Group, Mesh, MeshBasicMaterial, PlaneGeometry,
} from '../three.js';
import { Panel, TEXT_FONT } from './canvas.js';
import { COLORS } from './look.js';
import { Shape } from './shape.js';

/** Paints a plank with its border. */
export function plank(context, width, height, { fill = '#6E4627', edge = COLORS.brass } = {}) {
  const inset = height * 0.045;
  context.fillStyle = fill;
  context.fillRect(0, 0, width, height);
  context.fillStyle = 'rgba(0, 0, 0, 0.1)';
  for (let y = height * 0.2; y < height; y += height * 0.27) context.fillRect(0, y, width, height * 0.02);
  context.strokeStyle = edge;
  context.lineWidth = height * 0.03;
  context.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
}

export function label(context, text, x, y, size, color = COLORS.excluded, align = 'center') {
  context.font = `${size}px ${TEXT_FONT}`;
  context.textAlign = align;
  context.textBaseline = 'middle';
  context.fillStyle = color;
  context.fillText(text, x, y);
}

export class Board {
  /** Size in metres; `units` is how many drawing units make its width. */
  constructor({ width, height, units = 512, resolution = 1, thickness = 0.01 }) {
    this.width = width;
    this.height = height;
    this.units = units;
    this.panel = new Panel(units, (units * height) / width, resolution);
    /** Parts that can be pointed at: { x, y, width, height, act } in drawing units. */
    this.areas = [];

    this.object = new Group();
    const backing = new Shape()
      .at([0, -height / 2 - 0.004, -thickness], (s) => s.box([width + 0.008, height + 0.008, thickness * 1.9], COLORS.woodDark, { floor: true }))
      .geometry({ baked: true });
    this.face = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map: this.panel.texture }));
    this.face.position.z = 0.0005;
    this.object.add(new Mesh(backing, new MeshBasicMaterial({ vertexColors: true })), this.face);
  }

  draw(paint) {
    this.panel.draw((context) => paint(context, this.panel.width, this.panel.height));
  }
}
