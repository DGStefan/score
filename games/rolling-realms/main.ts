import { confetti } from '@shared/confetti';
import { h, mount, toast } from '@shared/dom';
import { askFinish } from '@shared/finish';
import { addHistory } from '@shared/history';
import { initPage } from '@shared/page';
import { getRecentPlayers, rememberPlayers } from '@shared/players';
import { rulesButton, type Rules } from '@shared/rules';
import { sessionStore } from '@shared/session';
import { readJSON, writeJSON } from '@shared/storage';
import {
  RES,
  RES_CAP,
  RES_ICON,
  ROUNDS,
  TURNS,
  addRes,
  canPay,
  extraDie,
  gainText,
  newRound,
  pay,
  realmOpen,
  rollDice,
  unusedDice,
  type Die,
  type Gain,
  type RealmId,
  type Res,
  type RoundState,
} from './model';
import { REALMS, realmById, type Choice, type Ctx } from './realms';
import { gainIcons, icon } from './icons';
import { realmText, rich } from './texts';
import './rolling-realms.css';

/**
 * Rolling Realms: 3 rondes van 9 beurten, elke ronde 3 rijkjes.
 * Elke beurt 2 stenen, elk in een ander rijk. Hulpbronnen passen stenen aan of geven extra stenen.
 */

const GAME_ID = 'rolling-realms';
const VERSION = 1;
const LAST_KEY = `spel:${GAME_ID}:speler`;

interface RoundLog {
  realms: RealmId[];
  stars: number[];
  /** Ongebruikte hulpbronnen × 0,1. */
  bonus: number;
  total: number;
}

interface RrState {
  version: typeof VERSION;
  player: string;
  round: number;
  /** Score per afgeronde ronde. */
  scores: number[];
  /** Rijken die al gespeeld zijn (niet opnieuw). */
  used: RealmId[];
  /** Per afgeronde ronde: rijken met hun sterren (ontbreekt in oude standen). */
  log?: RoundLog[];
  /** Lopende ronde; null = rijken kiezen. */
  cur: RoundState | null;
  undo: string[];
}

const RULES: Rules = {
  title: 'Rolling Realms',
  intro: 'In 3 rondes verdien je zoveel mogelijk sterren in kleine spelletjes ("rijken"). Iedereen speelt met dezelfde worp, tegelijk.',
  sections: [
    {
      heading: 'Een ronde',
      list: [
        'Kies 3 rijken (iedereen dezelfde). Een ronde heeft 9 beurten.',
        'Elke beurt gooit iemand 2 stenen. Iedereen gebruikt elke steen in een ánder rijk; elk rijk één keer per beurt.',
        'Kun je een steen nergens kwijt? Neem dan een hulpbron naar keuze.',
        'Na 9 beurten tel je je sterren. Elke ongebruikte hulpbron is 0,1 ster. Hulpbronnen gaan niet mee naar de volgende ronde.',
      ],
    },
    {
      heading: 'Hulpbronnen gebruiken',
      list: [
        '2 🎃: een steen 1 hoger of lager (niet onder 1 of boven 6).',
        '3 🎃: een steen ±1 of gelijk laten, en hij mag in een rijk dat je deze beurt al gebruikte.',
        '2 ❤️: bij dubbel gegooid: een extra steen met dat getal.',
        '3 ❤️: een extra steen gelijk aan een van de gegooide stenen.',
        '2 🪙: als de worp samen 7 is: een extra steen gelijk aan een van beide.',
        'X 🪙: een extra steen met waarde X.',
        'Een extra steen mag niet in een rijk dat je deze beurt al gebruikte (tenzij met 3 🎃).',
      ],
    },
    {
      heading: 'Einde',
      list: ['Na 3 rondes wint wie de meeste sterren heeft. Gelijk? Dan telt ronde 3, dan 2, dan 1.'],
    },
    {
      heading: 'In deze app',
      list: [
        'Gooi zelf en tik de twee getallen in. Tik daarna een steen aan en een vakje in een rijk; de app controleert de regels.',
        'Vakjes waar de gekozen steen mag, lichten op. Beloningen en sterren worden vanzelf geteld.',
      ],
    },
  ],
};

