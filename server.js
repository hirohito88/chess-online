// Шахматный сервер: отдаёт игру и передаёт ходы между игроками.
// Запуск: node server.js  (дополнительные пакеты не нужны)
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const PAGE = path.join(__dirname, 'index.html');


// ---------- приложение (PWA): манифест, значки, офлайн-режим
const ICONS = {
  '/icon-192.png': Buffer.from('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', 'base64'),
  '/icon-512.png': Buffer.from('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', 'base64'),
};
const MANIFEST = JSON.stringify({
  name: 'Шахматы', short_name: 'Шахматы', start_url: '/', scope: '/', display: 'standalone',
  background_color: '#1e3a2b', theme_color: '#1e3a2b', lang: 'ru',
  description: 'Шахматы и шашки: боты, тренеры, задачи и онлайн-игра с друзьями',
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
  ]
});
const SW = `const C='chess-v3';
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(['/','/manifest.webmanifest','/icon-192.png','/icon-512.png'])));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request.mode==='navigate'?'/':e.request,cp));return r}).catch(()=>caches.match(e.request.mode==='navigate'?'/':e.request)))});`;

const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];
  if (url === '/' || url === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(PAGE).pipe(res);
  } else if (ICONS[url]) {
    res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' }); res.end(ICONS[url]);
  } else if (url === '/manifest.webmanifest') {
    res.writeHead(200, { 'Content-Type': 'application/manifest+json; charset=utf-8' }); res.end(MANIFEST);
  } else if (url === '/sw.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache' }); res.end(SW);
  } else if (url === '/health') {
    res.end('ok');
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Не найдено');
  }
});

// ---------- маленький WebSocket без внешних библиотек
class Conn {
  constructor(sock) {
    this.sock = sock; this.buf = Buffer.alloc(0); this.open = true; this.h = {}; this.alive = true;
    sock.setNoDelay(true);
    sock.on('data', d => { this.buf = Buffer.concat([this.buf, d]); this.parse(); });
    sock.on('close', () => this.close());
    sock.on('error', () => this.close());
  }
  on(ev, fn) { this.h[ev] = fn; }
  parse() {
    while (this.buf.length >= 2) {
      const b0 = this.buf[0], b1 = this.buf[1], op = b0 & 15, masked = b1 & 128;
      let len = b1 & 127, off = 2;
      if (len === 126) { if (this.buf.length < 4) return; len = this.buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (this.buf.length < 10) return; len = Number(this.buf.readBigUInt64BE(2)); off = 10; }
      if (len > 400000) { this.close(); return; }
      const mo = masked ? 4 : 0;
      if (this.buf.length < off + mo + len) return;
      let data = this.buf.subarray(off + mo, off + mo + len);
      if (masked) { const m = this.buf.subarray(off, off + 4); data = Buffer.from(data.map((x, i) => x ^ m[i & 3])); }
      this.buf = this.buf.subarray(off + mo + len);
      this.alive = true;
      if (op === 8) { this.close(); return; }
      if (op === 9) { this.frame(10, data); continue; }
      if (op === 1 && this.h.message) this.h.message(data.toString('utf8'));
    }
  }
  frame(op, data) {
    if (!this.open) return;
    const len = data.length; let head;
    if (len < 126) head = Buffer.from([128 | op, len]);
    else if (len < 65536) { head = Buffer.alloc(4); head[0] = 128 | op; head[1] = 126; head.writeUInt16BE(len, 2); }
    else { head = Buffer.alloc(10); head[0] = 128 | op; head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
    try { this.sock.write(Buffer.concat([head, data])); } catch (e) {}
  }
  send(obj) { this.frame(1, Buffer.from(JSON.stringify(obj))); }
  close() { if (!this.open) return; this.open = false; try { this.sock.end(); } catch (e) {} if (this.h.close) this.h.close(); }
}
const clients = new Set();
server.on('upgrade', (req, sock) => {
  const key = req.headers['sec-websocket-key'];
  if (!key || String(req.headers.upgrade).toLowerCase() !== 'websocket') { sock.destroy(); return; }
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  const c = new Conn(sock); clients.add(c);
  c.on('message', txt => onMessage(c, txt));
  c.on('close', () => { clients.delete(c); unseek(c); leave(c); });
  c.send({ t: 'count', n: clients.size });
});
setInterval(() => { for (const c of clients) c.send({ t: 'count', n: clients.size }); }, 10000);
setInterval(() => { for (const c of clients) { if (!c.alive) { c.close(); continue; } c.alive = false; c.frame(9, Buffer.alloc(0)); } }, 25000);

// ---------- комнаты
const rooms = new Map();
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => { let c; do { c = Array.from({ length: 4 }, () => LETTERS[Math.random() * LETTERS.length | 0]).join(''); } while (rooms.has(c)); return c; };
const avaOf = d => ({ ava: Number.isInteger(d.ava) && d.ava >= -1 && d.ava < 40 ? d.ava : 0,
  img: typeof d.img === 'string' && d.img.length < 14000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d.img) ? d.img : null });
