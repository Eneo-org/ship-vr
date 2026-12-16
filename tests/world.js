// Shared by the tests: the real map, and the results written in the brief.

import { readFileSync } from 'node:fs';
import { createSea } from '../src/logic/sea.js';
import { createWind } from '../src/logic/wind.js';
import { CLUES } from '../src/story.js';

export const data = JSON.parse(readFileSync(new URL('../data/mappa.json', import.meta.url), 'utf8'));
export const sea = createSea(data);
export const wind = createWind(data.windTowards);
export const world = { sea, wind, clues: CLUES };
