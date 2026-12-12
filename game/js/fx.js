/* Визуальные эффекты игры (canvas):
   - змеи медленно ползают по фону страницы;
   - FX.snakes(x, y) - маленькие змейки разбегаются от блока при верном ответе;
   - FX.confetti(x, y) - конфетти;
   - FX.spark(x1, y1, x2, y2) - искра летит по кривой из одной точки в другую.
   Координаты - относительно окна (как у getBoundingClientRect). */
const FX = (() => {
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const COLORS = { body: "#238048", dark: "#305146", tongue: "#d33a2c" };
  const CONFETTI = ["#238048", "#5fe9a2", "#d33a2c", "#f2b632", "#305146", "#4aa3df"];

  const bg = document.createElement("canvas");
  bg.className = "fx-bg";
  const top = document.createElement("canvas");
  top.className = "fx-top";
  document.body.prepend(bg);
  document.body.appendChild(top);
  const bctx = bg.getContext("2d");
  const tctx = top.getContext("2d");
  let W = 0;
  let H = 0;
  let dpr = 1;

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth;
    H = window.innerHeight;
    [bg, top].forEach((c) => {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    });
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener("resize", resize);

  /* ---------- Змея: голова движется, тело - след из точек ---------- */
  function makeSnake(x, y, angle, o) {
    return {
      x,
      y,
      a: angle,
      len: o.len,
      width: o.width,
      speed: o.speed,
      wig: o.wig, /* амплитуда извивания */
      freq: o.freq,
      phase: Math.random() * 10,
      life: o.life || Infinity,
      age: 0,
      alpha: o.alpha || 1,
      wander: o.wander || false,
      trail: [{ x, y }],
    };
  }

  function stepSnake(s, dt) {
    s.age += dt;
    s.phase += dt * s.freq;
    if (s.wander) {
      /* у края поворачиваем к центру, иначе плавно блуждаем */
      const m = 70;
      if (s.x < m || s.x > W - m || s.y < m || s.y > H - m) {
        const want = Math.atan2(H / 2 - s.y, W / 2 - s.x);
        let d = want - s.a;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        s.a += Math.max(-1, Math.min(1, d)) * dt * 1.6;
      } else {
        s.a += Math.sin(s.phase * 0.13 + s.len) * dt * 0.5;
      }
    }
    const head = s.a + Math.sin(s.phase) * s.wig;
    s.x += Math.cos(head) * s.speed * dt;
    s.y += Math.sin(head) * s.speed * dt;
    const last = s.trail[s.trail.length - 1];
    if (Math.hypot(s.x - last.x, s.y - last.y) >= 3) s.trail.push({ x: s.x, y: s.y });
    /* обрезаем хвост, чтобы длина тела не росла */
    let total = Math.hypot(s.x - s.trail[s.trail.length - 1].x, s.y - s.trail[s.trail.length - 1].y);
    for (let i = s.trail.length - 1; i > 0; i--) {
      total += Math.hypot(s.trail[i].x - s.trail[i - 1].x, s.trail[i].y - s.trail[i - 1].y);
      if (total > s.len) {
        s.trail.splice(0, i - 1);
        break;
      }
    }
  }

  function drawSnake(ctx, s, alpha) {
    const pts = s.trail.concat([{ x: s.x, y: s.y }]);
    const n = pts.length;
    if (n < 2) return;
    ctx.globalAlpha = alpha;
    ctx.lineCap = "round";
    /* тело сужается к хвосту, полоски чередуются */
    let dist = 0;
    for (let i = 1; i < n; i++) {
      const p = pts[i - 1];
      const q = pts[i];
      dist += Math.hypot(q.x - p.x, q.y - p.y);
      const k = i / (n - 1);
      ctx.strokeStyle = Math.floor(dist / (s.width * 1.1)) % 2 ? COLORS.dark : COLORS.body;
      ctx.lineWidth = s.width * (0.3 + 0.7 * k);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
    }
    /* голова */
    const a = Math.atan2(s.y - pts[n - 2].y, s.x - pts[n - 2].x);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(a);
    const r = s.width * 0.75;
    if (Math.sin(s.phase * 1.7) > 0.2) {
      ctx.strokeStyle = COLORS.tongue;
      ctx.lineWidth = Math.max(1, s.width * 0.14);
      ctx.beginPath();
      ctx.moveTo(r, 0);
      ctx.lineTo(r * 1.9, 0);
      ctx.lineTo(r * 2.3, -r * 0.35);
      ctx.moveTo(r * 1.9, 0);
      ctx.lineTo(r * 2.3, r * 0.35);
      ctx.stroke();
    }
    ctx.fillStyle = COLORS.dark;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.25, r, 0, 0, Math.PI * 2);
    ctx.fill();
    if (s.width >= 6) {
      ctx.fillStyle = "#ffffff";
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.arc(r * 0.45, side * r * 0.45, r * 0.3, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = "#000000";
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.arc(r * 0.55, side * r * 0.45, r * 0.15, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /* ---------- Фоновые змеи ---------- */
  const crawlers = [];
  function addCrawlers() {
    const count = W < 640 ? 1 : 3;
    for (let i = 0; i < count; i++) {
      const s = makeSnake(Math.random() * W, Math.random() * H, Math.random() * Math.PI * 2, {
        len: 150 + Math.random() * 90,
        width: 10,
        speed: 38 + Math.random() * 18,
        wig: 0.55,
        freq: 3.2,
        alpha: 0.42,
        wander: true,
      });
      /* сразу «вытягиваем» тело, чтобы змея не появлялась точкой */
      for (let k = 0; k < 120; k++) stepSnake(s, 1 / 30);
      crawlers.push(s);
    }
  }
  if (!reduce) addCrawlers();

  /* ---------- Разовые эффекты поверх страницы ---------- */
  const minis = [];
  const bits = [];
  const sparks = [];

  function snakes(x, y, count) {
    if (reduce) return;
    const n = count || 7;
    const start = Math.random() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const a = start + (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const s = makeSnake(x, y, a, {
        len: 26 + Math.random() * 16,
        width: 5,
        speed: 150 + Math.random() * 90,
        wig: 0.6,
        freq: 14,
        life: 1.2 + Math.random() * 0.3,
      });
      minis.push(s);
    }
  }

  function confetti(x, y, count) {
    if (reduce) return;
    for (let i = 0; i < (count || 30); i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const sp = 220 + Math.random() * 320;
      bits.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: Math.random() * 6,
        vr: (Math.random() - 0.5) * 14,
        w: 6 + Math.random() * 6,
        h: 3 + Math.random() * 4,
        c: CONFETTI[Math.floor(Math.random() * CONFETTI.length)],
        age: 0,
        life: 1.4 + Math.random() * 0.6,
      });
    }
  }

  function spark(x1, y1, x2, y2, dur) {
    if (reduce) return;
    sparks.push({
      x1,
      y1,
      x2,
      y2,
      cx: (x1 + x2) / 2 + (Math.random() - 0.5) * 160,
      cy: Math.min(y1, y2) - 60 - Math.random() * 80,
      t: 0,
      dur: dur || 0.6,
      tail: [],
    });
  }

  /* ---------- Цикл ---------- */
  let last = performance.now();
  let dirtyTop = false;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    bctx.clearRect(0, 0, W, H);
    crawlers.forEach((s) => {
      stepSnake(s, dt);
      drawSnake(bctx, s, s.alpha);
    });

    if (minis.length || bits.length || sparks.length || dirtyTop) {
      tctx.clearRect(0, 0, W, H);
      dirtyTop = minis.length + bits.length + sparks.length > 0;
    }
    for (let i = minis.length - 1; i >= 0; i--) {
      const s = minis[i];
      stepSnake(s, dt);
      s.speed *= 1 - dt * 0.8;
      const left = s.life - s.age;
      if (left <= 0) {
        minis.splice(i, 1);
        continue;
      }
      drawSnake(tctx, s, Math.min(1, left / 0.4));
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.age += dt;
      if (b.age > b.life) {
        bits.splice(i, 1);
        continue;
      }
      b.vy += 900 * dt;
      b.vx *= 1 - dt * 1.2;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.r += b.vr * dt;
      tctx.save();
      tctx.globalAlpha = Math.min(1, (b.life - b.age) / 0.4);
      tctx.translate(b.x, b.y);
      tctx.rotate(b.r);
      tctx.fillStyle = b.c;
      tctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h * Math.abs(Math.cos(b.r * 1.3)) + 1);
      tctx.restore();
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.t += dt / p.dur;
      const t = Math.min(1, p.t);
      const x = (1 - t) * (1 - t) * p.x1 + 2 * (1 - t) * t * p.cx + t * t * p.x2;
      const y = (1 - t) * (1 - t) * p.y1 + 2 * (1 - t) * t * p.cy + t * t * p.y2;
      p.tail.push({ x, y });
      if (p.tail.length > 10) p.tail.shift();
      p.tail.forEach((q, k) => {
        tctx.globalAlpha = (k + 1) / p.tail.length;
        tctx.fillStyle = k === p.tail.length - 1 ? "#fff6c9" : "#f2b632";
        tctx.beginPath();
        tctx.arc(q.x, q.y, 1.5 + k * 0.35, 0, Math.PI * 2);
        tctx.fill();
      });
      tctx.globalAlpha = 1;
      if (p.t >= 1) sparks.splice(i, 1);
    }
  }
  requestAnimationFrame(frame);

  return { snakes, confetti, spark, reduce };
})();
