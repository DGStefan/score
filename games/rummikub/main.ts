import { confetti } from '@shared/confetti';
import { h, mount, toast } from '@shared/dom';
import { addHistory, determineWinners } from '@shared/history';
import { initPage } from '@shared/page';
import { getRecentPlayers, rememberPlayers } from '@shared/players';
import { rulesButton, type Rules } from '@shared/rules';
import { sessionStore } from '@shared/session';
import { readJSON, writeJSON } from '@shared/storage';
import './rummikub.css';

/**
 * Rummikub-scoreblad: per ronde kies je wie uitging en vul je bij de anderen
 * de waarde van hun overgebleven stenen in. Zij krijgen dat als minpunten,
 * de winnaar krijgt het totaal erbij. Maximaal 10 rondes.
 */

const GAME_ID = 'rummikub';
const VERSION = 1;
const MAX_ROUNDS = 10;
const MAX_PLAYERS = 6;
const JOKER = 30;

interface Round {
  winner: number;
  /** Waarde van de overgebleven stenen per speler (winnaar: 0). */
  left: number[];
}

interface RkState {
  version: typeof VERSION;
  players: string[];
  rounds: Round[];
}

const RULES: Rules = {
  title: 'Rummikub',
  intro: 'Wie als eerste al zijn stenen kwijt is, wint de ronde. Na maximaal 10 rondes wint wie de meeste punten heeft.',
  sections: [
    {
      heading: 'Punten per ronde',
      list: [
        'Iedereen telt de stenen die hij nog heeft: de waarde van elke steen telt, een joker telt 30.',
        'Dat getal gaat er bij die speler af (minpunten).',
        'De winnaar krijgt alle minpunten van de anderen erbij.',
        'Is de pot leeg en gaat niemand uit? Dan is degene met de laagste waarde de winnaar; die krijgt het verschil met elke andere speler.',
      ],
    },
    {
      heading: 'In deze app',
      list: [
        'Tik wie uitging, vul bij de anderen de waarde van hun stenen in en tik "Ronde opslaan". De app rekent de punten uit.',
        'Tik een ronde in de tabel aan om hem aan te passen.',
      ],
    },
  ],
};

const store = sessionStore<RkState>(GAME_ID, VERSION);
const PLAYERS_KEY = `spel:${GAME_ID}:spelers`;

initPage({ root: '../../', keepAwake: true });

const app = mount('#app');
let state: RkState | null = store.load();
/** Ronde die wordt ingevuld of aangepast (niet opgeslagen tot "opslaan"). */
let editing: number | null = null;
let draftWinner: number | null = null;
let draftLeft: string[] = [];

function render(): void {
  app.classList.toggle('rk-wide', Boolean(state));
  app.replaceChildren(state ? playView(state) : setupView());
}

function save(next: RkState): void {
  state = next;
  store.save(next);
  render();
}

function fmt(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0';
}

/** Punten van één ronde: verliezers −waarde, winnaar +som (of het verschil bij een lege pot). */
function roundPoints(r: Round): number[] {
  const wl = r.left[r.winner] ?? 0;
  return r.left.map((v, i) => (i === r.winner ? r.left.reduce((sum, x, j) => (j === r.winner ? sum : sum + (x - wl)), 0) : -(v - wl)));
}

function totals(s: RkState): number[] {
  return s.players.map((_, p) => s.rounds.reduce((sum, r) => sum + (roundPoints(r)[p] ?? 0), 0));
}

/* ------------------------------------------------------------------ */
/* Start                                                               */
/* ------------------------------------------------------------------ */

