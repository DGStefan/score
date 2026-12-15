/** Overzicht van alle spellen. De portal bouwt hier zijn menu uit op. */
export interface GameInfo {
  /** Gelijk aan de mapnaam in /games */
  id: string;
  name: string;
  description: string;
  icon: string;
  /** Soort spel; de portal groepeert hierop. */
  kind: GameKind;
  /** Accentkleur voor de tegel in de portal. */
  color: string;
  status: 'beschikbaar' | 'binnenkort';
}

export type GameKind = 'algemeen' | 'dobbel' | 'kaart';

export const KIND_LABELS: Record<GameKind, string> = {
  dobbel: 'Dobbelspellen',
  kaart: 'Kaartspellen',
  algemeen: 'Algemeen',
};

export const GAMES: readonly GameInfo[] = [
  {
    id: 'teller',
    name: 'Scoreblad',
    description: 'Vrij tellen of per ronde, met eigen titel, doelscore en turven.',
    icon: '✏️',
    kind: 'algemeen',
    color: '#8a7356',
    status: 'beschikbaar',
  },
  {
    id: 'fleet',
    name: 'Fleet',
    description: 'Vissersvloot op twee bladen: boten, vergunningen, haven en kade. Munten, sterren, vissen en punten worden voor je bijgehouden.',
    icon: '⛵',
    kind: 'dobbel',
    color: '#1f5d7a',
    status: 'beschikbaar',
  },
  {
    id: 'rolling-realms',
    name: 'Rolling Realms',
    description: '11 minispelletjes, 3 per ronde: elke worp gebruik je in twee rijken. De app controleert de regels en telt sterren en hulpbronnen.',
    icon: '🎲',
    kind: 'dobbel',
    color: '#5b3f8c',
    status: 'beschikbaar',
  },
  {
    id: 'rummikub',
    name: 'Rummikub',
    description: 'Scoreblok per ronde: kies wie uitging, vul de stenen van de anderen in. Maximaal 10 rondes.',
    icon: '🀄',
    kind: 'algemeen',
    color: '#d6453d',
    status: 'beschikbaar',
  },
  {
    id: 'sushi-go',
    name: 'Sushi Go!',
    description: 'Kaarten tellen per ronde; maki, pudding en sets worden uitgerekend.',
    icon: '🍣',
    kind: 'kaart',
    color: '#e2574c',
    status: 'beschikbaar',
  },
  {
    id: 'qwixx',
    name: 'Qwixx',
    description: 'Eigen blad per speler: kruisen, rijen afsluiten, punten rekenen. Met spelregels en dobbelstenen.',
    icon: '🎲',
    kind: 'dobbel',
    color: '#2f8fd6',
    status: 'beschikbaar',
  },
  {
    id: 'qwixx-bonus',
    name: 'Qwixx Bonus',
    description: 'Variant A (bonusbalk met kettingreacties) of B (vijf bonussen). De app voert de bonuskruisjes zelf uit.',
    icon: '🎲',
    kind: 'dobbel',
    color: '#2c6cc4',
    status: 'beschikbaar',
  },
  {
    id: 'qwixx-mixx',
    name: 'Qwixx Mixx',
    description: 'Kant A: kleuren door elkaar. Kant B: getallen door elkaar. Verder gewone Qwixx-regels.',
    icon: '🔀',
    kind: 'dobbel',
    color: '#e8b200',
    status: 'beschikbaar',
  },
  {
    id: 'keer-op-keer-2',
    name: 'Keer op Keer 2',
    description: 'Met speciale dobbelsteen, bommen, harten en rijen P–V. Alles wordt meegeteld.',
    icon: '💣',
    kind: 'dobbel',
    color: '#e0912b',
    status: 'beschikbaar',
  },
  {
    id: 'keer-op-keer-3',
    name: 'Keer op Keer 3',
    description: 'Paars blad met ruitjes, kruispunten en een pas-balk. Wie het eerst zijn 10 X-chips kwijt is, wint.',
    icon: '✖️',
    kind: 'dobbel',
    color: '#6a48b0',
    status: 'beschikbaar',
  },
  {
    id: 'ganz-schon-clever',
    name: 'Clever',
    description: 'Neon-blad per speler: bonussen, vossen en kettingreacties worden voor je bijgehouden.',
    icon: '🦊',
    kind: 'dobbel',
    color: '#7a4fd0',
    status: 'beschikbaar',
  },
  {
    id: 'trek-12',
    name: 'Trek 12',
    description: 'Vul je berg met getallen, trek lijnen en zones; de app controleert en telt.',
    icon: '🏔️',
    kind: 'dobbel',
    color: '#3fa58f',
    status: 'beschikbaar',
  },
  {
    id: 'three-sisters',
    name: 'Three Sisters',
    description: 'Mais, bonen, pompoenen, bijen en fruit. Goederen, compost, sterren en extra acties worden voor je bijgehouden.',
    icon: '🌽',
    kind: 'dobbel',
    color: '#5f9e3a',
    status: 'beschikbaar',
  },
  {
    id: 'keer-op-keer',
    name: 'Keer op Keer',
    description: 'Scoreblad voor op de tablet: zelf afkruisen, de score rekent mee.',
    icon: '🟩',
    kind: 'dobbel',
    color: '#4fa63a',
    status: 'beschikbaar',
  },
];

export function gameById(id: string): GameInfo | undefined {
  return GAMES.find((g) => g.id === id);
}
