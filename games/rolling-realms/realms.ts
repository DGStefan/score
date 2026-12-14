/**
 * Rolling Realms — de 11 rijkjes uit de basisdoos.
 * Elk rijk: begintoestand, weergave (met regels bij het aantikken) en sterrentelling.
 * Getallen, beloningen en vormen zijn overgenomen van de kaarten; de weergave is eigen.
 */
import { h } from '@shared/dom';
import { MAX_STARS, RES_ICON, gainText, sameShape, type Die, type Gain, type RealmId, type Res, type RoundState } from './model';

export interface Choice {
  label: string;
  primary?: boolean;
  run: () => void;
}

export interface Ctx<S> {
  sheet: S;
  /** Gekozen steen (of null). */
  die: Die | null;
  /** Mag de gekozen steen in dit rijk? */
  open: boolean;
  round: RoundState;
  /** Steen gebruiken: nieuw blad + beloning (+ eventuele kosten). */
  act(next: S, gain?: Gain, opts?: { cost?: Gain; msg?: string }): void;
  fail(msg: string): void;
  choose(title: string, text: string, options: Choice[]): void;
  /** Eigen dialoogje (bv. druiven kiezen). */
  dialog(title: string, body: (close: () => void) => (HTMLElement | null)[]): void;
  /** Alleen opnieuw tekenen (bv. selectie bij Tapestry). */
  redraw(): void;
}

export interface StarInfo {
  /** Sterren van de andere twee rijken deze ronde. */
  others: number[];
  gained: Record<Res, number>;
}

export interface Realm<S = unknown> {
  id: RealmId;
  name: string;
  color: string;
  how: string;
  score: string;
  init(): S;
  view(c: Ctx<S>): HTMLElement;
  stars(s: S, info: StarInfo): number;
}

/* ------------------------------------------------------------------ */
/* Hulpjes                                                             */
/* ------------------------------------------------------------------ */

const cap = (n: number): number => Math.min(MAX_STARS, n);
const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

/** Kan de gekozen steen hier überhaupt? Zo niet: melding. Geeft de waarde terug. */
function need<S>(c: Ctx<S>): number | null {
  if (!c.die) {
    c.fail('Kies eerst een steen');
    return null;
  }
  if (!c.open) {
    c.fail('Dit rijk heb je deze beurt al gebruikt');
    return null;
  }
  return c.die.value;
}

function slot(
  content: string | HTMLElement | (string | HTMLElement | null)[] | null,
  opts: { cls?: string; on?: boolean; ok?: boolean; pre?: boolean; title?: string; onclick?: () => void },
): HTMLElement {
  return h(
    'button',
    {
      type: 'button',
      class: `rr-slot${opts.cls ? ` ${opts.cls}` : ''}${opts.on ? ' on' : ''}${opts.ok ? ' ok' : ''}${opts.pre ? ' pre' : ''}`,
      title: opts.title ?? '',
      onclick: opts.onclick ?? null,
    },
    content,
  );
}

const pips = (n: number): HTMLElement => h('span', { class: `rr-pip p${n}`, 'aria-label': String(n) }, String(n));
const gainEl = (g: Gain): HTMLElement => h('span', { class: 'rr-gain' }, gainText(g));
const starEl = (): HTMLElement => h('span', { class: 'rr-star' }, '★');

/* ------------------------------------------------------------------ */
/* The Society: piramide, elk getal lager dan erboven                   */
/* ------------------------------------------------------------------ */

interface SocietyS {
  v: (number | null)[];
}
const SOC_ROWS = [
  [0, 1],
  [2, 3, 4],
  [5, 6, 7, 8],
];
const SOC_ROW_GAIN: Gain[] = [{ heart: 1, coin: 1 }, { pumpkin: 1, heart: 1, coin: 1 }, { pumpkin: 2, heart: 1, coin: 1 }];
/** Welke kaarten liggen direct boven deze kaart. */
const SOC_ABOVE: Record<number, number[]> = { 2: [0], 3: [0, 1], 4: [1], 5: [2], 6: [2, 3], 7: [3, 4], 8: [4] };
const SOC_SETS = [
  [0, 2, 3],
  [1, 3, 4],
  [2, 5, 6],
  [3, 6, 7],
  [4, 7, 8],
];

function socOk(s: SocietyS, i: number, v: number): boolean {
  if (s.v[i] != null) return false;
  for (const a of SOC_ABOVE[i] ?? []) {
    const av = s.v[a];
    if (av != null && !(v < av)) return false;
  }
  for (const [below, aboves] of Object.entries(SOC_ABOVE)) {
    if (!aboves.includes(i)) continue;
    const bv = s.v[Number(below)];
    if (bv != null && !(bv < v)) return false;
  }
  return true;
}

