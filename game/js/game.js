/* Игра «Словесный конструктор по современному искусству».
   Этап 1 - найти и исправить (клик, клавиши с цифрами, полёт кружка в пропуск, двойной щелчок).
   Этап 2 - собрать фразу из слов и картинок (наведение, клик, перетаскивание, полёт по кривой).
   Этап 3 - грамматика: блоки-слова падают в контейнеры по частям речи (перетаскивание, падение)
            или альтернативная игра «Змейка» (стрелки, WASD, свайп). */

const playerName = store.get(KEYS.player, "");
if (!playerName) location.replace("index.html");


const $ = (id) => document.getElementById(id);
const stage = $("stage");
const user = getUser(playerName);
let G = null; /* текущая попытка */
let paused = true;
let lastTs = 0;

function wait(ms) {
  return new Promise((res) => setTimeout(res, ms));
}
function stageTitle(n, mode) {
  return "Этап " + n + ". " + LEVELS[n].title + (n === 3 ? ": " + MODES3[mode || mode3].toLowerCase() : "");
}

/* ---------- Сохранение места в игре (переживает обновление страницы) ---------- */
function saveSession(data) {
  store.set(KEYS.session, Object.assign({ player: playerName }, data));
}
function snapshot() {
  return {
    n: G.n,
    diff: G.diff,
    mode: G.mode,
    score: G.score,
    timeLeft: Math.max(0, G.timeLeft),
    idx: G.idx,
    done: G.done,
    elapsed: Math.round((Date.now() - G.started) / 1000),
    plan: G.ctrl.plan || null,
  };
}
function saveGame() {
  if (G && !G.ended) saveSession({ screen: "game", game: snapshot() });
}
window.addEventListener("pagehide", saveGame);

/* ---------- Экраны ---------- */
function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $(id).classList.add("active");
}

function renderMenu() {
  saveSession({ screen: "levels" });
  $("display-name").textContent = playerName;
  $("levels-info").textContent = "Всего баллов: " + totalScore(user) + ". Можно начать с любого этапа и в любой момент перейти к другому.";
  const list = $("levels-list");
  list.innerHTML = "";
  [1, 2, 3].forEach((n) => {
    const btn = el("button", "level-btn");
    btn.type = "button";
    btn.appendChild(el("span", "", n + ". " + LEVELS[n].title));
    btn.appendChild(el("span", "", "лучший: " + user.best[n]));
    btn.addEventListener("click", () => openIntro(n));
    list.appendChild(btn);
  });
  renderDiff();
  showScreen("screen-levels");
}

/* Выбор уровня сложности */
function renderDiff() {
  const box = $("diff-buttons");
  box.innerHTML = "";
  Object.keys(DIFFS).forEach((key) => {
    const b = el("button", key === diffKey ? "diff-btn selected" : "diff-btn ghost", DIFFS[key].name);
    b.type = "button";
    b.addEventListener("click", () => {
      diffKey = key;
      store.set("ma_diff", key);
      renderDiff();
    });
    box.appendChild(b);
  });
  $("diff-info").textContent = DIFFS[diffKey].info;
  $("menu-badge").innerHTML = "";
  $("menu-badge").appendChild(diffBadge(diffKey));
}

/* Окно с кратким описанием перед этапом */
function openIntro(n) {
  saveSession({ screen: "intro", n });
  const def = levelDef(n);
  $("intro-title").textContent = n === 3 ? "Этап 3. " + LEVELS[3].title : stageTitle(n);
  $("intro-text").textContent = n === 3 && mode3 === "snake" ? INTRO["3snake"] : INTRO[n];
  const list = $("intro-list");
  list.innerHTML = "";
  const first = el("li", "", "Сложность: ");
  first.appendChild(diffBadge(diffKey));
  list.appendChild(first);
  [
    "Время на этап: " + def.time + " с",
    "Вопросов: " + def.rounds + ", чтобы пройти этап, нужно решить " + Math.ceil(def.rounds * PASS_PART),
    "Верное действие: +" + def.ok + ", ошибка: -" + def.bad,
  ].forEach((t) => list.appendChild(el("li", "", t)));

  /* на третьем этапе можно выбрать вариант игры */
  const modes = $("intro-modes");
  modes.innerHTML = "";
  modes.hidden = n !== 3;
  if (n === 3) {
    modes.appendChild(el("p", "diff-title", "Вариант игры"));
    const row = el("div", "diff-buttons");
    Object.keys(MODES3).forEach((key) => {
      const b = el("button", key === mode3 ? "diff-btn selected" : "diff-btn ghost", MODES3[key]);
      b.type = "button";
      b.addEventListener("click", () => {
        mode3 = key;
        store.set(KEYS.mode3, key);
        openIntro(3);
      });
      row.appendChild(b);
    });
    modes.appendChild(row);
  }
  $("intro-start").onclick = () => startLevel(n);
  $("intro-back").onclick = renderMenu;
  showScreen("screen-intro");
}

