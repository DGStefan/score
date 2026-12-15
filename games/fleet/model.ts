/**
 * Fleet: The Dice Game — spelmotor. Zuivere functies: blad in, nieuw blad + meldingen uit.
 * De app weet niet welke steen je koos: jij tikt het vak aan, de app rekent alle gevolgen door.
 */
import {
  BOATS,
  BOAT_TYPES,
  BOAT_NAMES,
  BOATS_PER_TYPE,
  BUFFET_VP,
  COIN_MAX,
  COIN_STARS,
  CRAB_BONUSES,
  HARBOR,
  INCOME_MAX,
  KING_CRAB_BONUS_MAX,
  KING_CRAB_LICENSE_VP,
  LICENSES_PER_TYPE,
  LOBSTER_INCOME,
  MARKET,
  OYSTER_CAPACITY,
  SALVAGE_USES,
  SEA_COLUMN,
  SECOND_LICENSE_COINS,
  START_CELLS,
  START_COINS,
  WHARF,
  BANK_VP_PER_CELL,
  type BoatType,
  type BuildingId,
  type CrabBonus,
  type HarborId,
} from './data';

export interface Sheet {
  start: BoatType | null;
  /** Ingevulde vakjes per kolom (van boven). */
  sea: Record<BoatType, number>;
  /** Solo: door kapitein Ruth doorgestreept (van onder). */
  seaX: Record<BoatType, number>;
  lic: Record<BoatType, number>;
  /** Vissen per boot die te water is. */
  boats: Record<BoatType, number[]>;
  harbor: Record<HarborId, number>;
  harborX: Record<HarborId, number>;
  crabLic: boolean;
  crabBonus: CrabBonus | null;
  crab: number[];
  research: number;
  barge: number | null;
  inuit: number[];
  wharf: Record<BuildingId, number>;
  wharfX: Record<BuildingId, number>;
  buffet: BoatType[];
  salvage: number;
  coins: number;
  /** Solo: doorgestreepte sterren op de muntenrij. */
  coinX: number[];
  /** Openstaande steracties. */
  stars: number;
  round: number;
  income: boolean;
  fished: boolean;
}

export interface Result {
  sheet: Sheet;
  messages: string[];
  error?: string;
}

const rec = <K extends string, V>(keys: readonly K[], v: () => V): Record<K, V> => Object.fromEntries(keys.map((k) => [k, v()])) as Record<K, V>;
const HARBOR_IDS = Object.keys(HARBOR) as HarborId[];
const WHARF_IDS = Object.keys(WHARF) as BuildingId[];

export function emptySheet(): Sheet {
  return {
    start: null,
    sea: rec(BOAT_TYPES, () => 0),
    seaX: rec(BOAT_TYPES, () => 0),
    lic: rec(BOAT_TYPES, () => 0),
    boats: rec(BOAT_TYPES, () => [] as number[]),
    harbor: rec(HARBOR_IDS, () => 0),
    harborX: rec(HARBOR_IDS, () => 0),
    crabLic: false,
    crabBonus: null,
    crab: [],
    research: 0,
    barge: null,
    inuit: [],
    wharf: rec(WHARF_IDS, () => 0),
    wharfX: rec(WHARF_IDS, () => 0),
    buffet: [],
    salvage: 0,
    coins: START_COINS,
    coinX: [],
    stars: 0,
    round: 1,
    income: false,
    fished: false,
  };
}

/* ------------------------------------------------------------------ */
/* Kladblok voor één actie                                             */
/* ------------------------------------------------------------------ */

class Draft {
  s: Sheet;
  messages: string[] = [];
  constructor(s: Sheet) {
    this.s = structuredClone(s);
  }
  coins(n: number, why: string): void {
    let got = 0;
    const at = this.messages.length;
    for (let k = 0; k < n && this.s.coins < COIN_MAX; k++) {
      this.s.coins++;
      got++;
      if (COIN_STARS.has(this.s.coins) && !this.s.coinX.includes(this.s.coins)) {
        this.s.stars++;
        this.messages.push('⭐ Steractie: vul een vakje naar keuze');
      }
    }
    if (got) this.messages.splice(at, 0, `+${got} munt${got === 1 ? '' : 'en'} (${why})`);
  }
  done(): Result {
    return { sheet: this.s, messages: this.messages };
  }
}

const fail = (s: Sheet, error: string): Result => ({ sheet: s, messages: [], error });

/* ------------------------------------------------------------------ */
/* Hulpfuncties                                                        */
/* ------------------------------------------------------------------ */

