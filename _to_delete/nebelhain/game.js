'use strict';
// Spiel-Engine "Die Nacht von Nebelhain" – reine Logik, kein Netzwerk.
const crypto = require('crypto');

const TEAM_NAMES = { wolf: 'Wölfe', dorf: 'Dorf', solo: 'Irrlicht' };

const ROLES = {
  werwolf: { name: 'Werwolf', team: 'wolf', desc: 'Du wählst nachts gemeinsam mit den anderen Wölfen ein Opfer. Tagsüber tarnst du dich.' },
  nebelwolf: { name: 'Nebelwolf', team: 'wolf', desc: 'Du bist ein Wolf. Einmal pro Spiel kannst du das Opfer verhüllen – seine Rolle bleibt am Morgen geheim.' },
  alphawolf: { name: 'Alphawolf', team: 'wolf', desc: 'Du bist ein Wolf. Einmal pro Spiel kannst du beißen statt töten: Das Opfer lebt weiter, wird aber heimlich zum Werwolf.' },
  dorf: { name: 'Dorfbewohner', team: 'dorf', desc: 'Du hast keine Fähigkeit – nur deinen Verstand und deine Stimme. Finde die Wölfe!' },
  seherin: { name: 'Seherin', team: 'dorf', desc: 'Jede Nacht erfährst du, ob eine Person zu den Wölfen gehört. Bei Vollmond siehst du sogar die genaue Rolle.' },
  hexe: { name: 'Kräuterhexe', team: 'dorf', desc: 'Du hast je einmal einen Heiltrank (rettet ein Opfer der Wölfe) und einen Gifttrank (tötet eine Person).' },
  laterne: { name: 'Laternenwächterin', team: 'dorf', desc: 'Jede Nacht schützt du eine Person vor den Wölfen – nie zweimal hintereinander dieselbe, dich selbst nur einmal pro Spiel. Bei Vollmond ruhst du.' },
  gloeckner: { name: 'Glöckner', team: 'dorf', desc: 'Einmal pro Spiel kannst du während einer Abstimmung die Glocke läuten: Die Abstimmung beginnt neu, und alle erfahren, dass du der Glöckner bist.' },
  totengraeberin: { name: 'Totengräberin', team: 'dorf', desc: 'Wer hinausgewählt wird, nimmt seine Rolle mit ins Grab – nur du erfährst sie in der folgenden Nacht.' },
  faehrmann: { name: 'Fährmann', team: 'dorf', desc: 'Scheidest du aus, nimmst du sofort eine Person deiner Wahl mit über den Fluss.' },
  irrlicht: { name: 'Irrlicht', team: 'solo', desc: 'Du spielst allein: Du gewinnst sofort, wenn das Dorf dich hinauswählt. Stirbst du nachts, hast du verloren.' },
};

const NEBEL = [
  { id: 'dicht', title: 'Dichter Nebel', text: 'Die Abstimmung ist heute geheim – erst am Ende wird das Ergebnis gezeigt.' },
  { id: 'klar', title: 'Klare Sicht', text: '' },
  { id: 'fluester', title: 'Flüsternebel', text: 'Heute wird nur geflüstert – und nur mit den direkten Sitznachbarn. 2 Minuten.', seconds: 120 },
  { id: 'fest', title: 'Laternenfest', text: 'Heute wird niemand hinausgewählt. Nutzt die Zeit zum Reden – danach beginnt direkt die Nacht.' },
  { id: 'sturm', title: 'Sturmnebel', text: 'Der Sturm drängt zur Eile: nur 60 Sekunden Diskussion.', seconds: 60 },
  { id: 'still', title: 'Stiller Morgen', text: 'Wer heute als Erstes spricht, darf nicht abstimmen. Die Spielleitung entzieht die Stimme.' },
  { id: 'zwei', title: 'Zwei Wege', text: 'Heute gibt es zwei Abstimmungen hintereinander – jede braucht mehr als die Hälfte aller Stimmen.' },
  { id: 'gestaendnis', title: 'Nebelgeständnis', text: 'Reihum nennt jede Person eine Rolle, die sie NICHT hat. Lügen ist erlaubt.' },
];

