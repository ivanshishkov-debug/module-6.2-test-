// NACHTVLUCHT - ontwijk de raketten in het donker.

const scherm = document.getElementById('scherm');
const ctx = scherm.getContext('2d');
let B = 320, H = 240; // breedte en hoogte in "spelpixels"

// ---------------------------------------------------------------- instellingen
// Snelheden in pixels per seconde, draaien in radialen per seconde.
const VLIEG_SNELHEID = 105;
const VLIEG_DRAAI = 3.6;
const MAX_KOGELS = 3;
const LICHTKOGEL_DUUR = 2.6;

const RAKET_SOORTEN = {
  gewoon: { snelheid: 135, draai: 1.9, leven: 10, vanaf: 0 },
  snel: { snelheid: 195, draai: 1.35, leven: 7, vanaf: 20 },
  zwaar: { snelheid: 118, draai: 2.5, leven: 14, vanaf: 45 }
};
const PUNTEN = { seconde: 5, ster: 50, raket: 25 };
const OPSLAG = 'nachtvlucht-scores';

// ---------------------------------------------------------------- hulpfuncties
const willekeurig = (min, max) => min + Math.random() * (max - min);
const afstand = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Draai "hoek" richting "doel", maar hooguit "max" per keer, via de kortste kant.
function draaiNaar(hoek, doel, max) {
  let verschil = (doel - hoek) % (Math.PI * 2);
  if (verschil > Math.PI) verschil -= Math.PI * 2;
  if (verschil < -Math.PI) verschil += Math.PI * 2;
  return hoek + Math.max(-max, Math.min(max, verschil));
}

