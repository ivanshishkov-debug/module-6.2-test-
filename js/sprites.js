// Alle plaatjes worden hier met code gemaakt. Er zijn geen afbeeldingen nodig.

// Beperkt kleurenpalet: nachtblauw, maanlicht en vuur.
const KLEUR = {
  lucht: '#080a14', ster1: '#2c3357', ster2: '#6573a0',
  wolkDonker: '#0e1224', wolk: '#141930', wolkLicht: '#222a4c',
  romp: '#59668c', rompDonker: '#343d60', maanlicht: '#dfe6f2', glas: '#1d2748',
  grijs: '#8a96b8',
  vuurWit: '#fff3cf', vuurGeel: '#ffc65c', vuurOranje: '#f27a2a', vuurRood: '#b5303a',
  schild: '#7fd6c2'
};

const AANTAL_HOEKEN = 48; // elk draaibaar plaatje wordt in 48 richtingen gemaakt

function maakCanvas(breedte, hoogte) {
  const c = document.createElement('canvas');
  c.width = breedte;
  c.height = hoogte;
  return c;
}

// Ligt punt (x, y) binnen de veelhoek?
function inVeelhoek(x, y, punten) {
  let binnen = false;
  for (let i = 0, j = punten.length - 1; i < punten.length; j = i++) {
    const [xi, yi] = punten[i];
    const [xj, yj] = punten[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) binnen = !binnen;
  }
  return binnen;
}

// Vormen: de neus wijst naar rechts (+x). Latere vormen liggen bovenop.
const VLIEGTUIG = [
  { kleur: KLEUR.romp, punten: [[5, 0], [-1, -13], [-5, -13], [-4, 0], [-5, 13], [-1, 13]] },
  { kleur: KLEUR.romp, punten: [[-7, 0], [-11, -6], [-13, -6], [-12, 0], [-13, 6], [-11, 6]] },
  { kleur: KLEUR.grijs, punten: [[14, 0], [11, -2.6], [-9, -2.2], [-13, 0], [-9, 2.2], [11, 2.6]] },
  { kleur: KLEUR.glas, punten: [[7, 0], [5, -1.5], [1, -1.5], [1, 1.5], [5, 1.5]] }
];

function maakRaket(kopKleur, lengte, dikte) {
  return [
    { kleur: KLEUR.romp, punten: [[-lengte + 3, 0], [-lengte - 1, -dikte - 2], [-lengte - 1, dikte + 2]] },
    { kleur: KLEUR.grijs, punten: [[lengte - 2, -dikte], [-lengte, -dikte], [-lengte, dikte], [lengte - 2, dikte]] },
    { kleur: kopKleur, punten: [[lengte + 2, 0], [lengte - 2, -dikte], [lengte - 4, -dikte], [lengte - 4, dikte], [lengte - 2, dikte]] }
  ];
}