const MIN_PLAYERS = Number(process.env.MIN_PLAYERS || 6);
const MAX_PLAYERS = 40;
const ABSTAIN = 'none';

const rid = () => crypto.randomBytes(6).toString('hex');
const newToken = () => crypto.randomBytes(18).toString('base64url');
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Rollenverteilung: ca. ein Wolf auf vier Personen, Sonderrollen je nach Gruppengröße.
function distribution(n) {
  const wolves = Math.max(1, Math.floor((n + 2) / 4));
  const wolfSpecials = [];
  if (n >= 8) wolfSpecials.push('nebelwolf');
  if (n >= 12) wolfSpecials.push('alphawolf');
  const roles = [];
  for (let i = 0; i < wolves; i++) roles.push(wolfSpecials[i] || 'werwolf');
  roles.push('seherin', 'hexe');
  if (n >= 8) roles.push('laterne');
  if (n >= 10) roles.push('faehrmann');
  if (n >= 12) roles.push('gloeckner', 'irrlicht');
  if (n >= 14) roles.push('totengraeberin');
  while (roles.length < n) roles.push('dorf');
  return roles.slice(0, n);
}

function freshPlayerState(p) {
  Object.assign(p, { alive: true, role: null, bitten: false, revealed: false, used: {}, log: [], muted: false });
}

class Game {
  constructor(code, onChange) {
    this.code = code;
    this.hostToken = newToken();
    this.onChange = onChange || (() => {});
    this.players = [];
    this.settings = { discussion: 120, nebel: true, vollmond: true, tempo: 'normal' };
    this.reset();
    this.touch();
  }

  reset() {
    this.phase = 'lobby';
    this.night = 0;
    this.day = 0;
    this.nd = null;
    this.vote = null;
    this.card = null;
    this.deck = [];
    this.timerEnd = null;
    this.timerLeft = null;
    this.discussion = this.settings.discussion;
    this.announcement = null;
    this.winner = null;
    this.ferry = null;
    this.pendingFerry = null;
    this.lynched = [];
    this.lastProtected = null;
    for (const p of this.players) freshPlayerState(p);
  }

  touch() { this.lastActive = Date.now(); }
  changed() { this.touch(); this.onChange(this); }
  get(id) { return this.players.find((p) => p.id === id); }
  byToken(t) { return this.players.find((p) => p.token === t); }
  alive() { return this.players.filter((p) => p.alive); }
  isWolf(p) { return !!p.role && ROLES[p.role].team === 'wolf'; }
  roleName(p) { return ROLES[p.role].name; }

