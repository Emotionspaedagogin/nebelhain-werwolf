# Nebelhain – Hinweise für Claude Code

Werwolf-Variante „Die Nacht von Nebelhain“ als Klassen-App. Lehrkraft am Beamer (`/leitung`), Schüler per Handy (`/`). Node.js + Express + Socket.IO, keine Datenbank. Sprache überall Deutsch, Du-Form für Spieler.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `game.js` | Komplette Spiellogik (Rollen, Nacht, Tag, Abstimmung, Nebelkarten, Vollmond, Siegbedingungen). Kein Netzwerk. |
| `server.js` | Socket.IO-Events, Räume, QR-Code, Aufräumen nach 4 h |
| `public/host.js` / `host.html` | Beamer-Ansicht |
| `public/player.js` / `index.html` | Handy-Ansicht |
| `public/village.js` | Dorf-SVG mit Tag/Nacht/Vollmond/Nebelarten (`createVillage`, `FOG_LOOK`) |
| `public/portraits.js` | Rollen-Porträts (`portrait`, `rolesGrid`); geheime Rollen immer als neutrale Gestalt |
| `public/narrator.js` | Erzähler: MP3, sonst `speechSynthesis` |
| `public/common.js` | DOM-Helfer `h()` (nie innerHTML mit Spielernamen!) |
| `test/sim.js` | Bot-Simulation, `npm test` muss weiter durchlaufen |
| `vorschau/index.html` | Klickbare Design-Vorschau mit Dorf-Animation, Rollenbildern (SVG), Nebelarten, Erzähltexten – **Vorlage für Optik und Erzähler** |
| `voices/texte.json` | Alle Erzähltexte, Schlüssel = MP3-Name |
| `voices/generate.js` | Erzeugt MP3s mit ElevenLabs (Key in `.env`), `npm run voices` |
| `voices/copy.js` | Kopiert MP3s nach `public/voices/`, `npm run voices:copy` |

## Offene Aufgaben

1. **MP3s erzeugen:** `.env` anlegen, `npm run voices` ausführen, `public/voices/` einchecken. Bis dahin spricht die Browser-Stimme.

Erledigt: Optik aus der Vorschau, Erzähler, Autopilot (nur in `host.js`, über `host:action`), Kopierschritt für MP3s.

## Regeln

- Spielernamen immer über `textContent`/`h()` rendern, nie als HTML.
- Geheime Rollen nie über Bild, Text oder Erzähler verraten (z. B. nach dem Hinauswählen).
- `host.js` liest Ausgeschiedene aus den Ansagezeilen von `game.js` (`readNews`): Wer dort Texte ändert, muss beides anpassen.
- Schriften liegen lokal in `public/fonts/`, keine Google-Server einbinden (Datenschutz).
- `npm test` nach jeder Änderung an `game.js`.
- Nicht während des Unterrichts deployen – ein Neustart beendet laufende Spiele.
- Deployment: Dockerfile, Port 3000, Coolify, siehe README.
