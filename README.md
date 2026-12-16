# Nachtvlucht

Retrogame voor module 6.2, deel 1 (prototype met AI, 14 t/m 18 december 2026).
Je vliegt in het donker en ontwijkt raketten die op je af sturen.

## Spelen

Open `index.html` in Chrome of Edge. Er hoeft niets geinstalleerd te worden.

| Actie | Toetsenbord | Gamepad / arcadestick |
| --- | --- | --- |
| Sturen (wijs de richting aan) | pijltjes of WASD | stick of D-pad |
| Lichtkogel, start, bevestigen | spatie, Enter, Z, X of linker Ctrl | knop 0 t/m 3 |
| Pauze | P of Escape | knop 9 (Start) |
| Geluid aan/uit | M | - |

Aanraken werkt ook: houd je vinger in de richting waar je heen wilt.
Een tweede vinger schiet een lichtkogel.

## Regels

- Elke seconde overleven: 5 punten. Ster: 50. Vernietigde raket: 25.
- Raketten draaien minder snel dan jij. Laat ze langs je schieten of op elkaar botsen.
- Een lichtkogel lokt raketten weg. Je hebt er maximaal 3.
- Een schild vangt een raket op.
- Na 20 seconden komen er snelle raketten, na 45 seconden zware die scherper draaien.
- De top 5 wordt in de browser bewaard (localStorage).

## Bestanden

| Bestand | Wat doet het? |
| --- | --- |
| `index.html`, `style.css` | pagina met een canvas op volledig scherm |
| `js/font.js` | pixelletters |
| `js/sprites.js` | maakt alle plaatjes met code |
| `js/input.js` | toetsenbord, gamepad en aanraken |
| `js/audio.js` | geluidseffecten |
| `js/game.js` | spelregels, tekenen en gameloop; instellingen staan bovenaan |

## Op de arcadekast

Volledig scherm en geluid zonder eerst te klikken:

```
chrome --kiosk --autoplay-policy=no-user-gesture-required "file:///C:/pad/naar/index.html"
```

Andere knoppen op de kast? Pas `TOETSEN` of `KNOPPEN_GAMEPAD` aan in `js/input.js`.
