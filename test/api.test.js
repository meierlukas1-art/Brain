'use strict';
// Automatischer Test der kompletten API. Start: npm test
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PORT = 3900 + Math.floor(Math.random() * 90);
const BASE = `http://127.0.0.1:${PORT}`;
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'punkte-test-'));
const USERS = ['caspar', 'nuri', 'bela', 'friedi', 'lukas', 'oskar', 'josef'];
let proc;
const passwords = {};
const cookies = {};

function startServer() {
  return new Promise((resolve, reject) => {
    proc = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
      env: { ...process.env, PORT: String(PORT), DATA_DIR, HOST: '127.0.0.1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    proc.stdout.on('data', (d) => {
      out += d;
      if (out.includes('läuft auf')) resolve();
    });
    proc.stderr.on('data', (d) => process.stderr.write(d));
    proc.on('exit', (code) => reject(new Error('Server beendet: ' + code)));
  });
}

async function call(method, p, { user, body, headers = {} } = {}) {
  const h = { 'X-Punkte': '1', ...headers };
  if (user && cookies[user]) h.Cookie = cookies[user];
  if (body !== undefined) h['Content-Type'] = 'application/json';
  const res = await fetch(BASE + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* html */ }
  return { status: res.status, json, text, headers: res.headers };
}

async function login(user, pw) {
  const r = await call('POST', '/api/login', { body: { username: user, password: pw } });
  if (r.status === 200) cookies[user] = r.headers.get('set-cookie').split(';')[0];
  return r;
}

before(async () => {
  await startServer();
  const txt = fs.readFileSync(path.join(DATA_DIR, 'start-passwoerter.txt'), 'utf8');
  for (const line of txt.split('\n')) {
    const m = line.match(/Benutzername: (\w+)\s+Passwort: (\S+)/);
    if (m) passwords[m[1]] = m[2];
  }
});

after(() => {
  if (proc) { proc.removeAllListeners('exit'); proc.kill(); }
  fs.rmSync(DATA_DIR, { recursive: true, force: true });
});

test('Start-Passwörter für alle 7 Personen existieren', () => {
  assert.deepEqual(Object.keys(passwords).sort(), [...USERS].sort());
});

test('Alle 7 können sich einloggen und sehen dieselben Daten', async () => {
  for (const u of USERS) {
    const r = await login(u, passwords[u]);
    assert.equal(r.status, 200, `Login ${u}`);
    const s = await call('GET', '/api/state', { user: u });
    assert.equal(s.status, 200);
    assert.equal(s.json.me.id, u);
    assert.equal(s.json.people.length, 7);
    assert.equal(s.json.standings.length, 7);
  }
});

test('Falsches Passwort / unbekannter Benutzer wird abgelehnt', async () => {
  assert.equal((await call('POST', '/api/login', { body: { username: 'caspar', password: 'falsch' } })).status, 401);
  assert.equal((await call('POST', '/api/login', { body: { username: 'niemand', password: 'x' } })).status, 401);
  assert.equal((await call('GET', '/api/state')).status, 401);
});

test('Startwerte haben die gewünschte Reihenfolge, Josef ist negativ', async () => {
  const { json } = await call('GET', '/api/state', { user: 'lukas' });
  const order = ['caspar', 'nuri', 'bela', 'friedi', 'lukas', 'oskar', 'josef'];
  for (let i = 0; i < order.length - 1; i++)
    assert.ok(json.currencies[order[i]].value > json.currencies[order[i + 1]].value, order[i] + ' > ' + order[i + 1]);
  assert.ok(json.currencies.josef.value < 0);
});

test('Punkte geben + Score-Berechnung', async () => {
  let r = await call('POST', '/api/give', { user: 'caspar', body: { to: 'bela', amount: 2, reason: 'Hat geholfen' } });
  assert.equal(r.status, 200);
  r = await call('POST', '/api/give', { user: 'josef', body: { to: 'bela', amount: 1, reason: 'Zu spät' } });
  assert.equal(r.status, 200);
  const { json } = await call('GET', '/api/state', { user: 'oskar' });
  const bela = json.standings.find((s) => s.id === 'bela');
  const expected = 2 * json.currencies.caspar.value + 1 * json.currencies.josef.value;
  assert.equal(bela.score, Math.round(expected * 100) / 100);
  assert.equal(bela.holdings.caspar, 2);
  assert.equal(bela.holdings.josef, 1);
  assert.equal(json.standings[0].id, 'bela');
  assert.equal(json.transactions.length, 2);
  // Alle sehen dasselbe
  const other = await call('GET', '/api/state', { user: 'nuri' });
  assert.deepEqual(other.json.standings, json.standings);
});

