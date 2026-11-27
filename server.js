// Шахматный сервер: отдаёт игру и передаёт ходы между игроками.
// Запуск: node server.js  (дополнительные пакеты не нужны)
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const PAGE = path.join(__dirname, 'index.html');

const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];
  if (url === '/' || url === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(PAGE).pipe(res);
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
      if (len > 65536) { this.close(); return; }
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
    else { head = Buffer.alloc(4); head[0] = 128 | op; head[1] = 126; head.writeUInt16BE(len, 2); }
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
const clean = (s, n) => String(s || '').replace(/[<>]/g, '').slice(0, n);
const TCS = ['0', '1', '3', '3+2', '5', '10'];
const queue = [];
function unseek(c) { const i = queue.findIndex(q => q.c === c); if (i >= 0) queue.splice(i, 1); }

function onMessage(c, txt) {
  let d; try { d = JSON.parse(txt); } catch (e) { return; }
  if (!d || typeof d.t !== 'string') return;
  if (d.t === 'seek') {
    unseek(c); leave(c);
    const tc = TCS.includes(d.tc) ? d.tc : '10';
    const me = { c, tc, nick: clean(d.nick, 20) || 'Игрок', cc: clean(d.cc, 2) };
    const i = queue.findIndex(q => q.tc === tc && q.c !== c && q.c.open);
    if (i < 0) { queue.push(me); c.send({ t: 'seeking' }); return; }
    const other = queue.splice(i, 1)[0];
    const code = newCode();
    const r = { p: [other.c, c], tc, names: [{ nick: other.nick, cc: other.cc }, { nick: me.nick, cc: me.cc }], white: Math.random() < 0.5 ? 0 : 1, re: null };
    rooms.set(code, r); other.c.room = code; other.c.idx = 0; c.room = code; c.idx = 1;
    start(r);
  } else if (d.t === 'unseek') {
    unseek(c);
  } else if (d.t === 'create') {
    unseek(c); leave(c);
    const code = newCode();
    rooms.set(code, { p: [c], tc: TCS.includes(d.tc) ? d.tc : '10', names: [{ nick: clean(d.nick, 20) || 'Игрок', cc: clean(d.cc, 2) }], white: 0, re: null });
    c.room = code; c.idx = 0;
    c.send({ t: 'created', code });
  } else if (d.t === 'join') {
    const code = clean(d.code, 4).toUpperCase(), r = rooms.get(code);
    if (!r) return c.send({ t: 'error', msg: 'Комната с таким кодом не найдена.' });
    if (r.p.length >= 2) return c.send({ t: 'error', msg: 'В этой комнате уже играют двое.' });
    if (r.p[0] === c) return c.send({ t: 'error', msg: 'Это твоя же комната. Дай код другу!' });
    unseek(c); leave(c);
    r.p.push(c); r.names.push({ nick: clean(d.nick, 20) || 'Игрок', cc: clean(d.cc, 2) });
    c.room = code; c.idx = 1; r.white = Math.random() < 0.5 ? 0 : 1;
    start(r);
  } else if (d.t === 'leave') {
    leave(c);
  } else {
    const r = rooms.get(c.room); if (!r || r.p.length < 2) return;
    const opp = r.p[1 - c.idx];
    if (d.t === 'move' && d.m) {
      opp.send({ t: 'move', m: { f: d.m.f | 0, t: d.m.t | 0, promo: 'QRBN'.includes(d.m.promo) ? String(d.m.promo).slice(0, 1) : '' } });
    } else if (d.t === 'resign' || d.t === 'timeout') {
      opp.send({ t: d.t });
    } else if (d.t === 'rematch') {
      r.re = r.re || new Set(); r.re.add(c.idx);
      if (r.re.size === 2) { r.re = null; r.white = 1 - r.white; start(r); }
      else opp.send({ t: 'rematch-ask' });
    }
  }
}
function start(r) { r.p.forEach((c, i) => c.send({ t: 'start', color: i === r.white ? 'w' : 'b', tc: r.tc, opp: r.names[1 - i] })); }
function leave(c) {
  const r = rooms.get(c.room); if (!r) return;
  rooms.delete(c.room);
  for (const o of r.p) { if (o !== c) { o.send({ t: 'left' }); o.room = null; } }
  c.room = null;
}

server.listen(PORT, () => console.log('Шахматный сервер работает: http://localhost:' + PORT));
