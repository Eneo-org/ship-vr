// Colours, sizes and heights shared by the whole stage. Lengths are in metres.

export const COLORS = {
  paper: '#F1E3BF',
  paperEdge: '#CDB282',
  ink: '#46371E',
  title: '#5F4E2C',
  blue: '#1F5478',
  red: '#B22218',

  excluded: '#FAF0D7',
  possible: { 1: '#BED6E4', 8: '#5C94B8', 64: '#1F5478' },
  explored: '#E3B960',
  land: '#7A633E',
  cliff: '#6B5638',
  depth: '#2C5A74',

  wood: '#8A5A34',
  woodDark: '#5D3A20',
  woodLight: '#B98A55',
  brass: '#D9A441',
  rope: '#CDB07A',
  sail: '#F7EBCF',
  green: '#6F9450',
  leaf: '#4C7F46',
  sand: '#E2C98F',
  stone: '#6E6253',

  sky: '#BDE0EA',
  ocean: '#2F809F',
  oceanFar: '#93C7D6',
  foam: '#E6F3F4',
};

/** From the centre of a cell to its corner: the sea is one metre wide. */
export const CELL = 0.0231;

/**
 * The height of a cell says how likely it is, in equal steps and in every scene:
 * ruled out is low, possible is higher, and no cell reaches the land.
 */
export const HEIGHTS = {
  excluded: 0.004,
  possible: { 1: 0.011, 8: 0.018, 64: 0.025 },
  land: 0.034,
};

/** Above the highest cell and below the Islands: rays, routes and outlines. */
export const LINE_HEIGHT = 0.029;

/** The table stands this far in front of the viewer, and this much below the eyes. */
export const TABLE = {
  distance: 0.98,
  belowEyes: 0.66,
  lowest: 0.42,
  highest: 1.25,
  standing: 0.95,
  width: 1.66,
  depth: 1.4,
  middle: 0.022,
};

export const PARCHMENT = { width: 1.4, height: 0.82, bottom: 0.11 };

/** Behind the sea: large for who stands at the table, smaller and closer on a screen. */
export const PARCHMENT_PLACES = {
  headset: { scale: 1, z: -0.69 },
  screen: { scale: 0.74, z: -0.585 },
};

/** Under this ratio of width to height a small screen does not show the sides of the table. */
export const NARROW = 1.25;

/**
 * Where the things around the sea stand: x, z and the turn towards the viewer. On a phone held
 * upright the sides of the table are out of sight, but the parchment leaves room at the back.
 */
export const PLACES = {
  wide: {
    signpost: [-0.665, -0.43, 0.32], wind: [-0.655, 0.385, 0], balance: [0.665, -0.36, -0.34], crate: [-0.655, 0.385, 0.25],
  },
  narrow: {
    signpost: [-0.36, -0.64, 0.12], wind: [0.02, -0.64, 0], balance: [0.34, -0.68, -0.1], crate: [0.36, -0.64, -0.15],
  },
};
