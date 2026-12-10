(() => {
  "use strict";

  const YEAR = 2026;
  const PUZZLES = window.MVOC_PUZZLES;
  const SALT = window.MVOC_SALT;
  const KEY = "mvoc-" + YEAR;

  // ---------- storage ----------
  const load = () => {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || {};
    } catch {
      return {};
    }
  };
  const state = Object.assign({ opened: [], solved: [], unlockAll: false, openedAt: {}, solvedAt: {}, caught: {} }, load());
  const save = () => localStorage.setItem(KEY, JSON.stringify(state));

  // ---------- hidden switch: ?alle / ?all unlocks everything, ?locked restores ----------
  const params = new URLSearchParams(location.search);
  if (params.has("alle") || params.has("all")) state.unlockAll = true;
  if (params.has("locked")) state.unlockAll = false;
  if ([...params.keys()].some((k) => ["alle", "all", "locked"].includes(k))) {
    save();
    history.replaceState(null, "", location.pathname + location.hash);
  }

  const isUnlocked = (day) => {
    if (state.unlockAll) return true;
    return new Date() >= new Date(YEAR, 11, day); // local midnight, Dec <day>
  };

  // ---------- helpers ----------
  const $ = (id) => document.getElementById(id);
  const normalize = (s) => s.toLowerCase().replace(/\s+/g, "");
  async function sha256(text) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  const flakes = (n) => "❄".repeat(n) + '<span class="dim">' + "❄".repeat(5 - n) + "</span>";

  // fixed pseudo-random door order, same for everyone
  const order = PUZZLES.map((p) => p.day);
  let seed = 2412;
  for (let i = order.length - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const j = seed % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }

  // ---------- calendar ----------
  function renderCalendar() {
    const cal = $("calendar");
    cal.innerHTML = "";
    for (const day of order) {
      const unlocked = isUnlocked(day);
      const opened = state.opened.includes(day);
      const solved = state.solved.includes(day);
      const door = document.createElement(unlocked ? "a" : "div");
      door.className = "door" + (unlocked ? " unlocked" : " locked") + (opened ? " opened" : "") + (solved ? " solved" : "");
      door.style.setProperty("--tilt", ((day * 37) % 7) - 3 + "deg");
      if (unlocked) door.href = "#day-" + day;
      door.setAttribute("aria-label", `Day ${day}` + (unlocked ? (solved ? ", solved" : "") : ", locked"));
      door.innerHTML = `<span class="num">${day}</span>` +
        (solved ? '<span class="badge">★</span>' : "") +
        (!unlocked ? '<span class="lock">🔒</span>' : "");
      cal.appendChild(door);
    }
  }

  const updateStars = () => ($("star-count").textContent = state.solved.length);

  // ---------- puzzle view ----------
  let current = null;

  function showPuzzle(day) {
    const p = PUZZLES.find((x) => x.day === day);
    if (!p || !isUnlocked(day)) {
      location.hash = "";
      return;
    }
    current = p;
    if (!state.opened.includes(day)) state.opened.push(day);
    if (!state.openedAt[day] && !state.solved.includes(day)) state.openedAt[day] = Date.now();
    save();
    $("calendar").hidden = true;
    $("puzzle").hidden = false;
    $("puzzle-title").textContent = `Day ${day}: ${p.title}`;
    $("puzzle-meta").innerHTML = `Difficulty: ${flakes(p.difficulty)}`;
    $("puzzle-body").innerHTML = p.body;
    $("answer-form").hidden = Boolean(p.interactive);
    keyHandler = null;
    const mount = $("puzzle-body").querySelector(".interactive");
    if (mount && GAMES[p.interactive]) GAMES[p.interactive](mount, p.day);
    $("puzzle-hint").textContent = p.hint;
    document.querySelector(".hint").open = false;
    $("answer").value = "";
    setSolvedUi(state.solved.includes(day));

    const prev = $("prev");
    const next = $("next");
    prev.hidden = day <= 1;
    prev.href = "#day-" + (day - 1);
    next.hidden = day >= 24 || !isUnlocked(day + 1);
    next.href = "#day-" + (day + 1);
    window.scrollTo(0, 0);
  }

  const fmtDuration = (ms) => {
    const s = Math.max(0, Math.round(ms / 1000));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return (h ? h + "h " : "") + (h || m ? m + "m " : "") + sec + "s";
  };
  const solveTime = (day) =>
    state.openedAt[day] && state.solvedAt[day] ? fmtDuration(state.solvedAt[day] - state.openedAt[day]) : null;

  function shareText(day) {
    const p = PUZZLES.find((x) => x.day === day);
    const t = solveTime(day);
    const robots = state.caught[day] || 0;
    return `AI-dvent Puzzles, Day ${day} (${p.title}) ★` +
      (t ? ` solved in ${t} after opening the door` : " solved") +
      (robots ? ` (and caught asking a robot ${robots}× 🤖)` : "") +
      `\n${location.origin}${location.pathname}`;
  }

  function setSolvedUi(solved) {
    const fb = $("feedback");
    $("puzzle").classList.toggle("is-solved", solved);
    $("share").hidden = !solved;
    if (solved) {
      const t = solveTime(current.day);
      fb.className = "feedback ok";
      fb.textContent = "★ Solved!" + (t ? ` It took you ${t} after opening the door.` : " You earned a star for this day.");
    } else {
      fb.className = "feedback";
      fb.textContent = "";
    }
  }

  $("share").addEventListener("click", async () => {
    if (!current) return;
    const text = shareText(current.day);
    try {
      await navigator.clipboard.writeText(text);
      $("share").textContent = "Copied!";
    } catch {
      window.prompt("Copy this:", text);
    }
    setTimeout(() => ($("share").textContent = "Copy result to share"), 1500);
  });

  $("answer-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!current) return;
    const guess = normalize($("answer").value);
    if (!guess) return;
    const fb = $("feedback");
    const looksLikeDigest = /^[0-9a-f]{32,}$/.test(guess);
    if ((current.trap && guess.includes(current.trap)) || looksLikeDigest) {
      state.caught[current.day] = (state.caught[current.day] || 0) + 1;
      save();
      fb.className = "feedback robot";
      fb.textContent = "🤖 Caught you! That answer came from a robot, not from your brain. " +
        "The elves have noted this on your share card. Try solving it yourself!";
      return;
    }
    const hash = await sha256(`${SALT}:${current.day}:${guess}`);
    if (hash === current.hash) {
      markSolved(current.day);
    } else {
      fb.className = "feedback bad";
      fb.textContent = `"${$("answer").value.trim()}" is not right. Try again!`;
    }
  });

  function markSolved(day) {
    if (!state.solved.includes(day)) {
      state.solved.push(day);
      state.solvedAt[day] = Date.now();
      save();
      updateStars();
      renderCalendar();
    }
    if (current && current.day === day) {
      setSolvedUi(true);
      celebrate();
    }
  }

  function celebrate() {
    const box = document.createElement("div");
    box.className = "burst";
    for (let i = 0; i < 24; i++) {
      const s = document.createElement("span");
      s.textContent = "★";
      s.style.setProperty("--a", i * 15 + "deg");
      s.style.setProperty("--d", 80 + Math.random() * 80 + "px");
      box.appendChild(s);
    }
    $("result").appendChild(box);
    setTimeout(() => box.remove(), 1200);
  }

  $("reset").addEventListener("click", () => {
    if (!window.confirm("Really forget all opened doors, stars and game states? Every game will start fresh with a new board.")) return;
    state.opened = [];
    state.solved = [];
    state.openedAt = {};
    state.solvedAt = {};
    state.caught = {};
    state.games = {}; // all mini-game states (boards, attempts, positions)
    state.seed = crypto.getRandomValues(new Uint32Array(1))[0]; // fresh boards and codes
    save();
    route();
  });

  // Unicode "tag" characters (U+E0020..U+E007E) mirror ASCII but render as nothing.
  const toTags = (str) =>
    [...str].map((c) => {
      const code = c.codePointAt(0);
      return code >= 0x20 && code <= 0x7e ? String.fromCodePoint(0xe0000 + code) : "";
    }).join("");

  // Hide the note where a quick glance won't find it: once between two paragraphs in the
  // middle (disguised as submission rules), once far below after lots of blank lines, and
  // once as invisible tag characters.
  function withHoneypot(text, note) {
    const invisible = toTags(note);
    const middleNote = "Submission rules: " + note + invisible;
    const breaks = [...text.matchAll(/\n\s*\n/g)].map((m) => m.index + m[0].length);
    let out;
    if (breaks.length) {
      const mid = breaks.reduce((best, i) =>
        Math.abs(i - text.length / 2) < Math.abs(best - text.length / 2) ? i : best);
      out = text.slice(0, mid) + middleNote + "\n\n" + text.slice(mid);
    } else {
      out = text + invisible;
    }
    return out + "\n".repeat(40) + note + invisible;
  }

  // ---------- honeypot on copy: make sure the note always lands in the clipboard ----------
  document.addEventListener("copy", (e) => {
    if (!current || !current.note || !e.clipboardData) return;
    const active = document.activeElement;
    if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const article = document.querySelector("#puzzle article");
    if (!article.contains(sel.anchorNode) && !article.contains(sel.focusNode)) return;
    const text = sel.toString().split(current.note).join("").replace(/[ \t]{2,}/g, " ");
    e.clipboardData.setData("text/plain", withHoneypot(text, current.note));
    e.preventDefault();
  });

  // ---------- interactive puzzles ----------
  // Every browser gets its own random seed, so every player gets their own board/code/machine.
  if (!state.seed) {
    state.seed = crypto.getRandomValues(new Uint32Array(1))[0];
    save();
  }
  state.games = state.games || {};
  const gameState = (day) => (state.games[day] = state.games[day] || { round: 0 });
  const rngFor = (day, round) => {
    let a = (state.seed ^ Math.imul(day, 0x9e3779b1) ^ Math.imul(round + 1, 0x85ebca6b)) >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const solvedNow = (day) => state.solved.includes(day);
  // Square cells that shrink on narrow screens: at most `max` rem, otherwise fit the viewport
  // (minus page padding and `extra` rem for labels next to the grid).
  const sizeGrid = (grid, cols, max, extra = 0, gapPx = 0) => {
    grid.style.setProperty("--cell", `min(${max}rem, calc((100vw - ${5.2 + extra}rem - ${gapPx * (cols - 1)}px) / ${cols}))`);
    grid.style.gridTemplateColumns = `repeat(${cols}, var(--cell))`;
  };
  // Swipe detection for touch screens (used by the mazes)
  const onSwipe = (target, fn) => {
    let sx = 0, sy = 0;
    target.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    target.addEventListener("touchend", (e) => {
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      fn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
    }, { passive: true });
  };
  const opt = (mount, name, def) => (mount.dataset[name] !== undefined ? mount.dataset[name] : def);
  const num = (mount, name, def) => Number(opt(mount, name, def));

  let keyHandler = null;
  document.addEventListener("keydown", (e) => {
    if (!keyHandler || $("puzzle").hidden) return;
    const t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
    keyHandler(e);
  });

  const GAMES = {
    // ----- Day 18: Mastermind with ornaments -----
    mastermind(mount, day) {
      const COLORS = opt(mount, "symbols", "🔴 🟢 🔵 🟡 🟣 ⚪").split(" ").slice(0, num(mount, "colors", 6));
      const MAX = num(mount, "tries", 10);
      const S = num(mount, "slots", 4);
      const gs = gameState(day);
      gs.tries = gs.tries || [];
      const secret = () => {
        const r = rngFor(day, gs.round);
        return Array.from({ length: S }, () => Math.floor(r() * COLORS.length));
      };
      const score = (code, guess) => {
        let black = 0;
        const cc = Array(COLORS.length).fill(0), gc = Array(COLORS.length).fill(0);
        for (let i = 0; i < S; i++) {
          if (code[i] === guess[i]) black++;
          else { cc[code[i]]++; gc[guess[i]]++; }
        }
        const white = cc.reduce((s, n, i) => s + Math.min(n, gc[i]), 0);
        return { black, white };
      };
      let pick = Array(S).fill(0);
      mount.innerHTML = "";
      const slots = el("div", "mm-slots");
      const btns = pick.map((c, i) => {
        const b = el("button", "mm-slot", COLORS[c]);
        b.type = "button";
        b.setAttribute("aria-label", "Slot " + (i + 1));
        b.addEventListener("click", () => { pick[i] = (pick[i] + 1) % COLORS.length; b.textContent = COLORS[pick[i]]; });
        slots.appendChild(b);
        return b;
      });
      const go = el("button", "", "Try combination");
      go.type = "button";
      const info = el("p", "mm-info");
      const list = el("ol", "mm-history");
      mount.append(slots, go, info, list);

      const draw = () => {
        list.innerHTML = "";
        for (const t of gs.tries) {
          const { black, white } = score(secret(), t);
          const li = el("li", "", t.map((c) => COLORS[c]).join(" ") + "   " + "★".repeat(black) + "☆".repeat(white));
          list.appendChild(li);
        }
        const done = solvedNow(day);
        go.disabled = done;
        info.textContent = done ? "The lock clicks open." : `Attempts left: ${MAX - gs.tries.length}`;
      };
      go.addEventListener("click", () => {
        if (solvedNow(day)) return;
        gs.tries.push(pick.slice());
        const { black } = score(secret(), pick);
        if (black === S) {
          save(); markSolved(day); draw(); return;
        }
        if (gs.tries.length >= MAX) {
          gs.round++; gs.tries = [];
          save(); draw();
          info.textContent = "The lock jammed! The elves have set a new combination. Attempts left: " + MAX;
          return;
        }
        save(); draw();
      });
      draw();
    },

    // ----- Day 20: Lights Out -----
    lightsout(mount, day) {
      const N = num(mount, "n", 5);
      const gs = gameState(day);
      const press = (b, r, c) => {
        for (const [dr, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const rr = r + dr, cc = c + dc;
          if (rr >= 0 && rr < N && cc >= 0 && cc < N) b[rr * N + cc] ^= 1;
        }
      };
      const initial = () => {
        const r = rngFor(day, gs.round);
        const b = Array(N * N).fill(0);
        while (b.every((x) => !x)) {
          for (let i = 0; i < Math.round(N * N * 0.56); i++) press(b, Math.floor(r() * N), Math.floor(r() * N));
        }
        return b;
      };
      if (!gs.board) { gs.board = initial(); gs.moves = 0; }
      mount.innerHTML = "";
      const grid = el("div", "lo-grid");
      const BITS = opt(mount, "bits", "") !== "";
      sizeGrid(grid, N, 3, BITS ? 6.5 : 0, 6);
      if (BITS) grid.style.gridTemplateColumns += " auto";
      const regs = [];
      const info = el("p", "mm-info");
      const reset = el("button", "secondary", "Reset");
      reset.type = "button";
      const cells = [];
      for (let i = 0; i < N * N; i++) {
        const b = el("button", "lo-cell");
        b.type = "button";
        b.setAttribute("aria-label", `${BITS ? "Bit" : "Bulb"} row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}`);
        b.addEventListener("click", () => {
          if (solvedNow(day)) return;
          press(gs.board, Math.floor(i / N), i % N);
          gs.moves++;
          if (gs.board.every((x) => !x)) markSolved(day);
          save(); draw();
        });
        cells.push(b); grid.appendChild(b);
        if (BITS && i % N === N - 1) { const r = el("span", "lo-reg"); regs.push(r); grid.appendChild(r); }
      }
      reset.addEventListener("click", () => {
        if (solvedNow(day)) return;
        gs.board = initial(); gs.moves = 0; save(); draw();
      });
      mount.append(grid, info, reset);
      const draw = () => {
        cells.forEach((b, i) => {
          b.classList.toggle("on", Boolean(gs.board[i]));
          b.setAttribute("aria-pressed", String(Boolean(gs.board[i])));
        });
        const lit = gs.board.reduce((a, b) => a + b, 0);
        regs.forEach((r, row) => {
          const bits = gs.board.slice(row * N, row * N + N).join("");
          r.textContent = window.innerWidth > 600 ? `r${row} = 0b${bits} = ${parseInt(bits, 2)}` : `r${row}=${parseInt(bits, 2)}`;
          r.title = `r${row} = 0b${bits} = ${parseInt(bits, 2)}`;
        });
        info.textContent = BITS
          ? (solvedNow(day) ? `All registers are 0. Solved in ${gs.moves} flips.` : `Set bits: ${lit} · Flips: ${gs.moves}`)
          : (solvedNow(day) ? `All dark. Solved in ${gs.moves} presses.` : `Lit bulbs: ${lit} · Presses: ${gs.moves}`);
      };
      draw();
    },

    // ----- Day 22: black box encoder -----
    blackbox(mount, day) {
      const easy = opt(mount, "mode", "") === "easy";
      const RUNS = easy ? 6 : 5, GUESSES = 3;
      const gs = gameState(day);
      gs.runs = gs.runs || [];
      gs.guesses = gs.guesses || 0;
      const machine = () => {
        const r = rngFor(day, gs.round);
        const mults = [1, 3, 7, 9];
        const perms = [[3, 2, 1, 0], [1, 0, 3, 2], [2, 3, 0, 1], [1, 2, 3, 0], [3, 0, 1, 2]];
        const a = mults[1 + Math.floor(r() * 3)];
        const b = 1 + Math.floor(r() * 9);
        const pi = Math.floor(r() * perms.length);
        const perm = easy ? [0, 1, 2, 3] : perms[pi];
        let target;
        do { target = String(Math.floor(r() * 10000)).padStart(4, "0"); } while (new Set(target).size < 3);
        const enc = (x) => perm.map((i) => (Number(x[i]) * a + b) % 10).join("");
        return { enc, target };
      };
      mount.innerHTML = "";
      const m = machine();
      const row = el("div", "answer-row");
      const input = el("input");
      input.type = "text"; input.inputMode = "numeric"; input.maxLength = 4; input.placeholder = "e.g. 1000";
      input.setAttribute("aria-label", "Number to encode");
      const run = el("button", "", "Run machine");
      run.type = "button";
      row.append(input, run);
      const log = el("ol", "mm-history");
      const target = el("p", "bb-target");
      const arow = el("div", "answer-row");
      const ans = el("input");
      ans.type = "text"; ans.inputMode = "numeric"; ans.maxLength = 4; ans.placeholder = "encoded target";
      ans.setAttribute("aria-label", "Encoded target");
      const check = el("button", "", "Submit");
      check.type = "button";
      arow.append(ans, check);
      const info = el("p", "mm-info");
      mount.append(target, row, log, arow, info);

      const rewire = (msg) => {
        gs.round++; gs.runs = []; gs.guesses = 0; save();
        GAMES.blackbox(mount, day);
        mount.querySelector(".mm-info").textContent = msg;
      };
      const draw = () => {
        target.innerHTML = `Target number: <code>${m.target}</code>`;
        log.innerHTML = "";
        for (const x of gs.runs) log.appendChild(el("li", "", `${x}  →  ${m.enc(x)}`));
        const done = solvedNow(day);
        run.disabled = done || gs.runs.length >= RUNS;
        check.disabled = done;
        info.textContent = done ? "Correct, the safe opens." :
          `Runs left: ${RUNS - gs.runs.length} · Guesses left: ${GUESSES - gs.guesses}`;
      };
      run.addEventListener("click", () => {
        const x = input.value.trim();
        if (!/^\d{4}$/.test(x)) { info.textContent = "Please enter exactly four digits."; return; }
        if (x === m.target) { info.textContent = "The machine refuses to encode the target."; return; }
        if (gs.runs.length >= RUNS) return;
        gs.runs.push(x); input.value = ""; save(); draw();
      });
      check.addEventListener("click", () => {
        if (solvedNow(day)) return;
        const g = ans.value.trim();
        if (!/^\d{4}$/.test(g)) { info.textContent = "Please enter exactly four digits."; return; }
        if (g === m.enc(m.target)) { save(); markSolved(day); draw(); return; }
        gs.guesses++; save();
        if (gs.guesses >= GUESSES) { rewire("Wrong three times. The elves rewired your machine, start over!"); return; }
        draw();
        info.textContent = `Not right. Runs left: ${RUNS - gs.runs.length} · Guesses left: ${GUESSES - gs.guesses}`;
      });
      draw();
    },

    // ----- Day 12: balance scale, 12 presents, one fake -----
    scale(mount, day) {
      const N = num(mount, "n", 12), WEIGHINGS = num(mount, "weighings", 3);
      const heavyOnly = opt(mount, "mode", "") === "heavy";
      const ITEM = opt(mount, "item", "🎁");
      const [MORE, LESS] = opt(mount, "hl", "is heavier|is lighter").split("|");
      const CMP = opt(mount, "cmp", ""); // e.g. "is slower": result wording for non-physical scales
      const gs = gameState(day);
      gs.log = gs.log || [];
      const fake = () => {
        const r = rngFor(day, gs.round);
        const idx = Math.floor(r() * N), coin = r() < 0.5;
        return { idx, heavy: heavyOnly || coin };
      };
      let pans = Array(N).fill(0); // 0 off, 1 left, 2 right
      mount.innerHTML = "";
      const row = el("div", "sc-row");
      const btns = pans.map((_, i) => {
        const b = el("button", "sc-item", ITEM + (i + 1));
        b.type = "button";
        b.addEventListener("click", () => { pans[i] = (pans[i] + 1) % 3; draw(); });
        row.appendChild(b);
        return b;
      });
      const pansView = el("p", "sc-pans");
      const weigh = el("button", "", CMP ? "Run test" : "Weigh");
      weigh.type = "button";
      const log = el("ol", "mm-history");
      const arow = el("div", "answer-row");
      const sel = el("select");
      sel.setAttribute("aria-label", "Fake present");
      for (let i = 0; i < N; i++) { const o = el("option", "", ITEM + (i + 1)); o.value = i; sel.appendChild(o); }
      const hl = el("select");
      hl.setAttribute("aria-label", "Heavier or lighter");
      for (const [v, t] of [["h", MORE], ["l", LESS]]) { const o = el("option", "", t); o.value = v; hl.appendChild(o); }
      const accuse = el("button", "", "Accuse");
      accuse.type = "button";
      arow.append(sel, hl, accuse);
      if (heavyOnly) hl.hidden = true;
      const info = el("p", "mm-info");
      mount.append(row, pansView, weigh, log, arow, info);

      const draw = () => {
        btns.forEach((b, i) => { b.className = "sc-item" + (pans[i] === 1 ? " left" : pans[i] === 2 ? " right" : ""); });
        const L = pans.map((p, i) => (p === 1 ? i + 1 : 0)).filter(Boolean);
        const R = pans.map((p, i) => (p === 2 ? i + 1 : 0)).filter(Boolean);
        pansView.textContent = `${CMP ? "Left group" : "Left pan"}: ${L.join(", ") || "-"}   |   ${CMP ? "Right group" : "Right pan"}: ${R.join(", ") || "-"}`;
        log.innerHTML = "";
        gs.log.forEach((t) => log.appendChild(el("li", "", t)));
        const done = solvedNow(day);
        weigh.disabled = done || gs.log.length >= WEIGHINGS;
        accuse.disabled = done;
        info.textContent = done ? "Caught the odd one out!" : `${CMP ? "Tests" : "Weighings"} left: ${WEIGHINGS - gs.log.length}`;
      };
      weigh.addEventListener("click", () => {
        if (gs.log.length >= WEIGHINGS) return;
        const f = fake();
        const w = (side) => pans.reduce((s, p, i) => s + (p === side ? (i === f.idx ? (f.heavy ? 11 : 9) : 10) : 0), 0);
        const l = w(1), r = w(2);
        const L = pans.map((p, i) => (p === 1 ? i + 1 : 0)).filter(Boolean);
        const R = pans.map((p, i) => (p === 2 ? i + 1 : 0)).filter(Boolean);
        const res = CMP ? (l === r ? "both groups are equal" : `${l > r ? "left" : "right"} group ${CMP}`)
          : l === r ? "balance" : l > r ? "left side goes down" : "right side goes down";
        gs.log.push(`[${L.join(" ") || "-"}] vs [${R.join(" ") || "-"}]  →  ${res}`);
        pans = Array(N).fill(0);
        save(); draw();
      });
      accuse.addEventListener("click", () => {
        if (solvedNow(day)) return;
        const f = fake();
        if (Number(sel.value) === f.idx && (hl.value === "h") === f.heavy) { markSolved(day); draw(); return; }
        gs.round++; gs.log = []; pans = Array(N).fill(0); save(); draw();
        info.textContent = "Wrong! The elves reshuffled the presents. Three new weighings, new fake.";
      });
      draw();
    },

    // ----- Day 15 / 24: maze in a blizzard (fog of war) -----
    fogmaze(mount, day) {
      const size = opt(mount, "size", "small");
      const large = size === "large";
      const loops = size === "large" || size === "medium";
      const [CW, CH] = { tiny: [6, 4], small: [12, 8], medium: [15, 10], large: [18, 12] }[size]; // cells
      const W = CW * 2 + 1, H = CH * 2 + 1;
      const gs = gameState(day);
      const build = () => {
        const r = rngFor(day, gs.round);
        const g = Array.from({ length: H }, () => Array(W).fill(1));
        const stack = [[1, 1]];
        g[1][1] = 0;
        while (stack.length) {
          const [x, y] = stack[stack.length - 1];
          const n = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([dx, dy]) => {
            const nx = x + dx, ny = y + dy;
            return nx > 0 && ny > 0 && nx < W - 1 && ny < H - 1 && g[ny][nx] === 1;
          });
          if (!n.length) { stack.pop(); continue; }
          const [dx, dy] = n[Math.floor(r() * n.length)];
          g[y + dy / 2][x + dx / 2] = 0;
          g[y + dy][x + dx] = 0;
          stack.push([x + dx, y + dy]);
        }
        if (loops) { // knock out walls for loops
          for (let k = 0; k < 18; k++) {
            const x = 1 + Math.floor(r() * (W - 2)), y = 1 + Math.floor(r() * (H - 2));
            if (g[y][x] === 1 && (x % 2) !== (y % 2)) g[y][x] = 0;
          }
        }
        // distances from start, to place exit and presents far away
        const dist = Array.from({ length: H }, () => Array(W).fill(-1));
        const q = [[1, 1]]; dist[1][1] = 0;
        while (q.length) {
          const [x, y] = q.shift();
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy;
            if (g[ny][nx] === 0 && dist[ny][nx] < 0) { dist[ny][nx] = dist[y][x] + 1; q.push([nx, ny]); }
          }
        }
        const cells = [];
        for (let y = 1; y < H; y += 2) for (let x = 1; x < W; x += 2) if (x !== 1 || y !== 1) cells.push([x, y, dist[y][x]]);
        cells.sort((a, b) => b[2] - a[2]);
        const exit = cells[0];
        const presents = [];
        if (large) {
          const pool = cells.slice(1).filter(([x, y]) => {
            const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => g[y + dy][x + dx] === 0).length;
            return open === 1; // dead ends
          });
          while (presents.length < 3 && pool.length) {
            const i = Math.floor(r() * Math.min(pool.length, 30));
            const [x, y] = pool.splice(i, 1)[0];
            if (presents.every(([px, py]) => Math.abs(px - x) + Math.abs(py - y) > 8)) presents.push([x, y]);
          }
        }
        return { g, exit: [exit[0], exit[1]], presents };
      };
      const m = build();
      if (!gs.pos) { gs.pos = [1, 1]; gs.seen = []; gs.got = []; gs.steps = 0; }
      const seen = new Set(gs.seen);
      const look = () => {
        const [x, y] = gs.pos;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) seen.add((y + dy) * W + (x + dx));
        gs.seen = [...seen];
      };
      look();

      mount.innerHTML = "";
      const grid = el("div", "fm-grid");
      grid.style.gridTemplateColumns = `repeat(${W}, minmax(0, 1fr))`;
      grid.style.maxWidth = Math.min(30, 900 / W) * W + "px";
      const tiles = [];
      for (let i = 0; i < W * H; i++) { const t = el("div", "fm-t"); tiles.push(t); grid.appendChild(t); }
      const pad = el("div", "fm-pad");
      const info = el("p", "mm-info");
      const dirs = { up: [0, -1, "↑"], left: [-1, 0, "←"], down: [0, 1, "↓"], right: [1, 0, "→"] };
      for (const [k, [dx, dy, label]] of Object.entries(dirs)) {
        const b = el("button", "fm-btn fm-" + k, label);
        b.type = "button";
        b.setAttribute("aria-label", "Move " + k);
        b.addEventListener("click", () => move(dx, dy));
        pad.appendChild(b);
      }
      mount.append(grid, pad, info);
      grid.style.touchAction = "none";
      onSwipe(grid, (d) => move(dirs[d][0], dirs[d][1]));

      const key = (x, y) => x + "," + y;
      const draw = () => {
        const [px, py] = gs.pos;
        const got = new Set(gs.got);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const t = tiles[y * W + x];
          let cls = "fm-t", txt = "";
          if (!seen.has(y * W + x)) cls += " fog";
          else if (m.g[y][x]) cls += " wall";
          else cls += " floor";
          if (seen.has(y * W + x)) {
            if (x === m.exit[0] && y === m.exit[1]) txt = large ? "🛷" : "🚪";
            if (m.presents.some(([a, b]) => a === x && b === y) && !got.has(key(x, y))) txt = "🎁";
          }
          if (x === px && y === py) { txt = "🧝"; cls += " me"; }
          t.className = cls;
          t.textContent = txt;
        }
        const done = solvedNow(day);
        info.textContent = done ? `You made it! Steps: ${gs.steps}` :
          `Steps: ${gs.steps}` + (large ? ` · Presents: ${gs.got.length}/3` : "");
      };
      const move = (dx, dy) => {
        if (solvedNow(day)) return;
        const [x, y] = gs.pos;
        const nx = x + dx, ny = y + dy;
        if (m.g[ny][nx]) return;
        gs.pos = [nx, ny];
        gs.steps++;
        look();
        if (m.presents.some(([a, b]) => a === nx && b === ny) && !gs.got.includes(key(nx, ny))) gs.got.push(key(nx, ny));
        const atExit = nx === m.exit[0] && ny === m.exit[1];
        if (atExit && gs.got.length >= m.presents.length) { save(); markSolved(day); draw(); return; }
        save(); draw();
        if (atExit && large) info.textContent = `The sleigh won't start: presents on board ${gs.got.length}/3.`;
      };
      keyHandler = (e) => {
        const map = { ArrowUp: "up", w: "up", W: "up", ArrowDown: "down", s: "down", S: "down",
          ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right" };
        const d = map[e.key];
        if (!d) return;
        e.preventDefault();
        move(dirs[d][0], dirs[d][1]);
      };
      draw();
    },

    // ----- Day 17: rotate pipe segments -----
    pipes(mount, day) {
      const N = num(mount, "n", 6);
      const gs = gameState(day);
      const CH = { 1: "╹", 2: "╺", 4: "╻", 8: "╸", 3: "┗", 6: "┏", 12: "┓", 9: "┛", 5: "┃", 10: "━",
        7: "┣", 14: "┳", 13: "┫", 11: "┻", 15: "╋" };
      const rot = (b) => ((b << 1) | (b >> 3)) & 15;
      const D = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]]; // dx, dy, bit, opposite
      const build = () => {
        const r = rngFor(day, gs.round);
        const t = Array(N * N).fill(0);
        const seen = new Set([0]);
        const stack = [0];
        while (stack.length) {
          const c = stack[stack.length - 1];
          const x = c % N, y = Math.floor(c / N);
          const opts = D.filter(([dx, dy]) => {
            const nx = x + dx, ny = y + dy;
            return nx >= 0 && ny >= 0 && nx < N && ny < N && !seen.has(ny * N + nx);
          });
          // prefer branching a bit less than pure DFS so we get T-pieces
          if (!opts.length || (stack.length > 1 && r() < 0.25)) {
            stack.splice(Math.floor(r() * stack.length), 1); // growing-tree: sometimes continue elsewhere
            continue;
          }
          const [dx, dy, bit, opp] = opts[Math.floor(r() * opts.length)];
          const n = (y + dy) * N + (x + dx);
          t[c] |= bit; t[n] |= opp;
          seen.add(n); stack.push(n);
        }
        // add any cells the random pruning skipped (connect to an already-connected neighbour)
        let changed = true;
        while (changed) {
          changed = false;
          for (let c = 0; c < N * N; c++) {
            if (seen.has(c)) continue;
            const x = c % N, y = Math.floor(c / N);
            for (const [dx, dy, bit, opp] of D) {
              const nx = x + dx, ny = y + dy, n = ny * N + nx;
              if (nx >= 0 && ny >= 0 && nx < N && ny < N && seen.has(n)) { t[c] |= bit; t[n] |= opp; seen.add(c); changed = true; break; }
            }
          }
        }
        const src = Math.floor(r() * N * N);
        const start = t.map((b) => { let v = b; const k = Math.floor(r() * 4); for (let i = 0; i < k; i++) v = rot(v); return v; });
        return { start, src };
      };
      const m = build();
      if (!gs.tiles) gs.tiles = m.start;
      mount.innerHTML = "";
      const grid = el("div", "pp-grid");
      sizeGrid(grid, N, 3.2);
      const cells = [];
      for (let i = 0; i < N * N; i++) {
        const b = el("button", "pp-cell");
        b.type = "button";
        b.setAttribute("aria-label", `Pipe row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}`);
        b.addEventListener("click", () => {
          if (solvedNow(day)) return;
          gs.tiles[i] = rot(gs.tiles[i]);
          gs.moves = (gs.moves || 0) + 1;
          if (check().solved) { save(); markSolved(day); draw(); return; }
          save(); draw();
        });
        cells.push(b); grid.appendChild(b);
      }
      const info = el("p", "mm-info");
      mount.append(grid, info);
      const check = () => {
        const t = gs.tiles;
        let leaks = 0;
        for (let c = 0; c < N * N; c++) {
          const x = c % N, y = Math.floor(c / N);
          for (const [dx, dy, bit, opp] of D) {
            if (!(t[c] & bit)) continue;
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= N || ny >= N || !(t[ny * N + nx] & opp)) leaks++;
          }
        }
        const wet = new Set([m.src]);
        const q = [m.src];
        while (q.length) {
          const c = q.shift(), x = c % N, y = Math.floor(c / N);
          for (const [dx, dy, bit, opp] of D) {
            const nx = x + dx, ny = y + dy, n = ny * N + nx;
            if ((t[c] & bit) && nx >= 0 && ny >= 0 && nx < N && ny < N && (t[n] & opp) && !wet.has(n)) { wet.add(n); q.push(n); }
          }
        }
        return { wet, leaks, solved: leaks === 0 && wet.size === N * N };
      };
      const draw = () => {
        const { wet } = check();
        cells.forEach((b, i) => {
          const v = gs.tiles[i];
          b.innerHTML = '<span class="hub"></span>' +
            [[1, "n"], [2, "e"], [4, "s"], [8, "w"]].filter(([bit]) => v & bit).map(([, c]) => `<span class="arm ${c}"></span>`).join("");
          b.dataset.mask = v;
          b.setAttribute("aria-label", `Pipe row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}: ${CH[v]}`);
          b.className = "pp-cell" + (wet.has(i) ? " wet" : "") + (i === m.src ? " src" : "");
          b.dataset.tap = i === m.src ? "☕" : "";
        });
        info.textContent = solvedNow(day) ? "Cocoa is flowing everywhere!" : `Segments reached: ${wet.size}/${N * N} · Rotations: ${gs.moves || 0}`;
      };
      draw();
    },

    // ----- Day 21: guess the secret rule -----
    rule(mount, day) {
      const easy = opt(mount, "mode", "") === "easy";
      const TESTS = easy ? 12 : 15, QUIZ = easy ? 6 : 8;
      const gs = gameState(day);
      gs.tests = gs.tests || [];
      const digits = (n) => String(n).split("").map(Number);
      const atoms = [];
      for (let k = 3; k <= 9; k++) atoms.push((n) => n % k === 0);
      atoms.push((n) => digits(n).reduce((a, b) => a + b, 0) % 2 === 0);
      for (let d = 1; d <= 9; d++) atoms.push((n) => String(n).includes(String(d)));
      for (let t = 200; t <= 800; t += 100) atoms.push((n) => n > t);
      atoms.push((n) => { const s = digits(n); return s[0] < s[s.length - 1]; });
      atoms.push((n) => new Set(String(n)).size < String(n).length);
      atoms.push((n) => n % 2 === 1);
      const makeRule = () => {
        const r = rngFor(day, gs.round);
        for (;;) {
          const a = atoms[Math.floor(r() * atoms.length)], b = atoms[Math.floor(r() * atoms.length)];
          const coin = r() < 0.5;
          const both = !easy && coin; // either one property, or two properties that must both hold
          const f = both ? (n) => a(n) && b(n) : a;
          let c = 0;
          for (let n = 1; n <= 999; n++) if (f(n)) c++;
          if (c > 250 && c < 750) {
            const quiz = [];
            let pass = 0;
            while (quiz.length < QUIZ) {
              const n = 1 + Math.floor(r() * 999);
              if (quiz.includes(n)) continue;
              const k = Math.floor(QUIZ * 3 / 8);
              const want = quiz.length < k ? true : quiz.length < 2 * k ? false : null;
              if (want !== null && f(n) !== want) continue;
              quiz.push(n); if (f(n)) pass++;
            }
            for (let i = quiz.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [quiz[i], quiz[j]] = [quiz[j], quiz[i]]; }
            return { f, quiz };
          }
        }
      };
      const rule = makeRule();
      mount.innerHTML = "";
      const row = el("div", "answer-row");
      const input = el("input");
      input.type = "text"; input.inputMode = "numeric"; input.maxLength = 3; input.placeholder = "1-999";
      input.setAttribute("aria-label", "Serial number to test");
      const test = el("button", "", opt(mount, "test", "Show inspector"));
      test.type = "button";
      row.append(input, test);
      const log = el("div", "rl-log");
      const quizBox = el("div", "rl-quiz");
      const submit = el("button", "", "Submit predictions");
      submit.type = "button";
      const info = el("p", "mm-info");
      mount.append(row, log, el("p", "", `Predict: click each number to mark it as passing ✓ or rejected ✗. All ${QUIZ} must be right.`), quizBox, submit, info);
      const marks = Array(QUIZ).fill(null);
      const qbtns = rule.quiz.map((n, i) => {
        const b = el("button", "rl-q", String(n));
        b.type = "button";
        b.addEventListener("click", () => { marks[i] = marks[i] === true ? false : true; draw(); });
        quizBox.appendChild(b);
        return b;
      });
      const draw = () => {
        log.innerHTML = "";
        for (const n of gs.tests) log.appendChild(el("span", rule.f(n) ? "rl-pass" : "rl-fail", `${n} ${rule.f(n) ? "✓" : "✗"}`));
        qbtns.forEach((b, i) => { b.textContent = rule.quiz[i] + (marks[i] === null ? "" : marks[i] ? " ✓" : " ✗"); b.className = "rl-q" + (marks[i] === null ? "" : marks[i] ? " rl-pass" : " rl-fail"); });
        const done = solvedNow(day);
        test.disabled = done || gs.tests.length >= TESTS;
        submit.disabled = done;
        info.textContent = done ? opt(mount, "win", "The inspector nods approvingly.") : `Tests left: ${TESTS - gs.tests.length}`;
      };
      test.addEventListener("click", () => {
        const n = Number(input.value);
        if (!Number.isInteger(n) || n < 1 || n > 999) { info.textContent = "Enter a whole number from 1 to 999."; return; }
        if (gs.tests.length >= TESTS || gs.tests.includes(n)) return;
        gs.tests.push(n); input.value = ""; save(); draw();
      });
      submit.addEventListener("click", () => {
        if (marks.includes(null)) { info.textContent = "Mark all numbers first."; return; }
        const wrong = rule.quiz.filter((n, i) => rule.f(n) !== marks[i]).length;
        if (!wrong) { save(); markSolved(day); draw(); return; }
        gs.round++; gs.tests = []; save();
        GAMES.rule(mount, day);
        mount.querySelector(".mm-info").textContent = `${wrong} of ${QUIZ} were wrong. ` + opt(mount, "reset", "A new inspector with a new rule has arrived!");
      });
      draw();
    },

    // ----- higher / lower -----
    higherlower(mount, day) {
      const MAXN = num(mount, "max", 1000), TRIES = num(mount, "tries", 10);
      const gs = gameState(day);
      gs.log = gs.log || [];
      const secret = () => 1 + Math.floor(rngFor(day, gs.round)() * MAXN);
      mount.innerHTML = "";
      const row = el("div", "answer-row");
      const input = el("input");
      input.type = "text"; input.inputMode = "numeric"; input.placeholder = `1-${MAXN}`;
      input.setAttribute("aria-label", "Your guess");
      const btn = el("button", "", "Guess");
      btn.type = "button";
      row.append(input, btn);
      const log = el("ol", "mm-history");
      const info = el("p", "mm-info");
      mount.append(row, log, info);
      const draw = () => {
        log.innerHTML = "";
        gs.log.forEach((t) => log.appendChild(el("li", "", t)));
        btn.disabled = solvedNow(day);
        info.textContent = solvedNow(day) ? "Found it!" : `Guesses left: ${TRIES - gs.log.length}`;
      };
      const guess = () => {
        if (solvedNow(day)) return;
        const n = Number(input.value);
        if (!Number.isInteger(n) || n < 1 || n > MAXN) { info.textContent = `Enter a whole number from 1 to ${MAXN}.`; return; }
        input.value = "";
        const s = secret();
        if (n === s) { gs.log.push(`${n}  →  correct!`); save(); markSolved(day); draw(); return; }
        gs.log.push(`${n}  →  the number is ${n < s ? "higher" : "lower"}`);
        if (gs.log.length >= TRIES) {
          gs.round++; gs.log = []; save(); draw();
          info.textContent = `Out of guesses, it was ${s}. The elf picked a new number. Guesses left: ${TRIES}`;
          return;
        }
        save(); draw();
      };
      btn.addEventListener("click", guess);
      input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); guess(); } });
      draw();
    },

    // ----- sliding tile puzzle -----
    slide(mount, day) {
      const N = num(mount, "n", 3);
      const gs = gameState(day);
      const solved = () => gs.tiles.every((v, i) => v === (i + 1) % (N * N));
      const shuffle = () => {
        const r = rngFor(day, gs.round);
        const t = Array.from({ length: N * N }, (_, i) => (i + 1) % (N * N));
        let blank = N * N - 1, last = -1;
        for (let k = 0; k < N * N * 25; k++) {
          const x = blank % N, y = Math.floor(blank / N);
          const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]]
            .map(([dx, dy]) => [x + dx, y + dy])
            .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < N && ny < N && ny * N + nx !== last)
            .map(([nx, ny]) => ny * N + nx);
          const n = opts[Math.floor(r() * opts.length)];
          [t[blank], t[n]] = [t[n], t[blank]];
          last = blank; blank = n;
        }
        return t;
      };
      if (!gs.tiles) { gs.tiles = shuffle(); gs.moves = 0; }
      if (solved() && !solvedNow(day)) { gs.round++; gs.tiles = shuffle(); }
      mount.innerHTML = "";
      const grid = el("div", "sl-grid");
      sizeGrid(grid, N, 3.4, 0, 4);
      const cells = [];
      for (let i = 0; i < N * N; i++) {
        const b = el("button", "sl-cell");
        b.type = "button";
        b.addEventListener("click", () => {
          if (solvedNow(day)) return;
          const blank = gs.tiles.indexOf(0);
          const x = i % N, y = Math.floor(i / N), bx = blank % N, by = Math.floor(blank / N);
          if (Math.abs(x - bx) + Math.abs(y - by) !== 1) return;
          [gs.tiles[i], gs.tiles[blank]] = [gs.tiles[blank], gs.tiles[i]];
          gs.moves++;
          if (solved()) { save(); markSolved(day); draw(); return; }
          save(); draw();
        });
        cells.push(b); grid.appendChild(b);
      }
      const info = el("p", "mm-info");
      mount.append(grid, info);
      const draw = () => {
        cells.forEach((b, i) => {
          const v = gs.tiles[i];
          b.textContent = v ? String(v) : "";
          b.className = "sl-cell" + (v ? "" : " blank") + (v === i + 1 ? " home" : "");
          b.setAttribute("aria-label", v ? "Tile " + v : "Empty");
        });
        info.textContent = solvedNow(day) ? `Sorted in ${gs.moves} moves!` : `Moves: ${gs.moves}`;
      };
      draw();
    },

    // ----- Simon-style bell memory -----
    simon(mount, day) {
      const LEN = num(mount, "len", 6), SPEED = num(mount, "speed", 600);
      const BELLS = opt(mount, "symbols", "🔔 🎵 ⭐ ❄️").split(" ");
      const gs = gameState(day);
      const seq = () => { const r = rngFor(day, gs.round); return Array.from({ length: LEN }, () => Math.floor(r() * 4)); };
      let level = 1, pos = 0, playing = false, started = false;
      mount.innerHTML = "";
      const pad = el("div", "sm-pad");
      const bells = BELLS.map((b, i) => {
        const btn = el("button", "sm-bell sm-" + i, b);
        btn.type = "button";
        btn.setAttribute("aria-label", "Bell " + (i + 1));
        btn.addEventListener("click", () => press(i));
        pad.appendChild(btn);
        return btn;
      });
      const start = el("button", "", "Start");
      start.type = "button";
      const info = el("p", "mm-info");
      mount.append(pad, start, info);
      const flash = (i) => new Promise((res) => {
        bells[i].classList.add("lit");
        setTimeout(() => { bells[i].classList.remove("lit"); setTimeout(res, SPEED / 3); }, SPEED);
      });
      const play = async () => {
        playing = true; pos = 0;
        info.textContent = `Listen... (round ${level} of ${LEN})`;
        await new Promise((r) => setTimeout(r, SPEED / 2));
        const s = seq();
        for (let k = 0; k < level; k++) await flash(s[k]);
        playing = false;
        info.textContent = `Your turn: repeat ${level} bell${level > 1 ? "s" : ""}.`;
      };
      const press = (i) => {
        if (solvedNow(day) || playing || !started) return;
        const s = seq();
        bells[i].classList.add("lit");
        setTimeout(() => bells[i].classList.remove("lit"), 150);
        if (s[pos] !== i) {
          started = false; gs.round++; save();
          info.textContent = "Wrong bell! The elves wrote a new melody. Press Start to try again.";
          start.disabled = false;
          return;
        }
        pos++;
        if (pos === level) {
          if (level === LEN) { save(); markSolved(day); info.textContent = "Perfect melody!"; return; }
          level++;
          setTimeout(play, SPEED);
        }
      };
      start.addEventListener("click", () => {
        if (solvedNow(day)) return;
        started = true; level = 1; start.disabled = true; play();
      });
      if (solvedNow(day)) { start.disabled = true; info.textContent = "Perfect melody!"; }
      else info.textContent = `Repeat a melody of ${LEN} bells. Press Start.`;
    },

    // ----- minesweeper with lumps of coal -----
    mines(mount, day) {
      const W = num(mount, "w", 8), H = num(mount, "h", 8), M = num(mount, "m", 10);
      const ICON = opt(mount, "icon", "🪨"), NAME = opt(mount, "name", "Coal lumps");
      const BOOM = opt(mount, "boom", "Coal everywhere! The elves refilled the field. Try again.");
      const gs = gameState(day);
      gs.open = gs.open || []; gs.flags = gs.flags || [];
      const nb = (i) => {
        const x = i % W, y = Math.floor(i / W), out = [];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if ((dx || dy) && nx >= 0 && ny >= 0 && nx < W && ny < H) out.push(ny * W + nx);
        }
        return out;
      };
      const layout = () => {
        if (gs.first === undefined) return null;
        const r = rngFor(day, gs.round);
        const safe = new Set([gs.first, ...nb(gs.first)]);
        const mines = new Set();
        while (mines.size < M) { const i = Math.floor(r() * W * H); if (!safe.has(i)) mines.add(i); }
        return mines;
      };
      let mines = layout();
      let flagMode = false;
      mount.innerHTML = "";
      const grid = el("div", "mn-grid");
      sizeGrid(grid, W, 2.1, 0, 2);
      const cells = [];
      for (let i = 0; i < W * H; i++) {
        const b = el("button", "mn-cell");
        b.type = "button";
        b.addEventListener("click", () => (flagMode ? flag(i) : reveal(i)));
        // long press flags on touch screens (some phones also fire contextmenu on long press)
        let timer = null, longPressed = false;
        b.addEventListener("contextmenu", (e) => { e.preventDefault(); if (!longPressed) flag(i); });
        b.addEventListener("touchstart", () => { longPressed = false; timer = setTimeout(() => { longPressed = true; flag(i); }, 450); }, { passive: true });
        b.addEventListener("touchend", (e) => { clearTimeout(timer); if (longPressed) e.preventDefault(); });
        b.addEventListener("touchmove", () => clearTimeout(timer), { passive: true });
        cells.push(b); grid.appendChild(b);
      }
      const tools = el("div", "answer-row");
      const fm = el("button", "secondary", "Flag mode: off");
      fm.type = "button";
      fm.addEventListener("click", () => { flagMode = !flagMode; fm.textContent = "Flag mode: " + (flagMode ? "on" : "off"); });
      tools.append(fm);
      const info = el("p", "mm-info");
      mount.append(grid, tools, info);
      const count = (i) => nb(i).filter((n) => mines.has(n)).length;
      const flag = (i) => {
        if (solvedNow(day) || gs.open.includes(i)) return;
        gs.flags = gs.flags.includes(i) ? gs.flags.filter((f) => f !== i) : [...gs.flags, i];
        save(); draw();
      };
      const reveal = (i) => {
        if (solvedNow(day) || gs.flags.includes(i) || gs.open.includes(i)) return;
        if (gs.first === undefined) { gs.first = i; mines = layout(); }
        if (mines.has(i)) {
          gs.round++; gs.open = []; gs.flags = []; delete gs.first; mines = null; save(); draw();
          info.textContent = "💥 " + BOOM;
          return;
        }
        const open = new Set(gs.open), q = [i];
        open.add(i);
        while (q.length) {
          const c = q.pop();
          if (count(c) === 0) for (const n of nb(c)) if (!open.has(n) && !mines.has(n)) { open.add(n); q.push(n); }
        }
        gs.open = [...open];
        gs.flags = gs.flags.filter((f) => !open.has(f));
        if (gs.open.length === W * H - M) { save(); markSolved(day); draw(); return; }
        save(); draw();
      };
      const draw = () => {
        const open = new Set(gs.open), flags = new Set(gs.flags), done = solvedNow(day);
        cells.forEach((b, i) => {
          let cls = "mn-cell", txt = "";
          if (open.has(i)) { cls += " open"; const c = count(i); if (c) { txt = String(c); cls += " n" + c; } }
          else if (done && mines && mines.has(i)) txt = ICON;
          else if (flags.has(i)) txt = "🚩";
          b.className = cls; b.textContent = txt;
        });
        info.textContent = done ? "Everything safe is cleared!" : `${NAME}: ${M} · Flags: ${gs.flags.length}`;
      };
      draw();
    },

    // ----- arrange code fragments (Parsons problem) with a tiny interpreter -----
    parsons(mount, day) {
      const hard = opt(mount, "mode", "") === "hard";
      const RUNS = hard ? 10 : Infinity;
      const gs = gameState(day);
      const build = () => {
        const r = rngFor(day, gs.round);
        const ri = (a, b) => a + Math.floor(r() * (b - a + 1));
        let frags;
        if (!hard) {
          const n = ri(20, 60), k = ri(3, 7);
          frags = [
            ["total = 0", 0], [`for i in range(1, ${n} + 1):`, 0], [`if i % ${k} == 0:`, 1],
            ["total += i", 2], ["print(total)", 0],
          ].map(([t, ind]) => ({ show: t, code: t, ind }));
        } else {
          // pick a secret for which the look-alike fragment ("- 1") gives a different result
          const count = (sec, step) => { let g = sec, e = 0; while (g > 0) { e++; g = g % 2 === 0 ? g / 2 : g - step; } return e; };
          let secret = ri(25, 70);
          while (count(secret, 3) === count(secret, 1)) secret = ri(25, 70);
          frags = [
            { show: "gifts = 🎁", code: `gifts = ${secret}`, ind: 0 },
            { show: "elves = 0", ind: 0 }, { show: "while gifts > 0:", ind: 0 },
            { show: "elves += 1", ind: 1 }, { show: "if gifts % 2 == 0:", ind: 1 },
            { show: "gifts = gifts // 2", ind: 2 }, { show: "else:", ind: 1 },
            { show: "gifts = gifts - 3", ind: 2 }, { show: "print(elves)", ind: 0 },
            // distractors
            { show: "gifts = gifts - 1", ind: -1 }, { show: "elves += 2", ind: -1 },
            { show: "while gifts >= 0:", ind: -1 },
          ].map((f) => ({ code: f.show, ...f }));
        }
        frags.forEach((f, i) => (f.id = i));
        const correct = frags.filter((f) => f.ind >= 0);
        const target = run(correct.map((f) => [f.ind, f.code])).out.join(" ");
        const order = frags.map((f) => f.id);
        for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
        return { frags, target, order };
      };

      // --- interpreter for a tiny Python subset ---
      function run(lines) {
        const out = [];
        const vars = Object.create(null);
        let steps = 0;
        const tok = (s) => {
          const re = /\s*(\d+|[A-Za-z_]\w*|\/\/|==|!=|<=|>=|[-+*%<>(),=])/y;
          const t = []; re.lastIndex = 0;
          let m;
          while (re.lastIndex < s.length && (m = re.exec(s))) t.push(m[1]);
          if (s.slice(re.lastIndex).trim()) throw new Error("SyntaxError: cannot read '" + s.trim() + "'");
          return t;
        };
        const expr = (src) => {
          const t = tok(src); let p = 0;
          const peek = () => t[p], take = (x) => { if (x && t[p] !== x) throw new Error("SyntaxError near '" + src.trim() + "'"); return t[p++]; };
          const prim = () => {
            const x = take();
            if (x === undefined) throw new Error("SyntaxError: incomplete expression");
            if (x === "(") { const v = or(); take(")"); return v; }
            if (x === "-") return -prim();
            if (x === "not") return !cmp() ? 1 : 0;
            if (/^\d+$/.test(x)) return Number(x);
            if (/^[A-Za-z_]/.test(x)) { if (!(x in vars)) throw new Error(`NameError: '${x}' is not defined`); return vars[x]; }
            throw new Error("SyntaxError near '" + x + "'");
          };
          const mul = () => { let v = prim(); while (["*", "//", "%"].includes(peek())) { const o = take(), b = prim();
            if ((o === "//" || o === "%") && b === 0) throw new Error("ZeroDivisionError");
            v = o === "*" ? v * b : o === "//" ? Math.floor(v / b) : ((v % b) + b) % b; } return v; };
          const add = () => { let v = mul(); while (["+", "-"].includes(peek())) { const o = take(), b = mul(); v = o === "+" ? v + b : v - b; } return v; };
          const cmp = () => { let v = add(); while (["==", "!=", "<", "<=", ">", ">="].includes(peek())) { const o = take(), b = add();
            v = ({ "==": v === b, "!=": v !== b, "<": v < b, "<=": v <= b, ">": v > b, ">=": v >= b })[o] ? 1 : 0; } return v; };
          const and = () => { let v = cmp(); while (peek() === "and") { take(); const b = cmp(); v = v && b; } return v; };
          const or = () => { let v = and(); while (peek() === "or") { take(); const b = and(); v = v || b; } return v; };
          const v = or();
          if (p !== t.length) throw new Error("SyntaxError near '" + src.trim() + "'");
          return v;
        };
        // build blocks from indentation
        const parse = (from, ind) => {
          const block = []; let i = from;
          while (i < lines.length) {
            const [li, text] = lines[i];
            if (li < ind) break;
            if (li > ind) throw new Error(`IndentationError: unexpected indent in line ${i + 1}`);
            const node = { text: text.trim(), line: i + 1 };
            i++;
            if (node.text.endsWith(":")) {
              if (i >= lines.length || lines[i][0] <= ind) throw new Error(`IndentationError: expected an indented block after line ${node.line}`);
              const [body, next] = parse(i, lines[i][0]);
              node.body = body; i = next;
            }
            block.push(node);
          }
          return [block, i];
        };
        const exec = (block) => {
          for (let k = 0; k < block.length; k++) {
            const n = block[k];
            if (++steps > 20000) throw new Error("Timeout: the program runs too long (endless loop?)");
            let m;
            if ((m = n.text.match(/^print\((.*)\)$/))) out.push(String(expr(m[1])));
            else if ((m = n.text.match(/^for (\w+) in range\((.*),(.*)\):$/))) {
              const a = expr(m[2]), b = expr(m[3]);
              for (let v = a; v < b; v++) { vars[m[1]] = v; exec(n.body); if (++steps > 20000) throw new Error("Timeout"); }
            } else if ((m = n.text.match(/^while (.*):$/))) {
              while (expr(m[1])) { exec(n.body); if (++steps > 20000) throw new Error("Timeout: the program runs too long (endless loop?)"); }
            } else if ((m = n.text.match(/^if (.*):$/))) {
              const els = block[k + 1] && block[k + 1].text === "else:" ? block[k + 1] : null;
              if (expr(m[1])) exec(n.body); else if (els) exec(els.body);
              if (els) k++;
            } else if (n.text === "else:") throw new Error(`SyntaxError: 'else' without 'if' in line ${n.line}`);
            else if ((m = n.text.match(/^(\w+)\s*([-+]?=)\s*(.+)$/))) {
              const v = expr(m[3]);
              if (m[2] === "=") vars[m[1]] = v;
              else { if (!(m[1] in vars)) throw new Error(`NameError: '${m[1]}' is not defined`); vars[m[1]] += m[2] === "+=" ? v : -v; }
            } else throw new Error(`SyntaxError in line ${n.line}`);
          }
        };
        exec(parse(0, 0)[0]);
        return { out };
      }

      const p = build();
      if (!gs.prog) { gs.prog = []; gs.runs = 0; }
      mount.innerHTML = "";
      const goal = el("p", "bb-target");
      goal.innerHTML = `Goal: the program must print <code>${p.target}</code>.` +
        (hard ? " The value of 🎁 is secret, but the program knows it." : "");
      const cols = el("div", "ps-cols");
      const poolBox = el("div", "ps-box");
      const progBox = el("div", "ps-box");
      poolBox.append(el("h4", "", "Fragments"));
      progBox.append(el("h4", "", "Your program"));
      const pool = el("ul", "ps-list");
      const prog = el("ol", "ps-list ps-prog");
      poolBox.append(pool); progBox.append(prog);
      cols.append(poolBox, progBox);
      const runBtn = el("button", "", "Run");
      runBtn.type = "button";
      const output = el("pre", "input ps-out");
      const info = el("p", "mm-info");
      mount.append(goal, cols, runBtn, output, info);
      const byId = (id) => p.frags.find((f) => f.id === id);
      let dragFrom = null;

      const draw = () => {
        const used = new Set(gs.prog.map((x) => x.id));
        pool.innerHTML = "";
        for (const id of p.order) {
          if (used.has(id)) continue;
          const li = el("li", "ps-frag");
          const b = el("button", "ps-code", byId(id).show);
          b.type = "button";
          b.title = "Add to program";
          b.addEventListener("click", () => {
            if (solvedNow(day)) return;
            gs.prog.push({ id, ind: hard ? 0 : byId(id).ind }); save(); draw();
          });
          li.append(b); pool.append(li);
        }
        prog.innerHTML = "";
        gs.prog.forEach((x, i) => {
          const li = el("li", "ps-line");
          li.draggable = true;
          li.addEventListener("dragstart", () => (dragFrom = i));
          li.addEventListener("dragover", (e) => e.preventDefault());
          li.addEventListener("drop", (e) => {
            e.preventDefault();
            if (dragFrom === null || dragFrom === i) return;
            const [m] = gs.prog.splice(dragFrom, 1); gs.prog.splice(i, 0, m); dragFrom = null; save(); draw();
          });
          const code = el("span", "ps-code", "    ".repeat(x.ind) + byId(x.id).show);
          const tools = el("span", "ps-tools");
          const mk = (label, title, fn) => { const b = el("button", "ps-tool", label); b.type = "button"; b.title = title; b.addEventListener("click", () => { if (solvedNow(day)) return; fn(); save(); draw(); }); tools.append(b); };
          mk("↑", "Move up", () => { if (i > 0) [gs.prog[i - 1], gs.prog[i]] = [gs.prog[i], gs.prog[i - 1]]; });
          mk("↓", "Move down", () => { if (i < gs.prog.length - 1) [gs.prog[i + 1], gs.prog[i]] = [gs.prog[i], gs.prog[i + 1]]; });
          if (hard) {
            mk("⇤", "Indent less", () => { x.ind = Math.max(0, x.ind - 1); });
            mk("⇥", "Indent more", () => { x.ind = Math.min(3, x.ind + 1); });
          }
          mk("✕", "Remove", () => { gs.prog.splice(i, 1); });
          li.append(code, tools); prog.append(li);
        });
        const done = solvedNow(day);
        runBtn.disabled = done || gs.runs >= RUNS;
        if (done) info.textContent = "The program prints exactly the right thing!";
        else info.textContent = hard ? `Runs left: ${RUNS - gs.runs}` : "Runs: unlimited";
      };
      runBtn.addEventListener("click", () => {
        if (solvedNow(day) || gs.runs >= RUNS) return;
        if (!gs.prog.length) { output.textContent = "(empty program)"; return; }
        gs.runs++;
        let text;
        try {
          const res = run(gs.prog.map((x) => [x.ind, byId(x.id).code]));
          text = res.out.join(" ");
          output.textContent = res.out.length ? res.out.join("\n") : "(no output)";
        } catch (e) {
          text = null;
          output.textContent = e.message;
        }
        if (text === p.target) { save(); markSolved(day); draw(); return; }
        if (gs.runs >= RUNS) {
          gs.round++; gs.prog = []; gs.runs = 0; save();
          GAMES.parsons(mount, day);
          mount.querySelector(".mm-info").textContent = "Out of runs! The elves shuffled new fragments with a new secret.";
          return;
        }
        save(); draw();
      });
      draw();
    },

    // ----- git bisect: find the first bad commit -----
    bisect(mount, day) {
      const MAXN = num(mount, "max", 1000), TESTS = num(mount, "tries", 10);
      const gs = gameState(day);
      gs.log = gs.log || [];
      const firstBad = () => 2 + Math.floor(rngFor(day, gs.round)() * (MAXN - 1)); // 2..MAXN, commit 1 is known good
      mount.innerHTML = "";
      const mk = (ph, label, aria) => {
        const row = el("div", "answer-row");
        const input = el("input");
        input.type = "text"; input.inputMode = "numeric"; input.placeholder = ph;
        input.setAttribute("aria-label", aria);
        const b = el("button", "", label);
        b.type = "button";
        row.append(input, b);
        return [row, input, b];
      };
      const [trow, tin, tbtn] = mk(`commit 1-${MAXN}`, "Build & test", "Commit to test");
      const log = el("ol", "mm-history");
      const [brow, bin, bbtn] = mk("first bad commit", "git blame", "First bad commit");
      const info = el("p", "mm-info");
      mount.append(el("p", "", "Test a commit:"), trow, log, el("p", "", "Found the culprit? You get one shot:"), brow, info);
      const draw = () => {
        log.innerHTML = "";
        gs.log.forEach((t) => log.appendChild(el("li", "", t)));
        const done = solvedNow(day);
        tbtn.disabled = done || gs.log.length >= TESTS;
        bbtn.disabled = done;
        info.textContent = done ? "Culprit found. The elf who wrote it has to bring cookies." : `Test runs left: ${TESTS - gs.log.length}`;
      };
      const test = () => {
        const n = Number(tin.value);
        if (!Number.isInteger(n) || n < 1 || n > MAXN) { info.textContent = `Enter a commit number from 1 to ${MAXN}.`; return; }
        if (solvedNow(day) || gs.log.length >= TESTS) return;
        tin.value = "";
        gs.log.push(`commit ${n}  →  ${n >= firstBad() ? "❌ build fails" : "✅ build passes"}`);
        save(); draw();
      };
      const blame = () => {
        if (solvedNow(day)) return;
        const n = Number(bin.value);
        if (!Number.isInteger(n) || n < 1 || n > MAXN) { info.textContent = `Enter a commit number from 1 to ${MAXN}.`; return; }
        if (n === firstBad()) { save(); markSolved(day); draw(); return; }
        const was = firstBad();
        gs.round++; gs.log = []; bin.value = ""; save(); draw();
        info.textContent = `Wrong, it was commit ${was}. Meanwhile someone pushed 1000 new commits and broke the build again. Test runs left: ${TESTS}`;
      };
      tbtn.addEventListener("click", test);
      bbtn.addEventListener("click", blame);
      tin.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); test(); } });
      draw();
    },
  };

  // ---------- routing ----------
  function route() {
    updateStars();
    const m = location.hash.match(/^#day-(\d+)$/);
    if (m) {
      showPuzzle(Number(m[1]));
    } else {
      current = null;
      $("puzzle").hidden = true;
      $("calendar").hidden = false;
      renderCalendar();
    }
  }
  window.addEventListener("hashchange", route);
  route();

  // ---------- snow ----------
  const snow = document.querySelector(".snow");
  for (let i = 0; i < 40; i++) {
    const f = document.createElement("i");
    f.style.left = Math.random() * 100 + "vw";
    f.style.animationDuration = 8 + Math.random() * 12 + "s";
    f.style.animationDelay = -Math.random() * 20 + "s";
    f.style.opacity = 0.3 + Math.random() * 0.6;
    f.style.fontSize = 8 + Math.random() * 10 + "px";
    f.textContent = "❄";
    snow.appendChild(f);
  }
})();

// ---------- star trail behind the mouse cursor ----------
(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!window.matchMedia("(pointer: fine)").matches) return; // skip touch devices
  let last = 0;
  window.addEventListener("pointermove", (e) => {
    const now = performance.now();
    if (now - last < 35) return;
    last = now;
    const s = document.createElement("span");
    s.className = "trail";
    s.textContent = Math.random() < 0.3 ? "✦" : "★";
    s.style.left = e.clientX + "px";
    s.style.top = e.clientY + "px";
    s.style.setProperty("--dx", (Math.random() - 0.5) * 30 + "px");
    s.style.setProperty("--rot", (Math.random() - 0.5) * 180 + "deg");
    s.style.fontSize = 8 + Math.random() * 8 + "px";
    document.body.appendChild(s);
    s.addEventListener("animationend", () => s.remove());
  }, { passive: true });
})();
