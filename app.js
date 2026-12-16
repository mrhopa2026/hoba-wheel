/* لعبة «إيه جايزتك من مستر هوبا؟» — منطق اللعبة */
(function () {
  "use strict";

  var STORE_KEY = "hoba-wheel-cfg-v1";
  var DEFAULTS = {
    prizes: (window.PRIZES || []).slice(),
    sections: window.SECTIONS || []
  };

  /* ---------- state ---------- */
  var cfg = loadCfg();
  var state = {
    queue: [],
    pos: 0,
    qIdx: 0,
    score: 0,
    rotation: 0,
    spinning: false,
    landed: false,
    winner: -1,
    lastPrize: -1
  };

  /* ---------- elements ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var el = {
    body: document.body,
    chips: $("sectionChips"),
    btnPlayAll: $("btnPlayAll"),
    viewStart: $("view-start"),
    viewQuiz: $("view-quiz"),
    viewWheel: $("view-wheel"),
    viewDone: $("view-done"),
    qSection: $("qSection"),
    qCounter: $("qCounter"),
    qDots: $("qDots"),
    qText: $("qText"),
    qOptions: $("qOptions"),
    qFeedback: $("qFeedback"),
    qWhy: $("qWhy"),
    scoreMini: $("scoreMini"),
    btnQuit: $("btnQuit"),
    teaserWheel: $("teaserWheel"),
    wheel: $("wheel"),
    wheelShell: $("wheelShell"),
    btnSpin: $("btnSpin"),
    wheelTitle: document.querySelector(".wheel-title"),
    wheelSub: $("wheelSub"),
    prizeBanner: $("prizeBanner"),
    prizeName: $("prizeName"),
    btnNext: $("btnNext"),
    doneTitle: $("doneTitle"),
    doneSub: $("doneSub"),
    btnNextSection: $("btnNextSection"),
    btnBackStart: $("btnBackStart"),
    modal: $("settingsModal"),
    prizesText: $("prizesText"),
    questionsText: $("questionsText"),
    qSaveMsg: $("qSaveMsg")
  };

  /* ---------- config ---------- */
  function loadCfg() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return clone(DEFAULTS);
      var parsed = JSON.parse(raw);
      var out = clone(DEFAULTS);
      if (parsed && Array.isArray(parsed.prizes) && parsed.prizes.length >= 2) out.prizes = parsed.prizes;
      if (parsed && validSections(parsed.sections)) out.sections = parsed.sections;
      return out;
    } catch (e) {
      return clone(DEFAULTS);
    }
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function persist() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(cfg)); } catch (e) {}
  }
  function validSections(s) {
    if (!Array.isArray(s) || !s.length) return false;
    return s.every(function (sec) {
      if (!sec || typeof sec.title !== "string" || !Array.isArray(sec.questions) || !sec.questions.length) return false;
      return sec.questions.every(function (q) {
        return q && typeof q.q === "string" && Array.isArray(q.options) && q.options.length >= 2 &&
          typeof q.correct === "number" && q.correct >= 0 && q.correct < q.options.length;
      });
    });
  }

  /* ---------- wheel drawing ---------- */
  var SLICE_COLORS = [
    { bg: "#6E1626", fg: "#FBEFD6" },
    { bg: "#F2D9A2", fg: "#4A0C14" },
    { bg: "#8E2436", fg: "#FBEFD6" },
    { bg: "#E2B457", fg: "#3A1608" }
  ];

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function prizeFull(p) { return String(p).split("|")[0].trim(); }
  function prizeShort(p) {
    var parts = String(p).split("|");
    if (parts.length > 1 && parts[1].trim()) return parts[1].trim();
    var words = prizeFull(p).split(/\s+/);
    return words.slice(0, 2).join(" ");
  }

  function wrapPrize(text) {
    var words = String(text).trim().split(/\s+/);
    var lines = [];
    var cur = "";
    words.forEach(function (w) {
      if ((cur + " " + w).trim().length <= 11) {
        cur = (cur ? cur + " " : "") + w;
      } else {
        if (cur) lines.push(cur);
        cur = w;
      }
    });
    if (cur) lines.push(cur);
    if (lines.length > 2) {
      lines = lines.slice(0, 2);
      lines[1] = lines[1].length > 9 ? lines[1].slice(0, 9) + "…" : lines[1];
    }
    return lines;
  }

  function wheelSVG(prizes) {
    var n = prizes.length;
    var seg = 360 / n;
    var parts = ['<svg viewBox="0 0 100 100" role="img" aria-label="عجلة الجوايز">'];
    for (var i = 0; i < n; i++) {
      var a0 = (i * seg - 90) * Math.PI / 180;
      var a1 = ((i + 1) * seg - 90) * Math.PI / 180;
      var x0 = 50 + 50 * Math.cos(a0), y0 = 50 + 50 * Math.sin(a0);
      var x1 = 50 + 50 * Math.cos(a1), y1 = 50 + 50 * Math.sin(a1);
      var large = seg > 180 ? 1 : 0;
      var c = SLICE_COLORS[i % SLICE_COLORS.length];
      parts.push('<path class="slice" data-i="' + i + '" d="M50 50 L' + x0.toFixed(3) + ' ' + y0.toFixed(3) +
        ' A50 50 0 ' + large + ' 1 ' + x1.toFixed(3) + ' ' + y1.toFixed(3) + ' Z" fill="' + c.bg +
        '" stroke="#4A0C14" stroke-width="0.7"/>');

      var mid = i * seg + seg / 2;
      var lines = wrapPrize(prizeShort(prizes[i]));
      var flip = (mid > 90 && mid <= 270) ? 180 : 0;
      var fs = n > 8 ? 3.4 : (n > 6 ? 3.9 : 4.5);
      var startY = lines.length > 1 ? 15.6 : 18.4;
      parts.push('<g transform="rotate(' + mid + ' 50 50)">');
      parts.push('<g transform="rotate(' + flip + ' 50 20)">');
      parts.push('<text x="50" y="' + startY + '" text-anchor="middle" direction="rtl" ' +
        'font-family="CairoX, Cairo, Tahoma, sans-serif" font-weight="800" font-size="' + fs +
        '" fill="' + c.fg + '">');
      lines.forEach(function (ln, k) {
        parts.push('<tspan x="50" dy="' + (k === 0 ? 0 : fs * 1.15) + '">' + esc(ln) + "</tspan>");
      });
      parts.push("</text></g></g>");
    }
    parts.push('<circle cx="50" cy="50" r="49.3" fill="none" stroke="#E2B457" stroke-width="1.4"/>');
    parts.push('<circle cx="50" cy="50" r="46.4" fill="none" stroke="rgba(74,12,20,.35)" stroke-width="0.5"/>');
    parts.push("</svg>");
    return parts.join("");
  }

  function renderTeaser() {
    el.teaserWheel.innerHTML = wheelSVG(cfg.prizes);
  }
  function renderWheel() {
    el.wheel.innerHTML = wheelSVG(cfg.prizes);
    el.wheel.style.transition = "none";
    el.wheel.style.transform = "rotate(" + state.rotation + "deg)";
  }

  /* ---------- views ---------- */
  function show(view) {
    [el.viewStart, el.viewQuiz, el.viewWheel, el.viewDone].forEach(function (v) { v.hidden = true; });
    view.hidden = false;
    el.body.classList.toggle("playing", view === el.viewQuiz || view === el.viewWheel);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------- start screen ---------- */
  function renderChips() {
    el.chips.innerHTML = "";
    cfg.sections.forEach(function (sec, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      var strong = document.createElement("strong");
      strong.textContent = sec.title;
      var small = document.createElement("small");
      small.textContent = toArabic(sec.questions.length) + " أسئلة";
      b.appendChild(strong);
      b.appendChild(small);
      b.addEventListener("click", function () { start([i]); });
      el.chips.appendChild(b);
    });
  }

  function start(queue) {
    state.queue = queue;
    state.pos = 0;
    state.qIdx = 0;
    showQuiz();
  }

  /* ---------- quiz ---------- */
  function currentSection() { return cfg.sections[state.queue[state.pos]]; }

  function showQuiz() {
    var sec = currentSection();
    var q = sec.questions[state.qIdx];
    if (!q._order) q._order = shuffle(q.options.map(function (_, i) { return i; }));

    el.qSection.textContent = sec.title;
    el.qCounter.textContent = "سؤال " + toArabic(state.qIdx + 1) + " من " + toArabic(sec.questions.length);
    el.qDots.innerHTML = "";
    sec.questions.forEach(function (_, i) {
      var d = document.createElement("span");
      d.className = "dot" + (i < state.qIdx ? " ok" : (i === state.qIdx ? " on" : ""));
      el.qDots.appendChild(d);
    });
    el.qText.textContent = q.q;
    el.qOptions.innerHTML = "";
    el.qFeedback.hidden = true;
    el.qWhy.textContent = "";
    el.scoreMini.textContent = toArabic(state.score);

    q._order.forEach(function (origIdx, shown) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "opt";
      var num = document.createElement("span");
      num.className = "num";
      num.textContent = toArabic(shown + 1);
      var txt = document.createElement("span");
      txt.textContent = q.options[origIdx];
      btn.appendChild(num);
      btn.appendChild(txt);
      btn.addEventListener("click", function () { answer(btn, origIdx, q); });
      el.qOptions.appendChild(btn);
    });

    show(el.viewQuiz);
  }

  function answer(btn, origIdx, q) {
    if (q._done) return;
    if (origIdx === q.correct) {
      q._done = true;
      btn.classList.add("is-right");
      Array.prototype.forEach.call(el.qOptions.children, function (b) { b.disabled = true; });
      el.qWhy.textContent = q.why || "";
      el.qFeedback.hidden = false;
      state.score++;
      el.scoreMini.textContent = toArabic(state.score);
      setTimeout(openWheel, 850);
    } else {
      btn.classList.add("is-wrong");
      btn.disabled = true;
      setTimeout(function () { btn.classList.remove("is-wrong"); }, 900);
    }
  }

  /* ---------- wheel ---------- */
  function openWheel() {
    state.landed = false;
    state.winner = -1;
    el.prizeBanner.hidden = true;
    el.btnNext.hidden = true;
    el.btnSpin.disabled = false;
    el.wheelTitle.textContent = "يلا لف العجلة";
    el.wheelSub.textContent = "واستلم جايزتك من مستر هوبا";
    renderWheel();
    show(el.viewWheel);
    setTimeout(spin, 550);
  }

  function pickPrize() {
    var n = cfg.prizes.length;
    if (n === 1) return 0;
    var idx = Math.floor(Math.random() * n);
    if (idx === state.lastPrize) idx = (idx + 1 + Math.floor(Math.random() * (n - 1))) % n;
    return idx;
  }

  function spin() {
    if (state.spinning) return;
    state.spinning = true;
    state.landed = false;
    el.btnSpin.disabled = true;
    el.prizeBanner.hidden = true;
    el.btnNext.hidden = true;
    el.wheelTitle.textContent = "العجلة بتلف";

    var winner = pickPrize();
    state.winner = winner;
    var n = cfg.prizes.length;
    var seg = 360 / n;
    var center = (winner + 0.5) * seg;
    var targetMod = (360 - (center % 360)) % 360;
    var cur = state.rotation;
    var base = Math.ceil(cur / 360) * 360 + 360 * 5;
    var rot = base + targetMod;
    while (rot <= cur + 360 * 3) rot += 360;
    state.rotation = rot;

    el.wheel.style.transition = "transform 4.6s cubic-bezier(.12,.68,.03,1)";
    // force reflow so the transition applies even right after a reset
    void el.wheel.offsetWidth;
    el.wheel.style.transform = "rotate(" + rot + "deg)";

    var done = function () {
      el.wheel.removeEventListener("transitionend", done);
      land(winner);
    };
    el.wheel.addEventListener("transitionend", done);
    setTimeout(function () { if (state.spinning && !state.landed) land(winner); }, 5200);
  }

  function land(winner) {
    if (state.landed) return;
    state.landed = true;
    state.spinning = false;
    state.lastPrize = winner;
    el.wheelTitle.textContent = "مبروك!";
    el.wheelSub.textContent = "خد جايزتك من مستر هوبا";
    el.prizeName.textContent = prizeFull(cfg.prizes[winner]);
    el.prizeBanner.hidden = false;
    el.btnNext.hidden = false;
    var slice = el.wheel.querySelector('.slice[data-i="' + winner + '"]');
    if (slice) {
      slice.setAttribute("stroke", "#FFF3D0");
      slice.setAttribute("stroke-width", "1.8");
    }
    el.btnNext.focus({ preventScroll: true });
  }

  /* ---------- flow ---------- */
  function nextQuestion() {
    var sec = currentSection();
    state.qIdx++;
    if (state.qIdx < sec.questions.length) {
      showQuiz();
    } else {
      finishSection();
    }
  }

  function finishSection() {
    var sec = currentSection();
    el.doneTitle.textContent = "خلصت جزئية «" + sec.title + "»";
    el.doneSub.textContent = "إجابات صح: " + toArabic(sec.questions.length) + " — ومعاك " +
      toArabic(state.score) + " جايزة لحد دلوقتي.";
    el.btnNextSection.hidden = state.pos + 1 >= state.queue.length;
    show(el.viewDone);
  }

  function backToStart() {
    state.queue = [];
    state.pos = 0;
    state.qIdx = 0;
    state.score = 0;
    show(el.viewStart);
  }

  /* ---------- helpers ---------- */
  function toArabic(n) {
    return String(n).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[+d]; });
  }
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  /* ---------- settings ---------- */
  function openSettings(tab) {
    el.prizesText.value = cfg.prizes.join("\n");
    el.questionsText.value = JSON.stringify(cfg.sections.map(function (s) {
      return {
        id: s.id, title: s.title, card: s.card,
        questions: s.questions.map(function (q) {
          return { q: q.q, options: q.options, correct: q.correct, why: q.why || "" };
        })
      };
    }), null, 2);
    el.qSaveMsg.hidden = true;
    el.modal.hidden = false;
    switchTab(tab || "prizes");
  }
  function closeSettings() { el.modal.hidden = true; }
  function switchTab(name) {
    ["prizes", "questions", "help"].forEach(function (t) {
      $("tab-" + t).hidden = t !== name;
    });
    Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (b) {
      b.classList.toggle("is-on", b.getAttribute("data-tab") === name);
    });
  }

  function savePrizes() {
    var lines = el.prizesText.value.split("\n").map(function (s) { return s.trim(); })
      .filter(function (s) { return s.length; });
    if (lines.length < 2) { alert("لازم جايزتين على الأقل."); return; }
    if (lines.length > 12) { alert("الحد الأقصى ١٢ جايزة."); return; }
    cfg.prizes = lines;
    persist();
    renderTeaser();
    renderWheel();
    closeSettings();
  }

  function saveQuestions() {
    var data;
    try { data = JSON.parse(el.questionsText.value); } catch (e) {
      el.qSaveMsg.hidden = false;
      el.qSaveMsg.textContent = "فيه غلط في الصيغة: " + e.message;
      return;
    }
    if (!validSections(data)) {
      el.qSaveMsg.hidden = false;
      el.qSaveMsg.textContent = "الصيغة مش مظبوطة: كل جزئية لازم يكون فيها عنوان وأسئلة، وكل سؤال لازم يكون فيه نص واختيارين على الأقل ورقم إجابة صح.";
      return;
    }
    cfg.sections = data.map(function (s) {
      return {
        id: s.id || "sec", title: s.title, card: s.card || "",
        questions: s.questions.map(function (q) {
          return { q: q.q, options: q.options, correct: q.correct, why: q.why || "" };
        })
      };
    });
    persist();
    renderChips();
    el.qSaveMsg.hidden = false;
    el.qSaveMsg.textContent = "اتحفظت. ابدأ جزئية عشان تشوف التعديل.";
  }

  /* ---------- wiring ---------- */
  el.btnPlayAll.addEventListener("click", function () {
    start(cfg.sections.map(function (_, i) { return i; }));
  });
  el.btnQuit.addEventListener("click", backToStart);
  el.btnSpin.addEventListener("click", spin);
  el.btnNext.addEventListener("click", nextQuestion);
  el.btnNextSection.addEventListener("click", function () {
    state.pos++;
    state.qIdx = 0;
    showQuiz();
  });
  el.btnBackStart.addEventListener("click", backToStart);
  $("btnSettings").addEventListener("click", function () { openSettings(); });
  $("btnCloseSettings").addEventListener("click", closeSettings);
  $("btnSavePrizes").addEventListener("click", savePrizes);
  $("btnResetPrizes").addEventListener("click", function () {
    cfg.prizes = clone(DEFAULTS.prizes);
    persist();
    el.prizesText.value = cfg.prizes.join("\n");
    renderTeaser(); renderWheel();
  });
  $("btnSaveQuestions").addEventListener("click", saveQuestions);
  $("btnResetQuestions").addEventListener("click", function () {
    cfg.sections = clone(DEFAULTS.sections);
    persist();
    el.questionsText.value = JSON.stringify(cfg.sections, null, 2);
    renderChips();
  });
  Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (b) {
    b.addEventListener("click", function () { switchTab(b.getAttribute("data-tab")); });
  });
  el.modal.addEventListener("click", function (e) { if (e.target === el.modal) closeSettings(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !el.modal.hidden) closeSettings();
  });

  /* ---------- boot ---------- */
  renderChips();
  renderTeaser();
  renderWheel();
  if (location.hash === "#settings") openSettings();
})();