test('Ungültige Vergaben werden abgelehnt', async () => {
  const bad = [
    { to: 'caspar', amount: 1, reason: 'selbst' },
    { to: 'bela', amount: 0, reason: 'x' },
    { to: 'bela', amount: 1.5, reason: 'x' },
    { to: 'bela', amount: 101, reason: 'x' },
    { to: 'bela', amount: 6, reason: 'x' },
    { to: 'bela', amount: 1, reason: '   ' },
    { to: 'gibtsnicht', amount: 1, reason: 'x' },
    { to: 'bela', amount: 1, reason: 'x'.repeat(201) },
  ];
  for (const body of bad) assert.equal((await call('POST', '/api/give', { user: 'caspar', body })).status, 400, JSON.stringify(body));
});

test('Tageslimit: max. 5 Punkte pro Person und Tag, Zurücknehmen gibt sie wieder frei', async () => {
  const give = (amount, to = 'bela') => call('POST', '/api/give', { user: 'nuri', body: { to, amount, reason: 'Limit-Test' } });
  const remaining = async () => (await call('GET', '/api/state', { user: 'nuri' })).json.me.remainingToday;
  assert.equal(await remaining(), 5);
  assert.equal((await give(3)).status, 200);
  assert.equal(await remaining(), 2);
  let r = await give(3, 'oskar');
  assert.equal(r.status, 400);
  assert.match(r.json.error, /nur noch 2 Punkte/);
  assert.equal((await give(2, 'oskar')).status, 200);
  assert.equal(await remaining(), 0);
  r = await give(1, 'josef');
  assert.equal(r.status, 400);
  assert.match(r.json.error, /alle 5 Punkte/);
  // andere Personen sind nicht betroffen
  const s = await call('GET', '/api/state', { user: 'bela' });
  assert.equal(s.json.me.remainingToday, 5);
  assert.equal(s.json.limits.dailyLimit, 5);
  // Zurücknehmen gibt das Kontingent frei, danach alles wieder aufräumen
  const mine = (await call('GET', '/api/state', { user: 'nuri' })).json.transactions.filter((t) => t.from === 'nuri');
  assert.equal(mine.length, 2);
  for (const t of mine) assert.equal((await call('DELETE', '/api/transactions/' + t.id, { user: 'nuri' })).status, 200);
  assert.equal(await remaining(), 5);
});

test('Tageswechsel um Mitternacht deutscher Zeit (Winter- und Sommerzeit)', () => {
  const { dayKey } = require('../server.js');
  assert.equal(dayKey(Date.UTC(2026, 11, 15, 22, 59)), '2026-12-15');
  assert.equal(dayKey(Date.UTC(2026, 11, 15, 23, 0)), '2026-12-16');
  assert.equal(dayKey(Date.UTC(2026, 6, 1, 21, 59)), '2026-07-01');
  assert.equal(dayKey(Date.UTC(2026, 6, 1, 22, 0)), '2026-07-02');
});

test('Punktwerte: nur der Admin (Lukas) kann sie ändern', async () => {
  for (const user of ['josef', 'caspar', 'bela', 'nuri', 'friedi', 'oskar']) {
    for (const value of [10, -5, 0, '7']) {
      const r = await call('POST', '/api/currencies/caspar', { user, body: { value } });
      assert.equal(r.status, 403, `${user} -> ${value}`);
      assert.match(r.json.error, /Nur Lukas/);
    }
  }
  let r = await call('POST', '/api/currencies/josef', { user: 'josef', body: { value: 3, name: 'Hack' } });
  assert.equal(r.status, 403);
  let { json } = await call('GET', '/api/state', { user: 'friedi' });
  assert.equal(json.currencies.caspar.value, 5);
  assert.equal(json.currencies.josef.value, -2);
  assert.equal(json.currencies.josef.name, 'Josef-Punkte', 'bei abgelehnter Anfrage ändert sich gar nichts');
  assert.equal(json.valueHistory.length, 0);
  assert.equal(json.adminNames, 'Lukas');

  // Lukas darf, Score wird für alle neu berechnet
  assert.equal((await call('POST', '/api/currencies/caspar', { user: 'lukas', body: { value: 'abc' } })).status, 400);
  assert.equal((await call('POST', '/api/currencies/caspar', { user: 'lukas', body: { value: 5000 } })).status, 400);
  r = await call('POST', '/api/currencies/caspar', { user: 'lukas', body: { value: 10 } });
  assert.equal(r.status, 200);
  ({ json } = await call('GET', '/api/state', { user: 'friedi' }));
  assert.equal(json.currencies.caspar.value, 10);
  const bela = json.standings.find((x) => x.id === 'bela');
  assert.equal(bela.score, Math.round((2 * 10 + json.currencies.josef.value) * 100) / 100);
  assert.equal(json.valueHistory[0].by, 'lukas');
  assert.equal(json.valueHistory[0].oldValue, 5);
  assert.equal(json.valueHistory[0].newValue, 10);
  r = await call('POST', '/api/currencies/caspar', { user: 'lukas', body: { value: 5 } });
  assert.equal(r.status, 200);
});

