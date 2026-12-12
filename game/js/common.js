/* Общие функции для всех страниц игры */
const KEYS = {
  player: "ma_player", /* имя текущего игрока */
  users: "ma_users", /* прогресс игроков: { имя: { unlocked, best } } */
  games: "ma_games", /* история попыток уровней */
  last: "ma_last", /* последняя попытка */
  session: "ma_session", /* где игрок сейчас: экран, этап, вопрос, баллы, время (для обновления страницы) */
  mode3: "ma_mode3", /* вариант этапа 3: fall - падающие слова, snake - змейка */
};

/* Хранилище: localStorage, а если он недоступен - window.name (живёт, пока открыта вкладка) */
const store = (() => {
  let ok = true;
  try {
    localStorage.setItem("ma_test", "1");
    localStorage.removeItem("ma_test");
  } catch (e) {
    ok = false;
  }
  function readName() {
    try {
      return JSON.parse(window.name || "{}") || {};
    } catch (e) {
      return {};
    }
  }
  return {
    get(key, def) {
      if (ok) {
        try {
          const raw = localStorage.getItem(key);
          return raw === null ? def : JSON.parse(raw);
        } catch (e) {
          return def;
        }
      }
      const data = readName();
      return key in data ? data[key] : def;
    },
    set(key, value) {
      if (ok) {
        try {
          localStorage.setItem(key, JSON.stringify(value));
          return;
        } catch (e) {
          /* переходим к запасному варианту */
        }
      }
      const data = readName();
      data[key] = value;
      window.name = JSON.stringify(data);
    },
  };
})();

function rand(n) {
  return Math.floor(Math.random() * n);
}
function pick(arr) {
  return arr[rand(arr.length)];
}
function shuffle(arr) {
  const res = arr.slice();
  for (let i = res.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [res[i], res[j]] = [res[j], res[i]];
  }
  return res;
}
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

/* Прогресс игрока: создаём запись, если её ещё нет */
function getUser(name) {
  const users = store.get(KEYS.users, {});
  if (!users[name]) users[name] = { unlocked: 1, best: { 1: 0, 2: 0, 3: 0 } };
  return users[name];
}
function saveUser(name, user) {
  const users = store.get(KEYS.users, {});
  users[name] = user;
  store.set(KEYS.users, users);
}
function totalScore(user) {
  return user.best[1] + user.best[2] + user.best[3];
}
function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString("ru-RU") + " " + d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

/* Обозначение уровня сложности: точки и название, цвет зависит от сложности */
const DIFF_LABELS = { easy: ["Лёгкий", 1], normal: ["Средний", 2], hard: ["Сложный", 3] };
function diffBadge(key) {
  const info = DIFF_LABELS[key] || DIFF_LABELS.normal;
  const b = el("span", "diff-badge diff-" + (DIFF_LABELS[key] ? key : "normal"));
  b.title = "Уровень сложности: " + info[0];
  const dots = el("span", "diff-dots");
  for (let i = 1; i <= 3; i++) dots.appendChild(el("i", i <= info[1] ? "on" : ""));
  b.appendChild(dots);
  b.appendChild(el("span", "", info[0]));
  return b;
}
