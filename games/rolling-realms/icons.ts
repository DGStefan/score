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
