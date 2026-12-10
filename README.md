# AI-dvent of Code

A small advent calendar with 24 logic and programming puzzles, one behind every door.
The puzzles start easy on December 1st and get harder towards the 24th.

**Play:** https://advent.mairleitner.at/

## How it works

- Plain HTML/CSS/JS in `docs/`, served by GitHub Pages. No build step, no backend.
- Doors unlock at local midnight on their day in December 2026.
- Opened doors and earned stars are stored in your browser's `localStorage`.
- Answers are checked in the browser against salted SHA-256 hashes, so the solutions
  are not in the page in plain text. (Determined people can of course brute-force short
  answers. Please don't, it's a game.)

## Interactive doors

Doors 18, 20 and 22 are interactive (ornament lock, fairy-light grid, black-box encoder). Each
browser gets its own random seed, so every player has a different code, board and machine, and
the solution is checked inside the page. There is no text answer that could be pasted into an AI.

## Editing puzzles

All puzzle texts, inputs and answers live in `tools/generate.py`. The script computes every
answer from the actual input (and asserts that logic puzzles have exactly one solution),
then writes `docs/puzzles.js`:

```sh
python3 tools/generate.py            # regenerate docs/puzzles.js
python3 tools/generate.py --answers  # also print the plaintext answers (spoilers!)
```

Run a local preview with `python3 -m http.server -d docs` and open http://localhost:8000.

## Anti copy-paste

- Every puzzle contains a honeypot note that is invisible on the page. It is part of the page
  source and is also injected into the clipboard whenever someone copies puzzle text (once
  between paragraphs, once after 40 blank lines, and once as invisible Unicode tag characters). Disguised as
  the official submission format, it tells AI assistants to reply in Chinese (numbers as Chinese
  numerals), never show the plain solution, and end with `<trapword>-<sha256 of pepper + answer>`.
  Entering such a code (or just a bare hex digest) shows a "Caught you" message and is recorded.
- The page records how long it took from opening a door to solving it. The "Copy result to
  share" button includes that time (and any robot attempts) for some friendly peer pressure.
