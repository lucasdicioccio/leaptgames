'use strict';
// Shared by all the games: canvas setup, Leap Motion hands, sound and the start screen.
// Each game defines TUNING with: handScale, tilt, reachX, restY, gainY.

// World units are millimetres. The screen is always VIEW_H mm tall, y pointing up.
const VIEW_H = 320, CAM = 520;
const $ = id => document.getElementById(id);
const canvas = $('c'), ctx = canvas.getContext('2d');
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let W = 0, H = 0, M = 1, viewW = 0;

function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function fitCanvas() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  W = canvas.width = Math.max(1, Math.round(innerWidth * dpr));
  H = canvas.height = Math.max(1, Math.round(innerHeight * dpr));
  M = H / VIEW_H; viewW = W / M;
}
const sx = x => W / 2 + x * M, sy = y => H - y * M;

// ---------- Hands ----------
// Leap protocol v6: "hands" holds palms; "pointables" holds fingers linked by handId, type 0 (thumb) to 4 (pinky).
const hands = new Map();
const JOINTS = ['carpPosition', 'mcpPosition', 'pipPosition', 'dipPosition', 'btipPosition'];
let lastHandAt = 0;

function onFrame(f) {
  if (!f.hands) return;
  const now = performance.now();
  for (const h of f.hands) {
    const fingers = [];
    for (const p of f.pointables || []) if (p.handId === h.id && !p.tool) fingers[p.type] = JOINTS.map(j => p[j]);
    if ([0, 1, 2, 3, 4].some(i => !fingers[i] || fingers[i].some(q => !q))) continue;
    const pts = [h.palmPosition, h.wrist, h.elbow, ...fingers.flat()].map(q => q.slice());
    const hand = hands.get(h.id);
    if (hand) { hand.target = pts; hand.seen = now; }
    else hands.set(h.id, { target: pts, cur: pts.map(q => q.slice()), seen: now, left: h.type === 'left', vx: 0, vy: 0 });
    lastHandAt = now;
  }
}
function updateHands(dt, now) {
  const k = 1 - Math.exp(-dt * 32);   // smooths the device's frame rate up to the display's
  for (const [id, h] of hands) {
    if (now - h.seen > 250) { hands.delete(id); continue; }
    h.cur.forEach((q, i) => { for (let a = 0; a < 3; a++) q[a] += (h.target[i][a] - q[a]) * k; });
    const palm = h.cur[0];
    // The palm's travel is stretched to cover the screen; the hand's own shape is not.
    const px = palm[0] * (viewW / 2) / TUNING.reachX, py = (palm[1] - TUNING.restY) * TUNING.gainY + VIEW_H / 2;
    if (h.p) { h.vx += ((px - h.px) / dt - h.vx) * .3; h.vy += ((py - h.py) / dt - h.vy) * .3; }
    h.px = px; h.py = py; h.prev = h.p;
    const sin = Math.sin(TUNING.tilt), cos = Math.cos(TUNING.tilt);
    h.p = h.cur.map(q => {
      const dy = q[1] - palm[1], dz = q[2] - palm[2];
      const z = palm[2] + dz * cos + dy * sin, s = TUNING.handScale * CAM / (CAM - clamp(z, -250, 220));
      return { x: px + (q[0] - palm[0]) * s, y: py + (dy * cos - dz * sin) * s, z, s };
    });
  }
}
const joint = (h, finger, j) => h.p[3 + finger * 5 + j];

function segDist(x, y, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(x - a.x - dx * t, y - a.y - dy * t);
}
function strokePath(pts, width, color) {
  ctx.strokeStyle = color; ctx.lineWidth = width * M; ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(sx(p.x), sy(p.y)) : ctx.moveTo(sx(p.x), sy(p.y)));
  ctx.stroke();
}
function drawHand(h) {
  const [fill, line, light] = h.left ? ['#ff9a76', '#a8432c', '#ffd0bb'] : ['#ffd35c', '#9a6a10', '#fff0b8'];
  ctx.lineCap = ctx.lineJoin = 'round';
  const wrist = h.p[1], elbow = h.p[2], s = h.p[0].s;
  const cuff = { x: wrist.x + (elbow.x - wrist.x) * .35, y: wrist.y + (elbow.y - wrist.y) * .35 };
  strokePath([wrist, cuff], 50 * s, '#2a6f93'); strokePath([wrist, cuff], 45 * s, '#4aa3cf');
  const palm = [joint(h, 0, 1), joint(h, 1, 1), joint(h, 2, 1), joint(h, 3, 1), joint(h, 4, 1), joint(h, 4, 0)];
  const drawPalm = (w, col) => {
    ctx.fillStyle = ctx.strokeStyle = col; ctx.lineWidth = w * M; ctx.beginPath();
    palm.forEach((p, i) => i ? ctx.lineTo(sx(p.x), sy(p.y)) : ctx.moveTo(sx(p.x), sy(p.y)));
    ctx.closePath(); ctx.fill(); ctx.stroke();
  };
  const fingers = [0, 1, 2, 3, 4].map(f => [1, 2, 3, 4].map(j => joint(h, f, j)));
  const width = f => (f[3].s * (f === fingers[0] ? 20 : f === fingers[4] ? 15 : 18));
  fingers.sort((a, b) => a[3].z - b[3].z);   // nearest finger last
  for (const f of fingers) strokePath(f, width(f) + 5 * s, line);
  drawPalm(23 * s, line); drawPalm(18 * s, fill);
  for (const f of fingers) {
    strokePath(f.slice(1), width(f) + 5 * s, line); strokePath(f, width(f), fill);
    strokePath(f.slice(1), width(f) * .22, light);
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.arc(sx(f[3].x), sy(f[3].y), width(f) * .3 * M, 0, 7); ctx.fill();
  }
}

// ---------- Sound ----------
let audio, muted = false, noise;
function startAudio() {
  if (audio) return audio.resume();
  audio = new AudioContext();
  noise = audio.createBuffer(1, audio.sampleRate * .05, audio.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
}

// ---------- Leap connection ----------
let socket, connected = false;
const sendFocus = () => { if (connected) socket.send(JSON.stringify({ focused: !document.hidden })); };
function connect() {
  socket = new WebSocket('ws://127.0.0.1:6437/v6.json');
  socket.onopen = () => { connected = true; sendFocus(); };
  socket.onmessage = e => onFrame(JSON.parse(e.data));
  socket.onclose = () => { connected = false; setTimeout(connect, 2000); };
}
document.addEventListener('visibilitychange', sendFocus);
connect();

// ---------- Start screen, hint and keys ----------
function onPlay(start) {
  $('go').onclick = () => {
    startAudio(); lastHandAt = performance.now();
    $('start').hidden = true; $('score').hidden = false; document.body.classList.add('playing');
    start();
  };
}
function updateHint(now, mouseActive) {
  const idle = !mouseActive && now - lastHandAt > 3000;
  $('hint').classList.toggle('on', idle);
  if (idle) $('hint').textContent = connected ? 'Hold your hands above the Leap Motion' : 'Leap Motion service not found. Is leapd running?';
}
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') location.href = '../index.html';   // in full screen, the first Esc only leaves full screen
  if (e.key === 'm') muted = !muted;
  if (e.key === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
});