function setupView(): HTMLElement {
  const players = readJSON<string[]>(PLAYERS_KEY, ['', '']).slice(0, MAX_PLAYERS);
  const list = h('div');
  const recent = h('div', { class: 'chips' });

  const paint = (focus?: number): void => {
    list.replaceChildren(
      ...players.map((name, i) =>
        h(
          'div',
          { class: 'player-setup' },
          h('input', {
            type: 'text',
            value: name,
            placeholder: `Speler ${i + 1}`,
            autocomplete: 'off',
            oninput: (e: Event) => {
              players[i] = (e.target as HTMLInputElement).value;
            },
          }),
          h(
            'button',
            {
              type: 'button',
              class: 'btn-ghost',
              'aria-label': 'Speler verwijderen',
              disabled: players.length <= 2,
              onclick: () => {
                players.splice(i, 1);
                paint();
              },
            },
            '✕',
          ),
        ),
      ),
    );
    if (focus !== undefined) list.querySelectorAll('input')[focus]?.focus();
    const used = new Set(players.map((n) => n.trim().toLowerCase()));
    recent.replaceChildren(
      ...getRecentPlayers()
        .filter((n) => !used.has(n.toLowerCase()))
        .map((n) =>
          h(
            'button',
            {
              type: 'button',
              class: 'chip',
              onclick: () => {
                const empty = players.findIndex((x) => x.trim() === '');
                if (empty >= 0) players[empty] = n;
                else if (players.length < MAX_PLAYERS) players.push(n);
                paint();
              },
            },
            `+ ${n}`,
          ),
        ),
    );
  };
  paint();

  const start = (e: Event): void => {
    e.preventDefault();
    const names = players.map((n, i) => n.trim() || `Speler ${i + 1}`);
    if (names.length < 2) return toast('Minstens 2 spelers');
    writeJSON(PLAYERS_KEY, names);
    rememberPlayers(names.filter((n) => !/^Speler \d+$/.test(n)));
    editing = null;
    draftWinner = null;
    draftLeft = [];
    save({ version: VERSION, players: names, rounds: [] });
  };

  return h(
    'form',
    { onsubmit: start },
    h('div', { class: 'topbar' }, h('a', { class: 'btn btn-ghost', href: '../../' }, '‹ Spellen'), h('h1', null, 'Rummikub'), rulesButton(RULES)),
    h(
      'div',
      { class: 'card' },
      h(
        'div',
        { class: 'field' },
        h('span', null, 'Spelers'),
        list,
        h(
          'button',
          {
            type: 'button',
            class: 'btn-add',
            onclick: () => {
              if (players.length >= MAX_PLAYERS) return toast(`Maximaal ${MAX_PLAYERS} spelers`);
              players.push('');
              paint(players.length - 1);
            },
          },
          '+ Speler toevoegen',
        ),
        recent,
      ),
    ),
    h('div', { class: 'actions row stretch' }, h('button', { type: 'submit', class: 'btn-primary btn-big' }, 'Start')),
  );
}

/* ------------------------------------------------------------------ */
/* Scoreblad                                                           */
/* ------------------------------------------------------------------ */

function startEdit(s: RkState, r: number | null): void {
  editing = r;
  const round = r === null ? null : s.rounds[r];
  draftWinner = round ? round.winner : null;
  draftLeft = s.players.map((_, p) => (round && p !== round.winner ? String(round.left[p] ?? '') : ''));
  render();
}

