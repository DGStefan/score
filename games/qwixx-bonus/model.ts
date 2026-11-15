/**
 * Qwixx Bonus: bovenop de gewone Qwixx-regels.
 *  A — 12 omrande bonusvakjes; elk geeft het volgende vakje van de bonusbalk = meteen
 *      een kruisje op het eerstvolgende vakje in die kleur (kettingreacties mogelijk).
 *  B — 5 soorten bonusvakjes, elk 2×; heb je beide, dan krijg je die bonus.
 */
import {
  LAST_INDEX,
  MIN_TO_LOCK,
  PENALTY_POINTS,
  ROWS,
  cross,
  crossCount,
  pointsFor,
  type RowKey,
  type Sheet,
} from '../qwixx/scoring';

export type Variant = 'A' | 'B';

const idx = (row: RowKey, n: number): number => ROWS.find((r) => r.key === row)?.numbers.indexOf(n) ?? -1;
const key = (row: RowKey, i: number): string => `${row}:${i}`;

/* ---------------- Variant A ---------------- */

/** Omrande vakjes (getallen zoals op het blad). */
const A_CELLS: Record<RowKey, number[]> = {
  red: [3, 6, 9],
  yellow: [5, 8, 11],
  green: [11, 7, 4],
  blue: [10, 8, 5],
};
export const A_BONUS = new Set(Object.entries(A_CELLS).flatMap(([row, ns]) => ns.map((n) => key(row as RowKey, idx(row as RowKey, n)))));

/** De bonusbalk, van links naar rechts. */
export const BAR: RowKey[] = ['red', 'yellow', 'green', 'blue', 'green', 'red', 'blue', 'yellow', 'red', 'yellow', 'blue', 'green'];

/* ---------------- Variant B ---------------- */

export type BKind = 'circle' | 'diamond' | 'square' | 'octagon' | 'star';

export const B_INFO: Record<BKind, { name: string; help: string }> = {
  circle: { name: '2 kruisjes', help: '2 kruisjes in je rij met de minste kruisjes (eerstvolgende vakjes).' },
  diamond: { name: '1 in elke rij', help: 'Een kruisje op het eerstvolgende vakje in elke rij.' },
  square: { name: '×2', help: 'De punten van je rij met de minste kruisjes tellen dubbel.' },
  octagon: { name: '+13', help: '13 extra punten.' },
  star: { name: 'Misworpen 0', help: 'Je misworpen kosten geen punten meer.' },
};

export const B_ORDER: BKind[] = ['circle', 'diamond', 'square', 'octagon', 'star'];

const B_CELLS: Record<BKind, [RowKey, number][]> = {
  circle: [['yellow', 11], ['green', 9]],
  diamond: [['yellow', 7], ['blue', 7]],
  square: [['red', 8], ['blue', 10]],
  octagon: [['red', 6], ['blue', 4]],
  star: [['yellow', 3], ['green', 5]],
};

/** Soort bonus van een vakje in variant B (of null). */
export const B_AT = new Map<string, BKind>(
  B_ORDER.flatMap((k) => B_CELLS[k].map(([row, n]) => [key(row, idx(row, n)), k] as [string, BKind])),
);

/* ---------------- Stand ---------------- */

export interface BonusSheet extends Sheet {
  variant: Variant;
  /** A: per balkvakje 'used' (gebruikt), 'skip' (verviel: kleur dicht) of null. */
  bar: ('used' | 'skip' | null)[];
  /** A: bonusvakjes waarvan de bonus al is afgehandeld. */
  seen: string[];
  /** B: behaalde bonussen. */
  got: BKind[];
  /** B: wachten op een keuze (gelijke rijen voor de 2 kruisjes). */
  pending: RowKey[] | null;
}

export function emptyBonus(variant: Variant): Omit<BonusSheet, keyof Sheet> {
  return { variant, bar: BAR.map(() => null), seen: [], got: [], pending: null };
}

export const isMarked = (s: Sheet, row: RowKey, i: number): boolean => s.marks[row].includes(i);

/** Kruisje op het eerstvolgende vakje van een rij (als dat mag). */
export function autoCross(s: BonusSheet, row: RowKey): BonusSheet | null {
  if (s.locked[row]) return null;
  const marks = s.marks[row];
  const last = marks[marks.length - 1];
  const i = last === undefined ? 0 : last + 1;
  if (i > LAST_INDEX) return null;
  if (i === LAST_INDEX && marks.length < MIN_TO_LOCK) return null;
  return { ...s, ...cross(s, row, i) };
}

const ROW_NAME: Record<RowKey, string> = { red: 'rood', yellow: 'geel', green: 'groen', blue: 'blauw' };

