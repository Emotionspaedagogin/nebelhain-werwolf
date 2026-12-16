/* global io, h, mount, brand, announcementCard, nebelCard, store */
(() => {
  const app = document.getElementById('app');
  const socket = io({ transports: ['websocket', 'polling'] });
  const SESSION = 'nebelhain-host';
  let state = null;
  let showSecret = false;
  let offline = false;
  let clockOffset = 0;
  let beeped = false;

  const act = (type, extra) => socket.emit('host:action', { type, ...(extra || {}) });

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
    const el = document.getElementById('timer');
    const s = secondsLeft();
    if (!el || s == null) return;
    el.textContent = fmt(s);
    el.classList.toggle('low', s <= 15);
    if (state.timerEnd && s === 0 && !beeped) { beeped = true; beep(); }
  }, 250);

  // ---------- Seitenleiste ----------
  function sidebar() {
    const s = state;
    const inGame = !['lobby', 'end'].includes(s.phase);
    const canMute = s.phase === 'day' || s.phase === 'vote';
    return h('aside', { class: 'host-side' },
      brand('Spielleitung'),
      h('div', { class: 'card center' },
        h('h3', null, 'Spielcode'),
        h('div', { class: 'join-code' }, s.code),
        s.phase === 'lobby' ? [
          h('img', { class: 'qr', alt: 'QR-Code zum Beitreten', src: `/qr?text=${encodeURIComponent(joinUrl())}` }),
          h('p', { class: 'join-url', style: 'margin-top:10px' }, joinUrl()),
        ] : null),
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
        s.phase === 'lobby' ? h('button', { class: 'x', title: 'Entfernen', onclick: () => { if (confirm(`${p.name} entfernen?`)) act('kick', { id: p.id }); } }, '×') : null)))),
      inGame ? secretBox() : null,
      inGame ? h('div', { class: 'card' },
        h('h3', null, 'Notfall'),
        h('div', { class: 'controls' },
          h('button', { class: 'ghost', onclick: () => { if (confirm('Spiel jetzt beenden und alle Rollen aufdecken?')) act('timeUp'); } }, 'Zeit ist um – aufdecken'),
          h('button', { class: 'ghost', onclick: () => { if (confirm('Spiel abbrechen? Alle bleiben im Raum, die Rollen werden verworfen.')) act('abort'); } }, 'Abbrechen'))) : null);
  }

  function secretBox() {
    return h('div', { class: 'card secret' },
      h('h3', null, 'Nur für dich'),
      showSecret
        ? [h('table', null, state.secret.map((r) => h('tr', { style: r.alive ? null : 'opacity:.5' }, h('td', null, r.name), h('td', null, r.role + (r.bitten ? ' (gebissen)' : ''))))),
          h('button', { class: 'ghost block', style: 'margin-top:8px', onclick: () => { showSecret = false; render(); } }, 'Rollen verbergen')]
        : h('button', { class: 'ghost block', onclick: () => { if (confirm('Rollen anzeigen? Achtung: nicht, solange der Beamer läuft!')) { showSecret = true; render(); } } }, 'Rollen anzeigen (nicht am Beamer!)'));
  }

  // ---------- Hauptbereich ----------
  function mainArea() {
    const s = state;
    const parts = [];
    if (offline) parts.push(h('div', { class: 'notice' }, 'Verbindung zum Server unterbrochen – verbinde neu …'));

    switch (s.phase) {
      case 'lobby': {
        const enough = s.players.length >= s.minPlayers;
        parts.push(h('div', { class: 'card' },
          h('div', { class: 'ann-title' }, 'Kommt ins Dorf!'),
          h('div', { class: 'ann-lines' },
            h('p', null, `Handy-Kamera auf den QR-Code richten oder ${location.host} öffnen und den Code ${s.code} eingeben.`),
            h('p', null, 'Wählt einen Fantasienamen – keine echten Namen.'))));
        parts.push(settingsCard());
        parts.push(h('div', { class: 'card' },
          h('h3', null, `Rollen bei ${Math.max(s.players.length, s.minPlayers)} Personen`),
          h('div', null, (s.distribution || []).map((d) => h('span', { class: 'pill' }, `${d.n}× ${d.name}`)))));
        parts.push(h('div', { class: 'controls' },
          h('button', { class: 'big', disabled: !enough, onclick: () => act('start') }, enough ? `Spiel starten (${s.players.length} Personen)` : `Warte auf Mitspielende (mind. ${s.minPlayers})`)));
        break;
      }
      case 'roles':
        parts.push(announcementCard(s.announcement, 'amber'));
        parts.push(h('div', { class: 'controls' }, h('button', { class: 'big', onclick: () => act('firstNight') }, 'Erste Nacht beginnen')));
        break;
      case 'night': {
        const p = s.nightProgress || { done: 0, total: 1 };
        parts.push(announcementCard(s.announcement, s.vollmond ? 'amber' : ''));
        parts.push(h('div', { class: 'card' },
          h('h3', null, `${p.done} von ${p.total} Handys fertig`),
          h('div', { class: 'progress' }, h('div', { style: `width:${Math.round((p.done / Math.max(1, p.total)) * 100)}%` })),
          h('p', { class: 'muted small', style: 'margin-top:10px' }, 'Der Morgen kommt automatisch, sobald alle fertig sind. Hängt jemand fest, kannst du weiterschalten.')));
        parts.push(h('div', { class: 'controls' }, h('button', { class: 'ghost', onclick: () => act('forceNight') }, 'Weiter (Fehlende überspringen)')));
        break;
      }
      case 'morning':
        parts.push(announcementCard(s.announcement, 'amber'));
        parts.push(h('div', { class: 'controls' }, h('button', { class: 'big', onclick: () => act('startDay') }, 'Tag beginnen')));
        break;
      case 'day': {
        const fest = s.card && s.card.id === 'fest';
        const running = !!s.timerEnd;
        parts.push(announcementCard(s.announcement));
        parts.push(nebelCard(s.card));
        parts.push(h('div', { class: 'card' },
          h('h3', null, 'Diskussionszeit'),
          h('div', { id: 'timer', class: 'timer' }, fmt(secondsLeft() || 0)),
          h('div', { class: 'controls', style: 'justify-content:center' },
            h('button', { class: running ? 'ghost' : '', onclick: () => act('timer', { run: !running }) }, running ? 'Pause' : 'Timer starten'),
            h('button', { class: 'ghost', onclick: () => act('timerReset') }, 'Zurücksetzen'))));
        parts.push(h('div', { class: 'controls' },
          fest
            ? h('button', { class: 'big', onclick: () => act('startNight') }, 'Laternenfest vorbei – Nacht beginnen')
            : h('button', { class: 'big', onclick: () => act('startVote') }, 'Abstimmung starten')));
        break;
      }
      case 'vote': {
        const v = s.vote;
        const head = v.runoff ? 'Stichwahl' : v.absolute ? `Abstimmung ${v.part} von 2` : 'Abstimmung';
        const max = v.tally ? Math.max(1, ...v.tally.map((t) => t.n)) : 1;
        parts.push(h('div', { class: 'card' },
          v.notice ? h('div', { class: 'notice' }, v.notice) : null,
          h('div', { class: 'ann-title' }, `${head} läuft`),
          h('div', { class: 'ann-lines' }, h('p', null, 'Alle stimmen auf ihrem Handy ab.' + (v.absolute ? ' Es braucht mehr als die Hälfte aller Stimmen.' : ''))),
          h('h3', null, `${v.progress.done} von ${v.progress.total} Stimmen abgegeben`),
          h('div', { class: 'progress', style: 'margin-bottom:16px' }, h('div', { style: `width:${Math.round((v.progress.done / Math.max(1, v.progress.total)) * 100)}%` })),
          v.secret
            ? h('p', { class: 'muted' }, 'Dichter Nebel: Die Stimmen bleiben bis zum Ende geheim.')
            : h('div', { class: 'bars' }, v.tally.filter((t) => t.n > 0).sort((a, b) => b.n - a.n).map((t) =>
              h('div', { class: 'bar' }, h('div', null, t.name), h('div', { class: 'track' }, h('div', { class: 'fill', style: `width:${(t.n / max) * 100}%` })), h('div', null, String(t.n)))))));
        parts.push(h('div', { class: 'controls' }, h('button', { class: 'ghost', onclick: () => act('closeVote') }, 'Abstimmung jetzt schließen')));
        break;
      }
      case 'voteResult':
        parts.push(announcementCard(s.announcement, 'amber'));
        parts.push(h('div', { class: 'controls' }, h('button', { class: 'big', onclick: () => act('startNight') }, 'Nacht beginnen')));
        break;
      case 'ferry':
        parts.push(announcementCard(s.announcement, 'amber'));
        parts.push(h('div', { class: 'card' }, h('h2', null, `${s.ferryBy || 'Der Fährmann'} war der Fährmann!`), h('p', null, 'Er wählt jetzt auf dem Handy, wen er mit über den Fluss nimmt …')));
        parts.push(h('div', { class: 'controls' }, h('button', { class: 'ghost', onclick: () => act('skipFerry') }, 'Überspringen')));
        break;
      case 'end':
        parts.push(h('div', { class: 'card amber' },
          h('div', { class: `ann-title winner-${s.winner}` }, s.announcement.title),
          h('div', { class: 'ann-lines' }, s.announcement.lines.map((l) => h('p', null, l)))));
        parts.push(h('div', { class: 'card roles-end' }, h('h3', null, 'Alle Rollen'),
          h('table', null, s.players.map((p) => h('tr', null, h('td', null, p.name), h('td', null, (p.role || '') + (p.bitten ? ' (gebissen)' : '')), h('td', { class: 'muted' }, p.alive ? 'lebt' : 'tot'))))));
        parts.push(h('div', { class: 'controls' },
          h('button', { class: 'big', onclick: () => act('newGame') }, 'Neue Runde mit denselben Leuten'),
          h('button', { class: 'ghost', onclick: () => { if (confirm('Ganz neues Spiel mit neuem Code?')) { store.del(SESSION); location.reload(); } } }, 'Neuer Raum')));
        break;
      default: break;
    }
    return h('main', { class: 'host-main' }, parts);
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
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: st.vollmond, onchange: (e) => act('settings', { vollmond: e.target.checked }) }), 'Vollmondnächte')));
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

  function render() {
    if (!state) { mount(app, startScreen()); return; }
    const y = window.scrollY;
    mount(app, h('div', { class: 'host-grid' }, sidebar(), mainArea()));
    window.scrollTo(0, y);
  }

  render();
})();
