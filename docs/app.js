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
    return `Matt-vent of Code, Day ${day} (${p.title}) ★` +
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
      if (!state.solved.includes(current.day)) {
        state.solved.push(current.day);
        state.solvedAt[current.day] = Date.now();
        save();
        updateStars();
        renderCalendar();
      }
      setSolvedUi(true);
      celebrate();
    } else {
      fb.className = "feedback bad";
      fb.textContent = `"${$("answer").value.trim()}" is not right. Try again!`;
    }
  });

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
    $("answer-form").appendChild(box);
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
    if (!current || !e.clipboardData) return;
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