const society: Realm<SocietyS> = {
  id: 'society',
  name: 'The Society',
  color: '#b23a32',
  how: 'Vul kaarten in willekeurige volgorde. Elk getal is lager dan het getal (of de getallen) direct erboven. Een volle rij geeft een bonus.',
  score: '1 ★ per set (1 kaart + de 2 eronder), +1 ★ als alles vol is.',
  init: () => ({ v: Array(9).fill(null) }),
  view(c) {
    const s = c.sheet;
    return h(
      'div',
      { class: 'rr-soc' },
      SOC_ROWS.map((row, r) =>
        h(
          'div',
          { class: 'rr-soc-row' },
          row.map((i) =>
            slot(s.v[i] != null ? pips(s.v[i] as number) : null, {
              on: s.v[i] != null,
              ok: Boolean(c.die && c.open && socOk(s, i, c.die.value)),
              onclick: () => {
                const v = need(c);
                if (v == null) return;
                if (s.v[i] != null) return c.fail('Deze kaart is al gevuld');
                if (!socOk(s, i, v)) return c.fail('Moet lager zijn dan erboven en hoger dan eronder');
                const next = { v: s.v.map((x, k) => (k === i ? v : x)) };
                const rowDone = row.every((k) => next.v[k] != null);
                c.act(next, rowDone ? SOC_ROW_GAIN[r] : {});
              },
            }),
          ),
          h('span', { class: 'rr-bonus' }, '→ ', gainEl(SOC_ROW_GAIN[r] as Gain)),
        ),
      ),
    );
  },
  stars: (s) => {
    const full = (i: number): boolean => s.v[i] != null;
    const sets = SOC_SETS.filter((set) => set.every(full)).length;
    return cap(sets + (s.v.every((x) => x != null) ? 1 : 0));
  },
};

/* ------------------------------------------------------------------ */
/* Viticulture: druiven plukken, wijnorders maken                       */
/* ------------------------------------------------------------------ */

interface VitiS {
  /** 0 = niet, 1 = geplukt, 2 = gebruikt */
  g: number[];
  o: boolean[];
}
const VITI_RES: Res[] = ['coin', 'coin', 'heart', 'heart', 'pumpkin', 'pumpkin'];
const VITI_ORDERS = [10, 11, 12];

const viticulture: Realm<VitiS> = {
  id: 'viticulture',
  name: 'Viticulture',
  color: '#6d7f34',
  how: 'Óf pluk de druif met jouw getal (omcirkel) en krijg de hulpbron, óf gebruik 1 steen + minstens 1 geplukte druif (streep door) voor een wijnorder die gelijk aan of lager is dan die som.',
  score: '2 ★ per wijnorder.',
  init: () => ({ g: Array(6).fill(0), o: [false, false, false] }),
  view(c) {
    const s = c.sheet;
    const picked = s.g.map((x, i) => (x === 1 ? i : -1)).filter((i) => i >= 0);
    return h(
      'div',
      { class: 'rr-viti' },
      h(
        'div',
        { class: 'rr-viti-grapes' },
        s.g.map((state, i) =>
          slot([h('span', { class: 'rr-grape' }, pips(i + 1)), gainEl({ [VITI_RES[i] as Res]: 1 })], {
            cls: `grape g${state}`,
            on: state > 0,
            ok: Boolean(c.die && c.open && state === 0 && c.die.value === i + 1),
            onclick: () => {
              const v = need(c);
              if (v == null) return;
              if (state !== 0) return c.fail('Deze druif is al geplukt');
              if (v !== i + 1) return c.fail(`Hiervoor heb je een ${i + 1} nodig`);
              c.act({ ...s, g: s.g.map((x, k) => (k === i ? 1 : x)) }, { [VITI_RES[i] as Res]: 1 });
            },
          }),
        ),
      ),
      h(
        'div',
        { class: 'rr-viti-orders' },
        VITI_ORDERS.map((order, j) =>
          slot([h('b', null, String(order)), starEl()], {
            cls: 'order',
            on: s.o[j],
            ok: Boolean(c.die && c.open && !s.o[j] && picked.length && c.die.value + sum(picked.map((i) => i + 1)) >= order),
            onclick: () => {
              const v = need(c);
              if (v == null) return;
              if (s.o[j]) return c.fail('Deze order is al gemaakt');
              if (!picked.length) return c.fail('Pluk eerst minstens één druif');
              if (v + sum(picked.map((i) => i + 1)) < order) return c.fail('Je steen en je druiven komen niet hoog genoeg');
              // Druiven kiezen
              const chosen = new Set<number>();
              c.dialog(`Wijnorder ${order}`, (close) => {
                const total = h('p', { class: 'rr-viti-total' });
                const ok = h('button', { type: 'button', class: 'btn-primary' }, 'Maken');
                const update = (): void => {
                  const t = v + sum([...chosen].map((i) => i + 1));
                  total.textContent = `Steen ${v} + druiven ${sum([...chosen].map((i) => i + 1))} = ${t} (nodig: ${order})`;
                  (ok as HTMLButtonElement).disabled = !chosen.size || t < order;
                };
                ok.addEventListener('click', () => {
                  close();
                  c.act({ g: s.g.map((x, k) => (chosen.has(k) ? 2 : x)), o: s.o.map((x, k) => (k === j ? true : x)) });
                });
                const grapes = picked.map((i) => {
                  const b = h('button', { type: 'button', class: 'rr-pick' }, pips(i + 1));
                  b.addEventListener('click', () => {
                    if (chosen.has(i)) chosen.delete(i);
                    else chosen.add(i);
                    b.classList.toggle('on', chosen.has(i));
                    update();
                  });
                  return b;
                });
                update();
                return [h('p', { class: 'muted' }, 'Kies welke druiven je doorstreept.'), h('div', { class: 'rr-picks' }, grapes), total, h('div', { class: 'rr-dlg-actions' }, ok)];
              });
            },
          }),
        ),
      ),
    );
  },
  stars: (s) => cap(2 * s.o.filter(Boolean).length),
};