const store = sessionStore<RrState>(GAME_ID, VERSION);
initPage({ root: '../../', keepAwake: true });
const app = mount('#app');
let state: RrState | null = store.load();
/** Gekozen steen (alleen in het scherm). */
let selected: string | null = null;
/** Worp invullen in plaats van gooien. */
let manual: [number | null, number | null] | null = null;
let pickRealms: RealmId[] = [];
/** Rijken zelf aantikken in plaats van laten trekken. */
let pickSelf = false;

/* ------------------------------------------------------------------ */
/* Opslaan, ongedaan maken                                             */
/* ------------------------------------------------------------------ */

const snapshot = (s: RrState): string => JSON.stringify({ ...s, undo: [] });

function save(next: RrState, undoable = true): void {
  if (undoable && state) next = { ...next, undo: [...state.undo, snapshot(state)].slice(-60) };
  state = next;
  store.save(next);
  render();
}

function undo(): void {
  if (!state?.undo.length) return;
  const prev = JSON.parse(state.undo[state.undo.length - 1] as string) as RrState;
  state = { ...prev, undo: state.undo.slice(0, -1) };
  store.save(state);
  selected = null;
  render();
}

function setRound(cur: RoundState, msg?: string): void {
  if (!state) return;
  save({ ...state, cur });
  if (msg) toast(msg);
}

/* ------------------------------------------------------------------ */
/* Telling                                                             */
/* ------------------------------------------------------------------ */

function realmStars(cur: RoundState): Record<string, number> {
  const out: Record<string, number> = {};
  const base = cur.realms.filter((id) => id !== 'cities');
  for (const id of base) out[id] = realmById(id).stars(cur.sheets[id], { others: [], gained: cur.gained });
  if (cur.realms.includes('cities')) {
    out.cities = realmById('cities').stars(cur.sheets.cities, { others: base.map((id) => out[id] ?? 0), gained: cur.gained });
  }
  return out;
}

const resBonus = (cur: RoundState): number => RES.reduce((n, k) => n + cur.res[k], 0) / 10;

function roundScore(cur: RoundState): number {
  const stars = Object.values(realmStars(cur)).reduce((a, b) => a + b, 0);
  return Math.round((stars + resBonus(cur)) * 10) / 10;
}

