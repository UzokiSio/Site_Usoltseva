/* Заставка: мини-авторизация и краткий рейтинг */
const form = document.getElementById("login-form");
const input = document.getElementById("username");
const errorBox = document.getElementById("login-error");

input.value = store.get(KEYS.player, "");

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = input.value.trim().replace(/\s+/g, " ");
  if (name.length < 2) {
    errorBox.textContent = "Представьтесь, пожалуйста: хотя бы два символа.";
    errorBox.hidden = false;
    return;
  }
  store.set(KEYS.player, name);
  getUser(name); /* создаём запись игрока, если её нет */
  saveUser(name, getUser(name));
  location.href = "game.html";
});

/* Топ-5 игроков */
(function showTop() {
  const users = store.get(KEYS.users, {});
  const list = Object.keys(users)
    .map((n) => ({ name: n, score: totalScore(users[n]) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  const box = document.getElementById("leaderboard-preview");
  if (list.length === 0) {
    box.appendChild(el("p", "note", "Пока нет записей в архиве"));
    return;
  }
  const panel = el("div", "panel");
  panel.appendChild(el("h3", "", "Архив наблюдений"));
  const ul = el("ul", "top");
  list.forEach((u, i) => {
    const li = el("li");
    li.appendChild(el("span", "", i + 1 + ". " + u.name));
    li.appendChild(el("b", "score", String(u.score)));
    ul.appendChild(li);
  });
  panel.appendChild(ul);
  box.appendChild(panel);
})();
