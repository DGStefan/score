import { confetti } from '@shared/confetti';
import { h, mount, toast } from '@shared/dom';
import { askFinish } from '@shared/finish';
import { addHistory } from '@shared/history';
import { initPage } from '@shared/page';
import { getRecentPlayers, rememberPlayers } from '@shared/players';
import { rulesButton } from '@shared/rules';
import { sessionStore } from '@shared/session';
import { readJSON, writeJSON } from '@shared/storage';
import {
  BOATS,
  BOAT_NAMES,
  BOAT_TYPES,
  BUFFET_HEXES,
  BUFFET_VP,
  COIN_MAX,
  COIN_STARS,
  CRAB_BONUSES,
  HARBOR,
  KING_CRAB_BONUS_MAX,
  KING_CRAB_LICENSE_VP,
  MARKET,
  OYSTER_CAPACITY,
  ROUNDS,
  SALVAGE_USES,
  SEA_COLUMN,
  WHARF,
  isFishingRound,
  type BoatType,
  type BuildingId,
  type Cell,
  type CrabBonus,
  type HarborId,
} from './data';
import haveUrl from './haven.webp';
import {
  BARGE_BANNER,
  BARGE_HULL,
  BOAT_RECTS,
  BUILDINGS,
  CANOES,
  CLUB_COL,
  COIN_KADE,
  CRAB_BOATS,
  CRAB_COL,
  CRAB_LIC,
  FLEET_KADE,
  HARBOR_TITLE,
  IMG_H,
  IMG_W,
  INUIT_COL,
  LIC_RECTS,
  MARKET_TABLE,
  MARKET_TITLE,
  RESEARCH_BOATS,
  RESEARCH_COL,
  SEA_RECT,
  WHARF_TITLE,
  type Rect,
} from './layout';
import {
  boatCap,
  buffetHex,
  buildingDone,
  buildingPoints,
  crabBonusPoints,
  dieAsCoin,
  dieCoinAmount,
  emptySheet,
  fillHarbor,
  fillSea,
  fillWharf,
  fish,
  harborLeft,
  income,
  incomeAmount,
  market,
  marketAmount,
  needsCrabBonus,
  nextRound,
  score,
  seaLeft,
  seaOptions,
  startWith,
  threeCoins,
  totalFish,
  useSalvage,
  useStar,
  type Result,
  type Sheet,
} from './model';
import { FLEET_RULES } from './rules';
import vlootUrl from './vloot.webp';
import './fleet.css';

/**
 * Fleet: The Dice Game — scoreblad over eigen tekeningen (vloot + haven en stad).
 * Je gooit zelf; tik het vak aan van de steen die je koos. De app doet de rest.
 */

const GAME_ID = 'fleet';
const VERSION = 1;
const LAST_KEY = `spel:${GAME_ID}:speler`;
const TAB_KEY = `spel:${GAME_ID}:tab`;

interface FlState extends Sheet {
  version: typeof VERSION;
  player: string;
  undo: string[];
  /** Gewone dobbelstenen (1–6) in plaats van de Fleet-stenen: toon de vertaling op het blad. */
  d6?: boolean;
}

const store = sessionStore<FlState>(GAME_ID, VERSION);
initPage({ root: '../../', keepAwake: true });
const app = mount('#app');
let state: FlState | null = store.load();
let tab = readJSON<'vloot' | 'haven'>(TAB_KEY, 'vloot');

const SWIPE = matchMedia('(min-width: 600px) and (max-width: 1099px)');

function sheetOf(s: FlState): Sheet {
  const { version: _v, player: _p, undo: _u, d6: _d, ...sheet } = s;
  return sheet;
}

/* ------------------------------------------------------------------ */
/* Opslaan en acties                                                   */
/* ------------------------------------------------------------------ */

function run(s: FlState, r: Result, el?: Element): void {
  if (r.error) {
    if (el) shake(el);
    toast(r.error);
    return;
  }
  const undo = [...s.undo, JSON.stringify(sheetOf(s))].slice(-80);
  state = { ...r.sheet, version: VERSION, player: s.player, undo, d6: s.d6 };
  store.save(state);
  render();
  if (r.messages.length) toast(r.messages.join(' · '), 3200);
}

function undo(): void {
  if (!state?.undo.length) return;
  const prev = JSON.parse(state.undo[state.undo.length - 1] as string) as Sheet;
  state = { ...prev, version: VERSION, player: state.player, undo: state.undo.slice(0, -1), d6: state.d6 };
  store.save(state);
  render();
}

function shake(el: Element): void {
  el.classList.remove('fl-shake');
  void (el as HTMLElement).offsetWidth;
  el.classList.add('fl-shake');
}