function playView(s: RkState): HTMLElement {
  const tot = totals(s);
  const best = Math.max(...tot);
  const done = s.rounds.length >= MAX_ROUNDS;
  if (draftLeft.length !== s.players.length) draftLeft = s.players.map(() => '');

  /* --- Tabel --- */
  const head = h(
    'tr',
    null,
    h('th', { class: 'rk-corner' }, 'Ronde'),
    s.players.map((name, p) => h('th', { class: `rk-name${s.rounds.length && tot[p] === best ? ' lead' : ''}` }, name)),
  );
  const rows = Array.from({ length: MAX_ROUNDS }, (_, r) => {
    const round = s.rounds[r];
    const pts = round ? roundPoints(round) : null;
    return h(
      'tr',
      {
        class: `rk-row${round ? ' filled' : ''}${editing === r ? ' editing' : ''}${!round && r === s.rounds.length ? ' next' : ''}`,
        onclick: () => round && startEdit(s, r),
      },
      h('th', null, String(r + 1)),
      s.players.map((_, p) =>
        h(
          'td',
          { class: !pts ? '' : round && p === round.winner ? 'win' : (pts[p] ?? 0) < 0 ? 'neg' : '' },
          pts ? (round && p === round.winner ? h('span', null, '★ ', fmt(pts[p] ?? 0)) : fmt(pts[p] ?? 0)) : '',
        ),
      ),
    );
  });
  const foot = h(
    'tr',
    { class: 'rk-total' },
    h('th', null, 'Totaal'),
    tot.map((t) => h('td', { class: s.rounds.length && t === best ? 'lead' : '' }, fmt(t))),
  );
  const table = h(
    'div',
    { class: 'card rk-sheet' },
    h('div', { class: 'rk-scroll' }, h('table', { class: 'rk-table' }, h('thead', null, head), h('tbody', null, rows), h('tfoot', null, foot))),
  );

  /* --- Invoer --- */
  const roundNr = editing === null ? s.rounds.length + 1 : editing + 1;
  const showEntry = editing !== null || !done;
  const preview = (): Round | null => {
    if (draftWinner === null) return null;
    return { winner: draftWinner, left: s.players.map((_, p) => (p === draftWinner ? 0 : Math.max(0, Number(draftLeft[p]) || 0))) };
  };
  const pv = preview();
  const pvPts = pv ? roundPoints(pv) : null;

  const entry = showEntry
    ? h(
        'div',
        { class: 'card rk-entry' },
        h('h2', null, editing === null ? `Ronde ${roundNr}` : `Ronde ${roundNr} aanpassen`),
        h('p', { class: 'muted rk-hint' }, draftWinner === null ? 'Wie ging er uit?' : `Vul bij de anderen de waarde van hun overgebleven stenen in (joker = ${JOKER}).`),
        h(
          'div',
          { class: 'rk-players' },
          s.players.map((name, p) => {
            const isWinner = draftWinner === p;
            const input = h('input', {
              type: 'number',
              inputMode: 'numeric',
              min: '0',
              placeholder: 'stenen',
              value: draftLeft[p] ?? '',
              disabled: isWinner || draftWinner === null,
              'aria-label': `Stenen van ${name}`,
              oninput: (e: Event) => {
                draftLeft[p] = (e.target as HTMLInputElement).value;
                const pts = preview() ? roundPoints(preview() as Round) : null;
                app.querySelectorAll<HTMLElement>('.rk-pv').forEach((el, k) => {
                  el.textContent = pts ? fmt(pts[k] ?? 0) : '';
                });
              },
            });
            return h(
              'div',
              { class: `rk-player${isWinner ? ' winner' : ''}` },
              h(
                'button',
                {
                  type: 'button',
                  class: 'rk-pick',
                  'aria-pressed': String(isWinner),
                  onclick: () => {
                    draftWinner = isWinner ? null : p;
                    draftLeft[p] = '';
                    render();
                    if (draftWinner !== null) app.querySelector<HTMLInputElement>('.rk-player:not(.winner) input')?.focus();
                  },
                },
                isWinner ? '★ ' : '',
                name,
              ),
              isWinner ? h('span', { class: 'rk-out' }, 'uit!') : input,
              h('span', { class: 'rk-pv' }, pvPts ? fmt(pvPts[p] ?? 0) : ''),
            );
          }),
        ),
        h(
          'div',
          { class: 'row stretch' },
          editing !== null
            ? h(
                'button',
                {
                  type: 'button',
                  class: 'btn-ghost',
                  onclick: () => {
                    editing = null;
                    startEdit(s, null);
                  },
                },
                'Annuleren',
              )
            : null,
          h(
            'button',
            {
              type: 'button',
              class: 'btn-primary',
              disabled: draftWinner === null,
              onclick: () => {
                const round = preview();
                if (!round) return;
                const rounds = [...s.rounds];
                if (editing === null) rounds.push(round);
                else rounds[editing] = round;
                const wasNew = editing === null;
                const savedNr = roundNr;
                editing = null;
                draftWinner = null;
                draftLeft = s.players.map(() => '');
                save({ ...s, rounds });
                if (wasNew && rounds.length >= MAX_ROUNDS) {
                  confetti();
                  toast('10 rondes gespeeld! Tik "Afronden" om op te slaan.', 4000);
                } else toast(`Ronde ${savedNr} opgeslagen`);
              },
            },
            editing === null ? 'Ronde opslaan' : 'Wijziging opslaan',
          ),
        ),
      )
    : h('div', { class: 'card rk-done' }, h('b', null, '🏁 Alle 10 rondes zijn gespeeld.'), h('span', { class: 'muted' }, ' Tik "Afronden" om de uitslag op te slaan.'));

  return h(
    'div',
    null,
    h(
      'div',
      { class: 'topbar' },
      h('a', { class: 'btn btn-ghost', href: '../../' }, '‹'),
      h('h1', null, 'Rummikub'),
      h('span', { class: 'target-pill' }, `${s.rounds.length}/${MAX_ROUNDS}`),
      rulesButton(RULES),
    ),
    h('div', { class: 'rk' }, table, entry),
    h(
      'div',
      { class: 'actions row stretch' },
      h('button', {
        class: 'btn-undo',
        disabled: s.rounds.length === 0,
        'aria-label': 'Laatste ronde weghalen',
        title: 'Laatste ronde weghalen',
        innerHTML:
          '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
        onclick: () => {
          if (!confirm(`Ronde ${s.rounds.length} weghalen?`)) return;
          editing = null;
          save({ ...s, rounds: s.rounds.slice(0, -1) });
        },
      }),
      h('button', { class: 'btn-ghost btn-danger btn-clear', onclick: () => clearGame() }, 'Wissen'),
      h('button', { class: 'btn-primary', disabled: s.rounds.length === 0, onclick: () => finishGame(s) }, 'Afronden'),
    ),
  );
}

/* ------------------------------------------------------------------ */
/* Afronden                                                            */
/* ------------------------------------------------------------------ */

function finishGame(s: RkState): void {
  const tot = totals(s);
  const players = s.players.map((name, p) => ({ name, score: tot[p] ?? 0 }));
  const winners = determineWinners(players, 'hoogste');
  if (!confirm(`Afronden na ${s.rounds.length} rondes? Winnaar: ${winners.join(' & ')}.`)) return;
  addHistory({ gameId: GAME_ID, title: 'Rummikub', players, winners });
  store.clear();
  state = null;
  render();
  confetti();
  toast(`🏆 ${winners.join(' & ')} wint!`, 3500);
}

function clearGame(): void {
  if (!confirm('Scoreblad wissen zonder op te slaan?')) return;
  store.clear();
  state = null;
  render();
}

render();