const clean = (s, n) => String(s || '').replace(/[<>]/g, '').slice(0, n);
const TCS = ['0', '1', '3', '3+2', '5', '10'];
const queue = [];
const xfers = new Map();
setInterval(() => { const now = Date.now(); for (const [k, v] of xfers) if (v.exp < now) xfers.delete(k); }, 60000);
const PRESETS = ['Привет!', 'Удачи!', 'Хороший ход!', 'Ой!', 'Спасибо за игру!', 'GG', 'Реванш?'];
function cleanChat(t) {
  return String(t).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120)
    .replace(/(https?:\/\/|www\.)\S+/gi, '[ссылка скрыта]')
    .replace(/\b[\w.-]+\.(com|ru|kz|net|org|me|io|gg|tk|xyz)\b\S*/gi, '[ссылка скрыта]')
    .replace(/@[\w.]{3,}/g, '[ник скрыт]')
    .replace(/\+?\d[\d\s\-()]{6,}\d/g, '[номер скрыт]');
}
function unseek(c) { const i = queue.findIndex(q => q.c === c); if (i >= 0) queue.splice(i, 1); }

function onMessage(c, txt) {
  let d; try { d = JSON.parse(txt); } catch (e) { return; }
  if (!d || typeof d.t !== 'string') return;
  if (d.t === 'xfer-put') {
    if (typeof d.data !== 'string' || d.data.length > 300000) return;
    if (xfers.size > 500) return c.send({ t: 'xfer-none' });
    let code; do { code = String(Math.floor(100000 + Math.random() * 900000)); } while (xfers.has(code));
    xfers.set(code, { data: d.data, exp: Date.now() + 10 * 60000 });
    return c.send({ t: 'xfer-code', code });
  }
  if (d.t === 'xfer-get') {
    const k = String(d.code || '').slice(0, 6), v = xfers.get(k);
    if (!v || v.exp < Date.now()) return c.send({ t: 'xfer-none' });
    xfers.delete(k); return c.send({ t: 'xfer-data', data: v.data });
  }
  if (d.t === 'seek') {
    unseek(c); leave(c);
    const tc = TCS.includes(d.tc) ? d.tc : '10';
    const me = { c, tc, nick: clean(d.nick, 20) || 'Игрок', cc: clean(d.cc, 2), ...avaOf(d) };
    const i = queue.findIndex(q => q.tc === tc && q.c !== c && q.c.open);
    if (i < 0) { queue.push(me); c.send({ t: 'seeking' }); return; }
    const other = queue.splice(i, 1)[0];
    const code = newCode();
    const r = { priv: false, p: [other.c, c], tc, names: [{ nick: other.nick, cc: other.cc, ava: other.ava, img: other.img }, { nick: me.nick, cc: me.cc, ava: me.ava, img: me.img }], white: Math.random() < 0.5 ? 0 : 1, re: null };
    rooms.set(code, r); other.c.room = code; other.c.idx = 0; c.room = code; c.idx = 1;
    start(r);
  } else if (d.t === 'unseek') {
    unseek(c);
  } else if (d.t === 'create') {
    unseek(c); leave(c);
    const code = newCode();
    rooms.set(code, { priv: true, p: [c], tc: TCS.includes(d.tc) ? d.tc : '10', names: [{ nick: clean(d.nick, 20) || 'Игрок', cc: clean(d.cc, 2), ...avaOf(d) }], white: 0, re: null });
    c.room = code; c.idx = 0;
    c.send({ t: 'created', code });
  } else if (d.t === 'join') {
    const code = clean(d.code, 4).toUpperCase(), r = rooms.get(code);
    if (!r) return c.send({ t: 'error', msg: 'Комната с таким кодом не найдена.' });
    if (r.p.length >= 2) return c.send({ t: 'error', msg: 'В этой комнате уже играют двое.' });
    if (r.p[0] === c) return c.send({ t: 'error', msg: 'Это твоя же комната. Дай код другу!' });
    unseek(c); leave(c);
    r.p.push(c); r.names.push({ nick: clean(d.nick, 20) || 'Игрок', cc: clean(d.cc, 2), ...avaOf(d) });
    c.room = code; c.idx = 1; r.white = Math.random() < 0.5 ? 0 : 1;
    start(r);
  } else if (d.t === 'leave') {
    leave(c);
  } else {
    const r = rooms.get(c.room); if (!r || r.p.length < 2) return;
    const opp = r.p[1 - c.idx];
    if (d.t === 'move' && d.m) {
      opp.send({ t: 'move', m: { f: d.m.f | 0, t: d.m.t | 0, promo: 'QRBN'.includes(d.m.promo) ? String(d.m.promo).slice(0, 1) : '' } });
    } else if (d.t === 'chat') {
      const now = Date.now(); if (now - (c.lastChat || 0) < 700) return; c.lastChat = now;
      let text = '';
      if (Number.isInteger(d.p) && PRESETS[d.p]) text = PRESETS[d.p];
      else if (r.priv && typeof d.text === 'string') text = cleanChat(d.text);
      if (text) opp.send({ t: 'chat', text });
    } else if (d.t === 'resign' || d.t === 'timeout') {
      opp.send({ t: d.t });
    } else if (d.t === 'rematch') {
      r.re = r.re || new Set(); r.re.add(c.idx);
      if (r.re.size === 2) { r.re = null; r.white = 1 - r.white; start(r); }
      else opp.send({ t: 'rematch-ask' });
    }
  }
}
function start(r) { r.p.forEach((c, i) => { const o = r.names[1 - i]; const opp = r.priv ? o : { nick: o.nick, cc: o.cc, ava: o.img ? 0 : o.ava, img: null };
  c.send({ t: 'start', color: i === r.white ? 'w' : 'b', tc: r.tc, opp, chat: !!r.priv }); }); }
function leave(c) {
  const r = rooms.get(c.room); if (!r) return;
  rooms.delete(c.room);
  for (const o of r.p) { if (o !== c) { o.send({ t: 'left' }); o.room = null; } }
  c.room = null;
}

server.listen(PORT, () => console.log('Шахматный сервер работает: http://localhost:' + PORT));
