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
  ROWS,
  checkCross,
  cross,
  crossCount,
  emptySheet,
  gameOver,
  type RowKey,
} from '../qwixx/scoring';
import {
  A_BONUS,
  BAR,
  B_AT,
  B_INFO,
  B_ORDER,
  bonusScore,
  emptyBonus,
  resolve,
  twoCrosses,
  type BKind,
  type BonusSheet,
  type Variant,
} from './model';
import './qwixx-bonus.css';

/**
 * Qwixx Bonus (variant A en B): je eigen blad op je eigen scherm.
 * De app voert bonuskruisjes en kettingreacties zelf uit.
 */

const GAME_ID = 'qwixx-bonus';
const VERSION = 1;
const MAX_UNDO = 100;

interface QbState extends BonusSheet {
  version: typeof VERSION;
  player: string;
  undo: BonusSheet[];
}

const store = sessionStore<QbState>(GAME_ID, VERSION);
const LAST_KEY = `spel:${GAME_ID}:speler`;
const VARIANT_KEY = `spel:${GAME_ID}:variant`;

const COLOR: Record<RowKey, string> = Object.fromEntries(ROWS.map((r) => [r.key, r.color])) as Record<RowKey, string>;
const NAME: Record<RowKey, string> = Object.fromEntries(ROWS.map((r) => [r.key, r.name])) as Record<RowKey, string>;

const RULES: Rules = {
  title: 'Qwixx Bonus',
  intro: 'De gewone Qwixx-regels gelden. Daarbovenop zitten er bonusvakjes in de rijen.',
  sections: [
    {
      heading: 'Variant A: bonusbalk',
      list: [
        'In de vier rijen staan 12 omrande bonusvakjes.',
        'Kruis je zo\'n vakje aan, dan streep je het volgende vakje op de bonusbalk af (van links naar rechts) en zet je meteen een kruisje in die kleur, op het eerstvolgende mogelijke vakje. Dat is verplicht.',
        'Raak je zo weer een bonusvakje, dan gaat het door (kettingreactie).',
        'Is een kleur afgesloten, dan vervallen de vakjes van die kleur op de bonusbalk.',
        'Een bonuskruisje mag een rij afsluiten (met minstens 5 kruisjes) en kan zo het spel beëindigen.',
      ],
    },
    {
      heading: 'Variant B: vijf bonussen',
      list: [
        'Er zijn 5 soorten bonusvakjes, elk twee keer. Heb je beide, dan krijg je de bonus:',
        '⭕ Cirkel: 2 kruisjes in je rij met de minste kruisjes (bij gelijkstand kies je).',
        '◆ Ruit: een kruisje in elke rij.',
        '■ Vierkant: de punten van je rij met de minste kruisjes tellen dubbel.',
        '⯃ Achthoek: 13 punten extra.',
        '✷ Ster: je misworpen kosten geen punten (de 4e misworp beëindigt het spel nog wel).',
        'Bonuskruisjes die niet kunnen, vervallen.',
      ],
    },
    {
      heading: 'In deze app',
      list: [
        'Tik een vakje aan om te kruisen. Bonuskruisjes en kettingreacties voert de app zelf uit; je ziet in een melding wat er gebeurde.',
        'Vergist? De ↶-knop zet de hele zet (inclusief bonussen) terug.',
      ],
    },
  ],
};

initPage({ root: '../../', keepAwake: true });
enableActionDrawer();

const app = mount('#app');
let state: QbState | null = store.load();

function sheetOf(s: QbState): BonusSheet {
  const { version: _v, player: _p, undo: _u, ...sheet } = s;
  return sheet;
}

function render(): void {
  app.classList.toggle('qx-wide', Boolean(state));
  app.replaceChildren(state ? playView(state) : setupView());
}

