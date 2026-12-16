'use strict';
// Prüft, dass eine bestehende Datenbank mit "kaspar" sauber auf "caspar" umgestellt wird.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PORT = 3990 + Math.floor(Math.random() * 9);
const BASE = `http://127.0.0.1:${PORT}`;
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'punkte-mig-'));
let proc;

function run(env) {
  return new Promise((resolve, reject) => {
    proc = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
      env: { ...process.env, PORT: String(PORT), DATA_DIR, HOST: '127.0.0.1', ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    proc.stdout.on('data', (d) => { out += d; if (out.includes('läuft auf')) resolve(out); });
    proc.on('exit', (c) => reject(new Error('exit ' + c)));
  });
}
function stop() { proc.removeAllListeners('exit'); proc.kill(); return new Promise((r) => setTimeout(r, 300)); }

after(() => { if (proc) { proc.removeAllListeners('exit'); proc.kill(); } fs.rmSync(DATA_DIR, { recursive: true, force: true }); });

test('Alte Datenbank mit kaspar wird auf caspar umgestellt, Passwort bleibt gültig', async () => {
  // 1. Datenbank wie in der alten Version erzeugen
  await run();
  await stop();
  const dbFile = path.join(DATA_DIR, 'db.json');
  const pwFile = path.join(DATA_DIR, 'start-passwoerter.txt');
  const db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  const pwLine = fs.readFileSync(pwFile, 'utf8').split('\n').find((l) => l.includes('Benutzername: caspar'));
  const password = pwLine.match(/Passwort: (\S+)/)[1];
  // in alten Zustand zurückversetzen
  db.users.kaspar = db.users.caspar; delete db.users.caspar;
  db.currencies.kaspar = { ...db.currencies.caspar, name: 'Kaspar-Punkte' }; delete db.currencies.caspar;
  db.transactions.push({ id: 'a1', from: 'kaspar', to: 'bela', amount: 2, reason: 'x', ts: Date.now() });
  db.transactions.push({ id: 'a2', from: 'josef', to: 'kaspar', amount: 1, reason: 'y', ts: Date.now() });
  db.valueHistory.push({ id: 'h1', ts: Date.now(), by: 'kaspar', currency: 'kaspar', oldValue: 5, newValue: 5, oldName: 'a', newName: 'b' });
  fs.writeFileSync(dbFile, JSON.stringify(db));

  // 2. Neue Version starten
  const out = await run();
  assert.match(out, /Benutzer umbenannt: kaspar -> caspar/);
  const after = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  assert.ok(after.users.caspar && !after.users.kaspar);
  assert.equal(after.currencies.caspar.name, 'Caspar-Punkte');
  assert.ok(!after.currencies.kaspar);
  assert.equal(after.transactions[0].from, 'caspar');
  assert.equal(after.transactions[1].to, 'caspar');
  assert.equal(after.valueHistory[0].by, 'caspar');

  // 3. Login mit neuem und altem Benutzernamen, gleiches Passwort
  for (const username of ['caspar', 'kaspar', 'Kaspar']) {
    const r = await fetch(BASE + '/api/login', {
      method: 'POST', headers: { 'X-Punkte': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    assert.equal(r.status, 200, username);
    const cookie = r.headers.get('set-cookie').split(';')[0];
    const s = await (await fetch(BASE + '/api/state', { headers: { Cookie: cookie } })).json();
    assert.equal(s.me.id, 'caspar');
    assert.equal(s.standings.find((x) => x.id === 'bela').holdings.caspar, 2);
    assert.equal(s.people.find((p) => p.id === 'caspar').name, 'Caspar');
  }

  // 4. Zweiter Neustart ändert nichts mehr
  await stop();
  const out2 = await run();
  assert.doesNotMatch(out2, /umbenannt/);
});

test('Beim Start werden in der Datenbank geänderte Punktwerte auf die festen Werte zurückgesetzt', async () => {
  await stop();
  const dbFile = path.join(DATA_DIR, 'db.json');
  const db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  db.currencies.caspar.value = 99;
  db.currencies.josef.value = 4;
  db.currencies.bela.name = 'Eigener Name';
  fs.writeFileSync(dbFile, JSON.stringify(db));
  const out = await run();
  assert.match(out, /Punktwert caspar: 99 -> 5/);
  const after = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  assert.equal(after.currencies.caspar.value, 5);
  assert.equal(after.currencies.josef.value, -2);
  assert.equal(after.currencies.bela.value, 2);
  assert.equal(after.currencies.bela.name, 'Eigener Name', 'Namen bleiben erhalten');
});
