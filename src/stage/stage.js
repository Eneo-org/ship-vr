// The stage shared by every scene. Scenes command it with plain words (weigh a cell, sail a
// Ship, draw a ray) and never touch three.js, except for objects of their own.

import {
  AmbientLight, DirectionalLight, Group, Scene, Vector3,
} from '../three.js';
import { Cells } from './cells.js';
import { Console } from './console.js';
import { Courier } from './courier.js';
import { createLand } from './land.js';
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

    this.cells = new Cells(sea);
    this.ships = new Ships(this.cells);
    this.lines = new Lines(this.cells);
    this.markers = new Markers(this.cells);
    this.courier = new Courier();
    this.signpost = new Signpost();
    this.tags = new Tags(this.cells);
    this.wind = new WindRose();
    this.parchment = new Parchment();
    this.console = new Console();
    this.parts = [
      this.cells, this.ships, this.lines, this.markers, this.courier, this.signpost, this.tags,
      this.wind, this.parchment, this.console,
    ];
    this.top.add(createTable(), createLand(sea), ...this.parts.map((part) => part.object));

    this.arrange('screen');

    /** Called when the viewer of a screen asks for another view: { cell, towards }. */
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

  /** A point above a cell, in metres from the centre of the sea. */
  above(cell, height = 0) {
    return { x: cell.x * CELL, y: this.cells.levelOf(cell) + height, z: cell.z * CELL };
  }

  /** Offers to look along a line from sea level; in the headset one just bends down. */
  suggestView(cell, towards) {
    this.console.suggest('Look from sea level', () => this.onView({ cell, towards }));
  }

  /** The same, for what happens in a small corner of the sea. */
  suggestCloser(cell) {
    this.console.suggest('Look closer', () => this.onView({ cell }));
  }

  /** For objects that belong to one scene. */
  add(object) {
    this.top.add(object);
  }

  remove(object) {
    this.top.remove(object);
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
    this.eye.copy(eye).sub(this.top.position);
    for (const part of this.parts) part.update?.(dt, this.eye);
  }

  /** The meaning of what is on stage, without animations: equal states give equal snapshots. */
  snapshot() {
    return {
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
