import { ROWS, type RowKey } from '../qwixx/scoring';

/** Qwixx Mixx: twee kanten van het blad. */
export type Side = 'A' | 'B';

export interface MixRow {
  /** Kleur van het slot (bepaalt welke steen uit het spel gaat). */
  key: RowKey;
  numbers: number[];
  /** Kleur per vakje (bij kant A gemengd). */
  colors: RowKey[];
}

const UP = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const DOWN = [...UP].reverse();
const C: Record<string, RowKey> = { R: 'red', Y: 'yellow', G: 'green', B: 'blue' };
const cols = (s: string): RowKey[] => [...s].map((c) => C[c] as RowKey);
const same = (k: RowKey): RowKey[] => Array.from({ length: 11 }, () => k);

export const LAYOUTS: Record<Side, MixRow[]> = {
  // Kleuren gemixt: getallen gewoon, vakjes in verschillende kleuren
  A: [
    { key: 'red', numbers: UP, colors: cols('YYYBBBGGGRR') },
    { key: 'yellow', numbers: UP, colors: cols('RRGGGGBBYYY') },
    { key: 'green', numbers: DOWN, colors: cols('BBBYYYRRRGG') },
    { key: 'blue', numbers: DOWN, colors: cols('GGRRRRYYBBB') },
  ],
  // Getallen gemixt: rijen in één kleur, getallen door elkaar
  B: [
    { key: 'red', numbers: [10, 6, 2, 8, 3, 4, 12, 5, 9, 7, 11], colors: same('red') },
    { key: 'yellow', numbers: [9, 12, 4, 6, 7, 2, 5, 8, 11, 3, 10], colors: same('yellow') },
    { key: 'green', numbers: [8, 2, 10, 12, 6, 9, 7, 4, 5, 11, 3], colors: same('green') },
    { key: 'blue', numbers: [5, 7, 11, 9, 12, 3, 8, 10, 2, 6, 4], colors: same('blue') },
  ],
};

export const COLOR = Object.fromEntries(ROWS.map((r) => [r.key, r])) as Record<RowKey, (typeof ROWS)[number]>;
