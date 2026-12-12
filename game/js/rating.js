/* Страница рейтинга: данные берём из хранилища, их сохранила игра */
const users = store.get(KEYS.users, {});
const games = store.get(KEYS.games, []);
const last = games.find((g) => g.id === store.get(KEYS.last, null)) || null;
const player = last ? last.name : store.get(KEYS.player, "");

function addRow(tbody, cells, cls) {
  const tr = el("tr", cls || "");
  cells.forEach((c) => tr.appendChild(el("td", "", String(c))));
  tbody.appendChild(tr);
}


/* Последняя попытка */
if (last) {
  document.getElementById("last-block").hidden = false;
  document.getElementById("last-title").textContent = last.name + ": этап " + last.level + (last.mode === "snake" ? " (змейка)" : "") + (last.passed ? " пройден" : " не пройден");
  const lastText = document.getElementById("last-text");
  lastText.textContent = "Сложность: ";
  lastText.appendChild(diffBadge(last.diff));
  lastText.appendChild(document.createTextNode(" Баллы за попытку: " + last.score + ". Время: " + last.seconds + " с."));
}

/* Таблица лидеров: сумма лучших результатов по этапам */
const list = Object.keys(users)
  .map((n) => ({ name: n, best: users[n].best, total: totalScore(users[n]) }))
  .sort((a, b) => b.total - a.total)
  .slice(0, 10);
const topBody = document.querySelector("#top-table tbody");
if (list.length === 0) {
  document.getElementById("top-empty").hidden = false;
  document.getElementById("top-table").hidden = true;
}
list.forEach((u, i) => {
  addRow(topBody, [i + 1, u.name, u.best[1], u.best[2], u.best[3], u.total], u.name === player ? "me" : "");
});

/* История игрока */
const mine = games.filter((g) => g.name === player).reverse();
if (player && mine.length > 0) {
  document.getElementById("history-block").hidden = false;
  document.getElementById("history-title").textContent = "Попытки игрока " + player;
  const body = document.querySelector("#history-table tbody");
  mine.forEach((g) => {
    addRow(body, [formatDate(g.date), g.level + (g.mode === "snake" ? " (змейка)" : ""), "", g.score, g.passed ? "Пройден" : "Не пройден"]);
    body.lastChild.children[2].appendChild(diffBadge(g.diff)); /* обозначение сложности */
  });
}

/* Кнопки */
document.getElementById("play").addEventListener("click", (e) => {
  if (!store.get(KEYS.player, "")) {
    e.preventDefault();
    location.href = "index.html";
  }
});
document.getElementById("newname").addEventListener("click", () => {
  store.set(KEYS.player, "");
  store.set(KEYS.session, null);
});
document.getElementById("restart").addEventListener("click", () => {
  const name = store.get(KEYS.player, "");
  if (!name) {
    location.href = "index.html";
    return;
  }
  const u = getUser(name);
  u.unlocked = 1;
  saveUser(name, u);
  store.set(KEYS.session, null); /* игра с начала: открываем список этапов, а не прерванный этап */
  location.href = "game.html";
});
document.getElementById("clear").addEventListener("click", () => {
  if (confirm("Удалить рейтинг и историю всех игроков?")) {
    store.set(KEYS.users, {});
    store.set(KEYS.games, []);
    store.set(KEYS.last, null);
    store.set(KEYS.session, null);
    location.reload();
  }
});
