'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const express = require('express');
const { Server } = require('socket.io');
const QRCode = require('qrcode');
const { Game } = require('./game');
const { _hinweis, ...ERZAEHLTEXTE } = require('./voices/texte.json');

const PORT = Number(process.env.PORT || 3000);
const GAME_TTL_MS = 4 * 60 * 60 * 1000; // Räume verschwinden nach 4 Stunden ohne Aktivität

const app = express();
app.disable('x-powered-by');
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));

app.get(['/leitung', '/lehrer'], (_req, res) => res.redirect('/host.html'));
app.get('/health', (_req, res) => res.type('text').send('ok'));

app.get('/qr', async (req, res) => {
  const text = String(req.query.text || '').slice(0, 300);
  if (!text) return res.sendStatus(400);
  try {
    const png = await QRCode.toBuffer(text, { margin: 1, width: 480, color: { dark: '#0d1424', light: '#ffffff' } });
    res.type('png').set('Cache-Control', 'public, max-age=3600').send(png);
  } catch {
    res.sendStatus(400);
  }
});

// Erzähltexte und Liste der vorhandenen MP3s (fehlt eine, spricht der Browser)
app.get('/erzaehler.json', (_req, res) => {
  let mp3 = [];
  try {
    mp3 = fs.readdirSync(path.join(__dirname, 'public', 'voices')).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4));
  } catch { /* noch keine MP3s vorhanden */ }
  res.set('Cache-Control', 'no-cache').json({ texte: ERZAEHLTEXTE, mp3 });
});

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: false }, pingInterval: 10000, pingTimeout: 20000 });

const games = new Map();

function newCode() {
  for (let i = 0; i < 1000; i++) {
    const code = String(crypto.randomInt(10000, 100000));
    if (!games.has(code)) return code;
  }
  throw new Error('Kein freier Spielcode');
}

function emitGame(game) {
  const room = io.sockets.adapter.rooms.get(game.code);
  if (!room) return;
  const hostView = game.hostView();
  for (const sid of room) {
    const s = io.sockets.sockets.get(sid);
    if (!s) continue;
    if (s.data.host) s.emit('state', hostView);
    else if (s.data.playerId) {
      const p = game.get(s.data.playerId);
      if (p) s.emit('state', game.playerView(p));
    }
  }
}

function attachPlayer(socket, game, p) {
  socket.data.code = game.code;
  socket.data.playerId = p.id;
  socket.join(game.code);
  p.connected = true;
}

function refreshConnected(game, playerId) {
  const room = io.sockets.adapter.rooms.get(game.code);
  let online = false;
  if (room) {
    for (const sid of room) {
      const s = io.sockets.sockets.get(sid);
      if (s && s.data.playerId === playerId) online = true;
    }
  }
  const p = game.get(playerId);
  if (p) p.connected = online;
}

const ok = (fn) => (typeof fn === 'function' ? fn : () => {});

io.on('connection', (socket) => {
  socket.on('host:create', (_data, cb) => {
    cb = ok(cb);
    const code = newCode();
    const game = new Game(code, emitGame);
    games.set(code, game);
    socket.data.code = code;
    socket.data.host = true;
    socket.join(code);
    cb({ code, hostToken: game.hostToken });
    emitGame(game);
  });

  socket.on('host:resume', (data, cb) => {
    cb = ok(cb);
    const game = games.get(String((data && data.code) || ''));
    if (!game || game.hostToken !== (data && data.hostToken)) return cb({ error: 'Spiel nicht gefunden.' });
    socket.data.code = game.code;
    socket.data.host = true;
    socket.join(game.code);
    cb({ code: game.code });
    emitGame(game);
  });

  socket.on('host:action', (a) => {
    const game = games.get(socket.data.code);
    if (!game || !socket.data.host || !a) return;
    if (a.type === 'kick') {
      const p = game.get(a.id);
      if (p && game.removePlayer(a.id)) {
        const room = io.sockets.adapter.rooms.get(game.code);
        for (const sid of room || []) {
          const s = io.sockets.sockets.get(sid);
          if (s && s.data.playerId === p.id) {
            s.emit('kicked');
            s.leave(game.code);
            s.data.playerId = null;
          }
        }
        game.changed();
      }
      return;
    }
    game.hostAction(a);
  });

  socket.on('player:join', (data, cb) => {
    cb = ok(cb);
    const game = games.get(String((data && data.code) || '').trim());
    if (!game) return cb({ error: 'Diesen Spielcode gibt es nicht.' });
    const res = game.addPlayer(data && data.name);
    if (res.error) return cb({ error: res.error });
    attachPlayer(socket, game, res.player);
    cb({ code: game.code, token: res.player.token });
    emitGame(game);
  });

  socket.on('player:resume', (data, cb) => {
    cb = ok(cb);
    const game = games.get(String((data && data.code) || ''));
    const p = game && game.byToken(data && data.token);
    if (!p) return cb({ error: 'Nicht mehr im Spiel.' });
    attachPlayer(socket, game, p);
    cb({ code: game.code });
    game.changed();
  });

  socket.on('player:action', (a) => {
    const game = games.get(socket.data.code);
    const p = game && game.get(socket.data.playerId);
    if (!p || !a) return;
    switch (a.type) {
      case 'night': game.nightAction(p, a); break;
      case 'vote': game.castVote(p, a.target); break;
      case 'ring': game.ring(p); break;
      case 'ferry': game.ferryAction(p, a.target); break;
      default: break;
    }
  });

  socket.on('disconnect', () => {
    const game = games.get(socket.data.code);
    if (game && socket.data.playerId) {
      refreshConnected(game, socket.data.playerId);
      game.changed();
    }
  });
});

setInterval(() => {
  const now = Date.now();
  for (const [code, game] of games) {
    if (now - game.lastActive > GAME_TTL_MS) games.delete(code);
  }
}, 10 * 60 * 1000).unref();

server.listen(PORT, () => {
  console.log(`Nebelhain läuft auf Port ${PORT}`);
});

module.exports = { server, games };
