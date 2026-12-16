// Frames per second, draw calls and triangles, shown when the address ends with ?stats:
// on the page, and on a board next to the table for who wears the headset.

import { Board, label, plank } from '../stage/board.js';
import { COLORS } from '../stage/look.js';

export class Meter {
  constructor(renderer, stage) {
    this.renderer = renderer;
    this.frames = 0;
    this.time = 0;
    this.worst = 0;
    this.output = document.createElement('output');
    this.output.className = 'meter';
    document.body.append(this.output);
    this.board = new Board({ width: 0.26, height: 0.13, units: 520 });
    this.board.object.position.set(-0.55, 0.06, 0.6);
    this.board.object.rotation.x = -0.8;
    stage.add(this.board.object);
  }

  update(dt) {
    this.frames += 1;
    this.time += dt;
    this.worst = Math.max(this.worst, dt);
    if (this.time < 1) return;
    const { calls, triangles } = this.renderer.info.render;
    const rows = [
      ['fps', Math.round(this.frames / this.time)],
      ['slowest frame', `${Math.round(this.worst * 1000)} ms`],
      ['draw calls', calls],
      ['triangles', triangles.toLocaleString('en')],
    ];
    this.output.textContent = rows.map((row) => row.join(' ')).join(' · ');
    this.board.draw((context, width, height) => {
      plank(context, width, height, { fill: COLORS.ink });
      rows.forEach(([name, value], i) => {
        const y = height * (0.17 + i * 0.22);
        label(context, name, 26, y, 40, '#F3DFB4', 'left');
        label(context, String(value), width - 26, y, 44, '#FFFFFF', 'right');
      });
    });
    this.frames = 0;
    this.time = 0;
    this.worst = 0;
  }
}
