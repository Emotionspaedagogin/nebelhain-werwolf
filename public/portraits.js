/* global h */
// Rollen-Porträts (SVG) aus der Design-Vorschau. Enthält nur feste Zeichnungen, nie Spielernamen.
(() => {
  let uid = 0;
  const SK = ['#f1c7a3', '#d9a27c', '#b47a54', '#8a5a3c', '#f6d6bd'];
  function human(o) {
    const u = 'p' + (uid++);
    const skin = o.skin || SK[0];
    return `<svg viewBox="0 0 200 240" role="img" aria-label="${o.label}">
    <defs><linearGradient id="${u}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.bg[0]}"/><stop offset="1" stop-color="${o.bg[1]}"/></linearGradient>
    <linearGradient id="${u}s" x1="0" y1="0" x2="1" y2="0"><stop offset=".45" stop-color="${skin}"/><stop offset="1" stop-color="${shade(skin, -28)}"/></linearGradient>
    <linearGradient id="${u}c" x1="0" y1="0" x2="1" y2="0"><stop offset=".5" stop-color="${o.cloth}"/><stop offset="1" stop-color="${shade(o.cloth, -30)}"/></linearGradient></defs>
    <rect width="200" height="240" fill="url(#${u}b)"/>
    ${o.back || ''}
    <path d="M22 240 C28 182 66 166 100 166 C134 166 172 182 178 240Z" fill="url(#${u}c)"/>
    <path d="M86 140 h28 v32 c-8 6 -20 6 -28 0Z" fill="${shade(skin, -22)}"/>
    <ellipse cx="100" cy="112" rx="35" ry="41" fill="url(#${u}s)"/>
    <ellipse cx="66" cy="116" rx="6" ry="9" fill="${shade(skin, -10)}"/><ellipse cx="134" cy="116" rx="6" ry="9" fill="${shade(skin, -25)}"/>
    ${o.hair || ''}
    <ellipse cx="87" cy="113" rx="4" ry="${o.closed ? 1.2 : 4.6}" fill="#1e1712"/><ellipse cx="113" cy="113" rx="4" ry="${o.closed ? 1.2 : 4.6}" fill="#1e1712"/>
    <circle cx="88.5" cy="111.5" r="1.3" fill="#fff" opacity="${o.closed ? 0 : .9}"/><circle cx="114.5" cy="111.5" r="1.3" fill="#fff" opacity="${o.closed ? 0 : .9}"/>
    <path d="M80 103 q7 -5 14 -1 M106 102 q7 -4 14 1" stroke="${o.brow || '#3b2a1e'}" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M99 117 q-4 9 2 12" stroke="${shade(skin, -40)}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <path d="M90 135 q10 ${o.smile || 6} 20 0" stroke="#7a3b2e" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <ellipse cx="80" cy="128" rx="6" ry="3.5" fill="#e8846b" opacity=".35"/><ellipse cx="120" cy="128" rx="6" ry="3.5" fill="#e8846b" opacity=".3"/>
    ${o.beard || ''}${o.hat || ''}${o.front || ''}
    </svg>`;
  }
  function wolf(o) {
    const u = 'p' + (uid++);
    return `<svg viewBox="0 0 200 240" role="img" aria-label="${o.label}">
    <defs><linearGradient id="${u}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.bg[0]}"/><stop offset="1" stop-color="${o.bg[1]}"/></linearGradient>
    <linearGradient id="${u}f" x1="0" y1="0" x2="1" y2="0"><stop offset=".45" stop-color="${o.fur}"/><stop offset="1" stop-color="${shade(o.fur, -35)}"/></linearGradient>
    <radialGradient id="${u}e"><stop offset="0" stop-color="#fff8c8"/><stop offset=".5" stop-color="${o.eye}"/><stop offset="1" stop-color="${o.eye}" stop-opacity="0"/></radialGradient></defs>
    <rect width="200" height="240" fill="url(#${u}b)"/>
    <circle cx="150" cy="52" r="30" fill="#f3ead0" opacity=".85"/>
    ${o.back || ''}
    <path d="M18 240 C26 180 62 160 100 160 C138 160 174 180 182 240Z" fill="url(#${u}f)"/>
    <path d="M62 168 l10 22 l8 -18 l10 24 l10 -26 l10 24 l10 -24 l8 18 l10 -22" fill="${shade(o.fur, -20)}"/>
    <path d="M48 40 L76 84 L60 98Z M152 40 L124 84 L140 98Z" fill="${shade(o.fur, -15)}"/>
    <path d="M56 54 L72 84 L64 90Z M144 54 L128 84 L136 90Z" fill="${o.inner}"/>
    <path d="M52 100 C52 70 74 66 100 66 C126 66 148 70 148 100 C150 124 136 140 124 150 L100 176 L76 150 C64 140 50 124 52 100Z" fill="url(#${u}f)"/>
    <path d="M80 128 C82 116 90 112 100 112 C110 112 118 116 120 128 L112 160 L100 172 L88 160Z" fill="${o.muzzle}"/>
    <path d="M90 140 q10 -8 20 0 q-4 10 -10 10 q-6 0 -10 -10Z" fill="#141010"/>
    <path d="M90 162 l4 6 l3 -5 l3 5 l3 -5 l3 5 l4 -6" stroke="#fff" stroke-width="2" fill="none"/>
    <circle cx="80" cy="106" r="16" fill="url(#${u}e)" opacity=".7"/><circle cx="120" cy="106" r="16" fill="url(#${u}e)" opacity=".7"/>
    <path d="M70 106 q10 -9 20 0 q-10 6 -20 0Z M110 106 q10 -9 20 0 q-10 6 -20 0Z" fill="${o.eye}"/>
    <ellipse cx="80" cy="105" rx="2" ry="4" fill="#111"/><ellipse cx="120" cy="105" rx="2" ry="4" fill="#111"/>
    ${o.front || ''}
    </svg>`;
  }
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const c = (s) => Math.max(0, Math.min(255, ((n >> s) & 255) + amt));
    return '#' + ((1 << 24) + (c(16) << 16) + (c(8) << 8) + c(0)).toString(16).slice(1);
  }
  const P = {
    werwolf: () => wolf({ label: 'Werwolf', bg: ['#2a2f3a', '#141820'], fur: '#7d6a58', inner: '#b98e7a', muzzle: '#cbb9a3', eye: '#f2c94c' }),
    nebelwolf: () => wolf({ label: 'Nebelwolf', bg: ['#3a4a50', '#1a2428'], fur: '#a7b2b4', inner: '#c9a9a0', muzzle: '#e3e8e6', eye: '#9fe0f0',
      front: '<path d="M10 200 q40 -16 80 0 t90 0 v40 h-170Z" fill="#e6eef0" opacity=".55"/><path d="M0 222 q50 -12 100 0 t100 0 v18 h-200Z" fill="#f4f8f8" opacity=".6"/>' }),
    alphawolf: () => wolf({ label: 'Alphawolf', bg: ['#3a1c1c', '#140b0b'], fur: '#3a3434', inner: '#7a4a48', muzzle: '#6e6664', eye: '#ff5a3c',
      front: '<path d="M112 84 l18 26" stroke="#d9c8b8" stroke-width="3" stroke-linecap="round"/>' }),
    dorf: () => human({ label: 'Dorfbewohner, Bäcker', bg: ['#4a6b5a', '#233a31'], skin: SK[0], cloth: '#e8e2d4',
      hair: '<path d="M66 100 q4 -30 34 -32 q30 2 34 32 q-6 -14 -34 -16 q-28 2 -34 16Z" fill="#6b4a2e"/>',
      hat: '<path d="M68 86 q-12 -30 14 -34 q4 -16 18 -16 q14 0 18 16 q26 4 14 34Z" fill="#fbfaf5"/><path d="M68 86 h64 v8 h-64Z" fill="#e4e0d6"/>',
      front: '<path d="M70 200 h60 v40 h-60Z" fill="#fbfaf5" opacity=".9"/>' }),
    dorf2: () => human({ label: 'Dorfbewohnerin, Bäuerin', bg: ['#6b5a3a', '#3a2f1c'], skin: SK[1], cloth: '#4f6fa0', smile: 9,
      hair: '<path d="M64 108 q0 -42 36 -42 q36 0 36 42 q-6 -22 -36 -24 q-30 2 -36 24Z" fill="#c98a3a"/><path d="M64 112 q-6 40 6 70 l10 -2 q-8 -30 -6 -66Z M136 112 q6 40 -6 70 l-10 -2 q8 -30 6 -66Z" fill="#c98a3a"/>',
      hat: '<path d="M62 96 q38 -40 76 0 q-38 -16 -76 0Z" fill="#c0392b"/>' }),
    dorf3: () => human({ label: 'Dorfbewohner, alter Mann', bg: ['#4b5a6b', '#232c38'], skin: SK[4], cloth: '#6b4f3a', brow: '#ddd',
      beard: '<path d="M70 124 q30 60 60 0 q-4 22 -30 26 q-26 -4 -30 -26Z" fill="#e8e6e1"/><path d="M86 130 q14 -6 28 0" stroke="#e8e6e1" stroke-width="5" fill="none"/>',
      hat: '<path d="M64 92 q36 -34 72 0 l6 6 h-84Z" fill="#3b3f46"/><path d="M58 96 h84 l-6 6 h-72Z" fill="#2c3036"/>' }),
    dorf4: () => human({ label: 'Dorfbewohner, junger Knecht', bg: ['#3a6b6b', '#1c3a3a'], skin: SK[2], cloth: '#8a3b2e', smile: 4,
      hair: '<path d="M64 104 q-2 -40 36 -40 q38 0 36 40 l-8 -14 l-8 8 l-6 -12 l-10 8 l-8 -10 l-10 10 l-6 -8 l-8 14Z" fill="#1f1a16"/>',
      front: '<path d="M64 176 q36 22 72 0 l6 14 q-42 22 -84 0Z" fill="#d9b44a"/>' }),
    seherin: () => human({ label: 'Seherin', bg: ['#2d3f6b', '#141c33'], skin: SK[0], cloth: '#24315a', closed: true, smile: 3,
      back: '<path d="M44 240 C40 120 60 60 100 56 C140 60 160 120 156 240Z" fill="#1a2547"/>',
      hair: '<path d="M62 120 C58 70 80 60 100 60 C120 60 142 70 138 120 C130 86 116 80 100 80 C84 80 70 86 62 120Z" fill="#1a2547"/>',
      front: '<circle cx="100" cy="210" r="22" fill="#bfe3ff"/><circle cx="94" cy="203" r="7" fill="#fff" opacity=".8"/><circle cx="100" cy="210" r="34" fill="#bfe3ff" opacity=".18"/><circle cx="100" cy="96" r="3" fill="#bfe3ff"/>' }),
    hexe: () => human({ label: 'Kräuterhexe', bg: ['#3e5a2e', '#1c2a14'], skin: SK[1], cloth: '#3d4a2a', smile: 8,
      hair: '<path d="M64 106 q-6 50 -10 80 l14 0 q0 -40 4 -70Z M136 106 q6 50 10 80 l-14 0 q0 -40 -4 -70Z" fill="#8c8c8c"/>',
      hat: '<path d="M40 92 q60 -14 120 0 q-10 8 -60 8 q-50 0 -60 -8Z" fill="#2a3320"/><path d="M70 90 L104 10 L130 90Z" fill="#2a3320"/><path d="M72 84 h56 v8 h-56Z" fill="#9a6b2e"/>',
      front: '<path d="M120 200 h20 v-10 h-6 v-8 h-8 v8 h-6Z" fill="#7a5a3a"/><path d="M116 200 h28 q4 30 -14 36 q-18 -6 -14 -36Z" fill="#6fd06a" opacity=".85"/><circle cx="130" cy="218" r="16" fill="#6fd06a" opacity=".2"/>' }),
    laterne: () => human({ label: 'Laternenwächterin', bg: ['#5a3f1e', '#2a1c0c'], skin: SK[3], cloth: '#4a3a5a', smile: 5,
      back: '<circle cx="146" cy="190" r="46" fill="#ffcf73" opacity=".22"/>',
      hair: '<path d="M62 118 q-2 -54 38 -54 q40 0 38 54 q-4 -30 -38 -32 q-34 2 -38 32Z" fill="#2a1c14"/><circle cx="100" cy="62" r="13" fill="#2a1c14"/>',
      front: '<path d="M146 150 v14" stroke="#333" stroke-width="3"/><path d="M132 166 h28 l-4 40 h-20Z" fill="#2e2a24"/><rect x="138" y="172" width="16" height="28" rx="3" fill="#ffd27a"/><circle cx="146" cy="186" r="20" fill="#ffd27a" opacity=".35"/>' }),
    gloeckner: () => human({ label: 'Glöckner', bg: ['#5a4a2e', '#2a2214'], skin: SK[0], cloth: '#5a4636', smile: 7,
      hair: '<path d="M64 112 q-2 -18 10 -26 q-4 14 0 26Z M136 112 q2 -18 -10 -26 q4 14 0 26Z" fill="#9a8a7a"/>',
      front: '<path d="M70 236 q0 -50 30 -56 q30 6 30 56Z" fill="#c9952e"/><path d="M78 236 q2 -40 22 -48 q-12 14 -12 48Z" fill="#f0c25a" opacity=".7"/><circle cx="100" cy="182" r="5" fill="#8a6420"/>' }),
    totengraeberin: () => human({ label: 'Totengräberin', bg: ['#3a3a3a', '#181818'], skin: SK[4], cloth: '#2c2c30', smile: 1,
      back: '<path d="M150 40 L150 220" stroke="#6b4a2e" stroke-width="8"/><path d="M136 200 h28 l-4 34 h-20Z" fill="#9aa0a6"/>',
      hair: '<path d="M64 110 q-4 40 4 60 l8 -4 q-6 -24 -2 -56Z M136 110 q4 40 -4 60 l-8 -4 q6 -24 2 -56Z" fill="#111"/>',
      hat: '<ellipse cx="100" cy="88" rx="62" ry="10" fill="#111"/><path d="M72 88 q-2 -34 28 -36 q30 2 28 36Z" fill="#161616"/><path d="M72 80 h56 v6 h-56Z" fill="#6b1f1f"/>' }),
    faehrmann: () => human({ label: 'Fährmann', bg: ['#2e4f5e', '#13252e'], skin: SK[2], cloth: '#2f4a3a', smile: 5,
      back: '<path d="M40 30 L60 236" stroke="#8a6a44" stroke-width="9" stroke-linecap="round"/><path d="M30 20 q10 -6 20 0 l6 50 q-12 6 -22 0Z" fill="#a07c4e"/>',
      beard: '<path d="M72 122 q28 46 56 0 q-4 26 -28 30 q-24 -4 -28 -30Z" fill="#3a2a1e"/>',
      hat: '<path d="M64 98 q2 -36 36 -38 q34 2 36 38Z" fill="#9b2f2f"/><path d="M62 94 h76 v10 h-76Z" fill="#7a2222"/>' }),
    irrlicht: () => {
      const u = 'p' + (uid++);
      return `<svg viewBox="0 0 200 240" role="img" aria-label="Irrlicht"><defs><radialGradient id="${u}g"><stop offset="0" stop-color="#e8fbff"/><stop offset=".45" stop-color="#7fd4ff"/><stop offset="1" stop-color="#7fd4ff" stop-opacity="0"/></radialGradient>
      <linearGradient id="${u}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a3040"/><stop offset="1" stop-color="#0a141c"/></linearGradient></defs>
      <rect width="200" height="240" fill="url(#${u}b)"/><path d="M0 200 q50 -14 100 0 t100 0 v40 h-200Z" fill="#203a3a"/>
      <circle cx="100" cy="120" r="80" fill="url(#${u}g)" opacity=".55"/>
      <path d="M100 40 C120 80 140 96 136 130 C132 164 112 176 100 176 C88 176 68 164 64 130 C60 104 84 96 88 70 C96 84 98 60 100 40Z" fill="#9fe2ff"/>
      <path d="M100 76 C112 100 124 110 120 134 C116 156 106 162 100 162 C94 162 84 156 80 134 C78 116 92 108 100 76Z" fill="#e8fbff"/>
      <ellipse cx="92" cy="128" rx="4" ry="6" fill="#163040"/><ellipse cx="110" cy="128" rx="4" ry="6" fill="#163040"/><path d="M92 146 q9 8 18 0" stroke="#163040" stroke-width="3" fill="none" stroke-linecap="round"/>
      <circle cx="40" cy="70" r="3" fill="#bfefff"/><circle cx="162" cy="96" r="2.5" fill="#bfefff"/><circle cx="150" cy="40" r="2" fill="#bfefff"/></svg>`;
    },
  };

  // Neutrale Gestalt für geheime Rollen – darf nichts über die Rolle verraten.
  const HIDDEN = `<svg viewBox="0 0 200 240" role="img" aria-label="Rolle geheim"><rect width="200" height="240" fill="#2b4043"/>
    <path d="M22 240 C28 176 62 160 100 160 C138 160 172 176 178 240Z" fill="#101c20"/>
    <path d="M58 150 C42 84 74 48 100 44 C126 48 158 84 142 150 C130 176 70 176 58 150Z" fill="#18292e"/>
    <ellipse cx="100" cy="114" rx="30" ry="40" fill="#060c0e"/>
    <text x="100" y="132" text-anchor="middle" font-family="Alegreya,Georgia,serif" font-weight="800" font-size="52" fill="#d6e0dc">?</text></svg>`;

  // Der Server schickt öffentliche Rollen als Namen.
  const KEY_BY_NAME = {
    Werwolf: 'werwolf', Nebelwolf: 'nebelwolf', Alphawolf: 'alphawolf', Dorfbewohner: 'dorf', Seherin: 'seherin', 'Kräuterhexe': 'hexe',
    'Laternenwächterin': 'laterne', 'Glöckner': 'gloeckner', 'Totengräberin': 'totengraeberin', 'Fährmann': 'faehrmann', Irrlicht: 'irrlicht',
  };
  const VILLAGERS = ['dorf', 'dorf2', 'dorf3', 'dorf4'];

  // role: Rollenschlüssel oder Rollenname, null = geheim. id bestimmt das Gesicht der Dorfbewohner (auf Handy und Beamer gleich).
  window.portrait = (role, id) => {
    let key = KEY_BY_NAME[role] || role;
    if (key === 'dorf') key = VILLAGERS[(parseInt(String(id || '').slice(-4), 16) || 0) % VILLAGERS.length];
    const el = h('div', { class: 'pt' });
    el.innerHTML = Object.hasOwn(P, key || '') ? P[key]() : HIDDEN;
    return el;
  };

  // Auflösung am Spielende: Porträt, Name, Rolle, Status.
  window.rolesGrid = (players) => h('div', { class: 'card' },
    h('h3', null, 'Alle Rollen'),
    h('div', { class: 'endgrid' }, players.map((p) => h('div', { class: p.alive ? '' : 'dead' },
      window.portrait(p.role, p.id),
      h('b', null, p.name),
      h('span', null, (p.role || '') + (p.bitten ? ' (gebissen)' : '')),
      h('span', { class: 'muted' }, p.alive ? 'lebt' : 'tot')))));
})();
