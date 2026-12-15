/**
 * Eigen SVG-iconen voor Rolling Realms (geen emoji): hulpbronnen, ster en dobbelsteenvlakken.
 */
import type { Gain, Res } from './model';

export type IconKind = Res | 'star' | 'star-outline';

const SVG: Record<IconKind, string> = {
  pumpkin:
    '<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 5.5c.3-2 1.6-3.6 3.6-4" fill="none" stroke="#5b7a2b" stroke-width="2" stroke-linecap="round"/>' +
    '<ellipse cx="7.4" cy="13.4" rx="6" ry="7.4" fill="#f08a2a" stroke="#a9520f" stroke-width="1.3"/>' +
    '<ellipse cx="16.6" cy="13.4" rx="6" ry="7.4" fill="#f08a2a" stroke="#a9520f" stroke-width="1.3"/>' +
    '<ellipse cx="12" cy="13.4" rx="4.8" ry="7.9" fill="#f7a548" stroke="#a9520f" stroke-width="1.3"/>' +
    '<path d="M10.2 9.5c-.4 1.6-.4 4.4.2 6.4" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.2" stroke-linecap="round"/></svg>',
  heart:
    '<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 20.5S2.5 14.6 2.5 7.9A4.9 4.9 0 0 1 12 5.5a4.9 4.9 0 0 1 9.5 2.4c0 6.7-9.5 12.6-9.5 12.6z" fill="#e8577a" stroke="#a52f50" stroke-width="1.3" stroke-linejoin="round"/>' +
    '<path d="M6.2 7.2a2.6 2.6 0 0 1 2.6-1.8" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.4" stroke-linecap="round"/></svg>',
  coin:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f3c33b" stroke="#a87908" stroke-width="1.4"/>' +
    '<circle cx="12" cy="12" r="6.6" fill="#f8d65f" stroke="#c99317" stroke-width="1.3"/>' +
    '<path d="M8.6 9.3a4 4 0 0 1 3-2" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.3" stroke-linecap="round"/></svg>',
  star:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3 6.4 7 .8-5.2 4.8 1.4 6.9L12 17.2l-6.2 3.5 1.4-6.9L2 9l7-.8z" fill="#f6c623" stroke="#b88a00" stroke-width="1.3" stroke-linejoin="round"/></svg>',
  'star-outline':
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3 6.4 7 .8-5.2 4.8 1.4 6.9L12 17.2l-6.2 3.5 1.4-6.9L2 9l7-.8z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
};

const NAMES: Record<IconKind, string> = { pumpkin: 'pompoen', heart: 'hartje', coin: 'munt', star: 'ster', 'star-outline': 'ster' };

export function icon(kind: IconKind, cls = ''): HTMLElement {
  const el = document.createElement('span');
  el.className = `rr-ic ${kind}${cls ? ` ${cls}` : ''}`;
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', NAMES[kind]);
  el.innerHTML = SVG[kind];
  return el;
}

/** Rijtje hulpbron-iconen, bv. 🎃🎃❤️. */
export function gainIcons(g: Gain): HTMLElement {
  const el = document.createElement('span');
  el.className = 'rr-gain';
  (['pumpkin', 'heart', 'coin'] as Res[]).forEach((k) => {
    for (let i = 0; i < (g[k] ?? 0); i++) el.append(icon(k));
  });
  return el;
}

/** Dobbelsteenvlak met ogen (1–6). */
const PIPS: Record<number, number[]> = { 1: [5], 2: [3, 7], 3: [3, 5, 7], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };

export function face(n: number, cls = ''): HTMLElement {
  const el = document.createElement('span');
  el.className = `rr-face${cls ? ` ${cls}` : ''}`;
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', String(n));
  for (const p of PIPS[n] ?? []) {
    const dot = document.createElement('i');
    dot.style.gridArea = `${Math.ceil(p / 3)} / ${((p - 1) % 3) + 1}`;
    el.append(dot);
  }
  return el;
}

/** Zelf geschreven getal (blauwe stift). */
export function ink(n: number): HTMLElement {
  const el = document.createElement('span');
  el.className = 'rr-ink';
  el.textContent = String(n);
  return el;
}

/** Losse SVG-tekening als element (kleur via CSS-variabelen, bv. var(--c)). */
export function art(markup: string, cls: string): HTMLElement {
  const el = document.createElement('span');
  el.className = cls;
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = markup;
  return el;
}