/* ------------------------------------------------------------------ */
/* Pendulum: achthoeken omcirkelen, zandlopers vullen                   */
/* ------------------------------------------------------------------ */

interface PendS {
  oct: boolean[];
  hg: boolean[][];
  st: number;
}
const PEND_OCT: (Gain | 'star')[] = [{ pumpkin: 1, heart: 1 }, { heart: 1, coin: 1 }, { pumpkin: 1, coin: 1 }, 'star', 'star'];
const PEND_HG = [[6], [5, 4], [3, 2, 1]];

const pendulum: Realm<PendS> = {
  id: 'pendulum',
  name: 'Pendulum',
  color: '#ae8524',
  how: 'Óf omcirkel een achthoek met elk getal (nog geen beloning), óf zet het juiste getal in een zandloper. Is een zandloper vol, dan krijg je de inhoud van alle omcirkelde achthoeken (die blijven omcirkeld).',
  score: 'Bij elke volle zandloper: 1 ★ per omcirkelde achthoek met een ster.',
  init: () => ({ oct: Array(5).fill(false), hg: PEND_HG.map((g) => g.map(() => false)), st: 0 }),
  view(c) {
    const s = c.sheet;
    return h(
      'div',
      { class: 'rr-pend' },
      h(
        'div',
        { class: 'rr-pend-oct' },
        PEND_OCT.map((o, i) =>
          slot(o === 'star' ? starEl() : gainEl(o), {
            cls: 'oct',
            on: s.oct[i],
            ok: Boolean(c.die && c.open && !s.oct[i]),
            onclick: () => {
              if (need(c) == null) return;
              if (s.oct[i]) return c.fail('Al omcirkeld');
              c.act({ ...s, oct: s.oct.map((x, k) => (k === i ? true : x)) });
            },
          }),
        ),
      ),
      h(
        'div',
        { class: 'rr-pend-hg' },
        PEND_HG.map((nums, g) =>
          h(
            'div',
            { class: `rr-hg${s.hg[g]?.every(Boolean) ? ' full' : ''}` },
            nums.map((n, k) =>
              slot(pips(n), {
                on: s.hg[g]?.[k],
                ok: Boolean(c.die && c.open && !s.hg[g]?.[k] && c.die.value === n),
                onclick: () => {
                  const v = need(c);
                  if (v == null) return;
                  if (s.hg[g]?.[k]) return c.fail('Al gevuld');
                  if (v !== n) return c.fail(`Hiervoor heb je een ${n} nodig`);
                  const hg = s.hg.map((row, gi) => row.map((x, ki) => (gi === g && ki === k ? true : x)));
                  let gain: Gain = {};
                  let st = s.st;
                  if (hg[g]?.every(Boolean)) {
                    PEND_OCT.forEach((o, i) => {
                      if (!s.oct[i]) return;
                      if (o === 'star') st++;
                      else for (const [r, q] of Object.entries(o)) gain = { ...gain, [r]: (gain[r as Res] ?? 0) + (q ?? 0) };
                    });
                  }
                  c.act({ ...s, hg, st }, gain);
                },
              }),
            ),
          ),
        ),
      ),
    );
  },
  stars: (s) => cap(s.st),
};

/* ------------------------------------------------------------------ */
/* Between Two Castles: van onder naar boven, steeds lager              */
/* ------------------------------------------------------------------ */

interface CastleCol {
  rows: number[];
  door?: boolean;
  gain: Gain;
}
const CASTLES: CastleCol[][] = [
  [{ rows: [0], gain: { pumpkin: 1 } }, { rows: [1, 2], door: true, gain: { pumpkin: 2 } }, { rows: [0, 1], gain: { heart: 2 } }],
  [{ rows: [1, 2], door: true, gain: { heart: 1, coin: 1 } }, { rows: [0, 1, 2], gain: { coin: 2 } }],
];

interface CastleS {
  v: Record<string, number>;
}
const ck = (castle: number, col: number, row: number): string => `${castle}-${col}-${row}`;

function castleOk(s: CastleS, castle: number, col: number, row: number, v: number): string | null {
  const cc = CASTLES[castle]?.[col];
  if (!cc) return 'Bestaat niet';
  if (s.v[ck(castle, col, row)] != null) return 'Al gevuld';
  const lowest = cc.rows.find((r) => s.v[ck(castle, col, r)] == null);
  if (lowest !== row) return 'Vul van onder naar boven';
  const below = s.v[ck(castle, col, row - 1)];
  if (below != null && !(v < below)) return 'Moet lager zijn dan het getal eronder';
  return null;
}

