/* Запуск игры: связывает этапы и возвращает игрока туда, где он был до обновления страницы */

const MAKERS = { 1: makeLevel1, 2: makeLevel2, 3: makeLevel3 };

/* ---------- Запуск: возвращаем игрока туда, где он был до обновления страницы ---------- */
function restore() {
  const ses = store.get(KEYS.session, null);
  if (!ses || ses.player !== playerName) return renderMenu();
  $("display-name").textContent = playerName;
  if (ses.screen === "intro" && LEVELS[ses.n]) return openIntro(ses.n);
  if (ses.screen === "game" && ses.game && LEVELS[ses.game.n]) return startLevel(ses.game.n, ses.game);
  if (ses.screen === "result" && ses.result) return showResult(ses.result);
  renderMenu();
}
if (playerName) {
  requestAnimationFrame(loop);
  restore();
}