/** Huisje (Charterstone): dak in de kaartkleur, schoorsteen, muren. */
export const HOUSE_SVG =
  '<svg viewBox="0 0 40 44" preserveAspectRatio="none">' +
  '<rect x="27" y="5" width="5" height="10" rx="1" style="fill:color-mix(in srgb,var(--c) 55%,#3a2a1a)"/>' +
  '<path d="M6 19 20 6.5 34 19V41.5H6Z" fill="#fffaf0" stroke="#4a3f33" stroke-width="1.6" stroke-linejoin="round"/>' +
  '<path d="M2.5 21 20 4.5 37.5 21" fill="none" style="stroke:color-mix(in srgb,var(--c) 75%,#1c1810)" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>' +
  '<path d="M6 41.5h28" stroke="#4a3f33" stroke-width="1.6"/></svg>';

/** Krat (Charterstone): houten bak; het kaartje met het getal zit er los boven. */
export const CRATE_SVG =
  '<svg viewBox="0 0 40 18" preserveAspectRatio="none">' +
  '<path d="M2 2h36l-3 14.5H5Z" fill="#c08a52" stroke="#6e4520" stroke-width="1.4" stroke-linejoin="round"/>' +
  '<path d="M3 7h34M4 12h32" stroke="#8a5a2b" stroke-width="1.2"/>' +
  '<path d="M14 2.5v13.5M26 2.5v13.5" stroke="#e0b07a" stroke-width="1.4"/></svg>';

/** Druiventros (Viticulture): blad, steeltje en besjes; kleuren via CSS-variabelen. */
export const GRAPE_SVG =
  '<svg viewBox="0 0 40 46">' +
  '<path d="M20 9V4" stroke="#6b4a2a" stroke-width="2" stroke-linecap="round"/>' +
  '<path d="M21 6c3-4 9-4 12-1-3 3-8 4-12 1z" fill="#7fa04a" stroke="#4f6b2a" stroke-width="1"/>' +
  [
    [10, 15], [20, 14], [30, 15],
    [15, 23.5], [25, 23.5],
    [8.5, 23], [31.5, 23],
    [12, 32], [20, 32.5], [28, 32],
    [16, 40], [24, 40],
  ]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.6" class="berry"/>`)
    .join('') +
  '</svg>';

/** Wijnglas (Viticulture): kelk, steel en voet; de kelk vult zich met wijn als de order af is. */
export const GLASS_SVG =
  '<svg viewBox="0 0 40 54">' +
  '<path class="wine" d="M8.2 4.5H31.8C31.6 20.5 27 29.4 20 29.8 13 29.4 8.4 20.5 8.2 4.5Z"/>' +
  '<path d="M7 3H33C33 21 28 30.5 20 31 12 30.5 7 21 7 3Z" fill="none" stroke="#4a3f33" stroke-width="1.8" stroke-linejoin="round"/>' +
  '<path d="M20 31V47" stroke="#4a3f33" stroke-width="2"/>' +
  '<path d="M10 49.5Q20 45.5 30 49.5" fill="none" stroke="#4a3f33" stroke-width="2.2" stroke-linecap="round"/></svg>';

/** Zandloper (Pendulum): houten kap en voet, glazen bollen; zand verschijnt als hij vol is. */
export const HOURGLASS_SVG =
  '<svg viewBox="0 0 64 160" preserveAspectRatio="none">' +
  '<path class="glass" d="M8 12C8 52 22 66 22 80 22 94 8 108 8 148H56C56 108 42 94 42 80 42 66 56 52 56 12Z"/>' +
  '<path class="sand" d="M11 148C12 124 22 112 32 106 42 112 52 124 53 148Z"/>' +
  '<path d="M8 12C8 52 22 66 22 80 22 94 8 108 8 148M56 12C56 52 42 66 42 80 42 94 56 108 56 148" fill="none" stroke="#7a6748" stroke-width="2"/>' +
  '<rect class="cap" x="2" y="3" width="60" height="10" rx="3"/>' +
  '<rect class="cap" x="2" y="147" width="60" height="10" rx="3"/>' +
  '<path d="M5 13V147M59 13V147" stroke="#7a5a32" stroke-width="2.5" stroke-linecap="round"/></svg>';

/** Achthoek (Pendulum): gestippelde rand, zoals een vakje dat je nog kunt omcirkelen. */
export const OCT_SVG =
  '<svg viewBox="0 0 48 48"><path class="oct-shape" d="M15 2.5H33L45.5 15V33L33 45.5H15L2.5 33V15Z"/></svg>';