const castles: Realm<CastleS> = {
  id: 'castles',
  name: 'Between Two Castles',
  color: '#2f6b55',
  how: 'Vul van onder naar boven; elk getal is lager dan het getal eronder (een poort telt als gevuld). Een volle kolom geeft de hulpbron erboven.',
  score: '1 ★ per volle rij (elk kasteel heeft 3 rijen).',
  init: () => ({ v: {} }),
  view(c) {
    const s = c.sheet;
    return h(
      'div',
      { class: 'rr-castles' },
      CASTLES.map((cols, ci) =>
        h(
          'div',
          { class: 'rr-castle', style: `--cols:${cols.length}` },
          cols.map((col, co) => h('span', { class: 'rr-castle-gain', style: `grid-column:${co + 1};grid-row:1` }, gainEl(col.gain))),
          cols.flatMap((col, co) =>
            [0, 1, 2].map((row) => {
              const style = `grid-column:${co + 1};grid-row:${4 - row + 1}`;
              if (row === 0 && col.door) return h('span', { class: 'rr-door', style }, '');
              if (!col.rows.includes(row)) return h('span', { class: 'rr-castle-empty', style });
              const val = s.v[ck(ci, co, row)];
              const el = slot(val != null ? pips(val) : null, {
                on: val != null,
                ok: Boolean(c.die && c.open && !castleOk(s, ci, co, row, c.die.value)),
                onclick: () => {
                  const v = need(c);
                  if (v == null) return;
                  const err = castleOk(s, ci, co, row, v);
                  if (err) return c.fail(err);
                  const next = { v: { ...s.v, [ck(ci, co, row)]: v } };
                  const done = col.rows.every((r) => next.v[ck(ci, co, r)] != null);
                  c.act(next, done ? col.gain : {});
                },
              });
              el.setAttribute('style', style);
              return el;
            }),
          ),
        ),
      ),
    );
  },
  stars(s) {
    let n = 0;
    CASTLES.forEach((cols, ci) => {
      for (let row = 0; row < 3; row++) {
        const cells = cols.map((col, co) => (col.rows.includes(row) ? ck(ci, co, row) : null)).filter((x): x is string => x != null);
        if (cells.length && cells.every((k) => s.v[k] != null)) n++;
      }
    });
    return cap(n);
  },
};

/* ------------------------------------------------------------------ */
/* Charterstone: gebouwen bouwen, kratten vullen                        */
/* ------------------------------------------------------------------ */

interface CharterS {
  b: boolean[];
  crate: (number | null)[];
  m: boolean[];
}
const CHARTER_RES: Res[] = ['pumpkin', 'pumpkin', 'heart', 'heart', 'coin', 'coin'];

const charterstone: Realm<CharterS> = {
  id: 'charterstone',
  name: 'Charterstone',
  color: '#7a7d3c',
  how: 'Óf bouw het gebouw met jouw getal (hulpbron erbij) en noteer de ándere gegooide steen op de krat eronder — die steen blijft gewoon beschikbaar — óf vink alle kratten aan met jouw getal.',
  score: '1 ★ per aangevinkte krat.',
  init: () => ({ b: Array(6).fill(false), crate: Array(6).fill(null), m: Array(6).fill(false) }),
  view(c) {
    const s = c.sheet;
    const v = c.die?.value;
    const crateOk = v != null && s.crate.some((x, i) => x === v && !s.m[i]);
    return h(
      'div',
      { class: 'rr-charter' },
      s.b.map((built, i) =>
        h(
          'div',
          { class: 'rr-charter-col' },
          slot([h('span', { class: 'rr-house' }, pips(i + 1)), gainEl({ [CHARTER_RES[i] as Res]: 1 })], {
            cls: 'house',
            on: built,
            ok: Boolean(c.die && c.open && !built && v === i + 1),
            onclick: () => {
              const val = need(c);
              if (val == null || !c.die) return;
              if (built) return c.fail('Dit gebouw staat er al');
              if (val !== i + 1) return c.fail(`Hiervoor heb je een ${i + 1} nodig`);
              const rolled = c.round.rolled;
              if (!rolled) return;
              const build = (other: number): void =>
                c.act(
                  { ...s, b: s.b.map((x, k) => (k === i ? true : x)), crate: s.crate.map((x, k) => (k === i ? other : x)) },
                  { [CHARTER_RES[i] as Res]: 1 },
                  { msg: `Krat ${i + 1}: ${other}` },
                );
              if (c.die.src != null) return build(rolled[c.die.src === 0 ? 1 : 0]);
              // Extra steen: welke gegooide steen komt op de krat?
              if (rolled[0] === rolled[1]) return build(rolled[0]);
              c.choose('Welke steen op de krat?', 'Noteer een van de gegooide stenen op de krat.', rolled.map((r) => ({ label: String(r), run: () => build(r) })));
            },
          }),
          h('span', { class: 'rr-arrow' }, '↓'),
          slot(s.crate[i] != null ? pips(s.crate[i] as number) : null, {
            cls: 'crate',
            on: s.m[i],
            pre: s.crate[i] != null && !s.m[i],
            ok: Boolean(c.die && c.open && crateOk && s.crate[i] === v && !s.m[i]),
            onclick: () => {
              const val = need(c);
              if (val == null) return;
              if (s.crate[i] == null) return c.fail('Op deze krat staat nog geen getal');
              if (!s.crate.some((x, k) => x === val && !s.m[k])) return c.fail(`Geen open krat met een ${val}`);
              c.act({ ...s, m: s.m.map((x, k) => x || s.crate[k] === val) });
            },
          }),
        ),
      ),
    );
  },
  stars: (s) => cap(s.m.filter(Boolean).length),
};

/* ------------------------------------------------------------------ */
/* Between Two Cities: 3×3, gelijke getallen niet naast elkaar          */
/* ------------------------------------------------------------------ */

interface CitiesS {
  v: (number | null)[];
}
const CITY_ROW: Gain[] = [{ pumpkin: 1, coin: 1 }, { heart: 1, coin: 1 }, { pumpkin: 1, heart: 1 }];
const CITY_COL: Gain[] = [{ pumpkin: 2 }, { coin: 2 }, { heart: 2 }];

