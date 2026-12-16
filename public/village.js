// Animiertes Dorf (SVG) aus der Design-Vorschau. Enthält nur feste Zeichnungen, nie Spielernamen.
(() => {
  function trees(y, h, col, n, seed) {
    let d = '';
    for (let i = 0; i < n; i++) {
      const x = (i / n) * 1700 - 50 + ((i * 37 + seed) % 23);
      const hh = h * (0.7 + ((i * 53 + seed) % 40) / 100);
      d += `M${x} ${y} L${x + hh * 0.28} ${y - hh} L${x + hh * 0.56} ${y}Z`;
    }
    return `<path d="${d}" fill="${col}"/>`;
  }
  function house(x, y, w, h, wall, roof, k) {
    return `<g><rect x="${x}" y="${y - h}" width="${w}" height="${h}" fill="${wall}"/><rect x="${x + w * 0.62}" y="${y - h}" width="${w * 0.38}" height="${h}" fill="#00000030"/>
    <path d="M${x - 12} ${y - h} L${x + w / 2} ${y - h - w * 0.55} L${x + w + 12} ${y - h}Z" fill="${roof}"/><path d="M${x + w / 2} ${y - h - w * 0.55} L${x + w + 12} ${y - h} L${x + w / 2} ${y - h}Z" fill="#00000035"/>
    <rect class="win" x="${x + w * 0.18}" y="${y - h * 0.7}" width="${w * 0.2}" height="${h * 0.25}"/><rect class="win" x="${x + w * 0.58}" y="${y - h * 0.7}" width="${w * 0.2}" height="${h * 0.25}"/>
    <rect x="${x + w * 0.4}" y="${y - h * 0.38}" width="${w * 0.2}" height="${h * 0.38}" fill="#2a1a12"/></g>`;
  }
  function fogLayer(cls, y, n, ry, op) {
    let s = '';
    for (let i = 0; i < n; i++) s += `<ellipse cx="${(i / n) * 2200 - 300}" cy="${y + ((i * 41) % 50) - 25}" rx="${260 + ((i * 67) % 140)}" ry="${ry}" fill="url(#fg)" opacity="${op}"/>`;
    return `<g class="fog ${cls}">${s}</g>`;
  }
  const SCENE = `
<defs>
 <linearGradient id="skyD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fbcd4"/><stop offset="1" stop-color="#dfe9e4"/></linearGradient>
 <linearGradient id="skyE" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2f55"/><stop offset="1" stop-color="#e88a5a"/></linearGradient>
 <linearGradient id="skyN" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060d18"/><stop offset="1" stop-color="#1a2f3a"/></linearGradient>
 <linearGradient id="skyM" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d6f8f"/><stop offset="1" stop-color="#f3c9a0"/></linearGradient>
 <radialGradient id="fg"><stop offset="0" stop-color="#e4ecea" stop-opacity=".95"/><stop offset="1" stop-color="#e4ecea" stop-opacity="0"/></radialGradient>
 <radialGradient id="mg"><stop offset="0" stop-color="#fff6dc" stop-opacity=".9"/><stop offset="1" stop-color="#fff6dc" stop-opacity="0"/></radialGradient>
 <radialGradient id="mgr"><stop offset="0" stop-color="#ffb08a" stop-opacity=".8"/><stop offset="1" stop-color="#ff6b3d" stop-opacity="0"/></radialGradient>
 <radialGradient id="lg"><stop offset="0" stop-color="#ffd27a" stop-opacity=".9"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
 <linearGradient id="lake" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d5f6a"/><stop offset="1" stop-color="#1d3038"/></linearGradient>
</defs>
<rect class="sky" id="sD" width="1600" height="900" fill="url(#skyD)"/>
<rect class="sky" id="sM" width="1600" height="900" fill="url(#skyM)"/>
<rect class="sky" id="sE" width="1600" height="900" fill="url(#skyE)"/>
<rect class="sky" id="sN" width="1600" height="900" fill="url(#skyN)"/>
<g id="stars">${Array.from({ length: 70 }, (_, i) => `<circle cx="${(i * 233) % 1600}" cy="${(i * 97) % 420}" r="${1 + (i % 3) * 0.6}" fill="#fff" opacity="${0.4 + (i % 5) / 10}"/>`).join('')}</g>
<g id="moon"><circle cx="1240" cy="220" r="190" fill="url(#mg)"/><circle id="mglow" cx="1240" cy="220" r="260" fill="url(#mgr)" opacity="0"/><circle id="mdisc" cx="1240" cy="220" r="78" fill="#f6efd6"/><circle cx="1215" cy="200" r="14" fill="#e2d8b8"/><circle cx="1268" cy="245" r="10" fill="#e2d8b8"/><circle cx="1255" cy="190" r="6" fill="#e2d8b8"/></g>
<path d="M0 560 Q220 420 460 500 T900 470 T1300 440 T1600 480 V900 H0Z" fill="#41606a" class="far"/>
${trees(600, 150, '#2c4a4c', 46, 7)}
<g id="eyes">${[[230, 560], [520, 575], [1380, 560], [1090, 585]].map(([x, y], i) => `<g class="eye" style="animation-delay:${i * 0.9}s"><ellipse cx="${x}" cy="${y}" rx="7" ry="4" fill="#f2c94c"/><ellipse cx="${x + 24}" cy="${y}" rx="7" ry="4" fill="#f2c94c"/></g>`).join('')}</g>
${trees(660, 120, '#1f3a3a', 40, 19)}
<path d="M0 640 Q400 600 800 630 T1600 620 V900 H0Z" fill="#2d4a3e"/>
<ellipse cx="260" cy="760" rx="300" ry="60" fill="url(#lake)"/>
<g id="village">
 ${house(470, 700, 120, 90, '#c9b99a', '#7a3b2e')}
 ${house(640, 690, 100, 80, '#b8a88a', '#5a3a2e')}
 <g><rect x="790" y="470" width="70" height="230" fill="#9c9486"/><rect x="832" y="470" width="28" height="230" fill="#00000030"/><path d="M780 470 L825 370 L870 470Z" fill="#4a3a3a"/>
 <rect class="win" x="812" y="500" width="26" height="36" rx="13"/><path id="bell" d="M813 512 q12 -16 24 0 v10 h-24Z" fill="#c9952e"/><rect x="808" y="620" width="34" height="80" fill="#2a1a12"/></g>
 ${house(910, 700, 130, 95, '#d4c4a2', '#6b3a2a')}
 ${house(1090, 695, 105, 78, '#c2b292', '#7a4a32')}
 ${house(1240, 705, 120, 88, '#b9aa8c', '#5d3528')}
 <g><ellipse cx="760" cy="760" rx="46" ry="14" fill="#5a5048"/><rect x="722" y="722" width="76" height="38" fill="#7a7068"/><path d="M716 700 h88 l-10 -24 h-68Z" fill="#5a3a2e"/><path d="M730 700 v22 M790 700 v22" stroke="#3a2a22" stroke-width="5"/></g>
 ${[600, 880, 1060, 1210].map((x) => `<g class="lamp"><path d="M${x} 790 v-80" stroke="#2a2420" stroke-width="6"/><rect x="${x - 9}" y="692" width="18" height="22" fill="#ffd27a" class="lflame"/><circle class="lglow" cx="${x}" cy="703" r="60" fill="url(#lg)"/></g>`).join('')}
</g>
<path d="M0 800 Q500 770 1000 800 T1600 790 V900 H0Z" fill="#1f362e"/>
<g id="crowd" transform="translate(0,-115)">${Array.from({ length: 11 }, (_, i) => { const x = 520 + i * 62; return `<g class="fig" style="animation-delay:${i * 0.12}s"><circle cx="${x}" cy="788" r="13" fill="#141c1c"/><path d="M${x - 18} 836 q0 -34 18 -34 q18 0 18 34Z" fill="#141c1c"/></g>`; }).join('')}
 <g id="gap"><circle cx="1202" cy="788" r="13" fill="none" stroke="#e9efe9" stroke-dasharray="4 4" stroke-width="2.5"/><path d="M1184 836 q0 -34 18 -34 q18 0 18 34" fill="none" stroke="#e9efe9" stroke-dasharray="4 4" stroke-width="2.5"/><text x="1202" y="796" fill="#e9efe9" font-size="22" text-anchor="middle" font-weight="700">?</text></g>
</g>
${fogLayer('f1', 720, 9, 70, 0.55)}
${fogLayer('f2', 800, 10, 60, 0.7)}
${fogLayer('f3', 610, 8, 90, 0.45)}
<g id="rain">${Array.from({ length: 60 }, (_, i) => `<path d="M${(i * 131) % 1700} ${(i * 71) % 900} l-30 60" stroke="#cfe0e6" stroke-width="2" opacity=".35"/>`).join('')}</g>
<g id="whispers" font-family="Alegreya" font-style="italic" fill="#f2f6f2" font-size="30">${['… nicht ich …', 'Seherin? Niemals.', '… ich bin kein Wolf …', '… Totengräberin? …', '… nicht die Hexe …'].map((t, i) => `<text class="wh" x="${180 + i * 290}" y="${520 + (i % 2) * 90}" style="animation-delay:${i * 0.8}s">${t}</text>`).join('')}</g>
`;

  // Aussehen je Nebelkarte
  window.FOG_LOOK = {
    dicht: { fog: 1 },
    klar: { fog: 0.7, fogClass: 'klar' },
    fluester: { fog: 0.55, whisper: true },
    fest: { fog: 0.35, lanterns: true },
    sturm: { fog: 0.8, fogClass: 'sturm', rain: true },
    still: { fog: 0.6, fogClass: 'still' },
    zwei: { fog: 0.7, fogClass: 'klar' },
    gestaendnis: { fog: 0.6, whisper: true },
  };

  window.createVillage = () => {
    const world = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    for (const [k, v] of Object.entries({ id: 'world', viewBox: '0 0 1600 900', preserveAspectRatio: 'xMidYMid slice', role: 'img', 'aria-label': 'Das Dorf Nebelhain im Tal am Moorsee' })) world.setAttribute(k, v);
    world.innerHTML = SCENE;
    const $ = (id) => world.querySelector('#' + id);
    function setWorld(o) {
      const t = o.time || 'night';
      ['sD', 'sM', 'sE', 'sN'].forEach((id) => { $(id).style.opacity = 0; });
      $({ day: 'sD', dawn: 'sM', dusk: 'sE', night: 'sN' }[t]).style.opacity = 1;
      const dark = t === 'night' || t === 'dusk';
      world.setAttribute('class', [dark ? 'night' : '', o.fogClass || '', o.ring ? 'ring' : ''].join(' '));
      $('stars').style.opacity = t === 'night' ? 1 : 0;
      $('eyes').style.opacity = t === 'night' ? 1 : 0;
      world.querySelectorAll('.lglow').forEach((g) => { g.style.opacity = dark || o.lanterns ? 1 : 0; });
      const m = $('moon');
      if (o.moon === 'full') { m.style.transform = 'translate(-150px,60px) scale(1.4)'; m.style.opacity = 1; $('mglow').setAttribute('opacity', '1'); $('mdisc').setAttribute('fill', '#ffe1c4'); }
      else if (t === 'night' || t === 'dusk') { m.style.transform = t === 'dusk' ? 'translateY(260px)' : 'translateY(0)'; m.style.opacity = 1; $('mglow').setAttribute('opacity', '0'); $('mdisc').setAttribute('fill', '#f6efd6'); }
      else { m.style.transform = 'translateY(700px)'; m.style.opacity = 0; }
      const fog = o.fog ?? 0.5;
      world.querySelectorAll('.fog').forEach((f, i) => { f.style.opacity = Math.max(0, Math.min(1, fog * (i === 2 ? 0.8 : 1))); });
      $('crowd').style.opacity = o.crowd ? 1 : 0;
      $('gap').style.opacity = o.gap ? 1 : 0;
      $('rain').style.opacity = o.rain ? 1 : 0;
      $('whispers').style.opacity = o.whisper ? 1 : 0;
    }
    return { svg: world, setWorld };
  };
})();
