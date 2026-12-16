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

- Owner möchte nicht persönlich oder per Kaltakquise verkaufen; Geldideen ohne direkten Kundenkontakt bevorzugen (z. B. digitale Downloads).

## Conventions

Code style, folder layout, naming, tools, commands to build/test.

- Keine npm-Abhängigkeiten: nur Node.js (>=18). `server.js` = Server + API, `public/` = Oberfläche (Vanilla JS).
- Daten in `DATA_DIR/db.json` (Standard `./data`, nicht im Git). Start: `npm start`, Tests: `npm test`.
- Oberfläche und Texte auf Deutsch.

## Decisions

Important choices and why they were made.

- 2026-12-15 — Kaspar heißt jetzt Caspar (Benutzername `caspar`); bestehende Datenbanken werden beim Start automatisch umgestellt, Login mit `kaspar` geht weiterhin.
- 2026-12-15 — Nur wer Punkte vergeben hat, kann sie zurücknehmen (auch Admins nicht), damit niemand seine eigenen Minuspunkte löscht.
- 2026-12-15 — Jeder darf Punktwerte ändern; Änderungen werden protokolliert. Score = Σ Anzahl × aktueller Wert.
- 2026-12-15 — Hosting braucht dauerhaften Speicher (Volume auf /data), Empfehlung Railway.
- 2026-11-26 — Created CLAUDE.md as the repo's persistent memory.

## Open tasks / ideas

- [x] Describe the project's purpose in "About this project".
- [ ] Punkte-App online stellen (Railway + Volume) und Start-Passwörter verteilen.
- [ ] Endgültige Punktwerte mit der Gruppe festlegen.
- [ ] Haushaltsbuch 2027 (`digitale-produkte/haushaltsbuch/`) und Budget Planner 2027 EN (`digitale-produkte/budget-planner-en/`) auf Etsy einstellen – vor Mitte Januar.
- [ ] Muster-Webseite (`demo-webseiten/`) lokalen Läden zeigen, ersten Kunden finden.

## Log

Short notes about what happened in past sessions.

- 2026-12-16 — Englische Version „Budget Planner 2027“ (währungsneutral) + Cover + Listing-Text in `digitale-produkte/budget-planner-en/`.
- 2026-12-16 — Owner will nicht persönlich verkaufen → digitales Produkt gebaut: Excel-Haushaltsbuch 2027 + Etsy-Titelbild + Anzeigentext (`digitale-produkte/haushaltsbuch/`).
- 2026-12-16 — Zweite Muster-Webseite „Salon Schnittpunkt“ (Friseur mit Terminbuchung) in `demo-webseiten/friseur/`.
- 2026-12-16 — Muster-Webseite „Bäckerei Kornfeld“ + Verkaufs-Leitfaden in `demo-webseiten/` gebaut (Idee: Webseiten für lokale Geschäfte verkaufen).
- 2026-12-15 — Punkte-App gebaut (Login für 7, Dashboard, Ranglisten, Punktwerte, Profile), API- und Browser-Tests grün.
- 2026-11-26 — Repo started; GitHub connection confirmed; CLAUDE.md added.