function cityOk(s: CitiesS, i: number, v: number): boolean {
  if (s.v[i] != null) return false;
  const r = Math.floor(i / 3);
  const col = i % 3;
  const near = [r > 0 ? i - 3 : -1, r < 2 ? i + 3 : -1, col > 0 ? i - 1 : -1, col < 2 ? i + 1 : -1];
  return near.every((k) => k < 0 || s.v[k] !== v);
}

const cities: Realm<CitiesS> = {
  id: 'cities',
  name: 'Between Two Cities',
  color: '#5b3f8c',
  how: 'Vul een vakje. Gelijke getallen mogen niet naast elkaar (boven/onder/links/rechts). Een volle rij of kolom geeft hulpbronnen.',
  score: '★ gelijk aan de laagste score van de andere 2 rijken, maar niet meer dan het aantal gevulde vakjes hier.',
  init: () => ({ v: Array(9).fill(null) }),
  view(c) {
    const s = c.sheet;
    return h(
      'div',
      { class: 'rr-cities' },
      s.v.map((val, i) =>
        slot(val != null ? pips(val) : null, {
          on: val != null,
          ok: Boolean(c.die && c.open && cityOk(s, i, c.die.value)),
          onclick: () => {
            const v = need(c);
            if (v == null) return;
            if (val != null) return c.fail('Al gevuld');
            if (!cityOk(s, i, v)) return c.fail(`Er ligt al een ${v} naast`);
            const next = { v: s.v.map((x, k) => (k === i ? v : x)) };
            const r = Math.floor(i / 3);
            const col = i % 3;
            let gain: Gain = {};
            const add = (g: Gain): void => {
              for (const [k, q] of Object.entries(g)) gain = { ...gain, [k]: (gain[k as Res] ?? 0) + (q ?? 0) };
            };
            if ([0, 1, 2].every((k) => next.v[r * 3 + k] != null)) add(CITY_ROW[r] as Gain);
            if ([0, 1, 2].every((k) => next.v[k * 3 + col] != null)) add(CITY_COL[col] as Gain);
            c.act(next, gain);
          },
        }),
      ),
      CITY_ROW.map((g, r) => h('span', { class: 'rr-city-gain row', style: `grid-row:${r + 1};grid-column:4` }, gainEl(g))),
      CITY_COL.map((g, col) => h('span', { class: 'rr-city-gain col', style: `grid-row:4;grid-column:${col + 1}` }, gainEl(g))),
    );
  },
  stars: (s, info) => cap(Math.min(Math.min(...info.others), s.v.filter((x) => x != null).length)),
};

/* ------------------------------------------------------------------ */
/* Tapestry: vormen leggen in 6×6                                       */
/* ------------------------------------------------------------------ */

interface TapS {
  f: boolean[];
  big: boolean[];
}
/** Bruine (voorgevulde) vakjes. */
const TAP_BROWN = new Set([1 * 6 + 1, 0 * 6 + 5, 2 * 6 + 2, 3 * 6 + 5, 5 * 6 + 0, 5 * 6 + 3]);
const TAP_RES: Res[] = ['pumpkin', 'heart', 'coin', 'coin', 'pumpkin', 'heart', 'heart', 'coin', 'pumpkin'];
const TAP_SHAPES: [number, number][][] = [
  [],
  [[0, 0]],
  [
    [0, 0],
    [0, 1],
  ],
  [
    [0, 0],
    [1, 0],
    [1, 1],
  ],
  [
    [0, 0],
    [1, 0],
    [2, 0],
    [1, 1],
  ],
  [
    [0, 0],
    [1, 0],
    [2, 0],
    [2, 1],
    [2, 2],
  ],
  [
    [0, 0],
    [1, 0],
    [2, 0],
    [1, 1],
    [2, 1],
    [2, 2],
  ],
];
const bigCells = (b: number): number[] => {
  const br = Math.floor(b / 3) * 2;
  const bc = (b % 3) * 2;
  return [br * 6 + bc, br * 6 + bc + 1, (br + 1) * 6 + bc, (br + 1) * 6 + bc + 1];
};
const tapFull = (s: TapS, i: number): boolean => s.f[i] || TAP_BROWN.has(i);

/** Selectie bij Tapestry (nog niet geplaatst): per steen. */
let tapSel: { die: string; cells: number[] } | null = null;

function shapePreview(n: number): HTMLElement {
  const cells = TAP_SHAPES[n] ?? [];
  const rows = Math.max(...cells.map((c) => c[0])) + 1;
  const cols = Math.max(...cells.map((c) => c[1])) + 1;
  return h(
    'span',
    { class: 'rr-shape', style: `--r:${rows};--c:${cols}` },
    cells.map(([r, c]) => h('i', { style: `grid-row:${r + 1};grid-column:${c + 1}` })),
  );
}