test('Namen einer Punktesorte darf man weiterhin ändern, Wert bleibt', async () => {
  let r = await call('POST', '/api/currencies/caspar', { user: 'josef', body: { name: '' } });
  assert.equal(r.status, 400);
  r = await call('POST', '/api/currencies/caspar', { user: 'josef', body: { name: 'Goldpunkte', value: 5 } });
  assert.equal(r.status, 200);
  let { json } = await call('GET', '/api/state', { user: 'friedi' });
  assert.equal(json.currencies.caspar.name, 'Goldpunkte');
  assert.equal(json.currencies.caspar.value, 5);
  assert.equal(json.valueHistory[0].by, 'josef');
  r = await call('POST', '/api/currencies/caspar', { user: 'josef', body: { name: 'Caspar-Punkte' } });
  assert.equal(r.status, 200);
});

test('Nur der Vergeber kann zurücknehmen', async () => {
  const { json } = await call('GET', '/api/state', { user: 'caspar' });
  const t = json.transactions.find((x) => x.from === 'caspar');
  assert.equal((await call('DELETE', '/api/transactions/' + t.id, { user: 'bela' })).status, 403);
  assert.equal((await call('DELETE', '/api/transactions/' + t.id, { user: 'lukas' })).status, 403, 'auch Admin nicht');
  assert.equal((await call('DELETE', '/api/transactions/' + t.id, { user: 'caspar' })).status, 200);
  const after = await call('GET', '/api/state', { user: 'caspar' });
  assert.equal(after.json.transactions.length, 1);
});

test('Schutz: Änderungen ohne App-Header oder von fremder Seite werden blockiert', async () => {
  const noHeader = await fetch(BASE + '/api/give', {
    method: 'POST',
    headers: { Cookie: cookies.caspar, 'Content-Type': 'application/json' },
    body: JSON.stringify({ to: 'bela', amount: 1, reason: 'x' }),
  });
  assert.equal(noHeader.status, 403);
  const foreign = await call('POST', '/api/give', {
    user: 'caspar', body: { to: 'bela', amount: 1, reason: 'x' }, headers: { Origin: 'https://boese.example' },
  });
  assert.equal(foreign.status, 403);
});

test('Passwort ändern, altes Passwort geht nicht mehr', async () => {
  let r = await call('POST', '/api/password', { user: 'oskar', body: { oldPassword: 'falsch', newPassword: 'neuespw1' } });
  assert.equal(r.status, 400);
  r = await call('POST', '/api/password', { user: 'oskar', body: { oldPassword: passwords.oskar, newPassword: 'neuespw1' } });
  assert.equal(r.status, 200);
  assert.equal((await call('POST', '/api/login', { body: { username: 'oskar', password: passwords.oskar } })).status, 401);
  assert.equal((await login('oskar', 'neuespw1')).status, 200);
  const s = await call('GET', '/api/state', { user: 'oskar' });
  assert.equal(s.json.me.mustChange, false);
});

test('Admin (Lukas) kann Passwort zurücksetzen, andere nicht', async () => {
  assert.equal((await call('POST', '/api/admin/reset-password', { user: 'bela', body: { user: 'josef' } })).status, 403);
  const r = await call('POST', '/api/admin/reset-password', { user: 'lukas', body: { user: 'josef' } });
  assert.equal(r.status, 200);
  assert.equal((await call('GET', '/api/state', { user: 'josef' })).status, 401, 'alte Sitzung abgemeldet');
  assert.equal((await login('josef', r.json.password)).status, 200);
});

test('Logout beendet die Sitzung', async () => {
  assert.equal((await call('POST', '/api/logout', { user: 'friedi' })).status, 200);
  assert.equal((await call('GET', '/api/state', { user: 'friedi' })).status, 401);
});

test('Webseite und Dateien werden ausgeliefert, kein Zugriff außerhalb', async () => {
  const home = await call('GET', '/');
  assert.equal(home.status, 200);
  assert.match(home.text, /<title>Punkte<\/title>/);
  assert.equal((await call('GET', '/app.js')).status, 200);
  assert.equal((await call('GET', '/style.css')).status, 200);
  assert.equal((await call('GET', '/..%2fserver.js')).status, 404);
  assert.equal((await call('GET', '/%2e%2e/data/db.json')).status, 404);
});

test('Daten überleben einen Neustart', async () => {
  proc.removeAllListeners('exit');
  proc.kill();
  await new Promise((r) => setTimeout(r, 300));
  await startServer();
  const s = await call('GET', '/api/state', { user: 'caspar' });
  assert.equal(s.status, 200, 'Sitzung bleibt gültig');
  assert.equal(s.json.transactions.length, 1);
  assert.equal((await login('oskar', 'neuespw1')).status, 200);
});

test('Sitzungs-Check liefert 200 mit/ohne Login', async () => {
  const anon = await call('GET', '/api/session');
  assert.equal(anon.status, 200);
  assert.equal(anon.json.user, null);
  const k = await call('GET', '/api/session', { user: 'caspar' });
  assert.equal(k.json.user, 'caspar');
});
