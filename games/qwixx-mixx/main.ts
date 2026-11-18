import { confetti } from '@shared/confetti';
import { h, mount, toast } from '@shared/dom';
import { addHistory } from '@shared/history';
import { askFinish } from '@shared/finish';
import { enableActionDrawer } from '@shared/drawer';
import { initPage } from '@shared/page';
import { getRecentPlayers, rememberPlayers } from '@shared/players';
import { rulesButton, type Rules } from '@shared/rules';
import { sessionStore } from '@shared/session';
import { readJSON, writeJSON } from '@shared/storage';
import '../qwixx/qwixx.css';
import {
  LAST_INDEX,
  MAX_PENALTIES,
  MIN_TO_LOCK,
  PENALTY_POINTS,
  checkCross,
  cross,
  crossCount,
  emptySheet,
  gameOver,
  score,
  type Sheet,
} from '../qwixx/scoring';
import { COLOR, LAYOUTS, type Side } from './layouts';
import './qwixx-mixx.css';

/**
 * Qwixx Mixx: kant A (kleuren gemixt) of kant B (getallen gemixt).
 * De gewone Qwixx-regels: van links naar rechts, slot na 5 kruisjes, misworpen −5.
 */

const GAME_ID = 'qwixx-mixx';
const VERSION = 1;
const MAX_UNDO = 100;

interface MixState extends Sheet {
  version: typeof VERSION;
  player: string;
  side: Side;
  undo: Sheet[];
}

const store = sessionStore<MixState>(GAME_ID, VERSION);
const LAST_KEY = `spel:${GAME_ID}:speler`;
const SIDE_KEY = `spel:${GAME_ID}:kant`;

const RULES: Rules = {
  title: 'Qwixx Mixx',
  intro: 'De gewone Qwixx-regels gelden: van links naar rechts kruisen, het laatste vakje pas na 5 kruisjes (dan sluit je de rij af), misworpen −5, en het spel eindigt bij 2 afgesloten rijen of 4 misworpen.',
  sections: [
    {
      heading: 'Kant A: kleuren gemixt',
      list: [
        'De getallen staan in de gewone volgorde, maar de vakjes hebben verschillende kleuren.',
        'Witte som (iedereen): mag in elk vakje, welke kleur het ook heeft.',
        'Wit + kleur (actieve speler): alleen in een vakje van díe kleur, in welke rij dan ook.',
        'Elke rij telt zijn eigen kruisjes. De kleur van het slot bepaalt welke steen uit het spel gaat als de rij dicht is.',
      ],
    },
    {
      heading: 'Kant B: getallen gemixt',
      list: [
        'Elke rij heeft weer één kleur, maar de getallen 2–12 staan door elkaar.',
        'Verder alles zoals gewoon: wit + kleur alleen in de rij van die kleur.',
      ],
    },
  ],
};

initPage({ root: '../../', keepAwake: true });
enableActionDrawer();

const app = mount('#app');
let state: MixState | null = store.load();

function sheetOf(s: MixState): Sheet {
  return { marks: s.marks, locked: s.locked, penalties: s.penalties };
}

function render(): void {
  app.classList.toggle('qx-wide', Boolean(state));
  app.replaceChildren(state ? playView(state) : setupView());
}

function apply(s: MixState, next: Sheet): void {
  state = { ...s, ...next, undo: [...s.undo, sheetOf(s)].slice(-MAX_UNDO) };
  store.save(state);
  render();
}

function fmt(n: number): string {
  return n < 0 ? `−${-n}` : String(n);
}

function shake(el: HTMLElement): void {
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
}

/* ------------------------------------------------------------------ */
/* Start                                                               */
/* ------------------------------------------------------------------ */