function lastNumber(s: Sheet, row: RowKey): number | undefined {
  const marks = s.marks[row];
  const i = marks[marks.length - 1];
  return i === undefined ? undefined : ROWS.find((r) => r.key === row)?.numbers[i];
}

/** Rij(en) met de minste kruisjes. */
export function weakestRows(s: Sheet): RowKey[] {
  const counts = ROWS.map((r) => crossCount(s, r.key));
  const min = Math.min(...counts);
  return ROWS.filter((_, i) => counts[i] === min).map((r) => r.key);
}

/** Twee kruisjes in een rij (variant B, cirkel-bonus). */
export function twoCrosses(s: BonusSheet, row: RowKey, msgs: string[]): BonusSheet {
  let cur = s;
  let n = 0;
  for (let k = 0; k < 2; k++) {
    const next = autoCross(cur, row);
    if (!next) break;
    cur = next;
    n++;
  }
  msgs.push(n ? `⭕ ${n}× kruisje in ${ROW_NAME[row]}` : `⭕ In ${ROW_NAME[row]} kan niets meer: kruisjes vervallen`);
  return cur;
}

/**
 * Alle bonussen afhandelen tot er niets meer gebeurt (kettingreacties).
 * Geeft het nieuwe blad en meldingen terug.
 */
export function resolve(start: BonusSheet): { sheet: BonusSheet; msgs: string[] } {
  let s = start;
  const msgs: string[] = [];
  if (s.pending) return { sheet: s, msgs };

  for (let guard = 0; guard < 50; guard++) {
    if (s.variant === 'A') {
      // Balkvakjes van een dichte kleur vervallen
      const bar = s.bar.map((b, i) => (b === null && s.locked[BAR[i] as RowKey] ? 'skip' : b));
      if (bar.some((b, i) => b !== s.bar[i])) s = { ...s, bar };

      const hit = [...A_BONUS].find((k) => {
        const [row, i] = k.split(':') as [RowKey, string];
        return isMarked(s, row, Number(i)) && !s.seen.includes(k);
      });
      if (!hit) break;
      s = { ...s, seen: [...s.seen, hit] };
      const slot = s.bar.findIndex((b) => b === null);
      if (slot < 0) {
        msgs.push('Bonusbalk is vol');
        continue;
      }
      const color = BAR[slot] as RowKey;
      s = { ...s, bar: s.bar.map((b, i) => (i === slot ? 'used' : b)) };
      const next = autoCross(s, color);
      if (next) {
        s = next;
        msgs.push(`⚡ Bonus: ${ROW_NAME[color]} ${lastNumber(s, color)}`);
      } else msgs.push(`⚡ Bonus ${ROW_NAME[color]}: geen vakje meer mogelijk, vervalt`);
    } else {
      const kind = B_ORDER.find((k) => !s.got.includes(k) && B_CELLS[k].every(([row, n]) => isMarked(s, row, idx(row, n))));
      if (!kind) break;
      s = { ...s, got: [...s.got, kind] };
      msgs.push(`🎁 Bonus: ${B_INFO[kind].name}`);
      if (kind === 'circle') {
        const rows = weakestRows(s);
        if (rows.length > 1) {
          s = { ...s, pending: rows };
          msgs.push('Kies in welke rij je de 2 kruisjes zet');
          break;
        }
        s = twoCrosses(s, rows[0] as RowKey, msgs);
      } else if (kind === 'diamond') {
        for (const r of ROWS) {
          const next = autoCross(s, r.key);
          if (next) s = next;
        }
      }
    }
  }
  return { sheet: s, msgs };
}

/* ---------------- Telling ---------------- */

export interface BonusScore {
  rows: Record<RowKey, number>;
  doubled: RowKey | null;
  extra: number;
  penalties: number;
  total: number;
}

export function bonusScore(s: BonusSheet): BonusScore {
  const rows = Object.fromEntries(ROWS.map((r) => [r.key, pointsFor(crossCount(s, r.key))])) as Record<RowKey, number>;
  const doubled = s.variant === 'B' && s.got.includes('square') ? (weakestRows(s)[0] ?? null) : null;
  const extra = s.variant === 'B' && s.got.includes('octagon') ? 13 : 0;
  const free = s.variant === 'B' && s.got.includes('star');
  const penalties = free ? 0 : -s.penalties * PENALTY_POINTS;
  const sum = Object.values(rows).reduce((a, b) => a + b, 0) + (doubled ? rows[doubled] : 0);
  return { rows, doubled, extra, penalties, total: sum + extra + penalties };
}
