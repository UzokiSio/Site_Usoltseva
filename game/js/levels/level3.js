/* =====================================================================
   ЭТАП 3. Блоки-слова падают в контейнеры по частям речи
   ===================================================================== */
function makeLevel3() {
  /* классический вариант: блоки-слова падают в контейнеры */
  const posList = ["n", "v", "a", "r", "c"].slice(0, DIFFS[diffKey].cats);
  const FALL_MIN = 34; /* медленное падение: пикселей в секунду */
  let bins = [];
  let blocks = [];
  let queue = [];
  let spawnTimer = 0;
  let caught = 0;
  let total = 0;
  let drag = null;
  let field = null;
  let binsBox = null;

  function start() {
    bins = [];
    blocks = [];
    caught = 0;
    drag = null;
    let text = "Блоки-слова падают сверху. Направьте каждое слово в контейнер с его частью речи.";
    if (diffKey === "easy") text += " В контейнерах написаны примеры.";
    $("question-text").textContent = text;

    field = el("div", "field");
    stage.appendChild(field);
    binsBox = el("div", "bins");
    posList.forEach((pos) => {
      const box = el("div", "bin");
      box.appendChild(el("span", "bin-pos", POS_TITLES[pos]));
      if (diffKey === "easy") box.appendChild(el("span", "bin-example", "напр.: " + POS_EXAMPLES[pos]));
      const chips = el("div", "bin-chips");
      box.appendChild(chips);
      binsBox.appendChild(box);
      bins.push({ el: box, chips, pos });
    });
    field.appendChild(binsBox);

    /* по два слова каждой части речи, без повторов */
    const used = [];
    queue = [];
    posList.forEach((pos) => {
      wordsFor(pos, diffKey, 2, used).forEach((w) => {
        used.push(w);
        queue.push({ word: w, pos });
      });
    });
    queue = shuffle(queue);
    total = queue.length;
    spawnTimer = 0.4;
  }

  function spawn() {
    const info = queue.shift();
    const node = el("div", "float-item", info.word);
    node.dataset.pos = info.pos;
    field.appendChild(node);
    const b = { el: node, info, state: "fall" };
    b.w = node.offsetWidth;
    b.h = node.offsetHeight;
    b.x = rand(Math.max(1, field.clientWidth - b.w));
    b.y = -b.h;
    b.vy = FALL_MIN + rand(10);
    place(b);
    node.addEventListener("pointerdown", (e) => grab(b, e));
    blocks.push(b);
  }

  function place(b) {
    b.el.style.transform = "translate(" + b.x + "px," + b.y + "px)";
  }

  function grab(b, e) {
    if (!active() || b.state !== "fall" || drag) return;
    e.preventDefault();
    const fr = field.getBoundingClientRect();
    drag = { b, dx: e.clientX - fr.left - b.x, dy: e.clientY - fr.top - b.y };
    b.state = "drag";
    b.el.classList.add("dragging");
  }

  function move(e) {
    if (!drag) return;
    const b = drag.b;
    const fr = field.getBoundingClientRect();
    b.x = Math.max(0, Math.min(e.clientX - fr.left - drag.dx, fr.width - b.w));
    b.y = Math.max(-b.h, Math.min(e.clientY - fr.top - drag.dy, fr.height - b.h));
    place(b);
    const near = binUnder(b);
    bins.forEach((bin, k) => bin.el.classList.toggle("over", k === near));
  }

  function up() {
    if (!drag) return;
    const b = drag.b;
    drag = null;
    bins.forEach((bin) => bin.el.classList.remove("over"));
    if (b.state === "drag") {
      b.state = "fall"; /* отпустили: блок продолжает медленно падать */
      b.el.classList.remove("dragging");
    }
  }

  /* контейнер, ближайший к центру блока по горизонтали */
  function binUnder(b) {
    const cx = b.x + b.w / 2;
    let best = 0;
    let bestDist = Infinity;
    bins.forEach((bin, k) => {
      const center = binsBox.offsetLeft + bin.el.offsetLeft + bin.el.offsetWidth / 2;
      const dist = Math.abs(cx - center);
      if (dist < bestDist) {
        bestDist = dist;
        best = k;
      }
    });
    return best;
  }

  /* блок долетел до контейнеров */
  function landing(b) {
    const bin = bins[binUnder(b)];
    if (bin.pos === b.info.pos) {
      b.state = "in";
      caught++;
      bin.chips.appendChild(el("span", "bin-chip", b.info.word));
      b.el.remove();
      reward(b.x + b.w / 2, b.y - 20);
      setStatus("«" + b.info.word + "» - " + POS_TITLES[b.info.pos].toLowerCase() + ". Верно!");
      if (caught === total) questionDone();
    } else {
      b.state = "bad";
      b.el.classList.add("bad");
      penalty(b.x + b.w / 2, b.y - 20, diffKey === "hard" ? "" : "«" + b.info.word + "» - это " + POS_TITLES[b.info.pos].toLowerCase() + ". Слово упадёт снова.");
      setTimeout(() => b.el.remove(), 500);
      queue.push(b.info); /* слово вернётся и упадёт ещё раз */
    }
  }

  function update(dt) {
    if (!field) return;
    spawnTimer -= dt;
    if (queue.length > 0 && spawnTimer <= 0) {
      spawn();
      spawnTimer = 2.3 + Math.random() * 0.8;
    }
    const floor = field.clientHeight - binsBox.offsetHeight;
    blocks.forEach((b) => {
      if (b.state !== "fall") return;
      b.y += b.vy * dt;
      place(b);
      if (b.y + b.h >= floor) landing(b);
    });
  }

  return { start, update, move, up, destroy() { drag = null; } };
}