// Maakt van een vorm een lijst plaatjes, een per richting.
// De maan staat linksboven: randen aan die kant worden altijd licht,
// hoe het vliegtuig ook gedraaid is.
function maakGedraaid(vormen, grootte) {
  const plaatjes = [];
  const midden = grootte / 2;
  for (let h = 0; h < AANTAL_HOEKEN; h++) {
    const hoek = h / AANTAL_HOEKEN * Math.PI * 2;
    const cos = Math.cos(hoek), sin = Math.sin(hoek);

    const kleurOp = (px, py) => {
      const dx = px + 0.5 - midden, dy = py + 0.5 - midden;
      const x = dx * cos + dy * sin;   // terugdraaien naar "neus naar rechts"
      const y = -dx * sin + dy * cos;
      let kleur = null;
      for (const vorm of vormen) if (inVeelhoek(x, y, vorm.punten)) kleur = vorm.kleur;
      return kleur;
    };

    const c = maakCanvas(grootte, grootte);
    const ctx = c.getContext('2d');
    for (let y = 0; y < grootte; y++) {
      for (let x = 0; x < grootte; x++) {
        let kleur = kleurOp(x, y);
        if (!kleur) continue;
        if (!kleurOp(x - 1, y - 1)) kleur = KLEUR.maanlicht;
        else if (!kleurOp(x + 1, y + 1)) kleur = KLEUR.rompDonker;
        ctx.fillStyle = kleur;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    plaatjes.push(c);
  }
  return plaatjes;
}

// Bayer-patroon: hiermee maak je verloop met losse pixels (dithering).
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const drempel = (x, y) => (BAYER[y & 3][x & 3] + 0.5) / 16;

// Lichtschijnsel dat naar buiten toe uit steeds minder pixels bestaat.
function maakGloed(straal, kleur) {
  const c = maakCanvas(straal * 2, straal * 2);
  const ctx = c.getContext('2d');
  ctx.fillStyle = kleur;
  for (let y = 0; y < straal * 2; y++) {
    for (let x = 0; x < straal * 2; x++) {
      const afstand = Math.hypot(x + 0.5 - straal, y + 0.5 - straal) / straal;
      if (afstand < 1 && (1 - afstand) ** 1.5 > drempel(x, y)) ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

function maakWolk(breedte, hoogte) {
  const c = maakCanvas(breedte, hoogte);
  const ctx = c.getContext('2d');
  const bollen = [];
  const aantal = Math.round(breedte / 11);
  for (let i = 0; i < aantal; i++) {
    const t = (i + 0.5) / aantal;
    const r = (0.2 + 0.25 * Math.sin(t * Math.PI) + Math.random() * 0.06) * hoogte;
    bollen.push({ x: r + t * (breedte - 2 * r), y: hoogte - r - Math.random() * hoogte * 0.15, r });
  }
  const binnen = (x, y) => bollen.some(b => Math.hypot(x - b.x, y - b.y) < b.r);
  for (let y = 0; y < hoogte; y++) {
    for (let x = 0; x < breedte; x++) {
      if (!binnen(x, y)) continue;
      if (!binnen(x - 2, y - 3)) ctx.fillStyle = KLEUR.wolkLicht;
      else ctx.fillStyle = y / hoogte + drempel(x, y) * 0.4 > 0.85 ? KLEUR.wolkDonker : KLEUR.wolk;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

function maakMaan(straal) {
  const c = maakCanvas(straal * 2, straal * 2);
  const ctx = c.getContext('2d');
  const kraters = [[-0.3, -0.2, 0.22], [0.25, 0.3, 0.28], [0.35, -0.4, 0.14], [-0.35, 0.45, 0.13]];
  for (let y = 0; y < straal * 2; y++) {
    for (let x = 0; x < straal * 2; x++) {
      const u = (x + 0.5 - straal) / straal, v = (y + 0.5 - straal) / straal;
      if (Math.hypot(u, v) > 1) continue;
      const krater = kraters.some(([kx, ky, kr]) => Math.hypot(u - kx, v - ky) < kr);
      const schaduw = (u + v) * 0.5 + 0.1 > drempel(x, y);
      ctx.fillStyle = schaduw ? KLEUR.romp : krater ? KLEUR.grijs : '#b9c4dc';
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

// Klein plaatje uit tekst: elk teken is een pixel.
function maakPixelArt(rijen, kleuren) {
  const c = maakCanvas(rijen[0].length, rijen.length);
  const ctx = c.getContext('2d');
  rijen.forEach((rij, y) => [...rij].forEach((teken, x) => {
    if (!kleuren[teken]) return;
    ctx.fillStyle = kleuren[teken];
    ctx.fillRect(x, y, 1, 1);
  }));
  return c;
}

const SPRITES = {
  vliegtuig: maakGedraaid(VLIEGTUIG, 32),
  raketten: {
    gewoon: maakGedraaid(maakRaket(KLEUR.vuurRood, 5, 1.5), 20),
    snel: maakGedraaid(maakRaket(KLEUR.vuurGeel, 6, 1), 20),
    zwaar: maakGedraaid(maakRaket(KLEUR.schild, 7, 2.5), 26)
  },
  gloedVuur: maakGloed(16, KLEUR.vuurOranje),
  gloedGroot: maakGloed(64, KLEUR.vuurOranje),
  gloedMaan: maakGloed(58, '#2b3560'),
  gloedSter: maakGloed(14, '#8a6a35'),
  gloedSchild: maakGloed(14, '#35705f'),
  maan: maakMaan(19),
  wolken: [maakWolk(90, 34), maakWolk(64, 26), maakWolk(120, 40), maakWolk(46, 18)],
  ster: maakPixelArt([
    '....W....', '....G....', '...WGG...', 'WGGGGGGGO', '.WGGGGGO.',
    '..GGGGG..', '..GGOGO..', '.GGO.OGO.', '.O.....O.'
  ], { W: KLEUR.vuurWit, G: KLEUR.vuurGeel, O: KLEUR.vuurOranje }),
  kogel: maakPixelArt([
    '..WWW..', '.WGGGO.', '.GGGGO.', '.GGGOO.', '.SSSSD.', '.SSSSD.', '.SSSSD.', '.SSSSD.', '.DDDDD.'
  ], { W: KLEUR.vuurWit, G: KLEUR.vuurGeel, O: KLEUR.vuurOranje, S: KLEUR.grijs, D: KLEUR.rompDonker }),
  schild: maakPixelArt([
    'MMMMMMMMS', 'MSSSSSSSD', 'MSSSSSSSD', 'MSSSSSSSD', 'MSSSSSSSD', '.MSSSSSD.', '..MSSSD..', '...MSD...', '....D....'
  ], { M: KLEUR.maanlicht, S: KLEUR.schild, D: '#35705f' })
};