/* ---------- Помощники ---------- */
function setStatus(text) {
  $("status").textContent = text;
}
function active() {
  return G && !G.ended && !G.busy && !paused;
}
function updateHud() {
  $("hud-level").textContent = G.n;
  $("hud-question").textContent = Math.min(G.idx + 1, G.def.rounds) + " из " + G.def.rounds;
  $("hud-score").textContent = G.score;
  $("hud-time").textContent = Math.ceil(G.timeLeft);
  $("timebar").style.width = (G.timeLeft / G.def.time) * 100 + "%";
  $("timebar").classList.toggle("timebar-warn", G.timeLeft < 15);
}
/* Верхняя строка игры: значок сложности слева, список этапов справа */
function renderTop() {
  const badge = $("hud-badge");
  badge.innerHTML = "";
  badge.appendChild(diffBadge(G.diff));
  const sel = $("hud-jump");
  sel.innerHTML = "";
  [
    ["1", "1. " + LEVELS[1].title],
    ["2", "2. " + LEVELS[2].title],
    ["3:fall", "3. Грамматика: падающие слова"],
    ["3:snake", "3. Грамматика: змейка"],
  ].forEach(([v, t]) => {
    const o = el("option", "", t);
    o.value = v;
    sel.appendChild(o);
  });
  sel.value = G.n === 3 ? "3:" + G.mode : String(G.n);
}
$("hud-jump").addEventListener("change", (e) => {
  const [n, m] = e.target.value.split(":");
  if (m) {
    mode3 = m;
    store.set(KEYS.mode3, m);
  }
  if (G && !G.ended) {
    G.ended = true; /* текущая попытка прерывается без записи в рейтинг */
    G.ctrl.destroy();
  }
  e.target.blur();
  startLevel(Number(n));
});

function popup(text, cls, x, y) {
  const box = el("div", "pop " + cls, text);
  box.style.left = (x === undefined ? stage.clientWidth / 2 : x) + "px";
  box.style.top = (y === undefined ? 80 : y) + "px";
  stage.appendChild(box);
  setTimeout(() => box.remove(), 1000);
}
/* x, y - относительно #stage. Маленькие змейки разбегаются от места верного ответа */
function reward(x, y) {
  G.score += G.def.ok;
  popup("+" + G.def.ok, "good", x, y);
  const r = stage.getBoundingClientRect();
  FX.snakes(r.left + (x === undefined ? stage.clientWidth / 2 : x), r.top + (y === undefined ? 80 : y) + 10);
  updateHud();
}
function penalty(x, y, text) {
  G.score = Math.max(0, G.score - G.def.bad);
  popup("-" + G.def.bad, "bad", x, y);
  if (text) setStatus(text);
  updateHud();
}
function shake(node) {
  node.classList.remove("shake");
  void node.offsetWidth;
  node.classList.add("shake");
}
/* Центр элемента в координатах #stage */
function centerIn(node) {
  const a = node.getBoundingClientRect();
  const s = stage.getBoundingClientRect();
  return { x: a.left - s.left + a.width / 2, y: a.top - s.top + a.height / 2 };
}

/* ---------- Ход уровня ---------- */
/* saved - сохранённое состояние, если страницу обновили посреди этапа */
function startLevel(n, saved) {
  if (saved) {
    if (DIFFS[saved.diff]) diffKey = saved.diff;
    if (MODES3[saved.mode]) mode3 = saved.mode;
  }
  const def = levelDef(n);
  G = { n, def, diff: diffKey, mode: n === 3 ? mode3 : undefined, score: 0, timeLeft: def.time, idx: 0, done: 0, ended: false, busy: false, ctrl: null, started: Date.now() };
  if (saved) {
    G.score = saved.score;
    G.timeLeft = saved.timeLeft;
    G.idx = saved.idx;
    G.done = saved.done;
    G.started = Date.now() - (saved.elapsed || 0) * 1000;
  }
  const maker = n === 3 && mode3 === "snake" ? makeLevel3Snake : MAKERS[n];
  G.ctrl = maker(saved ? saved.plan : null);
  resetBar();
  renderTop();
  showScreen("screen-game");
  paused = false;
  lastTs = performance.now();
  nextQuestion();
  saveGame();
}