export const boatCap = (s: Sheet, t: BoatType): number => (t === 'oyster' ? (OYSTER_CAPACITY[s.lic.oyster] ?? 6) : BOATS[t].fish);
const BARGE_CAP = HARBOR.barge.boats?.fish ?? 10;
const CRAB_CAP = HARBOR.kingcrab.boats?.fish ?? 4;
const INUIT_CAP = HARBOR.inuit.boats?.fish ?? 4;

export function fullBoats(s: Sheet): number {
  let n = 0;
  for (const t of BOAT_TYPES) n += s.boats[t].filter((f) => f >= boatCap(s, t)).length;
  n += s.crab.filter((f) => f >= CRAB_CAP).length;
  n += s.inuit.filter((f) => f >= INUIT_CAP).length;
  if (s.barge != null && s.barge >= BARGE_CAP) n++;
  return n;
}

export function launchedBoats(s: Sheet): number {
  return BOAT_TYPES.reduce((n, t) => n + s.boats[t].length, 0) + s.crab.length + s.research + (s.barge != null ? 1 : 0) + s.inuit.length;
}

export function totalFish(s: Sheet): number {
  const sum = (a: number[]): number => a.reduce((x, y) => x + y, 0);
  return BOAT_TYPES.reduce((n, t) => n + sum(s.boats[t]), 0) + sum(s.crab) + sum(s.inuit) + (s.barge ?? 0);
}

export const buildingDone = (s: Sheet, id: BuildingId): boolean => s.wharf[id] >= WHARF[id].cells.length;

/** Vrije vakjes in een deel (rekening houdend met doorstrepen door Ruth). */
export const seaLeft = (s: Sheet, t: BoatType): number => SEA_COLUMN.length - s.seaX[t] - s.sea[t];
export const harborLeft = (s: Sheet, id: HarborId): number => HARBOR[id].cells.length - s.harborX[id] - s.harbor[id];
export const wharfLeft = (s: Sheet, id: BuildingId): number => WHARF[id].cells.length - s.wharfX[id] - s.wharf[id];

function launch(d: Draft, what: string): void {
  const cod = d.s.lic.cod;
  d.messages.push(`⛵ ${what} te water`);
  if (cod) d.coins(cod, 'kabeljauwvergunning');
}

function launchBoat(d: Draft, t: BoatType): void {
  if (d.s.boats[t].length >= BOATS_PER_TYPE) return;
  d.s.boats[t].push(0);
  launch(d, `${BOAT_NAMES[t]}boot`);
}

function licenseUp(d: Draft, t: BoatType): void {
  if (d.s.lic[t] >= LICENSES_PER_TYPE) return;
  d.s.lic[t]++;
  d.messages.push(`📜 ${BOAT_NAMES[t]}vergunning niveau ${d.s.lic[t]}`);
  if (d.s.lic[t] === 2) d.coins(SECOND_LICENSE_COINS, 'tweede vergunning');
}

/* ------------------------------------------------------------------ */
/* Vakjes invullen                                                     */
/* ------------------------------------------------------------------ */

export type SeaChoice = 'L' | 'B';

/** Welke keuzes zijn er bij het volgende vakje in deze kolom? (alleen bij V-of-B) */
export function seaOptions(s: Sheet, t: BoatType): SeaChoice[] {
  const cell = SEA_COLUMN[s.sea[t]];
  if (cell !== 'LB') return [];
  const out: SeaChoice[] = [];
  if (s.lic[t] < LICENSES_PER_TYPE) out.push('L');
  if (s.boats[t].length < BOATS_PER_TYPE) out.push('B');
  return out;
}

export function fillSea(s: Sheet, t: BoatType, choice?: SeaChoice): Result {
  if (seaLeft(s, t) <= 0) return fail(s, `${BOAT_NAMES[t]}: alles is vol`);
  const d = new Draft(s);
  const cell = SEA_COLUMN[s.sea[t]];
  d.s.sea[t]++;
  if (cell === 'L') licenseUp(d, t);
  else if (cell === 'B') launchBoat(d, t);
  else if (cell === 'LB') {
    const opts = seaOptions(s, t);
    const pick = choice ?? opts[0];
    if (pick === 'L' && opts.includes('L')) licenseUp(d, t);
    else if (pick === 'B' && opts.includes('B')) launchBoat(d, t);
  }
  return d.done();
}

/** Startbonus: de eerste 3 vakjes van een boottype. */
export function startWith(s: Sheet, t: BoatType): Sheet {
  let cur: Sheet = { ...s, start: t };
  for (let i = 0; i < START_CELLS; i++) cur = fillSea(cur, t).sheet;
  return { ...cur, stars: 0 };
}