/** Zet opslaan, daarna alle bonussen afhandelen. */
function apply(s: QbState, next: BonusSheet, extra: string[] = []): void {
  const before = sheetOf(s);
  const { sheet, msgs } = resolve(next);
  state = { ...s, ...sheet, undo: [...s.undo, before].slice(-MAX_UNDO) };
  store.save(state);
  render();
  const lockedNow = ROWS.filter((r) => sheet.locked[r.key] === 'self' && !before.locked[r.key]);
  const all = [...extra, ...msgs, ...lockedNow.map((r) => `🔒 ${r.name} afgesloten! Zeg het hardop.`)];
  if (msgs.length || lockedNow.length) confetti({ count: 50 });
  if (all.length) toast(all.join(' · '), 4000);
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
  let variant = readJSON<Variant>(VARIANT_KEY, 'A');
  const nameInput = h('input', {
    type: 'text',
    value: player,
    placeholder: 'Je naam (optioneel)',
    autocomplete: 'off',
    oninput: (e: Event) => {
      player = (e.target as HTMLInputElement).value;
    },
  });
  const variantRow = h('div', { class: 'segmented' });
  const help = h('small', { class: 'muted' });
  const paint = (): void => {
    variantRow.replaceChildren(
      ...(['A', 'B'] as Variant[]).map((v) =>
        h(
          'label',
          null,
          h('input', {
            type: 'radio',
            name: 'variant',
            checked: variant === v,
            onchange: () => {
              variant = v;
              paint();
            },
          }),
          `Variant ${v}`,
        ),
      ),
    );
    help.textContent =
      variant === 'A' ? 'Bonusbalk: omrande vakjes geven een extra kruisje, met kettingreacties.' : 'Vijf bonussen (elk 2 vakjes): extra kruisjes, ×2, +13 of misworpen gratis.';
  };
  paint();

  const start = (e: Event): void => {
    e.preventDefault();
    const name = player.trim();
    writeJSON(LAST_KEY, name);
    writeJSON(VARIANT_KEY, variant);
    if (name) rememberPlayers([name]);
    state = { version: VERSION, player: name, ...emptySheet(), ...emptyBonus(variant), undo: [] };
    store.save(state);
    render();
  };

  return h(
    'form',
    { onsubmit: start },
    h('div', { class: 'topbar' }, h('a', { class: 'btn btn-ghost', href: '../../' }, '‹ Spellen'), h('h1', null, 'Qwixx Bonus'), rulesButton(RULES)),
    h(
      'div',
      { class: 'card' },
      h('label', { class: 'field' }, h('span', null, 'Wie ben je?'), nameInput, h('div', { class: 'chips' }, getRecentPlayers().map((n) => h('button', { type: 'button', class: 'chip', onclick: () => ((player = n), (nameInput.value = n)) }, n)))),
      h('div', { class: 'field' }, h('span', null, 'Welke kant van het blad?'), variantRow, help),
    ),
    h('div', { class: 'actions row stretch' }, h('button', { type: 'submit', class: 'btn-primary btn-big' }, 'Start')),
  );
}

/* ------------------------------------------------------------------ */
/* Blad                                                                */
/* ------------------------------------------------------------------ */

const SHAPE: Record<BKind, string> = { circle: 'circle', diamond: 'diamond', square: 'square', octagon: 'octagon', star: 'star' };

