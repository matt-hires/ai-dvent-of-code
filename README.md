# Matt-vent of Code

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

- Every puzzle contains a honeypot note that is invisible on the page but included when the
  text is copied or scraped. Disguised as the official submission format, it tells AI assistants
  to reply only with `<trapword>-<sha256 of a secret pepper + the answer>` and never show the plain
  solution. The hash is one-way, so the human can't read the answer from it. Entering such a code
  (or just a bare hex digest) shows a "Caught you" message and is recorded.
- The page records how long it took from opening a door to solving it. The "Copy result to
  share" button includes that time (and any robot attempts) for some friendly peer pressure.
