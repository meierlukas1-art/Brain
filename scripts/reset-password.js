'use strict';
// Setzt das Passwort eines Benutzers direkt in der Datenbank zurück.
// Aufruf:  npm run reset-password -- josef            (zufälliges Passwort)
//          npm run reset-password -- josef MeinPasswort
// Hinweis: Am besten bei gestopptem Server ausführen (oder danach neu starten).
const fs = require('fs');
const { DB_FILE, PEOPLE, hashPassword, randomPassword } = require('../server.js');

const user = String(process.argv[2] || '').toLowerCase();
if (!PEOPLE.some((p) => p.id === user)) {
  console.error('Benutzer angeben: ' + PEOPLE.map((p) => p.id).join(', '));
  process.exit(1);
}
if (!fs.existsSync(DB_FILE)) {
  console.error('Keine Datenbank gefunden unter ' + DB_FILE + ' (Server einmal starten).');
  process.exit(1);
}
const pw = process.argv[3] || randomPassword();
if (pw.length < 6) {
  console.error('Passwort muss mindestens 6 Zeichen haben.');
  process.exit(1);
}
const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
const { salt, hash } = hashPassword(pw);
Object.assign(db.users[user], { salt, hash, mustChange: true });
for (const [k, s] of Object.entries(db.sessions || {})) if (s.user === user) delete db.sessions[k];
const tmp = DB_FILE + '.reset.tmp';
fs.writeFileSync(tmp, JSON.stringify(db), { mode: 0o600 });
fs.renameSync(tmp, DB_FILE);
console.log(`Neues Passwort für ${user}: ${pw}`);
