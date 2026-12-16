# Nebelhain – Hinweise für Claude Code

Werwolf-Variante „Die Nacht von Nebelhain“ als Klassen-App. Lehrkraft am Beamer (`/leitung`), Schüler per Handy (`/`). Node.js + Express + Socket.IO, keine Datenbank. Sprache überall Deutsch, Du-Form für Spieler.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `game.js` | Komplette Spiellogik (Rollen, Nacht, Tag, Abstimmung, Nebelkarten, Vollmond, Siegbedingungen). Kein Netzwerk. |
| `server.js` | Socket.IO-Events, Räume, QR-Code, Aufräumen nach 4 h |
| `public/host.js` / `host.html` | Beamer-Ansicht |
| `public/player.js` / `index.html` | Handy-Ansicht |
| `public/common.js` | DOM-Helfer `h()` (nie innerHTML mit Spielernamen!) |
| `test/sim.js` | Bot-Simulation, `npm test` muss weiter durchlaufen |
| `vorschau/index.html` | Klickbare Design-Vorschau mit Dorf-Animation, Rollenbildern (SVG), Nebelarten, Erzähltexten – **Vorlage für Optik und Erzähler** |
| `voices/texte.json` | Alle Erzähltexte, Schlüssel = MP3-Name |
| `voices/generate.js` | Erzeugt MP3s mit ElevenLabs (Key in `.env`) |

## Offene Aufgaben (in dieser Reihenfolge)

1. **Optik aus der Vorschau übernehmen:** Dorf-SVG mit Tag/Nacht/Vollmond/Nebelarten in die Beamer-Ansicht, Rollen-Porträts (SVG-Funktionen aus `vorschau/index.html`) auf Rollenkarte, Morgen-Szene („verschwunden“) und Endtabelle. Vorschau-Schrift: Alegreya + Alegreya Sans (Google Fonts).
2. **Erzähler:** Zu jeder Phase passenden Text aus `voices/texte.json` am Beamer einblenden (Namen nur als Text ergänzen, nie vorlesen). MP3 aus `public/voices/` abspielen, wenn vorhanden; sonst Fallback auf Browser-`speechSynthesis` (de-DE). Button „Erzähler an/aus“ auf der Beamer-Ansicht.
3. **Autopilot:** Einstellung in der Lobby. Wenn an: nach Ende der Erzähler-Audio automatisch zur nächsten Phase; Diskussionstimer startet von selbst; nach Ablauf Abstimmung automatisch starten. „Pause“-Knopf für die Lehrkraft. Logik in `game.js` bleibt unverändert, Autopilot nur in `host.js` über die bestehenden `host:action`-Events.
4. `voices/mp3/*.mp3` nach `public/voices/` kopieren (Build-Schritt oder direkt im Repo).

## Regeln

- Spielernamen immer über `textContent`/`h()` rendern, nie als HTML.
- `npm test` nach jeder Änderung an `game.js`.
- Nicht während des Unterrichts deployen – ein Neustart beendet laufende Spiele.
- Deployment: Dockerfile, Port 3000, Coolify, siehe README.