function nextQuestion() {
  if (G.idx >= G.def.rounds) {
    finish("done");
    return;
  }
  G.busy = false;
  stage.innerHTML = "";
  setStatus("");
  G.ctrl.start(G.idx);
  updateHud();
}

/* Контроллер сообщает, что вопрос решён */
function questionDone() {
  if (G.busy || G.ended) return;
  G.busy = true;
  G.done++;
  G.idx++;
  updateHud();
  saveGame();
  const mine = G;
  if (G.idx >= G.def.rounds) {
    /* последний вопрос любого этапа: праздничная анимация с полоской времени */
    celebrate().then(() => {
      if (G === mine && !mine.ended) finish("done");
    });
    return;
  }
  setTimeout(() => {
    if (G === mine && !mine.ended) nextQuestion();
  }, 900);
}

function finish(reason) {
  if (!G || G.ended) return;
  G.ended = true;
  G.ctrl.destroy();
  paused = true;
  const need = Math.ceil(G.def.rounds * PASS_PART);
  const passed = G.done >= need;
  const bonus = passed ? Math.round(G.timeLeft / 5) * G.n : 0;
  const score = passed ? G.score + bonus : G.score;

  /* Сохраняем попытку и прогресс игрока (localStorage, JSON) */
  const id = Date.now();
  const games = store.get(KEYS.games, []);
  games.push({ id, name: playerName, level: G.n, mode: G.mode, diff: G.diff, score, passed, date: new Date().toISOString(), seconds: Math.round((Date.now() - G.started) / 1000) });
  store.set(KEYS.games, games);
  store.set(KEYS.last, id);
  user.best[G.n] = Math.max(user.best[G.n], passed ? score : 0);
  if (passed && G.n < 3) user.unlocked = Math.max(user.unlocked, G.n + 1);
  saveUser(playerName, user);

  const why = { time: "Время вышло. ", manual: "Этап завершён досрочно. ", done: "" }[reason];
  const res = {
    n: G.n,
    passed,
    score,
    message: why + "Решено вопросов: " + G.done + " из " + G.def.rounds + " (нужно " + need + ")." + (passed ? " Бонус за время: " + bonus + "." : " Баллы не засчитаны в рейтинг."),
  };
  showResult(res);
}

/* Экран результата (его тоже можно восстановить после обновления страницы) */
function showResult(res) {
  saveSession({ screen: "result", result: res });
  $("result-title").textContent = res.passed ? "Этап пройден!" : "Этап не пройден";
  $("final-score").textContent = res.score;
  $("result-message").textContent = res.message;
  const box = $("result-buttons");
  box.innerHTML = "";
  const add = (label, fn, ghost) => {
    const b = el("button", ghost ? "ghost" : "", label);
    b.type = "button";
    b.addEventListener("click", fn);
    box.appendChild(b);
  };
  const n = res.n;
  const toRating = () => {
    saveSession({ screen: "levels" });
    location.href = "rating.html";
  };
  if (n < 3) add("Следующий этап", () => openIntro(n + 1));
  add("Повторить этап", () => startLevel(n), res.passed);
  add("К этапам", renderMenu, true);
  add("К рейтингу", toRating, true);
  showScreen("screen-result");
}

$("btn-finish").addEventListener("click", () => {
  if (!G || G.ended) return;
  if (confirm("Завершить этап досрочно?")) finish("manual");
});

/* ---------- Главный цикл ---------- */
let saveTick = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  if (paused || !G || G.ended) return;
  G.timeLeft -= dt;
  if (G.timeLeft <= 0) {
    G.timeLeft = 0;
    updateHud();
    finish("time");
    return;
  }
  if (!G.busy) G.ctrl.update(dt);
  updateHud();
  saveTick += dt;
  if (saveTick > 1) {
    saveTick = 0;
    saveGame();
  }
}
document.addEventListener("keydown", (e) => {
  if (e.target && e.target.tagName === "SELECT") return;
  if (active() && G.ctrl.key) G.ctrl.key(e);
});
document.addEventListener("pointermove", (e) => {
  if (G && !G.ended && G.ctrl.move) G.ctrl.move(e);
});
document.addEventListener("pointerup", (e) => {
  if (G && !G.ended && G.ctrl.up) G.ctrl.up(e);
});
