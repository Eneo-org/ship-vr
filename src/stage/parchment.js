// The parchment behind the sea: title and sentences of the current step, or the menu.
// It rolls up and opens again when the title changes; within a scene only the words change.

import {
  Group, Mesh, MeshBasicMaterial, PlaneGeometry,
} from '../three.js';
import {
  heading, Panel, sentence, TEXT_FONT,
} from './canvas.js';
import { COLORS, PARCHMENT, PARCHMENT_PLACES } from './look.js';
import { randomizer, Shape } from './shape.js';

/** Drawing units are millimetres. */
const WIDTH = PARCHMENT.width * 1000;
const HEIGHT = PARCHMENT.height * 1000;
const ROLLED = 0.1;

function flourish(context) {
  context.beginPath();
  context.moveTo(150, 46);
  context.lineTo(430, 46);
  context.moveTo(46, 150);
  context.lineTo(46, 330);
  context.moveTo(46, 170);
  context.bezierCurveTo(46, 90, 90, 46, 170, 46);
  context.moveTo(78, 150);
  context.bezierCurveTo(64, 112, 112, 64, 150, 78);
  context.bezierCurveTo(176, 90, 164, 122, 140, 112);
  context.moveTo(78, 150);
  context.bezierCurveTo(90, 176, 122, 164, 112, 140);
  context.moveTo(60, 60);
  context.bezierCurveTo(92, 66, 108, 84, 112, 112);
  context.stroke();
  for (const [x, y] of [[60, 60], [430, 46], [46, 330]]) {
    context.beginPath();
    context.arc(x, y, 6, 0, Math.PI * 2);
    context.fill();
  }
}

function drawPaper(context) {
  const random = randomizer(21);
  const glow = context.createRadialGradient(WIDTH / 2, HEIGHT / 2, HEIGHT * 0.2, WIDTH / 2, HEIGHT / 2, WIDTH * 0.62);
  glow.addColorStop(0, '#F6EACB');
  glow.addColorStop(0.7, '#EBD8AC');
  glow.addColorStop(1, '#C9A669');
  context.fillStyle = glow;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  for (let i = 0; i < 700; i += 1) {
    context.fillStyle = `rgba(110, 78, 34, ${random(0.02, 0.09)})`;
    context.beginPath();
    context.arc(random(0, WIDTH), random(0, HEIGHT), random(0.8, 3.4), 0, Math.PI * 2);
    context.fill();
  }
  context.strokeStyle = 'rgba(120, 86, 40, 0.16)';
  for (let i = 0; i < 13; i += 1) {
    let x = i % 2 ? random(0, 220) : random(WIDTH - 220, WIDTH);
    let y = random(0, HEIGHT);
    context.lineWidth = random(1, 2.4);
    context.beginPath();
    context.moveTo(x, y);
    for (let k = 0; k < 6; k += 1) {
      x += random(-46, 46);
      y += random(-40, 40);
      context.lineTo(x, y);
    }
    context.stroke();
  }

  context.strokeStyle = '#4A3A1E';
  context.fillStyle = '#4A3A1E';
  context.lineWidth = 3.4;
  context.lineCap = 'round';
  for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    context.save();
    context.translate(x < 0 ? WIDTH : 0, y < 0 ? HEIGHT : 0);
    context.scale(x, y);
    flourish(context);
    context.restore();
  }
}

