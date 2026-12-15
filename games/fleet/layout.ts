/**
 * Plekken op de tekeningen (pixels op 2048 × 3072). Vakjes en tekst vallen binnen de perkamentvlakken.
 */
import type { BoatType, BuildingId } from './data';

export const IMG_W = 2048;
export const IMG_H = 3072;
export type Rect = [number, number, number, number];

/* ---------- Vloot ---------- */
const COL_X = [74, 474, 874, 1270, 1666];
const COL_W = 304;
const order: BoatType[] = ['shrimp', 'cod', 'lobster', 'swordfish', 'oyster'];

/** Kolom met de 12 vakjes. */
export const SEA_RECT = Object.fromEntries(order.map((t, i) => [t, [COL_X[i], 272, COL_W, 744] as Rect])) as Record<BoatType, Rect>;
/** De drie vergunningsbordjes per type. */
export const LIC_RECTS = Object.fromEntries(
  order.map((t, i) => [t, [1108, 1332, 1560].map((y) => [COL_X[i], y, COL_W, 150] as Rect)]),
) as Record<BoatType, Rect[]>;
/** Romp van de boten (vissen + punten). */
const HULL_CX = [234, 630, 1010, 1412, 1820];
export const BOAT_RECTS = Object.fromEntries(
  order.map((t, i) => [t, [1936, 2186, 2436].map((cy) => [(HULL_CX[i] ?? 0) - 170, cy - 170, 340, 230] as Rect)]),
) as Record<BoatType, Rect[]>;
export const FLEET_KADE: Rect = [70, 2700, 1908, 300];

/* ---------- Haven en stad ---------- */
export const HARBOR_TITLE: Rect = [460, 70, 480, 120];
export const CRAB_COL: Rect = [72, 262, 292, 656];
export const CRAB_LIC: Rect = [72, 1016, 292, 610];
export const CLUB_COL: Rect = [454, 260, 150, 514];
export const RESEARCH_COL: Rect = [458, 972, 146, 416];
export const BARGE_BANNER: Rect = [462, 1568, 528, 56];
export const INUIT_COL: Rect = [458, 2074, 146, 320];

/** Boten in de haven: middelpunt van de romp. */
export const CRAB_BOATS: [number, number][] = [
  [228, 1846],
  [228, 2096],
  [228, 2344],
];
export const RESEARCH_BOATS: [number, number][] = [
  [840, 1062],
  [840, 1290],
];
export const BARGE_HULL: [number, number] = [660, 1834];
export const CANOES: [number, number][] = [
  [836, 2168],
  [836, 2332],
];

export const MARKET_TITLE: Rect = [1362, 72, 416, 88];
export const MARKET_TABLE: Rect = [1400, 232, 304, 400];
export const WHARF_TITLE: Rect = [1262, 712, 576, 96];

const ROW_PLAQUE = [874, 1278, 1674, 2096];
const ROW_PANEL = [956, 1360, 1752, 2172];
const LEFT: [number, number, number, number] = [1190, 260, 1150, 336];
const RIGHT: [number, number, number, number] = [1662, 262, 1626, 340];
const GRID: BuildingId[][] = [
  ['casino', 'bank'],
  ['buffet', 'salvage'],
  ['pub', 'bait'],
  ['smokehouse', 'cannery'],
];
export const BUILDINGS = Object.fromEntries(
  GRID.flatMap((row, r) =>
    row.map((id, c) => {
      const [px, pw, bx, bw] = c === 0 ? LEFT : RIGHT;
      return [id, { plaque: [px, ROW_PLAQUE[r] as number, pw, 40] as Rect, panel: [bx, ROW_PANEL[r] as number, bw, 150] as Rect }];
    }),
  ),
) as Record<BuildingId, { plaque: Rect; panel: Rect }>;

export const COIN_KADE: Rect = [70, 2700, 1908, 300];