function setupView(): HTMLElement {
  let player = readJSON<string>(LAST_KEY, '');
  let side = readJSON<Side>(SIDE_KEY, 'A');
  const nameInput = h('input', {
    type: 'text',
    value: player,
    placeholder: 'Je naam (optioneel)',
    autocomplete: 'off',
    oninput: (e: Event) => {
      player = (e.target as HTMLInputElement).value;
    },
  });
  const sideRow = h('div', { class: 'segmented' });
  const paint = (): void => {
    sideRow.replaceChildren(
      ...(['A', 'B'] as Side[]).map((v) =>
        h(
          'label',
          null,
          h('input', {
            type: 'radio',
            name: 'kant',
            checked: side === v,
            onchange: () => {
              side = v;
              paint();
            },
          }),
          v === 'A' ? 'A · Kleuren gemixt' : 'B · Getallen gemixt',
        ),
      ),
    );
  };
  paint();

  const start = (e: Event): void => {
    e.preventDefault();
    const name = player.trim();
    writeJSON(LAST_KEY, name);
    writeJSON(SIDE_KEY, side);
    if (name) rememberPlayers([name]);
    state = { version: VERSION, player: name, side, ...emptySheet(), undo: [] };
    store.save(state);
    render();
  };

  return h(
    'form',
    { onsubmit: start },
    h('div', { class: 'topbar' }, h('a', { class: 'btn btn-ghost', href: '../../' }, '‹ Spellen'), h('h1', null, 'Qwixx Mixx'), rulesButton(RULES)),
    h(
      'div',
      { class: 'card' },
      h('label', { class: 'field' }, h('span', null, 'Wie ben je?'), nameInput, h('div', { class: 'chips' }, getRecentPlayers().map((n) => h('button', { type: 'button', class: 'chip', onclick: () => ((player = n), (nameInput.value = n)) }, n)))),
      h('div', { class: 'field' }, h('span', null, 'Welke kant van het blad?'), sideRow),
    ),
    h('div', { class: 'actions row stretch' }, h('button', { type: 'submit', class: 'btn-primary btn-big' }, 'Start')),
  );
}

/* ------------------------------------------------------------------ */
/* Blad                                                                */
/* ------------------------------------------------------------------ */

