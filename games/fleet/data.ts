/**
 * Fleet: The Dice Game — opbouw van het scoreblad (overgenomen van het echte blad).
 * Alle kolommen vul je van boven naar beneden; nooit overslaan.
 * Cel-soorten: 'box' = gewoon vakje, 'L' = vergunning, 'B' = boot te water,
 * 'LB' = jij kiest (vergunning of boot), 'F' = eigen visronde (kapiteinsclub),
 * 'done' = rond vakje dat een gebouw afmaakt.
 */

export type Cell = 'box' | 'L' | 'B' | 'LB' | 'F' | 'done';

export type BoatType = 'shrimp' | 'cod' | 'lobster' | 'swordfish' | 'oyster';
export const BOAT_TYPES: BoatType[] = ['shrimp', 'cod', 'lobster', 'swordfish', 'oyster'];

export const BOAT_NAMES: Record<BoatType, string> = {
  shrimp: 'Garnaal',
  cod: 'Kabeljauw',
  lobster: 'Kreeft',
  swordfish: 'Zwaardvis',
  oyster: 'Oester',
};

/** Kolom per boottype (12 vakjes; de eerste 3 vul je bij de start van jouw starttype). */
export const SEA_COLUMN: Cell[] = ['box', 'L', 'B', 'box', 'LB', 'box', 'B', 'box', 'LB', 'box', 'box', 'LB'];
export const START_CELLS = 3;

/** Per boottype: punten per boot, vis per boot, punten voor vergunning niveau 3. */
export const BOATS: Record<BoatType, { vp: number; fish: number; license3Vp: number }> = {
  shrimp: { vp: 2, fish: 4, license3Vp: 5 },
  cod: { vp: 1, fish: 4, license3Vp: 6 },
  lobster: { vp: 1, fish: 4, license3Vp: 7 },
  swordfish: { vp: 2, fish: 4, license3Vp: 4 },
  // Oesterboten: capaciteit hangt af van het vergunningsniveau
  oyster: { vp: 1, fish: 6, license3Vp: 3 },
};
export const BOATS_PER_TYPE = 3;
export const OYSTER_CAPACITY = [6, 6, 8, 10]; // index = vergunningsniveau (0 kan niet: eerste boot komt na de vergunning)
export const LICENSES_PER_TYPE = 3;
/** Bij de tweede vergunning van een soort. */
export const SECOND_LICENSE_COINS = 2;

/** Kreeft-inkomen: [minimaal aantal boten, munten] per niveau (hoogste drempel telt). */
export const LOBSTER_INCOME: [number, number][][] = [
  [],
  [
    [2, 1],
    [8, 2],
  ],
  [
    [2, 1],
    [5, 2],
  ],
  [
    [2, 1],
    [5, 2],
    [10, 3],
  ],
];

/* ------------------------------------------------------------------ */
/* Haven                                                               */
/* ------------------------------------------------------------------ */

export type HarborId = 'kingcrab' | 'club' | 'research' | 'barge' | 'inuit';
export const HARBOR_ORDER: HarborId[] = ['kingcrab', 'club', 'research', 'barge', 'inuit'];

export const HARBOR: Record<HarborId, { name: string; cells: Cell[]; boats?: { fish: number; vp: number; count: number } }> = {
  kingcrab: { name: 'Koningskrab', cells: ['box', 'box', 'box', 'box', 'L', 'box', 'B', 'box', 'B', 'box', 'B'], boats: { fish: 4, vp: 3, count: 3 } },
  club: { name: 'Kapiteinsclub', cells: ['box', 'F', 'box', 'box', 'F', 'box', 'box', 'F'] },
  research: { name: 'Onderzoeksschip', cells: ['B', 'B'], boats: { fish: 0, vp: 1, count: 2 } },
  barge: { name: 'Vrachtschip', cells: ['box', 'box', 'B'], boats: { fish: 10, vp: 0, count: 1 } },
  inuit: { name: 'Inuit', cells: ['B', 'box', 'B'], boats: { fish: 4, vp: 0, count: 2 } },
};

export const KING_CRAB_LICENSE_VP = 5;
export const KING_CRAB_BONUS_MAX = 10;
export type CrabBonus = 'building' | 'fish6' | 'license' | 'coins10';
export const CRAB_BONUSES: { id: CrabBonus; vp: number; per: string }[] = [
  { id: 'building', vp: 2, per: 'per gebouw' },
  { id: 'fish6', vp: 1, per: 'per 6 vissen' },
  { id: 'license', vp: 1, per: 'per vergunning' },
  { id: 'coins10', vp: 1, per: 'per 10 munten' },
];

