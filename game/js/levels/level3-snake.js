function makeLevel3Snake(plan) {
  const posList = ["n", "v", "a", "r", "c"].slice(0, DIFFS[diffKey].cats);
  /* план: какую часть речи собираем в каждом раунде */
  if (!plan) {
    let pool = [];
    while (pool.length < G.def.rounds) pool = pool.concat(shuffle(posList));
    plan = pool.slice(0, G.def.rounds);
  }
  const CELL = 26;
  const TICK = 0.16; 
  const OWN = 3;
  const OTHER = 3; 
  let field, canvas, ctx, banner, chipsBox;
  let cols, rows, offX, offY, bannerH, W, H;
  let snake, prev, dir, queue, acc, grow, startDelay;
  let words, need, eaten, target, startRow;
  let swipe = null;

  function start(i) {
    target = plan[i];
    let text = "Съешьте все слова, которые являются частью речи «" + POS_TITLES[target].toLowerCase() + "».";
    if (diffKey === "easy") text += " Например: " + POS_EXAMPLES[target] + ".";
    $("question-text").textContent = text;

    field = el("div", "field snake-field");
    stage.appendChild(field);
    banner = el("div", "snake-banner");
    banner.appendChild(el("span", "", "Собираем: "));
    banner.appendChild(el("b", "", POS_TITLES[target]));
    chipsBox = el("span", "bin-chips");
    banner.appendChild(chipsBox);
    field.appendChild(banner);
    canvas = el("canvas", "snake-canvas");
    field.appendChild(canvas);
    layout();

    startRow = Math.floor(rows / 2);
    snake = [];
    for (let k = 0; k < 4; k++) snake.push({ x: 4 - k, y: startRow });
    prev = snake.map((s) => ({ x: s.x, y: s.y }));
    dir = { x: 1, y: 0 };
    queue = [];
    acc = 0;
    grow = 0;
    startDelay = 1;
    setStatus("Приготовьтесь...");

    const used = [];
    const list = wordsFor(target, diffKey, OWN, used).map((w) => ({ word: w, pos: target }));
    list.forEach((o) => used.push(o.word));
    const others = shuffle(posList.filter((p) => p !== target));
    for (let k = 0; k < OTHER; k++) {
      const pos = others[k % others.length];
      wordsFor(pos, diffKey, 1, used).forEach((w) => {
        used.push(w);
        list.push({ word: w, pos });
      });
    }
    words = [];
    shuffle(list).forEach(addWord);
    need = list.filter((o) => o.pos === target).length;
    eaten = 0;

    const pad = el("div", "dpad");
    [
      ["↑", 0, -1, "up"],
      ["←", -1, 0, "left"],
      ["↓", 0, 1, "down"],
      ["→", 1, 0, "right"],
    ].forEach(([t, x, y, c]) => {
      const b = el("button", "dpad-" + c, t);
      b.type = "button";
      b.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (active()) turn({ x, y });
      });
      pad.appendChild(b);
    });
    stage.appendChild(pad);

    field.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      swipe = { x: e.clientX, y: e.clientY };
    });
    draw(0);
  }

  function layout() {
    bannerH = banner.offsetHeight;
    W = field.clientWidth;
    H = field.clientHeight - bannerH;
    cols = Math.floor(W / CELL);
    rows = Math.floor(H / CELL);
    offX = Math.floor((W - cols * CELL) / 2);
    offY = Math.floor((H - rows * CELL) / 2);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.style.top = bannerH + "px";
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /* слова на поле */
  function addWord(info) {
    const chip = el("div", "snake-word", info.word);
    field.appendChild(chip);
    const span = Math.min(cols, Math.ceil((chip.offsetWidth + 8) / CELL));
    chip.style.width = span * CELL - 4 + "px";
    const w = { el: chip, info, span, x: 0, y: 0, active: true };
    findSpot(w);
    words.push(w);
  }
  function busyCell(x, y, skip) {
    if (snake.some((s) => s.x === x && s.y === y)) return true;
    return words.some((w) => w !== skip && w.active !== null && Math.abs(w.y - y) <= 1 && x >= w.x - 1 && x <= w.x + w.span);
  }
  function findSpot(w) {
    const head = snake[0];
    for (let tries = 0; tries < 300; tries++) {
      const x = rand(Math.max(1, cols - w.span + 1));
      const y = rand(rows);
      if (Math.abs(y - startRow) <= 1 && tries < 250) continue; /* не на линии старта змейки */
      if (Math.abs(y - head.y) <= 1 && Math.abs(x - head.x) < 4) continue; /* не перед головой */
      let ok = true;
      for (let k = 0; k < w.span && ok; k++) if (busyCell(x + k, y, w)) ok = false;
      if (!ok) continue;
      w.x = x;
      w.y = y;
      break;
    }
    w.el.style.transform = "translate(" + (offX + w.x * CELL + 2) + "px," + (bannerH + offY + w.y * CELL + 2) + "px)";
  }

  /*   управление   */
  function turn(d) {
    const last = queue.length ? queue[queue.length - 1] : dir;
    if ((d.x === last.x && d.y === last.y) || (d.x === -last.x && d.y === -last.y)) return;
    if (queue.length < 2) queue.push(d);
  }
  const KEYMAP = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    KeyW: [0, -1],
    KeyS: [0, 1],
    KeyA: [-1, 0],
    KeyD: [1, 0],
  };
  function key(e) {
    const m = KEYMAP[e.key] || KEYMAP[e.code];
    if (!m) return;
    e.preventDefault();
    turn({ x: m[0], y: m[1] });
  }
  function up(e) {
    if (!swipe) return;
    const dx = e.clientX - swipe.x;
    const dy = e.clientY - swipe.y;
    swipe = null;
    if (!active()) return;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 20) {
      if (Math.abs(dx) > Math.abs(dy)) turn({ x: Math.sign(dx), y: 0 });
      else turn({ x: 0, y: Math.sign(dy) });
      return;
    }
    const r = canvas.getBoundingClientRect();
    const hx = r.left + offX + (snake[0].x + 0.5) * CELL;
    const hy = r.top + offY + (snake[0].y + 0.5) * CELL;
    if (dir.x !== 0) turn({ x: 0, y: e.clientY < hy ? -1 : 1 });
    else turn({ x: e.clientX < hx ? -1 : 1, y: 0 });
  }

  function step() {
    if (queue.length) dir = queue.shift();
    prev = snake.map((s) => ({ x: s.x, y: s.y }));
    const head = { x: (snake[0].x + dir.x + cols) % cols, y: (snake[0].y + dir.y + rows) % rows };
    snake.unshift(head);
    if (grow > 0) grow--;
    else snake.pop();

    const bite = snake.findIndex((s, k) => k > 0 && s.x === head.x && s.y === head.y);
    if (bite > 0) {
      snake = snake.slice(0, Math.max(3, bite));
      shake(field);
      setStatus("Змейка укусила себя за хвост и стала короче.");
    }

    const w = words.find((o) => o.active && head.y === o.y && head.x >= o.x && head.x < o.x + o.span);
    if (w) eat(w);
  }

  function eat(w) {
    const c = centerIn(w.el);
    if (w.info.pos === target) {
      w.active = null;
      grow += 2;
      eaten++;
      w.el.classList.add("eaten");
      setTimeout(() => w.el.remove(), 400);
      chipsBox.appendChild(el("span", "bin-chip", w.info.word));
      reward(c.x, c.y - 10);
      setStatus("«" + w.info.word + "» - " + POS_TITLES[target].toLowerCase() + ". Вкусно!");
      if (eaten === need) questionDone();
    } else {
      w.active = false;
      w.el.classList.add("bad-word");
      shake(w.el);
      penalty(c.x, c.y - 10, diffKey === "hard" ? "" : "«" + w.info.word + "» - это " + POS_TITLES[w.info.pos].toLowerCase() + ". Слово убегает!");
      const mine = G;
      setTimeout(() => {
        if (G !== mine || mine.ended) return;
        w.el.classList.add("hide");
        setTimeout(() => {
          if (G !== mine || mine.ended) return;
          findSpot(w);
          w.el.classList.remove("bad-word", "hide", "shake");
          w.active = true;
        }, 300);
      }, 450);
    }
  }

  function cellCenter(x, y) {
    return { x: offX + (x + 0.5) * CELL, y: offY + (y + 0.5) * CELL };
  }
  function draw(alpha) {
    ctx.clearRect(0, 0, W, H);
    /* точки сетки */
    ctx.fillStyle = "#e2eee6";
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const c = cellCenter(x, y);
      ctx.fillRect(c.x - 1, c.y - 1, 2, 2);
    }
    const pts = snake.map((s, i) => {
      const p = prev[Math.min(i, prev.length - 1)];
      const jump = Math.abs(p.x - s.x) > 1 || Math.abs(p.y - s.y) > 1; /* переход через край */
      const k = jump ? 1 : alpha;
      return cellCenter(p.x + (s.x - p.x) * k, p.y + (s.y - p.y) * k);
    });
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#238048";
    ctx.lineWidth = CELL * 0.72;
    ctx.beginPath();
    pts.forEach((p, i) => {
      if (i === 0 || Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) > CELL * 1.5) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.fillStyle = "#305146";
    pts.forEach((p, i) => {
      if (i === 0 || i % 2) return;
      ctx.beginPath();
      ctx.arc(p.x, p.y, CELL * 0.17, 0, Math.PI * 2);
      ctx.fill();
    });
    const h = pts[0];
    const a = Math.atan2(dir.y, dir.x);
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(a);
    if (Math.sin(performance.now() / 90) > 0.2) {
      ctx.strokeStyle = "#d33a2c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(CELL * 0.4, 0);
      ctx.lineTo(CELL * 0.72, 0);
      ctx.lineTo(CELL * 0.85, -4);
      ctx.moveTo(CELL * 0.72, 0);
      ctx.lineTo(CELL * 0.85, 4);
      ctx.stroke();
    }
    ctx.fillStyle = "#305146";
    ctx.beginPath();
    ctx.ellipse(0, 0, CELL * 0.5, CELL * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    [-1, 1].forEach((sd) => {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(CELL * 0.15, sd * CELL * 0.18, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#000000";
      ctx.beginPath();
      ctx.arc(CELL * 0.2, sd * CELL * 0.18, 1.8, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function update(dt) {
    if (!field) return;
    if (startDelay > 0) {
      startDelay -= dt;
      if (startDelay <= 0) setStatus("");
      draw(0);
      return;
    }
    acc += dt;
    while (acc >= TICK && !G.busy && !G.ended) {
      acc -= TICK;
      step();
    }
    draw(Math.min(1, acc / TICK));
  }

  return {
    start, plan, update, key, up, destroy() {
      swipe = null;
    },
  };
}
