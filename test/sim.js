'use strict';
// Simuliert komplette Partien mit Bots über echte Socket-Verbindungen.
process.env.PORT = '0';
process.env.MIN_PLAYERS = process.env.MIN_PLAYERS || '6';
const { io: connect } = require('socket.io-client');
const { server, games } = require('../server');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = (a) => a[Math.floor(Math.random() * a.length)];

function url() { return `http://localhost:${server.address().port}`; }

function client() {
  return connect(url(), { transports: ['websocket'], forceNew: true, reconnection: false });
}

async function playGame(n, { lazy = 0, fast = false } = {}) {
  const host = client();
  let hostState = null;
  host.on('state', (s) => { hostState = s; });
  const { code } = await new Promise((r) => host.emit('host:create', {}, r));

  const bots = [];
  for (let i = 0; i < n; i++) {
    const s = client();
    const bot = { s, state: null, acted: '', lazy: Math.random() < lazy };
    s.on('state', (st) => { bot.state = st; });
    const res = await new Promise((r) => s.emit('player:join', { code, name: `Bot ${i + 1}` }, r));
    if (res.error) throw new Error(res.error);
    bots.push(bot);
  }
  // Doppelte Namen müssen abgelehnt werden
  const dup = client();
  const dupRes = await new Promise((r) => dup.emit('player:join', { code, name: 'bot 1' }, r));
  if (!dupRes.error) throw new Error('Doppelter Name wurde akzeptiert');
  dup.close();

  await sleep(50);
  if (fast) host.emit('host:action', { type: 'settings', tempo: 'schnell' });
  host.emit('host:action', { type: 'start' });

  const phases = new Set();
  let steps = 0;
  let lastKey = '';
  let stuck = 0;
  while (steps++ < 4000) {
    await sleep(5);
    const hs = hostState;
    if (!hs) continue;
    phases.add(hs.phase);
    if (hs.phase === 'end') break;

    for (const b of bots) {
      const st = b.state;
      if (!st || !st.task) continue;
      const t = st.task;
      const key = `${st.phase}-${st.night}-${st.day}-${t.stage || ''}-${t.type}-${t.runoff}-${t.part}-${t.notice || ''}`;
      if (b.acted === key) continue;
      if (b.lazy && Math.random() < 0.7) continue;
      if (t.type === 'wolf' && !t.done) {
        const targets = [];
        const opts = t.options.map((o) => o.id);
        while (targets.length < t.count) { const x = rnd(opts); if (!targets.includes(x)) targets.push(x); }
        b.s.emit('player:action', { type: 'night', targets, veil: t.canVeil && Math.random() < 0.3, bite: t.canBite && Math.random() < 0.3 });
      } else if (['protect', 'seer'].includes(t.type) && !t.done) {
        b.s.emit('player:action', { type: 'night', target: rnd(t.options).id });
      } else if (t.type === 'suspect' && !t.done) {
        b.s.emit('player:action', { type: 'night', target: Math.random() < 0.8 ? rnd(t.options).id : null });
      } else if (t.type === 'witch' && !t.done) {
        const heal = t.canHeal && t.victims.length && Math.random() < 0.5 ? rnd(t.victims).id : null;
        const poison = t.canPoison && Math.random() < 0.3 ? rnd(t.options).id : null;
        b.s.emit('player:action', { type: 'night', heal, poison });
      } else if (t.type === 'vote') {
        if (t.canRing && Math.random() < 0.2) b.s.emit('player:action', { type: 'ring' });
        else b.s.emit('player:action', { type: 'vote', target: Math.random() < 0.9 && t.options.length ? rnd(t.options).id : 'none' });
      } else if (t.type === 'ferry') {
        b.s.emit('player:action', { type: 'ferry', target: rnd(t.options).id });
      }
      b.acted = key;
    }

    const key = `${hs.phase}-${hs.night}-${hs.day}-${JSON.stringify(hs.nightProgress || hs.vote && hs.vote.progress)}`;
    if (key === lastKey) stuck++; else { stuck = 0; lastKey = key; }
    const act = (type, extra) => host.emit('host:action', { type, ...extra });
    if (hs.phase === 'roles') act('firstNight');
    else if (hs.phase === 'morning') act('startDay');
    else if (hs.phase === 'day') {
      if (hs.card && hs.card.id === 'still' && Math.random() < 0.5) act('mute', { id: rnd(hs.players.filter((p) => p.alive)).id });
      act(hs.card && hs.card.id === 'fest' ? 'startNight' : 'startVote');
    } else if (hs.phase === 'voteResult') act('startNight');
    else if (stuck > 30 && hs.phase === 'night') act('forceNight');
    else if (stuck > 30 && hs.phase === 'vote') act('closeVote');
    else if (stuck > 60 && hs.phase === 'ferry') act('skipFerry');
  }
  const hs = hostState;
  if (hs.phase !== 'end') throw new Error(`Spiel mit ${n} hängt in Phase ${hs.phase}`);
  const roles = new Set(hs.players.map((p) => p.role));
  if (roles.has(null)) throw new Error('Am Ende fehlen Rollen');
  host.close();
  bots.forEach((b) => b.s.close());
  return { winner: hs.winner, nights: hs.night, days: hs.day, phases };
}

(async () => {
  await new Promise((r) => (server.listening ? r() : server.once('listening', r)));
  const results = {};
  const sizes = [6, 7, 8, 10, 12, 14, 16, 24, 32, 32, 32, 40];
  for (const n of sizes) {
    for (let k = 0; k < 4; k++) {
      const r = await playGame(n, { lazy: k === 3 ? 0.3 : 0 });
      const key = `${n} Spieler`;
      results[key] = results[key] || { dorf: 0, wolf: 0, solo: 0, maxNights: 0 };
      results[key][r.winner]++;
      results[key].maxNights = Math.max(results[key].maxNights, r.nights);
    }
  }
  const fastRes = { dorf: 0, wolf: 0, solo: 0, maxNights: 0, avgNights: 0 };
  for (let k = 0; k < 10; k++) {
    const r = await playGame(32, { fast: true });
    fastRes[r.winner]++; fastRes.maxNights = Math.max(fastRes.maxNights, r.nights); fastRes.avgNights += r.nights / 10;
  }
  results['32 schnell'] = fastRes;
  console.table(results);
  console.log('Räume im Speicher:', games.size);
  console.log('OK – alle Partien beendet.');
  process.exit(0);
})().catch((e) => { console.error('FEHLER:', e); process.exit(1); });
