/* =====================================================================
   ЭТАП 2. Собери фразу из слов и картинок
   ===================================================================== */
function makeLevel2(plan) {
  const speed = 1; /* скорость движения одинакова на всех сложностях */
  const bank = diffKey === "hard" ? PHRASES_HARD : PHRASES;
  if (!plan) plan = shuffle(bank.map((p, i) => i)).slice(0, G.def.rounds);
  const phrases = plan.map((i) => bank[i]);
  const extraCount = { easy: 2, normal: 3, hard: 4 }[diffKey];
  let items = [];
  let slots = [];
  let placed = 0;
  let drag = null;
  let minY = 0;
  let slotRow = null;

  function slotsTop() {
    return slotRow.offsetHeight + 8;
  }

  function start(i) {
    const phrase = phrases[i];
    items = [];
    slots = [];
    placed = 0;
    drag = null;
    const names = phrase.items.map((p) => (p.type === "pic" ? "[" + p.name + "]" : p.val)).join(" ");
    if (diffKey === "easy") {
      $("question-text").textContent = "Соберите фразу: «" + names + "». Нажмите на элемент или перетащите его в ячейку.";
    } else if (diffKey === "normal") {
      $("question-text").textContent = "Тема: " + phrase.topic + ". Соберите фразу по смыслу. Картинки заменяют слова, наведите мышь, чтобы увидеть название.";
    } else {
      $("question-text").textContent = "Тема: " + phrase.topic + ". Соберите фразу по смыслу и порядку слов.";
    }

    const field = el("div", "field");
    stage.appendChild(field);
    slotRow = el("div", "slots");
    phrase.items.forEach((p, k) => {
      const slot = el("div", "drop-zone", String(k + 1));
      slots.push({ el: slot, index: k, filled: false });
      slotRow.appendChild(slot);
    });
    field.appendChild(slotRow);
    minY = slotsTop();

    /* элементы фразы + лишние карточки из других фраз */
    const own = phrase.items.map((p, k) => ({ data: p, slot: k }));
    const others = shuffle(bank.filter((p) => p !== phrase).flatMap((p) => p.items))
      .slice(0, extraCount)
      .map((p) => ({ data: p, slot: -1 }));
    shuffle(own.concat(others)).forEach((o) => makeItem(field, o));
  }

  function makeItem(field, o) {
    const p = o.data;
    const node = el("div", "float-item" + (p.type === "pic" ? " image-word" : ""));
    if (p.type === "pic") {
      node.appendChild(el("div", "pic " + p.val));
      if (diffKey === "easy") node.title = p.name;
    } else {
      node.textContent = p.val;
    }
    node.dataset.slot = o.slot; /* номер ячейки, куда элемент подходит (-1 - лишний) */
    field.appendChild(node);
    const it = { el: node, data: p, slot: o.slot, state: "float", hover: false };
    it.w = node.offsetWidth;
    it.h = node.offsetHeight;
    it.x = rand(Math.max(1, field.clientWidth - it.w));
    it.y = minY + rand(Math.max(1, field.clientHeight - it.h - minY));
    const angle = Math.random() * Math.PI * 2;
    const sp = (45 + rand(35)) * speed;
    it.vx = Math.cos(angle) * sp;
    it.vy = Math.sin(angle) * sp;
    place(it);

    /* событие: наведение мыши - слово останавливается, на лёгком и среднем есть подсказка */
    node.addEventListener("mouseenter", () => {
      it.hover = true;
      if (diffKey !== "hard") setStatus(p.type === "pic" ? "Картинка: «" + p.name + "»" : "Слово: «" + p.val + "»");
    });
    node.addEventListener("mouseleave", () => {
      it.hover = false;
    });
    node.addEventListener("pointerdown", (e) => grab(it, e));
    items.push(it);
  }

  function place(it) {
    it.el.style.transform = "translate(" + it.x + "px," + it.y + "px)";
  }
  function fieldRect() {
    return stage.querySelector(".field").getBoundingClientRect();
  }
  function inside(r, x, y) {
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }

  /* ----- перетаскивание и клик ----- */
  function grab(it, e) {
    if (!active() || it.state !== "float" || drag) return;
    e.preventDefault();
    const fr = fieldRect();
    drag = { it, sx: e.clientX, sy: e.clientY, dx: e.clientX - fr.left - it.x, dy: e.clientY - fr.top - it.y, moved: false };
    it.state = "drag";
  }

  function move(e) {
    if (!drag) return;
    const it = drag.it;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return;
      drag.moved = true;
      it.el.classList.add("dragging");
    }
    const fr = fieldRect();
    it.x = Math.max(0, Math.min(e.clientX - fr.left - drag.dx, fr.width - it.w));
    it.y = Math.max(0, Math.min(e.clientY - fr.top - drag.dy, fr.height - it.h));
    place(it);
    slots.forEach((s) => {
      s.el.classList.toggle("highlight", !s.filled && inside(s.el.getBoundingClientRect(), e.clientX, e.clientY));
    });
  }

  function release(it) {
    it.state = "float";
    it.el.classList.remove("dragging");
    it.y = Math.max(it.y, minY);
    const angle = Math.random() * Math.PI * 2;
    const sp = (45 + rand(35)) * speed;
    it.vx = Math.cos(angle) * sp;
    it.vy = Math.sin(angle) * sp;
    place(it);
  }

  function up(e) {
    if (!drag) return;
    const d = drag;
    const it = d.it;
    drag = null;
    slots.forEach((s) => s.el.classList.remove("highlight"));
    if (it.state !== "drag") return;
    if (!d.moved) {
      /* простое нажатие: элемент сам летит в следующую ячейку, если он подходит */
      release(it);
      const next = slots.find((s) => !s.filled);
      if (next && it.slot === next.index) fly(it, next);
      else {
        shake(it.el);
        penalty(it.x + it.w / 2, it.y, diffKey === "hard" ? "" : it.slot < 0 ? "Этот элемент лишний." : "Сейчас нужен другой элемент: идите по порядку.");
      }
      return;
    }
    const target = slots.find((s) => !s.filled && inside(s.el.getBoundingClientRect(), e.clientX, e.clientY));
    release(it);
    if (!target) return; /* отпустили в поле: элемент снова плывёт */
    if (it.slot === target.index) fly(it, target);
    else {
      shake(it.el);
      penalty(it.x + it.w / 2, it.y, diffKey === "hard" ? "" : "Сюда этот элемент не подходит.");
    }
  }

  /* ----- полёт на место по кривой Безье ----- */
  function fly(it, slot) {
    it.state = "fly";
    slot.filled = true; /* ячейка занята, пока элемент летит */
    it.target = slot;
    it.t = 0;
    it.x0 = it.x;
    it.y0 = it.y;
    const fr = fieldRect();
    it.cx = (it.x + fr.width / 2) / 2 + (Math.random() * 200 - 100);
    it.cy = Math.max(minY, Math.min(it.y, 200)) + 40 + rand(80);
    it.dur = 0.8;
    it.el.classList.add("flying");
    setStatus("Верно!");
    reward(it.x + it.w / 2, it.y);
  }

  function land(it) {
    it.state = "placed";
    const slot = it.target;
    slot.el.textContent = "";
    slot.el.classList.add("filled");
    it.el.classList.remove("flying");
    it.el.classList.add("placed");
    it.el.style.transform = "";
    slot.el.appendChild(it.el);
    placed++;
    if (placed === slots.length) {
      setStatus("Фраза собрана!");
      /* фраза собрана: ячейки подпрыгивают волной, змейки разбегаются от строки */
      slots.forEach((s, k) =>
        s.el.animate([{ transform: "none" }, { transform: "translateY(-10px)" }, { transform: "none" }], { duration: 380, delay: k * 90, easing: "ease-out" })
      );
      const r = slotRow.getBoundingClientRect();
      if (G.idx + 1 < G.def.rounds) FX.snakes(r.left + r.width / 2, r.top + r.height / 2, 9);
      questionDone();
    }
  }

  /* ----- движение: плавное, с упругими столкновениями ----- */
  function update(dt) {
    const field = stage.querySelector(".field");
    if (!field) return;
    const W = field.clientWidth;
    const H = field.clientHeight;
    minY = slotsTop();
    const floating = items.filter((it) => it.state === "float" && !it.hover);

    floating.forEach((it) => {
      it.x += it.vx * dt;
      it.y += it.vy * dt;
      if (it.x < 0) {
        it.x = 0;
        it.vx = Math.abs(it.vx);
      }
      if (it.x > W - it.w) {
        it.x = W - it.w;
        it.vx = -Math.abs(it.vx);
      }
      if (it.y < minY) {
        it.y = minY;
        it.vy = Math.abs(it.vy);
      }
      if (it.y > H - it.h) {
        it.y = H - it.h;
        it.vy = -Math.abs(it.vy);
      }
    });

    /* столкновения: раздвигаем и обмениваем скорости по оси удара */
    for (let i = 0; i < floating.length; i++) {
      for (let j = i + 1; j < floating.length; j++) {
        const a = floating[i];
        const b = floating[j];
        const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (ox <= 0 || oy <= 0) continue;
        if (ox < oy) {
          const s = a.x < b.x ? -1 : 1;
          a.x += (s * ox) / 2;
          b.x -= (s * ox) / 2;
          if ((a.x < b.x && a.vx > b.vx) || (a.x > b.x && a.vx < b.vx)) [a.vx, b.vx] = [b.vx, a.vx];
        } else {
          const s = a.y < b.y ? -1 : 1;
          a.y += (s * oy) / 2;
          b.y -= (s * oy) / 2;
          if ((a.y < b.y && a.vy > b.vy) || (a.y > b.y && a.vy < b.vy)) [a.vy, b.vy] = [b.vy, a.vy];
        }
      }
    }
    floating.forEach(place);

    /* полёт по кривой */
    const fr = fieldRect();
    items.forEach((it) => {
      if (it.state !== "fly") return;
      it.t = Math.min(1, it.t + dt / it.dur);
      const sr = it.target.el.getBoundingClientRect();
      const tx = sr.left - fr.left + (sr.width - it.w) / 2;
      const ty = sr.top - fr.top + (sr.height - it.h) / 2;
      const t = it.t;
      it.x = (1 - t) * (1 - t) * it.x0 + 2 * (1 - t) * t * it.cx + t * t * tx;
      it.y = (1 - t) * (1 - t) * it.y0 + 2 * (1 - t) * t * it.cy + t * t * ty;
      it.el.style.transform = "translate(" + it.x + "px," + it.y + "px) scale(" + (1 + 0.25 * Math.sin(Math.PI * t)) + ")";
      if (t >= 1) land(it);
    });
  }

  return { start, update, move, up, plan, destroy() { drag = null; } };
}