const fmt = (n: number): string => n.toLocaleString('nl-NL', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
const total = (s: RrState): number => Math.round((s.scores.reduce((a, b) => a + b, 0) + (s.cur ? roundScore(s.cur) : 0)) * 10) / 10;

/* ------------------------------------------------------------------ */
/* Dialoogjes                                                          */
/* ------------------------------------------------------------------ */

function openDialog(title: string, body: (close: () => void) => (HTMLElement | null)[]): void {
  const dialog = h('dialog', { class: 'rules-dialog rr-dialog' });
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

function choose(title: string, text: string, options: Choice[]): void {
  openDialog(title, (close) => [
    text ? h('p', null, text) : null,
    h(
      'div',
      { class: 'rr-dlg-actions' },
      options.map((o) =>
        h(
          'button',
          {
            type: 'button',
            class: o.primary ? 'btn-primary' : '',
            onclick: () => {
              close();
              o.run();
            },
          },
          o.label,
        ),
      ),
    ),
  ]);
}

/* ------------------------------------------------------------------ */
/* Acties                                                              */
/* ------------------------------------------------------------------ */

function selectedDie(cur: RoundState): Die | null {
  const d = cur.dice.find((x) => x.id === selected && !x.used);
  return d ?? null;
}

/** Steen gebruiken in een rijk. */
function useDie(realm: RealmId, next: unknown, gain: Gain = {}, opts: { cost?: Gain; msg?: string } = {}): void {
  const cur = state?.cur;
  if (!cur) return;
  const die = selectedDie(cur);
  if (!die) return;
  let r: RoundState = {
    ...cur,
    sheets: { ...cur.sheets, [realm]: next },
    dice: cur.dice.map((d) => (d.id === die.id ? { ...d, used: true } : d)),
    activated: cur.activated.includes(realm) ? cur.activated : [...cur.activated, realm],
  };
  const before = realmStars(cur)[realm] ?? 0;
  const added = addRes(r, gain);
  r = added.round;
  if (opts.cost) {
    if (!canPay(r, opts.cost)) return toast(`Daarvoor heb je ${gainText(opts.cost)} nodig`);
    r = pay(r, opts.cost);
  }
  const after = realmStars(r)[realm] ?? 0;
  const msgs = [
    gainText(added.got) ? `+${gainText(added.got)}` : '',
    opts.cost ? `−${gainText(opts.cost)}` : '',
    after > before ? `+${after - before} ★` : '',
    opts.msg ?? '',
  ].filter(Boolean);
  const lost = RES.filter((k) => (gain[k] ?? 0) > (added.got[k] ?? 0));
  if (lost.length) msgs.push(`(${lost.map((k) => RES_ICON[k]).join('')} vol)`);
  selected = unusedDice(r)[0]?.id ?? null;
  setRound(r, msgs.join(' · ') || undefined);
}

function roll(values: [number, number]): void {
  const cur = state?.cur;
  if (!cur) return;
  const r = rollDice(cur, values);
  manual = null;
  selected = r.dice[0]?.id ?? null;
  setRound(r);
}

/** Steen kan nergens heen: hulpbron naar keuze. */
function skipDie(die: Die): void {
  choose(`Steen ${die.value} kan nergens`, 'Neem in plaats daarvan een hulpbron naar keuze.', [
    ...RES.map((k) => ({
      label: icon(k, 'big'),
      run: () => {
        const cur = state?.cur;
        if (!cur) return;
        const added = addRes({ ...cur, dice: cur.dice.map((d) => (d.id === die.id ? { ...d, used: true } : d)) }, { [k]: 1 });
        selected = unusedDice(added.round)[0]?.id ?? null;
        setRound(added.round, gainText(added.got) ? `+${gainText(added.got)}` : `${RES_ICON[k]} is al vol`);
      },
    })),
  ]);
}

function nextTurn(): void {
  const s = state;
  const cur = s?.cur;
  if (!s || !cur) return;
  const go = (): void => {
    const c = state?.cur;
    if (!c) return;
    if (c.turn >= TURNS) return endRound();
    selected = null;
    setRound({ ...c, turn: c.turn + 1, rolled: null, dice: [], activated: [] });
  };
  const left = unusedDice(cur).filter((d) => d.src != null);
  if (!left.length) return go();
  choose('Nog een steen over', `Steen ${left.map((d) => d.value).join(' en ')} is nog niet gebruikt. Kun je hem nergens kwijt, neem dan een hulpbron.`, [
    { label: 'Terug', run: () => {} },
    { label: 'Toch door', primary: true, run: go },
  ]);
}

function endRound(): void {
  const s = state;
  const cur = s?.cur;
  if (!s || !cur) return;
  const score = roundScore(cur);
  const per = realmStars(cur);
  const entry: RoundLog = { realms: cur.realms, stars: cur.realms.map((id) => per[id] ?? 0), bonus: resBonus(cur), total: score };
  selected = null;
  pickRealms = [];
  pickSelf = false;
  // Na de laatste ronde: round wordt ROUNDS + 1 = uitslag
  save({ ...s, scores: [...s.scores, score], used: [...s.used, ...cur.realms], log: [...(s.log ?? []), entry], cur: null, round: s.round + 1 });
  toast(`Ronde ${s.round}: ${fmt(score)} ★`, 3500);
}

async function finishGame(s: RrState): Promise<void> {
  const totalScore = Math.round(s.scores.reduce((a, b) => a + b, 0) * 10) / 10;
  const won = await askFinish(`Spel afronden met ${fmt(totalScore)} sterren (${s.scores.map(fmt).join(' + ')}) en opslaan bij "Gespeeld"?`);
  if (won === null) return;
  const name = s.player || 'Ik';
  addHistory({ gameId: GAME_ID, title: 'Rolling Realms', players: [{ name, score: totalScore }], winners: won ? [name] : [], won });
  store.clear();
  state = null;
  render();
  if (won) confetti();
  toast(`${fmt(totalScore)} ★ opgeslagen${won ? ' · gewonnen 🏆' : ''}`);
}

/* ------------------------------------------------------------------ */
/* Hulpbronnen besteden                                                */
/* ------------------------------------------------------------------ */

function spendMenu(cur: RoundState): void {
  const die = selectedDie(cur);
  const rolled = cur.rolled;
  const apply = (cost: Gain, change: (r: RoundState) => RoundState, msg: string): void => {
    const c = state?.cur;
    if (!c || !canPay(c, cost)) return;
    setRound(change(pay(c, cost)), `${msg} · −${gainText(cost)}`);
  };
  const adjust = (d: Die, delta: number, bypass: boolean, cost: Gain): void =>
    apply(cost, (r) => ({ ...r, dice: r.dice.map((x) => (x.id === d.id ? { ...x, value: x.value + delta, bypass: x.bypass || bypass } : x)) }), `Steen → ${d.value + delta}${bypass ? ' (vrij rijk)' : ''}`);
  const addDie = (v: number, cost: Gain): void => {
    const nd = extraDie(v);
    selected = nd.id;
    apply(cost, (r) => ({ ...r, dice: [...r.dice, nd] }), `Extra steen ${v}`);
  };

  openDialog('Hulpbronnen gebruiken', (close) => {
    const opt = (label: (string | HTMLElement)[], sub: string, ok: boolean, run: () => void): HTMLElement =>
      h(
        'button',
        {
          type: 'button',
          class: 'rr-spend',
          disabled: !ok,
          onclick: () => {
            close();
            run();
          },
        },
        h('b', null, label),
        h('small', null, sub),
      );
    const dieTxt = die ? `steen ${die.value}` : 'kies eerst een steen';
    const P = cur.res.pumpkin;
    const H = cur.res.heart;
    const C = cur.res.coin;
    const pair = Boolean(rolled && rolled[0] === rolled[1]);
    const seven = Boolean(rolled && rolled[0] + rolled[1] === 7);
    return [
      h('p', { class: 'muted rr-have' }, 'Je hebt ', RES.map((k) => h('span', null, String(cur.res[k]), icon(k)))),
      h(
        'div',
        { class: 'rr-spends' },
        opt([gainIcons({ pumpkin: 2 }), ' −1'], dieTxt, Boolean(die && P >= 2 && die.value > 1), () => die && adjust(die, -1, false, { pumpkin: 2 })),
        opt([gainIcons({ pumpkin: 2 }), ' +1'], dieTxt, Boolean(die && P >= 2 && die.value < 6), () => die && adjust(die, +1, false, { pumpkin: 2 })),
        opt([gainIcons({ pumpkin: 3 }), ' ±1 / 0'], `${dieTxt} · mag in een al gebruikt rijk`, Boolean(die && P >= 3), () => {
          if (!die) return;
          choose('3 pompoenen', 'Pas de steen aan (of niet). Hij mag daarna ook in een rijk dat je deze beurt al gebruikte.', [
            ...(die.value > 1 ? [{ label: `−1 (→ ${die.value - 1})`, run: () => adjust(die, -1, true, { pumpkin: 3 }) }] : []),
            { label: `Gelijk (${die.value})`, run: () => adjust(die, 0, true, { pumpkin: 3 }) },
            ...(die.value < 6 ? [{ label: `+1 (→ ${die.value + 1})`, run: () => adjust(die, +1, true, { pumpkin: 3 }) }] : []),
          ]);
        }),
        opt([gainIcons({ heart: 2 }), ' dubbel'], pair && rolled ? `extra ${rolled[0]}` : 'alleen bij dubbel gegooid', pair && H >= 2, () => rolled && addDie(rolled[0], { heart: 2 })),
        opt([gainIcons({ heart: 3 }), ' kopie'], 'extra steen gelijk aan een gegooide', Boolean(rolled && H >= 3), () => {
          if (!rolled) return;
          if (rolled[0] === rolled[1]) return addDie(rolled[0], { heart: 3 });
          choose('3 hartjes', 'Welke steen kopieer je?', rolled.map((v) => ({ label: String(v), run: () => addDie(v, { heart: 3 }) })));
        }),
        opt([gainIcons({ coin: 2 }), ' som 7'], seven ? 'extra steen gelijk aan een gegooide' : 'alleen als de worp 7 is', seven && C >= 2, () => {
          if (!rolled) return;
          choose('2 munten', 'Welke steen kopieer je?', rolled.map((v) => ({ label: String(v), run: () => addDie(v, { coin: 2 }) })));
        }),
        opt(['X ', gainIcons({ coin: 1 })], 'extra steen met waarde X', Boolean(rolled && C >= 1), () =>
          choose(
            'Munten',
            'Kies de waarde; die kost evenveel munten.',
            [1, 2, 3, 4, 5, 6].filter((v) => v <= C).map((v) => ({ label: `${v} (−${v} munt${v > 1 ? 'en' : ''})`, run: () => addDie(v, { coin: v }) })),
          ),
        ),
      ),
    ];
  });
}

/* ------------------------------------------------------------------ */
/* Schermen                                                            */
/* ------------------------------------------------------------------ */

function render(): void {
  app.classList.toggle('rr-wide', Boolean(state?.cur));
  app.replaceChildren(!state ? setupView() : state.cur ? playView(state, state.cur) : state.round > ROUNDS ? resultView(state) : pickView(state));
}

function topbar(title: string, extra?: HTMLElement | null): HTMLElement {
  return h('div', { class: 'topbar' }, h('a', { class: 'btn btn-ghost', href: '../../' }, '‹'), h('h1', null, title), extra ?? null, rulesButton(RULES));
}

/** Eén afgeronde ronde: drie mini-kaartjes met naam en sterren. */
function roundSummary(rec: RoundLog, i: number): HTMLElement {
  return h(
    'div',
    { class: 'rr-sum' },
    h('div', { class: 'rr-sum-head' }, h('b', null, `Ronde ${i + 1}`), h('span', null, `${fmt(rec.total)} ★`)),
    h(
      'div',
      { class: 'rr-sum-cards' },
      rec.realms.map((id, k) =>
        h(
          'div',
          { class: 'rr-mini', style: `--c:${realmById(id).color}` },
          h('span', { class: 'rr-mini-name' }, realmText(id).name),
          h('span', { class: 'rr-mini-stars', 'aria-label': `${rec.stars[k] ?? 0} sterren` }, [0, 1, 2, 3, 4, 5].map((n) => icon(n < (rec.stars[k] ?? 0) ? 'star' : 'star-outline'))),
        ),
      ),
      h('div', { class: 'rr-mini bonus' }, h('span', { class: 'rr-mini-name' }, 'Hulpbronnen'), h('b', null, `+${fmt(rec.bonus)}`)),
    ),
  );
}

/** Overzicht van de afgeronde rondes (oude standen zonder details: alleen totalen). */
function roundsOverview(s: RrState): HTMLElement {
  const log = s.log ?? [];
  return h(
    'div',
    { class: 'rr-overview' },
    log.length === s.scores.length
      ? log.map((rec, i) => roundSummary(rec, i))
      : h('p', { class: 'muted' }, `Tot nu toe: ${s.scores.map((x, i) => `ronde ${i + 1}: ${fmt(x)} ★`).join(' · ')}`),
  );
}

function resultView(s: RrState): HTMLElement {
  const totalScore = Math.round(s.scores.reduce((a, b) => a + b, 0) * 10) / 10;
  return h(
    'div',
    null,
    topbar('Uitslag'),
    h('div', { class: 'card rr-result' }, h('p', { class: 'muted' }, 'Totaal'), h('b', { class: 'rr-result-total' }, `${fmt(totalScore)} ★`), h('small', { class: 'muted' }, 'Gelijk? Dan telt ronde 3, dan 2, dan 1.')),
    roundsOverview(s),
    h(
      'div',
      { class: 'actions row' },
      h('button', { type: 'button', class: 'btn-ghost btn-undo', disabled: !s.undo.length, onclick: undo, 'aria-label': 'Ongedaan maken' }, '↶'),
      h('button', { type: 'button', class: 'btn-primary', onclick: () => void finishGame(s) }, 'Afronden en opslaan'),
    ),
  );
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
  return h(
    'form',
    {
      onsubmit: (e: Event) => {
        e.preventDefault();
        const name = player.trim();
        writeJSON(LAST_KEY, name);
        if (name) rememberPlayers([name]);
        pickRealms = [];
        state = { version: VERSION, player: name, round: 1, scores: [], used: [], cur: null, undo: [] };
        store.save(state);
        render();
      },
    },
    h('div', { class: 'topbar' }, h('a', { class: 'btn btn-ghost', href: '../../' }, '‹ Spellen'), h('h1', null, 'Rolling Realms'), rulesButton(RULES)),
    h(
      'div',
      { class: 'card' },
      h('p', { style: 'margin-top:0' }, 'Iedereen speelt op zijn eigen scherm met dezelfde worp. Per ronde kies je samen 3 rijken. Nieuw? Tik op het vraagteken.'),
      h(
        'label',
        { class: 'field' },
        h('span', null, 'Wie ben je?'),
        nameInput,
        h(
          'div',
          { class: 'chips' },
          getRecentPlayers().map((name) => h('button', { type: 'button', class: 'chip', onclick: () => ((player = name), (nameInput.value = name)) }, name)),
        ),
      ),
    ),
    h('div', { class: 'actions row stretch' }, h('button', { type: 'submit', class: 'btn-primary btn-big' }, 'Start')),
  );
}

function pickView(s: RrState): HTMLElement {
  const free = REALMS.filter((r) => !s.used.includes(r.id)).map((r) => r.id);
  const toggle = (id: RealmId): void => {
    pickRealms = pickRealms.includes(id) ? pickRealms.filter((x) => x !== id) : pickRealms.length < 3 ? [...pickRealms, id] : pickRealms;
    render();
  };
  /** Zoals kaarten schudden en er 3 omdraaien (gespeelde rijken liggen opzij). */
  const draw = (): void => {
    const deck = [...free];
    for (let i = deck.length - 1; i > 0; i--) {
      const k = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[k]] = [deck[k] as RealmId, deck[i] as RealmId];
    }
    pickRealms = deck.slice(0, 3);
    pickSelf = false;
    render();
  };
  const start = (): void => {
    if (pickRealms.length !== 3) return;
    const sheets: Partial<Record<RealmId, unknown>> = {};
    for (const id of pickRealms) sheets[id] = realmById(id).init();
    selected = null;
    save({ ...s, cur: newRound([...pickRealms], sheets) });
  };
  const drawn =
    pickRealms.length === 3 && !pickSelf
      ? h(
          'div',
          { class: 'rr-drawn' },
          pickRealms.map((id) =>
            h(
              'div',
              { class: 'rr-drawn-card', style: `--c:${realmById(id).color}` },
              h('b', null, realmText(id).name),
              h('p', null, rich(realmText(id).rule)),
            ),
          ),
        )
      : null;
  const grid = h(
    'div',
    { class: 'rr-pickgrid' },
    REALMS.map((r) =>
      h(
        'button',
        {
          type: 'button',
          class: `rr-pickrealm${pickRealms.includes(r.id) ? ' on' : ''}`,
          style: `--c:${r.color}`,
          disabled: s.used.includes(r.id),
          onclick: () => toggle(r.id),
        },
        h('b', null, realmText(r.id).name),
        s.used.includes(r.id) ? h('small', null, 'al gespeeld') : null,
      ),
    ),
  );
  return h(
    'div',
    null,
    topbar(`Ronde ${s.round} van ${ROUNDS}`),
    s.scores.length ? roundsOverview(s) : null,
    h(
      'div',
      { class: 'card' },
      h('h2', null, `Rijken voor ronde ${s.round}`),
      pickSelf
        ? h('p', { class: 'muted' }, 'Tik de 3 rijken aan die de anderen ook spelen (bijvoorbeeld als iemand anders heeft getrokken).')
        : h('p', { class: 'muted' }, 'De app schudt de rijken die nog niet gespeeld zijn en trekt er 3. Speel je samen? Laat één iemand trekken; de rest kiest dezelfde via "Zelf kiezen".'),
      pickSelf ? grid : drawn,
      h(
        'div',
        { class: 'rr-dlg-actions' },
        h(
          'button',
          {
            type: 'button',
            class: 'btn-ghost',
            onclick: () => {
              pickSelf = !pickSelf;
              if (!pickSelf && pickRealms.length !== 3) pickRealms = [];
              render();
            },
          },
          pickSelf ? 'Toch laten trekken' : 'Zelf kiezen',
        ),
        !pickSelf ? h('button', { type: 'button', class: pickRealms.length === 3 ? '' : 'btn-primary', onclick: draw }, pickRealms.length === 3 ? 'Opnieuw trekken' : 'Trek 3 rijken') : null,
        pickRealms.length === 3 ? h('button', { type: 'button', class: 'btn-primary', onclick: start }, `Start ronde ${s.round}`) : null,
      ),
    ),
    h(
      'div',
      { class: 'actions row' },
      h('button', { type: 'button', class: 'btn-ghost btn-undo', disabled: !s.undo.length, onclick: undo, 'aria-label': 'Ongedaan maken' }, '↶'),
      h('button', { type: 'button', class: 'btn-danger', onclick: clearGame }, 'Wissen'),
    ),
  );
}

function diceBar(cur: RoundState): HTMLElement {
  if (!cur.rolled) {
    // Je gooit zelf; tik hier de twee getallen in. Zodra beide gekozen zijn, gaat de beurt beginnen.
    const m = manual ?? [null, null];
    const row = (k: 0 | 1): HTMLElement =>
      h(
        'div',
        { class: 'rr-manual-row' },
        h('span', { class: 'rr-manual-label' }, k === 0 ? 'Steen 1' : 'Steen 2'),
        [1, 2, 3, 4, 5, 6].map((v) =>
          h(
            'button',
            {
              type: 'button',
              class: `rr-die small${m[k] === v ? ' sel' : ''}`,
              'aria-label': `Steen ${k + 1}: ${v}`,
              onclick: () => {
                const next: [number | null, number | null] = [...m];
                next[k] = v;
                if (next[0] != null && next[1] != null) return roll([next[0], next[1]]);
                manual = next;
                render();
              },
            },
            String(v),
          ),
        ),
      );
    return h('div', { class: 'rr-dicebar rr-entry' }, h('b', { class: 'rr-entry-q' }, `Beurt ${cur.turn}: wat is er gegooid?`), h('div', { class: 'rr-manual' }, row(0), row(1)));
  }
  const die = selectedDie(cur);
  return h(
    'div',
    { class: 'rr-dicebar' },
    h(
      'div',
      { class: 'rr-dice' },
      cur.dice.map((d) =>
        h(
          'button',
          {
            type: 'button',
            class: `rr-die${d.used ? ' used' : ''}${d.id === die?.id ? ' sel' : ''}${d.src == null ? ' extra' : ''}${d.bypass ? ' free' : ''}`,
            disabled: d.used,
            'aria-label': `Steen ${d.value}`,
            onclick: () => {
              selected = d.id;
              render();
            },
          },
          String(d.value),
        ),
      ),
    ),
    h(
      'div',
      { class: 'rr-dice-actions' },
      die ? h('button', { type: 'button', class: 'btn-ghost', onclick: () => skipDie(die) }, 'Kan nergens') : null,
      h('button', { type: 'button', onclick: () => spendMenu(cur) }, 'Hulpbronnen'),
      h(
        'button',
        { type: 'button', class: unusedDice(cur).length ? '' : 'btn-primary', onclick: nextTurn },
        cur.turn >= TURNS ? 'Ronde afronden' : 'Volgende beurt',
      ),
    ),
  );
}

function resBar(cur: RoundState): HTMLElement {
  return h(
    'div',
    { class: 'rr-res' },
    RES.map((k: Res) =>
      h(
        'span',
        { class: 'rr-res-item', title: `${cur.gained[k]} van ${RES_CAP[k]} verdiend deze ronde` },
        icon(k, 'rr-res-icon'),
        h('b', null, String(cur.res[k])),
        h('small', null, `${cur.gained[k]}/${RES_CAP[k]}`),
      ),
    ),
    h('span', { class: 'rr-res-bonus' }, `+${fmt(resBonus(cur))} ★`),
  );
}

function playView(s: RrState, cur: RoundState): HTMLElement {
  const stars = realmStars(cur);
  const die = selectedDie(cur);
  const realms = cur.realms.map((id) => {
    const realm = realmById(id);
    const open = realmOpen(cur, id, die);
    const ctx: Ctx<unknown> = {
      sheet: cur.sheets[id],
      die,
      open,
      round: cur,
      act: (next, gain, opts) => useDie(id, next, gain, opts),
      fail: (msg) => toast(msg),
      choose,
      dialog: openDialog,
      redraw: render,
    };
    const t = realmText(id);
    const n = stars[id] ?? 0;
    return h(
      'section',
      { class: `rr-card${die && open ? ' can' : ''}${cur.activated.includes(id) ? ' done' : ''}`, style: `--c:${realm.color}` },
      h('h2', null, t.name),
      h('p', { class: 'rr-rule' }, rich(t.rule)),
      h('div', { class: 'rr-card-body' }, realm.view(ctx)),
      h('p', { class: 'rr-score' }, rich(t.score)),
      h(
        'div',
        { class: 'rr-track', role: 'img', 'aria-label': `${n} van 6 sterren` },
        [0, 1, 2, 3, 4, 5].map((k) => icon(k < n ? 'star' : 'star-outline', k < n ? 'on' : '')),
      ),
    );
  });
  return h(
    'div',
    { class: 'rr' },
    topbar(
      'Rolling Realms',
      h('span', { class: 'rr-status' }, h('span', null, `Ronde ${s.round}/${ROUNDS}`), h('span', null, `Beurt ${cur.turn}/${TURNS}`), h('b', null, `${fmt(total(s))} ★`)),
    ),
    h('div', { class: 'rr-sticky' }, diceBar(cur), resBar(cur)),
    h('div', { class: 'rr-realms' }, realms),
    h(
      'div',
      { class: 'actions row' },
      h('button', { type: 'button', class: 'btn-ghost btn-undo', disabled: !s.undo.length, onclick: undo, 'aria-label': 'Ongedaan maken' }, '↶'),
      h('button', { type: 'button', class: 'btn-danger', onclick: clearGame }, 'Wissen'),
      h('span', { class: 'rr-roundscore' }, `Deze ronde: ${fmt(roundScore(cur))} ★`),
    ),
  );
}

function clearGame(): void {
  if (!confirm('Spel wissen zonder op te slaan?')) return;
  store.clear();
  state = null;
  selected = null;
  render();
}

render();
