const densityEl = document.getElementById("density");
const rotXEl = document.getElementById("rotX");
const rotYEl = document.getElementById("rotY");
const rotZEl = document.getElementById("rotZ");
const depthEl = document.getElementById("depth");
const pauseBtn = document.getElementById("pause");
const pulseBtn = document.getElementById("pulse");
const resetBtn = document.getElementById("reset");
const metricsEl = document.getElementById("metrics");

const sceneCanvas = document.getElementById("scene");
const sceneCtx = sceneCanvas.getContext("2d");
const bandsCanvas = document.getElementById("bands");
const bandsCtx = bandsCanvas.getContext("2d");

let running = true;
let t = 0;
let pulse = 0;
let points = [];
let history = [];

function updateLabels() {
  document.getElementById("densityValue").textContent = densityEl.value;
  document.getElementById("rotXValue").textContent = `${rotXEl.value}%`;
  document.getElementById("rotYValue").textContent = `${rotYEl.value}%`;
  document.getElementById("rotZValue").textContent = `${rotZEl.value}%`;
  document.getElementById("depthValue").textContent = depthEl.value;
}

function resize(canvas, ctx) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function resetScene() {
  const d = Number(densityEl.value);
  points = [];

  for (let i = 0; i < d; i += 1) {
    const u = (i / d) * Math.PI * 2;
    for (let j = 0; j < d; j += 1) {
      const v = (j / d) * Math.PI * 2;
      const r = 120 + 40 * Math.cos(v * 2);
      const x = (r * Math.cos(u)) / 180;
      const y = (r * Math.sin(u)) / 180;
      const z = (70 * Math.sin(v)) / 180;
      points.push({ x, y, z, u, v });
    }
  }

  history = [];
  t = 0;
  pulse = 0;
}

function rotatePoint(p, ax, ay, az) {
  let { x, y, z } = p;

  const sx = Math.sin(ax), cx = Math.cos(ax);
  const sy = Math.sin(ay), cy = Math.cos(ay);
  const sz = Math.sin(az), cz = Math.cos(az);

  let y1 = y * cx - z * sx;
  let z1 = y * sx + z * cx;
  y = y1;
  z = z1;

  let x1 = x * cy + z * sy;
  let z2 = -x * sy + z * cy;
  x = x1;
  z = z2;

  let x2 = x * cz - y * sz;
  let y2 = x * sz + y * cz;
  x = x2;
  y = y2;

  return { x, y, z };
}

function drawScene() {
  resize(sceneCanvas, sceneCtx);
  const w = sceneCanvas.clientWidth;
  const h = sceneCanvas.clientHeight;
  const cx = w / 2;
  const cy = h / 2;

  const grad = sceneCtx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(w, h));
  grad.addColorStop(0, "#11263d");
  grad.addColorStop(1, "#08111b");
  sceneCtx.fillStyle = grad;
  sceneCtx.fillRect(0, 0, w, h);

  const ax = (Number(rotXEl.value) / 100) * 1.8 + t * 0.18;
  const ay = (Number(rotYEl.value) / 100) * 1.8 + t * 0.26;
  const az = (Number(rotZEl.value) / 100) * 1.8 + t * 0.13;
  const depth = Number(depthEl.value);

  const rendered = points.map((p) => {
    const wave = 0.08 * Math.sin(t * 1.2 + p.u * 3 + p.v * 2) + pulse * 0.001;
    const moved = { x: p.x * (1 + wave), y: p.y * (1 + wave), z: p.z * (1 + wave) };
    const r = rotatePoint(moved, ax, ay, az);
    const scale = depth / (depth + r.z * 260);
    return {
      sx: cx + r.x * 240 * scale,
      sy: cy + r.y * 240 * scale,
      sz: r.z,
      scale
    };
  }).sort((a, b) => a.sz - b.sz);

  rendered.forEach((p) => {
    const glow = Math.max(0, Math.min(1, (p.sz + 1.2) / 2.4));
    const r = Math.floor(110 + 110 * glow);
    const g = Math.floor(180 + 60 * glow);
    const b = Math.floor(255 - 90 * glow);
    sceneCtx.fillStyle = `rgba(${r},${g},${b},0.75)`;
    sceneCtx.beginPath();
    sceneCtx.arc(p.sx, p.sy, Math.max(0.8, 2.3 * p.scale), 0, Math.PI * 2);
    sceneCtx.fill();
  });
}