function openDialog(title: string, body: (close: () => void) => (HTMLElement | string | null)[]): void {
  const dialog = h('dialog', { class: 'rules-dialog fl-dialog' });
  const close = (): void => dialog.close();
  dialog.append(
    h('div', { class: 'rules-head' }, h('h2', null, title), h('button', { type: 'button', class: 'btn-ghost', 'aria-label': 'Sluiten', onclick: close }, '✕')),
    h('div', { class: 'rules-body' }, body(close)),
  );
  dialog.addEventListener('close', () => dialog.remove());
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close();
  });
  document.body.append(dialog);
  dialog.showModal();
}

function choose(title: string, text: string, options: { label: string; sub?: string; run: () => void }[]): void {
  openDialog(title, (close) => [
    text ? h('p', null, text) : null,
    h(
      'div',
      { class: 'fl-choices' },
      options.map((o) =>
        h(
          'button',
          {
            type: 'button',
            onclick: () => {
              close();
              o.run();
            },
          },
          h('b', null, o.label),
          o.sub ? h('small', null, o.sub) : null,
        ),
      ),
    ),
  ]);
}

function tapSea(s: FlState, t: BoatType, el: Element): void {
  if (seaLeft(s, t) <= 0) return run(s, fillSea(s, t), el);
  const opts = seaOptions(s, t);
  if (opts.length < 2) return run(s, fillSea(s, t), el);
  choose(`${BOAT_NAMES[t]}: vergunning of boot?`, '', [
    { label: '📜 Vergunning', sub: `niveau ${s.lic[t] + 1}`, run: () => state && run(state, fillSea(state, t, 'L')) },
    { label: '⛵ Boot te water', sub: `boot ${s.boats[t].length + 1} van 3`, run: () => state && run(state, fillSea(state, t, 'B')) },
  ]);
}

function tapHarbor(s: FlState, id: HarborId, el: Element): void {
  if (harborLeft(s, id) > 0 && needsCrabBonus(s, id)) {
    choose('Koningskrabvergunning', 'Kies je bonus (max. 10 punten). Elke bonus mag maar één speler per spel kiezen.', [
      ...CRAB_BONUSES.map((b) => ({ label: `${b.vp} pt ${b.per}`, run: () => state && run(state, fillHarbor(state, id, b.id)) })),
    ]);
    return;
  }
  run(s, fillHarbor(s, id), el);
}

function doFish(s: FlState): void {
  if (s.boats.oyster.length && s.lic.oyster >= 1) {
    choose('Vissen', 'Je oesterboten vangen 2 vissen, of 1 vis + 1 munt.', [
      { label: '🐟🐟 2 vissen', run: () => state && run(state, fish(state, false)) },
      { label: '🐟 + munt', run: () => state && run(state, fish(state, true)) },
    ]);
    return;
  }
  run(s, fish(s));
}

function chooseBonus(s: FlState, b: CrabBonus): void {
  if (!s.crabLic) return toast('Eerst de koningskrabvergunning (vakje 5)');
  if (s.crabBonus) return toast('Je bonus ligt al vast');
  run(s, { sheet: { ...sheetOf(s), crabBonus: b }, messages: ['🦀 Bonus gekozen'] });
}

/* ------------------------------------------------------------------ */
/* Tekenhulpjes                                                        */
/* ------------------------------------------------------------------ */

function place([x, y, w, hh]: Rect): string {
  return `left:${(x / IMG_W) * 100}%;top:${(y / IMG_H) * 100}%;width:${(w / IMG_W) * 100}%;height:${(hh / IMG_H) * 100}%`;
}

function at([x, y]: [number, number]): string {
  return `left:${(x / IMG_W) * 100}%;top:${(y / IMG_H) * 100}%`;
}

const CELL_TEXT: Record<Cell, string> = { box: '', L: 'Vergunning', B: 'Boot', LB: 'V of B', F: 'Vissen', done: '' };
const CELL_MARK: Record<Cell, string> = { box: '', L: 'V', B: 'B', LB: '?', F: 'V', done: '' };

/** Kolom met vakjes, van boven naar beneden. Doorgestreept door Ruth = onderaan. */
function cellList(cells: Cell[], filled: number, struck: number, opts: { labels?: boolean; marks?: Record<string, string> } = {}): HTMLElement {
  return h(
    'span',
    { class: 'fl-cells' },
    cells.map((c, i) => {
      const x = i >= cells.length - struck;
      const on = i < filled;
      const next = i === filled && !x;
      return h(
        'span',
        { class: `fl-cell${c === 'box' ? '' : ' act'}${on ? ' on' : ''}${x ? ' x' : ''}${next ? ' next' : ''}` },
        h('i', null, c === 'box' ? '' : (opts.marks?.[c] ?? CELL_MARK[c])),
        opts.labels !== false && CELL_TEXT[c] ? h('small', null, CELL_TEXT[c]) : null,
      );
    }),
  );
}