function drawStamp(context, text) {
  context.save();
  context.translate(WIDTH - 226, 98);
  context.rotate(0.1);
  context.font = `44px ${TEXT_FONT}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const half = context.measureText(text.toUpperCase()).width / 2 + 24;
  context.strokeStyle = COLORS.red;
  context.lineWidth = 6;
  context.strokeRect(-half, -34, half * 2, 68);
  context.fillStyle = COLORS.red;
  context.fillText(text.toUpperCase(), 0, 4);
  context.restore();
}

function drawPage(context, {
  chapter, title, lines = [], figures = [], stamp, step = 0, steps = 1,
}) {
  const middle = WIDTH / 2;
  if (chapter) {
    context.fillStyle = COLORS.title;
    context.font = `36px ${TEXT_FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'alphabetic';
    context.fillText(chapter, middle, 88);
  }
  if (stamp) drawStamp(context, stamp);
  heading(context, title, {
    x: middle, y: 222, width: 1140, size: 122, edge: '#FBF4E0',
  });

  figures.forEach(({ value, label, color }, i) => {
    const x = middle + (i - (figures.length - 1) / 2) * 420;
    context.fillStyle = COLORS[color];
    context.font = `132px ${TEXT_FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, 432);
    sentence(context, label, { x, y: 506, width: 350, size: 46 });
  });

  let y = figures.length > 0 ? 660 : 346;
  for (const line of lines) y = sentence(context, line, { x: middle, y, width: 1150, size: 58 }) + 26;

  for (let i = 0; steps > 1 && i < steps; i += 1) {
    context.beginPath();
    context.arc(middle + (i - (steps - 1) / 2) * 38, HEIGHT - 62, 9, 0, Math.PI * 2);
    context.fillStyle = i === step ? COLORS.blue : 'rgba(95, 78, 44, 0.32)';
    context.fill();
  }
}

/** One row per chapter, with its topics on the right. Returns what can be pointed at. */
function drawMenu(context, {
  title, note, chapters, extra,
}) {
  const areas = [];
  heading(context, title, { x: WIDTH / 2, y: 112, width: 900, size: 74, edge: '#FBF4E0' });
  const top = 146;
  const pitch = 82;

  chapters.forEach((chapter, i) => {
    const y = top + i * pitch;
    const box = { x: 96, y, width: 560, height: pitch - 12 };
    context.fillStyle = chapter.current ? 'rgba(31, 84, 120, 0.16)' : 'rgba(95, 78, 44, 0.08)';
    context.fillRect(box.x, box.y, box.width, box.height);
    context.textBaseline = 'middle';
    context.textAlign = 'left';
    context.fillStyle = COLORS.ink;
    context.font = `40px ${TEXT_FONT}`;
    context.fillText(`${i + 1}  ${chapter.title}`, box.x + 22, y + box.height / 2 + 3);
    areas.push({ ...box, stop: chapter.stop });

    const wide = 322;
    chapter.topics.forEach((topic, k) => {
      const place = {
        x: 672 + k * (wide + 12), y, width: chapter.topics.length > 1 ? wide : wide * 2 + 12, height: pitch - 12,
      };
      context.strokeStyle = COLORS.blue;
      context.lineWidth = 3;
      context.strokeRect(place.x + 2, place.y + 2, place.width - 4, place.height - 4);
      context.fillStyle = COLORS.blue;
      context.textAlign = 'center';
      let size = 33;
      context.font = `${size}px ${TEXT_FONT}`;
      const room = place.width - 28;
      const needed = context.measureText(topic.title).width;
      if (needed > room) size *= room / needed;
      context.font = `${size}px ${TEXT_FONT}`;
      context.fillText(topic.title, place.x + place.width / 2, y + place.height / 2 + 3);
      areas.push({ ...place, stop: topic.stop });
    });
  });

  context.textAlign = 'center';
  context.fillStyle = COLORS.title;
  context.font = `29px ${TEXT_FONT}`;
  context.fillText(note, extra ? WIDTH / 2 - 130 : WIDTH / 2, HEIGHT - 68);
  if (extra) {
    const place = {
      x: WIDTH - 440, y: HEIGHT - 94, width: 270, height: 48,
    };
    context.strokeStyle = COLORS.title;
    context.lineWidth = 2;
    context.strokeRect(place.x, place.y, place.width, place.height);
    context.font = `27px ${TEXT_FONT}`;
    context.fillText(extra.text, place.x + place.width / 2, place.y + place.height / 2 + 2);
    areas.push({ ...place, act: extra.act });
  }
  return areas;
}

/** Two posts and a beam: the parchment hangs between them. */
function createFrame() {
  const shape = new Shape();
  const { width, height, bottom } = PARCHMENT;
  const top = bottom + height + 0.1;
  const z = -0.03;
  for (const side of [-1, 1]) {
    const x = side * (width / 2 + 0.075);
    shape.at([x, -0.3, z], (s) => s.column(8, 0.022, 0.018, top + 0.34, COLORS.woodDark));
    shape.at([x, top + 0.05, z], (s) => s.ball(0.032, COLORS.brass));
    shape.bar([side * width * 0.43, top, z], [side * width * 0.43, top - 0.085, 0], 0.009, COLORS.rope);
  }
  const reach = width / 2 + 0.13;
  shape.bar([-reach, top, z], [reach, top, z], 0.036, COLORS.wood);
  return new Mesh(shape.geometry({ baked: true }), new MeshBasicMaterial({ vertexColors: true }));
}

export class Parchment {
  constructor(resolution = 1.1) {
    this.width = PARCHMENT.width;
    this.height = PARCHMENT.height;
    this.units = WIDTH;
    this.paper = new Panel(WIDTH, HEIGHT, resolution);
    this.paper.draw(drawPaper);
    this.panel = new Panel(WIDTH, HEIGHT, resolution);
    this.areas = [];
    this.content = null;
    this.open = ROLLED;
    this.goal = 1;

    this.sheet = new Mesh(this.#sheetGeometry(), new MeshBasicMaterial({ map: this.panel.texture }));
    this.sheet.frustumCulled = false;

    const roller = (radius) => {
      const shape = new Shape();
      const half = this.width / 2 + 0.028;
      shape.at([-half, 0, 0], (s) => {
        s.column(10, radius, radius, half * 2, COLORS.woodLight);
        for (const y of [-0.026, half * 2]) s.at([0, y, 0], (d) => d.column(8, radius * 1.5, radius * 1.5, 0.026, COLORS.brass, { floor: true }));
      }, { roll: -Math.PI / 2 });
      return new Mesh(shape.geometry({ baked: true }), new MeshBasicMaterial({ vertexColors: true }));
    };
    this.top = roller(0.015);
    this.bottom = roller(0.017);
    this.bottom.position.z = 0.012;

    /** The face that can be pointed at: it hangs from its own origin. */
    this.face = new Group();
    this.face.add(this.sheet, this.top, this.bottom);
    this.face.position.y = PARCHMENT.bottom + PARCHMENT.height;
    this.object = new Group();
    this.object.add(createFrame(), this.face);
  }

  /** Where it stands: "headset", "screen", or nowhere, when the page shows the words itself. */
  stand(place) {
    const where = PARCHMENT_PLACES[place];
    this.object.visible = where !== undefined;
    if (!where) return;
    this.scale = where.scale;
    this.object.scale.setScalar(where.scale);
    this.object.position.z = where.z;
  }

  /** The sheet hangs from y = 0, with slightly worn sides. */
  #sheetGeometry() {
    const random = randomizer(4);
    const geometry = new PlaneGeometry(this.width, this.height, 12, 24);
    const { position } = geometry.attributes;
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i);
      const worn = Math.abs(x) > this.width / 2 - 0.001 ? random(-0.007, 0.003) : 0;
      position.setXYZ(i, x + Math.sign(x) * worn, position.getY(i) - this.height / 2, 0.006 * Math.cos(x * 5));
    }
    return geometry;
  }

  /** Sharper for a screen close to the eyes, lighter for the headset. */
  resize(resolution) {
    this.paper.resize(resolution);
    this.paper.draw(drawPaper);
    this.panel.resize(resolution);
    this.#paint();
  }

  write(page) {
    this.#change({ ...page, menu: false });
  }

  showMenu(menu) {
    this.#change({ ...menu, menu: true });
  }

  #change(content) {
    const rolls = !this.content || this.content.title !== content.title;
    this.content = content;
    if (rolls && this.open > 0.5) {
      this.goal = ROLLED;
      return;
    }
    this.goal = 1;
    this.#paint();
  }

  #paint() {
    if (!this.content) return;
    this.areas = [];
    this.panel.draw((context) => {
      context.drawImage(this.paper.canvas, 0, 0, WIDTH, HEIGHT);
      if (this.content.menu) this.areas = drawMenu(context, this.content);
      else drawPage(context, this.content);
    });
  }

  update(dt) {
    if (this.open !== this.goal) {
      const speed = this.goal < this.open ? 16 : 7.5;
      this.open += (this.goal - this.open) * (1 - Math.exp(-dt * speed));
      if (Math.abs(this.goal - this.open) < 0.006) this.open = this.goal;
      if (this.open <= ROLLED + 0.02 && this.goal === ROLLED) {
        this.#paint();
        this.goal = 1;
      }
    }
    this.sheet.scale.y = this.open;
    this.panel.texture.repeat.y = this.open;
    this.panel.texture.offset.y = 1 - this.open;
    this.bottom.position.y = -this.height * this.open;
  }

  snapshot() {
    return this.content;
  }
}