function drawBands() {
  resize(bandsCanvas, bandsCtx);
  const w = bandsCanvas.clientWidth;
  const h = bandsCanvas.clientHeight;

  bandsCtx.fillStyle = "#09121b";
  bandsCtx.fillRect(0, 0, w, h);

  const samples = 120;
  const vals = [];
  for (let i = 0; i < samples; i += 1) {
    const x = i / (samples - 1);
    const v = Math.sin(t * 2 + x * 8) * 0.4 + Math.cos(t * 1.1 + x * 13) * 0.3 + pulse * 0.0015;
    vals.push(v);
  }

  const energy = vals.reduce((s, v) => s + Math.abs(v), 0) / vals.length;
  history.push(energy);
  if (history.length > 260) history.shift();

  const pad = { t: 18, r: 16, b: 24, l: 44 };
  function xPos(i, len) {
    return pad.l + (i / Math.max(1, len - 1)) * (w - pad.l - pad.r);
  }
  function yPos(v) {
    return h * 0.52 - v * 80;
  }

  bandsCtx.strokeStyle = "#203851";
  for (let i = 0; i <= 4; i += 1) {
    const y = pad.t + (i / 4) * (h - pad.t - pad.b);
    bandsCtx.beginPath();
    bandsCtx.moveTo(pad.l, y);
    bandsCtx.lineTo(w - pad.r, y);
    bandsCtx.stroke();
  }

  bandsCtx.beginPath();
  vals.forEach((v, i) => {
    const x = xPos(i, vals.length);
    const y = yPos(v);
    if (i === 0) bandsCtx.moveTo(x, y);
    else bandsCtx.lineTo(x, y);
  });
  bandsCtx.strokeStyle = "#84f0c6";
  bandsCtx.lineWidth = 2;
  bandsCtx.stroke();

  bandsCtx.beginPath();
  history.forEach((v, i) => {
    const x = xPos(i, history.length);
    const y = h - pad.b - Math.min(1, v / 1.2) * (h - pad.t - pad.b);
    if (i === 0) bandsCtx.moveTo(x, y);
    else bandsCtx.lineTo(x, y);
  });
  bandsCtx.strokeStyle = "#ffb17a";
  bandsCtx.lineWidth = 1.7;
  bandsCtx.stroke();

  bandsCtx.fillStyle = "#d6e5f8";
  bandsCtx.font = "11px Outfit, sans-serif";
  bandsCtx.fillText("Wave field (green) / energy history (orange)", 8, 14);
}

function updateMetrics(dt) {
  const fps = (1 / Math.max(dt, 1e-5)).toFixed(1);
  const energy = history.length ? history[history.length - 1] : 0;
  metricsEl.innerHTML = [
    `<strong>Status:</strong> ${running ? "running" : "paused"}`,
    `<strong>Points:</strong> ${points.length}`,
    `<strong>Warp Energy:</strong> ${energy.toFixed(3)}`,
    `<strong>Pulse:</strong> ${pulse.toFixed(1)}`,
    `<strong>Approx FPS:</strong> ${fps}`
  ].join("<br>");
}

let last = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000);
  last = ts;

  if (running) {
    t += dt;
    pulse *= 0.93;
  }

  drawScene();
  drawBands();
  updateMetrics(dt);
  requestAnimationFrame(frame);
}

[densityEl, rotXEl, rotYEl, rotZEl, depthEl].forEach((el) => {
  el.addEventListener("input", updateLabels);
});

pauseBtn.addEventListener("click", () => {
  running = !running;
  pauseBtn.textContent = running ? "Pause" : "Resume";
});

pulseBtn.addEventListener("click", () => {
  pulse += 140;
});

resetBtn.addEventListener("click", resetScene);
densityEl.addEventListener("change", resetScene);
window.addEventListener("resize", () => {
  drawScene();
  drawBands();
});

updateLabels();
resetScene();
requestAnimationFrame((ts) => {
  last = ts;
  requestAnimationFrame(frame);
});