const tapestry: Realm<TapS> = {
  id: 'tapestry',
  name: 'Tapestry',
  color: '#9a6a2e',
  how: 'Leg de vorm van jouw getal (draaien en spiegelen mag, elke vorm zo vaak je wilt). Niet over gevulde of bruine vakjes. Een vol groot vak geeft de hulpbron erin.',
  score: '1 ★ per volle grote rij en kolom (6 in totaal).',
  init: () => ({ f: Array(36).fill(false), big: Array(9).fill(false) }),
  view(c) {
    const s = c.sheet;
    const die = c.die;
    if (tapSel && (!die || tapSel.die !== die.id)) tapSel = null;
    const sel = tapSel?.cells ?? [];
    const need_ = die?.value ?? 0;
    const grid = h(
      'div',
      { class: 'rr-tap' },
      s.f.map((_, i) => {
        const b = Math.floor(Math.floor(i / 6) / 2) * 3 + Math.floor((i % 6) / 2);
        const isTop = bigCells(b)[0] === i;
        return slot(isTop ? h('span', { class: 'rr-tap-res' }, RES_ICON[TAP_RES[b] as Res]) : null, {
          cls: `t${TAP_BROWN.has(i) ? ' brown' : ''}${sel.includes(i) ? ' sel' : ''}${s.big[b] ? ' bigdone' : ''} b${b % 2}`,
          on: s.f[i],
          ok: Boolean(die && c.open && !tapFull(s, i) && !sel.includes(i)),
          onclick: () => {
            const v = need(c);
            if (v == null || !die) return;
            if (tapFull(s, i)) return c.fail('Dit vakje is al vol');
            const cells = sel.includes(i) ? sel.filter((x) => x !== i) : [...sel, i];
            if (cells.length < v) {
              tapSel = { die: die.id, cells };
              return c.redraw();
            }
            tapSel = null;
            const shape = cells.map((k) => [Math.floor(k / 6), k % 6] as [number, number]);
            if (!sameShape(shape, TAP_SHAPES[v] ?? [])) {
              c.redraw();
              return c.fail(`Dat is niet de vorm van een ${v}`);
            }
            const f = s.f.map((x, k) => x || cells.includes(k));
            let gain: Gain = {};
            const big = s.big.map((done, b2) => {
              if (done) return true;
              if (bigCells(b2).every((k) => f[k] || TAP_BROWN.has(k))) {
                const r = TAP_RES[b2] as Res;
                gain = { ...gain, [r]: (gain[r] ?? 0) + 1 };
                return true;
              }
              return false;
            });
            c.act({ f, big }, gain);
          },
        });
      }),
    );
    return h(
      'div',
      { class: 'rr-tap-wrap' },
      grid,
      die && c.open
        ? h(
            'p',
            { class: 'rr-hint' },
            shapePreview(need_),
            ` Tik ${need_} vakje${need_ === 1 ? '' : 's'} in deze vorm${sel.length ? ` (${sel.length}/${need_})` : ''}`,
            sel.length
              ? h(
                  'button',
                  {
                    type: 'button',
                    class: 'btn-ghost rr-mini',
                    onclick: () => {
                      tapSel = null;
                      c.redraw();
                    },
                  },
                  'Opnieuw',
                )
              : null,
          )
        : h('p', { class: 'rr-hint rr-shapes' }, [1, 2, 3, 4, 5, 6].map((n) => h('span', null, pips(n), shapePreview(n)))),
    );
  },
  stars(s) {
    let n = 0;
    for (let br = 0; br < 3; br++) {
      const rows = [br * 2, br * 2 + 1];
      if (rows.every((r) => [0, 1, 2, 3, 4, 5].every((col) => tapFull(s, r * 6 + col)))) n++;
      const cols = [br * 2, br * 2 + 1];
      if (cols.every((col) => [0, 1, 2, 3, 4, 5].every((r) => tapFull(s, r * 6 + col)))) n++;
    }
    return cap(n);
  },
};

/* ------------------------------------------------------------------ */
/* My Little Scythe: twee bloemen van zeshoeken                          */
/* ------------------------------------------------------------------ */

interface LsS {
  m: boolean[][];
}
const LS_RES: Res[] = ['pumpkin', 'heart'];

const littlescythe: Realm<LsS> = {
  id: 'littlescythe',
  name: 'My Little Scythe',
  color: '#8a4a63',
  how: 'Vink een zeshoek met jouw getal aan en krijg de pompoen (links) of het hartje (rechts). Heb je hetzelfde getal in beide bloemen, dan krijg je een munt.',
  score: '2 ★ per soort hulpbron waarvan je deze ronde er minstens 6 verdiende (in alle rijken).',
  init: () => ({ m: [Array(6).fill(false), Array(6).fill(false)] }),
  view(c) {
    const s = c.sheet;
    return h(
      'div',
      { class: 'rr-ls' },
      s.m.map((flower, f) =>
        h(
          'div',
          { class: 'rr-flower' },
          h('span', { class: 'rr-flower-mid' }, RES_ICON[LS_RES[f] as Res]),
          flower.map((on, n) =>
            slot(pips(n + 1), {
              cls: `hex h${n + 1}`,
              on,
              ok: Boolean(c.die && c.open && !on && c.die.value === n + 1),
              onclick: () => {
                const v = need(c);
                if (v == null) return;
                if (on) return c.fail('Al aangevinkt');
                if (v !== n + 1) return c.fail(`Hiervoor heb je een ${n + 1} nodig`);
                const m = s.m.map((row, fi) => row.map((x, k) => (fi === f && k === n ? true : x)));
                const pair = m[1 - f]?.[n];
                c.act({ m }, { [LS_RES[f] as Res]: 1, ...(pair ? { coin: 1 } : {}) });
              },
            }),
          ),
        ),
      ),
    );
  },
  stars: (_s, info) => cap(2 * (['pumpkin', 'heart', 'coin'] as Res[]).filter((r) => info.gained[r] >= 6).length),
};