/* ------------------------------------------------------------------ */
/* Markt en kade                                                       */
/* ------------------------------------------------------------------ */

/** Markt: [vanaf aantal vissen, munten]. */
export const MARKET: [number, number][] = [
  [0, 2],
  [5, 3],
  [12, 4],
  [20, 5],
  [30, 6],
  [40, 7],
];

export type BuildingId = 'casino' | 'bank' | 'buffet' | 'salvage' | 'pub' | 'bait' | 'smokehouse' | 'cannery';
export const WHARF_ORDER: BuildingId[] = ['casino', 'bank', 'salvage', 'bait', 'cannery', 'smokehouse', 'pub', 'buffet'];

export const WHARF: Record<BuildingId, { name: string; cells: Cell[]; vp: number; text: string }> = {
  casino: { name: 'Casino', cells: ['box', 'done'], vp: 2, text: 'Steen opnieuw gooien' },
  bank: { name: 'Bank', cells: ['done', 'done', 'done'], vp: 2, text: '2 pt per vakje' },
  buffet: { name: 'Visbuffet', cells: ['done'], vp: 0, text: '' },
  salvage: { name: 'Sloperij', cells: ['box', 'done'], vp: 2, text: '3× steen als ⭐' },
  pub: { name: 'Visserscafé', cells: ['box', 'box', 'box', 'done'], vp: 10, text: 'Alles vol' },
  bait: { name: 'Aashandel', cells: ['box', 'done'], vp: 2, text: 'Steen als munt = 2' },
  smokehouse: { name: 'Rokerij', cells: ['box', 'done'], vp: 3, text: 'Markt +2 munten' },
  cannery: { name: 'Conservenfabriek', cells: ['done'], vp: 1, text: 'Inkomen +1 per volle boot' },
};
export const BANK_VP_PER_CELL = 2;
export const SALVAGE_USES = 3;
/** Visbuffet: punten per aantal verschillende zeshoeken (volgorde op het blad). */
export const BUFFET_HEXES: BoatType[] = ['shrimp', 'oyster', 'swordfish', 'lobster', 'cod'];
export const BUFFET_VP = [0, 1, 3, 6, 10, 15];

/* ------------------------------------------------------------------ */
/* Munten, rondes, solo                                                */
/* ------------------------------------------------------------------ */

/** Muntenrij: 118 vakjes; op deze nummers staat een ster (steractie). */
export const COIN_MAX = 118;
const starsIn = (base: number, offs: number[]): number[] => offs.map((o) => base + o);
export const COIN_STARS = new Set<number>([
  3, 6, 9, 12, 15, 18,
  22, 26, 30, 34, 38,
  ...starsIn(40, [3, 8, 13, 18]),
  ...starsIn(60, [3, 8, 13, 18]),
  ...starsIn(80, [3, 8, 13, 18]),
  ...starsIn(100, [3, 8, 13, 18]),
]);
export const START_COINS = 1;
export const INCOME_MAX = 10;

export const ROUNDS = 10;
export const SOLO_ROUNDS = 8;
export const isFishingRound = (round: number): boolean => round % 2 === 0;

/** Stenen in de pot: [bootstenen in bootfase, stadsstenen in stadsfase] per aantal spelers (altijd +1 bootsteen in de stad). */
export const DICE_POOL: Record<number, [number, number]> = { 1: [3, 2], 2: [3, 2], 3: [4, 3], 4: [5, 4] };

export type DieFace = BoatType | 'coins3' | 'harbor' | 'wharf' | 'market';

/** Solo: volgorde waarin de fiches van kapitein Ruth doorschuiven. */
export const SOLO_LOOPS = {
  boat: BOAT_TYPES,
  harbor: HARBOR_ORDER,
  wharf: WHARF_ORDER,
};
export const SOLO_START = { boat: 'shrimp' as BoatType, harbor: 'kingcrab' as HarborId, wharf: 'casino' as BuildingId };
export const SOLO_TOWN_PRIORITY: ('harbor' | 'wharf' | 'boat' | 'market')[] = ['harbor', 'wharf', 'boat', 'market'];

export const SOLO_RANKS: [number, string][] = [
  [85, 'Zoute kapitein'],
  [75, 'O kapitein, mijn kapitein'],
  [65, 'Stuurman'],
  [50, 'Dekknecht'],
  [0, 'Groentje'],
];
