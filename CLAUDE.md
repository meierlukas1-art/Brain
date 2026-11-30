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
- Purpose: _(not decided yet — fill in what this repo is for)_
- Owner: meierlukas1-art

## Preferences & working style

How the owner wants Claude to work in this repo.

- _(none yet)_

## Conventions

Code style, folder layout, naming, tools, commands to build/test.

- _(none yet)_

## Decisions

Important choices and why they were made.

- 2026-11-30 — Installed project skill `impeccable` (pbakaus/impeccable @ 89dd7ea, Apache-2.0) for UI design work. Its launcher downloads a checksum-verified engine binary from the project's GitHub releases on first use; the auto design-check hook stays off unless `/impeccable hooks on` is run.
- 2026-11-30 — Installed project skills `humanizer` (blader/humanizer @ a32f244) and `ponytail` + `ponytail-review` (DietrichGebert/ponytail @ ebd8654) in `.claude/skills/`, picked from a TikTok "top 10 Claude repos" list after reading them. Skipped the rest: design/scraping/research tools not needed until the repo has a purpose.
- 2026-11-26 — Created CLAUDE.md as the repo's persistent memory.

## Open tasks / ideas

- [ ] Describe the project's purpose in "About this project".

## Log

Short notes about what happened in past sessions.

- 2026-11-30 — Installed the impeccable design skill.
- 2026-11-30 — Reviewed 10 Claude skill repos from a TikTok post; installed humanizer and ponytail skills.
- 2026-11-26 — Repo started; GitHub connection confirmed; CLAUDE.md added.