export function fillHarbor(s: Sheet, id: HarborId, bonus?: CrabBonus): Result {
  if (harborLeft(s, id) <= 0) return fail(s, `${HARBOR[id].name}: alles is vol`);
  const d = new Draft(s);
  const cell = HARBOR[id].cells[s.harbor[id]];
  d.s.harbor[id]++;
  if (id === 'kingcrab' && cell === 'L') {
    d.s.crabLic = true;
    d.s.crabBonus = bonus ?? null;
    d.messages.push('🦀 Koningskrabvergunning');
  } else if (cell === 'B') {
    if (id === 'kingcrab') {
      d.s.crab.push(0);
      launch(d, 'Koningskrabboot');
    } else if (id === 'research') {
      d.s.research++;
      launch(d, 'Onderzoeksschip');
    } else if (id === 'barge') {
      d.s.barge = 0;
      launch(d, 'Vrachtschip');
    } else if (id === 'inuit') {
      d.s.inuit.push(0);
      launch(d, 'Kano');
    }
  } else if (cell === 'F') {
    d.messages.push('🎣 Kapiteinsclub: eigen visronde');
    fishInto(d, true, false);
  }
  return d.done();
}

/** Krijgt het volgende havenvakje een koningskrabbonus-keuze? */
export const needsCrabBonus = (s: Sheet, id: HarborId): boolean => id === 'kingcrab' && HARBOR.kingcrab.cells[s.harbor.kingcrab] === 'L';

export function fillWharf(s: Sheet, id: BuildingId): Result {
  if (wharfLeft(s, id) <= 0) return fail(s, `${WHARF[id].name}: alles is vol`);
  const d = new Draft(s);
  d.s.wharf[id]++;
  if (buildingDone(d.s, id)) d.messages.push(`🏠 ${WHARF[id].name} af`);
  return d.done();
}

export function buffetHex(s: Sheet, t: BoatType): Result {
  if (!buildingDone(s, 'buffet')) return fail(s, 'Maak eerst het visbuffet af');
  if (s.buffet.includes(t)) return fail(s, 'Deze zeshoek is al ingevuld');
  const d = new Draft(s);
  d.s.buffet.push(t);
  d.messages.push(`🍽️ Visbuffet: ${BOAT_NAMES[t]}`);
  return d.done();
}

export function useSalvage(s: Sheet): Result {
  if (!buildingDone(s, 'salvage')) return fail(s, 'Maak eerst de sloperij af');
  if (s.salvage >= SALVAGE_USES) return fail(s, 'De sloperij is al 3× gebruikt');
  const d = new Draft(s);
  d.s.salvage++;
  d.s.stars++;
  d.messages.push('⭐ Sloperij: steen als steractie');
  return d.done();
}

/* ------------------------------------------------------------------ */
/* Fases                                                               */
/* ------------------------------------------------------------------ */

function fishInto(d: Draft, personal: boolean, oysterCoin: boolean): void {
  const s = d.s;
  let caught = 0;
  // Vrachtschip eerst: 1 vis per volle boot
  if (s.barge != null) {
    const add = Math.min(fullBoats(s), BARGE_CAP - s.barge);
    s.barge += add;
    caught += add;
  }
  let coins = 0;
  for (const t of BOAT_TYPES) {
    const cap = boatCap(s, t);
    s.boats[t] = s.boats[t].map((f) => {
      if (f >= cap) return f;
      if (t === 'oyster') {
        if (oysterCoin && s.lic.oyster >= 1) {
          coins++;
          caught++;
          return f + 1;
        }
        const n = Math.min(2, cap - f);
        caught += n;
        return f + n;
      }
      caught++;
      return f + 1;
    });
  }
  s.crab = s.crab.map((f) => (f < CRAB_CAP ? (caught++, f + 1) : f));
  s.inuit = s.inuit.map((f) => (f < INUIT_CAP ? (caught++, f + 1) : f));
  d.messages.push(`🐟 ${caught} vis${caught === 1 ? '' : 'sen'} gevangen`);
  if (coins) d.coins(coins, 'oesters');
  if (!personal) {
    const sw = s.lic.swordfish;
    if (sw === 1 || sw === 2) {
      s.stars++;
      d.messages.push('⭐ Zwaardvis: steractie');
    }
    if (sw === 2) d.coins(1, 'zwaardvis');
    if (sw === 3) {
      s.stars += 2;
      d.messages.push('⭐⭐ Zwaardvis: 2 steracties');
    }
  }
}

