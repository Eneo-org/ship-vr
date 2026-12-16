// The stage shared by every scene. Scenes command it with plain words (weigh a cell, sail a
// Ship, draw a ray) and never touch three.js, except for objects of their own.

import {
  AmbientLight, DirectionalLight, Group, Scene, Vector3,
} from '../three.js';
import { framing } from '../logic/framing.js';
import { Cells } from './cells.js';
import { Console } from './console.js';
import { Courier } from './courier.js';
import { Frame } from './frame.js';
import { Land } from './land.js';
import { Lines } from './lines.js';
import { CELL, PLACES, TABLE } from './look.js';
import { Markers } from './markers.js';
import { Parchment } from './parchment.js';
import { createScenery } from './scenery.js';
import { SUN } from './shape.js';
import { Ships } from './ships.js';
import { Signpost, Tags } from './signs.js';
import { createTable } from './table.js';
import { WindRose } from './wind.js';

export class Stage {
  constructor(sea) {
    this.sea = sea;
    this.scene = new Scene();
    this.scene.add(new AmbientLight('#FFF4E2', 1.9));
    const sun = new DirectionalLight('#FFF3D8', 2.3);
    sun.position.copy(SUN);
    this.scene.add(sun);
    this.scenery = createScenery(this.scene);

    /** Everything on the table: raising it raises the sea, the parchment and the signs. */
    this.top = new Group();
    this.top.position.set(0, TABLE.standing, -TABLE.distance);
    this.scene.add(this.top);
    /** The sea and what is on it: this is what a scene can enlarge. */
    this.chart = new Group();

    this.frame = new Frame(sea);
    this.cells = new Cells(sea, this.frame);
    this.land = new Land(sea, this.frame);
    this.ships = new Ships(this.cells, this.frame);
    this.lines = new Lines(this.cells, this.frame);
    this.markers = new Markers(this.cells, this.frame);
    this.tags = new Tags(this.cells, this.frame);
    this.courier = new Courier(this.frame);
    this.signpost = new Signpost();
    this.wind = new WindRose();
    this.parchment = new Parchment();
    this.console = new Console();

    const onSea = [this.cells, this.land, this.ships, this.lines, this.markers, this.tags];
    const onTable = [this.courier, this.signpost, this.wind, this.parchment, this.console];
    this.parts = [...onSea, ...onTable];
    this.chart.add(...onSea.map((part) => part.object));
    this.top.add(createTable(), this.chart, ...onTable.map((part) => part.object));
    this.arrange('screen');

    /** Called with two points of the table when a screen asks to look from sea level. */
    this.onView = () => {};
    this.eye = new Vector3(0, 1, 1);
    this.lifting = 0;
  }

  /** Lays the table for a "headset", a "screen" or a "phone" held upright or on its side. */
  arrange(viewer, narrow = false) {
    this.places = PLACES[narrow ? 'narrow' : 'wide'];
    this.put(this.signpost.object, 'signpost');
    this.put(this.wind.object, 'wind');
    this.parchment.stand(viewer);
  }

  /** Puts an object in one of the PLACES. */
  put(object, place) {
    const [x, z, turn] = this.places[place];
    object.position.set(x, 0, z);
    object.rotation.y = turn;
  }

  /**
   * Enlarges the part of the sea around some cells until it fills the tray, with `margin` more
   * cells around them. With no cells, or when they are nearly everywhere, shows the whole sea.
   */
  zoom(cells = null, margin = 1) {
    this.frame.show(cells && framing(this.sea, cells, margin));
  }

  /** A point of the table above a cell; the height is enlarged with the sea. */
  above(cell, height = 0) {
    const { x, z, scale } = this.frame.goal;
    return {
      x: (cell.x - x) * CELL * scale,
      y: (this.cells.levelOf(cell) + height) * scale,
      z: (cell.z - z) * CELL * scale,
    };
  }

  /** A point on the way from a cell to another. */
  between(from, to, part, height = 0) {
    const [a, b] = [this.above(from, height), this.above(to, height)];
    return { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part, z: a.z + (b.z - a.z) * part };
  }

  /** Offers to look along a line from sea level; in the headset one just bends down. */
  suggestView(from, towards) {
    this.console.suggest('Look from sea level', () => this.onView(this.above(from, 0.03), this.above(towards, 0.03)));
  }

  /** For objects that belong to one scene: on the table, or on the sea and enlarged with it. */
  add(object, { onSea = false } = {}) {
    (onSea ? this.chart : this.top).add(object);
  }

  get height() {
    return this.top.position.y;
  }

  /** Right away: for the stick, and for the moment the viewer arrives. */
  set height(value) {
    this.top.position.y = Math.min(TABLE.highest, Math.max(TABLE.lowest, value));
    this.lifting = 0;
  }

  /** A little at a time, for the buttons. */
  lift(by) {
    this.lifting += by;
  }

  /** Back to an empty sea. What was shown before fades by itself while the new scene enters. */
  reset() {
    this.zoom();
    for (const part of this.parts) part.reset?.();
  }

  /** `eye` is where the viewer looks from, in the space of the scene. */
  update(dt, eye) {
    this.scenery.update(dt);
    if (Math.abs(this.lifting) > 1e-4) {
      const left = this.lifting * Math.exp(-dt * 12);
      this.height += this.lifting - left;
      this.lifting = left;
    }
    this.frame.update(dt);
    const { x, z, scale } = this.frame;
    this.chart.scale.setScalar(scale);
    this.chart.position.set(-x * CELL * scale, 0, -z * CELL * scale);
    this.eye.copy(eye).sub(this.top.position);
    // From sea level one looks with bare eyes: no rays in front of them.
    this.lines.object.visible = this.ships.aboard === null;
    for (const part of this.parts) part.update?.(dt, this.eye);
  }

  /** The meaning of what is on stage, without animations: equal states give equal snapshots. */
  snapshot() {
    return {
      frame: this.frame.snapshot(),
      cells: this.cells.snapshot(),
      ships: this.ships.snapshot(),
      lines: this.lines.snapshot(),
      markers: this.markers.snapshot(),
      courier: this.courier.snapshot(),
      signpost: this.signpost.snapshot(),
      tags: this.tags.snapshot(),
      wind: this.wind.snapshot(),
      parchment: this.parchment.snapshot(),
      console: this.console.snapshot(),
    };
  }
}