/* ------------------------------------------------------------------ */
/* Wingspan: drie vogels van links naar rechts                          */
/* ------------------------------------------------------------------ */

interface WingS {
  v: (number | null)[][];
}
const BIRDS: { span: number; rew: (Gain | 'star')[] }[] = [
  { span: 7, rew: [{ pumpkin: 1 }, { coin: 1 }, 'star'] },
  { span: 12, rew: [{ coin: 1 }, { heart: 1 }, 'star'] },
  { span: 16, rew: [{ heart: 1 }, { pumpkin: 1 }, 'star'] },
];

const wingspan: Realm<WingS> = {
  id: 'wingspan',
  name: 'Wingspan',
  color: '#2f5a96',
  how: 'Vul een vakje met elk getal (van links naar rechts per vogel) en krijg wat eronder staat.',
  score: 'De ★ onder het laatste vakje, plus 1 ★ per volle vogel met precies zijn vleugelspanwijdte als som.',
  init: () => ({ v: BIRDS.map(() => [null, null, null]) }),
  view(c) {
    const s = c.sheet;
    return h(
      'div',
      { class: 'rr-wing' },
      BIRDS.map((bird, b) => {
        const vals = s.v[b] ?? [];
        const next = vals.findIndex((x) => x == null);
        const total = sum(vals.filter((x): x is number => x != null));
        const full = next < 0;
        return h(
          'div',
          { class: `rr-bird${full ? (total === bird.span ? ' hit' : ' miss') : ''}` },
          h('div', { class: 'rr-bird-span' }, h('b', null, String(bird.span)), h('small', null, full ? `som ${total}` : total ? `nu ${total}` : '')),
          h(
            'div',
            { class: 'rr-bird-slots' },
            bird.rew.map((rew, k) =>
              slot([vals[k] != null ? pips(vals[k] as number) : null, h('span', { class: 'rr-under' }, rew === 'star' ? starEl() : gainEl(rew))], {
                on: vals[k] != null,
                ok: Boolean(c.die && c.open && k === next),
                onclick: () => {
                  const v = need(c);
                  if (v == null) return;
                  if (vals[k] != null) return c.fail('Al gevuld');
                  if (k !== next) return c.fail('Vul van links naar rechts');
                  c.act({ v: s.v.map((row, bi) => row.map((x, ki) => (bi === b && ki === k ? v : x))) }, rew === 'star' ? {} : rew);
                },
              }),
            ),
          ),
        );
      }),
    );
  },
  stars: (s) =>
    cap(
      BIRDS.reduce((n, bird, b) => {
        const vals = s.v[b] ?? [];
        const full = vals.every((x) => x != null);
        return n + (vals[2] != null ? 1 : 0) + (full && sum(vals as number[]) === bird.span ? 1 : 0);
      }, 0),
    ),
};

/* ------------------------------------------------------------------ */
/* Euphoria: twee vakken, beloning naar de som                          */
/* ------------------------------------------------------------------ */

interface EuS {
  m: boolean[][];
  st: number;
}
const euReward = (total: number): Gain | 'star' => (total <= 3 ? { coin: 1 } : total <= 10 ? 'star' : { pumpkin: 1, heart: 1 });

const euphoria: Realm<EuS> = {
  id: 'euphoria',
  name: 'Euphoria',
  color: '#d0562a',
  how: 'Vink jouw getal aan in een van de twee vakken en krijg de beloning bij de som van dat vak: 1–3 munt, 4–10 ster, 11+ pompoen + hartje. Gooi je dubbel, dan mag je dat getal met één steen in beide vakken aanvinken.',
  score: '1 ★ als de som na het aanvinken 4–10 is (max. 6).',
  init: () => ({ m: [Array(6).fill(false), Array(6).fill(false)], st: 0 }),
  view(c) {
    const s = c.sheet;
    const rolled = c.round.rolled;
    const apply = (areas: number[], n: number): void => {
      const m = s.m.map((row, a) => row.map((x, k) => x || (areas.includes(a) && k === n)));
      let st = s.st;
      let gain: Gain = {};
      for (const a of areas) {
        const total = sum((m[a] ?? []).map((on, k) => (on ? k + 1 : 0)));
        const r = euReward(total);
        if (r === 'star') st++;
        else for (const [k, q] of Object.entries(r)) gain = { ...gain, [k]: (gain[k as Res] ?? 0) + (q ?? 0) };
      }
      c.act({ m, st }, gain);
    };
    return h(
      'div',
      { class: 'rr-eu' },
      h(
        'div',
        { class: 'rr-eu-areas' },
        s.m.map((area, a) =>
          h(
            'div',
            { class: 'rr-eu-area' },
            area.map((on, n) =>
              slot(pips(n + 1), {
                on,
                ok: Boolean(c.die && c.open && !on && c.die.value === n + 1),
                onclick: () => {
                  const v = need(c);
                  if (v == null) return;
                  if (on) return c.fail('Al aangevinkt');
                  if (v !== n + 1) return c.fail(`Hiervoor heb je een ${n + 1} nodig`);
                  const pair = rolled && rolled[0] === rolled[1] && rolled[0] === v && !s.m[1 - a]?.[n];
                  if (!pair) return apply([a], n);
                  c.choose('Dubbel gegooid', `Je mag de ${v} in beide vakken aanvinken (met één steen).`, [
                    { label: 'Alleen hier', run: () => apply([a], n) },
                    { label: 'In beide vakken', primary: true, run: () => apply([0, 1], n) },
                  ]);
                },
              }),
            ),
            h('small', { class: 'rr-eu-sum' }, `som ${sum(area.map((on, k) => (on ? k + 1 : 0)))}`),
          ),
        ),
      ),
      h(
        'div',
        { class: 'rr-eu-legend' },
        h('span', null, '1–3 ', gainEl({ coin: 1 })),
        h('span', null, '4–10 ', starEl()),
        h('span', null, '11+ ', gainEl({ pumpkin: 1, heart: 1 })),
      ),
    );
  },
  stars: (s) => cap(s.st),
};

