# AI-dvent Puzzles

A small advent calendar with 24 logic and programming puzzles, one behind every door.
The puzzles start easy on December 1st and get harder towards the 24th.

**Play:** https://ai-dvent.mairleitner.at/

## How it works

- Plain HTML/CSS/JS in `docs/`, served by GitHub Pages. No build step, no backend.
- Doors unlock at local midnight on their day in December 2026 (`?alle` unlocks all, `?locked` relocks).
- **Every door is an interactive game** (lights, locks, mazes in the fog, pipes, sliding tiles,
  bell melodies, coal sweeping, balance scales, black-box machines, secret rules, ...). Each browser
  gets its own random seed, so every player has their own board, code or machine, and the solution
  is checked inside the page. There is no text answer that could simply be pasted into an AI.
- Difficulty rises towards the 24th through bigger boards, fewer attempts and hidden information.
- Opened doors, game states, solve times and stars are stored in your browser's `localStorage`.

## Editing doors

Titles, texts, hints and game parameters live in `tools/generate.py`, which writes `docs/puzzles.js`.
The games themselves are in the `GAMES` object in `docs/app.js`.

```sh
python3 tools/generate.py
python3 -m http.server -d docs   # preview on http://localhost:8000/?alle
```