function fishRow(n: number, filled: number, cls = ''): HTMLElement {
  return h('span', { class: `fl-fish ${cls}` }, Array.from({ length: n }, (_, i) => h('i', { class: i < filled ? 'on' : '' })));
}

/** Dobbelsteenvlak (gewone steen) als vertaling. */
const PIPS: Record<number, number[]> = { 1: [5], 2: [3, 7], 3: [3, 5, 7], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
function face(n: number, town = false): HTMLElement {
  return h(
    'span',
    { class: `fl-face${town ? ' town' : ''}`, role: 'img', 'aria-label': `${town ? 'stadssteen' : 'bootsteen'} ${n}` },
    (PIPS[n] ?? []).map((p) => h('i', { style: `grid-area:${Math.ceil(p / 3)} / ${((p - 1) % 3) + 1}` })),
  );
}

/** Vertaling gewone steen → Fleet-steen. Bootsteen: 1–5 boottypes, 6 = 3 munten. Stadssteen: 1–2 haven, 3–4 kade, 5–6 markt. */
const BOAT_FACE: Record<BoatType, number> = { shrimp: 1, cod: 2, lobster: 3, swordfish: 4, oyster: 5 };
const TOWN_FACES = { harbor: [1, 2], wharf: [3, 4], market: [5, 6] };
function dieBadge(faces: number[], town: boolean, style: string): HTMLElement {
  return h('span', { class: `fl-diebadge${town ? ' town' : ''}`, style }, faces.map((n) => face(n, town)));
}

function coin(n = 1): HTMLElement {
  return h('span', { class: 'fl-coins' }, Array.from({ length: n }, () => h('i', { class: 'fl-coin' })));
}

/* ------------------------------------------------------------------ */
/* Vloot                                                               */
/* ------------------------------------------------------------------ */

const LIC_TEXT: Record<BoatType, [string, string, string]> = {
  shrimp: ['Gekozen garnaal = elk boottype', 'Elk boottype + ⭐', '2× elk boottype + ⭐'],
  cod: ['Boot te water: +1 munt', 'Boot te water: +2 munten', 'Boot te water: +3 munten'],
  lobster: ['Inkomen +1 (2 boten) · +2 (8)', 'Inkomen +1 (2) · +2 (5)', 'Inkomen +1 (2) · +2 (5) · +3 (10)'],
  swordfish: ['Na vissen: ⭐', 'Na vissen: ⭐ + 1 munt', 'Na vissen: ⭐⭐'],
  oyster: ['2e vis mag munt · 6 vissen', '2e vis mag munt · 8 vissen', '2e vis mag munt · 10 vissen'],
};

function fleetBoard(s: FlState): HTMLElement {
  const layer = h('div', { class: 'fl-layer' });
  const sc = score(s);
  for (const t of BOAT_TYPES) {
    layer.append(
      h(
        'button',
        {
          type: 'button',
          class: `fl-panel fl-sea t-${t}`,
          style: place(SEA_RECT[t]),
          'aria-label': `${BOAT_NAMES[t]}: ${s.sea[t]} van ${SEA_COLUMN.length}`,
          onclick: (e: Event) => tapSea(s, t, e.currentTarget as Element),
        },
        h('b', { class: 'fl-head' }, BOAT_NAMES[t]),
        cellList(SEA_COLUMN, s.sea[t], s.seaX[t]),
      ),
    );
    LIC_RECTS[t].forEach((r, k) => {
      const lv = k + 1;
      layer.append(
        h(
          'div',
          { class: `fl-lic t-${t}${s.lic[t] >= lv ? ' got' : ''}${s.lic[t] === lv ? ' cur' : ''}`, style: place(r) },
          h('span', { class: 'fl-lic-lv' }, String(lv)),
          lv === 2 ? h('span', { class: 'fl-lic-plus' }, '+', coin(2)) : null,
          h('span', { class: 'fl-lic-text' }, LIC_TEXT[t][k]),
          lv === 3 ? h('b', { class: 'fl-vp' }, `${BOATS[t].license3Vp} pt`) : null,
        ),
      );
    });
    BOAT_RECTS[t].forEach((r, k) => {
      const launched = k < s.boats[t].length;
      const cap = t === 'oyster' ? (OYSTER_CAPACITY[Math.max(1, s.lic.oyster)] ?? 6) : boatCap(s, t);
      const caught = s.boats[t][k] ?? 0;
      const max = t === 'oyster' ? 10 : cap;
      layer.append(
        h(
          'div',
          { class: `fl-boat${launched ? ' on' : ''}${launched && caught >= cap ? ' full' : ''}`, style: place(r) },
          h(
            'span',
            { class: `fl-hull${max > 5 ? ' two' : ''}` },
            Array.from({ length: max }, (_, i) => h('i', { class: `${i < caught ? 'on' : ''}${i >= cap ? ' locked' : ''}` })),
          ),
          h('b', { class: 'fl-vp' }, `${BOATS[t].vp} pt`),
        ),
      );
    });
  }
  if (s.d6) {
    for (const t of BOAT_TYPES) {
      const [x, , w] = SEA_RECT[t];
      layer.append(dieBadge([BOAT_FACE[t]], false, place([x + w - 70, 150, 90, 90])));
    }
  }
  // Kade: rondes en telling
  layer.append(
    h(
      'div',
      { class: 'fl-kade', style: place(FLEET_KADE) },
      h(
        'div',
        { class: 'fl-rounds' },
        h('b', null, 'Ronde'),
        Array.from({ length: ROUNDS }, (_, i) =>
          h('span', { class: `fl-round${i + 1 < s.round ? ' on' : ''}${i + 1 === s.round ? ' now' : ''}${isFishingRound(i + 1) ? ' fishy' : ''}` }, String(i + 1)),
        ),
        h('small', null, '🐟 = visronde · solo: 8 rondes'),
      ),
      h(
        'div',
        { class: 'fl-score' },
        ([
          ['Vis (1 pt)', sc.fish],
          ['Boten', sc.boats],
          ['Vergunningen', sc.licenses],
          ['Gebouwen', sc.buildings],
          ['Bonus', sc.bonus],
        ] as [string, number][]).map(([k, v]) => h('span', null, h('small', null, k), h('b', null, String(v)))),
        h('span', { class: 'total' }, h('small', null, 'Totaal'), h('b', null, String(sc.total))),
      ),
    ),
  );
  return h('div', { class: 'fl-board fleet' }, h('img', { src: vlootUrl, alt: '', width: IMG_W, height: IMG_H, draggable: false }), layer);
}

/* ------------------------------------------------------------------ */
/* Haven en stad                                                       */
/* ------------------------------------------------------------------ */

function harborPanel(s: FlState, id: HarborId, rect: Rect, title: string, extra?: HTMLElement | null): HTMLElement {
  return h(
    'button',
    {
      type: 'button',
      class: `fl-panel fl-harbor h-${id}`,
      style: place(rect),
      'aria-label': `${HARBOR[id].name}: ${s.harbor[id]} van ${HARBOR[id].cells.length}`,
      onclick: (e: Event) => tapHarbor(s, id, e.currentTarget as Element),
    },
    h('b', { class: 'fl-head' }, title),
    cellList(HARBOR[id].cells, s.harbor[id], s.harborX[id], { marks: { F: '🐟' } }),
    extra ?? null,
  );
}

function buildingEl(s: FlState, id: BuildingId): HTMLElement[] {
  const b = WHARF[id];
  const pos = BUILDINGS[id];
  const done = buildingDone(s, id);
  const pts = buildingPoints(s, id);
  const extras: (HTMLElement | null)[] = [];
  if (id === 'buffet') {
    extras.push(
      h(
        'span',
        { class: 'fl-hexes' },
        BUFFET_HEXES.map((t) =>
          h(
            'button',
            {
              type: 'button',
              class: `fl-hex t-${t}${s.buffet.includes(t) ? ' on' : ''}`,
              title: BOAT_NAMES[t],
              onclick: (e: Event) => {
                e.stopPropagation();
                run(s, buffetHex(s, t), e.currentTarget as Element);
              },
            },
            BOAT_NAMES[t].slice(0, 2),
          ),
        ),
      ),
    );
  }
  if (id === 'salvage') {
    extras.push(
      h(
        'span',
        { class: 'fl-salvage' },
        Array.from({ length: SALVAGE_USES }, (_, i) =>
          h(
            'button',
            {
              type: 'button',
              class: i < s.salvage ? 'on' : '',
              'aria-label': 'Sloperij gebruiken',
              onclick: (e: Event) => {
                e.stopPropagation();
                run(s, useSalvage(s), e.currentTarget as Element);
              },
            },
            '⭐',
          ),
        ),
      ),
    );
  }
  const vpText =
    id === 'bank'
      ? `2 pt per vakje`
      : id === 'buffet'
        ? `${BUFFET_VP.slice(1).join(' · ')} pt`
        : `${b.vp} pt`;
  return [
    h('span', { class: 'fl-plaque', style: place(pos.plaque) }, b.name),
    h(
      'button',
      {
        type: 'button',
        class: `fl-building b-${id}${done ? ' done' : ''}`,
        style: place(pos.panel),
        'aria-label': `${b.name}: ${s.wharf[id]} van ${b.cells.length}`,
        onclick: (e: Event) => run(s, fillWharf(s, id), e.currentTarget as Element),
      },
      h('span', { class: 'fl-bcells' }, cellList(b.cells, s.wharf[id], s.wharfX[id], { labels: false, marks: { done: '' } })),
      b.text ? h('span', { class: 'fl-btext' }, b.text) : null,
      h('b', { class: 'fl-vp' }, done || id === 'bank' ? `${pts} pt` : vpText),
      ...extras,
    ),
  ];
}

function coinTrack(s: FlState): HTMLElement {
  const rows: HTMLElement[] = [];
  for (let r = 0; r < 6; r++) {
    const cells: HTMLElement[] = [];
    for (let c = 1; c <= 20; c++) {
      const n = r * 20 + c;
      if (n > COIN_MAX) break;
      const star = COIN_STARS.has(n);
      const x = s.coinX.includes(n);
      cells.push(
        h(
          'span',
          { class: `fl-cc${star ? ' star' : ''}${n <= s.coins ? ' on' : ''}${x ? ' x' : ''}${n === s.coins + 1 ? ' next' : ''}` },
          star ? '⭐' : n === 1 || n % 10 === 0 ? String(n) : '',
        ),
      );
    }
    rows.push(h('div', { class: 'fl-ccrow' }, cells));
  }
  return h('div', { class: 'fl-cointrack', style: place(COIN_KADE) }, h('b', { class: 'fl-cointitle' }, 'Munten ', coin(1), ` ${s.coins}`), rows);
}

function harborBoard(s: FlState): HTMLElement {
  const layer = h('div', { class: 'fl-layer' });
  const fishNow = totalFish(s);
  // Titels
  layer.append(h('span', { class: 'fl-title', style: place(HARBOR_TITLE) }, '⚓ Haven'));
  layer.append(h('span', { class: 'fl-title', style: place(MARKET_TITLE) }, 'Markt'));
  layer.append(h('span', { class: 'fl-title', style: place(WHARF_TITLE) }, 'Kade'));
  if (s.d6) {
    layer.append(dieBadge(TOWN_FACES.harbor, true, place([HARBOR_TITLE[0] + HARBOR_TITLE[2] - 30, HARBOR_TITLE[1] + 16, 170, 90])));
    layer.append(dieBadge(TOWN_FACES.market, true, place([MARKET_TITLE[0] + MARKET_TITLE[2] - 10, MARKET_TITLE[1] + 16, 170, 90])));
    layer.append(dieBadge(TOWN_FACES.wharf, true, place([WHARF_TITLE[0] + WHARF_TITLE[2] - 20, WHARF_TITLE[1] + 6, 170, 90])));
  }
  // Koningskrab
  layer.append(harborPanel(s, 'kingcrab', CRAB_COL, 'Koningskrab'));
  layer.append(
    h(
      'div',
      { class: `fl-crablic${s.crabLic ? ' got' : ''}`, style: place(CRAB_LIC) },
      h('b', null, 'Vergunning'),
      h('span', { class: 'fl-vp' }, `${KING_CRAB_LICENSE_VP} pt`),
      h('small', null, 'Kies één bonus:'),
      h(
        'span',
        { class: 'fl-bonuses' },
        CRAB_BONUSES.map((b) =>
          h(
            'button',
            { type: 'button', class: `fl-bonus${s.crabBonus === b.id ? ' on' : ''}`, onclick: () => chooseBonus(s, b.id) },
            h('b', null, `${b.vp} pt`),
            h('small', null, b.per),
          ),
        ),
      ),
      h('small', { class: 'fl-bonusnow' }, s.crabBonus ? `Nu ${crabBonusPoints(s)} pt · max. ${KING_CRAB_BONUS_MAX}` : `Max. ${KING_CRAB_BONUS_MAX} pt`),
    ),
  );
  CRAB_BOATS.forEach((pos, k) => {
    const on = k < s.crab.length;
    layer.append(h('div', { class: `fl-hboat${on ? ' on' : ''}`, style: at(pos) }, fishRow(4, s.crab[k] ?? 0), h('b', { class: 'fl-vp' }, '3 pt')));
  });
  // Kapiteinsclub, onderzoek, vracht, inuit
  layer.append(harborPanel(s, 'club', CLUB_COL, 'Kapiteinsclub', h('small', { class: 'fl-note' }, 'Eigen visronde (geen zwaardvisbonus)')));
  layer.append(harborPanel(s, 'research', RESEARCH_COL, 'Onderzoek'));
  RESEARCH_BOATS.forEach((pos, k) =>
    layer.append(h('div', { class: `fl-hboat research${k < s.research ? ' on' : ''}`, style: at(pos) }, h('b', { class: 'fl-vp' }, '1 pt'))),
  );
  layer.append(
    h(
      'button',
      {
        type: 'button',
        class: 'fl-panel fl-harbor fl-barge-banner',
        style: place(BARGE_BANNER),
        onclick: (e: Event) => tapHarbor(s, 'barge', e.currentTarget as Element),
      },
      h('b', { class: 'fl-head' }, 'Vrachtschip'),
      cellList(HARBOR.barge.cells, s.harbor.barge, s.harborX.barge, { labels: false }),
      h('small', null, '+1 vis per volle boot'),
    ),
  );
  layer.append(h('div', { class: `fl-hboat barge${s.barge != null ? ' on' : ''}`, style: at(BARGE_HULL) }, fishRow(10, s.barge ?? 0, 'two')));
  layer.append(harborPanel(s, 'inuit', INUIT_COL, 'Inuit'));
  CANOES.forEach((pos, k) => layer.append(h('div', { class: `fl-hboat canoe${k < s.inuit.length ? ' on' : ''}`, style: at(pos) }, fishRow(4, s.inuit[k] ?? 0))));
  // Markt
  const mrow = MARKET.reduce((best, [from], i) => (fishNow >= from ? i : best), 0);
  layer.append(
    h(
      'div',
      { class: 'fl-market', style: place(MARKET_TABLE) },
      h('div', { class: 'fl-mhead' }, h('span', null, 'Vis'), h('span', null, coin(1))),
      MARKET.map(([from, c], i) => {
        const to = MARKET[i + 1]?.[0];
        return h('div', { class: i === mrow ? 'now' : '' }, h('span', null, to != null ? `${from}–${to - 1}` : `${from}+`), h('b', null, String(c)));
      }),
      buildingDone(s, 'smokehouse') ? h('small', null, '+2 rokerij') : null,
    ),
  );
  // Kade
  for (const id of Object.keys(WHARF) as BuildingId[]) layer.append(...buildingEl(s, id));
  layer.append(coinTrack(s));
  return h('div', { class: 'fl-board harbor' }, h('img', { src: haveUrl, alt: '', width: IMG_W, height: IMG_H, draggable: false }), layer);
}

/* ------------------------------------------------------------------ */
/* Acties onder het blad                                               */
/* ------------------------------------------------------------------ */

function actionsPanel(s: FlState): HTMLElement {
  const inc = incomeAmount(s);
  const fishing = isFishingRound(s.round);
  return h(
    'div',
    { class: 'fl-actions' },
    h(
      'div',
      { class: 'fl-phase' },
      h('b', null, `Ronde ${s.round}`),
      h('span', { class: 'muted' }, fishing ? 'Boten · inkomen · vissen · stad' : 'Boten · inkomen · stad'),
      h(
        'button',
        {
          type: 'button',
          class: 'btn-ghost fl-d6toggle',
          onclick: () => {
            if (!state) return;
            state = { ...state, d6: !state.d6 };
            writeJSON(`spel:${GAME_ID}:d6`, state.d6);
            store.save(state);
            render();
          },
        },
        s.d6 ? '🎲 Gewone stenen · wissel' : '🎲 Fleet-stenen · wissel',
      ),
    ),
    h(
      'div',
      { class: 'fl-quick' },
      h('button', { type: 'button', class: s.income ? 'done' : 'btn-primary', disabled: s.income, onclick: () => run(s, income(s)) }, h('b', null, `💰 Inkomen +${inc.total}`), h('small', null, inc.parts.join(' + '))),
      fishing
        ? h('button', { type: 'button', class: s.fished ? 'done' : 'btn-primary', disabled: s.fished, onclick: () => doFish(s) }, h('b', null, '🎣 Vissen'), h('small', null, 'alle boten vangen'))
        : null,
      h('button', { type: 'button', onclick: () => run(s, market(s)) }, h('b', null, `🏪 Markt +${marketAmount(s)}`), h('small', null, `${totalFish(s)} vissen`)),
      h('button', { type: 'button', onclick: () => run(s, dieAsCoin(s)) }, h('b', null, `🎲 Steen = +${dieCoinAmount(s)}`), h('small', null, 'steen als munt')),
      h('button', { type: 'button', onclick: () => run(s, threeCoins(s)) }, h('b', null, s.d6 ? face(6) : null, ' 3 munten'), h('small', null, s.d6 ? 'bootsteen 6' : 'bootsteen')),
      s.stars
        ? h(
            'button',
            { type: 'button', class: 'fl-star', onclick: () => run(s, useStar(s)) },
            h('b', null, `⭐ ${s.stars} steractie${s.stars === 1 ? '' : 's'}`),
            h('small', null, 'tik een vak, dan hier ✓'),
          )
        : null,
      h(
        'button',
        {
          type: 'button',
          class: 'fl-next',
          disabled: s.round >= ROUNDS,
          onclick: () => {
            if (!s.income || (fishing && !s.fished)) {
              if (!confirm(`${!s.income ? 'Inkomen' : 'Vissen'} is nog niet gedaan. Toch naar de volgende ronde?`)) return;
            }
            run(s, nextRound(s));
          },
        },
        h('b', null, 'Volgende ronde ›'),
        h('small', null, `ronde ${Math.min(ROUNDS, s.round + 1)}${isFishingRound(s.round + 1) ? ' · vissen' : ''}`),
      ),
    ),
  );
}

/* ------------------------------------------------------------------ */
/* Schermen                                                            */
/* ------------------------------------------------------------------ */

function render(): void {
  const prev = app.querySelector<HTMLElement>('.fl-boards');
  const left = prev ? prev.scrollLeft : null;
  app.classList.toggle('fl-wide', Boolean(state));
  app.replaceChildren(state ? playView(state) : setupView());
  setupSwipe(left);
}

function setupView(): HTMLElement {
  let player = readJSON<string>(LAST_KEY, '');
  const nameInput = h('input', {
    type: 'text',
    value: player,
    placeholder: 'Je naam (optioneel)',
    autocomplete: 'off',
    oninput: (e: Event) => {
      player = (e.target as HTMLInputElement).value;
    },
  });
  let d6 = readJSON<boolean>(`spel:${GAME_ID}:d6`, false);
  const diceSeg = h(
    'div',
    { class: 'segmented' },
    ([
      [false, 'Fleet-stenen'],
      [true, 'Gewone stenen (1–6)'],
    ] as [boolean, string][]).map(([v, label]) =>
      h(
        'label',
        null,
        h('input', {
          type: 'radio',
          name: 'fl-d6',
          checked: d6 === v,
          onchange: () => {
            d6 = v;
            writeJSON(`spel:${GAME_ID}:d6`, v);
          },
        }),
        label,
      ),
    ),
  );
  const start = (t: BoatType): void => {
    const name = player.trim();
    writeJSON(LAST_KEY, name);
    if (name) rememberPlayers([name]);
    state = { ...startWith(emptySheet(), t), version: VERSION, player: name, undo: [], d6 };
    store.save(state);
    render();
  };
  return h(
    'div',
    null,
    h('div', { class: 'topbar' }, h('a', { class: 'btn btn-ghost', href: '../../' }, '‹ Spellen'), h('h1', null, 'Fleet'), rulesButton(FLEET_RULES)),
    h(
      'div',
      { class: 'card' },
      h('p', { style: 'margin-top:0' }, 'Iedereen houdt zijn eigen blad bij. Je gooit zelf; tik het vak aan van de steen die je koos. Munten, sterren, vissen en punten rekent de app uit.'),
      h(
        'label',
        { class: 'field' },
        h('span', null, 'Wie ben je?'),
        nameInput,
        h('div', { class: 'chips' }, getRecentPlayers().map((name) => h('button', { type: 'button', class: 'chip', onclick: () => ((player = name), (nameInput.value = name)) }, name))),
      ),
      h('label', { class: 'field' }, h('span', null, 'Dobbelstenen'), diceSeg),
      h(
        'p',
        { class: 'muted' },
        'Gewone stenen: gebruik twee kleuren. Bootsteen 1 garnaal · 2 kabeljauw · 3 kreeft · 4 zwaardvis · 5 oester · 6 = 3 munten. Stadssteen 1–2 haven · 3–4 kade · 5–6 markt. Op het blad staat het steenvlak erbij.',
      ),
      h('p', null, h('b', null, 'Startbonus: '), 'gooi 1 bootsteen (3 munten = opnieuw) en tik het type aan.'),
      h(
        'div',
        { class: 'fl-starts' },
        BOAT_TYPES.map((t) => h('button', { type: 'button', class: `fl-startbtn t-${t}`, onclick: () => start(t) }, BOAT_NAMES[t])),
      ),
    ),
  );
}

function playView(s: FlState): HTMLElement {
  const sc = score(s);
  const tabs = h(
    'div',
    { class: 'segmented fl-tabs', role: 'tablist' },
    (['vloot', 'haven'] as const).map((t) =>
      h(
        'label',
        null,
        h('input', {
          type: 'radio',
          name: 'fl-tab',
          checked: tab === t,
          onchange: () => {
            tab = t;
            writeJSON(TAB_KEY, t);
            const boards = app.querySelector<HTMLElement>('.fl-boards');
            if (boards && SWIPE.matches) {
              boards.scrollTo({ left: t === 'haven' ? boards.scrollWidth : 0, behavior: 'smooth' });
              return;
            }
            render();
          },
        }),
        t === 'vloot' ? '⛵ Vloot' : '⚓ Haven en kade',
      ),
    ),
  );
  return h(
    'div',
    { class: `fl tab-${tab}` },
    h(
      'div',
      { class: 'topbar' },
      h('a', { class: 'btn btn-ghost', href: '../../' }, '‹'),
      h('h1', null, 'Fleet', s.player ? h('span', { class: 'muted' }, ` · ${s.player}`) : null),
      h('span', { class: 'fl-pill' }, `Ronde ${s.round}/${ROUNDS}`),
      h('span', { class: 'fl-pill total' }, `${sc.total} pt`),
      rulesButton(FLEET_RULES),
    ),
    tabs,
    h('div', { class: 'fl-boards' }, fleetBoard(s), harborBoard(s)),
    actionsPanel(s),
    h(
      'div',
      { class: 'actions row stretch' },
      h('button', { class: 'btn-undo', disabled: s.undo.length === 0, 'aria-label': 'Ongedaan maken', onclick: undo }, '↶'),
      h('button', { class: 'btn-clear btn-danger', onclick: clearGame }, 'Wissen'),
      h('button', { class: 'btn-primary', onclick: () => void finishGame(s) }, 'Afronden'),
    ),
  );
}

let swipeBound: HTMLElement | null = null;
function setupSwipe(left: number | null): void {
  const boards = app.querySelector<HTMLElement>('.fl-boards');
  if (!boards || !SWIPE.matches || boards === swipeBound) return;
  swipeBound = boards;
  boards.scrollLeft = left ?? (tab === 'haven' ? boards.scrollWidth : 0);
  let timer = 0;
  boards.addEventListener(
    'scroll',
    () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const now = boards.scrollLeft > boards.clientWidth / 2 ? 'haven' : 'vloot';
        if (now === tab) return;
        tab = now;
        writeJSON(TAB_KEY, now);
        app.querySelectorAll<HTMLInputElement>('.fl-tabs input').forEach((input, k) => {
          input.checked = (k === 0 ? 'vloot' : 'haven') === now;
        });
      }, 80);
    },
    { passive: true },
  );
  let start: { x: number; y: number; left: number } | null = null;
  boards.addEventListener(
    'touchstart',
    (e) => {
      const t = e.touches[0];
      start = e.touches.length === 1 && t ? { x: t.clientX, y: t.clientY, left: boards.scrollLeft } : null;
    },
    { passive: true },
  );
  boards.addEventListener(
    'touchend',
    (e) => {
      const t = e.changedTouches[0];
      if (!start || !t) return;
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      const moved = Math.abs(boards.scrollLeft - start.left);
      start = null;
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5 || moved > 30) return;
      boards.scrollTo({ left: dx < 0 ? boards.scrollWidth : 0, behavior: 'smooth' });
    },
    { passive: true },
  );
}
SWIPE.addEventListener('change', () => state && render());

async function finishGame(s: FlState): Promise<void> {
  const sc = score(s);
  const won = await askFinish(`Blad afronden met ${sc.total} punten (${sc.fish} vis, ${sc.boats} boten, ${sc.licenses} vergunningen, ${sc.buildings} gebouwen, ${sc.bonus} bonus) en opslaan bij "Gespeeld"?`);
  if (won === null) return;
  const name = s.player || 'Ik';
  addHistory({ gameId: GAME_ID, title: 'Fleet', players: [{ name, score: sc.total }], winners: won ? [name] : [], won });
  store.clear();
  state = null;
  render();
  if (won) confetti();
  toast(`${sc.total} punten opgeslagen${won ? ' · gewonnen 🏆' : ''}`);
}

function clearGame(): void {
  if (!confirm('Blad wissen zonder op te slaan?')) return;
  store.clear();
  state = null;
  render();
}

render();
