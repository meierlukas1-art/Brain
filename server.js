'use strict';
/*
 * Punkte-App – Server
 * Keine externen Abhängigkeiten: nur Node.js (>= 18).
 * Daten liegen in DATA_DIR/db.json (wird bei jeder Änderung atomar geschrieben).
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PASSWORD_FILE = path.join(DATA_DIR, 'start-passwoerter.txt');
const PUBLIC_DIR = path.join(__dirname, 'public');
const ADMINS = (process.env.ADMINS || 'lukas')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

const SESSION_DAYS = 60;
// Jede Person darf pro Tag (deutsche Zeit, Reset um Mitternacht) insgesamt höchstens
// DAILY_LIMIT ihrer eigenen Punkte vergeben – egal an wen.
const DAILY_LIMIT = 5;
const MAX_AMOUNT = DAILY_LIMIT;
const TIMEZONE = 'Europe/Berlin';
const MAX_REASON = 200;
const MIN_VALUE = -1000;
const MAX_VALUE = 1000;

// Die 7 Personen. Reihenfolge = Wert (am meisten wert zuerst).
// Die Werte (Multiplikatoren) sind Startwerte für eine neue Datenbank. Danach kann sie NUR ein
// Admin (ADMINS, Standard: lukas) in der App ändern; die Werte in der Datenbank gelten.
const PEOPLE = [
  { id: 'caspar', name: 'Caspar', currency: 'Caspar-Punkte', value: 5, color: '#f5b700', emoji: '👑' },
  { id: 'nuri', name: 'Nuri', currency: 'Nuri-Punkte', value: 3, color: '#00b4d8', emoji: '💎' },
  { id: 'bela', name: 'Bela', currency: 'Bela-Punkte', value: 2, color: '#2ec4b6', emoji: '⭐' },
  { id: 'friedi', name: 'Friedi', currency: 'Friedi-Punkte', value: 1.5, color: '#8ac926', emoji: '🍀' },
  { id: 'lukas', name: 'Lukas', currency: 'Luki-Punkte', value: 1.2, color: '#9b5de5', emoji: '⚡' },
  { id: 'oskar', name: 'Oskar', currency: 'Oskar-Punkte', value: 1, color: '#f15bb5', emoji: '🎯' },
  { id: 'josef', name: 'Josef', currency: 'Josef-Punkte', value: -2, color: '#ef476f', emoji: '💀' },
];
const PEOPLE_BY_ID = Object.fromEntries(PEOPLE.map((p) => [p.id, p]));

// ---------------------------------------------------------------------------
// Passwörter & Tokens
// ---------------------------------------------------------------------------
const PW_ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';

function randomPassword(len = 10) {
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += PW_ALPHABET[bytes[i] % PW_ALPHABET.length];
  return out;
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password, salt, hash) {
  const candidate = crypto.scryptSync(String(password), salt, 64);
  const stored = Buffer.from(hash, 'hex');
  return stored.length === candidate.length && crypto.timingSafeEqual(stored, candidate);
}

let DAY_FORMAT = null;
try {
  DAY_FORMAT = new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
} catch {
  console.warn('Zeitzone ' + TIMEZONE + ' nicht verfügbar – Tageswechsel nach UTC+1');
}
// Kalendertag (JJJJ-MM-TT) in deutscher Zeit
function dayKey(ts) {
  if (DAY_FORMAT) return DAY_FORMAT.format(new Date(ts));
  return new Date(ts + 3600 * 1000).toISOString().slice(0, 10);
}

function givenToday(userId, now = Date.now()) {
  const today = dayKey(now);
  let n = 0;
  for (const t of db.transactions) if (t.from === userId && dayKey(t.ts) === today) n += t.amount;
  return n;
}

function sha256(s) {
  return crypto.createHash('sha256').update(s).digest('hex');
}

// ---------------------------------------------------------------------------
// Datenbank (JSON-Datei)
// ---------------------------------------------------------------------------
let db = null;

function createFreshDb() {
  const fresh = {
    version: 1,
    createdAt: Date.now(),
    users: {},
    sessions: {},
    currencies: {},
    transactions: [],
    valueHistory: [],
  };
  const lines = [
    'Start-Passwörter der Punkte-App',
    'Bitte jedem sein Passwort geben. Nach dem ersten Login kann es jeder unter "Profil" ändern.',
    '',
  ];
  for (const p of PEOPLE) {
    const pw = randomPassword();
    const { salt, hash } = hashPassword(pw);
    fresh.users[p.id] = { salt, hash, mustChange: true, createdAt: Date.now() };
    fresh.currencies[p.id] = { name: p.currency, value: p.value };
    lines.push(`${p.name.padEnd(8)} Benutzername: ${p.id.padEnd(8)} Passwort: ${pw}`);
  }
  return { fresh, passwordText: lines.join('\n') + '\n' };
}

function saveDb() {
  const tmp = DB_FILE + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db), { mode: 0o600 });
  fs.renameSync(tmp, DB_FILE);
}

// Umbenennungen von Benutzern (alte ID -> neue ID). Passwörter, Punkte und Verlauf bleiben erhalten.
const RENAMES = [{ from: 'kaspar', to: 'caspar', oldCurrency: 'Kaspar-Punkte', newCurrency: 'Caspar-Punkte' }];

function migrateRenames() {
  let changed = false;
  for (const r of RENAMES) {
    if (!db.users[r.from] || db.users[r.to]) continue;
    db.users[r.to] = db.users[r.from];
    delete db.users[r.from];
    if (db.currencies[r.from]) {
      db.currencies[r.to] = db.currencies[r.from];
      delete db.currencies[r.from];
      if (db.currencies[r.to].name === r.oldCurrency) db.currencies[r.to].name = r.newCurrency;
    }
    for (const t of db.transactions || []) {
      if (t.from === r.from) t.from = r.to;
      if (t.to === r.from) t.to = r.to;
    }
    for (const h of db.valueHistory || []) {
      if (h.by === r.from) h.by = r.to;
      if (h.currency === r.from) h.currency = r.to;
    }
    for (const sess of Object.values(db.sessions || {})) if (sess.user === r.from) sess.user = r.to;
    console.log(`Benutzer umbenannt: ${r.from} -> ${r.to}`);
    changed = true;
  }
  return changed;
}

function loadDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(DB_FILE)) {
    db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    let changed = migrateRenames();
    // Fehlende Personen/Währungen ergänzen (z. B. nach Updates), nichts überschreiben.
    for (const p of PEOPLE) {
      if (!db.currencies[p.id]) {
        db.currencies[p.id] = { name: p.currency, value: p.value };
        changed = true;
      }
    }
    for (const key of ['transactions', 'valueHistory']) {
      if (!Array.isArray(db[key])) {
        db[key] = [];
        changed = true;
      }
    }
    if (!db.sessions) {
      db.sessions = {};
      changed = true;
    }
    if (changed) saveDb();
    return;
  }
  const { fresh, passwordText } = createFreshDb();
  db = fresh;
  saveDb();
  fs.writeFileSync(PASSWORD_FILE, passwordText, { mode: 0o600 });
  console.log('\n================ NEUE DATENBANK ANGELEGT ================');
  console.log(passwordText);
  console.log(`(Gespeichert in ${PASSWORD_FILE})`);
  console.log('=========================================================\n');
}

// ---------------------------------------------------------------------------
// Berechnungen
// ---------------------------------------------------------------------------
function round2(n) {
  return Math.round(n * 100) / 100;
}

function computeStandings(now = Date.now()) {
  const weekAgo = now - 7 * 24 * 3600 * 1000;
  const stats = {};
  for (const p of PEOPLE) {
    const holdings = {};
    for (const c of PEOPLE) holdings[c.id] = 0;
    stats[p.id] = { id: p.id, holdings, score: 0, weekScore: 0, givenCount: 0, givenPoints: 0, receivedCount: 0 };
  }
  for (const t of db.transactions) {
    const to = stats[t.to];
    const from = stats[t.from];
    const cur = db.currencies[t.from];
    if (!to || !from || !cur) continue;
    to.holdings[t.from] += t.amount;
    to.receivedCount += 1;
    to.score += t.amount * cur.value;
    if (t.ts >= weekAgo) to.weekScore += t.amount * cur.value;
    from.givenCount += 1;
    from.givenPoints += t.amount;
  }
  const list = Object.values(stats).map((s) => ({ ...s, score: round2(s.score), weekScore: round2(s.weekScore) }));
  list.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  // Gleicher Score = gleicher Platz
  let rank = 0;
  let prev = null;
  list.forEach((s, i) => {
    if (prev === null || s.score !== prev) rank = i + 1;
    s.rank = rank;
    prev = s.score;
  });
  return list;
}

function publicState(userId) {
  return {
    me: {
      id: userId,
      mustChange: !!db.users[userId].mustChange,
      isAdmin: ADMINS.includes(userId),
      givenToday: givenToday(userId),
      remainingToday: Math.max(0, DAILY_LIMIT - givenToday(userId)),
    },
    people: PEOPLE.map(({ id, name, color, emoji }) => ({ id, name, color, emoji })),
    currencies: db.currencies,
    standings: computeStandings(),
    transactions: db.transactions.slice().reverse(),
    valueHistory: db.valueHistory.slice().reverse().slice(0, 200),
    limits: { maxAmount: MAX_AMOUNT, maxReason: MAX_REASON, dailyLimit: DAILY_LIMIT, minValue: MIN_VALUE, maxValue: MAX_VALUE },
    adminNames: adminNames(),
    serverTime: Date.now(),
  };
}

// ---------------------------------------------------------------------------
// HTTP-Helfer
// ---------------------------------------------------------------------------
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'same-origin',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};

function send(res, status, body, headers = {}) {
  const data = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(data);
}

function fail(res, status, message) {
  send(res, status, { error: message });
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 16 * 1024) {
        reject(Object.assign(new Error('Anfrage zu groß'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        resolve(parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {});
      } catch {
        reject(Object.assign(new Error('Ungültiges JSON'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function parseCookies(req) {
  const out = {};
  const header = req.headers.cookie;
  if (!header) return out;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

function isHttps(req) {
  return req.socket.encrypted || String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
}

function sessionCookie(req, token, maxAgeSec) {
  const parts = [`sid=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAgeSec}`];
  if (isHttps(req)) parts.push('Secure');
  return parts.join('; ');
}

function getSessionUser(req) {
  const token = parseCookies(req).sid;
  if (!token) return null;
  const s = db.sessions[sha256(token)];
  if (!s) return null;
  if (s.expires < Date.now() || !db.users[s.user]) {
    delete db.sessions[sha256(token)];
    return null;
  }
  return s.user;
}

function cleanupSessions() {
  const now = Date.now();
  let changed = false;
  for (const [k, s] of Object.entries(db.sessions)) {
    if (s.expires < now) {
      delete db.sessions[k];
      changed = true;
    }
  }
  if (changed) saveDb();
}

// Schutz gegen Cross-Site-Anfragen: Änderungen nur mit eigenem Header und passendem Origin.
function csrfOk(req) {
  if (req.headers['x-punkte'] !== '1') return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    return new URL(origin).host === String(host).split(',')[0].trim();
  } catch {
    return false;
  }
}

// Einfaches Login-Limit: max. 10 Fehlversuche pro 15 Minuten je IP+Benutzer.
const loginFails = new Map();
function clientIp(req) {
  return String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
}
function loginBlocked(key) {
  const e = loginFails.get(key);
  if (!e) return false;
  if (Date.now() - e.first > 15 * 60 * 1000) {
    loginFails.delete(key);
    return false;
  }
  return e.count >= 10;
}
function noteLoginFail(key) {
  const e = loginFails.get(key);
  if (!e || Date.now() - e.first > 15 * 60 * 1000) loginFails.set(key, { first: Date.now(), count: 1 });
  else e.count += 1;
}

function adminNames() {
  return ADMINS.map((id) => (PEOPLE_BY_ID[id] ? PEOPLE_BY_ID[id].name : id)).join(' oder ');
}

function newId() {
  return Date.now().toString(36) + crypto.randomBytes(4).toString('hex');
}

function validNewPassword(pw) {
  return typeof pw === 'string' && pw.length >= 6 && pw.length <= 200;
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------
async function handleApi(req, res, url) {
  const method = req.method;
  const p = url.pathname;

  if (method !== 'GET' && !csrfOk(req)) return fail(res, 403, 'Anfrage abgelehnt');

  // --- Login / Logout --------------------------------------------------------
  if (p === '/api/login' && method === 'POST') {
    const body = await readJson(req);
    let username = String(body.username || '').trim().toLowerCase();
    const alias = RENAMES.find((r) => r.from === username);
    if (alias) username = alias.to;
    const password = String(body.password || '');
    const key = clientIp(req) + '|' + username;
    if (loginBlocked(key)) return fail(res, 429, 'Zu viele Fehlversuche. Bitte 15 Minuten warten.');
    const user = db.users[username];
    if (!user || !verifyPassword(password, user.salt, user.hash)) {
      noteLoginFail(key);
      return fail(res, 401, 'Benutzername oder Passwort falsch');
    }
    loginFails.delete(key);
    const token = crypto.randomBytes(32).toString('hex');
    db.sessions[sha256(token)] = { user: username, expires: Date.now() + SESSION_DAYS * 864e5 };
    saveDb();
    return send(res, 200, { ok: true, user: username }, { 'Set-Cookie': sessionCookie(req, token, SESSION_DAYS * 86400) });
  }

  if (p === '/api/logout' && method === 'POST') {
    const token = parseCookies(req).sid;
    if (token && db.sessions[sha256(token)]) {
      delete db.sessions[sha256(token)];
      saveDb();
    }
    return send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(req, '', 0) });
  }

  if (p === '/api/health' && method === 'GET') return send(res, 200, { ok: true });
  if (p === '/api/session' && method === 'GET') return send(res, 200, { user: getSessionUser(req) });

  // Ab hier: nur eingeloggt
  const me = getSessionUser(req);
  if (!me) return fail(res, 401, 'Nicht eingeloggt');

  if (p === '/api/state' && method === 'GET') return send(res, 200, publicState(me));

  // --- Punkte geben ----------------------------------------------------------
  if (p === '/api/give' && method === 'POST') {
    const body = await readJson(req);
    const to = String(body.to || '').toLowerCase();
    const amount = Number(body.amount);
    const reason = String(body.reason || '').trim();
    if (!PEOPLE_BY_ID[to]) return fail(res, 400, 'Unbekannter Empfänger');
    if (to === me) return fail(res, 400, 'Du kannst dir nicht selbst Punkte geben');
    if (!Number.isInteger(amount) || amount < 1 || amount > MAX_AMOUNT)
      return fail(res, 400, `Anzahl muss eine ganze Zahl von 1 bis ${MAX_AMOUNT} sein`);
    if (!reason) return fail(res, 400, 'Bitte einen Grund angeben');
    if (reason.length > MAX_REASON) return fail(res, 400, `Grund ist zu lang (max. ${MAX_REASON} Zeichen)`);
    const left = DAILY_LIMIT - givenToday(me);
    if (left <= 0)
      return fail(res, 400, `Du hast heute schon alle ${DAILY_LIMIT} Punkte vergeben. Ab Mitternacht geht's weiter!`);
    if (amount > left)
      return fail(res, 400, `Du kannst heute nur noch ${left} ${left === 1 ? 'Punkt' : 'Punkte'} vergeben (max. ${DAILY_LIMIT} pro Tag)`);
    const t = { id: newId(), from: me, to, amount, reason, ts: Date.now() };
    db.transactions.push(t);
    saveDb();
    return send(res, 200, { ok: true, transaction: t });
  }

  // --- Vergabe rückgängig machen ----------------------------------------------
  const delMatch = p.match(/^\/api\/transactions\/([a-z0-9]+)$/);
  if (delMatch && method === 'DELETE') {
    const idx = db.transactions.findIndex((t) => t.id === delMatch[1]);
    if (idx < 0) return fail(res, 404, 'Eintrag nicht gefunden');
    const t = db.transactions[idx];
    if (t.from !== me) return fail(res, 403, 'Nur wer die Punkte vergeben hat, kann sie zurücknehmen');
    db.transactions.splice(idx, 1);
    saveDb();
    return send(res, 200, { ok: true });
  }

  // --- Punktesorte ändern: Name (alle), Wert/Multiplikator (nur Admins) --------
  const curMatch = p.match(/^\/api\/currencies\/([a-z]+)$/);
  if (curMatch && method === 'POST') {
    const id = curMatch[1];
    const cur = db.currencies[id];
    if (!cur || !PEOPLE_BY_ID[id]) return fail(res, 404, 'Unbekannte Punktewährung');
    const body = await readJson(req);
    let newValue = cur.value;
    let newName = cur.name;
    if (body.value !== undefined) {
      const v = Number(body.value);
      if (typeof body.value === 'boolean' || body.value === '' || body.value === null || !Number.isFinite(v))
        return fail(res, 400, 'Wert muss eine Zahl sein');
      if (round2(v) !== cur.value && !ADMINS.includes(me))
        return fail(res, 403, `Nur ${adminNames()} kann die Punktwerte ändern`);
      if (v < MIN_VALUE || v > MAX_VALUE) return fail(res, 400, `Wert muss zwischen ${MIN_VALUE} und ${MAX_VALUE} liegen`);
      newValue = round2(v);
    }
    if (body.name !== undefined) {
      const n = String(body.name).trim();
      if (!n || n.length > 40) return fail(res, 400, 'Name muss 1 bis 40 Zeichen lang sein');
      newName = n;
    }
    if (newValue === cur.value && newName === cur.name) return send(res, 200, { ok: true, unchanged: true });
    db.valueHistory.push({
      id: newId(),
      ts: Date.now(),
      by: me,
      currency: id,
      oldValue: cur.value,
      newValue,
      oldName: cur.name,
      newName,
    });
    cur.value = newValue;
    cur.name = newName;
    saveDb();
    return send(res, 200, { ok: true, currency: cur });
  }

  // --- Eigenes Passwort ändern -------------------------------------------------
  if (p === '/api/password' && method === 'POST') {
    const body = await readJson(req);
    const user = db.users[me];
    if (!verifyPassword(String(body.oldPassword || ''), user.salt, user.hash))
      return fail(res, 400, 'Aktuelles Passwort ist falsch');
    if (!validNewPassword(body.newPassword)) return fail(res, 400, 'Neues Passwort muss mindestens 6 Zeichen haben');
    const { salt, hash } = hashPassword(body.newPassword);
    user.salt = salt;
    user.hash = hash;
    user.mustChange = false;
    // Alle anderen Sitzungen dieses Benutzers abmelden
    const current = sha256(parseCookies(req).sid || '');
    for (const [k, s] of Object.entries(db.sessions)) if (s.user === me && k !== current) delete db.sessions[k];
    saveDb();
    return send(res, 200, { ok: true });
  }

  // --- Admin: Passwort eines anderen zurücksetzen ------------------------------
  if (p === '/api/admin/reset-password' && method === 'POST') {
    if (!ADMINS.includes(me)) return fail(res, 403, 'Nur für Admins');
    const body = await readJson(req);
    const target = String(body.user || '').toLowerCase();
    if (!db.users[target]) return fail(res, 404, 'Unbekannter Benutzer');
    const pw = randomPassword();
    const { salt, hash } = hashPassword(pw);
    Object.assign(db.users[target], { salt, hash, mustChange: true });
    for (const [k, s] of Object.entries(db.sessions)) if (s.user === target) delete db.sessions[k];
    saveDb();
    return send(res, 200, { ok: true, user: target, password: pw });
  }

  return fail(res, 404, 'Nicht gefunden');
}

// ---------------------------------------------------------------------------
// Statische Dateien
// ---------------------------------------------------------------------------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

function serveStatic(req, res, url) {
  let rel;
  try {
    rel = decodeURIComponent(url.pathname);
  } catch {
    return fail(res, 400, 'Ungültiger Pfad');
  }
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.resolve(PUBLIC_DIR, '.' + rel);
  if (!file.startsWith(PUBLIC_DIR + path.sep)) return fail(res, 404, 'Nicht gefunden');
  fs.readFile(file, (err, data) => {
    if (err) {
      // Unbekannte Pfade -> App ausliefern (Single-Page-App)
      if (!path.extname(rel)) {
        return fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (e2, html) => {
          if (e2) return fail(res, 500, 'Fehler');
          send(res, 200, html, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' });
        });
      }
      return fail(res, 404, 'Nicht gefunden');
    }
    send(res, 200, data, {
      'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
  });
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
function createServer() {
  return http.createServer(async (req, res) => {
    let url;
    try {
      url = new URL(req.url, 'http://localhost');
    } catch {
      return fail(res, 400, 'Ungültige URL');
    }
    try {
      if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
      if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 405, 'Methode nicht erlaubt');
      return serveStatic(req, res, url);
    } catch (err) {
      if (err && err.status) return fail(res, err.status, err.message);
      console.error(err);
      if (!res.headersSent) fail(res, 500, 'Serverfehler');
    }
  });
}

function start() {
  loadDb();
  cleanupSessions();
  setInterval(cleanupSessions, 6 * 3600 * 1000).unref();
  const server = createServer();
  server.listen(PORT, HOST, () => {
    console.log(`Punkte-App läuft auf http://localhost:${PORT}  (Daten: ${DATA_DIR})`);
  });
  return server;
}

if (require.main === module) start();

module.exports = { start, PEOPLE, dayKey, DAILY_LIMIT, hashPassword, verifyPassword, randomPassword, DATA_DIR, DB_FILE };
