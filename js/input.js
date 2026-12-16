// Invoer: toetsenbord, gamepad/arcadestick en aanraken/muis.
// De rest van het spel kijkt alleen naar "invoer" en hoeft niet te weten
// welk apparaat er gebruikt wordt.

// e.code kijkt naar de plek van de toets, dus de taal van het toetsenbord maakt niet uit.
const TOETSEN = {
  ArrowLeft: 'links', KeyA: 'links', ArrowRight: 'rechts', KeyD: 'rechts',
  ArrowUp: 'omhoog', KeyW: 'omhoog', ArrowDown: 'omlaag', KeyS: 'omlaag',
  Space: 'knop', Enter: 'knop', KeyZ: 'knop', KeyX: 'knop', ControlLeft: 'knop',
  KeyP: 'pauze', Escape: 'pauze', KeyM: 'geluid'
};
const KNOPPEN_GAMEPAD = { 0: 'knop', 1: 'knop', 2: 'knop', 3: 'knop', 9: 'pauze', 12: 'omhoog', 13: 'omlaag', 14: 'links', 15: 'rechts' };
const DEADZONE = 0.35; // kleine bewegingen van de stick negeren

const invoer = {
  vast: {},        // wat is nu ingedrukt?
  nieuw: {},       // wat is sinds de vorige keer ingedrukt?
  stuurhoek: null, // gewenste richting in radialen, of null
  laatste: 0       // tijdstip van de laatste invoer
};

const toetsVast = {};
const toetsNieuw = {};
let aanraking = null;

addEventListener('keydown', e => {
  const actie = TOETSEN[e.code];
  if (!actie) return;
  e.preventDefault();
  if (!e.repeat) toetsNieuw[actie] = true;
  toetsVast[e.code] = true;
});
addEventListener('keyup', e => { delete toetsVast[e.code]; });
addEventListener('blur', () => { for (const code in toetsVast) delete toetsVast[code]; });

// Aanraken: wijs aan waar je heen wilt. Een tik met een tweede vinger is de knop.
addEventListener('pointerdown', e => {
  if (!aanraking || !e.isPrimary) toetsNieuw.knop = true;
  if (e.isPrimary) aanraking = { x: e.clientX, y: e.clientY };
});
addEventListener('pointermove', e => {
  if (aanraking && e.isPrimary) aanraking = { x: e.clientX, y: e.clientY };
});
for (const naam of ['pointerup', 'pointercancel']) {
  addEventListener(naam, e => { if (e.isPrimary) aanraking = null; });
}

// Wordt een keer per beeld aangeroepen.
function leesInvoer() {
  const vast = {};
  for (const code in toetsVast) vast[TOETSEN[code]] = true;

  let stickX = 0, stickY = 0;
  for (const pad of navigator.getGamepads ? navigator.getGamepads() : []) {
    if (!pad) continue;
    pad.buttons.forEach((knop, i) => {
      if (knop.pressed && KNOPPEN_GAMEPAD[i]) vast[KNOPPEN_GAMEPAD[i]] = true;
    });
    const x = pad.axes[0] || 0, y = pad.axes[1] || 0;
    if (Math.hypot(x, y) > DEADZONE) {
      stickX = x;
      stickY = y;
      if (x < -0.5) vast.links = true;
      if (x > 0.5) vast.rechts = true;
      if (y < -0.5) vast.omhoog = true;
      if (y > 0.5) vast.omlaag = true;
    }
  }

  // "nieuw" = nu wel ingedrukt, vorige keer niet (of heel kort getikt)
  invoer.nieuw = {};
  for (const actie in vast) if (!invoer.vast[actie]) invoer.nieuw[actie] = true;
  for (const actie in toetsNieuw) {
    invoer.nieuw[actie] = true;
    delete toetsNieuw[actie];
  }
  invoer.vast = vast;

  let x = stickX, y = stickY;
  if (!x && !y) {
    x = (vast.rechts ? 1 : 0) - (vast.links ? 1 : 0);
    y = (vast.omlaag ? 1 : 0) - (vast.omhoog ? 1 : 0);
  }
  if (aanraking) {
    x = aanraking.x - innerWidth / 2;
    y = aanraking.y - innerHeight / 2;
  }
  invoer.stuurhoek = x || y ? Math.atan2(y, x) : null;

  if (Object.keys(vast).length || Object.keys(invoer.nieuw).length || aanraking) invoer.laatste = performance.now();
}