function playView(s: MixState): HTMLElement {
  const sheet = sheetOf(s);
  const result = score(sheet);
  const over = gameOver(sheet);
  const layout = LAYOUTS[s.side];

  const rows = layout.map((row) => {
    const info = COLOR[row.key];
    const marks = s.marks[row.key];
    const last = marks[marks.length - 1];
    const locked = s.locked[row.key];
    const count = crossCount(sheet, row.key);

    const cells = row.numbers.map((n, i) => {
      const cell = COLOR[row.colors[i] ?? row.key];
      const crossed = marks.includes(i);
      const skipped = !crossed && last !== undefined && i < last;
      const needsMore = i === LAST_INDEX && !crossed && marks.length < MIN_TO_LOCK;
      const classes = ['qx-cell'];
      if (crossed) classes.push('crossed');
      else if (skipped || locked) classes.push('skipped');
      else if (needsMore) classes.push('needs-more');
      return h(
        'button',
        {
          type: 'button',
          class: classes.join(' '),
          style: `--row:${cell.color};--row-light:${cell.light}`,
          'aria-label': `${info.name}e rij: ${n}${s.side === 'A' ? ` (${cell.name.toLowerCase()} vakje)` : ''}${crossed ? ', afgekruist' : ''}`,
          onclick: (e: Event) => {
            if (crossed) return toast('Vergist? Gebruik de knop ↶ om terug te gaan');
            const check = checkCross(sheet, row.key, i);
            if (!check.ok) {
              shake(e.currentTarget as HTMLElement);
              toast(check.reason);
              return;
            }
            apply(s, cross(sheet, row.key, i));
            if (check.locks) {
              confetti();
              toast(`🔒 Rij afgesloten! Zeg het hardop: de ${info.name.toLowerCase()}e steen gaat uit het spel.`, 4000);
            }
          },
        },
        h('span', { class: 'qx-num' }, n),
        needsMore ? h('small', null, `${MIN_TO_LOCK}×`) : null,
      );
    });

    const lockButton = h(
      'button',
      {
        type: 'button',
        class: `qx-lock${locked ? ` ${locked}` : ''}`,
        style: `--row:${info.color};--row-light:${info.light}`,
        title: locked === 'self' ? 'Door jou afgesloten' : 'Tik als een andere speler deze kleur afsloot',
        'aria-label': `Slot ${info.name.toLowerCase()}`,
        onclick: () => {
          if (locked === 'self') return toast('Jij sloot deze rij af. Vergist? Gebruik ↶');
          if (locked === 'other') return apply(s, { ...sheet, locked: { ...s.locked, [row.key]: null } });
          if (!confirm(`Heeft een andere speler ${info.name.toLowerCase()} afgesloten? Dan kun jij in deze rij niet meer kruisen.`)) return;
          apply(s, { ...sheet, locked: { ...s.locked, [row.key]: 'other' } });
        },
      },
      locked ? '🔒' : '🔓',
    );

    return h(
      'div',
      { class: `qx-row qm-row${locked ? ' is-locked' : ''}${s.side === 'A' ? ' mixed' : ''}`, style: `--row:${info.color};--row-light:${info.light}` },
      h('div', { class: 'qx-cells' }, cells, lockButton),
      h('div', { class: 'qx-row-score' }, h('small', null, `${count}×`), h('strong', null, result.rows[row.key])),
    );
  });

  const penaltyBoxes = Array.from({ length: MAX_PENALTIES }, (_, i) =>
    h(
      'button',
      {
        type: 'button',
        class: `qx-penalty${i < s.penalties ? ' used' : ''}`,
        'aria-label': `Misworp ${i + 1}`,
        onclick: () => apply(s, { ...sheet, penalties: i < s.penalties ? i : i + 1 }),
      },
      i < s.penalties ? '✕' : '',
    ),
  );

  const summary = h(
    'div',
    { class: 'qx-summary' },
    layout
      .map((row, i) => [
        i > 0 ? h('span', { class: 'qx-op' }, '+') : null,
        h('span', { class: 'qx-sum-box', style: `--row:${COLOR[row.key].color}` }, result.rows[row.key]),
      ])
      .flat(),
    h('span', { class: 'qx-op' }, '−'),
    h('span', { class: 'qx-sum-box penalty' }, -result.penalties),
    h('span', { class: 'qx-op' }, '='),
    h('span', { class: 'qx-sum-box total' }, fmt(result.total)),
  );

  return h(
    'div',
    { class: 'qx drawer-scope' },
    h(
      'div',
      { class: 'topbar' },
      h('a', { class: 'btn btn-ghost', href: '../../' }, '‹'),
      h('h1', null, 'Qwixx Mixx ', h('span', { class: 'muted' }, `· ${s.side === 'A' ? 'kleuren' : 'getallen'}${s.player ? ` · ${s.player}` : ''}`)),
      rulesButton(RULES),
    ),
    over ? h('div', { class: 'goal-banner', role: 'status' }, h('strong', null, '🏁 '), over, ' Tel af en rond je blad af.') : null,
    s.side === 'A' ? h('p', { class: 'qx-tip muted qm-hint' }, 'Wit + kleur mag alleen in een vakje van die kleur; de witte som mag overal.') : null,
    h('div', { class: 'card qx-sheet' }, rows),
    h(
      'div',
      { class: 'card qx-bottom' },
      h(
        'div',
        { class: 'qx-penalties' },
        h('span', { class: 'qx-label' }, 'Misworpen', h('small', null, `−${PENALTY_POINTS} per stuk`)),
        h('div', { class: 'qx-penalty-boxes' }, penaltyBoxes),
      ),
      summary,
    ),
    h(
      'div',
      { class: 'actions row stretch' },
      h('button', {
        class: 'btn-undo',
        disabled: s.undo.length === 0,
        'aria-label': 'Ongedaan maken',
        title: 'Ongedaan maken',
        innerHTML:
          '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
        onclick: () => {
          const prev = s.undo[s.undo.length - 1];
          if (!prev) return;
          state = { ...s, ...prev, undo: s.undo.slice(0, -1) };
          store.save(state);
          render();
        },
      }),
      h('button', { class: 'btn-ghost btn-danger btn-clear', onclick: () => clearGame() }, 'Wissen'),
      h('button', { class: 'btn-primary', onclick: () => finishGame(s) }, 'Afronden'),
    ),
  );
}

/* ------------------------------------------------------------------ */
/* Afronden                                                            */
/* ------------------------------------------------------------------ */

async function finishGame(s: MixState): Promise<void> {
  const total = score(sheetOf(s)).total;
  const won = await askFinish(`Blad afronden met ${fmt(total)} punten en opslaan bij "Gespeeld"?`);
  if (won === null) return;
  const name = s.player || 'Ik';
  addHistory({ gameId: GAME_ID, title: `Qwixx Mixx ${s.side}`, players: [{ name, score: total }], winners: won ? [name] : [], won });
  store.clear();
  state = null;
  render();
  if (won) confetti();
  toast(`${fmt(total)} punten opgeslagen${won ? ' · gewonnen 🏆' : ''}`);
}

function clearGame(): void {
  if (!confirm('Blad wissen zonder op te slaan?')) return;
  store.clear();
  state = null;
  render();
}

render();
