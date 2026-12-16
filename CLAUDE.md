# CLAUDE.md — Brain

This file is the shared memory for this repository. Claude Code reads it at the
start of every session, so anything written here is remembered next time.

## How to use this file

- **To remember something:** tell Claude "remember this" or "add this to
  CLAUDE.md". Claude adds it under the right section below and commits it.
- **To forget something:** ask Claude to remove it; it will delete the line.
- Keep entries short: one fact per bullet, newest at the top of each section.
- Add the date (YYYY-MM-DD) to entries in **Decisions** and **Log**.

## About this project

- Name: Brain
- Purpose: Punkte-App – Web-App, in der sich 7 Freunde (Caspar, Nuri, Bela, Friedi, Lukas, Oskar, Josef) gegenseitig Punkte geben; jede Punktesorte hat einen von allen änderbaren Wert (Josef = Minuspunkte).
- Owner: meierlukas1-art

## Preferences & working style

How the owner wants Claude to work in this repo.

- _(none yet)_

## Conventions

Code style, folder layout, naming, tools, commands to build/test.

- Keine npm-Abhängigkeiten: nur Node.js (>=18). `server.js` = Server + API, `public/` = Oberfläche (Vanilla JS).
- Daten in `DATA_DIR/db.json` (Standard `./data`, nicht im Git). Start: `npm start`, Tests: `npm test`.
- Oberfläche und Texte auf Deutsch.

## Decisions

Important choices and why they were made.

- 2026-12-16 — Tageslimit: jede Person vergibt pro Tag insgesamt max. 5 eigene Punkte (egal an wen), Reset um Mitternacht Europe/Berlin; zurückgenommene Punkte zählen nicht.
- 2026-12-16 — Punkt-Multiplikatoren kann in der App nur der Admin (ADMINS, Standard: lukas) ändern; Werte in der DB gelten und bleiben nach Neustarts erhalten. Namen der Punktesorten darf jeder ändern.
- 2026-12-15 — Kaspar heißt jetzt Caspar (Benutzername `caspar`); bestehende Datenbanken werden beim Start automatisch umgestellt, Login mit `kaspar` geht weiterhin.
- 2026-12-15 — Nur wer Punkte vergeben hat, kann sie zurücknehmen (auch Admins nicht), damit niemand seine eigenen Minuspunkte löscht.
- 2026-12-15 — Score = Σ Anzahl × aktueller Wert (Werte ab 2026-12-16 fest, siehe oben).
- 2026-12-15 — Hosting braucht dauerhaften Speicher (Volume auf /data), Empfehlung Railway.
- 2026-11-26 — Created CLAUDE.md as the repo's persistent memory.

## Open tasks / ideas

- [x] Describe the project's purpose in "About this project".
- [x] Punkte-App online stellen (Railway + Volume) und Start-Passwörter verteilen.
- [ ] Endgültige Punktwerte mit der Gruppe festlegen.

## Log

Short notes about what happened in past sessions.

- 2026-12-16 — App läuft auf Railway (mit Volume /data); Multiplikatoren nur noch durch Lukas änderbar, Tageslimit 5 Punkte.
- 2026-12-15 — Punkte-App gebaut (Login für 7, Dashboard, Ranglisten, Punktwerte, Profile), API- und Browser-Tests grün.
- 2026-11-26 — Repo started; GitHub connection confirmed; CLAUDE.md added.
