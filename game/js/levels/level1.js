function makeLevel1(plan) {
  const addBank = { easy: ADD_BANK, normal: ADD_BANK, hard: ADD_HARD }[diffKey];
  const remBank = { easy: REMOVE_BANK, normal: REMOVE_PARA, hard: REMOVE_HARD }[diffKey];
  if (!plan) {
    const total = G.def.rounds;
    const addCount = Math.ceil(total * 0.6);
    const adds = shuffle(addBank.map((q, i) => i)).slice(0, addCount).map((i) => ({ k: "add", i }));
    const rems = shuffle(remBank.map((q, i) => i)).slice(0, total - addCount).map((i) => ({ k: "rem", i }));
    plan = shuffle(adds.concat(rems));
  }
  const list = plan.map((p) => ({ kind: p.k, q: (p.k === "add" ? addBank : remBank)[p.i] }));
  let solved = false;
  let flying = false;
  let onKey = null;

  function start(i) {
    solved = false;
    flying = false;
    onKey = null;
    if (list[i].kind === "add") renderAdd(list[i].q);
    else renderRemove(list[i].q);
  }

  /*  пропущенное слово: кружки летят в пропуск  */
  function renderAdd(q) {
    let text = "Добавьте пропущенное слово: нажмите на кружок или на клавишу с его номером.";
    if (diffKey === "easy") text += " Подсказка: слово начинается на «" + q.ok.charAt(0) + "».";
    $("question-text").textContent = text;
    const parts = q.text.split("___");
    const box = el("div", "sentence-display");
    box.appendChild(document.createTextNode(parts[0]));
    const gap = el("span", "word-slot missing", "_____");
    box.appendChild(gap);
    box.appendChild(document.createTextNode(parts[1]));
    stage.appendChild(box);

    const pool = el("div", "bubbles");
    const options = shuffle([q.ok].concat(q.bad));
    const bubbles = [];
    options.forEach((opt, k) => {
      const b = el("button", "bubble");
      b.type = "button";
      b.appendChild(el("kbd", "", String(k + 1)));
      b.appendChild(el("span", "bubble-word", opt));
      b.style.animationDelay = -Math.random() * 3 + "s";
      b.style.animationDuration = 2.6 + Math.random() * 1.2 + "s";
      b.addEventListener("click", () => answer(opt, b)); /* событие: клик */
      pool.appendChild(b);
      bubbles.push(b);
    });
    stage.appendChild(pool);
    bubbles.forEach((b) => {
      const s = Math.max(92, b.querySelector(".bubble-word").offsetWidth + 34);
      b.style.width = s + "px";
      b.style.height = s + "px";
    });

    function answer(opt, b) {
      if (solved || flying || !active() || b.disabled) return;
      flying = true;
      const mine = G;
      const ok = opt === q.ok;
      flyTo(b, gap).then((clone) => {
        flying = false;
        if (G !== mine || mine.ended) return clone.remove();
        if (ok) {
          solved = true;
          clone.animate([{ transform: clone.dataset.end, opacity: 1 }, { transform: clone.dataset.end + " scale(0.2)", opacity: 0 }], { duration: 220, fill: "forwards" }).finished.then(() => clone.remove());
          gap.textContent = opt;
          gap.classList.remove("missing");
          gap.classList.add("filled", "landed");
          const c = centerIn(gap);
          reward(c.x, c.y - 30);
          bubbles.forEach((x, k) => {
            if (x !== b) setTimeout(() => x.classList.add("burst"), 80 * k);
          });
          setStatus("Верно!");
          questionDone();
        } else {
          gap.classList.add("gap-bad");
          setTimeout(() => gap.classList.remove("gap-bad"), 500);
          clone.classList.add("rejected");
          const drift = (Math.random() < 0.5 ? -1 : 1) * (60 + rand(80));
          clone.animate(
            [
              { transform: clone.dataset.end },
              { transform: clone.dataset.end + " translate(" + drift / 3 + "px,-30px) rotate(20deg)", offset: 0.25 },
              { transform: clone.dataset.end + " translate(" + drift + "px,260px) rotate(200deg) scale(0.5)", opacity: 0 },
            ],
            { duration: 800, easing: "ease-in", fill: "forwards" }
          ).finished.then(() => clone.remove());
          b.style.visibility = "";
          b.disabled = true;
          b.classList.add("used");
          const c = centerIn(gap);
          penalty(c.x, c.y - 30, diffKey === "hard" ? "" : "«" + opt + "» не подходит.");
        }
      });
    }

    onKey = (e) => {
      const k = Number(e.key) - 1;
      if (k >= 0 && k < options.length) answer(options[k], bubbles[k]);
    };
  }

  function flyTo(src, target) {
    const s = stage.getBoundingClientRect();
    const a = src.getBoundingClientRect();
    const t = target.getBoundingClientRect();
    const clone = src.cloneNode(true);
    clone.classList.add("flyer");
    clone.classList.remove("shake");
    clone.style.left = a.left - s.left + "px";
    clone.style.top = a.top - s.top + "px";
    stage.appendChild(clone);
    src.style.visibility = "hidden";
    const tx = t.left + t.width / 2 - (a.left + a.width / 2);
    const ty = t.top + t.height / 2 - (a.top + a.height / 2);
    const cx = tx / 2 + (Math.random() * 160 - 80);
    const cy = Math.min(0, ty) - 90;
    const endScale = Math.max(0.45, Math.min(1, (t.height * 1.6) / a.height));
    const frames = [];
    for (let i = 0; i <= 20; i++) {
      const k = i / 20;
      const x = 2 * (1 - k) * k * cx + k * k * tx;
      const y = 2 * (1 - k) * k * cy + k * k * ty;
      const sc = 1 + (endScale - 1) * k + 0.15 * Math.sin(Math.PI * k);
      frames.push({ transform: "translate(" + x + "px," + y + "px) scale(" + sc + ")" });
    }
    clone.dataset.end = frames[20].transform;
    return clone.animate(frames, { duration: 650, easing: "ease-in-out", fill: "forwards" }).finished.then(() => clone);
  }

  function renderRemove(q) {
    const para = !q.words;
    $("question-text").textContent = para
      ? "Найдите в абзаце лишнее слово и удалите его двойным щелчком (на телефоне - двойным касанием)."
      : "Найдите лишнее слово и удалите его двойным щелчком (на телефоне - двойным касанием).";
    const tokens = q.words || q.text.split(" ");
    const box = el("div", "sentence-display" + (para ? " paragraph" : ""));
    tokens.forEach((w) => {
      const span = el("span", "word-slot pick", w);
      let lastTap = 0;
      const act = () => {
        if (solved || !active()) return;
        if (w === q.extra) {
          solved = true;
          const c = centerIn(span);
          crumble(span);
          reward(c.x, c.y - 20);
          setStatus("Верно: «" + w + "» не подходит по смыслу.");
          questionDone();
        } else {
          shake(span);
          span.classList.add("nope");
          setTimeout(() => span.classList.remove("nope"), 500);
          const c = centerIn(span);
          penalty(c.x, c.y - 20, diffKey === "hard" ? "" : "«" + w + "» здесь на месте.");
        }
      };
      span.addEventListener("dblclick", act); /* событие: двойной щелчок */
      span.addEventListener("pointerup", (e) => {
        if (e.pointerType !== "touch") return;
        const now = Date.now();
        if (now - lastTap < 400) act();
        lastTap = now;
      });
      span.addEventListener("click", () => {
        if (!solved && active() && diffKey !== "hard") setStatus("Чтобы удалить слово, нажмите на него дважды.");
      });
      box.appendChild(span);
      box.appendChild(document.createTextNode(" "));
    });
    stage.appendChild(box);
  }

  function crumble(span) {
    const text = span.textContent;
    span.textContent = "";
    span.classList.add("crumble");
    [...text].forEach((ch) => {
      const l = el("span", "letter", ch);
      span.appendChild(l);
      const ang = Math.random() * Math.PI * 2;
      const d = 40 + Math.random() * 70;
      l.animate(
        [
          { transform: "none", opacity: 1 },
          { transform: "translate(" + Math.cos(ang) * d + "px," + (Math.sin(ang) * d - 30) + "px) rotate(" + (Math.random() * 540 - 270) + "deg) scale(0.4)", opacity: 0 },
        ],
        { duration: 650 + Math.random() * 250, easing: "cubic-bezier(.2,.7,.4,1)", fill: "forwards" }
      );
    });
    setTimeout(() => {
      const w = span.offsetWidth;
      span
        .animate([{ width: w + "px" }, { width: "0px", paddingLeft: "0px", paddingRight: "0px", marginLeft: "0px", marginRight: "0px" }], { duration: 300, fill: "forwards" })
        .finished.then(() => {
          if (span.nextSibling && span.nextSibling.nodeType === 3) span.nextSibling.remove();
          span.remove();
        });
    }, 650);
  }

  return {
    start,
    plan,
    update() {},
    key(e) {
      if (onKey) onKey(e);
    },
    destroy() {},
  };
}
