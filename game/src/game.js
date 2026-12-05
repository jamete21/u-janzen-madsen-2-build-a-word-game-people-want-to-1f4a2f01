// MASHUP! — game logic and rendering.
// Plain DOM game, no network, no libraries. Written from scratch for this entry.
//
// Flow: title screen -> 8 rounds of "blend two words into one" -> end screen.
// Deterministic states for screenshots: ?shot=start | ?shot=play | ?shot=end,
// plus &seed=N for a seeded round order (mulberry32, written below).
(function () {
  "use strict";

  var ROUNDS_PER_GAME = 8;
  var ROUND_SECONDS = 30;
  var HINT_COST = 25;
  var MAX_HEARTS = 3;

  // ---------- tiny helpers ----------
  function $(id) { return document.getElementById(id); }

  function params() {
    var out = {};
    var q = window.location.search.replace(/^\?/, "");
    if (!q) return out;
    q.split("&").forEach(function (pair) {
      var kv = pair.split("=");
      out[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || "");
    });
    return out;
  }

  // Seeded PRNG (mulberry32), written here so a seed replays the same order.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffledOrder(count, seed) {
    var order = [];
    var i, j, tmp;
    for (i = 0; i < count; i++) order.push(i);
    var rand = mulberry32(seed);
    for (i = count - 1; i > 0; i--) {
      j = Math.floor(rand() * (i + 1));
      tmp = order[i]; order[i] = order[j]; order[j] = tmp;
    }
    return order;
  }

  // ---------- state ----------
  var query = params();
  var seed = parseInt(query.seed || "", 10);
  if (isNaN(seed)) seed = (Date.now() % 100000) | 0;
  var shotMode = query.shot || "";

  var game = {
    order: shuffledOrder(MASHUP_WORDS.length, seed).slice(0, ROUNDS_PER_GAME),
    round: 0,            // 0-based index into order
    score: 0,
    hearts: MAX_HEARTS,
    streak: 0,
    bestStreak: 0,
    won: 0,
    found: [],           // answers solved, in order
    letters: [],         // current typed letters ("" for empty slot)
    revealed: {},        // slot index -> true when a HINT placed it
    phase: "idle",       // "typing" | "feedback"
    timeLeft: ROUND_SECONDS,
    timerId: null,
    advanceId: null
  };

  function currentWord() { return MASHUP_WORDS[game.order[game.round]]; }

  // ---------- screen switching ----------
  function showScreen(name) {
    ["start", "play", "end"].forEach(function (s) {
      $("screen-" + s).classList.toggle("hidden", s !== name);
    });
  }

  // ---------- on-screen keyboard ----------
  var KEY_ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
  function buildKeyboard() {
    var kb = $("keyboard");
    kb.innerHTML = "";
    KEY_ROWS.forEach(function (row, ri) {
      var div = document.createElement("div");
      div.className = "kb-row";
      row.split("").forEach(function (ch) {
        div.appendChild(makeKey(ch, ch));
      });
      if (ri === KEY_ROWS.length - 1) {
        div.appendChild(makeKey("⌫", "BACKSPACE", true));
      }
      kb.appendChild(div);
    });
  }
  function makeKey(label, value, wide) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "key" + (wide ? " wide" : "");
    b.textContent = label;
    b.dataset.key = value;
    b.addEventListener("click", function () { onKey(value); });
    return b;
  }

  // ---------- round setup ----------
  function startGame() {
    game.round = 0;
    game.score = 0;
    game.hearts = MAX_HEARTS;
    game.streak = 0;
    game.bestStreak = 0;
    game.won = 0;
    game.found = [];
    showScreen("play");
    startRound();
  }

  function startRound() {
    var word = currentWord();
    game.letters = [];
    game.revealed = {};
    for (var i = 0; i < word.w.length; i++) game.letters.push("");
    game.phase = "typing";
    game.timeLeft = ROUND_SECONDS;
    $("source-a").textContent = word.a;
    $("hint-a").textContent = word.ah;
    $("source-b").textContent = word.b;
    $("hint-b").textContent = word.bh;
    $("round-label").textContent = (game.round + 1) + " / " + ROUNDS_PER_GAME;
    setFeedback("", "");
    $("btn-next").classList.add("hidden");
    $("btn-check").disabled = false;
    $("btn-hint").disabled = false;
    renderHud();
    renderSlots();
    startTimer();
  }

  function renderHud() {
    $("score").textContent = game.score;
    $("hearts").textContent = "♥".repeat(game.hearts) + "♡".repeat(MAX_HEARTS - game.hearts);
    $("streak").textContent = "🔥 " + game.streak;
    $("round-label").textContent = (game.round + 1) + " / " + ROUNDS_PER_GAME;
  }

  function renderSlots() {
    var box = $("answer-slots");
    box.innerHTML = "";
    var word = currentWord();
    var nextEmpty = -1;
    for (var i = 0; i < word.w.length; i++) {
      if (game.letters[i] === "" && nextEmpty < 0) nextEmpty = i;
    }
    for (var j = 0; j < word.w.length; j++) {
      var s = document.createElement("div");
      s.className = "slot";
      if (game.letters[j] !== "") s.classList.add("filled");
      if (game.revealed[j]) s.classList.add("revealed");
      if (j === nextEmpty && game.phase === "typing") s.classList.add("next");
      s.textContent = game.letters[j];
      box.appendChild(s);
    }
  }

  function setFeedback(text, kind) {
    var el = $("feedback");
    el.textContent = text || " ";
    el.className = "feedback" + (kind ? " " + kind : "");
  }

  // ---------- timer ----------
  function startTimer() {
    stopTimer();
    if (shotMode) { setTimerBar(game.timeLeft); return; } // frozen for screenshots
    game.timerId = window.setInterval(function () {
      game.timeLeft = Math.max(0, game.timeLeft - 0.1);
      setTimerBar(game.timeLeft);
      if (game.timeLeft <= 0) {
        stopTimer();
        timeUp();
      }
    }, 100);
  }
  function stopTimer() {
    if (game.timerId !== null) { window.clearInterval(game.timerId); game.timerId = null; }
  }
  function setTimerBar(seconds) {
    var pct = Math.max(0, Math.min(100, (seconds / ROUND_SECONDS) * 100));
    var fill = $("timer-fill");
    fill.style.width = pct + "%";
    fill.classList.toggle("low", seconds <= 10);
    $("timer-seconds").textContent = Math.ceil(seconds);
  }

  // ---------- input ----------
  function onKey(value) {
    if (game.phase !== "typing") return;
    if (value === "BACKSPACE") {
      for (var i = game.letters.length - 1; i >= 0; i--) {
        if (!game.revealed[i] && game.letters[i] !== "") { game.letters[i] = ""; break; }
      }
      renderSlots();
      return;
    }
    if (value === "ENTER") { submitAnswer(); return; }
    if (/^[A-Z]$/.test(value)) {
      for (var j = 0; j < game.letters.length; j++) {
        if (game.letters[j] === "") { game.letters[j] = value; break; }
      }
      renderSlots();
    }
  }

  document.addEventListener("keydown", function (e) {
    if ($("screen-play").classList.contains("hidden")) return;
    if (e.key === "Enter") {
      if (game.phase === "feedback") { advance(); return; }
      onKey("ENTER");
    } else if (e.key === "Backspace") {
      onKey("BACKSPACE");
      e.preventDefault();
    } else if (/^[a-zA-Z]$/.test(e.key)) {
      onKey(e.key.toUpperCase());
    }
  });

  // ---------- hint ----------
  function useHint() {
    if (game.phase !== "typing") return;
    var word = currentWord();
    for (var i = 0; i < word.w.length; i++) {
      if (game.letters[i] === "") {
        game.letters[i] = word.w[i];
        game.revealed[i] = true;
        game.score = Math.max(0, game.score - HINT_COST);
        renderHud();
        renderSlots();
        setFeedback("Hint: letter " + (i + 1) + " is " + word.w[i] + " (−25 pts)", "");
        return;
      }
    }
    setFeedback("Nothing left to reveal — the word is complete!", "");
  }

  // ---------- submit / feedback ----------
  function submitAnswer() {
    if (game.phase !== "typing") return;
    var word = currentWord();
    var guess = game.letters.join("");
    // Note: check the letters array, not the joined string — "".indexOf("")
    // is 0, so a string test would wrongly call every guess incomplete.
    if (game.letters.indexOf("") >= 0) {
      setFeedback("Type the full word first — " + word.w.length + " letters.", "bad");
      $("answer-slots").classList.add("wrong");
      window.setTimeout(function () { $("answer-slots").classList.remove("wrong"); }, 400);
      return;
    }
    stopTimer();
    game.phase = "feedback";
    $("btn-check").disabled = true;
    $("btn-hint").disabled = true;
    var slots = $("answer-slots");
    // Clear any old flash, force a reflow so the animation restarts, then flash.
    slots.classList.remove("correct", "wrong");
    void slots.offsetWidth;
    if (guess === word.w) {
      var earned = 100 + Math.round(game.timeLeft) * 5 + game.streak * 25;
      game.score += earned;
      game.streak += 1;
      game.bestStreak = Math.max(game.bestStreak, game.streak);
      game.won += 1;
      game.found.push(word.w);
      renderHud();
      slots.classList.add("correct");
      setFeedback("✓ " + word.w + "! +" + earned + " pts" +
        (game.streak > 1 ? " — streak ×" + game.streak + "!" : ""), "good");
    } else {
      game.hearts -= 1;
      game.streak = 0;
      renderHud();
      slots.classList.add("wrong");
      setFeedback("✗ Not quite — the blend was " + word.w + ". −1 ♥", "bad");
    }
    $("btn-next").classList.remove("hidden");
    game.advanceId = window.setTimeout(advance, 2600);
  }

  function timeUp() {
    if (game.phase !== "typing") return;
    var word = currentWord();
    game.phase = "feedback";
    game.hearts -= 1;
    game.streak = 0;
    renderHud();
    $("btn-check").disabled = true;
    $("btn-hint").disabled = true;
    for (var i = 0; i < word.w.length; i++) game.letters[i] = word.w[i];
    renderSlots();
    $("answer-slots").classList.add("wrong");
    setFeedback("⏰ Time up! The blend was " + word.w + ". −1 ♥", "bad");
    $("btn-next").classList.remove("hidden");
    game.advanceId = window.setTimeout(advance, 2600);
  }

  function advance() {
    if (game.advanceId !== null) { window.clearTimeout(game.advanceId); game.advanceId = null; }
    $("answer-slots").classList.remove("correct", "wrong");
    if (game.hearts <= 0 || game.round + 1 >= ROUNDS_PER_GAME) { endGame(); return; }
    game.round += 1;
    startRound();
  }

  // ---------- end screen ----------
  function endGame() {
    stopTimer();
    game.phase = "idle";
    $("end-title").textContent = game.hearts <= 0 ? "OUT OF HEARTS!" : "GAME OVER";
    $("final-score").textContent = game.score;
    $("final-streak").textContent = game.bestStreak;
    $("final-won").textContent = game.won + " / " + ROUNDS_PER_GAME;
    var list = $("found-list");
    list.innerHTML = "";
    game.found.forEach(function (w) {
      var li = document.createElement("li");
      li.textContent = w;
      list.appendChild(li);
    });
    $("found-none").classList.toggle("hidden", game.found.length > 0);
    showScreen("end");
  }

  // ---------- screenshot states ----------
  function applyShotMode() {
    if (shotMode === "start") {
      showScreen("start");
      return;
    }
    if (shotMode === "play") {
      // Mid-game: round 3 in progress, score above 0, a few letters typed.
      game.round = 2;
      game.score = 420;
      game.streak = 2;
      game.bestStreak = 2;
      game.won = 2;
      game.hearts = 3;
      game.found = [MASHUP_WORDS[game.order[0]].w, MASHUP_WORDS[game.order[1]].w];
      game.timeLeft = 18;
      showScreen("play");
      var word = currentWord();
      game.letters = [];
      for (var i = 0; i < word.w.length; i++) game.letters.push("");
      var typed = Math.min(3, word.w.length);
      for (var j = 0; j < typed; j++) game.letters[j] = word.w[j];
      game.phase = "typing";
      $("source-a").textContent = word.a;
      $("hint-a").textContent = word.ah;
      $("source-b").textContent = word.b;
      $("hint-b").textContent = word.bh;
      renderHud();
      renderSlots();
      setTimerBar(game.timeLeft);
      setFeedback("3 letters in — keep blending!", "");
      $("btn-next").classList.add("hidden");
      return;
    }
    if (shotMode === "end") {
      // A finished game: score, best streak, rounds won, blends found.
      game.score = 1240;
      game.bestStreak = 4;
      game.won = 6;
      game.hearts = 1;
      game.found = [];
      for (var k = 0; k < 6; k++) game.found.push(MASHUP_WORDS[game.order[k]].w);
      endGame();
      return;
    }
    showScreen("start");
  }

  // ---------- wire up ----------
  buildKeyboard();
  $("btn-start").addEventListener("click", startGame);
  $("btn-check").addEventListener("click", submitAnswer);
  $("btn-hint").addEventListener("click", useHint);
  $("btn-next").addEventListener("click", advance);
  $("btn-again").addEventListener("click", function () {
    window.location.href = window.location.pathname;
  });

  applyShotMode();
})();