export function fish(s: Sheet, oysterCoin = false): Result {
  const d = new Draft(s);
  fishInto(d, false, oysterCoin);
  d.s.fished = true;
  return d.done();
}

export function incomeAmount(s: Sheet): { total: number; parts: string[] } {
  const parts = ['1 basis'];
  let total = 1;
  const lv = s.lic.lobster;
  if (lv) {
    const boats = launchedBoats(s);
    let bonus = 0;
    for (const [min, c] of LOBSTER_INCOME[lv] ?? []) if (boats >= min) bonus = c;
    if (bonus) {
      total += bonus;
      parts.push(`${bonus} kreeft`);
    }
  }
  if (buildingDone(s, 'cannery')) {
    const full = fullBoats(s);
    if (full) {
      total += full;
      parts.push(`${full} conservenfabriek`);
    }
  }
  return { total: Math.min(INCOME_MAX, total), parts };
}

export function income(s: Sheet): Result {
  const d = new Draft(s);
  d.coins(incomeAmount(s).total, 'inkomen');
  d.s.income = true;
  return d.done();
}

export function marketAmount(s: Sheet): number {
  const fish = totalFish(s);
  let n = 0;
  for (const [from, c] of MARKET) if (fish >= from) n = c;
  return n + (buildingDone(s, 'smokehouse') ? 2 : 0);
}

export function market(s: Sheet): Result {
  const d = new Draft(s);
  d.coins(marketAmount(s), 'markt');
  return d.done();
}

export const dieCoinAmount = (s: Sheet): number => (buildingDone(s, 'bait') ? 2 : 1);

export function dieAsCoin(s: Sheet): Result {
  const d = new Draft(s);
  d.coins(dieCoinAmount(s), 'steen als munt');
  return d.done();
}

export function threeCoins(s: Sheet): Result {
  const d = new Draft(s);
  d.coins(3, '3 munten');
  return d.done();
}

export function useStar(s: Sheet): Result {
  if (s.stars <= 0) return fail(s, 'Geen open steracties');
  return { sheet: { ...s, stars: s.stars - 1 }, messages: [] };
}

export function nextRound(s: Sheet): Result {
  return { sheet: { ...s, round: s.round + 1, income: false, fished: false }, messages: [] };
}

/* ------------------------------------------------------------------ */
/* Telling                                                             */
/* ------------------------------------------------------------------ */

export interface Score {
  fish: number;
  boats: number;
  licenses: number;
  buildings: number;
  bonus: number;
  total: number;
}

export function licenseCount(s: Sheet): number {
  return BOAT_TYPES.reduce((n, t) => n + s.lic[t], 0) + (s.crabLic ? 1 : 0);
}

export function crabBonusPoints(s: Sheet): number {
  if (!s.crabLic || !s.crabBonus) return 0;
  const b = CRAB_BONUSES.find((x) => x.id === s.crabBonus);
  if (!b) return 0;
  const count =
    s.crabBonus === 'building'
      ? (Object.keys(WHARF) as BuildingId[]).filter((id) => buildingDone(s, id)).length
      : s.crabBonus === 'fish6'
        ? Math.floor(totalFish(s) / 6)
        : s.crabBonus === 'license'
          ? licenseCount(s)
          : Math.floor(s.coins / 10);
  return Math.min(KING_CRAB_BONUS_MAX, count * b.vp);
}

export function buildingPoints(s: Sheet, id: BuildingId): number {
  if (id === 'bank') return s.wharf.bank * BANK_VP_PER_CELL;
  if (!buildingDone(s, id)) return 0;
  if (id === 'buffet') return BUFFET_VP[s.buffet.length] ?? 0;
  return WHARF[id].vp;
}

export function score(s: Sheet): Score {
  const fishPts = totalFish(s);
  const boats =
    BOAT_TYPES.reduce((n, t) => n + s.boats[t].length * BOATS[t].vp, 0) +
    s.crab.length * (HARBOR.kingcrab.boats?.vp ?? 3) +
    s.research * (HARBOR.research.boats?.vp ?? 1);
  const licenses = (s.crabLic ? KING_CRAB_LICENSE_VP : 0) + BOAT_TYPES.reduce((n, t) => n + (s.lic[t] >= 3 ? BOATS[t].license3Vp : 0), 0);
  const buildings = (Object.keys(WHARF) as BuildingId[]).reduce((n, id) => n + buildingPoints(s, id), 0);
  const bonus = crabBonusPoints(s);
  return { fish: fishPts, boats, licenses, buildings, bonus, total: fishPts + boats + licenses + buildings + bonus };
}
