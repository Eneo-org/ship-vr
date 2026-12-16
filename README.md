# Ship VR

How our Ship solves the problems of the game, told by one match on a tabletop sea: from the corner to the Treasure, on the deck of a ship. It runs in the browser of an Oculus Quest 1, on a laptop and on a phone.

![The table on the deck, with the sea, the parchment and the odds of every cell](docs/deck.jpg)

It is made of plain JavaScript modules and [three.js](https://threejs.org) 0.160.1, kept in this repository with fonts and data: nothing is built, and nothing is loaded from other sites.

## Try it

On the computer you need [Node.js](https://nodejs.org) 20 or later:

```bash
node tools/serve.mjs
```

Then open http://localhost:8080.

### On the Quest, without publishing anything

1. Turn on developer mode for the headset, connect it to the computer with a USB cable, and allow debugging from inside the headset.
2. Start the server as above.
3. Let the headset reach it:

   ```bash
   adb reverse tcp:8080 tcp:8080
   ```

4. In the browser of the Quest open `http://localhost:8080` and choose **Enter VR**.

The `adb reverse` command has to be given again every time the cable is unplugged.

## Commands

The buttons are on the rim of the table, in front of the sea: **Back**, **Chapters** and **Next**, plus the choices of some scenes.

| | Next | Back | Chapters | Buttons of the table |
|---|---|---|---|---|
| Controllers | trigger | B or Y | A or X | point and pull the trigger, or touch them with the tip |
| Bare hands | pinch | | | point and pinch, or push them with the index finger |
| Laptop | click, → or space | right click or ← | M | click |
| Phone | tap | | | tap |

In the headset the table comes to the right height for who stands and who sits; the stick, or the two small arrows on the table, adjust it. On a screen, drag to go around the sea and use the wheel, or two fingers, to get closer.

## How it is organised

| Where | What |
|---|---|
| `src/story.js` | the ordered list of the scenes, and the moments of the match |
| `src/texts.js` | every word on the parchment |
| `src/director.js` | next, back, menu, and the starting state of every scene |
| `src/scenes/` | one file per scene, all with the same interface |
| `src/stage/` | what the scenes share: cells, Ships, rays, parchment, buttons, scenery |
| `src/props/` | objects that belong to one scene: the scales, the gate, the chest |
| `src/logic/` | grid, sight, wind, routes, odds, costs: no three.js here |
| `src/viewer/` | headset, screen and page |
| `data/mappa.json` | the map of the slides |

### Moving, removing or adding a scene

Each line of `STORY`, in `src/story.js`, is a scene. Move it, delete it or add one: nothing else has to change. A new scene is a file in `src/scenes/`, with its words in `src/texts.js`:

```js
export default {
  id: 'example',

  // Optional: routes and costs, worked out once while the page loads. `numbers` fill the texts.
  plan(state) { return { numbers: {} }; },

  // Optional: how the match changes, when the scene changes it.
  after(state) { return momentOf(state, { round: state.round + 1 }); },

  enter(stage, state) {},                 // draws the starting picture from `state` alone
  steps: { first(stage, state, script) {} }, // what each step adds, at which second
  update(dt) {},                          // optional, at every frame
  exit() {},                              // optional, frees what the scene made
};
```

A scene always starts from the state of its line, never from what is left on the stage, so coming from the menu or from the scene before gives the same picture. If after a move the round, the Ship or the cells of two neighbours no longer fit together, the menu and the console of the browser say so.

### Heights and colours

They mean the same in every scene. A fact makes cells go down, an opinion lifts them. Possible cells are blue, higher and darker when more likely, in equal steps for the weights 1, 8 and 64; cells ruled out are low and light; Islands and cliffs are always the highest.

![Debug mode: an Island stops the red line of sight, yet the view shows the red Ship](docs/sea.jpg)

## Tests

```bash
npm test
```

They check the logic against the numbers of the slides (256 → 51 → 48 cells, 2% → 0.5% → 2.4% → 7.1%, 355 and 68 cells explored for the same 23 rounds, 8 rounds around the rock and 4 across it), and that every step looks the same from the menu, going forward and going back.

## Measures

Add `?stats` to the address to see them live, on the page and on a board next to the table.

| | Measured | Limit we gave ourselves |
|---|---|---|
| Draw calls per frame, in VR, both eyes | 62 at most | 100 (400 for the Quest 1) |
| Triangles per frame, in VR, both eyes | 65,224 at most | 350,000 |
| Draw calls and triangles on a screen | 35 and 32,518 at most | |
| Weight of the page, compressed | 278 KB | |
| Frames per second on a MacBook with an M1 Pro | 120 | |
| Frames per second on the Quest 1 | **not measured yet** | 72 |

The VR numbers come from a Quest 1 emulated in the browser of the Mac, not from the headset. On the headset these still have to be checked: speed, size of the words, the blur at the edges of the view, and bare hands.

If something is off on the headset, two more options can be tried in the address: `?scale=1.2` for a sharper picture (slower), `?foveation=0` to remove the blur at the edges (from 0 to 1, normally 0.5).

## Publishing it on GitHub Pages

The repository has to be public, unless the account has a paid plan. In **Settings → Pages** choose **Deploy from a branch**, then `main` and `/ (root)`. All paths are relative, so it works under any name.

## Credits

[three.js](vendor/three-0.160.1/LICENSE) is under the MIT licence; the fonts [Bree Serif](fonts/LICENSE-bree-serif.txt) and [Amarante](fonts/LICENSE-amarante.txt) are under the SIL Open Font License. Ships, Islands and scenery are drawn by the code of this repository.

The scenes are examples prepared on our map, not recorded matches.
