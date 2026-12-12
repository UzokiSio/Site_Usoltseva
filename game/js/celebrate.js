/* Праздничная анимация конца любого этапа: полоска времени, искры, конфетти */

/* ---------- Праздничная анимация конца этапа ----------
   Оставшееся время «перетекает» из полоски в счёт искрами, полоска
   становится радужной, снова заполняется и взрывается конфетти и змейками. */
function resetBar() {
  const bar = $("timebar");
  bar.getAnimations().forEach((a) => a.cancel());
  bar.parentElement.classList.remove("party", "boom");
  $("hud-score").classList.remove("counting");
}
function countUp(node, from, to, ms) {
  const t0 = performance.now();
  return new Promise((res) => {
    (function tick(now) {
      const k = Math.min(1, (now - t0) / ms);
      node.textContent = Math.round(from + (to - from) * k);
      if (k < 1) requestAnimationFrame(tick);
      else res();
    })(t0);
  });
}
function celebrate() {
  const mine = G;
  paused = true; /* таймер стоит, пока идёт анимация */
  const bar = $("timebar");
  const track = bar.parentElement;
  const scoreEl = $("hud-score");
  const bonus = Math.round(G.timeLeft / 5) * G.n;
  const fromW = (G.timeLeft / G.def.time) * 100;
  setStatus("Все задания этапа выполнены! Оставшееся время превращается в бонус...");

  /* волна по ячейкам, контейнерам и словам, которые есть на экране этапа */
  stage.querySelectorAll(".drop-zone, .bin, .word-slot.filled, .snake-banner").forEach((z, i) => {
    z.animate(
      [{ transform: "none" }, { transform: "translateY(-16px) scale(1.1)", boxShadow: "0 0 18px #5fe9a2" }, { transform: "none" }],
      { duration: 520, delay: i * 120, easing: "ease-out" }
    );
  });
  bar.classList.remove("timebar-warn");
  track.classList.add("party");
  const alive = () => G === mine && !mine.ended;

  return wait(450)
    .then(() => {
      if (!alive()) return;
      const dur = 1500;
      bar.animate([{ width: fromW + "%" }, { width: "0%" }], { duration: dur, easing: "ease-in", fill: "forwards" });
      scoreEl.classList.add("counting");
      countUp(scoreEl, G.score, G.score + bonus, dur);
      /* искры летят с конца полоски к счёту */
      const t0 = performance.now();
      const timer = setInterval(() => {
        const k = Math.min(1, (performance.now() - t0) / dur);
        if (k >= 1 || !alive()) return clearInterval(timer);
        const tr = track.getBoundingClientRect();
        const sr = scoreEl.getBoundingClientRect();
        const w = (fromW / 100) * (1 - k * k);
        FX.spark(tr.left + tr.width * w, tr.top + tr.height / 2, sr.left + sr.width / 2, sr.top + sr.height / 2, 0.55);
      }, 80);
      if (bonus > 0) {
        const p = centerIn(scoreEl);
        popup("+" + bonus + " бонус", "good", p.x - 40, p.y + 10);
      }
      return wait(dur + 150);
    })
    .then(() => {
      if (!alive()) return;
      bar.animate([{ width: "0%" }, { width: "100%" }], { duration: 500, easing: "cubic-bezier(.2,.9,.3,1.25)", fill: "forwards" });
      return wait(520);
    })
    .then(() => {
      if (!alive()) return;
      track.classList.add("boom");
      const r = track.getBoundingClientRect();
      for (let k = 0; k < 7; k++) {
        const x = r.left + (r.width * (k + 0.5)) / 7;
        FX.confetti(x, r.top, 16);
        FX.snakes(x, r.top + 4, 3);
      }
      setStatus("Этап пройден!");
      return wait(1300);
    });
}
