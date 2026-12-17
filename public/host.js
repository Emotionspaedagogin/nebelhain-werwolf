/* global io, h, mount, brand, store */
(() => {
  const app = document.getElementById('app');
  const socket = io({ transports: ['websocket', 'polling'] });
  const SESSION = 'nebelhain-host';
  const { Narrator, portrait, rolesGrid, createVillage, FOG_LOOK } = window;
  let state = null;
  let ui = null; // festes Gerüst der Beamer-Ansicht, siehe buildShell()
  let showSecret = false;
  let offline = false;
  let clockOffset = 0;
  let beeped = false;

  const act = (type, extra) => socket.emit('host:action', { type, ...(extra || {}) });
  const inGame = () => !!state && !['lobby', 'end'].includes(state.phase);

  socket.on('connect', () => {
    offline = false;
    const s = store.get(SESSION);
    if (s && s.code && s.hostToken) {
      socket.emit('host:resume', s, (res) => { if (res && res.error) { store.del(SESSION); state = null; render(); } });
    } else render();
  });
  socket.on('disconnect', () => { offline = true; render(); });
  socket.on('state', (s) => {
    if (state && state.timerEnd !== s.timerEnd) beeped = false;
    state = s;
    clockOffset = s.now - Date.now();
    render();
  });

  function createGame() {
    socket.emit('host:create', {}, (res) => {
      store.set(SESSION, { code: res.code, hostToken: res.hostToken });
    });
  }

  function newRoom() {
    if (!confirm('Ganz neues Spiel mit neuem Code?')) return;
    store.del(SESSION);
    location.reload();
  }

  function joinUrl() { return `${location.origin}/?code=${state.code}`; }

  // ---------- Timer ----------
  function secondsLeft() {
    if (!state || state.phase !== 'day') return null;
    if (state.timerEnd) return Math.max(0, Math.ceil((state.timerEnd - (Date.now() + clockOffset)) / 1000));
    if (state.timerLeft != null) return state.timerLeft;
    return state.discussion;
  }
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  function beep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.35, 0.7].forEach((t) => {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.frequency.value = 660; o.connect(g); g.connect(ctx.destination);
        g.gain.setValueAtTime(0.25, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.3);
        o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.3);
      });
    } catch { /* kein Ton möglich */ }
  }
  setInterval(() => {
    if (ui) {
      const info = autopilotTick();
      ui.auto.textContent = info;
      ui.auto.classList.toggle('hidden', !info);
    }
    const el = document.getElementById('timer');
    const s = secondsLeft();
    if (!el || s == null) return;
    el.textContent = fmt(s);
    el.classList.toggle('low', s <= 15);
    if (state.timerEnd && s === 0 && !beeped) { beeped = true; beep(); }
  }, 250);

  // ---------- Was ist passiert? ----------
  // Der Server nennt Ausgeschiedene nur in den Ansagezeilen. Hier werden sie wieder den Personen zugeordnet.
  function readNews() {
    const lines = (state.announcement && state.announcement.lines) || [];
    const dead = state.players.filter((p) => !p.alive);
    const fallen = [];
    const rest = [];
    for (const line of lines) {
      const night = dead.find((p) => line.startsWith(`${p.name} wurde tot aufgefunden.`));
      const voted = dead.find((p) => line.startsWith(`${p.name} wurde vom Dorf hinausgewählt.`));
      const ferry = dead.find((p) => line.includes(` nimmt ${p.name} mit über den Fluss.`));
      if (night) fallen.push({ p: night, how: 'night', veiled: line.includes('im Nebel verhüllt') });
      else if (voted) fallen.push({ p: voted, how: 'vote' });
      else {
        if (ferry) fallen.push({ p: ferry, how: 'ferry' });
        rest.push(line);
      }
    }
    return { fallen, rest, ofNight: fallen.filter((f) => f.how === 'night'), voted: fallen.some((f) => f.how === 'vote') };
  }

  const isBell = (v) => !!(v && v.notice && v.notice.startsWith('Die Glocke läutet'));

  // ---------- Erzähler ----------
  let scene = null; // { id, start, doneAt, timerSeen, zeroAt, lastStep }
  let said = new Set(); // Ergebnisse, die schon erzählt wurden (z. B. vor dem Fährmann)
  let introDone = false;

  const any = (...keys) => keys[Math.floor(Math.random() * keys.length)];

  function sceneId(s) {
    const v = s.vote;
    return [s.phase, s.night, s.day, v ? `${v.part}${v.runoff ? 'stich' : ''}${isBell(v) ? 'glocke' : ''}` : ''].join('|');
  }

  function nightKey(s) {
    // Öffentlich ausgeschiedene Rollen nicht mehr als handelnd erzählen.
    const gone = (role) => s.players.some((p) => !p.alive && p.role === role);
    if (s.vollmond) return gone('Seherin') ? 'vollmond_2' : any('vollmond_1', 'vollmond_2');
    if (s.night === 1) return 'nacht_1';
    const both = s.players.length >= 8 && !gone('Seherin') && !gone('Laternenwächterin');
    return both ? any('nacht_1', 'nacht_2', 'nacht_3') : any('nacht_1', 'nacht_3');
  }

  function wasFullMoon(s) {
    return s.settings.vollmond && s.night % (s.settings.tempo === 'schnell' ? 2 : 3) === 0;
  }

  function resultKeys(s) {
    const title = (s.announcement && s.announcement.title) || '';
    const tag = `${s.night}|${s.day}|${title}`;
    if (said.has(tag)) return [];
    said.add(tag);
    const news = readNews();
    if (!title.startsWith('Morgen')) return [news.voted ? 'urteil' : 'urteil_niemand'];
    const dead = news.ofNight;
    if (!dead.length) return ['morgen_niemand'];
    if (dead.length === 1) return [dead[0].veiled ? 'morgen_verhuellt' : any('morgen_tot_1', 'morgen_tot_2')];
    return [dead.length === 2 && wasFullMoon(s) ? 'morgen_zwei' : 'morgen_mehrere'];
  }

  function narration(s) {
    switch (s.phase) {
      case 'lobby': return ['lobby'];
      case 'roles': {
        const keys = introDone ? [] : ['intro'];
        introDone = true;
        return [...keys, any('rollen_1', 'rollen_2')];
      }
      case 'night': return [nightKey(s)];
      case 'morning':
      case 'voteResult': return resultKeys(s);
      case 'day': return [s.card ? `nebel_${s.card.id}` : 'tag'];
      case 'vote':
        if (isBell(s.vote)) return ['glocke'];
        if (s.vote.runoff) return ['stichwahl'];
        return s.vote.part === 2 ? [...resultKeys(s), 'abstimmung'] : ['abstimmung'];
      case 'ferry': return [...resultKeys(s), 'faehrmann'];
      case 'end': return [{ dorf: 'sieg_dorf', wolf: 'sieg_woelfe', solo: 'sieg_irrlicht', zeit: 'zeit_um' }[s.winner]];
      default: return [];
    }
  }

  function enterScene(id) {
    const sc = { id, start: Date.now(), doneAt: null, timerSeen: false, zeroAt: null, lastStep: 0 };
    scene = sc;
    if (state.phase === 'lobby') said = new Set();
    const keys = narration(state);
    if (!keys.length) { sc.doneAt = Date.now(); return; } // nach dem Fährmann: letzter Text bleibt stehen
    Narrator.play(keys, {
      onText: (text) => {
        if (!ui) return;
        ui.narrText.textContent = text;
        ui.narrHint.classList.toggle('hidden', !Narrator.needsClick);
      },
      onDone: () => { sc.doneAt = Date.now(); },
    });
  }

  // ---------- Autopilot ----------
  // Drückt nur dieselben Knöpfe wie die Lehrkraft (host:action). Nacht, Abstimmung und Fährmann beendet der Server selbst.
  const AUTO_KEY = 'nebelhain-autopilot';
  let auto = store.get(AUTO_KEY) === true;
  let autoPaused = false;
  // Aktion und Mindestdauer in Sekunden, damit alle ihre Rolle bzw. das Ergebnis lesen können.
  const AUTO_NEXT = { roles: ['firstNight', 30], morning: ['startDay', 10], voteResult: ['startNight', 10] };

  function autoAct(type, extra) {
    if (Date.now() - scene.lastStep < 5000) return; // schon gesendet, Antwort abwarten
    scene.lastStep = Date.now();
    act(type, extra);
  }

  function autopilotTick() {
    if (!auto || !inGame() || !scene) return '';
    if (offline) return 'Autopilot wartet auf Verbindung';
    if (autoPaused) return 'Autopilot pausiert';
    const now = Date.now();
    const next = AUTO_NEXT[state.phase];
    if (next && scene.doneAt) {
      const left = Math.ceil((Math.max(scene.doneAt + 2000, scene.start + next[1] * 1000) - now) / 1000);
      if (left > 0) return `Weiter in ${left} s`;
      autoAct(next[0]);
    } else if (state.phase === 'day') {
      if (state.timerEnd) {
        scene.timerSeen = true;
        if (secondsLeft() > 0) scene.zeroAt = null;
        else {
          scene.zeroAt = scene.zeroAt || now;
          if (now - scene.zeroAt > 2000) autoAct(state.card && state.card.id === 'fest' ? 'startNight' : 'startVote');
        }
      } else if (!scene.timerSeen && state.timerLeft == null && scene.doneAt) autoAct('timer', { run: true });
    }
    return 'Autopilot an';
  }

  function toggleAutoPause() {
    autoPaused = !autoPaused;
    if (autoPaused) {
      Narrator.pause();
      if (state.phase === 'day' && state.timerEnd) act('timer', { run: false });
    } else {
      Narrator.resume();
      if (scene.doneAt) scene.doneAt = Date.now();
      if (state.phase === 'day' && !state.timerEnd && state.timerLeft != null) act('timer', { run: true });
    }
    render();
  }

  // ---------- Seitenleiste ----------
  function sidebar() {
    const s = state;
    const canMute = s.phase === 'day' || s.phase === 'vote';
    const gone = s.phase === 'lobby' ? s.players.filter((p) => p.connected === false) : [];
    return [
      brand('Spielleitung'),
      h('div', { class: 'card center' },
        h('h3', null, 'Spielcode'),
        h('div', { class: 'join-code' }, s.code),
        s.phase === 'lobby' ? h('p', { class: 'join-url', style: 'margin-top:10px' }, joinUrl()) : null,
        s.phase === 'lobby' ? h('button', { class: 'ghost block', style: 'margin-top:10px', onclick: newRoom }, 'Neuer Raum') : null),
      h('div', { class: 'card' },
        h('h3', null, `Im Dorf (${s.players.filter((p) => p.alive).length} lebend / ${s.players.length})`),
        canMute && s.card && s.card.id === 'still' ? h('p', { class: 'small muted' }, 'Stiller Morgen: Tippe auf einen Namen, um die Stimme zu entziehen.') : null,
        h('div', { class: 'players-grid' }, s.players.map((p) => h('span', {
          class: 'pill' + (p.alive ? '' : ' dead'),
          style: canMute && p.alive ? 'cursor:pointer' : null,
          title: canMute ? 'Stimme entziehen/zurückgeben' : null,
          onclick: canMute && p.alive ? () => act('mute', { id: p.id }) : null,
        },
        h('span', { class: 'dot' + (p.connected ? '' : ' off') }),
        p.name,
        p.muted ? ' 🔇' : null,
        p.role ? h('span', { class: 'muted small' }, `· ${p.role}`) : null,
        s.phase === 'lobby' ? h('button', { class: 'x', title: 'Entfernen', onclick: () => { if (confirm(`${p.name} entfernen?`)) act('kick', { id: p.id }); } }, '×') : null))),
        gone.length ? h('button', { class: 'ghost block', style: 'margin-top:10px', onclick: () => gone.forEach((p) => act('kick', { id: p.id })) }, 'Offline-Spieler entfernen') : null),
      inGame() ? secretBox() : null,
      inGame() ? h('div', { class: 'card' },
        h('h3', null, 'Notfall'),
        h('div', { class: 'controls' },
          h('button', { class: 'ghost', onclick: () => { if (confirm('Spiel jetzt beenden und alle Rollen aufdecken?')) act('timeUp'); } }, 'Zeit ist um – aufdecken'),
          h('button', { class: 'ghost', onclick: () => { if (confirm('Spiel abbrechen? Alle bleiben im Raum, die Rollen werden verworfen.')) act('abort'); } }, 'Abbrechen'))) : null,
    ];
  }

  function secretBox() {
    return h('div', { class: 'card secret' },
      h('h3', null, 'Nur für dich'),
      showSecret
        ? [h('table', null, state.secret.map((r) => h('tr', { style: r.alive ? null : 'opacity:.5' }, h('td', null, r.name), h('td', null, r.role + (r.bitten ? ' (gebissen)' : ''))))),
          h('button', { class: 'ghost block', style: 'margin-top:8px', onclick: () => { showSecret = false; render(); } }, 'Rollen verbergen')]
        : h('button', { class: 'ghost block', onclick: () => { if (confirm('Rollen anzeigen? Achtung: nicht, solange der Beamer läuft!')) { showSecret = true; render(); } } }, 'Rollen anzeigen (nicht am Beamer!)'));
  }

  // ---------- Bühne: Dorf + Einblendungen ----------
  function villageLook(s, news) {
    const cardLook = (s.card && FOG_LOOK[s.card.id]) || {};
    switch (s.phase) {
      case 'lobby': return { time: 'dusk', fog: 0.3 };
      case 'roles': return { time: 'dusk', fog: 0.4 };
      case 'night': return s.vollmond ? { time: 'night', fog: 0.5, moon: 'full' } : { time: 'night', fog: 0.6 };
      case 'morning': return { time: 'dawn', fog: 0.45, crowd: true, gap: news.fallen.length > 0 };
      case 'day': return { time: 'day', fog: 0.2, crowd: true, ...cardLook };
      case 'vote': return { time: 'day', fog: 0.25, crowd: true, ...cardLook, ring: isBell(s.vote) };
      case 'voteResult': return { time: 'dusk', fog: 0.75 };
      case 'ferry': return { time: 'dusk', fog: 0.65 };
      case 'end': return {
        dorf: { time: 'dawn', fog: 0.1, crowd: true },
        wolf: { time: 'night', fog: 0.5, moon: 'full' },
        solo: { time: 'night', fog: 0.35 },
        zeit: { time: 'dawn', fog: 0.3, crowd: true },
      }[s.winner];
      default: return {};
    }
  }

  function stageTitle(s, news) {
    switch (s.phase) {
      case 'lobby': return 'Willkommen in Nebelhain';
      case 'roles': return 'Das Schicksal wird verteilt';
      case 'night': return s.vollmond ? 'Vollmond über Nebelhain' : s.night === 1 ? 'Die erste Nacht' : `Nacht ${s.night}`;
      case 'morning': {
        const n = news.ofNight.length;
        return n === 0 ? 'Alle sind am Brunnen' : n === 1 ? 'Jemand fehlt am Brunnen' : `${n} Plätze am Brunnen bleiben leer`;
      }
      case 'day': return s.card ? 'Der Nebel zieht auf' : 'Wer ist der Wolf?';
      case 'vote': return s.vote.runoff ? 'Stichwahl' : s.vote.absolute ? `Das Dorf richtet – Abstimmung ${s.vote.part} von 2` : 'Das Dorf richtet';
      case 'voteResult': return news.voted ? 'Das Dorf hat entschieden' : 'Niemand muss gehen';
      case 'ferry': return 'Der Fährmann legt ab';
      case 'end': return s.announcement.title;
      default: return '';
    }
  }

  const PHASE_LABEL = { lobby: 'Beitreten', roles: 'Rollen ziehen', morning: 'Morgen', vote: 'Abstimmung', voteResult: 'Urteil', ferry: 'Fährmann', end: 'Ende' };
  const label = (s) => PHASE_LABEL[s.phase] || (s.phase === 'night' ? `Nacht ${s.night}` : `Tag ${s.day}`);

  const textLines = (lines) => (lines.length ? h('div', { class: 'stage-lines' }, lines.map((l) => h('p', null, l))) : null);

  function person(name, role, id, { stamp, walk } = {}) {
    return h('div', { class: 'victim' + (walk ? ' walk' : '') },
      h('div', { class: 'vpic' }, portrait(role, id), stamp ? h('div', { class: 'stamp' }, stamp) : null),
      h('p', null, `${name} · ${role || 'Rolle geheim'}`));
  }
  const STAMP = { night: 'verschwunden', ferry: 'über den Fluss' };
  const fallenPeople = (fallen) => fallen.map((f) => person(f.p.name, f.p.role, f.p.id, { stamp: STAMP[f.how], walk: f.how === 'vote' }));
  const row = (people) => (people.length ? h('div', { class: 'victims' }, people) : null);

  function progressBox(text, { done, total }) {
    return h('div', { class: 'box' },
      h('b', null, text),
      h('div', { class: 'progress' }, h('div', { style: `width:${Math.round((done / Math.max(1, total)) * 100)}%` })));
  }

  function stageBody(s, news) {
    switch (s.phase) {
      case 'lobby':
        return h('div', { class: 'join' },
          h('div', { class: 'box join-qr' },
            h('img', { class: 'qr', alt: 'QR-Code zum Beitreten', src: `/qr?text=${encodeURIComponent(joinUrl())}` }),
            h('div', { class: 'join-code' }, s.code)),
          h('div', { class: 'box join-names' },
            h('p', null, `QR-Code scannen oder ${location.host} öffnen und den Code eingeben. Wählt einen Fantasienamen – keine echten Namen.`),
            h('b', null, `${s.players.length} im Dorf`),
            h('div', { class: 'names' }, s.players.map((p) => h('span', { class: 'nm' }, p.name)))));
      case 'roles':
        return [
          h('div', { class: 'deck' }, s.players.map((_, i) => h('div', { class: 'cb', style: `animation-delay:${(i * 0.08).toFixed(2)}s` }))),
          textLines(s.announcement.lines)];
      case 'night': {
        const p = s.nightProgress;
        return [progressBox(`${p.done} von ${p.total} Handys fertig`, p), textLines(s.announcement.lines)];
      }
      case 'morning':
      case 'voteResult':
        return [row(fallenPeople(news.fallen)), textLines(news.rest)];
      case 'day':
        return [
          h('div', { class: 'day-row' },
            h('div', { id: 'timer', class: 'timer' }, fmt(secondsLeft() || 0)),
            s.card ? h('div', { class: 'ncard' }, h('h4', null, s.card.title), h('p', null, s.card.text)) : null),
          textLines(s.announcement.lines)];
      case 'vote': {
        const v = s.vote;
        const shown = v.tally ? v.tally.filter((t) => t.n > 0).sort((a, b) => b.n - a.n) : [];
        const max = Math.max(1, ...shown.map((t) => t.n));
        // Bei „Zwei Wege“ steht hier noch das Ergebnis der ersten Abstimmung.
        const first = v.part === 2 && !v.runoff && !isBell(v) ? s.announcement.lines : [];
        return [
          v.notice ? h('div', { class: 'notice' }, v.notice) : null,
          textLines(first),
          progressBox(`${v.progress.done} von ${v.progress.total} Stimmen abgegeben${v.absolute ? ' – nötig ist mehr als die Hälfte' : ''}`, v.progress),
          v.secret
            ? textLines(['Dichter Nebel: Die Stimmen bleiben bis zum Ende geheim.'])
            : h('div', { class: 'bars' + (shown.length > 6 ? ' two' : '') }, shown.map((t) =>
              h('div', { class: 'bar' }, h('span', null, t.name), h('span', { class: 'track' }, h('span', { class: 'fill', style: `width:${(t.n / max) * 100}%` })), h('span', null, String(t.n)))))];
      }
      case 'ferry':
        return [
          row([person(s.ferryBy || '?', 'Fährmann'), ...fallenPeople(news.fallen.filter((f) => f.p.name !== s.ferryBy))]),
          textLines(['Der Fährmann wählt jetzt auf dem Handy, wen er mit über den Fluss nimmt …', ...news.rest])];
      case 'end': return textLines(s.announcement.lines);
      default: return null;
    }
  }

  // ---------- Knöpfe und Karten unter der Bühne ----------
  function mainButtons(s) {
    const big = (text, type) => h('button', { class: 'big', onclick: () => act(type) }, text);
    const ghost = (text, type) => h('button', { class: 'ghost', onclick: () => act(type) }, text);
    switch (s.phase) {
      case 'lobby': {
        const enough = s.players.length >= s.minPlayers;
        return h('button', { class: 'big', disabled: !enough, onclick: () => act('start') }, enough ? `Spiel starten (${s.players.length} Personen)` : `Warte auf Mitspielende (mind. ${s.minPlayers})`);
      }
      case 'roles': return big('Erste Nacht beginnen', 'firstNight');
      case 'night': return ghost('Weiter (Fehlende überspringen)', 'forceNight');
      case 'morning': return big('Tag beginnen', 'startDay');
      case 'day': {
        const running = !!s.timerEnd;
        return [
          s.card && s.card.id === 'fest' ? big('Laternenfest vorbei – Nacht beginnen', 'startNight') : big('Abstimmung starten', 'startVote'),
          h('button', { class: 'ghost', onclick: () => act('timer', { run: !running }) }, running ? 'Timer anhalten' : 'Timer starten'),
          ghost('Timer zurücksetzen', 'timerReset')];
      }
      case 'vote': return ghost('Abstimmung jetzt schließen', 'closeVote');
      case 'voteResult': return big('Nacht beginnen', 'startNight');
      case 'ferry': return ghost('Überspringen', 'skipFerry');
      case 'end': return [
        big('Neue Runde mit denselben Leuten', 'newGame'),
        h('button', { class: 'ghost', onclick: newRoom }, 'Neuer Raum')];
      default: return null;
    }
  }

  function controls(s) {
    const on = Narrator.enabled;
    return h('div', { class: 'controls' },
      mainButtons(s),
      h('span', { class: 'spacer' }),
      auto && inGame() ? h('button', { class: 'ghost', onclick: toggleAutoPause }, autoPaused ? 'Autopilot fortsetzen' : 'Pause') : null,
      h('button', { class: 'ghost', onclick: () => { Narrator.setEnabled(!on); render(); } }, `Erzähler: ${on ? 'an' : 'aus'}`));
  }

  function extras(s) {
    if (s.phase === 'end') return rolesGrid(s.players);
    if (s.phase !== 'lobby') return null;
    return [
      settingsCard(),
      h('div', { class: 'card' },
        h('h3', null, `Rollen bei ${Math.max(s.players.length, s.minPlayers)} Personen`),
        h('div', null, (s.distribution || []).map((d) => h('span', { class: 'pill' }, `${d.n}× ${d.name}`)))),
    ];
  }

  function settingsCard() {
    const st = state.settings;
    return h('div', { class: 'card' },
      h('h3', null, 'Einstellungen'),
      h('div', { class: 'settings-grid' },
        h('div', null,
          h('label', null, 'Tempo'),
          h('select', { onchange: (e) => act('settings', { tempo: e.target.value, discussion: e.target.value === 'schnell' ? 90 : 120 }) },
            h('option', { value: 'normal', selected: st.tempo === 'normal' }, 'Normal (Vollmond jede 3. Nacht)'),
            h('option', { value: 'schnell', selected: st.tempo === 'schnell' }, 'Schnell für 45 Min. (Vollmond jede 2. Nacht)'))),
        h('div', null,
          h('label', null, 'Diskussion pro Tag'),
          h('select', { onchange: (e) => act('settings', { discussion: Number(e.target.value) }) },
            [60, 90, 120, 180, 240, 300].map((sec) => h('option', { value: sec, selected: st.discussion === sec }, `${fmt(sec)} Min.`)))),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: st.nebel, onchange: (e) => act('settings', { nebel: e.target.checked }) }), 'Nebelkarten (ab Tag 2)'),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: st.vollmond, onchange: (e) => act('settings', { vollmond: e.target.checked }) }), 'Vollmondnächte'),
        h('label', { class: 'check wide' }, h('input', { type: 'checkbox', id: 'autopilot', checked: auto, onchange: (e) => { auto = e.target.checked; store.set(AUTO_KEY, auto); } }),
          'Autopilot: schaltet nach dem Erzähler selbst weiter, startet Timer und Abstimmung')));
  }

  function startScreen() {
    return h('div', { class: 'wrap' },
      brand('Spielleitung'),
      h('div', { class: 'card' },
        h('h1', null, 'Neues Spiel'),
        h('p', null, 'Diese Ansicht gehört an den Beamer. Die Klasse tritt mit dem Handy über einen Code oder QR-Code bei.'),
        h('p', { class: 'muted small' }, 'Es werden keine Namen oder Daten gespeichert. Ein Raum verschwindet nach 4 Stunden ohne Aktivität.'),
        h('button', { class: 'block big', onclick: createGame }, 'Spielraum erstellen')),
      h('p', { class: 'center' }, h('a', { href: '/', style: 'color:var(--muted)' }, 'Ich will mitspielen')));
  }

  // Das Gerüst bleibt stehen, damit die Dorf-Animation bei neuen Spielständen nicht neu startet.
  function buildShell() {
    const village = createVillage();
    ui = {
      village,
      sceneId: null,
      side: h('aside', { class: 'host-side' }),
      notice: h('div'),
      badge: h('div', { class: 'badge' }),
      auto: h('div', { class: 'badge hidden', id: 'auto' }),
      title: h('div', { class: 'ttl' }),
      body: h('div', { class: 'ov-body' }),
      narrText: h('span', { id: 'narr' }),
      narrHint: h('span', { class: 'hint hidden' }, 'Klicke einmal auf die Seite, damit der Erzähler sprechen darf.'),
      controls: h('div'),
      extras: h('div'),
    };
    ui.stage = h('div', { class: 'beamer' }, village.svg,
      h('div', { class: 'ov' },
        h('div', { class: 'ov-top' }, ui.badge, ui.auto),
        ui.title,
        ui.body,
        h('div', { class: 'narr' }, h('b', null, 'Erzähler'), ui.narrText, ui.narrHint)));
    mount(app, h('div', { class: 'host-grid' }, ui.side, h('main', { class: 'host-main' }, ui.notice, ui.stage, ui.controls, ui.extras)));
  }

  function render() {
    if (!state) {
      ui = null;
      scene = null;
      Narrator.stop();
      mount(app, startScreen());
      return;
    }
    const s = state;
    const y = window.scrollY;
    if (!ui) buildShell();
    if (!inGame()) { autoPaused = false; showSecret = false; }
    const news = readNews();
    const id = sceneId(s);
    const fresh = ui.sceneId !== id;
    ui.sceneId = id;

    mount(ui.side, sidebar());
    mount(ui.notice, offline ? h('div', { class: 'notice' }, 'Verbindung zum Server unterbrochen – verbinde neu …') : null);
    ui.village.setWorld(villageLook(s, news));
    ui.stage.className = `beamer phase-${s.phase}`;
    ui.badge.textContent = label(s);
    ui.title.textContent = stageTitle(s, news);
    ui.title.className = 'ttl' + (s.phase === 'end' ? ` winner-${s.winner}` : '');
    ui.body.className = 'ov-body' + (fresh ? ' enter' : ''); // Einblendung nur beim Szenenwechsel
    mount(ui.body, stageBody(s, news));
    mount(ui.controls, controls(s));
    mount(ui.extras, extras(s));
    if (!scene || scene.id !== id) enterScene(id);
    window.scrollTo(0, fresh ? 0 : y);
  }

  render();
})();
