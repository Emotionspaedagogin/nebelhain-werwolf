/* global io, h, mount, brand, announcementCard, nebelCard, store */
(() => {
  const app = document.getElementById('app');
  const socket = io({ transports: ['websocket', 'polling'] });
  const params = new URLSearchParams(location.search);
  const SESSION = 'nebelhain-player';

  let state = null;
  let joining = false;
  let joinError = '';
  let kicked = false;
  let showRole = false;
  let roleTimer = null;
  let sel = {};
  let selKey = '';
  let offline = false;

  const ADJ = ['Leiser', 'Flinker', 'Kluger', 'Stiller', 'Wilder', 'Schlauer', 'Mutiger', 'Grauer', 'Neblige', 'Wache', 'Flotte', 'Kühne', 'Sanfte', 'Listige'];
  const NOUN = ['Fuchs', 'Uhu', 'Dachs', 'Rabe', 'Hirsch', 'Igel', 'Luchs', 'Biber', 'Marder', 'Falke', 'Otter', 'Elch', 'Kauz', 'Hase'];
  const fem = { Neblige: 'Nebliger', Wache: 'Wacher', Flotte: 'Flotter', 'Kühne': 'Kühner', Sanfte: 'Sanfter', Listige: 'Listiger' };
  function randomName() {
    let a = ADJ[Math.floor(Math.random() * ADJ.length)];
    a = fem[a] || a;
    return `${a} ${NOUN[Math.floor(Math.random() * NOUN.length)]}`;
  }

  const act = (payload) => socket.emit('player:action', payload);

  // ---------- Verbindung ----------
  socket.on('connect', () => {
    offline = false;
    const s = store.get(SESSION);
    if (s && s.code && s.token) {
      socket.emit('player:resume', s, (res) => {
        if (res && res.error) { store.del(SESSION); state = null; render(); }
      });
    } else render();
  });
  socket.on('disconnect', () => { offline = true; render(); });
  socket.on('state', (s) => { state = s; kicked = false; render(); });
  socket.on('kicked', () => { store.del(SESSION); state = null; kicked = true; render(); });

  // ---------- Beitreten ----------
  function joinScreen() {
    const codeIn = h('input', { type: 'text', class: 'code-input', inputmode: 'numeric', maxlength: '5', placeholder: '12345', autocomplete: 'off', value: params.get('code') || '' });
    const nameIn = h('input', { type: 'text', maxlength: '16', placeholder: 'z. B. Leiser Fuchs', autocomplete: 'off', autocapitalize: 'words' });
    const err = h('div', { class: joinError ? 'error' : 'hidden' }, joinError);
    const submit = (e) => {
      e.preventDefault();
      if (joining) return;
      joining = true;
      joinError = '';
      const code = codeIn.value.replace(/\D/g, '');
      socket.emit('player:join', { code, name: nameIn.value }, (res) => {
        joining = false;
        if (res.error) { joinError = res.error; err.textContent = res.error; err.className = 'error'; return; }
        store.set(SESSION, { code: res.code, token: res.token });
        history.replaceState(null, '', '/');
      });
    };
    return h('form', { onsubmit: submit },
      brand('Mitspielen'),
      kicked ? h('div', { class: 'notice' }, 'Die Spielleitung hat dich aus der Runde genommen. Du kannst mit einem anderen Namen neu beitreten.') : null,
      h('div', { class: 'card' },
        h('label', null, 'Spielcode'),
        codeIn,
        h('label', null, 'Dein Fantasiename'),
        h('div', { class: 'row' }, nameIn, h('button', { type: 'button', class: 'ghost auto', onclick: () => { nameIn.value = randomName(); } }, 'Zufall')),
        h('p', { class: 'muted small', style: 'margin-top:8px' }, 'Bitte keinen echten Namen verwenden. Es wird nichts gespeichert.'),
        err,
        h('button', { type: 'submit', class: 'block big', style: 'margin-top:12px' }, 'Beitreten')));
  }

  // ---------- Rollenkarte ----------
  function roleCard(me) {
    if (!me.role) return null;
    const r = me.role;
    const teamClass = r.key === 'irrlicht' ? 'solo' : (state.pack ? 'wolf' : '');
    if (!showRole) {
      return h('div', { class: 'card role-hidden' },
        h('p', { class: 'muted' }, 'Deine Rolle ist verdeckt.'),
        h('button', { class: 'ghost', onclick: () => { showRole = true; clearTimeout(roleTimer); roleTimer = setTimeout(() => { showRole = false; render(); }, 8000); render(); } }, 'Rolle geheim ansehen'));
    }
    return h('div', { class: 'card ' + (teamClass === 'wolf' ? 'wolf' : 'amber') },
      h('h3', null, 'Deine Rolle'),
      h('div', { class: 'role-name' }, r.name),
      h('span', { class: 'team-tag ' + teamClass }, `Lager: ${r.team}`),
      h('p', { style: 'margin-top:10px' }, r.desc),
      state.pack && state.pack.length ? h('p', null, h('b', null, 'Dein Rudel: '), state.pack.map((w) => w.name + (w.alive ? '' : ' (tot)')).join(', ')) : null,
      state.pack && !state.pack.length ? h('p', { class: 'muted' }, 'Du bist der einzige Wolf.') : null,
      h('button', { class: 'ghost', onclick: () => { showRole = false; render(); } }, 'Verdecken'));
  }

  // ---------- Aufgaben ----------
  function choiceList(options, isSel, onPick, extraClass) {
    return h('div', { class: 'choices' }, options.map((o) =>
      h('button', { class: `choice ${extraClass || ''} ${isSel(o.id) ? 'sel' : ''}`, onclick: () => { onPick(o.id); render(); } }, o.name)));
  }

  function doneCard(text) {
    return h('div', { class: 'card center' }, h('div', { class: 'spinner' }), h('p', null, text || 'Erledigt. Warte, bis alle fertig sind.'));
  }

  function taskView(t) {
    const key = JSON.stringify([state.phase, state.night, state.day, t.type, t.stage, t.runoff, t.part, t.notice]);
    if (key !== selKey) { selKey = key; sel = { targets: [] }; }

    if (t.type === 'wolf') {
      if (t.done) {
        return h('div', null,
          doneCard('Eure Wahl ist abgegeben. Warte auf den Morgen …'),
          mateList(t));
      }
      const full = sel.targets.length >= t.count;
      return h('div', { class: 'card wolf' },
        h('h2', null, t.count > 1 ? 'Vollmond: Wählt zwei Opfer' : 'Wählt euer Opfer'),
        h('p', { class: 'muted small' }, 'Bei Uneinigkeit entscheidet die Mehrheit, bei Gleichstand der Zufall.'),
        choiceList(t.options, (id) => sel.targets.includes(id), (id) => {
          if (sel.targets.includes(id)) sel.targets = sel.targets.filter((x) => x !== id);
          else if (t.count === 1) sel.targets = [id];
          else if (sel.targets.length < t.count) sel.targets.push(id);
        }),
        t.canVeil ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!sel.veil, onchange: (e) => { sel.veil = e.target.checked; } }), 'Nebel einsetzen: Die Rolle des Opfers bleibt geheim (nur einmal)') : null,
        t.canBite ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!sel.bite, onchange: (e) => { sel.bite = e.target.checked; } }), 'Beißen statt töten: Das Opfer wird zum Werwolf (nur einmal)') : null,
        mateList(t),
        h('button', { class: 'block big danger', disabled: !full, onclick: () => act({ type: 'night', targets: sel.targets, veil: !!sel.veil, bite: !!sel.bite }) }, 'Wahl bestätigen'));
    }

    if (t.type === 'protect' || t.type === 'seer' || t.type === 'suspect') {
      if (t.done) return doneCard(t.type === 'seer' ? 'Deine Vision steht unten bei „Deine geheimen Notizen“. Warte auf den Morgen …' : null);
      const titles = {
        protect: ['Wen beschützt du heute Nacht?', 'Deine Laterne hält die Wölfe von dieser Person fern.'],
        seer: [t.exact ? 'Vollmond: Wessen Rolle willst du sehen?' : 'Wen willst du durchschauen?', t.exact ? 'Heute siehst du die genaue Rolle.' : 'Du erfährst, ob die Person zu den Wölfen gehört.'],
        suspect: ['Wen verdächtigst du?', 'Dein Tipp fließt anonym ins Nebelgeflüster am Morgen ein.'],
      }[t.type];
      return h('div', { class: 'card' },
        h('h2', null, titles[0]),
        h('p', { class: 'muted small' }, titles[1]),
        choiceList(t.options, (id) => sel.target === id, (id) => { sel.target = id; }),
        h('button', { class: 'block big', disabled: !sel.target, onclick: () => act({ type: 'night', target: sel.target }) }, 'Bestätigen'),
        t.type === 'suspect' ? h('button', { class: 'block ghost', style: 'margin-top:8px', onclick: () => act({ type: 'night', target: null }) }, 'Keine Ahnung') : null);
    }

    if (t.type === 'witch') {
      if (t.done) return doneCard();
      return h('div', { class: 'card amber' },
        h('h2', null, 'Deine Tränke'),
        t.victims.length
          ? h('p', null, 'Die Wölfe haben gewählt: ', h('b', null, t.victims.map((v) => v.name).join(' und ')), '.')
          : h('p', null, 'Die Wölfe haben heute niemanden gewählt.'),
        t.canHeal && t.victims.length ? [
          h('h3', null, 'Heiltrank (einmal)'),
          choiceList(t.victims, (id) => sel.heal === id, (id) => { sel.heal = sel.heal === id ? null : id; }),
        ] : h('p', { class: 'muted small' }, t.canHeal ? '' : 'Der Heiltrank ist aufgebraucht.'),
        t.canPoison ? [
          h('h3', null, 'Gifttrank (einmal)'),
          choiceList(t.options, (id) => sel.poison === id, (id) => { sel.poison = sel.poison === id ? null : id; }, 'poison'),
        ] : h('p', { class: 'muted small' }, 'Der Gifttrank ist aufgebraucht.'),
        h('button', { class: 'block big', onclick: () => act({ type: 'night', heal: sel.heal || null, poison: sel.poison || null }) },
          sel.heal || sel.poison ? 'Tränke einsetzen' : 'Nichts tun'));
    }

    if (t.type === 'wait') return doneCard('Der Nebel zieht durchs Dorf … gleich wird es Morgen.');

    if (t.type === 'muted') return h('div', { class: 'card' }, h('h2', null, 'Heute keine Stimme'), h('p', null, 'Die Spielleitung hat dir für diese Abstimmung die Stimme entzogen.'));

    if (t.type === 'vote') {
      const head = t.runoff ? 'Stichwahl' : t.absolute ? `Abstimmung ${t.part} von 2` : 'Abstimmung';
      return h('div', { class: 'card' },
        t.notice ? h('div', { class: 'notice' }, t.notice) : null,
        h('h2', null, `${head}: Wer soll das Dorf verlassen?`),
        t.absolute ? h('p', { class: 'muted small' }, 'Es braucht mehr als die Hälfte aller Stimmen.') : null,
        h('p', { class: 'muted small' }, t.mine ? 'Deine Stimme ist abgegeben – du kannst sie noch ändern, bis alle gewählt haben.' : 'Tippe auf eine Person.'),
        choiceList([...t.options, { id: 'none', name: 'Enthaltung' }], (id) => t.mine === id, (id) => act({ type: 'vote', target: id })),
        t.canRing ? h('button', { class: 'block ghost', onclick: () => { if (confirm('Glocke läuten? Die Abstimmung startet neu und alle erfahren, dass du der Glöckner bist.')) act({ type: 'ring' }); } }, 'Glocke läuten (einmal pro Spiel)') : null);
    }

    if (t.type === 'ferry') {
      return h('div', { class: 'card amber' },
        h('h2', null, 'Fährmann: Wen nimmst du mit?'),
        h('p', { class: 'muted small' }, 'Diese Person scheidet sofort mit dir aus.'),
        choiceList(t.options, (id) => sel.target === id, (id) => { sel.target = id; }),
        h('button', { class: 'block big danger', disabled: !sel.target, onclick: () => act({ type: 'ferry', target: sel.target }) }, 'Mitnehmen'));
    }
    return null;
  }

  function mateList(t) {
    if (!t.mates || !t.mates.length) return null;
    return h('div', { class: 'card' },
      h('h3', null, 'Dein Rudel'),
      t.mates.map((m) => h('p', null, h('b', null, m.name), ': ', m.targets ? m.targets.join(', ') : 'wählt noch …')));
  }

  // ---------- Hauptansicht ----------
  function gameScreen() {
    const s = state;
    const me = s.me;
    const parts = [brand(`Du bist: ${me.name}`)];
    if (offline) parts.push(h('div', { class: 'notice' }, 'Verbindung unterbrochen – verbinde neu …'));

    if (s.phase === 'lobby') {
      parts.push(h('div', { class: 'card center' },
        h('div', { class: 'spinner' }),
        h('h2', null, 'Du bist dabei!'),
        h('p', { class: 'muted' }, `${s.players.length} Personen im Dorf. Warte, bis die Spielleitung startet.`)));
      parts.push(playerPills());
      return parts;
    }

    if (s.phase === 'end') {
      parts.push(announcementCard(s.announcement, 'amber'));
      const won = s.winner === 'zeit' ? null
        : (s.winner === 'dorf' && me.role && me.role.team === 'Dorf') || (s.winner === 'wolf' && me.role && me.role.team === 'Wölfe') || (s.winner === 'solo' && me.role && me.role.key === 'irrlicht');
      if (won != null) parts.push(h('div', { class: 'card center' }, h('h2', null, won ? 'Dein Lager hat gewonnen!' : 'Diesmal hat dein Lager verloren.')));
      parts.push(h('div', { class: 'card roles-end' }, h('h3', null, 'Alle Rollen'),
        h('table', null, s.players.map((p) => h('tr', null, h('td', null, p.name), h('td', null, p.role + (p.bitten ? ' (gebissen)' : '')), h('td', { class: 'muted' }, p.alive ? 'lebt' : 'tot'))))));
      return parts;
    }

    if (!me.alive) {
      parts.push(h('div', { class: 'card ghost-banner' }, h('h2', null, 'Du bist ausgeschieden'), h('p', { class: 'muted' }, 'Bitte verrate nichts mehr – schau als Geist zu.')));
    }

    if (s.phase === 'roles') {
      parts.push(h('div', { class: 'card center' }, h('h2', null, 'Deine Rolle'), h('p', null, 'Schau dir deine Rolle geheim an. Halte die Hand vor das Handy!')));
      showRole = showRole || false;
      parts.push(roleCard(me));
      return parts;
    }

    if (s.task) parts.push(taskView(s.task));
    else if (s.phase === 'night') parts.push(doneCard('Es ist Nacht. Augen zu – du träumst vom Nebel …'));
    else if (s.phase === 'vote') parts.push(h('div', { class: 'card' }, h('p', null, 'Das Dorf stimmt ab …')));
    else if (s.phase === 'ferry') parts.push(h('div', { class: 'card' }, h('p', null, 'Der Fährmann wählt, wen er mitnimmt …')));

    if (s.phase !== 'night' && s.phase !== 'vote') {
      parts.push(announcementCard(s.announcement));
      if (s.phase === 'day') parts.push(nebelCard(s.card));
    }

    parts.push(roleCard(me));
    if (s.log && s.log.length) {
      parts.push(h('div', { class: 'card' }, h('h3', null, 'Deine geheimen Notizen'), h('ul', { class: 'log' }, s.log.slice().reverse().map((l) => h('li', null, l)))));
    }
    parts.push(playerPills());
    return parts;
  }

  function playerPills() {
    return h('div', { class: 'card' }, h('h3', null, 'Das Dorf'),
      h('div', null, state.players.map((p) => h('span', { class: 'pill' + (p.alive ? '' : ' dead') }, p.name, p.role ? h('span', { class: 'muted small' }, `· ${p.role}`) : null))));
  }

  function render() {
    if (!state) {
      if (!document.activeElement || !app.contains(document.activeElement) || !app.querySelector('form')) mount(app, joinScreen());
      return;
    }
    const y = window.scrollY;
    mount(app, gameScreen());
    window.scrollTo(0, y);
  }

  render();
})();
