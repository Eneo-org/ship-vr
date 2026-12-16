// Drawing text on textures. A texture is sent to the headset only when its text changes.

import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from '../three.js';
import { COLORS } from './look.js';

const TITLE_FONT = '"Amarante", "Georgia", serif';
export const TEXT_FONT = '"Bree Serif", "Georgia", serif';

/** A canvas drawn in units of its own, whatever its resolution, and the texture made of it. */
export class Panel {
  constructor(width, height, resolution = 1) {
    this.width = width;
    this.height = height;
    this.canvas = document.createElement('canvas');
    this.context = this.canvas.getContext('2d');
    this.resize(resolution);
  }

  /** Changes how many pixels a unit takes; the caller draws again afterwards. */
  resize(resolution) {
    this.resolution = resolution;
    this.canvas.width = Math.round(this.width * resolution);
    this.canvas.height = Math.round(this.height * resolution);
    this.texture?.dispose();
    if (!this.texture) {
      this.texture = new CanvasTexture(this.canvas);
      this.texture.colorSpace = SRGBColorSpace;
      this.texture.minFilter = LinearMipmapLinearFilter;
      this.texture.magFilter = LinearFilter;
      this.texture.anisotropy = 4;
    }
  }

  draw(paint) {
    const { context, resolution } = this;
    context.setTransform(resolution, 0, 0, resolution, 0, 0);
    context.clearRect(0, 0, this.width, this.height);
    paint(context);
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
  }
}

const MARKS = { '**': COLORS.blue, __: COLORS.red };

/** Splits "a **b** c" into words, each made of one or more coloured pieces; sums stay whole. */
function words(text, color) {
  const found = [];
  let word = [];
  let current = color;
  for (const part of text.replace(/ ([×=]) /g, '\u00a0$1\u00a0').split(/(\*\*|__| )/)) {
    if (part === ' ') {
      if (word.length > 0) found.push(word);
      word = [];
    } else if (MARKS[part]) {
      current = current === color ? MARKS[part] : color;
    } else if (part !== '') {
      word.push({ text: part, color: current });
    }
  }
  if (word.length > 0) found.push(word);
  return found;
}

/** The text without its colour marks, for captions and screen readers. */
export const plain = (text) => text.replace(/\*\*|__/g, '');

/** Cuts measured words into lines no wider than `width`. */
function wrap(measured, space, width) {
  const lines = [];
  let line = null;
  for (const word of measured) {
    if (!line || line.width + space + word.width > width) {
      line = { words: [], width: -space };
      lines.push(line);
    }
    line.words.push(word);
    line.width += space + word.width;
  }
  return lines;
}

/**
 * Draws a sentence on as few centred lines as it needs, all about as long, so that no word is
 * left alone. Returns where the next sentence goes.
 */
export function sentence(context, text, {
  x, y, width, size, leading = 1.28, color = COLORS.ink,
}) {
  context.font = `${size}px ${TEXT_FONT}`;
  context.textAlign = 'left';
  context.textBaseline = 'alphabetic';
  const space = context.measureText(' ').width;
  const measured = words(text, color).map((pieces) => ({
    pieces,
    width: pieces.reduce((sum, piece) => sum + context.measureText(piece.text).width, 0),
  }));

  let lines = wrap(measured, space, width);
  const count = lines.length;
  for (let narrow = width / 2, wide = width, i = 0; count > 1 && i < 8; i += 1) {
    const middle = (narrow + wide) / 2;
    const tried = wrap(measured, space, middle);
    if (tried.length > count) {
      narrow = middle;
    } else {
      wide = middle;
      lines = tried;
    }
  }

  let baseline = y;
  for (const line of lines) {
    let cursor = x - line.width / 2;
    for (const word of line.words) {
      for (const piece of word.pieces) {
        context.fillStyle = piece.color;
        context.fillText(piece.text, cursor, baseline);
        cursor += context.measureText(piece.text).width;
      }
      cursor += space;
    }
    baseline += size * leading;
  }
  return baseline;
}

/** A heading like the ones on the slides: capitals, thickened, with a light edge. */
export function heading(context, text, { x, y, width, size, color = COLORS.title, edge = null }) {
  const capitals = text.toUpperCase();
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  context.lineJoin = 'round';
  context.font = `${size}px ${TITLE_FONT}`;
  const fitted = Math.min(size, (size * width) / context.measureText(capitals).width);
  context.font = `${fitted}px ${TITLE_FONT}`;
  if (edge) {
    context.strokeStyle = edge;
    context.lineWidth = fitted * 0.17;
    context.strokeText(capitals, x, y);
  }
  context.strokeStyle = color;
  context.lineWidth = fitted * 0.045;
  context.strokeText(capitals, x, y);
  context.fillStyle = color;
  context.fillText(capitals, x, y);
  return fitted;
}
