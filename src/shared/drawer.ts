/**
 * Knoppenbalk onderin (↶ / Wissen / Afronden) als lade: in liggende stand weggeklapt,
 * zodat het blad de hele hoogte krijgt. Tik op het handvat of veeg vanaf de onderrand
 * omhoog om hem te tonen; veeg omlaag of tik ernaast om hem weer weg te klappen.
 */
let installed = false;

export function enableActionDrawer(): void {
  if (installed) return;
  installed = true;
  const body = document.body;
  body.classList.add('actions-drawer');

  const handle = document.createElement('button');
  handle.type = 'button';
  handle.className = 'drawer-handle';
  handle.setAttribute('aria-label', 'Knoppen tonen');
  handle.innerHTML = '<span></span>';
  body.append(handle);

  const open = (): void => body.classList.add('drawer-open');
  const close = (): void => body.classList.remove('drawer-open');
  handle.addEventListener('click', () => (body.classList.contains('drawer-open') ? close() : open()));

  // Tik buiten de balk = alleen dichtklappen (geen kruisje zetten); tik op een knop in de balk = actie en daarna dicht
  document.addEventListener(
    'click',
    (e) => {
      if (!body.classList.contains('drawer-open')) return;
      const t = e.target as HTMLElement;
      if (t.closest('.drawer-handle') || t.closest('dialog')) return;
      if (t.closest('.actions')) {
        setTimeout(close, 150);
        return;
      }
      e.stopPropagation();
      e.preventDefault();
      close();
    },
    true,
  );

  // Vegen: omhoog vanaf de onderrand = open, omlaag = dicht
  let startY: number | null = null;
  window.addEventListener(
    'touchstart',
    (e) => {
      const y = e.touches[0]?.clientY ?? 0;
      startY = y > window.innerHeight - 60 || body.classList.contains('drawer-open') ? y : null;
    },
    { passive: true },
  );
  window.addEventListener(
    'touchend',
    (e) => {
      if (startY === null) return;
      const dy = (e.changedTouches[0]?.clientY ?? startY) - startY;
      if (dy < -30) open();
      else if (dy > 30) close();
      startY = null;
    },
    { passive: true },
  );
}
