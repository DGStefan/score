import type { Rules } from '@shared/rules';

/** Spiekbriefje Fleet: The Dice Game, in eigen woorden (Nederlands). */
export const FLEET_RULES: Rules = {
  title: 'Fleet: The Dice Game',
  intro:
    'Je bouwt een vissersvloot: boten en vergunningen op zee, schepen in de haven en gebouwen op de kade. Na 10 rondes (solo: 8) wint wie de meeste punten heeft.',
  sections: [
    {
      heading: 'Klaarzetten',
      list: [
        'Iedereen gooit 1 bootsteen en vult de eerste 3 vakjes van dat boottype in (vergunning + boot). Drie munten? Opnieuw gooien.',
        'Bootstenen: 2 spelers = 3, 3 spelers = 4, 4 spelers = 5.',
        'Stadsstenen: 2 spelers = 2, 3 spelers = 3, 4 spelers = 4, plus altijd 1 bootsteen.',
      ],
    },
    {
      heading: 'Een ronde',
      list: [
        '1. Boten: gooi de bootstenen. Om de beurt kiest iedereen er één; de laatste steen gebruikt iedereen.',
        '2. Inkomen: iedereen krijgt 1 munt (plus bonussen).',
        '3. Vissen (alleen even rondes): elke boot op zee vangt 1 vis, een oesterboot 2. Een volle boot vangt niets.',
        '4. Stad: gooi de stadsstenen en kies weer om de beurt; de laatste steen gebruikt iedereen.',
        'Daarna schuift de startspeler door.',
      ],
    },
    {
      heading: 'Gouden regels',
      list: [
        'Vul altijd het bovenste open vakje van een rij. Overslaan mag niet.',
        'Rond vakje ingevuld: B = boot te water, V = vergunning, ? = jij kiest.',
        'Elke steen mag je ook inruilen voor 1 munt.',
      ],
    },
    {
      heading: 'Stadsstenen',
      list: [
        'Haven: vul het bovenste vakje van een schip in de haven.',
        'Kade: vul het bovenste vakje van een gebouw. Een vol gebouw geeft zijn bonus.',
        'Markt: munten naar het aantal gevangen vissen (zie de tabel op het blad).',
        'Bootsteen: zoals in de bootfase.',
      ],
    },
    {
      heading: 'Munten en sterren',
      list: [
        'Elke munt is een vakje op de muntenrij. Kom je op een ster, dan krijg je een steractie: vul meteen het bovenste open vakje waar je maar wilt.',
        'Bij de tweede vergunning van een soort krijg je meteen 2 munten.',
      ],
    },
    {
      heading: 'Vergunningen (hogere vervangt lagere)',
      list: [
        'Garnaal: gekozen garnaalsteen telt als elk boottype; niveau 2 + steractie; niveau 3 dubbel + steractie. Niet voor de gedeelde steen.',
        'Kabeljauw: boot te water = 1 / 2 / 3 munten.',
        'Kreeft: extra inkomen bij genoeg boten (zie blad).',
        'Zwaardvis: na het vissen een steractie; niveau 2 + 1 munt; niveau 3 twee steracties.',
        'Oester: tweede vis van een oesterboot mag 1 munt worden; oesterboten worden groter (6 / 8 / 10).',
      ],
    },
    {
      heading: 'Haven',
      list: [
        'Koningskrab: eerste vakje = vergunning + kies een bonus (5 pt, bonus max. 10). Daarna boten.',
        "Captain's Club: elk rond vakje = een eigen visronde (zwaardvis telt niet).",
        'Onderzoeksschip: elk is 1 pt. Vrachtschip: vangt bij het vissen 1 vis per volle boot. Inuit: boten die gewoon vissen.',
      ],
    },
    {
      heading: 'Kade',
      list: [
        'Casino: gekozen steen opnieuw gooien (2 pt). Bank: 2 pt per vakje. Sloperij: 3× een steen als steractie (2 pt).',
        'Aashandel: steen als munt = 2 munten (2 pt). Conservenfabriek: +1 munt per volle boot bij inkomen (1 pt).',
        'Rokerij: markt +2 munten (3 pt). Café: alles vol = 10 pt. Visbuffet: bootstenen op zeshoeken, 1/3/6/10/15 pt.',
      ],
    },
    {
      heading: 'Einde',
      list: [
        'Tel: vis (1 pt per vis), boten, vergunningen (koningskrab + niveau 3), gebouwen en de koningskrabbonus.',
        'Gelijk? Dan wint wie de meeste vis ving.',
      ],
    },
    {
      heading: 'Solo tegen kapitein Ruth',
      list: [
        '8 rondes, stenen als bij 2 spelers. Jij begint in oneven rondes, Ruth in even rondes.',
        'Ruth heeft 3 fiches: op garnaal, koningskrab en casino. Kiest zij een steen, dan streept ze de 2 onderste open vakjes van dat deel op jouw blad door; bij de gedeelde steen 1.',
        'Boten: Ruth kiest het boottype van haar fiche (of het eerste daarna). Drie munten alleen als er niets anders is.',
        'Stad: Ruth kiest haven > kade > bootsteen > markt. Markt = ze streept jouw volgende ster op de muntenrij door.',
        'Na elke ronde schuiven haar fiches één plek door (volle delen overslaan).',
        'Score: 85+ Zoute kapitein · 75–84 Kapitein · 65–74 Stuurman · 50–64 Dekknecht · <50 Groentje.',
      ],
    },
  ],
};
