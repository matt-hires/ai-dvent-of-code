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
    return `AI-dvent of Code, Day ${day} (${p.title}) ★` +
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
    if (!window.confirm("Really forget all opened doors and stars?")) return;
    state.opened = [];
    state.solved = [];
    state.openedAt = {};
    state.solvedAt = {};
    state.caught = {};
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

  const GAMES = {
    // ----- Day 18: Mastermind with ornaments -----
    mastermind(mount, day) {
      const COLORS = ["🔴", "🟢", "🔵", "🟡", "🟣", "⚪"];
      const MAX = 10;
      const gs = gameState(day);
      gs.tries = gs.tries || [];
      const secret = () => {
        const r = rngFor(day, gs.round);
        return [0, 1, 2, 3].map(() => Math.floor(r() * COLORS.length));
      };
      const score = (code, guess) => {
        let black = 0;
        const cc = Array(COLORS.length).fill(0), gc = Array(COLORS.length).fill(0);
        for (let i = 0; i < 4; i++) {
          if (code[i] === guess[i]) black++;
          else { cc[code[i]]++; gc[guess[i]]++; }
        }
        const white = cc.reduce((s, n, i) => s + Math.min(n, gc[i]), 0);
        return { black, white };
      };
      let pick = [0, 0, 0, 0];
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
        if (black === 4) {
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
      const N = 5;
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
          for (let i = 0; i < 14; i++) press(b, Math.floor(r() * N), Math.floor(r() * N));
        }
        return b;
      };
      if (!gs.board) { gs.board = initial(); gs.moves = 0; }
      mount.innerHTML = "";
      const grid = el("div", "lo-grid");
      const info = el("p", "mm-info");
      const reset = el("button", "secondary", "Reset");
      reset.type = "button";
      const cells = [];
      for (let i = 0; i < N * N; i++) {
        const b = el("button", "lo-cell");
        b.type = "button";
        b.setAttribute("aria-label", `Bulb row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}`);
        b.addEventListener("click", () => {
          if (solvedNow(day)) return;
          press(gs.board, Math.floor(i / N), i % N);
          gs.moves++;
          if (gs.board.every((x) => !x)) markSolved(day);
          save(); draw();
        });
        cells.push(b); grid.appendChild(b);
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
        info.textContent = solvedNow(day) ? `All dark. Solved in ${gs.moves} presses.` : `Lit bulbs: ${lit} · Presses: ${gs.moves}`;
      };
      draw();
    },

    // ----- Day 22: black box encoder -----
    blackbox(mount, day) {
      const RUNS = 5, GUESSES = 3;
      const gs = gameState(day);
      gs.runs = gs.runs || [];
      gs.guesses = gs.guesses || 0;
      const machine = () => {
        const r = rngFor(day, gs.round);
        const mults = [1, 3, 7, 9];
        const perms = [[3, 2, 1, 0], [1, 0, 3, 2], [2, 3, 0, 1], [1, 2, 3, 0], [3, 0, 1, 2]];
        const a = mults[1 + Math.floor(r() * 3)];
        const b = 1 + Math.floor(r() * 9);
        const perm = perms[Math.floor(r() * perms.length)];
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
