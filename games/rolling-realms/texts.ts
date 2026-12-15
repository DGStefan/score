/**
 * Teksten op de rijkkaarten, per taal. Eigen bewoording (geen kopie van de kaarten).
 * **vet** wordt vetgedrukt; {star} {pumpkin} {heart} {coin} worden iconen.
 * Een taal toevoegen = een nieuw blok met dezelfde sleutels.
 */
import { icon, type IconKind } from './icons';
import type { RealmId } from './model';

export type Lang = 'nl';

export interface RealmText {
  name: string;
  rule: string;
  score: string;
}

export const TEXTS: Record<Lang, Record<RealmId, RealmText>> = {
  nl: {
    castles: {
      name: 'Between Two Castles',
      rule: '**Vul van onder naar boven.** Elk getal is lager dan het getal eronder. Een volle kolom geeft de beloning erboven.',
      score: '1 {star} per volle rij (elk kasteel heeft 3 rijen).',
    },
    cities: {
      name: 'Between Two Cities',
      rule: '**Vul een vakje.** Gelijke getallen mogen niet naast elkaar. Een volle rij of kolom geeft hulpbronnen.',
      score: '{star} = de laagste score van de andere 2 rijken, maar niet meer dan het aantal gevulde vakjes hier.',
    },
    charterstone: {
      name: 'Charterstone',
      rule: '**Bouw** het huis met jouw getal (beloning erbij) en schrijf de ándere steen op de krat — die steen blijft vrij. **Of** vink alle kratten met jouw getal aan.',
      score: '1 {star} per aangevinkte krat.',
    },
    euphoria: {
      name: 'Euphoria',
      rule: '**Vink jouw getal aan** in een van de vakken en krijg de beloning bij de som van dat vak. Dubbel gegooid? Dan mag het in **beide** vakken.',
      score: '1 {star} als de som daarna 4–10 is (max. 6).',
    },
    littlescythe: {
      name: 'My Little Scythe',
      rule: '**Vink een zeshoek aan** en krijg een {pumpkin} of {heart}. Hetzelfde getal in beide bloemen geeft een {coin}.',
      score: '2 {star} per soort hulpbron waarvan je deze ronde er minstens 6 verdiende.',
    },
    pendulum: {
      name: 'Pendulum',
      rule: '**Omcirkel een achthoek** met elk getal, **of** vul het juiste getal in een zandloper. Een volle zandloper geeft de inhoud van alle omcirkelde achthoeken.',
      score: 'Per volle zandloper 1 {star} voor elke omcirkelde achthoek met een {star}.',
    },
    scythe: {
      name: 'Scythe',
      rule: '**Vink een getal aan.** Boven geeft een hulpbron; onder kost er een. Vink je boven aan, dan mag je meteen ook eronder betalen en aanvinken.',
      score: '1 {star} per aangevinkt getal in de onderste rij.',
    },
    tapestry: {
      name: 'Tapestry',
      rule: '**Leg de vorm** van jouw getal (draaien en spiegelen mag). Niet over gevulde of bruine vakjes. Een vol groot vak geeft de hulpbron erin.',
      score: '1 {star} per volle grote rij en kolom (6 in totaal).',
    },
    society: {
      name: 'The Society',
      rule: '**Vul kaarten** in elke volgorde. Elk getal is lager dan het getal erboven. Een volle rij geeft een bonus.',
      score: '1 {star} per set (1 kaart + de 2 eronder), +1 {star} als alles vol is.',
    },
    viticulture: {
      name: 'Viticulture',
      rule: '**Pluk de druif** met jouw getal en krijg de beloning, **of** tel 1 steen en minstens 1 geplukte druif op voor een **wijnorder** tot die som.',
      score: '2 {star} per wijnorder.',
    },
    wingspan: {
      name: 'Wingspan',
      rule: '**Vul een vakje** met elk getal, van links naar rechts per vogel, en krijg wat eronder staat.',
      score: 'Plus 1 {star} per volle vogel waarvan de som precies zijn spanwijdte is.',
    },
  },
};

export const LANG: Lang = 'nl';
export const realmText = (id: RealmId): RealmText => TEXTS[LANG][id];

/** Tekst met **vet** en {icoon} omzetten naar elementen. Leestekens na een icoon blijven eraan vast. */
export function rich(text: string): (string | HTMLElement)[] {
  const out: (string | HTMLElement)[] = [];
  const parts = text.split(/(\*\*[^*]+\*\*|\{[a-z-]+\})/).filter(Boolean);
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i] as string;
    if (part.startsWith('**')) {
      const b = document.createElement('b');
      b.textContent = part.slice(2, -2);
      out.push(b);
    } else if (part.startsWith('{')) {
      const wrap = document.createElement('span');
      wrap.className = 'rr-nowrap';
      wrap.append(icon(part.slice(1, -1) as IconKind));
      const next = parts[i + 1];
      const punct = next?.match(/^[.,;:)!?]+/)?.[0];
      if (next && punct) {
        wrap.append(punct);
        parts[i + 1] = next.slice(punct.length);
      }
      out.push(wrap);
    } else out.push(part);
  }
  return out;
}