/* ------------------------------------------------------------------ */
/* Scythe: boven hulpbronnen, onder betalen voor sterren                */
/* ------------------------------------------------------------------ */

interface ScyS {
  top: boolean[];
  bot: boolean[];
}
const SCY_TOP: { n: number; gain: Gain }[] = [
  { n: 1, gain: { coin: 1 } },
  { n: 2, gain: { heart: 1 } },
  { n: 3, gain: { pumpkin: 1 } },
  { n: 4, gain: { coin: 1 } },
  { n: 5, gain: { heart: 1 } },
  { n: 6, gain: { pumpkin: 1 } },
];
const SCY_BOT: { n: number; cost: Gain }[] = [
  { n: 5, cost: { heart: 1 } },
  { n: 6, cost: { pumpkin: 1 } },
  { n: 2, cost: { coin: 1 } },
  { n: 1, cost: { pumpkin: 1 } },
  { n: 4, cost: { coin: 1 } },
  { n: 3, cost: { heart: 1 } },
];

const scythe: Realm<ScyS> = {
  id: 'scythe',
  name: 'Scythe',
  color: '#3b3b3b',
  how: 'Vink een getal aan. Boven geeft een hulpbron; onder kost een hulpbron en geeft een ster. Vink je boven aan, dan mag je meteen ook het getal eronder betalen en aanvinken.',
  score: '1 ★ per aangevinkt getal in de onderste rij.',
  init: () => ({ top: Array(6).fill(false), bot: Array(6).fill(false) }),
  view(c) {
    const s = c.sheet;
    const afford = (cost: Gain, extra: Gain = {}): boolean =>
      (Object.keys(cost) as Res[]).every((k) => c.round.res[k] + (extra[k] ?? 0) >= (cost[k] ?? 0));
    return h(
      'div',
      { class: 'rr-scy' },
      SCY_TOP.map((t, i) =>
        slot([gainEl(t.gain), pips(t.n)], {
          cls: 'top',
          on: s.top[i],
          ok: Boolean(c.die && c.open && !s.top[i] && c.die.value === t.n),
          onclick: () => {
            const v = need(c);
            if (v == null) return;
            if (s.top[i]) return c.fail('Al aangevinkt');
            if (v !== t.n) return c.fail(`Hiervoor heb je een ${t.n} nodig`);
            const b = SCY_BOT[i] as { n: number; cost: Gain };
            const onlyTop = (): void => c.act({ ...s, top: s.top.map((x, k) => (k === i ? true : x)) }, t.gain);
            if (s.bot[i] || !afford(b.cost, t.gain)) return onlyTop();
            c.choose('Ook onder aanvinken?', `Betaal ${gainText(b.cost)} om de ${b.n} eronder aan te vinken (+1 ★).`, [
              { label: 'Alleen boven', run: onlyTop },
              {
                label: `Ook onder (−${gainText(b.cost)})`,
                primary: true,
                run: () =>
                  c.act({ top: s.top.map((x, k) => (k === i ? true : x)), bot: s.bot.map((x, k) => (k === i ? true : x)) }, t.gain, { cost: b.cost }),
              },
            ]);
          },
        }),
      ),
      SCY_BOT.map((b, i) =>
        slot([pips(b.n), h('span', { class: 'rr-cost' }, `−${gainText(b.cost)}`), starEl()], {
          cls: 'bot',
          on: s.bot[i],
          ok: Boolean(c.die && c.open && !s.bot[i] && c.die.value === b.n && afford(b.cost)),
          onclick: () => {
            const v = need(c);
            if (v == null) return;
            if (s.bot[i]) return c.fail('Al aangevinkt');
            if (v !== b.n) return c.fail(`Hiervoor heb je een ${b.n} nodig`);
            if (!afford(b.cost)) return c.fail(`Daarvoor heb je ${gainText(b.cost)} nodig`);
            c.act({ ...s, bot: s.bot.map((x, k) => (k === i ? true : x)) }, {}, { cost: b.cost });
          },
        }),
      ),
    );
  },
  stars: (s) => cap(s.bot.filter(Boolean).length),
};

/* ------------------------------------------------------------------ */

export const REALMS: Realm<any>[] = [castles, cities, charterstone, euphoria, littlescythe, pendulum, scythe, tapestry, society, viticulture, wingspan];
export const realmById = (id: RealmId): Realm<any> => REALMS.find((r) => r.id === id) as Realm<any>;