  // ---------- Lobby ----------
  addPlayer(rawName) {
    if (this.phase !== 'lobby') return { error: 'Das Spiel läuft bereits. Warte auf die nächste Runde.' };
    if (this.players.length >= MAX_PLAYERS) return { error: 'Das Spiel ist voll.' };
    const name = String(rawName || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
    if (name.length < 2) return { error: 'Der Name braucht mindestens 2 Zeichen.' };
    if (this.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) return { error: 'Diesen Namen gibt es schon – nimm einen anderen.' };
    const p = { id: rid(), token: newToken(), name, connected: true };
    freshPlayerState(p);
    this.players.push(p);
    this.changed();
    return { player: p };
  }

  removePlayer(id) {
    if (this.phase !== 'lobby') return false;
    const before = this.players.length;
    this.players = this.players.filter((p) => p.id !== id);
    return this.players.length !== before;
  }

  // ---------- Steuerung durch die Lehrkraft ----------
  hostAction(a) {
    const type = a && a.type;
    switch (type) {
      case 'settings':
        if (this.phase === 'lobby') {
          const d = Number(a.discussion);
          if (Number.isFinite(d)) this.settings.discussion = Math.min(600, Math.max(30, Math.round(d)));
          if (typeof a.nebel === 'boolean') this.settings.nebel = a.nebel;
          if (typeof a.vollmond === 'boolean') this.settings.vollmond = a.vollmond;
          if (a.tempo === 'normal' || a.tempo === 'schnell') this.settings.tempo = a.tempo;
        }
        break;
      case 'start': this.start(); break;
      case 'firstNight': if (this.phase === 'roles') this.nightStart(); break;
      case 'forceNight': if (this.phase === 'night') this.forceNight(); break;
      case 'startDay': if (this.phase === 'morning') this.dayStart(); break;
      case 'timer':
        if (this.phase === 'day') {
          if (a.run) {
            const secs = this.timerLeft != null ? this.timerLeft : this.discussion;
            this.timerEnd = Date.now() + secs * 1000;
            this.timerLeft = null;
          } else if (this.timerEnd) {
            this.timerLeft = Math.max(0, Math.round((this.timerEnd - Date.now()) / 1000));
            this.timerEnd = null;
          }
        }
        break;
      case 'timerReset':
        if (this.phase === 'day') { this.timerEnd = null; this.timerLeft = null; }
        break;
      case 'startVote':
        if (this.phase === 'day' && !(this.card && this.card.id === 'fest')) this.startVote({ part: 1 });
        break;
      case 'closeVote': if (this.phase === 'vote') this.closeVote(); break;
      case 'startNight':
        if (this.phase === 'voteResult' || (this.phase === 'day' && this.card && this.card.id === 'fest')) this.nightStart();
        break;
      case 'skipFerry': if (this.phase === 'ferry') this.finishFerry(null); break;
      case 'mute': {
        const p = this.get(a.id);
        if (p && p.alive && (this.phase === 'day' || this.phase === 'vote')) {
          p.muted = !p.muted;
          if (this.vote) delete this.vote.votes[p.id];
          if (this.phase === 'vote') this.checkVoteComplete();
        }
        break;
      }
      case 'newGame': if (this.phase === 'end') this.reset(); break;
      case 'abort': this.reset(); break;
      case 'timeUp': if (this.phase !== 'lobby' && this.phase !== 'end') this.end('zeit'); break;
      default: return;
    }
    this.changed();
  }

  start() {
    if (this.phase !== 'lobby' || this.players.length < MIN_PLAYERS) return;
    const roles = shuffle(distribution(this.players.length));
    shuffle(this.players).forEach((p, i) => { p.role = roles[i]; });
    this.deck = shuffle(NEBEL.map((c) => c.id));
    this.discussion = this.settings.discussion;
    this.phase = 'roles';
    this.announcement = {
      title: 'Willkommen in Nebelhain',
      lines: [
        'Alle haben eine geheime Rolle bekommen. Schaut sie euch verdeckt an – Hand vors Handy!',
        'Die Wölfe sehen auf ihrem Handy, wer zu ihrem Rudel gehört.',
        'Sind alle bereit, beginnt die erste Nacht.',
      ],
    };
  }

  // ---------- Nacht ----------
  nightStart() {
    this.night += 1;
    this.vote = null;
    this.card = null;
    this.timerEnd = null;
    this.timerLeft = null;
    for (const p of this.players) p.muted = false;
    const every = this.settings.tempo === 'schnell' ? 2 : 3;
    const vollmond = this.settings.vollmond && this.night % every === 0;
    this.nd = { vollmond, stage: 'A', done: {}, protect: null, wolf: {}, targets: [], veil: false, bite: false, heal: null, poison: null, suspicion: {} };
    const tg = this.alive().find((p) => p.role === 'totengraeberin');
    if (tg) {
      for (const id of this.lynched) {
        const l = this.get(id);
        if (l) tg.log.push(`Nacht ${this.night}: ${l.name} war ${this.roleName(l)}.`);
      }
    }
    this.lynched = [];
    this.phase = 'night';
    this.announcement = {
      title: vollmond ? `Vollmondnacht ${this.night}` : `Nacht ${this.night}`,
      lines: vollmond
        ? ['Der Vollmond steht über Nebelhain – die Wölfe holen sich heute zwei Opfer.', 'Alle schauen nur auf ihr eigenes Handy. Jede Person hat eine Aufgabe, so verrät niemand seine Rolle.']
        : ['Nebel legt sich über das Dorf.', 'Alle schauen nur auf ihr eigenes Handy. Jede Person hat eine Aufgabe, so verrät niemand seine Rolle.'],
    };
    this.checkNight();
  }

  witchNeeded(p) {
    if (!p || !p.alive || p.role !== 'hexe') return false;
    return (!p.used.heal && this.nd.targets.length > 0) || !p.used.poison;
  }

  nightTask(p) {
    const nd = this.nd;
    if (!nd || !p.alive) return null;
    const others = this.alive().filter((x) => x.id !== p.id).map((x) => x.id);
    if (nd.stage === 'A') {
      if (this.isWolf(p)) {
        const options = this.alive().filter((x) => !this.isWolf(x)).map((x) => x.id);
        return {
          type: 'wolf',
          count: Math.min(nd.vollmond ? 2 : 1, options.length),
          options,
          canVeil: p.role === 'nebelwolf' && !p.used.veil,
          canBite: p.role === 'alphawolf' && !p.used.bite,
        };
      }
      if (p.role === 'laterne' && !nd.vollmond) {
        const options = this.alive()
          .filter((x) => x.id !== this.lastProtected && (x.id !== p.id || !p.used.self))
          .map((x) => x.id);
        return { type: 'protect', options };
      }
      if (p.role === 'seherin') return { type: 'seer', exact: nd.vollmond, options: others };
      return { type: 'suspect', options: others };
    }
    if (nd.stage === 'B') {
      if (this.witchNeeded(p)) {
        return { type: 'witch', victims: nd.targets.slice(), canHeal: !p.used.heal, canPoison: !p.used.poison, options: others };
      }
      return { type: 'wait' };
    }
    return null;
  }

  nightAction(p, a) {
    if (this.phase !== 'night' || !p || !a) return;
    const nd = this.nd;
    const task = this.nightTask(p);
    if (!task || task.type === 'wait' || nd.done[p.id]) return;
    const valid = (id) => task.options.includes(id);
    switch (task.type) {
      case 'wolf': {
        const targets = [...new Set((Array.isArray(a.targets) ? a.targets : []).filter(valid))].slice(0, task.count);
        if (targets.length < Math.max(1, task.count)) return;
        nd.wolf[p.id] = { targets, veil: !!(a.veil && task.canVeil), bite: !!(a.bite && task.canBite) };
        break;
      }
      case 'protect':
        if (!valid(a.target)) return;
        nd.protect = a.target;
        if (a.target === p.id) p.used.self = true;
        break;
      case 'seer': {
        if (!valid(a.target)) return;
        const t = this.get(a.target);
        const txt = task.exact
          ? `${t.name} ist ${this.roleName(t)}.`
          : `${t.name} gehört ${this.isWolf(t) ? 'ZU DEN WÖLFEN' : 'nicht zu den Wölfen'}.`;
        p.log.push(`Nacht ${this.night}: ${txt}`);
        break;
      }
      case 'suspect':
        if (a.target && valid(a.target)) nd.suspicion[a.target] = (nd.suspicion[a.target] || 0) + 1;
        break;
      case 'witch': {
        const heal = task.canHeal && task.victims.includes(a.heal) ? a.heal : null;
        const poison = task.canPoison && valid(a.poison) ? a.poison : null;
        nd.heal = heal;
        nd.poison = poison;
        if (heal) p.used.heal = true;
        if (poison) p.used.poison = true;
        break;
      }
      default: return;
    }
    nd.done[p.id] = true;
    this.checkNight();
    this.changed();
  }

  nightActors() {
    return this.alive().filter((p) => {
      const t = this.nightTask(p);
      return t && t.type !== 'wait';
    });
  }

  nightProgress() {
    const actors = this.nightActors();
    return { done: actors.filter((p) => this.nd.done[p.id]).length, total: actors.length };
  }

  checkNight() {
    if (this.phase !== 'night') return;
    const actors = this.nightActors();
    if (actors.every((p) => this.nd.done[p.id])) this.advanceNight();
  }

  finalizeWolves() {
    const nd = this.nd;
    const tally = {};
    let veil = false;
    let bite = false;
    for (const v of Object.values(nd.wolf)) {
      v.targets.forEach((id) => { tally[id] = (tally[id] || 0) + 1; });
      veil = veil || v.veil;
      bite = bite || v.bite;
    }
    const prey = this.alive().filter((x) => !this.isWolf(x));
    const count = Math.min(nd.vollmond ? 2 : 1, prey.length);
    // Zufällige Reihenfolge, dann stabil nach Stimmen sortieren = zufälliger Tiebreak.
    let ranked = shuffle(Object.keys(tally)).sort((x, y) => tally[y] - tally[x]);
    if (ranked.length < count && this.alive().some((x) => this.isWolf(x))) {
      // Niemand (oder zu wenige) aus dem Rudel hat gewählt – Zufall.
      const rest = shuffle(prey.map((x) => x.id).filter((id) => !ranked.includes(id)));
      ranked = ranked.concat(rest);
    }
    nd.targets = ranked.slice(0, count);
    nd.veil = veil;
    nd.bite = bite;
    for (const w of this.alive()) {
      if (w.role === 'nebelwolf' && veil) w.used.veil = true;
      if (w.role === 'alphawolf' && bite) w.used.bite = true;
    }
  }

  advanceNight() {
    const nd = this.nd;
    if (nd.stage === 'A') {
      this.finalizeWolves();
      const witch = this.alive().find((p) => p.role === 'hexe');
      if (this.witchNeeded(witch)) {
        nd.stage = 'B';
        nd.done = {};
        return;
      }
    }
    this.resolveNight();
  }

  forceNight() {
    if (this.nd.stage === 'A') this.advanceNight();
    else this.resolveNight();
  }

  resolveNight() {
    const nd = this.nd;
    const deaths = [];
    const lines = [];
    let bitten = null;
    nd.targets.forEach((vid, i) => {
      const v = this.get(vid);
      if (!v || !v.alive) return;
      if (nd.protect === vid || nd.heal === vid) return; // gerettet
      if (i === 0 && nd.bite) { bitten = v; return; }
      deaths.push({ p: v, reveal: !nd.veil });
    });
    if (nd.poison) {
      const v = this.get(nd.poison);
      if (v && v.alive && !deaths.some((d) => d.p === v)) {
        deaths.push({ p: v, reveal: true });
        if (bitten === v) bitten = null;
      }
    }
    if (bitten) {
      bitten.role = 'werwolf';
      bitten.bitten = true;
      bitten.log.push(`Nacht ${this.night}: Der Alphawolf hat dich gebissen. Du bist jetzt ein WERWOLF und spielst ab sofort für das Rudel.`);
    }
    this.lastProtected = nd.protect;
    for (const d of shuffle(deaths)) {
      this.kill(d.p, d.reveal);
      lines.push(d.reveal
        ? `${d.p.name} wurde tot aufgefunden. Rolle: ${this.roleName(d.p)}.`
        : `${d.p.name} wurde tot aufgefunden. Die Rolle bleibt im Nebel verhüllt.`);
    }
    if (!deaths.length) lines.push('Wie durch ein Wunder ist in dieser Nacht niemand gestorben.');
    const sus = Object.entries(nd.suspicion).sort((x, y) => y[1] - x[1]);
    if (sus.length && sus[0][1] >= 2) {
      const s = this.get(sus[0][0]);
      if (s && s.alive) lines.push(`Nebelgeflüster: Der größte Verdacht der Nacht fiel auf ${s.name}.`);
    }
    this.announcement = { title: `Morgen ${this.night}`, lines };
    this.nd = null;
    this.afterDeaths('morning');
  }

  // ---------- Tod, Fährmann, Sieg ----------
  kill(p, reveal) {
    if (!p.alive) return;
    p.alive = false;
    p.revealed = !!reveal;
    p.muted = false;
    if (p.role === 'faehrmann') this.pendingFerry = p.id;
  }

  afterDeaths(resume) {
    if (this.pendingFerry) {
      this.ferry = { by: this.pendingFerry, resume };
      this.pendingFerry = null;
      this.phase = 'ferry';
      return;
    }
    if (this.checkWin()) return;
    if (resume === 'vote2') this.startVote({ part: 2 });
    else this.phase = resume;
  }

  ferryAction(p, targetId) {
    if (this.phase !== 'ferry' || !this.ferry || p.id !== this.ferry.by) return;
    const t = this.get(targetId);
    if (!t || !t.alive) return;
    this.finishFerry(t.id);
    this.changed();
  }

  finishFerry(targetId) {
    const f = this.ferry;
    this.ferry = null;
    const by = this.get(f.by);
    const t = targetId && this.get(targetId);
    if (by) by.revealed = true;
    if (t && t.alive) {
      this.kill(t, true);
      this.announcement.lines.push(`Der Fährmann ${by ? by.name : ''} nimmt ${t.name} mit über den Fluss. Rolle: ${this.roleName(t)}.`);
    } else {
      this.announcement.lines.push(`Der Fährmann ${by ? by.name : ''} fährt allein über den Fluss.`);
    }
    this.afterDeaths(f.resume);
  }

  checkWin() {
    const alive = this.alive();
    const w = alive.filter((p) => this.isWolf(p)).length;
    const o = alive.length - w;
    let winner = null;
    if (w === 0) winner = 'dorf';
    else if (w >= o) winner = 'wolf';
    if (winner) { this.end(winner); return true; }
    return false;
  }

  end(winner, extra) {
    this.winner = winner;
    this.phase = 'end';
    this.timerEnd = null;
    this.timerLeft = null;
    this.vote = null;
    this.nd = null;
    const titles = {
      dorf: 'Das Dorf hat gewonnen!',
      wolf: 'Die Wölfe haben gewonnen!',
      solo: 'Das Irrlicht hat gewonnen!',
      zeit: 'Die Zeit ist um!',
    };
    const prev = winner !== 'zeit' && this.announcement && this.announcement.title !== titles[winner] ? this.announcement.lines : [];
    const lines = [...prev];
    if (extra) lines.push(extra);
    lines.push(winner === 'dorf'
      ? 'Alle Wölfe sind besiegt. Der Nebel lichtet sich über Nebelhain.'
      : winner === 'wolf'
        ? 'Das Rudel ist so groß wie der Rest des Dorfes. Nebelhain gehört den Wölfen.'
        : winner === 'solo'
          ? 'Das Dorf hat das Irrlicht hinausgewählt – genau das wollte es.'
          : 'Der Nebel lichtet sich, bevor die Nacht entschieden ist. Unentschieden – hier sind alle Rollen.');
    this.announcement = { title: titles[winner], lines };
  }

  // ---------- Tag & Abstimmung ----------
  dayStart() {
    this.day += 1;
    this.phase = 'day';
    this.card = null;
    this.timerEnd = null;
    this.timerLeft = null;
    this.discussion = this.settings.discussion;
    if (this.settings.nebel && this.day >= 2) {
      if (!this.deck.length) this.deck = shuffle(NEBEL.map((c) => c.id));
      const id = this.deck.pop();
      const c = { ...NEBEL.find((x) => x.id === id) };
      if (c.id === 'klar') {
        const three = shuffle(this.alive()).slice(0, 3);
        const anyWolf = three.some((p) => this.isWolf(p));
        c.text = `Der Nebel lichtet sich kurz: Unter ${three.map((p) => p.name).join(', ')} ist ${anyWolf ? 'MINDESTENS EIN Wolf' : 'KEIN Wolf'}.`;
      }
      if (c.seconds) this.discussion = c.seconds;
      this.card = c;
    }
    const morning = this.announcement && this.phase === 'day' ? this.announcement.lines : [];
    this.announcement = { title: `Tag ${this.day}`, lines: [...morning, 'Diskutiert: Wer könnte ein Wolf sein?'] };
  }

  eligibleVoters() { return this.alive().filter((p) => !p.muted); }

  startVote({ candidates, runoff, part }) {
    this.phase = 'vote';
    this.timerEnd = null;
    this.timerLeft = null;
    this.vote = {
      candidates: candidates || this.alive().map((p) => p.id),
      votes: {},
      secret: !!(this.card && this.card.id === 'dicht'),
      absolute: !!(this.card && this.card.id === 'zwei'),
      part: part || (this.vote && this.vote.part) || 1,
      runoff: !!runoff,
      notice: null,
    };
  }

  castVote(p, target) {
    const v = this.vote;
    if (this.phase !== 'vote' || !v || !p.alive || p.muted) return;
    if (target !== ABSTAIN && (!v.candidates.includes(target) || target === p.id)) return;
    v.votes[p.id] = target;
    this.checkVoteComplete();
    this.changed();
  }

  checkVoteComplete() {
    const el = this.eligibleVoters();
    if (el.length && el.every((p) => this.vote.votes[p.id])) this.closeVote();
  }

  ring(p) {
    const v = this.vote;
    if (this.phase !== 'vote' || !v || !p.alive || p.role !== 'gloeckner' || p.used.ring) return;
    p.used.ring = true;
    p.revealed = true;
    v.votes = {};
    v.notice = `Die Glocke läutet! ${p.name} ist der Glöckner. Die Abstimmung beginnt von vorn.`;
    this.changed();
  }

  tally() {
    const t = {};
    for (const [voter, target] of Object.entries(this.vote.votes)) {
      const vp = this.get(voter);
      if (target !== ABSTAIN && vp && vp.alive && !vp.muted) t[target] = (t[target] || 0) + 1;
    }
    return t;
  }

  closeVote() {
    const v = this.vote;
    if (!v) return;
    const eligible = this.eligibleVoters();
    const tally = this.tally();
    const entries = Object.entries(tally).sort((x, y) => y[1] - x[1]);
    const lines = [];
    const summary = entries.map(([id, n]) => `${this.get(id).name} ${n}`).join(' · ');
    lines.push(summary ? `Stimmen: ${summary}` : 'Es wurden keine Stimmen abgegeben.');
    let lynch = null;
    if (v.absolute) {
      if (entries.length && entries[0][1] > eligible.length / 2) lynch = entries[0][0];
      else lines.push('Keine absolute Mehrheit – niemand scheidet aus.');
    } else if (entries.length) {
      const top = entries.filter((e) => e[1] === entries[0][1]).map((e) => e[0]);
      if (top.length === 1) lynch = top[0];
      else if (!v.runoff) {
        this.startVote({ candidates: top, runoff: true, part: v.part });
        this.vote.notice = `Gleichstand! Stichwahl zwischen ${top.map((id) => this.get(id).name).join(' und ')}.`;
        return;
      } else lines.push('Wieder Gleichstand – heute scheidet niemand aus.');
    }
    const resume = v.absolute && v.part === 1 ? 'vote2' : 'voteResult';
    this.vote = null;
    this.announcement = { title: v.absolute ? `Abstimmung ${v.part} von 2` : 'Das Dorf hat entschieden', lines };
    if (lynch) {
      const p = this.get(lynch);
      if (p.role === 'irrlicht') {
        this.kill(p, true);
        this.end('solo', `${p.name} wurde hinausgewählt – und war das Irrlicht!`);
        return;
      }
      this.kill(p, false);
      this.lynched.push(p.id);
      lines.push(`${p.name} wurde vom Dorf hinausgewählt. Die Rolle nimmt ${p.name} mit ins Grab.`);
    }
    this.phase = 'voteResult';
    this.afterDeaths(resume);
  }

  // ---------- Ansichten ----------
  publicPlayers(withRoles) {
    return this.players.map((p) => ({
      id: p.id,
      name: p.name,
      alive: p.alive,
      connected: p.connected,
      muted: p.muted,
      role: (withRoles || p.revealed) && p.role ? this.roleName(p) : null,
      bitten: withRoles ? p.bitten : undefined,
    }));
  }

  names(ids) { return ids.map((id) => ({ id, name: (this.get(id) || {}).name || '?' })); }

  hostView() {
    const ended = this.phase === 'end';
    const view = {
      code: this.code,
      phase: this.phase,
      night: this.night,
      day: this.day,
      settings: this.settings,
      minPlayers: MIN_PLAYERS,
      players: this.publicPlayers(ended),
      announcement: this.announcement,
      card: this.card,
      timerEnd: this.timerEnd,
      timerLeft: this.timerLeft,
      discussion: this.discussion,
      vollmond: !!(this.nd && this.nd.vollmond),
      winner: this.winner,
      now: Date.now(),
    };
    if (this.phase === 'lobby') {
      const counts = {};
      for (const r of distribution(Math.max(this.players.length, MIN_PLAYERS))) counts[ROLES[r].name] = (counts[ROLES[r].name] || 0) + 1;
      view.distribution = Object.entries(counts).map(([name, n]) => ({ name, n }));
    }
    if (this.phase === 'night') view.nightProgress = this.nightProgress();
    if (this.phase === 'vote' && this.vote) {
      const v = this.vote;
      const tally = this.tally();
      const el = this.eligibleVoters();
      view.vote = {
        candidates: this.names(v.candidates),
        secret: v.secret,
        absolute: v.absolute,
        part: v.part,
        runoff: v.runoff,
        notice: v.notice,
        progress: { done: el.filter((p) => v.votes[p.id]).length, total: el.length },
        tally: v.secret ? null : v.candidates.map((id) => ({ id, name: this.get(id).name, n: tally[id] || 0 })),
      };
    }
    if (this.phase === 'ferry' && this.ferry) view.ferryBy = (this.get(this.ferry.by) || {}).name;
    // Geheime Rollenliste nur für die Lehrkraft (wird im Browser erst auf Knopfdruck gezeigt).
    view.secret = this.players.map((p) => ({ name: p.name, alive: p.alive, role: p.role ? this.roleName(p) : null, bitten: p.bitten }));
    return view;
  }

  playerView(p) {
    const ended = this.phase === 'end';
    const role = p.role ? { key: p.role, name: ROLES[p.role].name, desc: ROLES[p.role].desc, team: TEAM_NAMES[ROLES[p.role].team] } : null;
    const view = {
      code: this.code,
      phase: this.phase,
      night: this.night,
      day: this.day,
      me: { id: p.id, name: p.name, alive: p.alive, muted: p.muted, role, bitten: p.bitten },
      players: this.publicPlayers(ended),
      announcement: this.announcement,
      card: this.card,
      log: p.log.slice(-10),
      winner: this.winner,
      vollmond: !!(this.nd && this.nd.vollmond),
      task: null,
    };
    if (this.isWolf(p) && !ended) {
      view.pack = this.players.filter((x) => x.id !== p.id && this.isWolf(x)).map((x) => ({ name: x.name, alive: x.alive }));
    }
    if (this.phase === 'night' && p.alive) {
      const t = this.nightTask(p);
      if (t) {
        const done = !!this.nd.done[p.id];
        const task = { ...t, done, stage: this.nd.stage, night: this.night };
        if (t.options) task.options = this.names(t.options);
        if (t.victims) task.victims = this.names(t.victims);
        if (t.type === 'wolf') {
          task.mine = this.nd.wolf[p.id] ? this.names(this.nd.wolf[p.id].targets) : null;
          task.mates = this.alive().filter((x) => x.id !== p.id && this.isWolf(x)).map((x) => ({
            name: x.name,
            targets: this.nd.wolf[x.id] ? this.names(this.nd.wolf[x.id].targets).map((n) => n.name) : null,
          }));
        }
        view.task = task;
      }
    }
    if (this.phase === 'vote' && this.vote && p.alive) {
      if (p.muted) view.task = { type: 'muted' };
      else {
        view.task = {
          type: 'vote',
          options: this.names(this.vote.candidates.filter((id) => id !== p.id)),
          mine: this.vote.votes[p.id] || null,
          canRing: p.role === 'gloeckner' && !p.used.ring,
          runoff: this.vote.runoff,
          absolute: this.vote.absolute,
          part: this.vote.part,
          notice: this.vote.notice,
        };
      }
    }
    if (this.phase === 'ferry' && this.ferry && this.ferry.by === p.id) {
      view.task = { type: 'ferry', options: this.names(this.alive().map((x) => x.id)) };
    }
    return view;
  }
}

module.exports = { Game, ROLES, NEBEL, distribution, MIN_PLAYERS, MAX_PLAYERS, ABSTAIN };
