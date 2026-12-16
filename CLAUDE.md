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

## Stand

Live: https://werwolf.178-104-194-16.sslip.io (Beamer: `/leitung`, Prüfung: `/health` muss `ok` liefern, `/erzaehler.json` listet Texte und vorhandene MP3s). Jeder Push auf `main` deployt automatisch über Coolify.

Fertig:

- Optik aus der Vorschau auf Beamer und Handy (Dorf, Porträts, Schriften)
- Erzähler mit 34 MP3s in `public/voices/` (ElevenLabs, Stimme „Tristan Medersburg“ `sx7WD8TJIOrk5RQOptDH`, `eleven_multilingual_v2`, Tempo 0,9); fehlt eine MP3, spricht der Browser
- Autopilot mit Pause (nur in `host.js`, über `host:action`)

Erzähltext ändern:

1. Text in `voices/texte.json` anpassen (Schlüssel = Dateiname).
2. Alten Clip `voices/mp3/<schlüssel>.mp3` löschen.
3. `npm run voices` erzeugt fehlende Clips und kopiert **alle** nach `public/voices/`. Braucht `.env` mit Key und Voice-ID. `voices/mp3/` liegt nur lokal: Auf einem anderen Rechner zuerst `public/voices/*.mp3` dorthin kopieren, sonst werden alle Clips kostenpflichtig neu erzeugt.
4. `texte.json` und `public/voices/` committen und auf `main` pushen.

**Nie während des Unterrichts pushen:** Das Deployment startet den Server neu und beendet laufende Spiele.

## Regeln

- Spielernamen immer über `textContent`/`h()` rendern, nie als HTML.
- Geheime Rollen nie über Bild, Text oder Erzähler verraten (z. B. nach dem Hinauswählen).
- `host.js` liest Ausgeschiedene aus den Ansagezeilen von `game.js` (`readNews`): Wer dort Texte ändert, muss beides anpassen.
- Schriften liegen lokal in `public/fonts/`, keine Google-Server einbinden (Datenschutz).
- `npm test` nach jeder Änderung an `game.js`. Bricht der Test unter Windows mit Node 24 ohne Meldung ab (Exit 127 / 0xC0000409), ist das ein Absturz von Node selbst: mit Node 22 testen, das läuft auch auf dem Server.
- Nicht während des Unterrichts pushen oder deployen – ein Neustart beendet laufende Spiele.
- Deployment: Dockerfile, Port 3000, Coolify, siehe README.