// Vast "toevalsgetal" (0 tot 1) voor een vak in de lucht: zelfde vak, zelfde getal.
function hash(x, y, zaad) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(zaad, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---------------------------------------------------------------- highscores
function laadScores() {
  try {
    const lijst = JSON.parse(localStorage.getItem(OPSLAG));
    return Array.isArray(lijst) ? lijst : [];
  } catch { return []; }
}
function bewaarScores() {
  try { localStorage.setItem(OPSLAG, JSON.stringify(scores)); } catch { /* opslag staat uit */ }
}
let scores = laadScores();

// ---------------------------------------------------------------- toestand
// toestand: 'titel' -> 'spel' -> 'crash' -> 'naam' (alleen bij highscore) -> 'einde'
let toestand = 'titel';
let pauze = false;
let toestandTijd = 0;
let klok = 0;
let spel;
let naam = { letters: [0, 0, 0], plek: 0 };
let laatsteScore = null;

function naarToestand(nieuw) {
  toestand = nieuw;
  toestandTijd = 0;
}

function nieuwSpel() {
  spel = {
    tijd: 0, punten: 0, schudden: 0,
    vliegtuig: { x: 0, y: 0, hoek: -Math.PI / 2, schild: false, kogels: MAX_KOGELS, onkwetsbaar: 0 },
    raketten: [], kogels: [], items: [], deeltjes: [], teksten: [],
    volgendeRaket: 2, volgendeBonus: 12, alarm: 0
  };
}

// ---------------------------------------------------------------- dingen maken
function maakRaketErbij() {
  const soorten = Object.keys(RAKET_SOORTEN).filter(s => spel.tijd >= RAKET_SOORTEN[s].vanaf);
  const soort = soorten[Math.floor(Math.random() * soorten.length)];
  const v = spel.vliegtuig;
  const hoek = willekeurig(0, Math.PI * 2);
  const ver = Math.hypot(B, H) / 2 + 30; // net buiten beeld
  spel.raketten.push({
    soort, x: v.x + Math.cos(hoek) * ver, y: v.y + Math.sin(hoek) * ver,
    hoek: hoek + Math.PI, leven: RAKET_SOORTEN[soort].leven, rook: 0
  });
}

function maakItem(soort) {
  const v = spel.vliegtuig;
  const hoek = v.hoek + willekeurig(-1.8, 1.8);
  const ver = willekeurig(130, 250);
  spel.items.push({ soort, x: v.x + Math.cos(hoek) * ver, y: v.y + Math.sin(hoek) * ver });
}

function maakDeeltje(x, y, vx, vy, duur, kleuren, grootte) {
  if (spel.deeltjes.length < 700) spel.deeltjes.push({ x, y, vx, vy, duur, tijd: 0, kleuren, grootte });
}

const VUUR = [KLEUR.vuurWit, KLEUR.vuurGeel, KLEUR.vuurOranje, KLEUR.vuurRood, '#3a2436'];
const ROOK = ['#4a5378', '#343c5e', '#232a47', '#171c33'];

function ontplof(x, y, groot) {
  const aantal = groot ? 70 : 28;
  for (let i = 0; i < aantal; i++) {
    const hoek = willekeurig(0, Math.PI * 2);
    const snelheid = willekeurig(5, groot ? 110 : 65);
    maakDeeltje(x, y, Math.cos(hoek) * snelheid, Math.sin(hoek) * snelheid,
      willekeurig(0.3, groot ? 1.3 : 0.8), VUUR, willekeurig(1, groot ? 5 : 4));
  }
  spel.schudden = Math.max(spel.schudden, groot ? 7 : 3);
}

function raketWeg(raket, metPunten) {
  raket.weg = true;
  ontplof(raket.x, raket.y, false);
  if (toestand !== 'spel' && toestand !== 'crash') return;
  geluid.raketKnal();
  if (metPunten) geefPunten(PUNTEN.raket, raket);
}

function geefPunten(aantal, plek) {
  if (toestand !== 'spel') return;
  spel.punten += aantal;
  spel.teksten.push({ x: plek.x, y: plek.y, tekst: '+' + aantal, tijd: 0 });
}

// ---------------------------------------------------------------- bijwerken
function updateVliegtuig(dt) {
  const v = spel.vliegtuig;
  if (toestand === 'titel') v.hoek += Math.sin(klok * 0.7) * 1.3 * dt; // demo op het titelscherm
  else if (invoer.stuurhoek !== null) v.hoek = draaiNaar(v.hoek, invoer.stuurhoek, VLIEG_DRAAI * dt);
  v.x += Math.cos(v.hoek) * VLIEG_SNELHEID * dt;
  v.y += Math.sin(v.hoek) * VLIEG_SNELHEID * dt;
  v.onkwetsbaar = Math.max(0, v.onkwetsbaar - dt);

  if (toestand === 'spel' && invoer.nieuw.knop && v.kogels > 0) {
    v.kogels--;
    const achter = v.hoek + Math.PI;
    spel.kogels.push({
      x: v.x + Math.cos(achter) * 14, y: v.y + Math.sin(achter) * 14,
      vx: Math.cos(achter) * 45, vy: Math.sin(achter) * 45, tijd: 0
    });
    geluid.lichtkogel();
  }
}

function updateRaketten(dt) {
  const v = spel.vliegtuig;
  // Rustig begin: raketten worden in de eerste minuut steeds feller (70% -> 105%).
  const felheid = Math.min(1.05, 0.7 + spel.tijd / 170);
  for (const r of spel.raketten) {
    const eigenschap = RAKET_SOORTEN[r.soort];
    // Een raket kiest het dichtstbijzijnde licht, anders het vliegtuig.
    let doel = v, beste = 260;
    for (const k of spel.kogels) {
      const d = afstand(r, k);
      if (d < beste) { beste = d; doel = k; }
    }
    r.hoek = draaiNaar(r.hoek, Math.atan2(doel.y - r.y, doel.x - r.x), eigenschap.draai * felheid * dt);
    // In de demo blijven de raketten net achter het vliegtuig hangen.
    const snelheid = toestand === 'titel' ? VLIEG_SNELHEID * 0.93 : Math.max(VLIEG_SNELHEID * 1.06, eigenschap.snelheid * felheid);
    r.x += Math.cos(r.hoek) * snelheid * dt;
    r.y += Math.sin(r.hoek) * snelheid * dt;

    r.rook -= dt;
    if (r.rook <= 0) {
      r.rook = 0.035;
      maakDeeltje(r.x - Math.cos(r.hoek) * 8, r.y - Math.sin(r.hoek) * 8,
        willekeurig(-4, 4), willekeurig(-4, 4), willekeurig(0.6, 1.1), ROOK, 3);
    }
    r.leven -= dt;
    if (r.leven <= 0) raketWeg(r, false); // brandstof op
  }
}

function controleerBotsingen() {
  const v = spel.vliegtuig;
  const lijst = spel.raketten;

  for (let i = 0; i < lijst.length; i++) {
    const r = lijst[i];
    if (r.weg) continue;

    // raket tegen raket
    for (let j = i + 1; j < lijst.length; j++) {
      if (!lijst[j].weg && afstand(r, lijst[j]) < 9) {
        raketWeg(r, true);
        raketWeg(lijst[j], true);
        break;
      }
    }
    if (r.weg) continue;

    // raket tegen lichtkogel
    const kogel = spel.kogels.find(k => afstand(r, k) < 8);
    if (kogel) { raketWeg(r, true); continue; }

    // raket tegen vliegtuig
    if (toestand === 'spel' && v.onkwetsbaar <= 0 && afstand(r, v) < 8) {
      raketWeg(r, false);
      if (v.schild) {
        v.schild = false;
        v.onkwetsbaar = 1.5;
      } else {
        ontplof(v.x, v.y, true);
        geluid.neergestort();
        naarToestand('crash');
        return;
      }
    }
  }

  if (toestand !== 'spel') return;
  for (const item of spel.items) {
    if (afstand(item, v) > 17) continue;
    item.weg = true;
    if (item.soort === 'ster') { geefPunten(PUNTEN.ster, item); geluid.ster(); continue; }
    if (item.soort === 'schild') v.schild = true;
    if (item.soort === 'kogel') v.kogels = Math.min(MAX_KOGELS, v.kogels + 1);
    geluid.bonus();
  }
}

function updateSpawns(dt) {
  // Het wordt steeds moeilijker: meer raketten tegelijk en sneller achter elkaar.
  const maximum = toestand === 'titel' ? 3 : Math.min(9, 1 + Math.floor(spel.tijd / 11));
  spel.volgendeRaket -= dt;
  if (spel.volgendeRaket <= 0 && spel.raketten.length < maximum) {
    maakRaketErbij();
    spel.volgendeRaket = Math.max(0.6, 2.6 - spel.tijd * 0.02);
  }
  if (toestand !== 'spel') return;

  if (spel.items.filter(i => i.soort === 'ster').length < 3) maakItem('ster');
  spel.volgendeBonus -= dt;
  if (spel.volgendeBonus <= 0) {
    maakItem(Math.random() < 0.6 || spel.vliegtuig.schild ? 'kogel' : 'schild');
    spel.volgendeBonus = willekeurig(11, 17);
  }
}

function updateSpel(dt) {
  const v = spel.vliegtuig;
  if (toestand !== 'crash') updateVliegtuig(dt);
  updateRaketten(dt);

  for (const k of spel.kogels) {
    k.tijd += dt;
    k.x += k.vx * dt;
    k.y += k.vy * dt;
    k.vx *= 0.98;
    k.vy *= 0.98;
    maakDeeltje(k.x, k.y, willekeurig(-25, 25), willekeurig(-25, 25), willekeurig(0.2, 0.5), VUUR, 1.5);
  }
  for (const d of spel.deeltjes) {
    d.tijd += dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vx *= 0.96;
    d.vy *= 0.96;
  }
  for (const t of spel.teksten) { t.tijd += dt; t.y -= 18 * dt; }

  if (toestand === 'spel' || toestand === 'titel') {
    controleerBotsingen();
    updateSpawns(dt);
  }
  if (toestand === 'spel') {
    const vorige = Math.floor(spel.tijd);
    spel.tijd += dt;
    if (Math.floor(spel.tijd) > vorige) spel.punten += PUNTEN.seconde;

    // Hoe dichter de dichtstbijzijnde raket, hoe sneller het alarm.
    const dichtbij = Math.min(...spel.raketten.map(r => afstand(r, v)), 999);
    spel.alarm -= dt;
    if (dichtbij < 110 && spel.alarm <= 0) {
      geluid.alarm();
      spel.alarm = 0.12 + dichtbij / 250;
    }
  }

  // Alles wat klaar is opruimen.
  spel.raketten = spel.raketten.filter(r => !r.weg);
  spel.kogels = spel.kogels.filter(k => k.tijd < LICHTKOGEL_DUUR);
  spel.items = spel.items.filter(i => !i.weg && afstand(i, v) < 420);
  spel.deeltjes = spel.deeltjes.filter(d => d.tijd < d.duur);
  spel.teksten = spel.teksten.filter(t => t.tijd < 0.8);
  spel.schudden = Math.max(0, spel.schudden - 12 * dt);
}

function begin() {
  nieuwSpel();
  pauze = false;
  naarToestand('spel');
  geluid.begin();
}

function naCrash() {
  const haaltLijst = spel.punten > 0 && (scores.length < 5 || spel.punten > scores[scores.length - 1].punten);
  laatsteScore = null;
  if (haaltLijst) naam = { letters: [0, 0, 0], plek: 0 };
  naarToestand(haaltLijst ? 'naam' : 'einde');
}

function updateNaam() {
  const n = invoer.nieuw;
  const stap = (n.omlaag ? 1 : 0) - (n.omhoog ? 1 : 0);
  if (stap) {
    naam.letters[naam.plek] = (naam.letters[naam.plek] + stap + 26) % 26;
    geluid.klik();
  }
  if (n.links) naam.plek = Math.max(0, naam.plek - 1);
  if (n.rechts) naam.plek = Math.min(2, naam.plek + 1);
  if (n.knop && toestandTijd > 0.4) {
    geluid.klik();
    if (naam.plek < 2) { naam.plek++; return; }
    laatsteScore = { naam: naam.letters.map(l => String.fromCharCode(65 + l)).join(''), punten: spel.punten };
    scores.push(laatsteScore);
    scores.sort((a, b) => b.punten - a.punten);
    scores = scores.slice(0, 5);
    bewaarScores();
    naarToestand('einde');
  }
}

// Een stap van het hele spel. Wordt altijd 60 keer per seconde aangeroepen.
function update(dt) {
  if (Object.keys(invoer.nieuw).length) geluid.start();
  if (invoer.nieuw.geluid) geluid.wissel();
  if (toestand === 'spel' && invoer.nieuw.pauze) pauze = !pauze;
  else if (pauze && invoer.nieuw.knop) { pauze = false; invoer.nieuw = {}; }
  if (pauze) return;

  klok += dt;
  toestandTijd += dt;
  // Na een crash gaat alles even in slow motion.
  updateSpel(toestand === 'crash' ? dt * 0.4 : dt);

  const start = invoer.nieuw.knop || invoer.nieuw.pauze;
  if (toestand === 'titel' && start) begin();
  else if (toestand === 'crash' && toestandTijd > 1.8) naCrash();
  else if (toestand === 'naam') updateNaam();
  else if (toestand === 'einde' && start && toestandTijd > 0.5) begin();

  // Niemand meer achter de kast? Dan terug naar het titelscherm.
  if ((toestand === 'einde' || toestand === 'naam') && toestandTijd > 25 && performance.now() - invoer.laatste > 25000) {
    nieuwSpel();
    naarToestand('titel');
  }
}

// ---------------------------------------------------------------- tekenen
// Wereldpositie -> schermpositie. Het vliegtuig staat altijd in het midden.
const camera = { x: 0, y: 0 };
const opSchermX = x => Math.round(x - camera.x + B / 2);
const opSchermY = y => Math.round(y - camera.y + H / 2);

function tekenMidden(plaatje, x, y) {
  ctx.drawImage(plaatje, Math.round(x - plaatje.width / 2), Math.round(y - plaatje.height / 2));
}

function tekenGedraaid(plaatjes, x, y, hoek) {
  const i = Math.round(hoek / (Math.PI * 2) * AANTAL_HOEKEN);
  tekenMidden(plaatjes[((i % AANTAL_HOEKEN) + AANTAL_HOEKEN) % AANTAL_HOEKEN], x, y);
}

function tekenGloed(plaatje, x, y, sterkte) {
  ctx.globalAlpha = sterkte;
  ctx.globalCompositeOperation = 'lighter';
  tekenMidden(plaatje, x, y);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

// De lucht is eindeloos: hij is verdeeld in vakken en alleen zichtbare vakken
// worden getekend. "diepte" zorgt voor parallax (kleiner = verder weg).
function voorElkVak(diepte, grootte, marge, tekenVak) {
  const links = camera.x * diepte - B / 2, boven = camera.y * diepte - H / 2;
  for (let vy = Math.floor((boven - marge) / grootte); vy * grootte < boven + H + marge; vy++) {
    for (let vx = Math.floor((links - marge) / grootte); vx * grootte < links + B + marge; vx++) {
      tekenVak(vx, vy, vx * grootte - links, vy * grootte - boven);
    }
  }
}

function tekenLucht() {
  ctx.fillStyle = KLEUR.lucht;
  ctx.fillRect(0, 0, B, H);

  voorElkVak(0.08, 26, 0, (vx, vy, x, y) => {
    const h = hash(vx, vy, 1);
    if (h < 0.35) return;
    ctx.fillStyle = h > 0.9 ? KLEUR.ster2 : KLEUR.ster1;
    ctx.fillRect(Math.round(x + hash(vx, vy, 2) * 24), Math.round(y + hash(vx, vy, 3) * 24), 1, 1);
  });

  const maanX = Math.round(B * 0.2), maanY = Math.round(H * 0.58);
  tekenGloed(SPRITES.gloedMaan, maanX, maanY, 0.45);
  tekenMidden(SPRITES.maan, maanX, maanY);

  for (const [diepte, zaad, grootte] of [[0.3, 10, 150], [0.6, 20, 190]]) {
    voorElkVak(diepte, grootte, 130, (vx, vy, x, y) => {
      const h = hash(vx, vy, zaad);
      if (h < 0.4) return;
      const wolk = SPRITES.wolken[Math.floor(h * 1000) % SPRITES.wolken.length];
      ctx.drawImage(wolk, Math.round(x + hash(vx, vy, zaad + 1) * 90), Math.round(y + hash(vx, vy, zaad + 2) * 110));
    });
  }
}

function tekenWereld() {
  const v = spel.vliegtuig;
  const flikker = 0.8 + Math.random() * 0.2;

  // 1. licht
  for (const k of spel.kogels) {
    const rest = Math.min(1, (LICHTKOGEL_DUUR - k.tijd) * 2);
    tekenGloed(SPRITES.gloedGroot, opSchermX(k.x), opSchermY(k.y), 0.5 * rest * flikker);
  }
  for (const r of spel.raketten) {
    tekenGloed(SPRITES.gloedVuur, opSchermX(r.x - Math.cos(r.hoek) * 8), opSchermY(r.y - Math.sin(r.hoek) * 8), 0.55 * flikker);
  }

  // 2. rook en vuur
  for (const d of spel.deeltjes) {
    const t = d.tijd / d.duur;
    const g = Math.max(1, Math.round(d.grootte * (1 - t * 0.6)));
    ctx.fillStyle = d.kleuren[Math.floor(t * d.kleuren.length)] || d.kleuren[d.kleuren.length - 1];
    ctx.fillRect(opSchermX(d.x) - (g >> 1), opSchermY(d.y) - (g >> 1), g, g);
  }

  // 3. sterren en bonussen
  for (const item of spel.items) {
    const x = opSchermX(item.x), y = opSchermY(item.y + Math.sin(klok * 4 + item.x) * 2);
    tekenGloed(item.soort === 'schild' ? SPRITES.gloedSchild : SPRITES.gloedSter, x, y, 0.6);
    tekenMidden(SPRITES[item.soort], x, y);
  }

  // 4. raketten
  for (const r of spel.raketten) {
    // knippert als de brandstof bijna op is
    if (r.leven < 1.2 && Math.floor(r.leven * 12) % 2) continue;
    ctx.fillStyle = Math.random() < 0.5 ? KLEUR.vuurWit : KLEUR.vuurGeel;
    ctx.fillRect(opSchermX(r.x - Math.cos(r.hoek) * 9) - 1, opSchermY(r.y - Math.sin(r.hoek) * 9) - 1, 3, 3);
    tekenGedraaid(SPRITES.raketten[r.soort], opSchermX(r.x), opSchermY(r.y), r.hoek);
  }

  // 5. vliegtuig
  const vliegt = toestand === 'spel' || toestand === 'titel';
  if (vliegt && !(v.onkwetsbaar > 0 && Math.floor(klok * 15) % 2)) {
    const x = opSchermX(v.x), y = opSchermY(v.y);
    const cos = Math.cos(v.hoek), sin = Math.sin(v.hoek);
    tekenGedraaid(SPRITES.vliegtuig, x, y, v.hoek);
    // navigatielichten: rood links, groen rechts
    if (klok % 1 < 0.5) {
      ctx.fillStyle = '#ff5a5a';
      ctx.fillRect(Math.round(x - cos * 3 + sin * 12), Math.round(y - sin * 3 - cos * 12), 2, 2);
      ctx.fillStyle = '#6cf0a0';
      ctx.fillRect(Math.round(x - cos * 3 - sin * 12), Math.round(y - sin * 3 + cos * 12), 2, 2);
    }
    if (v.schild) {
      ctx.fillStyle = KLEUR.schild;
      for (let i = 0; i < 28; i++) {
        const h = i / 28 * Math.PI * 2 + klok;
        ctx.fillRect(Math.round(x + Math.cos(h) * 19), Math.round(y + Math.sin(h) * 19), 1 + i % 2, 1 + i % 2);
      }
    }
  }

  for (const t of spel.teksten) tekenTekst(ctx, t.tekst, opSchermX(t.x), opSchermY(t.y) - 8, KLEUR.vuurGeel, 1, 'midden');
}

// Pijltje aan de rand voor iets dat buiten beeld is.
function tekenPijl(ding, kleur, grootte) {
  const dx = ding.x - camera.x, dy = ding.y - camera.y;
  const randX = B / 2 - 9, randY = H / 2 - 9;
  if (Math.abs(dx) < B / 2 && Math.abs(dy) < H / 2) return;
  const schaal = Math.min(randX / Math.abs(dx), randY / Math.abs(dy));
  const x = B / 2 + dx * schaal, y = H / 2 + dy * schaal;
  const hoek = Math.atan2(dy, dx), cos = Math.cos(hoek), sin = Math.sin(hoek);
  ctx.fillStyle = kleur;
  for (let i = 0; i <= grootte; i++) {          // van punt naar achterkant
    const half = i * 0.7;
    for (let j = -half; j <= half; j += 0.5) {  // steeds een bredere rij
      ctx.fillRect(Math.round(x + cos * (4 - i) - sin * j), Math.round(y + sin * (4 - i) + cos * j), 1, 1);
    }
  }
}

function tekenHud() {
  for (const item of spel.items) tekenPijl(item, item.soort === 'schild' ? KLEUR.schild : '#a07a3a', 4);
  for (const r of spel.raketten) {
    if (Math.floor(klok * 8) % 2) tekenPijl(r, KLEUR.vuurOranje, 7);
    else tekenPijl(r, KLEUR.vuurRood, 7);
  }

  tekenTekst(ctx, spel.punten, 8, 8, KLEUR.maanlicht, 2);
  const record = Math.max(spel.punten, scores.length ? scores[0].punten : 0);
  tekenTekst(ctx, 'record ' + record, B - 8, 8, KLEUR.grijs, 1, 'rechts');
  for (let i = 0; i < MAX_KOGELS; i++) {
    ctx.globalAlpha = i < spel.vliegtuig.kogels ? 1 : 0.2;
    ctx.drawImage(SPRITES.kogel, 8 + i * 10, H - 17);
  }
  ctx.globalAlpha = 1;
  if (geluid.uit) tekenTekst(ctx, 'geluid uit', B - 8, H - 15, KLEUR.grijs, 1, 'rechts');

  // korte uitleg aan het begin
  if (spel.tijd < 5) {
    tekenTekst(ctx, 'stick: sturen', B / 2, H - 46, KLEUR.maanlicht, 1, 'midden');
    tekenTekst(ctx, 'knop: lichtkogel lokt raketten', B / 2, H - 34, KLEUR.vuurGeel, 1, 'midden');
  }
}

function verduister(sterkte) {
  ctx.globalAlpha = sterkte;
  ctx.fillStyle = KLEUR.lucht;
  ctx.fillRect(0, 0, B, H);
  ctx.globalAlpha = 1;
}

const knipper = () => klok % 1 < 0.65;
const MAANVERLOOP = ['#ffffff', '#f1f4fa', '#dfe6f2', '#c3cde2', '#9aa6c6', '#75819f', '#59668c'];

function tekenTitel() {
  const schaal = B >= 420 ? 5 : 4;
  tekenTekst(ctx, 'nachtvlucht', B / 2 + 2, H * 0.16 + 2, '#000000', schaal, 'midden');
  tekenTekst(ctx, 'nachtvlucht', B / 2, H * 0.16, MAANVERLOOP, schaal, 'midden');
  tekenTekst(ctx, 'blijf uit het vuur', B / 2, H * 0.16 + schaal * 7 + 9, KLEUR.vuurGeel, 1, 'midden');
  if (knipper()) tekenTekst(ctx, 'druk op een knop', B / 2, H - 48, KLEUR.maanlicht, 1, 'midden');
  if (scores.length) tekenTekst(ctx, 'record ' + scores[0].naam + ' ' + scores[0].punten, B / 2, H - 30, KLEUR.grijs, 1, 'midden');
}

function tekenNaam() {
  verduister(0.7);
  const y = H / 2 - 70;
  tekenTekst(ctx, 'highscore', B / 2, y, KLEUR.vuurGeel, 2, 'midden');
  tekenTekst(ctx, spel.punten, B / 2, y + 26, MAANVERLOOP, 3, 'midden');
  for (let i = 0; i < 3; i++) {
    const x = B / 2 + (i - 1) * 36;
    const gekozen = i === naam.plek;
    tekenTekst(ctx, String.fromCharCode(65 + naam.letters[i]), x, y + 68, gekozen ? KLEUR.vuurGeel : KLEUR.grijs, 4, 'midden');
    if (gekozen && knipper()) {
      ctx.fillStyle = KLEUR.vuurOranje;
      ctx.fillRect(Math.round(x - 10), Math.round(y + 101), 20, 2);
    }
  }
  tekenTekst(ctx, 'omhoog en omlaag: letter', B / 2, y + 116, KLEUR.grijs, 1, 'midden');
  tekenTekst(ctx, 'knop: volgende', B / 2, y + 128, KLEUR.grijs, 1, 'midden');
}

function tekenEinde() {
  verduister(0.7);
  const y = H / 2 - 92;
  tekenTekst(ctx, 'neergestort', B / 2, y, MAANVERLOOP, 3, 'midden');
  tekenTekst(ctx, 'score ' + spel.punten, B / 2, y + 32, KLEUR.vuurGeel, 2, 'midden');
  for (let i = 0; i < 5; i++) {
    const s = scores[i];
    const kleur = s && s === laatsteScore ? KLEUR.vuurGeel : KLEUR.grijs;
    const ry = y + 62 + i * 14;
    tekenTekst(ctx, (i + 1) + '.', B / 2 - 70, ry, kleur);
    tekenTekst(ctx, s ? s.naam : '---', B / 2 - 48, ry, kleur);
    tekenTekst(ctx, s ? s.punten : 0, B / 2 + 70, ry, kleur, 1, 'rechts');
  }
  if (knipper()) tekenTekst(ctx, 'druk op een knop', B / 2, y + 146, KLEUR.maanlicht, 1, 'midden');
}

function teken() {
  const schud = spel.schudden;
  camera.x = spel.vliegtuig.x + willekeurig(-schud, schud);
  camera.y = spel.vliegtuig.y + willekeurig(-schud, schud);
  tekenLucht();
  tekenWereld();
  if (toestand === 'titel') tekenTitel();
  if (toestand === 'spel' || toestand === 'crash') tekenHud();
  if (toestand === 'naam') tekenNaam();
  if (toestand === 'einde') tekenEinde();
  if (pauze) {
    verduister(0.6);
    tekenTekst(ctx, 'pauze', B / 2, H / 2 - 10, MAANVERLOOP, 3, 'midden');
  }
}

// ---------------------------------------------------------------- schermgrootte
// Klein tekenen, groot laten zien: elke spelpixel wordt een heel aantal
// schermpixels. Zo past het spel op elk scherm, liggend of staand.
function pasSchermAan() {
  const breed = innerWidth * devicePixelRatio, hoog = innerHeight * devicePixelRatio;
  const schaal = Math.max(1, Math.floor(Math.min(breed / 270, hoog / 240)));
  B = scherm.width = Math.max(1, Math.round(breed / schaal));
  H = scherm.height = Math.max(1, Math.round(hoog / schaal));
}
addEventListener('resize', pasSchermAan);

// ---------------------------------------------------------------- gameloop
// Vaste stappen van 1/60 seconde: even snel op een 60 Hz- als op een 144 Hz-scherm.
const STAP = 1 / 60;
let vorigeTijd = performance.now();
let over = 0;

function loop(nu) {
  over += Math.min(0.1, (nu - vorigeTijd) / 1000);
  vorigeTijd = nu;
  while (over >= STAP) {
    leesInvoer();
    update(STAP);
    over -= STAP;
  }
  teken();
  requestAnimationFrame(loop);
}

pasSchermAan();
nieuwSpel();
requestAnimationFrame(loop);
