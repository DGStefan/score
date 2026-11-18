import { h } from './dom';

/**
 * Afronden van een solospel-blad: vraagt of je het potje hebt gewonnen.
 * Geeft true (gewonnen), false (niet gewonnen) of null (annuleren) terug.
 */
export function askFinish(message: string): Promise<boolean | null> {
  return new Promise((resolve) => {
    let answer: boolean | null = null;
    const pick = (value: boolean | null) => () => {
      answer = value;
      dialog.close();
    };
    const dialog = h(
      'dialog',
      { class: 'rules-dialog finish-dialog', 'aria-label': 'Blad afronden' },
      h(
        'div',
        { class: 'rules-head' },
        h('h2', null, 'Blad afronden'),
        h('button', { type: 'button', class: 'btn-ghost', 'aria-label': 'Annuleren', onclick: pick(null) }, '✕'),
      ),
      h(
        'div',
        { class: 'rules-body' },
        h('p', null, message),
        h('p', { class: 'finish-q' }, 'Heb je gewonnen?'),
        h(
          'div',
          { class: 'finish-choices' },
          h('button', { type: 'button', class: 'btn-primary finish-won', onclick: pick(true) }, h('span', { class: 'finish-cup' }, '🏆'), 'Gewonnen'),
          h('button', { type: 'button', class: 'btn', onclick: pick(false) }, 'Niet gewonnen'),
        ),
        h('button', { type: 'button', class: 'btn-ghost finish-cancel', onclick: pick(null) }, 'Annuleren'),
      ),
    );
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) pick(null)();
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(answer);
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}
