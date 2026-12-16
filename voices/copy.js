'use strict';
// Kopiert voices/mp3/*.mp3 nach public/voices/, damit der Beamer sie abspielen kann.
// Aufruf: npm run voices:copy (läuft nach "npm run voices" automatisch)
const fs = require('fs');
const path = require('path');

const from = path.join(__dirname, 'mp3');
const to = path.join(__dirname, '..', 'public', 'voices');
const files = fs.existsSync(from) ? fs.readdirSync(from).filter((f) => f.endsWith('.mp3')) : [];
if (files.length) fs.mkdirSync(to, { recursive: true });
for (const f of files) fs.copyFileSync(path.join(from, f), path.join(to, f));
console.log(files.length ? `${files.length} MP3s nach public/voices/ kopiert.` : 'Keine MP3s in voices/mp3/ gefunden – zuerst "npm run voices" ausführen.');
