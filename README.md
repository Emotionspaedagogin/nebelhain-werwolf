# Die Nacht von Nebelhain – Werwolf für die Klasse

Eine Werwolf-Variante als Web-App. Die Lehrkraft leitet am Beamer, die Klasse spielt mit dem eigenen Handy. Beigetreten wird wie bei Kahoot: mit Spielcode oder QR-Code und einem Fantasienamen.

- **Bis 40 Spielende**, ausgelegt auf Klassen mit bis zu 32 Personen
- **Keine Anmeldung, keine Datenbank:** Namen und Spielstände liegen nur im Arbeitsspeicher. Ein Raum wird nach 4 Stunden ohne Aktivität gelöscht.
- **Die App steuert die Nacht:** Jede Person hat nachts eine Aufgabe auf dem Handy, damit niemand die eigene Rolle verrät. Wer nichts zu tun hat, gibt einen anonymen Verdacht ab.
- **Für 45 Minuten:** Tempo „Schnell“ (Vollmond jede 2. Nacht, 1:30 Min. Diskussion) und ein Knopf „Zeit ist um – aufdecken“

## Adressen

| Adresse | Für wen |
| --- | --- |
| `https://werwolf.178-104-194-16.sslip.io/` | Schülerinnen und Schüler (Beitreten) |
| `https://werwolf.178-104-194-16.sslip.io/leitung` | Lehrkraft (Beamer-Ansicht) |

## Ablauf im Unterricht

1. Lehrkraft öffnet `/leitung` am Beamer und klickt **Spielraum erstellen**.
2. Die Klasse scannt den QR-Code und wählt einen Fantasienamen (Button „Zufall“ hilft).
3. Ggf. Tempo **Schnell für 45 Min.** wählen, dann **Spiel starten**.
4. Alle schauen ihre Rolle geheim an, danach **Erste Nacht beginnen**.
5. Die Nacht läuft automatisch auf den Handys. Der Morgen erscheint, sobald alle fertig sind; „Weiter“ überspringt Handys, die hängen.
6. Tag: Nebelkarte (ab Tag 2) → Timer → **Abstimmung starten**. Die Abstimmung schließt automatisch, wenn alle gewählt haben.
7. Am Ende sehen alle sämtliche Rollen. **Neue Runde mit denselben Leuten** behält Code und Namen.

Unter „Nur für dich“ kann die Lehrkraft alle Rollen sehen – nur am eigenen Bildschirm, nicht am Beamer.

## Rollen (verteilt automatisch nach Gruppengröße)

| Rolle | Lager | Ab | Fähigkeit |
| --- | --- | --- | --- |
| Werwolf | Wölfe | 6 | Wählt nachts mit dem Rudel ein Opfer |
| Nebelwolf | Wölfe | 8 | Einmal: Die Rolle des Opfers bleibt geheim |
| Alphawolf | Wölfe | 12 | Einmal: beißt statt tötet, das Opfer wird Werwolf |
| Seherin | Dorf | 6 | Erfährt nachts, ob jemand Wolf ist (Vollmond: genaue Rolle) |
| Kräuterhexe | Dorf | 6 | Je einmal Heiltrank und Gifttrank |
| Laternenwächterin | Dorf | 8 | Schützt nachts eine Person (nicht bei Vollmond) |
| Fährmann | Dorf | 10 | Nimmt beim Ausscheiden jemanden mit |
| Glöckner | Dorf | 12 | Einmal: startet eine Abstimmung neu, deckt sich dabei auf |
| Irrlicht | allein | 12 | Gewinnt, wenn es hinausgewählt wird |
| Totengräberin | Dorf | 14 | Erfährt die geheime Rolle der Hinausgewählten |
| Dorfbewohner | Dorf | 6 | Keine Fähigkeit |

Etwa jede vierte Person ist ein Wolf (bei 32 Personen: 8 Wölfe). Wer nachts stirbt, wird mit Rolle aufgedeckt. Wer hinausgewählt wird, nimmt die Rolle mit ins Grab.

## Deployment mit Coolify (Hetzner)

Die App ist ein einzelner Docker-Container auf Port **3000** mit WebSockets.

1. In Coolify: **+ New Resource → Private Repository (with GitHub App)** und dieses Repository wählen, Branch `main`.
2. **Build Pack: Dockerfile**. Coolify erkennt die `Dockerfile` im Hauptordner.
3. **Ports Exposes: `3000`**.
4. **Domains:** `https://werwolf.178-104-194-16.sslip.io` ist eingetragen. Für eine eigene Domain: hier ersetzen. Vorher beim Domain-Anbieter einen DNS-A-Record auf die IP des Hetzner-Servers setzen. Das HTTPS-Zertifikat holt Coolify automatisch.
5. **Deploy**. Danach `https://werwolf.178-104-194-16.sslip.io/health` öffnen – es muss `ok` erscheinen.
6. Optional: **Auto Deploy** aktivieren, dann wird jeder Push nach `main` automatisch ausgerollt.

Wichtig: Nur **eine Instanz** laufen lassen (kein Skalieren auf mehrere Container), weil die Spielräume im Arbeitsspeicher liegen. Ein Neustart oder Re-Deploy beendet laufende Spiele, also nicht während des Unterrichts deployen.

Umgebungsvariablen (optional):

| Variable | Standard | Bedeutung |
| --- | --- | --- |
| `PORT` | `3000` | Port im Container |
| `MIN_PLAYERS` | `6` | Mindestzahl zum Starten (zum Testen z. B. `3`) |

## Erzähler und Autopilot

- **Erzähler:** Zu jeder Szene erscheint am Beamer ein Text aus `voices/texte.json` und wird vorgelesen. Liegt eine passende MP3 in `public/voices/`, wird sie abgespielt, sonst spricht die deutsche Stimme des Browsers. Namen werden nie vorgelesen. Der Knopf „Erzähler: an/aus“ steht unter der Bühne.
- **Autopilot:** In der Lobby unter „Einstellungen“ einschalten. Dann geht es nach dem Erzähler von selbst weiter, der Diskussionstimer startet automatisch und nach Ablauf beginnt die Abstimmung. „Pause“ hält Erzähler, Timer und Autopilot an. Nacht, Abstimmung und Fährmann warten auf die Handys; hängt eines, hilft der Knopf zum Überspringen.

Eigene Erzählerstimme mit ElevenLabs erzeugen (Node 20.6 oder neuer):

```bash
cp .env.example .env   # API-Key und Voice-ID eintragen
npm run voices         # erzeugt fehlende MP3s und kopiert sie nach public/voices/
npm run voices:copy    # nur kopieren, wenn die MP3s schon in voices/mp3/ liegen
```

Danach `public/voices/` mit einchecken, damit die Dateien beim Deployment dabei sind.

## Lokal starten und testen

```bash
npm install
npm start            # http://localhost:3000 und http://localhost:3000/leitung
npm test             # simuliert über 50 komplette Partien mit 6 bis 40 Bots
```
