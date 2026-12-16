'use strict';
// Erzeugt aus voices/texte.json fertige MP3-Clips mit ElevenLabs.
// Aufruf:  npm run voices  (Schlüssel stehen in .env, siehe .env.example)
// Nur einzelne Clips:  npm run voices -- nacht_1  (ohne Kopieren nach public/voices/)
// Bereits vorhandene Clips werden übersprungen (löschen = neu erzeugen).
const fs = require('fs');
const path = require('path');

const KEY = process.env.ELEVENLABS_API_KEY;
const VOICE = process.env.ELEVENLABS_VOICE_ID;
const MODEL = process.env.ELEVENLABS_MODEL || 'eleven_multilingual_v2';
if (!KEY || !VOICE) {
  console.error('Bitte ELEVENLABS_API_KEY und ELEVENLABS_VOICE_ID setzen (z. B. in .env).');
  process.exit(1);
}

const texte = JSON.parse(fs.readFileSync(path.join(__dirname, 'texte.json'), 'utf8'));
const only = process.argv.slice(2);
const unknown = only.filter((k) => !texte[k]);
if (unknown.length) { console.error('Unbekannte Clips:', unknown.join(', ')); process.exit(1); }
const out = path.join(__dirname, 'mp3');
fs.mkdirSync(out, { recursive: true });

(async () => {
  let chars = 0;
  for (const [key, text] of Object.entries(texte)) {
    if (key.startsWith('_') || (only.length && !only.includes(key))) continue;
    const file = path.join(out, `${key}.mp3`);
    if (fs.existsSync(file)) { console.log('übersprungen', key); continue; }
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}?output_format=mp3_44100_96`, {
      method: 'POST',
      headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        model_id: MODEL,
        voice_settings: { stability: 0.55, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true, speed: 0.9 },
      }),
    });
    if (!res.ok) { console.error('Fehler bei', key, res.status, await res.text()); process.exit(1); }
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    chars += text.length;
    console.log('erzeugt', key, `(${text.length} Zeichen)`);
  }
  console.log(`Fertig. ${chars} Zeichen verbraucht.`);
  if (!only.length) require('./copy');
})();