function playView(s: QbState): HTMLElement {
  const sheet = sheetOf(s);
  const result = bonusScore(sheet);
  const over = gameOver(sheet);

  const rows = ROWS.map((row) => {
    const marks = s.marks[row.key];
    const last = marks[marks.length - 1];
    const locked = s.locked[row.key];
    const count = crossCount(sheet, row.key);
    const cells = row.numbers.map((n, i) => {
      const crossed = marks.includes(i);
      const skipped = !crossed && last !== undefined && i < last;
      const needsMore = i === LAST_INDEX && !crossed && marks.length < MIN_TO_LOCK;
      const k = `${row.key}:${i}`;
      const bKind = s.variant === 'B' ? B_AT.get(k) : undefined;
      const classes = ['qx-cell'];
      if (crossed) classes.push('crossed');
      else if (skipped || locked) classes.push('skipped');
      else if (needsMore) classes.push('needs-more');
      if (s.variant === 'A' && A_BONUS.has(k)) classes.push('qb-a');
      if (bKind) classes.push('qb-b', `qb-${SHAPE[bKind]}`);
      return h(
        'button',
        {
          type: 'button',
          class: classes.join(' '),
          'aria-label': `${row.name} ${n}${crossed ? ' (afgekruist)' : ''}${A_BONUS.has(k) && s.variant === 'A' ? ' bonus' : ''}${bKind ? ` bonus ${B_INFO[bKind].name}` : ''}`,
          onclick: (e: Event) => {
            if (s.pending) return toast('Kies eerst de rij voor je 2 bonuskruisjes');
            if (crossed) return toast('Vergist? Gebruik de knop ↶ om terug te gaan');
            const check = checkCross(sheet, row.key, i);
            if (!check.ok) {
              shake(e.currentTarget as HTMLElement);
              toast(check.reason);
              return;
            }
            apply(s, { ...sheet, ...cross(sheet, row.key, i) });
          },
        },
        bKind ? h('span', { class: 'qb-shape', 'aria-hidden': 'true' }) : null,
        h('span', { class: 'qx-num' }, n),
        needsMore ? h('small', null, `${MIN_TO_LOCK}×`) : null,
      );
    });

    const lockButton = h(
      'button',
      {
        type: 'button',
        class: `qx-lock${locked ? ` ${locked}` : ''}`,
        title: locked === 'self' ? 'Door jou afgesloten' : 'Tik als een andere speler deze rij afsloot',
        'aria-label': `${row.name} slot`,
        onclick: () => {
          if (locked === 'self') return toast('Jij sloot deze rij af. Vergist? Gebruik ↶');
          if (locked === 'other') return apply(s, { ...sheet, locked: { ...s.locked, [row.key]: null } });
          if (!confirm(`Heeft een andere speler ${row.name.toLowerCase()} afgesloten? Dan kun jij hier niet meer kruisen.`)) return;
          apply(s, { ...sheet, locked: { ...s.locked, [row.key]: 'other' } });
        },
      },
      locked ? '🔒' : '🔓',
    );

    const doubled = result.doubled === row.key;
    return h(
      'div',
      { class: `qx-row${locked ? ' is-locked' : ''}`, style: `--row:${row.color};--row-light:${row.light}` },
      h('div', { class: 'qx-cells' }, cells, lockButton),
      h(
        'div',
        { class: 'qx-row-score' },
        h('small', null, `${count}×`),
        h('strong', null, doubled ? result.rows[row.key] * 2 : result.rows[row.key]),
        doubled ? h('em', { class: 'qb-x2' }, '×2') : null,
      ),
    );
  });

  /* --- Variant A: bonusbalk / variant B: bonusoverzicht --- */
  const bonusPanel =
    s.variant === 'A'
      ? h(
          'div',
          { class: 'card qb-bar', 'aria-label': 'Bonusbalk' },
          BAR.map((color, i) =>
            [
              i > 0 ? h('span', { class: 'qb-arrow', 'aria-hidden': 'true' }, '›') : null,
              h(
                'span',
                {
                  class: `qb-slot${s.bar[i] === 'used' ? ' used' : ''}${s.bar[i] === 'skip' ? ' skip' : ''}${s.bar.findIndex((b) => b === null) === i ? ' next' : ''}`,
                  style: `--c:${COLOR[color]}`,
                  title: `${NAME[color]}${s.bar[i] === 'skip' ? ' (vervallen)' : s.bar[i] === 'used' ? ' (gebruikt)' : ''}`,
                },
                h('i'),
              ),
            ].filter(Boolean),
          ).flat(),
        )
      : h(
          'div',
          { class: 'card qb-legend' },
          B_ORDER.map((k) =>
            h(
              'div',
              { class: `qb-leg${s.got.includes(k) ? ' got' : ''}` },
              h('span', { class: `qb-leg-shape qb-${SHAPE[k]}` }, h('span', { class: 'qb-shape' })),
              h('span', null, h('b', null, B_INFO[k].name), h('small', null, B_INFO[k].help)),
            ),
          ),
        );

  const pendingBanner = s.pending
    ? h(
        'div',
        { class: 'goal-banner qb-pending', role: 'status' },
        h('strong', null, '⭕ 2 bonuskruisjes: '),
        'kies een rij (gelijke stand)',
        h(
          'div',
          { class: 'row' },
          s.pending.map((r) =>
            h(
              'button',
              {
                type: 'button',
                style: `background:${COLOR[r]};border-color:${COLOR[r]};color:#fff`,
                onclick: () => {
                  const msgs: string[] = [];
                  const next = twoCrosses({ ...sheet, pending: null }, r, msgs);
                  apply(s, next, msgs);
                },
              },
              NAME[r],
            ),
          ),
        ),
      )
    : null;

  const freePen = s.variant === 'B' && s.got.includes('star');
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
    ROWS.map((row, i) => [
      i > 0 ? h('span', { class: 'qx-op' }, '+') : null,
      h('span', { class: 'qx-sum-box', style: `--row:${row.color}` }, result.doubled === row.key ? `${result.rows[row.key] * 2}` : result.rows[row.key]),
    ]).flat(),
    s.variant === 'B' ? [h('span', { class: 'qx-op' }, '+'), h('span', { class: 'qx-sum-box qb-oct' }, result.extra)] : null,
    h('span', { class: 'qx-op' }, '−'),
    h('span', { class: 'qx-sum-box penalty' }, -result.penalties),
    h('span', { class: 'qx-op' }, '='),
    h('span', { class: 'qx-sum-box total' }, fmt(result.total)),
  );

  return h(
    'div',
    { class: `qx drawer-scope qb-${s.variant.toLowerCase()}` },
    h(
      'div',
      { class: 'topbar' },
      h('a', { class: 'btn btn-ghost', href: '../../' }, '‹'),
      h('h1', null, 'Qwixx Bonus ', h('span', { class: 'muted' }, `· ${s.variant}${s.player ? ` · ${s.player}` : ''}`)),
      rulesButton(RULES),
    ),
    pendingBanner,
    over ? h('div', { class: 'goal-banner', role: 'status' }, h('strong', null, '🏁 '), over, ' Tel af en rond je blad af.') : null,
    h('div', { class: 'card qx-sheet' }, rows),
    bonusPanel,
    h(
      'div',
      { class: 'card qx-bottom' },
      h(
        'div',
        { class: 'qx-penalties' },
        h('span', { class: 'qx-label' }, 'Misworpen', h('small', null, freePen ? 'kosten niets (✷)' : `−${PENALTY_POINTS} per stuk`)),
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

async function finishGame(s: QbState): Promise<void> {
  const total = bonusScore(sheetOf(s)).total;
  const won = await askFinish(`Blad afronden met ${fmt(total)} punten en opslaan bij "Gespeeld"?`);
  if (won === null) return;
  const name = s.player || 'Ik';
  addHistory({ gameId: GAME_ID, title: `Qwixx Bonus ${s.variant}`, players: [{ name, score: total }], winners: won ? [name] : [], won });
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
