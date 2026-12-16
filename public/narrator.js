/* global store */
// Erzähler: zeigt Texte aus voices/texte.json und spricht sie (MP3, sonst Browser-Stimme).
// Es werden nur die festen Texte gesprochen, nie Spielernamen.
window.Narrator = (() => {
  const STORE = 'nebelhain-erzaehler';
  const PAUSE_MS = 700; // Pause zwischen zwei Texten
  let texts = {};
  let mp3 = new Set();
  let enabled = store.get(STORE) !== false;
  let job = null; // { keys, i, onText, onDone, finished, paused, muted }
  let token = 0;
  let timer = null;
  let audio = null;
  let utterance = null; // Referenz halten, sonst verliert Chrome das onend-Ereignis
  let voice = null;

  const synth = window.speechSynthesis;
  function pickVoice() {
    const de = synth.getVoices().filter((v) => /^de/i.test(v.lang));
    voice = de.find((v) => /google|neural|natural/i.test(v.name)) || de[0] || null;
  }
  if (synth) { pickVoice(); synth.addEventListener('voiceschanged', pickVoice); }

  const ready = fetch('/erzaehler.json')
    .then((r) => r.json())
    .then((d) => { texts = d.texte; mp3 = new Set(d.mp3); })
    .catch(() => { /* ohne Texte läuft das Spiel stumm weiter */ });

  // Browser erlauben Ton erst nach einem Klick auf die Seite.
  const mayPlay = () => !navigator.userActivation || navigator.userActivation.hasBeenActive;
  const readTime = (text) => 2500 + text.length * 45;

  function halt() {
    token += 1;
    clearTimeout(timer);
    if (audio) { audio.pause(); audio = null; }
    utterance = null;
    if (synth) synth.cancel();
  }

  function speak(text, t, next) {
    if (!synth) { timer = setTimeout(next, readTime(text)); return; }
    // Satzweise sprechen: Chrome bricht lange Texte sonst ab.
    const parts = text.match(/[^.!?]+[.!?]*\s*/g) || [text];
    let i = 0;
    const part = () => {
      if (t !== token) return;
      clearTimeout(timer);
      if (i >= parts.length) { next(); return; }
      const s = parts[i++];
      let over = false;
      const go = () => { if (!over) { over = true; part(); } };
      utterance = new SpeechSynthesisUtterance(s);
      utterance.lang = 'de-DE';
      utterance.rate = 0.92;
      utterance.pitch = 0.85;
      if (voice) utterance.voice = voice;
      utterance.onend = go;
      utterance.onerror = () => { if (t === token && !over) { clearTimeout(timer); timer = setTimeout(go, s.length * 45); } };
      timer = setTimeout(go, 5000 + s.length * 130); // falls der Browser kein Ende meldet
      synth.speak(utterance);
    };
    part();
  }

  function playMp3(key, text, t, next) {
    const a = new Audio(`/voices/${encodeURIComponent(key)}.mp3`);
    audio = a;
    let failed = false;
    const fallback = () => { if (t === token && !failed) { failed = true; audio = null; speak(text, t, next); } };
    a.onended = next;
    a.onerror = fallback;
    a.play().catch(fallback);
  }

  function step() {
    halt();
    const j = job;
    while (j.i < j.keys.length && !texts[j.keys[j.i]]) j.i += 1;
    if (j.i >= j.keys.length) { j.finished = true; j.onDone(); return; }
    const key = j.keys[j.i];
    const text = texts[key];
    j.onText(text);
    const t = token;
    const next = () => {
      if (t !== token) return;
      halt();
      timer = setTimeout(() => { j.i += 1; step(); }, PAUSE_MS);
    };
    j.muted = enabled && !mayPlay();
    if (!enabled || j.muted) timer = setTimeout(next, readTime(text));
    else if (mp3.has(key)) playMp3(key, text, t, next);
    else speak(text, t, next);
  }

  // Nach dem Neuladen der Seite: Sobald geklickt wird, mit Ton weitererzählen.
  document.addEventListener('click', () => {
    if (job && job.muted && !job.finished && !job.paused && enabled) step();
  });

  return {
    get enabled() { return enabled; },
    get needsClick() { return enabled && !mayPlay(); },
    play(keys, { onText, onDone }) {
      halt();
      const j = { keys, i: 0, onText, onDone };
      job = j;
      ready.then(() => { if (job === j && !j.paused) step(); });
    },
    stop() { halt(); job = null; },
    pause() { if (job && !job.finished) { halt(); job.paused = true; } },
    resume() { if (job && job.paused) { job.paused = false; step(); } },
    setEnabled(on) {
      enabled = on;
      store.set(STORE, on);
      if (!job || job.paused) return;
      if (!job.finished) step();
      else if (on && job.keys.length) {
        // Schon fertig: letzten Text noch einmal vorlesen, ohne den Ablauf erneut auszulösen.
        job = { keys: job.keys.slice(-1), i: 0, onText: job.onText, onDone() {} };
        step();
      } else halt();
    },
  };
})();
