/**
 * Rolling Realms — spelmotor: rondes, beurten, dobbelstenen en hulpbronnen.
 * De rijkjes zelf staan in realms.ts.
 */

export type Res = 'pumpkin' | 'heart' | 'coin';
export type Gain = Partial<Record<Res, number>>;
export const RES: Res[] = ['pumpkin', 'heart', 'coin'];
export const RES_ICON: Record<Res, string> = { pumpkin: '🎃', heart: '❤️', coin: '🪙' };
export const RES_NAME: Record<Res, string> = { pumpkin: 'pompoen', heart: 'hartje', coin: 'munt' };

/** Hoeveel je per ronde van elke hulpbron kunt verdienen (rondjes op de hulpbronkaart). */
export const RES_CAP: Record<Res, number> = { pumpkin: 12, heart: 12, coin: 12 };

export const ROUNDS = 3;
export const TURNS = 9;
export const MAX_STARS = 6;

export type RealmId =
  | 'castles'
  | 'cities'
  | 'charterstone'
  | 'euphoria'
  | 'littlescythe'
  | 'pendulum'
  | 'scythe'
  | 'tapestry'
  | 'society'
  | 'viticulture'
  | 'wingspan';

export interface Die {
  id: string;
  value: number;
  /** Index van de gegooide steen (0/1); null = extra steen via hulpbronnen. */
  src: 0 | 1 | null;
  used: boolean;
  /** 3 pompoenen besteed: mag in een rijk dat deze beurt al gebruikt is. */
  bypass: boolean;
}

export interface RoundState {
  realms: RealmId[];
  turn: number;
  /** De worp zoals gegooid (null = nog niet gegooid deze beurt). */
  rolled: [number, number] | null;
  dice: Die[];
  activated: RealmId[];
  /** Omcirkeld en nog niet besteed. */
  res: Record<Res, number>;
  /** Totaal verdiend deze ronde (ook als het al besteed is). */
  gained: Record<Res, number>;
  sheets: Partial<Record<RealmId, unknown>>;
}

export const zeroRes = (): Record<Res, number> => ({ pumpkin: 0, heart: 0, coin: 0 });

export function newRound(realms: RealmId[], sheets: Partial<Record<RealmId, unknown>>): RoundState {
  return { realms, turn: 1, rolled: null, dice: [], activated: [], res: zeroRes(), gained: zeroRes(), sheets };
}

/** De worp (zelf gegooid) invullen. */
export function rollDice(r: RoundState, v: [number, number]): RoundState {
  return {
    ...r,
    rolled: v,
    activated: [],
    dice: [
      { id: 'a', value: v[0], src: 0, used: false, bypass: false },
      { id: 'b', value: v[1], src: 1, used: false, bypass: false },
    ],
  };
}

/** Hulpbronnen erbij (tot het maximum op de kaart). Geeft ook terug wat er echt bij kwam. */
export function addRes(r: RoundState, gain: Gain): { round: RoundState; got: Gain } {
  const res = { ...r.res };
  const gained = { ...r.gained };
  const got: Gain = {};
  for (const k of RES) {
    const want = gain[k] ?? 0;
    const room = RES_CAP[k] - gained[k];
    const n = Math.max(0, Math.min(want, room));
    if (n) {
      res[k] += n;
      gained[k] += n;
      got[k] = n;
    }
  }
  return { round: { ...r, res, gained }, got };
}

export function canPay(r: RoundState, cost: Gain): boolean {
  return RES.every((k) => r.res[k] >= (cost[k] ?? 0));
}

export function pay(r: RoundState, cost: Gain): RoundState {
  const res = { ...r.res };
  for (const k of RES) res[k] -= cost[k] ?? 0;
  return { ...r, res };
}

export function gainText(g: Gain): string {
  return RES.filter((k) => g[k]).map((k) => RES_ICON[k].repeat(g[k] ?? 0)).join('');
}

/** Mag deze steen in dit rijk? (elk rijk één keer per beurt, behalve met 3 pompoenen) */
export function realmOpen(r: RoundState, realm: RealmId, die: Die | null): boolean {
  if (!die || die.used) return false;
  return die.bypass || !r.activated.includes(realm);
}

export const unusedDice = (r: RoundState): Die[] => r.dice.filter((d) => !d.used);

let extraId = 0;
export function extraDie(value: number): Die {
  extraId++;
  return { id: `x${Date.now().toString(36)}${extraId}`, value, src: null, used: false, bypass: false };
}

/* ------------------------------------------------------------------ */
/* Vormen (Tapestry): dezelfde vorm na draaien/spiegelen?              */
/* ------------------------------------------------------------------ */

type Cell = [number, number];

function normalize(cells: Cell[]): string {
  const minR = Math.min(...cells.map((c) => c[0]));
  const minC = Math.min(...cells.map((c) => c[1]));
  return cells
    .map(([r, c]) => [r - minR, c - minC] as Cell)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .map((c) => c.join(','))
    .join(';');
}

function variants(cells: Cell[]): Set<string> {
  const out = new Set<string>();
  let cur = cells;
  for (let flip = 0; flip < 2; flip++) {
    for (let rot = 0; rot < 4; rot++) {
      out.add(normalize(cur));
      cur = cur.map(([r, c]) => [c, -r] as Cell);
    }
    cur = cur.map(([r, c]) => [r, -c] as Cell);
  }
  return out;
}

export function sameShape(a: Cell[], b: Cell[]): boolean {
  return a.length === b.length && variants(b).has(normalize(a));
}
