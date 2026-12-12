const form = document.getElementById("words-form");
const input = document.getElementById("words-input");
const arrayInfo = document.getElementById("words-array");
const field3 = document.getElementById("words-field3");
const field2 = document.getElementById("words-field2");
const out = document.getElementById("words-out");

const BASE_COLOR = "#e0e0e0";

let items = []; 
let drag = null;

function parseWords(text) {
  const parts = text.split(/[\s]*[-\u2010-\u2015\u2212]+[\s]*/).map((s) => s.trim()).filter((s) => s !== "");

  const lower = [];
  const upper = [];
  const nums = [];
  parts.forEach((w) => {
    if (/^\d+([.,]\d+)?$/.test(w)) {
      nums.push(w);
    } else {
      const first = w.charAt(0);
      const isUpper = first === first.toUpperCase() && first !== first.toLowerCase();
      (isUpper ? upper : lower).push(w);
    }
  });

  const byAlphabet = (a, b) => a.localeCompare(b, "ru");
  const byNumber = (a, b) => parseFloat(a.replace(",", ".")) - parseFloat(b.replace(",", "."));
  lower.sort(byAlphabet);
  upper.sort(byAlphabet);
  nums.sort(byNumber);

  const arr = {};
  lower.forEach((w, i) => (arr["a" + (i + 1)] = w));
  upper.forEach((w, i) => (arr["b" + (i + 1)] = w));
  nums.forEach((w, i) => (arr["n" + (i + 1)] = w));
  return arr;
}

function randomColor() {
  const h = Math.floor(Math.random() * 360);
  const s = 65 + Math.floor(Math.random() * 20);
  const l = 35 + Math.floor(Math.random() * 10);
  return "hsl(" + h + ", " + s + "%, " + l + "%)";
}
function setBase(item) {
  item.el.style.background = BASE_COLOR;
  item.el.style.color = "#305146";
  item.color = BASE_COLOR;
}
function setRandom(item) {
  item.color = randomColor();
  item.el.style.background = item.color;
  item.el.style.color = "#ffffff";
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const arr = parseWords(input.value);
  console.log(arr);

  field3.innerHTML = "";
  field2.innerHTML = "";
  out.innerHTML = "";
  items = [];

  const keys = Object.keys(arr);
  if (keys.length === 0) {
    arrayInfo.hidden = false;
    arrayInfo.textContent = "В строке нет слов. Введите слова через тире.";
    return;
  }

  keys.forEach((key, index) => {
    const el = document.createElement("div");
    el.className = "chip";
    el.textContent = key + " " + arr[key];
    el.title = "Перетащите в блок 2";
    const item = { key, word: arr[key], index, el, where: "3", prev: null, color: BASE_COLOR };
    setBase(item);
    el.addEventListener("pointerdown", (ev) => onDown(ev, item));
    items.push(item);
    field3.appendChild(el);
  });
});

function insertSorted(item) {
  item.el.style.position = "";
  item.el.style.left = "";
  item.el.style.top = "";
  item.el.style.width = "";
  item.el.classList.remove("chip_free", "chip_drag");
  const next = items.find((o) => o.where === "3" && o !== item && o.index > item.index);
  field3.insertBefore(item.el, next ? next.el : null);
  item.where = "3";
  setBase(item);
}
function placeIn2(item, x, y) {
  const r = field2.getBoundingClientRect();
  const w = item.el.offsetWidth;
  const h = item.el.offsetHeight;
  x = Math.max(0, Math.min(x, r.width - w - 4));
  y = Math.max(0, Math.min(y, r.height - h - 4));
  item.el.classList.remove("chip_drag");
  item.el.classList.add("chip_free");
  item.el.style.position = "absolute";
  item.el.style.width = "";
  item.el.style.left = x + "px";
  item.el.style.top = y + "px";
  field2.appendChild(item.el);
  item.where = "2";
}
function inside(rect, x, y) {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

function onDown(e, item) {
  if (e.button !== undefined && e.button !== 0) return;
  const r = item.el.getBoundingClientRect();
  drag = {
    item,
    pointerId: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    offX: e.clientX - r.left,
    offY: e.clientY - r.top,
    width: r.width,
    moved: false,
    from: item.where,
    fromLeft: parseFloat(item.el.style.left) || 0,
    fromTop: parseFloat(item.el.style.top) || 0,
  };
}

function onMove(e) {
  if (!drag || e.pointerId !== drag.pointerId) return;
  if (!drag.moved) {
    if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 5) return;
    drag.moved = true;
    const el = drag.item.el;
    const r = el.getBoundingClientRect();
    el.classList.add("chip_drag");
    el.style.position = "fixed";
    el.style.width = r.width + "px";
    document.body.appendChild(el);
  }
  const el = drag.item.el;
  el.style.left = e.clientX - drag.offX + "px";
  el.style.top = e.clientY - drag.offY + "px";
}

function onUp(e) {
  if (!drag || e.pointerId !== drag.pointerId) return;
  const d = drag;
  drag = null;
  const item = d.item;

  if (!d.moved) {
    if (item.where === "2") {
      const span = document.createElement("span");
      span.className = "word";
      span.textContent = item.word;
      span.style.color = item.color;
      out.appendChild(span);
      out.appendChild(document.createTextNode(" "));
    }
    return;
  }

  const r2 = field2.getBoundingClientRect();
  const r3 = field3.getBoundingClientRect();
  const cx = e.clientX;
  const cy = e.clientY;

  if (inside(r2, cx, cy)) {
    if (d.from === "3") setRandom(item);
    placeIn2(item, cx - d.offX - r2.left, cy - d.offY - r2.top);
  } else if (inside(r3, cx, cy)) {
    insertSorted(item); 
  } else if (d.from === "2") {
    placeIn2(item, d.fromLeft, d.fromTop); 
  } else {
    insertSorted(item);
  }
}

document.addEventListener("pointermove", onMove);
document.addEventListener("pointerup", onUp);
document.addEventListener("pointercancel", onCancel);

function onCancel(e) {
  if (!drag || e.pointerId !== drag.pointerId) return;
  const d = drag;
  drag = null;
  if (!d.moved) return;
  if (d.from === "2") placeIn2(d.item, d.fromLeft, d.fromTop);
  else insertSorted(d.item);
}

window.addEventListener("resize", () => { items.filter((o) => o.where === "2")
    .forEach((o) => placeIn2(o, parseFloat(o.el.style.left) || 0, parseFloat(o.el.style.top) || 0));
});